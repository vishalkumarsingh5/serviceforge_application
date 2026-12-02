/**
 * MCP resource with a compact dispatch snapshot for the current local day.
 *
 * Expected reservation API: GET /api/jobs/{jobId}/parts/reservations.
 * The resource projects only job, assigned technician, and reservation fields; it never exposes
 * MockDataStore or unrelated API fields.
 */

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

interface Technician {
  id: number;
  name: string;
}

interface Job {
  id: number;
  technicianId: number;
  customerName: string;
  startTime: string;
  endTime: string;
  status: string;
}

interface Reservation {
  id?: number | string;
  reservationId?: number | string;
  sku: string;
  quantity: number;
  status?: string;
}

interface DispatchJob {
  jobId: number;
  customerName: string;
  startTime: string;
  endTime: string;
  technician: Technician;
  reservations: Reservation[];
}

interface DispatchBrief {
  date: string;
  jobs: DispatchJob[];
  truncated: boolean;
  omittedJobs: number;
}

interface McpResourceContents {
  contents: Array<{ uri: string; mimeType: "application/json"; text: string }>;
}

const API_BASE = "http://localhost:8080";
const RESOURCE_URI = "serviceforge://session/dispatch-brief";
const MAX_JSON_BYTES = 2048;

export const dispatchBriefResource = {
  name: "dispatch_brief",
  uri: RESOURCE_URI,
  description:
    "Compact current-day dispatch brief: scheduled jobs, assigned technicians, and their existing part reservations. JSON output is kept below 2 KB."
};

export interface McpResourceRegistrar {
  registerResource(
    name: string,
    uri: string,
    config: { description: string; mimeType: string },
    handler: (uri: URL) => Promise<McpResourceContents>
  ): unknown;
}

export function registerDispatchBriefResource(
  server: McpResourceRegistrar,
  fetcher: FetchLike = globalThis.fetch,
  now: () => Date = () => new Date()
): void {
  server.registerResource(
    dispatchBriefResource.name,
    dispatchBriefResource.uri,
    { description: dispatchBriefResource.description, mimeType: "application/json" },
    (uri) => readDispatchBrief(uri.toString(), fetcher, now)
  );
}

export async function readDispatchBrief(
  requestedUri: string = RESOURCE_URI,
  fetcher: FetchLike = globalThis.fetch,
  now: () => Date = () => new Date()
): Promise<McpResourceContents> {
  if (requestedUri !== RESOURCE_URI) {
    throw new Error(`Unknown resource URI '${requestedUri}'. Use ${RESOURCE_URI}.`);
  }

  const date = formatLocalDate(now());
  const technicians = await fetchJson<Technician[]>(`${API_BASE}/api/technicians`, fetcher);
  if (!Array.isArray(technicians)) {
    throw new Error("Invalid GET /api/technicians response: expected an array.");
  }

  const jobsByTechnician = await Promise.all(technicians.map(async (technician) => {
    validateTechnician(technician);
    const jobs = await fetchJson<Job[]>(
      `${API_BASE}/api/technicians/${encodeURIComponent(String(technician.id))}/jobs`,
      fetcher
    );
    if (!Array.isArray(jobs)) {
      throw new Error(`Invalid jobs response for technician ${technician.id}: expected an array.`);
    }
    return { technician, jobs };
  }));

  const todays: DispatchJob[] = [];
  for (const { technician, jobs } of jobsByTechnician) {
    for (const job of jobs) {
      validateJob(job, technician.id);
      if (job.status !== "SCHEDULED" || !overlapsLocalDate(job.startTime, job.endTime, date)) continue;

      const reservations = await fetchJson<Reservation[]>(
        `${API_BASE}/api/jobs/${encodeURIComponent(String(job.id))}/parts/reservations`,
        fetcher
      );
      if (!Array.isArray(reservations) || !reservations.every(isReservation)) {
        throw new Error(`Invalid reservations response for job ${job.id}: expected an array of SKU and quantity records.`);
      }

      todays.push({
        jobId: job.id,
        customerName: job.customerName,
        startTime: job.startTime,
        endTime: job.endTime,
        technician: { id: technician.id, name: technician.name },
        reservations: reservations.map(projectReservation)
      });
    }
  }

  const brief = fitUnderByteLimit(date, todays);
  return {
    contents: [{
      uri: RESOURCE_URI,
      mimeType: "application/json",
      text: JSON.stringify(brief)
    }]
  };
}

