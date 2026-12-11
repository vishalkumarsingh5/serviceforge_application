# Target Architecture — ServiceForge

**Version:** 1.0  
**Date:** 2026-12-11  
**Agent:** Architect Agent  
**Baseline:** Reverse-engineering corpus (approved 2026-12-10)

---

## 1. Vision

Evolve ServiceForge from a monolithic Spring Boot + Angular prototype with in-memory storage into
a production-ready, modular Field Service Management platform that retains all existing business
rules while adding the capabilities currently listed as out-of-scope.

---

## 2. Architecture Style

| Aspect | Current State | Target State |
|--------|--------------|--------------|
| Java version | Java 17 | **Java 21** (records, virtual threads, pattern matching) |
| Backend framework | Spring Boot 3.2.5 | **Spring Boot 4.x** (Spring Framework 7, Jakarta EE 11) |
| Backend structure | Single Spring Boot app, package-by-layer | Modular monolith with bounded-context packages (scheduling, inventory, identity, dispatch) extractable to services |
| Data persistence | In-memory MockDataStore (ConcurrentHashMap) | Repository abstraction; MockDataStore remains the default profile; JPA/Postgres available via `prod` profile |
| Authentication | None | Spring Security 7 + JWT; OAuth2 for external IdP integration |
| Authorization | None | Role-based access control (DISPATCHER, TECHNICIAN, ADMIN) |
| API style | REST (7 endpoints) | REST preserved; OpenAPI spec generated; versioned `/api/v1/` prefix |
| Frontend framework | Angular 17 + TypeScript 5.4 | **React 19 + TypeScript 5.6+** (full rewrite) |
| Frontend build | Angular CLI + Webpack | **Vite** (10–20× faster HMR) |
| State management | None (local state in components) | **Zustand** stores + **TanStack Query** for data fetching |
| Observability | None | Structured logging (SLF4J + Logback JSON), Micrometer metrics, Spring Actuator |
| Testing | Unit tests only (34 AC) | Unit + integration + contract + E2E tests; regression baseline preserved |

> **See [modernization-roadmap.md](./modernization-roadmap.md) for the detailed 3-track, 7-week migration plan.**

---

## 3. Target Module Boundaries

```
com.serviceforge
├── scheduling/          # Technician, Job, availability, travel buffer (F-001)
│   ├── model/
│   ├── repository/
│   ├── service/
│   └── controller/
├── inventory/           # Part, PartReservation, stock management (F-002)
│   ├── model/
│   ├── repository/
│   ├── service/
│   └── controller/
├── identity/            # User, Role, authentication, authorization (NEW)
│   ├── model/
│   ├── config/
│   └── controller/
├── dispatch/            # Job assignment, mobile dispatch, SLA (FUTURE)
├── common/              # ApiError, shared DTOs, exception handlers, config
│   ├── dto/
│   ├── exception/
│   └── config/
└── data/                # MockDataStore (retained), Repository interfaces
    ├── mock/
    └── jpa/             # JPA implementations behind feature flag
```

---

## 4. Data Architecture

### 4.1 Repository Abstraction

Introduce interfaces (`TechnicianRepository`, `JobRepository`, `PartRepository`,
`ReservationRepository`) that MockDataStore already satisfies. JPA implementations are added
behind a Spring profile (`prod`) without changing existing behavior.

### 4.2 Entity Mapping

| Current Entity | Target Table | Key Changes |
|---------------|-------------|-------------|
| Technician | `technicians` | Add `email`, `phone`, `skills` (JSON), `active` flag |
| Job | `jobs` | Add `description`, `priority`, `created_at`, `updated_at`; FK to `technicians` |
| Part | `parts` | Add `min_stock_level`, `unit_cost`, `category`; unique constraint on `sku` |
| PartReservation | `part_reservations` | Add `status` (PENDING/COMMITTED/CANCELLED), `created_at` |
| PartReservationLine | `part_reservation_lines` | FK to `part_reservations` and `parts` |
| — (new) | `users` | `id`, `username`, `password_hash`, `role`, `technician_id` (nullable FK) |

### 4.3 Migration Safety

All entity changes follow the migration-safety-skill: add fields with defaults, never remove
existing fields in the same release, update MockDataStore seed data to populate new fields.

---

## 5. API Target State

### 5.1 Versioning

All endpoints move under `/api/v1/`. The unversioned paths redirect with `301` for one release
cycle.

### 5.2 New Endpoints (Target)

