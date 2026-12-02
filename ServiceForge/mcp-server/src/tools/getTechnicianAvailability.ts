/**
 * MCP tool for checking a technician's availability against ServiceForge's local API.
 *
 * This is an advisory read: the API currently exposes technicians and their jobs, but does not
 * provide an atomic availability endpoint. Booking should still be validated by the backend.
 */

type JsonSchema = Record<string, unknown>;

export interface McpToolResult {
  content: Array<{ type: "text"; text: string }>;
  structuredContent: AvailabilityResult;
  isError: boolean;
}

interface AvailabilityResult {
  ok: boolean;
  available: boolean | null;
  technician: { id: number; name: string } | null;
  window: { startTime: string; endTime: string } | null;
  conflicts: Array<{
    jobId: number;
    startTime: string;
    endTime: string;
    reason: "overlap" | "travel_buffer";
  }>;
  error: { code: string; message: string; action: string } | null;
  warning: string | null;
}

interface Technician {
  id: number;
  name: string;
}

interface Job {
  id: number;
  technicianId: number;
  startTime: string;
  endTime: string;
  status?: string;
}

interface AvailabilityInput {
  technicianId?: number;
  skill?: string;
  startTime: string;
  endTime: string;
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

const API_BASE = "http://localhost:8080";
const TRAVEL_BUFFER_MINUTES = 45;

interface LocalDateTime {
  seconds: number;
  nanos: number;
}

const localDateTimeSchema = {
  type: "string",
  description: "Local ISO date-time accepted by ServiceForge, e.g. 2026-07-10T09:00:00",
  pattern: "^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(\\.\\d{1,9})?$"
};

export const getTechnicianAvailabilityTool = {
  name: "get_technician_availability",
  description:
    "Check whether a technician is free for a local date-time job window. Checks existing ServiceForge jobs and the 45-minute travel gap. Skill searches are not supported because ServiceForge has no technician skill data. Results are advisory; the backend remains authoritative when booking.",
  inputSchema: {
    type: "object",
    properties: {
      technicianId: { type: "integer", minimum: 1, description: "ID of the technician to check." },
      skill: { type: "string", minLength: 1, description: "Required technician skill; currently unsupported by ServiceForge data." },
      startTime: localDateTimeSchema,
      endTime: localDateTimeSchema
    },
    required: ["startTime", "endTime"],
    anyOf: [{ required: ["technicianId"] }, { required: ["skill"] }],
    additionalProperties: false
  } satisfies JsonSchema,
  outputSchema: {
    type: "object",
    properties: {
      ok: { type: "boolean" },
      available: { type: ["boolean", "null"] },
      technician: {
        anyOf: [
          {
            type: "object",
            properties: { id: { type: "integer" }, name: { type: "string" } },
            required: ["id", "name"],
            additionalProperties: false
          },
          { type: "null" }
        ]
      },
      window: {
        anyOf: [
          {
            type: "object",
            properties: { startTime: { type: "string" }, endTime: { type: "string" } },
            required: ["startTime", "endTime"],
            additionalProperties: false
          },
          { type: "null" }
        ]
      },
      conflicts: {
        type: "array",
        items: {
          type: "object",
          properties: {
            jobId: { type: "integer" },
            startTime: { type: "string" },
            endTime: { type: "string" },
            reason: { enum: ["overlap", "travel_buffer"] }
          },
          required: ["jobId", "startTime", "endTime", "reason"],
          additionalProperties: false
        }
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
      },
      warning: { type: ["string", "null"] }
    },
    required: ["ok", "available", "technician", "window", "conflicts", "error", "warning"],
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

export function registerGetTechnicianAvailability(
  server: McpToolRegistrar,
  fetcher: FetchLike = globalThis.fetch
): void {
  server.registerTool(
    getTechnicianAvailabilityTool.name,
    {
      description: getTechnicianAvailabilityTool.description,
      inputSchema: getTechnicianAvailabilityTool.inputSchema,
      outputSchema: getTechnicianAvailabilityTool.outputSchema
    },
    (input) => createGetTechnicianAvailabilityHandler(fetcher)(input)
  );
}

export function createGetTechnicianAvailabilityHandler(fetcher: FetchLike = globalThis.fetch) {
  return async (rawInput: unknown): Promise<McpToolResult> => {
    const emptyResult = (): AvailabilityResult => ({
      ok: false,
      available: null,
      technician: null,
      window: null,
      conflicts: [],
      error: null,
      warning: null
    });

    try {
      const input = validateInput(rawInput);
      if (input.skill) {
        return failure(emptyResult(), "SKILL_DATA_UNAVAILABLE",
          "ServiceForge does not expose technician skills, so skill-based availability cannot be checked.",
          "Retry with technicianId, or add technician skill data and an API endpoint before using skill searches.");
      }

      const start = parseLocalDateTime(input.startTime);
      const end = parseLocalDateTime(input.endTime);
      if (start >= end) {
        return failure(emptyResult(), "INVALID_WINDOW", "startTime must be earlier than endTime.",
          "Provide a valid, positive-duration job window.");
      }

      const technicians = await fetchJson<Technician[]>(`${API_BASE}/api/technicians`, fetcher);
      if (!Array.isArray(technicians)) {
        return failure(emptyResult(), "INVALID_BACKEND_RESPONSE", "ServiceForge returned an invalid technician list.",
          "Check the backend response for GET /api/technicians.");
      }

      let technician: Technician | undefined;
      for (let index = 0; index < technicians.length; index++) {
        if (technicians[index]?.id === input.technicianId) {
          technician = technicians[index];
          break;
        }
      }
      if (!technician) {
        return failure(emptyResult(), "TECHNICIAN_NOT_FOUND",
          `No technician with id ${input.technicianId} was returned by ServiceForge.`,
          "Check the technician ID or retrieve the current list from GET /api/technicians.");
      }

      const jobs = await fetchJson<Job[]>(
        `${API_BASE}/api/technicians/${encodeURIComponent(String(technician.id))}/jobs`,
        fetcher
      );
      if (!Array.isArray(jobs)) {
        return failure(emptyResult(), "INVALID_BACKEND_RESPONSE", "ServiceForge returned an invalid job list.",
          "Check the backend response for this technician's jobs endpoint.");
      }

      const requestedStart = start;
      const requestedEnd = end;
      const bufferSeconds = TRAVEL_BUFFER_MINUTES * 60;
      const conflicts: AvailabilityResult["conflicts"] = [];
      for (let index = 0; index < jobs.length; index++) {
        const job = jobs[index];
        if (!job || !isInteger(job.id) || typeof job.startTime !== "string" || typeof job.endTime !== "string") {
          throw new Error("ServiceForge returned a job with missing or invalid fields.");
        }
        const existingStart = parseLocalDateTime(job.startTime);
        const existingEnd = parseLocalDateTime(job.endTime);
        if (existingStart >= existingEnd) {
          throw new Error(`Job ${job.id} has an invalid time window.`);
        }

        const overlaps = compareLocalDateTime(requestedStart, existingEnd) < 0
          && compareLocalDateTime(requestedEnd, existingStart) > 0;
        const violatesTravelGap =
          compareLocalDateTime(requestedStart, addSeconds(existingEnd, bufferSeconds)) < 0
          && compareLocalDateTime(addSeconds(requestedEnd, bufferSeconds), existingStart) > 0;
        if (!overlaps && !violatesTravelGap) continue;
        conflicts.push({
          jobId: job.id,
          startTime: job.startTime,
          endTime: job.endTime,
          reason: overlaps ? "overlap" : "travel_buffer"
        });
      }

      const result: AvailabilityResult = {
        ok: true,
        available: conflicts.length === 0,
        technician: { id: technician.id, name: technician.name },
        window: { startTime: input.startTime, endTime: input.endTime },
        conflicts,
        error: null,
        warning:
          "Advisory snapshot only. The booking endpoint must independently enforce the 45-minute travel gap and recheck availability."
      };
      return success(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unexpected error.";
      if (error instanceof BackendHttpError) {
        const result = emptyResult();
        return failure(result, error.code, error.message, error.action);
      }
      if (error instanceof TypeError && /fetch|network/i.test(message)) {
        return failure(emptyResult(), "BACKEND_UNAVAILABLE",
          `Cannot reach ServiceForge at ${API_BASE}.`,
          "Start the backend with `mvn spring-boot:run` from the backend directory, then retry.");
      }
      if (message.indexOf("Invalid input:") === 0) {
        return failure(emptyResult(), "INVALID_INPUT", message,
          "Correct the input fields and retry.");
      }
      return failure(emptyResult(), "AVAILABILITY_CHECK_FAILED", message,
        "Check the ServiceForge API response and retry; do not assume the technician is available.");
    }
  };
}

class BackendHttpError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly action: string
  ) {
    super(message);
  }
}

async function fetchJson<T>(url: string, fetcher: FetchLike): Promise<T> {
  let response: Response;
  try {
    response = await fetcher(url, { method: "GET", headers: { Accept: "application/json" } });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new BackendHttpError("BACKEND_TIMEOUT", "ServiceForge did not respond in time.",
        "Check that the backend is responsive at localhost:8080 and retry.");
    }
    throw error;
  }

  if (!response.ok) {
    if (response.status === 404) {
      throw new BackendHttpError("BACKEND_NOT_FOUND", "The requested ServiceForge resource was not found.",
        "Verify the technician ID and ensure the backend API routes are available.");
    }
    throw new BackendHttpError("BACKEND_HTTP_ERROR",
      `ServiceForge returned HTTP ${response.status}.`,
      "Check backend logs and retry after correcting the API error.");
  }

  try {
    return await response.json() as T;
  } catch {
    throw new BackendHttpError("INVALID_BACKEND_RESPONSE", "ServiceForge returned invalid JSON.",
      "Check the backend endpoint response and retry.");
  }
}

function validateInput(value: unknown): AvailabilityInput {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Invalid input: expected an object.");
  }
  const input = value as Record<string, unknown>;
  const allowed = ["technicianId", "skill", "startTime", "endTime"];
  if (Object.keys(input).some((key) => allowed.indexOf(key) === -1)) {
    throw new Error("Invalid input: only technicianId, skill, startTime, and endTime are allowed.");
  }
  const hasId = isInteger(input.technicianId) && Number(input.technicianId) > 0;
  const hasSkill = typeof input.skill === "string" && input.skill.trim().length > 0;
  if (!hasId && !hasSkill) {
    throw new Error("Invalid input: provide a positive technicianId or a non-empty skill.");
  }
  if (input.technicianId !== undefined && !hasId) {
    throw new Error("Invalid input: technicianId must be a positive integer.");
  }
  if (input.skill !== undefined && !hasSkill) {
    throw new Error("Invalid input: skill must be a non-empty string.");
  }
  if (typeof input.startTime !== "string" || typeof input.endTime !== "string") {
    throw new Error("Invalid input: startTime and endTime are required local ISO date-time strings.");
  }
  return {
    technicianId: hasId ? Number(input.technicianId) : undefined,
    skill: hasSkill ? (input.skill as string).trim() : undefined,
    startTime: input.startTime,
    endTime: input.endTime
  };
}