async function fetchJson<T>(url: string, fetcher: FetchLike): Promise<T> {
  let response: Response;
  try {
    response = await fetcher(url, { method: "GET", headers: { Accept: "application/json" } });
  } catch {
    throw new Error(`Cannot reach ServiceForge at ${API_BASE}. Start the backend and retry.`);
  }
  if (!response.ok) {
    if (response.status === 404 || response.status === 501) {
      if (url.includes("/parts/reservations")) {
        throw new Error(
          "The dispatch brief requires GET /api/jobs/{jobId}/parts/reservations, which is not available. Implement the Feature 2 reservation read API; reservations are not reported as empty."
        );
      }
      throw new Error(`ServiceForge resource not found at ${url}. Verify the API route and retry.`);
    }
    throw new Error(`ServiceForge returned HTTP ${response.status} for ${url}. Check the backend and retry.`);
  }
  try {
    return await response.json() as T;
  } catch {
    throw new Error(`ServiceForge returned invalid JSON for ${url}.`);
  }
}

function fitUnderByteLimit(date: string, allJobs: DispatchJob[]): DispatchBrief {
  const result: DispatchBrief = { date, jobs: [], truncated: false, omittedJobs: 0 };
  for (let index = 0; index < allJobs.length; index++) {
    const candidateJobs = [...result.jobs, allJobs[index]];
    const omitted = allJobs.length - candidateJobs.length;
    const candidate: DispatchBrief = {
      date,
      jobs: candidateJobs,
      truncated: omitted > 0,
      omittedJobs: omitted
    };
    if (utf8Bytes(JSON.stringify(candidate)) > MAX_JSON_BYTES) {
      result.truncated = true;
      result.omittedJobs = allJobs.length - result.jobs.length;
      break;
    }
    result.jobs = candidateJobs;
  }
  if (utf8Bytes(JSON.stringify(result)) > MAX_JSON_BYTES) {
    throw new Error("Dispatch brief metadata exceeds the 2 KB JSON limit.");
  }
  return result;
}

function validateTechnician(value: Technician): void {
  if (!value || !Number.isInteger(value.id) || typeof value.name !== "string" || !value.name.trim()) {
    throw new Error("ServiceForge returned a technician with invalid id or name.");
  }
}

function validateJob(value: Job, technicianId: number): void {
  if (!value
      || !Number.isInteger(value.id)
      || value.technicianId !== technicianId
      || typeof value.customerName !== "string"
      || typeof value.startTime !== "string"
      || typeof value.endTime !== "string"
      || typeof value.status !== "string"
      || !isValidLocalDateTime(value.startTime)
      || !isValidLocalDateTime(value.endTime)
      || value.startTime >= value.endTime) {
    throw new Error(`ServiceForge returned an invalid job for technician ${technicianId}.`);
  }
}

function isReservation(value: unknown): value is Reservation {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  return typeof record.sku === "string"
    && Number.isInteger(record.quantity)
    && Number(record.quantity) > 0;
}

function projectReservation(reservation: Reservation): Reservation {
  const projected: Reservation = { sku: reservation.sku, quantity: reservation.quantity };
  if (typeof reservation.id === "number" || typeof reservation.id === "string") projected.id = reservation.id;
  if (typeof reservation.reservationId === "number" || typeof reservation.reservationId === "string") {
    projected.reservationId = reservation.reservationId;
  }
  if (typeof reservation.status === "string") projected.status = reservation.status;
  return projected;
}

function overlapsLocalDate(start: string, end: string, date: string): boolean {
  const dateStart = `${date}T00:00:00`;
  const nextDateStart = `${nextLocalDate(date)}T00:00:00`;
  return start < nextDateStart && end > dateStart;
}

function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function nextLocalDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  const next = new Date(year, month - 1, day + 1);
  return formatLocalDate(next);
}

function isValidLocalDateTime(value: string): boolean {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,9})?$/.exec(value);
  if (!match) return false;
  const [, date, hour, minute, second] = match;
  const [year, month, day] = date.split("-").map(Number);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const monthDays = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return month >= 1 && month <= 12
    && day >= 1 && day <= monthDays[month - 1]
    && Number(hour) <= 23 && Number(minute) <= 59 && Number(second) <= 59;
}

function utf8Bytes(text: string): number {
  return new TextEncoder().encode(text).length;
}