| Method | Path | Purpose | Module |
|--------|------|---------|--------|
| POST | `/api/v1/auth/login` | Authenticate, return JWT | identity |
| POST | `/api/v1/auth/refresh` | Refresh JWT token | identity |
| GET | `/api/v1/users/me` | Current user profile | identity |
| PUT | `/api/v1/jobs/{id}/status` | Transition job status | scheduling |
| DELETE | `/api/v1/jobs/{jobId}/reservations/{id}` | Cancel reservation, restore stock | inventory |
| GET | `/api/v1/jobs/{jobId}/reservations` | List reservations for a job | inventory |
| PUT | `/api/v1/parts/{id}/restock` | Replenish part stock | inventory |

### 5.3 Existing Endpoints — Changes

| Endpoint | Change |
|----------|--------|
| POST `/api/jobs` | Move to `/api/v1/jobs`; require Bearer token; `Idempotency-Key` optional |
| POST `/api/jobs/{jobId}/reservations` | Move to `/api/v1/jobs/{jobId}/reservations`; mark `Idempotency-Key` as `required=true` in controller annotation (fixes security finding) |
| All GET endpoints | Move to `/api/v1/`; require Bearer token with DISPATCHER or TECHNICIAN role |

---

## 6. Security Architecture

### 6.1 Authentication

- Spring Security filter chain with `OncePerRequestFilter` for JWT validation.
- Stateless session (`SessionCreationPolicy.STATELESS`).
- `/api/v1/auth/**` endpoints are permitAll; all others require authentication.

### 6.2 Authorization Matrix

| Role | Technicians (R) | Jobs (R) | Jobs (W) | Parts (R) | Reservations (W) | Users (R) | Restock |
|------|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| TECHNICIAN | ✓ | Own only | — | ✓ | — | Own only | — |
| DISPATCHER | ✓ | ✓ | ✓ | ✓ | ✓ | — | — |
| ADMIN | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |

---

## 7. Frontend Target Architecture

### 7.1 State Management

Introduce NgRx Store for technician list, job list, parts catalog, and reservation state.
Components dispatch actions; side effects handled by NgRx Effects calling existing services.

### 7.2 Routing & Guards

- `AuthGuard` on all routes except `/login`.
- Role-based route guards for admin-only screens.
- Lazy-loaded feature modules: `scheduling`, `inventory`, `admin`.

### 7.3 Error Handling

- Global HTTP interceptor catches 401 (redirect to login), 400/404 (toast notification),
  500 (error page).
- Loading spinners on all data-fetching components.

---

## 8. NFR Allocations

| NFR | Target | Mechanism |
|-----|--------|-----------|
| Response time (p95) | < 200 ms for reads, < 500 ms for writes | MockDataStore inherently fast; JPA profile adds connection pool tuning |
| Concurrency | 50 simultaneous users | Thread-safe MockDataStore preserved; JPA uses optimistic locking |
| Availability | 99.5% (non-HA for training platform) | Health checks via Spring Actuator |
| Data integrity | Zero lost reservations | Existing TOCTOU protection retained; JPA adds `@Version` |
| Test coverage | ≥ 90% line coverage on service layer | Existing 34 AC + new AC for added features |

---

## 9. Constraints & Decisions

| ID | Decision | Rationale |
|----|----------|-----------|
| TD-001 | Retain MockDataStore as default profile | Training boilerplate must remain runnable without external dependencies |
| TD-002 | Modular monolith, not microservices | System complexity does not justify distributed deployment; modules are extractable later |
| TD-003 | JWT not OAuth2 for v1 | Simpler for training; OAuth2 adapter planned for v2 |
| TD-004 | No WebSocket in v1 | Real-time updates deferred; polling acceptable for training |
| TD-005 | Constructor injection only | Existing convention; enforced by architecture tests |

---

## 10. Traceability

Every target capability traces back to either an existing reverse-engineering finding or an
explicit gap identified in `specification-evidence.json → scope_boundaries.out_of_scope`.

| Target Capability | Source |
|-------------------|--------|
| Auth & RBAC | Security finding: missing_authentication (HIGH) × 3 |
| Job status transitions | Partial: Job Management — missing status transitions |
| Reservation cancellation | Partial: Parts Reservation — missing cancellation |
| API versioning | Best practice; no existing finding |
| Global exception handler | Partial: Error Handling — missing global handler |
| Idempotency-Key required annotation fix | Security finding: optional_idempotency_key (MEDIUM) |

---

## Approval Gate

**Status:** AWAITING HUMAN APPROVAL

This architecture must be approved before proceeding to Step 2 (Planning & Routing).
