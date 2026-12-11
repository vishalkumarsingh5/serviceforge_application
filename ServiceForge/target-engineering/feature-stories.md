# Feature Stories — ServiceForge Target Engineering

**Date:** 2026-12-11  
**Source:** specification-evidence.json features + out-of-scope gaps  
**Format:** Each story includes acceptance criteria traceable to the original AC IDs.

---

## Epic 1: Foundation & Code Structure

### S-101: Package restructure to bounded contexts
**As a** developer  
**I want** the backend organized by bounded context (scheduling, inventory, identity, common, data)  
**So that** modules can evolve independently and are extractable to services.

**Acceptance Criteria:**
1. All existing classes are relocated to their bounded-context package.
2. No cross-module imports bypass the public API of another module.
3. All 34 existing acceptance criteria pass without modification.

---

### S-102: Repository abstraction
**As a** developer  
**I want** repository interfaces for each entity so that MockDataStore and JPA can be swapped via Spring profile.

**Acceptance Criteria:**
1. `TechnicianRepository`, `JobRepository`, `PartRepository`, `ReservationRepository` interfaces exist.
2. MockDataStore implements all four interfaces.
3. Services inject interfaces, not MockDataStore directly.
4. Synchronized/TOCTOU behavior is preserved (AC-002-16, AC-002-18, AC-002-19, AC-003-03).

---

### S-103: Global exception handler
**As an** API consumer  
**I want** consistent error responses from all endpoints  
**So that** I can handle errors uniformly.

**Acceptance Criteria:**
1. `GlobalExceptionHandler` maps `IllegalArgumentException` → 400, `NoSuchElementException` → 404, `IllegalStateException` → 409.
2. All existing error message strings are preserved (AC-001-02 through AC-002-18).
3. Controllers contain no try-catch blocks.

---

### S-104: API versioning
**As an** API consumer  
**I want** versioned endpoints under `/api/v1/`  
**So that** future breaking changes don't affect my integration.

**Acceptance Criteria:**
1. All 7 endpoints respond under `/api/v1/` prefix.
2. Legacy `/api/` paths return 301 redirects.
3. Frontend uses the new base URL.

---

## Epic 2: Security

### S-201: User authentication with JWT
**As a** dispatcher  
**I want** to log in with credentials and receive a token  
**So that** only authorized users can access the system.

**Acceptance Criteria:**
1. `POST /api/v1/auth/login` accepts username/password, returns JWT + refresh token.
2. `POST /api/v1/auth/refresh` accepts refresh token, returns new JWT.
3. All endpoints except `/api/v1/auth/**` require a valid Bearer token.
4. Expired/malformed/missing tokens return 401.
5. Seed users exist in MockDataStore for each role.

---

### S-202: Role-based access control
**As an** admin  
**I want** endpoints restricted by role  
**So that** technicians cannot perform dispatcher-only actions.

**Acceptance Criteria:**
1. TECHNICIAN role can only read own technician record and jobs.
2. DISPATCHER role can read all technicians/jobs/parts and create jobs/reservations.
3. ADMIN role has full access including user management and restocking.
4. Insufficient role returns 403.

---

### S-203: Frontend login flow
**As a** user  
**I want** a login screen that authenticates me before showing the app.

**Acceptance Criteria:**
1. Login page renders at `/login`.
2. Successful login stores JWT and navigates to dashboard.
3. AuthInterceptor adds `Authorization: Bearer <token>` to all API requests.
4. AuthGuard redirects unauthenticated users to `/login`.
5. 401 responses trigger redirect to `/login`.

---

## Epic 3: Feature Completion

### S-301: Job status transitions
**As a** dispatcher  
**I want** to update a job's status (start, complete, cancel)  
**So that** the system reflects the job lifecycle.

**Acceptance Criteria:**
1. `PUT /api/v1/jobs/{id}/status` accepts `{ "status": "IN_PROGRESS" | "COMPLETED" | "CANCELLED" }`.
2. Only valid transitions are allowed: SCHEDULED→IN_PROGRESS, SCHEDULED→CANCELLED, IN_PROGRESS→COMPLETED, IN_PROGRESS→CANCELLED.
3. Invalid transitions return 400 with descriptive error.
4. Existing travel buffer and conflict detection remain unchanged (AC-001-05, AC-001-06, AC-001-07).

---

### S-302: Reservation cancellation with stock restoration
**As a** dispatcher  
**I want** to cancel a part reservation and restore stock  
**So that** unused parts are available for other jobs.

**Acceptance Criteria:**
1. `DELETE /api/v1/jobs/{jobId}/reservations/{id}` sets reservation status to CANCELLED.
2. Stock is restored to each part's availableQuantity.
3. Already-cancelled reservations return 200 (idempotent).
4. Non-existent reservations return 404.
5. Existing reservation creation behavior unchanged (AC-002-01 through AC-002-20).

---

### S-303: Parts restocking
**As an** admin  
**I want** to replenish part stock  
**So that** depleted inventory can be restored.

**Acceptance Criteria:**
1. `PUT /api/v1/parts/{id}/restock` accepts `{ "quantity": N }` where N > 0.
2. Part's availableQuantity is increased by N.
3. Non-existent parts return 404.
4. Invalid quantity (zero, negative) returns 400.

---

### S-304: List reservations for a job
**As a** dispatcher  
**I want** to see all reservations for a specific job.

**Acceptance Criteria:**
1. `GET /api/v1/jobs/{jobId}/reservations` returns list of PartReservation entities.
2. Non-existent jobs return 404.
3. Jobs with no reservations return empty list.

---

### S-305: Job cancellation cascades to reservations
**As a** dispatcher  
**I want** cancelling a job to automatically cancel its reservations and restore stock.

**Acceptance Criteria:**
1. When a job transitions to CANCELLED, all COMMITTED reservations for that job are cancelled.
2. Stock is restored for each cancelled reservation.
3. Already-cancelled reservations are skipped (idempotent).

---

### S-306: Frontend job booking form
**As a** dispatcher  
**I want** a form to book jobs for technicians from the UI.

**Acceptance Criteria:**
1. Form collects technicianId, customerName, startTime, endTime.
2. Validation errors display inline.
3. Successful booking shows confirmation and refreshes calendar.
4. API errors display as toast notifications.

---

## Epic 4: State Management & Observability

### S-401: NgRx state management
**As a** frontend developer  
**I want** centralized state management  
**So that** shared data (auth, technicians, parts) is consistent across components.

**Acceptance Criteria:**
1. Auth store manages user, token, and role state.
2. Scheduling store manages technician and job lists.
3. Inventory store manages parts catalog and reservations.
4. All HTTP calls flow through NgRx Effects.
5. Components use `store.select()` instead of direct service calls.

---

### S-402: Observability (logging, metrics, health)
**As an** operator  
**I want** structured logs, metrics, and a health endpoint.

**Acceptance Criteria:**
1. Logs output as structured JSON (Logback configuration).
2. Spring Actuator `/actuator/health` endpoint responds with 200.
3. Micrometer metrics exposed at `/actuator/metrics`.
4. OpenAPI spec available at `/v3/api-docs`.
