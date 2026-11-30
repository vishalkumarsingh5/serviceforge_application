# ServiceForge MCP Server

Local MCP server for dispatch workflows. It uses the official `@modelcontextprotocol/sdk` and
**stdio transport only**. MCP messages use stdin/stdout; diagnostics go to stderr.

## Architecture

- `src/server.ts` creates the MCP server and registers tools, resources, and prompt.
- `src/tools/` contains focused handlers that call ServiceForge HTTP APIs.
- `src/resources/` exposes selected read-only data, not internal store objects.
- `src/prompts/` guides dispatch preparation and requires confirmation before reservations.
- The ServiceForge backend is expected at `http://localhost:8080`.

## Available tools

- `get_technician_availability` — checks a technician's time window and travel-buffer gap.
- `get_part_stock` — looks up current stock by SKU.
- `reserve_part_for_job` — reserves a part only after explicit confirmation and requires an
  idempotency key.

## Available resources

- `serviceforge://catalog/parts` — exposes only SKU, name, and quantity on hand.
- `serviceforge://session/dispatch-brief` — compact current-day jobs, assigned technicians, and
  part reservations; JSON is limited to under 2 KB.

## Available prompt

- `prep-job-dispatch` — accepts `jobId`, checks the dispatch brief, technician, and parts, asks for
  confirmation, then allows reservation only after approval.

## Setup

1. Start the ServiceForge backend from `backend/` with `mvn spring-boot:run`.
2. From `mcp-server/`, install dependencies and compile:

   ```sh
   npm install
   npm run build
   ```

3. Configure your MCP client to launch the compiled entry point with Node. Example `mcp.json`
   (replace the path with the absolute path to this checkout):

   ```json
   {
     "mcpServers": {
       "serviceforge-dispatch": {
         "command": "node",
         "args": ["C:/path/to/ServiceForge/mcp-server/dist/server.js"],
         "env": {
           "SERVICEFORGE_BASE_URL": "http://localhost:8080"
         }
       }
     }
   }
   ```

The current implementation uses `http://localhost:8080` directly; `SERVICEFORGE_BASE_URL` is
included in the example but is not yet read by the server. The compiled entry point is
`dist/server.js` (not `dist/index.js`).

## Backend API status

The technician endpoints are present. Parts stock, parts catalog, reservation creation, and
reservation listing endpoints are not implemented in the current backend, so the related tools or
resources return actionable errors until those APIs are available.
