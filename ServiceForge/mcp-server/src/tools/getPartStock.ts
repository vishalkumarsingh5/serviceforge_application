/**
 * MCP tool for reading part stock from ServiceForge.
 *
 * Expected backend contract: GET /api/parts/{sku} returns
 * { sku: string, name: string, availableQuantity: number }.
 */

type JsonSchema = Record<string, unknown>;
type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

interface PartStock {
  sku: string;
  name: string;
  availableQuantity: number;
}

interface PartStockResult {
  ok: boolean;
  part: PartStock | null;
  error: { code: string; message: string; action: string } | null;
}

export interface McpToolResult {
  content: Array<{ type: "text"; text: string }>;
  structuredContent: PartStockResult;
  isError: boolean;
}

const API_BASE = "http://localhost:8080";

export const getPartStockTool = {
  name: "get_part_stock",
  description:
    "Look up the current available stock quantity for a part by SKU in ServiceForge. This is read-only and reports the latest quantity returned by the backend.",
  inputSchema: {
    type: "object",
    properties: {
      sku: {
        type: "string",
        minLength: 1,
        maxLength: 100,
        description: "Stock-keeping unit identifying the part."
      }
    },
    required: ["sku"],
    additionalProperties: false
  } satisfies JsonSchema,
  outputSchema: {
    type: "object",
    properties: {
      ok: { type: "boolean" },
      part: {
        anyOf: [
          {
            type: "object",
            properties: {
              sku: { type: "string" },
              name: { type: "string" },
              availableQuantity: { type: "integer", minimum: 0 }
            },
            required: ["sku", "name", "availableQuantity"],
            additionalProperties: false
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
    required: ["ok", "part", "error"],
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

export function registerGetPartStock(
  server: McpToolRegistrar,
  fetcher: FetchLike = globalThis.fetch
): void {
  server.registerTool(
    getPartStockTool.name,
    {
      description: getPartStockTool.description,
      inputSchema: getPartStockTool.inputSchema,
      outputSchema: getPartStockTool.outputSchema
    },
    (input) => createGetPartStockHandler(fetcher)(input)
  );
}

export function createGetPartStockHandler(fetcher: FetchLike = globalThis.fetch) {
  return async (rawInput: unknown): Promise<McpToolResult> => {
    const invalid = validateSku(rawInput);
    if (invalid) {
      return failure("INVALID_INPUT", invalid, "Provide a non-empty SKU of at most 100 characters.");
    }

    const sku = (rawInput as { sku: string }).sku.trim();
    const url = `${API_BASE}/api/parts/${encodeURIComponent(sku)}`;

    let response: Response;
    try {
      response = await fetcher(url, {
        method: "GET",
        headers: { Accept: "application/json" }
      });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        return failure("BACKEND_TIMEOUT", "ServiceForge did not respond in time.",
          "Check that the backend is responsive at localhost:8080, then retry.");
      }
      return failure("BACKEND_UNAVAILABLE", `Cannot reach ServiceForge at ${API_BASE}.`,
        "Start the backend and verify that localhost:8080 is reachable, then retry.");
    }

    if (response.status === 404) {
      return failure("PART_NOT_FOUND", `No part with SKU '${sku}' was found.`,
        "Check the SKU or retrieve the current parts catalog.");
    }
    if (!response.ok) {
      if (response.status === 501) {
        return failure("STOCK_API_NOT_IMPLEMENTED",
          "ServiceForge does not currently provide the parts stock API.",
          "Implement GET /api/parts/{sku} returning sku, name, and availableQuantity, then retry.");
      }
      return failure("BACKEND_HTTP_ERROR", `ServiceForge returned HTTP ${response.status}.`,
        "Check backend logs and the parts API, then retry.");
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      return failure("INVALID_BACKEND_RESPONSE", "ServiceForge returned invalid JSON.",
        "Check that GET /api/parts/{sku} returns a valid JSON stock record.");
    }

    const part = validatePartStock(payload, sku);
    if (!part) {
      return failure("INVALID_BACKEND_RESPONSE",
        "The stock response must include the requested SKU, a part name, and a non-negative whole-number availableQuantity.",
        "Check the response schema for GET /api/parts/{sku}.");
    }

    const result: PartStockResult = { ok: true, part, error: null };
    return {
      content: [{ type: "text", text: JSON.stringify(result) }],
      structuredContent: result,
      isError: false
    };
  };
}

function validateSku(input: unknown): string | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return "Expected an object with a sku field.";
  }
  const record = input as Record<string, unknown>;
  if (Object.keys(record).some((key) => key !== "sku")) {
    return "Only the sku field is allowed.";
  }
  if (typeof record.sku !== "string" || !record.sku.trim()) {
    return "sku must be a non-empty string.";
  }
  if (record.sku.trim().length > 100) {
    return "sku must be no longer than 100 characters.";
  }
  return null;
}

function validatePartStock(payload: unknown, requestedSku: string): PartStock | null {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  const part = payload as Record<string, unknown>;
  if (part.sku !== requestedSku
      || typeof part.name !== "string"
      || !part.name.trim()
      || !Number.isInteger(part.availableQuantity)
      || Number(part.availableQuantity) < 0) {
    return null;
  }
  return {
    sku: requestedSku,
    name: part.name,
    availableQuantity: Number(part.availableQuantity)
  };
}

function failure(code: string, message: string, action: string): McpToolResult {
  const result: PartStockResult = {
    ok: false,
    part: null,
    error: { code, message, action }
  };
  return {
    content: [{ type: "text", text: JSON.stringify(result) }],
    structuredContent: result,
    isError: true
  };
}
