import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

import { createGetTechnicianAvailabilityHandler } from "./tools/getTechnicianAvailability.js";
import { createGetPartStockHandler } from "./tools/getPartStock.js";
import { createReservePartForJobHandler } from "./tools/reservePartForJob.js";
import {
  PARTS_CATALOG_URI,
  readPartsCatalogResource
} from "./resources/partsCatalog.js";
import {
  dispatchBriefResource,
  readDispatchBrief
} from "./resources/dispatchBrief.js";
import { createPrepJobDispatchPrompt } from "./prompts/prepJobDispatch.js";

const server = new McpServer({
  name: "serviceforge-mcp-server",
  version: "0.1.0"
});

server.registerTool(
  "get_technician_availability",
  {
    description:
      "Check a technician's availability for a time window, including overlap and the 45-minute travel gap. Skill lookup is unsupported until ServiceForge exposes skill data.",
    inputSchema: {
      technicianId: z.number().int().positive().optional(),
      skill: z.string().trim().min(1).optional(),
      startTime: z.string(),
      endTime: z.string()
    },
    outputSchema: {
      ok: z.boolean(),
      available: z.boolean().nullable(),
      technician: z.object({ id: z.number(), name: z.string() }).nullable(),
      window: z.object({ startTime: z.string(), endTime: z.string() }).nullable(),
      conflicts: z.array(z.object({
        jobId: z.number(),
        startTime: z.string(),
        endTime: z.string(),
        reason: z.enum(["overlap", "travel_buffer"])
      })),
      error: z.object({ code: z.string(), message: z.string(), action: z.string() }).nullable(),
      warning: z.string().nullable()
    }
  },
  async (input) => {
    const result = await createGetTechnicianAvailabilityHandler()(input);
    return {
      content: result.content,
      structuredContent: { ...result.structuredContent },
      isError: result.isError
    };
  }
);

server.registerTool(
  "get_part_stock",
  {
    description: "Retrieve current available stock for a ServiceForge part SKU.",
    inputSchema: { sku: z.string().trim().min(1).max(100) },
    outputSchema: {
      ok: z.boolean(),
      part: z.object({
        sku: z.string(),
        name: z.string(),
        availableQuantity: z.number().int().nonnegative()
      }).nullable(),
      error: z.object({ code: z.string(), message: z.string(), action: z.string() }).nullable()
    }
  },
  async (input) => {
    const result = await createGetPartStockHandler()(input);
    return {
      content: result.content,
      structuredContent: { ...result.structuredContent },
      isError: result.isError
    };
  }
);

server.registerTool(
  "reserve_part_for_job",
  {
    description: "Reserve a part only after explicit dispatcher confirmation; retries must reuse the idempotency key.",
    inputSchema: {
      jobId: z.number().int().positive(),
      sku: z.string().trim().min(1).max(100),
      quantity: z.number().int().positive(),
      confirmed: z.literal(true),
      idempotencyKey: z.string().trim().min(8).max(200)
    },
    outputSchema: {
      ok: z.boolean(),
      reservation: z.object({
        id: z.union([z.number(), z.string()]).optional(),
        reservationId: z.union([z.number(), z.string()]).optional(),
        jobId: z.number(),
        sku: z.string(),
        quantity: z.number().int().positive(),
        status: z.string().optional()
      }).nullable(),
      error: z.object({ code: z.string(), message: z.string(), action: z.string() }).nullable()
    }
  },
  async (input) => {
    const result = await createReservePartForJobHandler()(input);
    return {
      content: result.content,
      structuredContent: { ...result.structuredContent },
      isError: result.isError
    };
  }
);

server.registerResource(
  "parts_catalog",
  PARTS_CATALOG_URI,
  {
    description: "Parts catalog exposing only SKU, name, and quantity on hand.",
    mimeType: "application/json"
  },
  async (uri) => {
    const result = await readPartsCatalogResource(uri.toString());
    return { contents: result.contents.map((content) => ({ ...content })) };
  }
);

server.registerResource(
  dispatchBriefResource.name,
  dispatchBriefResource.uri,
  {
    description: dispatchBriefResource.description,
    mimeType: "application/json"
  },
  async (uri) => {
    const result = await readDispatchBrief(uri.toString());
    return { contents: result.contents.map((content) => ({ ...content })) };
  }
);

server.registerPrompt(
  "prep-job-dispatch",
  {
    description: "Prepare a dispatch by checking the brief, technician, and parts, then ask for approval before reserving.",
    argsSchema: { jobId: z.number().int().positive() }
  },
  async ({ jobId }) => {
    const result = createPrepJobDispatchPrompt({ jobId });
    return {
      messages: result.messages.map((message) => ({
        role: message.role,
        content: { ...message.content }
      }))
    };
  }
);

async function main(): Promise<void> {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error: unknown) => {
  console.error("ServiceForge MCP server failed to start:", error);
  process.exitCode = 1;
});
