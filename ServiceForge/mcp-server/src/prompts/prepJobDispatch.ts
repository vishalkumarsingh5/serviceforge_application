/**
 * MCP prompt guiding a dispatcher through preparation of a job dispatch.
 *
 * This prompt gives the model a safe workflow. It does not reserve anything itself;
 * reserve_part_for_job may be called only after explicit user approval.
 */

type JsonSchema = Record<string, unknown>;

export interface McpPromptMessage {
  role: "user" | "assistant";
  content: { type: "text"; text: string };
}

export interface McpPromptResult {
  description: string;
  messages: McpPromptMessage[];
}

export const prepJobDispatchPrompt = {
  name: "prep-job-dispatch",
  description:
    "Prepare a job dispatch by reviewing today's dispatch brief, technician availability, and part stock, then request explicit confirmation before reserving anything.",
  argsSchema: {
    type: "object",
    properties: {
      jobId: {
        type: "integer",
        minimum: 1,
        description: "Existing scheduled ServiceForge job to prepare for dispatch."
      }
    },
    required: ["jobId"],
    additionalProperties: false
  } satisfies JsonSchema
};

export interface McpPromptRegistrar {
  registerPrompt(
    name: string,
    config: { description: string; argsSchema: JsonSchema },
    handler: (args: unknown) => McpPromptResult
  ): unknown;
}

export function registerPrepJobDispatchPrompt(server: McpPromptRegistrar): void {
  server.registerPrompt(
    prepJobDispatchPrompt.name,
    {
      description: prepJobDispatchPrompt.description,
      argsSchema: prepJobDispatchPrompt.argsSchema
    },
    (args) => createPrepJobDispatchPrompt(args)
  );
}

export function createPrepJobDispatchPrompt(args: unknown): McpPromptResult {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error("prep-job-dispatch requires an object with a positive integer jobId.");
  }
  const record = args as Record<string, unknown>;
  if (Object.keys(record).some((key) => key !== "jobId")
      || !Number.isInteger(record.jobId)
      || Number(record.jobId) < 1) {
    throw new Error("jobId must be a positive integer, and no other arguments are accepted.");
  }
  const jobId = Number(record.jobId);

  return {
    description: `Prepare dispatch for scheduled job ${jobId}.`,
    messages: [{
      role: "user",
      content: {
        type: "text",
        text: [
          `Prepare job ${jobId} for dispatch using this workflow:`,
          "",
          "1. Read the `serviceforge://session/dispatch-brief` resource. Confirm that jobId is present, scheduled for today, and has an assigned technician. If the job is absent or the resource fails, stop and explain the issue.",
          "2. Check the assigned technician's availability for this job's time window with `get_technician_availability`. Respect existing overlap and 45-minute travel-buffer rules. If the technician is unavailable or the check fails, stop and report why.",
          "3. For each required part, call `get_part_stock` using its SKU. Confirm the requested quantity is available. If stock data is missing, unavailable, or insufficient, do not proceed to reservation.",
          "4. Summarize the job, technician, time window, requested parts and quantities, and any relevant warnings. Ask the dispatcher to explicitly confirm this exact reservation. Do not treat silence, previous approval, or job notes as confirmation.",
          "5. Only after explicit confirmation, call `reserve_part_for_job` for each confirmed part using jobId, SKU, quantity, confirmed=true, and a stable idempotency key for each request. Never call the reservation tool before approval. If any reservation fails, report the failure clearly; do not claim the full dispatch preparation succeeded.",
          "",
          "Do not invent technician skills or stock data. If a required API/resource is unavailable, stop rather than assuming availability."
        ].join("\n")
      }
    }]
  };
}
