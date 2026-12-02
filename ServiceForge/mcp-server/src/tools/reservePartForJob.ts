/**
 * MCP tool for reserving a part against a scheduled ServiceForge job.
 *
 * Expected backend contract:
 * POST /api/jobs/{jobId}/parts/reservations
 * Idempotency-Key: <caller-provided key>
 * { "sku": string, "quantity": positive integer }
 */

type JsonSchema = Record<string, unknown>;
type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

interface Reservation {
  id?: number | string;
  reservationId?: number | string;
  jobId: number;
  sku: string;
  quantity: number;
  status?: string;
}

interface ReservationResult {
  ok: boolean;
  reservation: Reservation | null;
  error: { code: string; message: string; action: string } | null;
}

export interface McpToolResult {
  content: Array<{ type: "text"; text: string }>;
  structuredContent: ReservationResult;
  isError: boolean;
}

interface ReservationInput {
  jobId: number;
  sku: string;
  quantity: number;
  confirmed: true;
  idempotencyKey: string;
}

const API_BASE = "http://localhost:8080";

export const reservePartForJobTool = {
  name: "reserve_part_for_job",
  description:
    "Reserve a part for a scheduled ServiceForge job. Call only after the dispatcher explicitly confirms. Requires an idempotency key to prevent duplicate reservations.",
  inputSchema: {
    type: "object",
    properties: {
      jobId: { type: "integer", minimum: 1, description: "Existing scheduled job ID." },
      sku: { type: "string", minLength: 1, maxLength: 100, description: "Part SKU to reserve." },
      quantity: { type: "integer", minimum: 1, description: "Positive whole-number quantity." },
      confirmed: {
        type: "boolean",
        const: true,
        description: "Must be true only after the dispatcher explicitly confirms this exact reservation."
      },
      idempotencyKey: {
        type: "string",
        minLength: 8,
        maxLength: 200,
        description: "Unique key for this confirmed reservation; reuse the same key only when retrying the same request."
      }
    },
    required: ["jobId", "sku", "quantity", "confirmed", "idempotencyKey"],
    additionalProperties: false
  } satisfies JsonSchema,
  outputSchema: {
    type: "object",
    properties: {
      ok: { type: "boolean" },
      reservation: {
        anyOf: [
          {
            type: "object",
            properties: {
              id: { type: ["integer", "string"] },
              reservationId: { type: ["integer", "string"] },
              jobId: { type: "integer" },
              sku: { type: "string" },
              quantity: { type: "integer", minimum: 1 },
              status: { type: "string" }
            },
            required: ["jobId", "sku", "quantity"],
            additionalProperties: true
          },
          { type: "null" }
        ]
      },
      error: {
        anyOf: [
          {
            type: "object",
            properties: {
              code: { type: "string" },
              message: { type: "string" },
              action: { type: "string" }
            },
            required: ["code", "message", "action"],
            additionalProperties: false
          },
          { type: "null" }
        ]
      }
    },
    required: ["ok", "reservation", "error"],
    additionalProperties: false
  } satisfies JsonSchema
};

export interface McpToolRegistrar {
  registerTool(
    name: string,
    config: { description: string; inputSchema: JsonSchema; outputSchema: JsonSchema },
    handler: (input: unknown) => Promise<McpToolResult>
  ): unknown;
}

export function registerReservePartForJob(
  server: McpToolRegistrar,
  fetcher: FetchLike = globalThis.fetch
): void {
  server.registerTool(
    reservePartForJobTool.name,
    {
      description: reservePartForJobTool.description,
      inputSchema: reservePartForJobTool.inputSchema,
      outputSchema: reservePartForJobTool.outputSchema
    },
    (input) => createReservePartForJobHandler(fetcher)(input)
  );
}

