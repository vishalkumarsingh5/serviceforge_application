# Task Backlog — ServiceForge Target Engineering

**Date:** 2026-12-11  
**Organized by:** Wave → Module → Task

---

## Wave 1 — Foundation

| ID | Task | Module | Priority | Depends On | Est. Hours | Route |
|----|------|--------|----------|------------|:----------:|-------|
| T-101 | Create bounded-context package structure | backend/all | P0 | — | 2 | Automated |
| T-102 | Define TechnicianRepository interface | data | P0 | T-101 | 1 | Automated |
| T-103 | Define JobRepository interface | data | P0 | T-101 | 1 | Automated |
| T-104 | Define PartRepository interface | data | P0 | T-101 | 1 | Automated |
| T-105 | Define ReservationRepository interface | data | P0 | T-101 | 1 | Automated |
| T-106 | Refactor MockDataStore to implement repository interfaces | data | P0 | T-102–105 | 4 | Agent-assisted |
| T-107 | Refactor services to inject repository interfaces | scheduling, inventory | P0 | T-106 | 3 | Agent-assisted |
| T-108 | Create GlobalExceptionHandler | common | P0 | T-101 | 2 | Automated |
| T-109 | Remove try-catch blocks from controllers | scheduling, inventory | P0 | T-108 | 2 | Automated |
| T-110 | Add `/api/v1/` prefix to all controllers | all controllers | P1 | T-101 | 1 | Automated |
| T-111 | Add 301 redirects for legacy paths | common/config | P2 | T-110 | 1 | Automated |
| T-112 | Update frontend `environment.ts` base URL | frontend | P1 | T-110 | 0.5 | Automated |
| T-113 | Update all backend tests for new packages/paths | all | P0 | T-101–110 | 3 | Automated |

**Wave 1 total:** ~22.5 hours

---

## Wave 2 — Security

| ID | Task | Module | Priority | Depends On | Est. Hours | Route |
|----|------|--------|----------|------------|:----------:|-------|
| T-201 | Create User model with role enum | identity | P0 | T-101 | 1 | Automated |
| T-202 | Add User seed data to MockDataStore | data | P0 | T-201 | 1 | Automated |
| T-203 | Implement JwtUtil (generate, validate, extract claims) | identity | P0 | — | 2 | Agent-assisted |
| T-204 | Implement JwtAuthFilter | identity | P0 | T-203 | 2 | Agent-assisted |
| T-205 | Implement SecurityConfig (filter chain, RBAC) | identity | P0 | T-204 | 2 | Agent-assisted |
| T-206 | Create AuthController (login, refresh) | identity | P0 | T-203, T-205 | 2 | Automated |
| T-207 | Create UserController (GET /users/me) | identity | P1 | T-205 | 1 | Automated |
| T-208 | Fix Idempotency-Key `required=true` in controller | inventory | P1 | — | 0.5 | Automated |
| T-209 | Frontend: Create AuthService | frontend/auth | P0 | T-206 | 2 | Automated |
| T-210 | Frontend: Create LoginComponent | frontend/auth | P0 | T-209 | 3 | Automated |
| T-211 | Frontend: Create AuthInterceptor (JWT header injection) | frontend/auth | P0 | T-209 | 1 | Automated |
| T-212 | Frontend: Create AuthGuard | frontend/auth | P0 | T-209 | 1 | Automated |
| T-213 | Update existing backend tests with auth headers | all | P0 | T-205 | 3 | Automated |
| T-214 | Write security-specific tests (auth, RBAC) | identity | P0 | T-205 | 3 | Agent-assisted |

**Wave 2 total:** ~24.5 hours

---

## Wave 3 — Feature Completion

| ID | Task | Module | Priority | Depends On | Est. Hours | Route |
|----|------|--------|----------|------------|:----------:|-------|
| T-301 | Create JobService with status transition validation | scheduling | P0 | T-107 | 3 | Agent-assisted |
| T-302 | Add PUT /api/v1/jobs/{id}/status endpoint | scheduling | P0 | T-301 | 1 | Automated |
| T-303 | Add `status` field to PartReservation model | inventory | P0 | — | 1 | Automated |
| T-304 | Implement reservation cancellation + stock restoration | inventory | P0 | T-303 | 3 | Agent-assisted |
| T-305 | Add DELETE /api/v1/jobs/{jobId}/reservations/{id} endpoint | inventory | P0 | T-304 | 1 | Automated |
| T-306 | Add Part.restoreStock() method | inventory | P0 | — | 0.5 | Automated |
| T-307 | Add PUT /api/v1/parts/{id}/restock endpoint | inventory | P1 | T-306 | 1 | Automated |
| T-308 | Add GET /api/v1/jobs/{jobId}/reservations endpoint | inventory | P1 | — | 1 | Automated |
| T-309 | Cancellation triggers stock restoration on job cancel | scheduling + inventory | P1 | T-301, T-304 | 2 | Agent-assisted |
| T-310 | Update MockDataStore for new operations | data | P0 | T-301–308 | 2 | Agent-assisted |
| T-311 | Frontend: JobBookingComponent with form | frontend/scheduling | P1 | T-302 | 3 | Automated |
| T-312 | Frontend: Error toast notifications | frontend/shared | P1 | — | 2 | Automated |
| T-313 | Frontend: Loading spinners on data-fetching components | frontend/shared | P2 | — | 1 | Automated |
| T-314 | Write tests for all Wave 3 features | all | P0 | T-301–310 | 4 | Agent-assisted |

**Wave 3 total:** ~25.5 hours

---

## Wave 4 — State Management & Polish

| ID | Task | Module | Priority | Depends On | Est. Hours | Route |
|----|------|--------|----------|------------|:----------:|-------|
| T-401 | NgRx Store setup + root module | frontend | P0 | Wave 2 + 3 | 2 | Agent-assisted |
| T-402 | Auth store slice (actions, reducer, effects, selectors) | frontend/auth | P0 | T-401 | 3 | Agent-assisted |
| T-403 | Scheduling store slice | frontend/scheduling | P0 | T-401 | 3 | Agent-assisted |
| T-404 | Inventory store slice | frontend/inventory | P0 | T-401 | 3 | Agent-assisted |
| T-405 | Refactor components to use store.select() | frontend/all | P1 | T-402–404 | 3 | Automated |
| T-406 | Lazy-loaded feature modules (scheduling, inventory, admin) | frontend | P1 | T-405 | 2 | Automated |
| T-407 | SLF4J structured JSON logging configuration | backend | P2 | — | 1 | Automated |
| T-408 | Micrometer metrics + Spring Actuator | backend | P2 | — | 1 | Automated |
| T-409 | springdoc-openapi integration | backend | P2 | — | 1 | Automated |
| T-410 | Write NgRx tests (effects, reducers) | frontend | P1 | T-402–404 | 3 | Agent-assisted |

**Wave 4 total:** ~22 hours

---

## Backlog Summary

| Wave | Tasks | Est. Hours | Automated | Agent-Assisted |
|------|:-----:|:----------:|:---------:|:--------------:|
| 1 | 13 | 22.5 | 10 | 3 |
| 2 | 14 | 24.5 | 9 | 5 |
| 3 | 14 | 25.5 | 8 | 6 |
| 4 | 10 | 22.0 | 4 | 6 |
| **Total** | **51** | **94.5** | **31** | **20** |
