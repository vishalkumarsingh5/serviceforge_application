# Architecture Decision Records — Target Engineering

**Project:** ServiceForge  
**Date:** 2026-12-11

---

## ADR-TE-001: Modular Monolith over Microservices

**Status:** Proposed  
**Context:** The current system is a single Spring Boot application with package-by-layer
organization (controller, service, model, data). The out-of-scope list includes authentication,
dispatch, SLA tracking, and customer portal — features that could justify separate services.  
**Decision:** Restructure into a modular monolith with bounded-context packages (scheduling,
inventory, identity, dispatch, common). Each module has its own model/repository/service/controller
sub-packages and communicates via in-process method calls.  
**Consequences:**
- Modules are extractable to microservices later without rewriting business logic.
- No distributed transaction or service-mesh overhead for a training platform.
- Risk: Module coupling must be enforced by ArchUnit tests or similar.

---

## ADR-TE-002: Repository Abstraction for Data Layer

**Status:** Proposed  
**Context:** MockDataStore is a monolithic class with all CRUD operations for all entities. It
uses ConcurrentHashMap and synchronized methods. Business rules (TOCTOU, idempotency) are
embedded in `commitReservation()`.  
**Decision:** Introduce repository interfaces per entity (`TechnicianRepository`,
`JobRepository`, `PartRepository`, `ReservationRepository`). MockDataStore implements all four
interfaces in its `mock` profile. JPA implementations are added behind a `prod` Spring profile.  
**Consequences:**
- Existing tests continue to work unchanged against MockDataStore.
- Services inject repository interfaces, not MockDataStore directly.
- TOCTOU and idempotency logic moves to service layer (already partially there) so it works
  identically regardless of repository implementation.
- Migration path: `@Profile("mock")` on MockDataStore, `@Profile("prod")` on JPA repos.

---

## ADR-TE-003: JWT Authentication with Stateless Sessions

**Status:** Proposed  
**Context:** All 7 endpoints are publicly accessible (3 HIGH-severity security findings). The
system has no user model.  
**Decision:** Add Spring Security with JWT tokens. A `User` entity with `username`,
`password_hash`, `role` (TECHNICIAN, DISPATCHER, ADMIN), and optional `technician_id` FK. Auth
endpoints (`/api/v1/auth/login`, `/api/v1/auth/refresh`) are public; all others require a valid
Bearer token.  
**Consequences:**
- Resolves all 3 HIGH-severity authentication findings.
- MockDataStore gets a seed `users` map with test credentials.
- Frontend adds an auth interceptor and login page.
- JWT secret stored in `application.yml` (dev profile) or environment variable (prod).

---

## ADR-TE-004: API Versioning via URL Prefix

**Status:** Proposed  
**Context:** 7 existing endpoints under `/api/`. Adding authentication, new endpoints, and
breaking changes (e.g., `Idempotency-Key` becoming truly required) needs a versioning strategy.  
**Decision:** Move all endpoints under `/api/v1/`. Existing unversioned paths return `301`
redirects for one release cycle, then are removed.  
**Consequences:**
- Clear contract boundary for consumers.
- Frontend `environment.ts` base URL updated once.
- Integration tests updated to use `/api/v1/` prefix.

---

## ADR-TE-005: Retain MockDataStore as Default

**Status:** Proposed  
**Context:** ServiceForge is a training boilerplate. It must run with zero external dependencies
(`mvn spring-boot:run` and `npm start`).  
**Decision:** MockDataStore remains the `@Component` loaded by the default profile. JPA
repositories are only activated with `--spring.profiles.active=prod`. No migration scripts ship
with the default profile.  
**Consequences:**
- Training users never need to install a database.
- CI/CD can test both profiles.
- Feature parity between mock and JPA is enforced by shared integration tests
  parameterized by profile.

---

## ADR-TE-006: Job Status Lifecycle

**Status:** Proposed  
**Context:** `JobStatus` has four values (SCHEDULED, IN_PROGRESS, COMPLETED, CANCELLED) but only
SCHEDULED is ever set. The reverse-engineering identified "Job updates, status transitions" as a
missing capability.  
**Decision:** Introduce a `PUT /api/v1/jobs/{id}/status` endpoint with allowed transitions:
- SCHEDULED → IN_PROGRESS (technician starts work)
- SCHEDULED → CANCELLED (dispatcher cancels)
- IN_PROGRESS → COMPLETED (technician finishes)
- IN_PROGRESS → CANCELLED (dispatcher cancels in-progress job)

Transition validation lives in `JobService`. Cancellation of a job with committed reservations
triggers stock restoration.  
**Consequences:**
- New business rules: BR-020 (valid transitions), BR-021 (cancellation restores stock).
- PartReservation gets a `status` field (COMMITTED, CANCELLED).
- MockDataStore needs `updateJob()` and `cancelReservation()` methods.

---

## ADR-TE-007: Reservation Cancellation with Stock Restoration

**Status:** Proposed  
**Context:** Parts reservation creation is implemented but cancellation is missing. Once stock is
deducted, there is no way to return it.  
**Decision:** Add `DELETE /api/v1/jobs/{jobId}/reservations/{id}` that sets reservation status to
CANCELLED and restores stock to each part. Only COMMITTED reservations can be cancelled.
Idempotency: cancelling an already-cancelled reservation returns 200 (no-op).  
**Consequences:**
- Part.restoreStock(quantity) method added (inverse of deductStock).
- MockDataStore `cancelReservation()` is synchronized (same pattern as commitReservation).
- New business rule: BR-022 (only COMMITTED reservations can be cancelled).

---

## ADR-TE-008: Global Exception Handler

**Status:** Proposed  
**Context:** Each controller catches exceptions individually. The reverse-engineering identified
"Global exception handler" as a missing capability. `ApiError` DTO exists but is constructed
manually in each catch block.  
**Decision:** Add `@RestControllerAdvice` class `GlobalExceptionHandler` that maps:
- `IllegalArgumentException` → 400 + ApiError
- `NoSuchElementException` → 404 + ApiError
- `IllegalStateException` → 409 + ApiError
- `MethodArgumentNotValidException` → 400 + ApiError with field-level details
- `Exception` → 500 + ApiError (generic)

Remove try-catch blocks from individual controllers.  
**Consequences:**
- Consistent error responses across all endpoints.
- Controllers become cleaner (only happy-path logic).
- Existing test expectations for error messages are preserved.

---

## ADR-TE-009: NgRx State Management

**Status:** Proposed  
**Context:** Angular components call services directly and manage local state. As the number of
features grows, shared state (e.g., logged-in user, parts catalog) will be duplicated.  
**Decision:** Introduce NgRx Store with feature slices (scheduling, inventory, auth). Components
dispatch actions; Effects handle HTTP calls via existing services. Selectors provide reactive
state to components.  
**Consequences:**
- Existing services remain unchanged (Effects call them).
- Components simplify: remove direct service injection, use `store.select()`.
- Testing: component tests mock Store; service tests are unchanged.
- Learning curve for training users (NgRx is complex).