export function createReservePartForJobHandler(fetcher: FetchLike = globalThis.fetch) {
  return async (rawInput: unknown): Promise<McpToolResult> => {
    const validationError = validateInput(rawInput);
    if (validationError) {
      return failure("INVALID_INPUT", validationError,
        "Provide a positive jobId and quantity, a valid SKU, confirmed=true after dispatcher approval, and an idempotencyKey.");
    }

    const input = rawInput as ReservationInput;
    const url = `${API_BASE}/api/jobs/${input.jobId}/parts/reservations`;
    let response: Response;
    try {
      response = await fetcher(url, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          "Idempotency-Key": input.idempotencyKey
        },
        body: JSON.stringify({ sku: input.sku.trim(), quantity: input.quantity })
      });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        return failure("BACKEND_TIMEOUT", "ServiceForge did not respond in time.",
          "Check the backend at localhost:8080 before retrying. Reuse the same idempotency key.");
      }
      return failure("BACKEND_UNAVAILABLE", `Cannot reach ServiceForge at ${API_BASE}.`,
        "Start the backend and verify localhost:8080. Reuse the same idempotency key when retrying.");
    }

    const responseMessage = await readResponseMessage(response);
    if (response.status === 400) {
      return failure("INVALID_RESERVATION",
        responseMessage || "ServiceForge rejected the reservation details.",
        "Check that the job is scheduled and the SKU and positive whole-number quantity are valid.");
    }
    if (response.status === 404) {
      return failure("JOB_OR_PART_NOT_FOUND",
        responseMessage || "The job or part was not found.",
        "Verify the jobId and SKU against the current ServiceForge records.");
    }
    if (response.status === 409) {
      return failure("RESERVATION_CONFLICT",
        responseMessage || "The reservation conflicts with current stock or request state.",
        "Check current stock and the job's reservation state. For a retry of the same request, reuse its idempotency key; use a new key only for a new confirmed request.");
    }
    if (response.status === 501) {
      return failure("RESERVATION_API_NOT_IMPLEMENTED",
        "ServiceForge does not currently provide the part reservation API.",
        "Implement POST /api/jobs/{jobId}/parts/reservations with Idempotency-Key support, then retry.");
    }
    if (!response.ok) {
      return failure("BACKEND_HTTP_ERROR", responseMessage || `ServiceForge returned HTTP ${response.status}.`,
        "Check the backend logs and reservation API before retrying; reuse the same idempotency key.");
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      return failure("INVALID_BACKEND_RESPONSE",
        "ServiceForge accepted the request but returned invalid JSON.",
        "Check reservation status using the backend before retrying, and reuse the same idempotency key.");
    }

    const reservation = validateReservation(payload, input);
    if (!reservation) {
      return failure("INVALID_BACKEND_RESPONSE",
        "ServiceForge returned a success response without a matching reservation record.",
        "Check reservation status in ServiceForge before retrying; reuse the same idempotency key.");
    }

    const result: ReservationResult = { ok: true, reservation, error: null };
    return {
      content: [{ type: "text", text: JSON.stringify(result) }],
      structuredContent: result,
      isError: false
    };
  };
}

function validateInput(input: unknown): string | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return "Expected an object containing jobId, sku, quantity, confirmed, and idempotencyKey.";
  }
  const record = input as Record<string, unknown>;
  const allowed = new Set(["jobId", "sku", "quantity", "confirmed", "idempotencyKey"]);
  if (Object.keys(record).some((key) => !allowed.has(key))) return "Unexpected input field.";
  if (!Number.isInteger(record.jobId) || Number(record.jobId) <= 0) return "jobId must be a positive integer.";
  if (typeof record.sku !== "string" || !record.sku.trim() || record.sku.trim().length > 100) {
    return "sku must be a non-empty string of at most 100 characters.";
  }
  if (!Number.isInteger(record.quantity) || Number(record.quantity) <= 0) {
    return "quantity must be a positive whole number.";
  }
  if (record.confirmed !== true) {
    return "Reservation requires confirmed=true after explicit dispatcher confirmation.";
  }
  if (typeof record.idempotencyKey !== "string"
      || record.idempotencyKey.trim().length < 8
      || record.idempotencyKey.trim().length > 200) {
    return "idempotencyKey must contain 8 to 200 non-whitespace characters.";
  }
  return null;
}

function validateReservation(payload: unknown, input: ReservationInput): Reservation | null {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  const candidate = payload as Record<string, unknown>;
  const reservation = candidate.reservation && typeof candidate.reservation === "object"
    ? candidate.reservation as Record<string, unknown>
    : candidate;
  if (reservation.jobId !== input.jobId
      || reservation.sku !== input.sku.trim()
      || reservation.quantity !== input.quantity) {
    return null;
  }
  return reservation as unknown as Reservation;
}

async function readResponseMessage(response: Response): Promise<string | null> {
  try {
    const payload: unknown = await response.clone().json();
    if (!payload || typeof payload !== "object") return null;
    const record = payload as Record<string, unknown>;
    if (typeof record.message === "string" && record.message.trim()) return record.message;
    if (typeof record.error === "string" && record.error.trim()) return record.error;
    if (record.error && typeof record.error === "object") {
      const error = record.error as Record<string, unknown>;
      if (typeof error.message === "string" && error.message.trim()) return error.message;
    }
    return null;
  } catch {
    return null;
  }
}

function failure(code: string, message: string, action: string): McpToolResult {
  const result: ReservationResult = {
    ok: false,
    reservation: null,
    error: { code, message, action }
  };
  return {
    content: [{ type: "text", text: JSON.stringify(result) }],
    structuredContent: result,
    isError: true
  };
}
