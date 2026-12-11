# Target Test Strategy — ServiceForge

**Date:** 2026-12-11  
**Scope:** End-to-end test strategy for the modernized ServiceForge platform

---

## 1. Test Pyramid

```
        ┌───────────┐
        │   E2E     │  5–10 critical user journeys (Playwright)
        │  Tests    │
        ├───────────┤
        │Integration│  API-level tests per endpoint (MockMvc / WebTestClient)
        │  Tests    │
        ├───────────┤
        │   Unit    │  Service + model logic (JUnit 5 + Mockito)
        │  Tests    │  Existing 34 AC + all new AC
        └───────────┘
```

| Layer | Framework | Scope | Target Count |
|-------|-----------|-------|:------------:|
| Unit | JUnit 5, Mockito | Service methods, model logic, DTOs | ~80 tests |
| Integration | Spring MockMvc | Controller endpoints with full Spring context | ~40 tests |
| E2E | Playwright (or Cypress) | Frontend user journeys through Angular UI | ~10 tests |
| Frontend Unit | Jasmine, Karma | Angular components, services, guards, interceptors | ~30 tests |

---

## 2. Regression Baseline Preservation

The 34 acceptance criteria from the reverse-engineering baseline are **immutable regression tests**.
They must pass after every wave.

| AC Group | Count | Test Class (Current) | Test Class (Target) |
|----------|:-----:|----------------------|---------------------|
| AC-001-01 to AC-001-08 | 8 | TechnicianAvailabilityServiceTest | scheduling/service/TechnicianAvailabilityServiceTest |
| AC-002-01 to AC-002-20 | 20 | PartsReservationServiceTest | inventory/service/PartsReservationServiceTest |
| AC-003-01 to AC-003-06 | 6 | (MockDataStore structural) | data/mock/MockDataStoreTest |

**Rule:** No regression test may be deleted or weakened. Test method names and assertion messages
are preserved. Only package imports and class paths change during Wave 1 restructure.

---

## 3. New Test Coverage by Wave

### Wave 1 — Foundation
| Area | Tests | Purpose |
|------|:-----:|---------|
| GlobalExceptionHandler | 5 | Verify each exception type maps to correct HTTP status and ApiError body |
| API versioning redirects | 7 | Verify 301 redirects for all legacy paths |
| Repository interface compliance | 4 | Verify MockDataStore implements all interface methods |

### Wave 2 — Security
| Area | Tests | Purpose |
|------|:-----:|---------|
| JwtUtil | 5 | Generate, validate, extract claims, expired, malformed |
| JwtAuthFilter | 4 | Missing header, invalid token, valid token, public endpoint bypass |
| SecurityConfig RBAC | 10 | Per-role endpoint access (see identity-tests.md BT-A-011–023) |
| AuthController | 4 | Login success, login failure, refresh success, refresh expired |
| Frontend AuthService | 3 | Login, logout, token storage |
| Frontend AuthGuard | 2 | Redirect when unauthenticated, pass when authenticated |
| Frontend AuthInterceptor | 2 | Header injection, 401 handling |

### Wave 3 — Feature Completion
| Area | Tests | Purpose |
|------|:-----:|---------|
| JobService transitions | 7 | Valid transitions (4) + invalid transitions (3) |
| Reservation cancellation | 6 | Cancel committed, cancel already-cancelled, cancel non-existent, stock verify |
| Restock | 4 | Valid restock, invalid quantity (zero, negative), not found |
| List reservations | 3 | With reservations, empty list, job not found |
| Job cancel cascade | 4 | With reservations, without, with already-cancelled, multi-reservation |

### Wave 4 — State Management & Polish
| Area | Tests | Purpose |
|------|:-----:|---------|
| NgRx reducers | 6 | Auth, scheduling, inventory state changes |
| NgRx effects | 6 | HTTP call side effects, error handling |
| NgRx selectors | 3 | Derived state computation |
| Actuator health | 1 | /actuator/health returns 200 |
| OpenAPI spec | 1 | /v3/api-docs returns valid OpenAPI JSON |

---

## 4. Test Data Strategy

### MockDataStore Seed Data (Preserved)
- 3 Technicians: Alice (North), Bob (South), Charlie (East)
- 3 Parts: Hydraulic Pump (10), Pressure Valve (25), Seal Kit (50)
- 0 Jobs (created by tests)
- 0 Reservations (created by tests)

### New Seed Data (Added in Wave 2)
- 4 Users: alice/TECHNICIAN, bob/TECHNICIAN, dispatcher1/DISPATCHER, admin/ADMIN

### Test Isolation
- Each test method resets MockDataStore to seed state via `@BeforeEach`.
- Concurrency tests use `CountDownLatch` + `ExecutorService` (existing pattern in
  `concurrentRequestsForLastStockAllowOnlyOneSuccess()`).
- Integration tests use `@SpringBootTest` with `@AutoConfigureMockMvc`.

---

## 5. Coverage Targets

| Layer | Metric | Target |
|-------|--------|:------:|
| Backend service | Line coverage (JaCoCo) | ≥ 90% |
| Backend controller | Line coverage | ≥ 85% |
| Backend model/DTO | Line coverage | ≥ 95% |
| Frontend components | Statement coverage (Istanbul) | ≥ 80% |
| Frontend services | Statement coverage | ≥ 90% |

---

## 6. Traceability Matrix

Every test traces back through:

```
Legacy AC / New AC
  → Feature Story (feature-stories.md)
    → LLD Spec (lld-specs/*.md)
      → Behavioral Test Scenario (behavioral-test-scenarios/*.md)
        → Actual Test Method
```

This chain is documented in the `Traces To` column of each behavioral test scenario file.

---

## 7. CI Integration

```yaml
# Target CI pipeline stages
stages:
  - compile:   mvn compile
  - unit:      mvn test -Dtest="*ServiceTest,*UtilTest"
  - integrate: mvn test -Dtest="*ControllerTest,*IntegrationTest"
  - coverage:  mvn jacoco:report (fail if < 90% service coverage)
  - frontend:  ng test --watch=false --code-coverage
  - e2e:       npx playwright test (against running backend + frontend)
```

Each wave must pass all prior waves' tests plus its own before merging.
