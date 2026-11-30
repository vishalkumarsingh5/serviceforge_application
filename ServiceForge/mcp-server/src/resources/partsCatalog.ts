/**
 * MCP resource exposing only the public parts catalog fields.
 *
 * Expected backend contract: GET /api/parts returns an array of
 * { sku: string, name: string, quantityOnHand: number }.
 */

type JsonSchema = Record<string, unknown>;
type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

interface PartCatalogEntry {
  sku: string;
  name: string;
  quantityOnHand: number;
}

interface McpResourceContents {
  contents: Array<{
    uri: string;
    mimeType: "application/json";
    text: string;
  }>;
}

const API_BASE = "http://localhost:8080";
export const PARTS_CATALOG_URI = "serviceforge://catalog/parts";

export const partsCatalogResource = {
  name: "parts_catalog",
  uri: PARTS_CATALOG_URI,
  description: "Current parts catalog with SKU, name, and quantity on hand. Does not expose internal store data.",
  mimeType: "application/json",
  outputSchema: {
    type: "array",
    items: {
      type: "object",
      properties: {
        sku: { type: "string" },
        name: { type: "string" },
        quantityOnHand: { type: "integer", minimum: 0 }
      },
      required: ["sku", "name", "quantityOnHand"],
      additionalProperties: false
    }
  } satisfies JsonSchema
};

export interface McpResourceRegistrar {
  registerResource(
    name: string,
    uri: string,
    config: { description: string; mimeType: string },
    handler: (uri: URL) => Promise<McpResourceContents>
  ): unknown;
}

export function registerPartsCatalogResource(
  server: McpResourceRegistrar,
  fetcher: FetchLike = globalThis.fetch
): void {
  server.registerResource(
    partsCatalogResource.name,
    partsCatalogResource.uri,
    {
      description: partsCatalogResource.description,
      mimeType: partsCatalogResource.mimeType
    },
    (uri) => readPartsCatalogResource(uri.toString(), fetcher)
  );
}

export async function readPartsCatalogResource(
  requestedUri: string = PARTS_CATALOG_URI,
  fetcher: FetchLike = globalThis.fetch
): Promise<McpResourceContents> {
  if (requestedUri !== PARTS_CATALOG_URI) {
    throw new Error(`Unknown resource URI '${requestedUri}'. Use ${PARTS_CATALOG_URI}.`);
  }

  let response: Response;
  try {
    response = await fetcher(`${API_BASE}/api/parts`, {
      method: "GET",
      headers: { Accept: "application/json" }
    });
  } catch {
    throw new Error(
      `Cannot reach ServiceForge at ${API_BASE}. Start the backend and verify localhost:8080, then read the resource again.`
    );
  }

  if (response.status === 404 || response.status === 501) {
    throw new Error(
      "ServiceForge parts catalog API is not available. Implement GET /api/parts returning an array of parts, then retry."
    );
  }
  if (!response.ok) {
    throw new Error(
      `ServiceForge returned HTTP ${response.status} for GET /api/parts. Check backend logs and retry.`
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error("ServiceForge returned invalid JSON for the parts catalog. Check GET /api/parts.");
  }

  const catalog = projectCatalog(payload);
  if (!catalog) {
    throw new Error(
      "ServiceForge returned an invalid catalog. GET /api/parts must return an array with string sku, string name, and non-negative integer quantityOnHand fields."
    );
  }

  return {
    contents: [{
      uri: PARTS_CATALOG_URI,
      mimeType: "application/json",
      text: JSON.stringify(catalog)
    }]
  };
}

function projectCatalog(payload: unknown): PartCatalogEntry[] | null {
  if (!Array.isArray(payload)) return null;
  const projected: PartCatalogEntry[] = [];

  for (const value of payload) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const part = value as Record<string, unknown>;
    if (typeof part.sku !== "string"
        || !part.sku.trim()
        || typeof part.name !== "string"
        || !part.name.trim()
        || !Number.isInteger(part.quantityOnHand)
        || Number(part.quantityOnHand) < 0) {
      return null;
    }

    projected.push({
      sku: part.sku,
      name: part.name,
      quantityOnHand: Number(part.quantityOnHand)
    });
  }

  return projected;
}