function parseLocalDateTime(value: string): LocalDateTime {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?$/.exec(value);
  if (!match) {
    throw new Error("Invalid input: use local ISO date-time format YYYY-MM-DDTHH:mm:ss[.fraction], without a timezone.");
  }
  const [, yearText, monthText, dayText, hourText, minuteText, secondText, fraction = ""] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const second = Number(secondText);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth[month - 1]
      || hour > 23 || minute > 59 || second > 59) {
    throw new Error("Invalid input: startTime/endTime contains an invalid calendar date or time.");
  }

  const adjustedYear = year - (month <= 2 ? 1 : 0);
  const era = Math.floor(adjustedYear / 400);
  const yearOfEra = adjustedYear - era * 400;
  const adjustedMonth = month + (month > 2 ? -3 : 9);
  const dayOfYear = Math.floor((153 * adjustedMonth + 2) / 5) + day - 1;
  const dayOfEra = yearOfEra * 365 + Math.floor(yearOfEra / 4)
    - Math.floor(yearOfEra / 100) + dayOfYear;
  const days = era * 146097 + dayOfEra - 719468;
  const wholeSeconds = ((days * 24 + hour) * 60 + minute) * 60 + second;
  const nanos = Number((fraction + "000000000").slice(0, 9));
  return { seconds: wholeSeconds, nanos };
}

function isInteger(value: unknown): value is number {
  return typeof value === "number" && isFinite(value) && Math.floor(value) === value;
}

function compareLocalDateTime(left: LocalDateTime, right: LocalDateTime): number {
  if (left.seconds !== right.seconds) return left.seconds < right.seconds ? -1 : 1;
  if (left.nanos !== right.nanos) return left.nanos < right.nanos ? -1 : 1;
  return 0;
}

function addSeconds(value: LocalDateTime, seconds: number): LocalDateTime {
  return { seconds: value.seconds + seconds, nanos: value.nanos };
}

function success(result: AvailabilityResult): McpToolResult {
  return {
    content: [{ type: "text", text: JSON.stringify(result) }],
    structuredContent: result,
    isError: false
  };
}

function failure(
  result: AvailabilityResult,
  code: string,
  message: string,
  action: string
): McpToolResult {
  result.ok = false;
  result.available = null;
  result.error = { code, message, action };
  return {
    content: [{ type: "text", text: JSON.stringify(result) }],
    structuredContent: result,
    isError: true
  };
}
