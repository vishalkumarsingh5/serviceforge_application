# Modernization Plan — ServiceForge

**Version:** 1.0  
**Date:** 2026-12-11  
**Agent:** Modernization Planning Agent

---

## 1. Migration Strategy

**Approach:** Incremental modernization in 4 waves. Each wave is independently deployable and
preserves backward compatibility with the previous wave. MockDataStore remains functional
throughout; JPA is additive.

### Wave 1 — Foundation (Weeks 1–2)
Restructure packages, introduce repository abstraction, global exception handler, API versioning.
No new features; existing tests must pass.

### Wave 2 — Security (Weeks 3–4)
Add Spring Security, JWT authentication, User model, role-based access control. Frontend adds
login page, auth interceptor, route guards.

### Wave 3 — Feature Completion (Weeks 5–7)
Job status transitions, reservation cancellation with stock restoration, parts restocking.
Frontend adds job booking form, error toasts, loading states.

### Wave 4 — State Management & Polish (Weeks 8–9)
NgRx integration, lazy-loaded modules, observability (logging, metrics, Actuator).

---

## 2. Wave Details

### Wave 1 — Foundation

| Task | Module | Effort | Risk |
|------|--------|--------|------|
| Restructure backend into bounded-context packages | All | Medium | Medium — many file moves |
| Create repository interfaces per entity | data | Low | Low |
| Refactor MockDataStore to implement repository interfaces | data | Medium | Medium — synchronized behavior must be preserved |
| Add GlobalExceptionHandler, remove per-controller try-catch | common | Low | Low |
| Move endpoints under `/api/v1/` prefix | All controllers | Low | Low |
| Add 301 redirects for legacy paths | common/config | Low | Low |
| Update all tests for new package structure and paths | All | Medium | Low |
| Update frontend `environment.ts` base URL | frontend | Low | Low |

**Validation:** All 34 existing acceptance criteria pass. No new features.

### Wave 2 — Security

| Task | Module | Effort | Risk |
|------|--------|--------|------|
| Add User model and seed data | identity, data | Low | Low |
| Implement JwtAuthFilter | identity | Medium | Medium — token validation |
| Implement SecurityConfig with RBAC | identity | Medium | Medium |
| Create AuthController (login, refresh) | identity | Medium | Low |
| Create UserController (GET /users/me) | identity | Low | Low |
| Fix Idempotency-Key `required=true` in controller | inventory | Low | Low |
| Frontend: LoginComponent | auth module | Medium | Low |
| Frontend: AuthService + AuthInterceptor | auth module | Medium | Low |
| Frontend: AuthGuard on all routes | auth module | Low | Low |
| Update existing API tests with auth headers | All | Medium | Low |

**Validation:** Unauthenticated requests return 401. Role-restricted endpoints enforce RBAC.

### Wave 3 — Feature Completion

| Task | Module | Effort | Risk |
|------|--------|--------|------|
| JobService with status transition validation | scheduling | Medium | Medium — new business rules |
| PUT /api/v1/jobs/{id}/status endpoint | scheduling | Low | Low |
| PartReservation status field (COMMITTED/CANCELLED) | inventory | Low | Low — migration-safety-skill |
| Reservation cancellation + stock restoration | inventory | Medium | Medium — synchronized |
| DELETE /api/v1/jobs/{jobId}/reservations/{id} endpoint | inventory | Low | Low |
| Parts restock endpoint | inventory | Low | Low |
| List reservations for job endpoint | inventory | Low | Low |
| Frontend: JobBookingComponent with form | scheduling | Medium | Low |
| Frontend: Error toast notifications | shared | Low | Low |
| Frontend: Loading spinners | shared | Low | Low |

**Validation:** Job lifecycle (SCHEDULED → IN_PROGRESS → COMPLETED). Reservation cancel restores stock.

### Wave 4 — State Management & Polish

| Task | Module | Effort | Risk |
|------|--------|--------|------|
| NgRx Store setup + Auth slice | frontend | Medium | Medium — NgRx complexity |
| Scheduling store + effects | frontend | Medium | Low |
| Inventory store + effects | frontend | Medium | Low |
| Lazy-loaded feature modules | frontend | Low | Low |
| SLF4J structured JSON logging | backend | Low | Low |
| Micrometer metrics + Actuator | backend | Low | Low |
| OpenAPI spec generation (springdoc) | backend | Low | Low |

**Validation:** Frontend state flows through NgRx. Actuator health endpoint responds.

---

## 3. Dependency Graph

```mermaid
graph TD
    W1[Wave 1: Foundation]
    W2[Wave 2: Security]
    W3[Wave 3: Feature Completion]
    W4[Wave 4: State Management]

    W1 --> W2
    W1 --> W3
    W2 --> W4
    W3 --> W4
```

Wave 2 and Wave 3 can proceed in parallel after Wave 1 completes.
Wave 4 depends on both Wave 2 and Wave 3.

---

## 4. Success Criteria

| Criterion | Measurement |
|-----------|-------------|
| Zero regression | All 34 original AC pass after each wave |
| Feature coverage | All "partial" and "missing" items from specification-evidence resolved |
| Security findings resolved | All 3 HIGH + 1 MEDIUM findings closed |
| MockDataStore preserved | Default profile runs without external dependencies |
| Test coverage ≥ 90% | Service layer line coverage measured by JaCoCo |
