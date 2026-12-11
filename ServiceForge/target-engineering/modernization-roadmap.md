# Modernization Roadmap: Java 21 + Spring Boot 4 + React

**Date:** 2026-12-11  
**Current Stack:** Java 17, Spring Boot 3.2.5, Angular 17.3.0, TypeScript 5.4.2  
**Target Stack:** Java 21, Spring Boot 4.x, React 19 + TypeScript 5.6+, Vite

---

## Executive Summary

This plan migrates ServiceForge across **three parallel tracks** that can proceed independently:

| Track | Scope | Risk | Duration |
|-------|-------|------|----------|
| **Track A — Backend** | Java 17→21, Spring Boot 3→4, API modernization | Medium | 3–4 weeks |
| **Track B — Frontend** | Angular→React full rewrite | High | 4–5 weeks |
| **Track C — Infrastructure** | Build tooling, CI/CD, testing framework | Low | 1–2 weeks |

**Total estimated duration:** 6–7 weeks (tracks overlap).

---

## Track A — Backend Modernization (Java 21 + Spring Boot 4)

### Phase A1: Java 17 → Java 21 (Week 1)

**What changes:**

| Area | Java 17 (Current) | Java 21 (Target) | Action |
|------|--------------------|-------------------|--------|
| Language level | `<java.version>17</java.version>` | `<java.version>21</java.version>` | Update pom.xml |
| Records | Not used (POJO DTOs) | Use records for DTOs | Refactor BookJobRequest, PartReservationRequest, ApiError to records |
| Sealed classes | Not used | Seal JobStatus alternatives | Optional — keep as enum |
| Pattern matching | Not used | `switch` with pattern matching in service validation | Refactor complex if-else chains |
| Virtual threads | Not available | Enable for request handling | Add `spring.threads.virtual.enabled=true` |
| Text blocks | Partially available | Use for multi-line error messages | Minor cosmetic |
| SequencedCollection | Not available | Use in MockDataStore | Optional — List already implements |

**Migration steps:**
1. Update `pom.xml` → `<java.version>21</java.version>`
2. Update Maven compiler plugin source/target to 21
3. Run full test suite — expect zero failures (backward compatible)
4. Refactor DTOs to records (BookJobRequest, PartReservationRequest, ApiError, etc.)
5. Enable virtual threads in application.yml
6. Run test suite again — verify all 34 AC pass

**Risks:**
- Library compatibility — Spring Boot 3.2.5 supports Java 21 natively, no issues expected
- Record DTOs require Jackson deserialization support (built-in since Jackson 2.12)

---

### Phase A2: Spring Boot 3.2.5 → Spring Boot 4.x (Weeks 2–3)

**What changes:**

| Area | Spring Boot 3 (Current) | Spring Boot 4 (Target) | Impact |
|------|--------------------------|------------------------|--------|
| Parent POM | `spring-boot-starter-parent:3.2.5` | `spring-boot-starter-parent:4.x.x` | Update pom.xml |
| Jakarta EE | Jakarta EE 9+ (javax → jakarta already done) | Jakarta EE 11 | Verify imports — should be no-op since SB3 already uses `jakarta.*` |
| Spring Framework | 6.1.x | 7.x | Major — check deprecation removals |
| Bean validation | `spring-boot-starter-validation` | Same artifact, updated transitive deps | Verify @NotNull, @NotBlank still work |
| Property binding | `@ConfigurationProperties` | Stricter binding in SB4 | Audit application.yml |
| Observability | Manual Micrometer setup | Built-in observability auto-configuration | Simplifies observability setup |
| HTTP client | RestTemplate / WebClient | RestClient (declarative) | Optional migration |
| Security | Spring Security 6.x | Spring Security 7.x | RBAC API changes — review SecurityFilterChain config |
| Testing | `@SpringBootTest` | Same, with improved test slicing | No breaking changes expected |
| AOT / GraalVM | Optional | First-class support | Future optimization |

**Migration steps:**
1. Update parent POM version to Spring Boot 4.x
2. Run `mvn compile` — fix any compilation errors from removed deprecations
3. Audit `import` statements — Spring Boot 3 already uses `jakarta.*`, so no javax→jakarta migration needed
4. Review Spring Security API changes (SB4 may remove deprecated methods from SecurityFilterChain builder)
5. Review Spring MVC changes (ResponseEntity, @RequestMapping behavior)
6. Update application.yml for any renamed properties
7. Run full test suite — fix any failures
8. Enable new SB4 features: auto-observability, improved actuator

**Key deprecation removals to watch (Spring Framework 7):**
- `WebMvcConfigurerAdapter` → already using `WebMvcConfigurer` interface ✅
- `antMatchers()` → already using `requestMatchers()` in SB3 ✅
- `csrf().disable()` → may need new lambda syntax
- Property naming changes in `application.yml`

**Risks:**
- Spring Framework 7 removes APIs deprecated in SF6 — need compilation check
- Third-party library compatibility (if any added in future waves)

---

### Phase A3: API Modernization (Week 3–4)

**What changes (independent of version upgrade):**

| Area | Current | Target |
|------|---------|--------|
| API prefix | `/api/` | `/api/v1/` |
| OpenAPI | None | springdoc-openapi with auto-generated spec |
| Error handling | Per-controller try-catch | `@RestControllerAdvice` GlobalExceptionHandler |
| Idempotency-Key | `required=false` in annotation | `required=true` |
| Response codes | 400 for all errors | 400 (validation), 404 (not found), 409 (conflict) |
| Virtual threads | N/A | `spring.threads.virtual.enabled=true` |

This phase aligns with the existing target-architecture.md plans.

---

## Track B — Frontend Modernization (Angular → React)

### Phase B1: React Project Scaffolding (Week 1)

**New project structure:**

```
frontend-react/
├── package.json
├── vite.config.ts
├── tsconfig.json
├── index.html
├── public/
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── api/                    # API client layer (replaces Angular services)
│   │   ├── client.ts           # Axios/fetch wrapper with base URL, interceptors
│   │   ├── technicians.ts      # GET /api/v1/technicians, GET /technicians/{id}/jobs
│   │   ├── jobs.ts             # POST /api/v1/jobs, PUT /jobs/{id}/status
│   │   ├── parts.ts            # GET /api/v1/parts, POST /jobs/{jobId}/reservations
│   │   └── auth.ts             # POST /auth/login, POST /auth/refresh
│   ├── hooks/                  # Custom React hooks
│   │   ├── useTechnicians.ts
│   │   ├── useJobs.ts
│   │   ├── useParts.ts
│   │   └── useAuth.ts
│   ├── store/                  # Zustand state management (simpler than Redux)
│   │   ├── authStore.ts
│   │   ├── schedulingStore.ts
│   │   └── inventoryStore.ts
│   ├── pages/                  # Route-level components
│   │   ├── LoginPage.tsx
│   │   ├── DashboardPage.tsx
│   │   ├── TechnicianCalendarPage.tsx
│   │   ├── JobBookingPage.tsx
│   │   └── PartsReservationPage.tsx
│   ├── components/             # Reusable UI components
│   │   ├── Layout.tsx
│   │   ├── Navbar.tsx
│   │   ├── ErrorToast.tsx
│   │   ├── LoadingSpinner.tsx
│   │   ├── TechnicianCard.tsx
│   │   ├── JobList.tsx
│   │   ├── PartsCatalog.tsx
│   │   └── ReservationForm.tsx
│   ├── types/                  # TypeScript types (mirror backend DTOs)
│   │   ├── technician.ts
│   │   ├── job.ts
│   │   ├── part.ts
│   │   └── reservation.ts
│   └── utils/
│       ├── auth.ts             # JWT token management
│       └── format.ts           # Date/number formatting
└── tests/
    ├── setup.ts
    ├── pages/
    └── components/
```

**Technology choices:**

| Concern | Angular (Current) | React (Target) | Rationale |
|---------|-------------------|----------------|-----------|
| Build tool | Angular CLI + Webpack | Vite | 10–20× faster HMR, native ESM |
| Language | TypeScript 5.4 | TypeScript 5.6+ | Latest TS features |
| State management | None (local state) | Zustand | Simpler than Redux/NgRx, minimal boilerplate |
| Routing | @angular/router | React Router v7 | File-based routing, loaders |
| HTTP client | Angular HttpClient | TanStack Query + fetch | Automatic caching, refetching, loading states |
| Forms | @angular/forms (reactive) | React Hook Form | Lightweight, performant |
| Styling | CSS files | Tailwind CSS | Utility-first, rapid prototyping |
| Testing | Jasmine + Karma | Vitest + React Testing Library | Faster, better DX |

---

### Phase B2: Component-by-Component Migration (Weeks 2–4)

**Migration mapping (Angular → React):**

| Angular Component | React Component | Priority | Complexity |
|-------------------|-----------------|:--------:|:----------:|
| `app.component.ts` + `app.module.ts` | `App.tsx` + React Router setup | P0 | Low |
| `technician-calendar.component.ts` | `TechnicianCalendarPage.tsx` + `TechnicianCard.tsx` | P0 | Medium |
| `parts-reservation.component.ts` | `PartsReservationPage.tsx` + `ReservationForm.tsx` | P0 | Medium |
| `technician.service.ts` | `api/technicians.ts` + `hooks/useTechnicians.ts` | P0 | Low |
| `parts-reservation.service.ts` | `api/parts.ts` + `hooks/useParts.ts` | P0 | Low |
| `app.component.html` (navigation) | `Layout.tsx` + `Navbar.tsx` | P1 | Low |
| _(new)_ LoginComponent | `LoginPage.tsx` + `hooks/useAuth.ts` | P1 | Medium |
| _(new)_ JobBookingForm | `JobBookingPage.tsx` | P1 | Medium |
| _(new)_ ErrorToast | `ErrorToast.tsx` (react-hot-toast) | P2 | Low |
| _(new)_ LoadingSpinner | `LoadingSpinner.tsx` | P2 | Low |

**Migration approach per component:**
1. Read Angular component's template + TypeScript logic
2. Extract the data model → create/reuse TypeScript types in `types/`
3. Extract HTTP calls → create API function in `api/` + TanStack Query hook in `hooks/`
4. Build React component with JSX (replaces Angular template)
5. Write Vitest test verifying the same behavior
6. Verify against running backend

---

### Phase B3: State Management & Auth (Week 4–5)

| Zustand Store | Replaces | Key State |
|---------------|----------|-----------|
| `authStore` | _(new)_ | `user`, `token`, `role`, `isAuthenticated` |
| `schedulingStore` | Direct service calls in Angular components | `technicians[]`, `jobs[]`, `selectedTechnicianId` |
| `inventoryStore` | Direct service calls in Angular components | `parts[]`, `reservations[]` |

**Auth flow:**
1. `LoginPage` calls `api/auth.ts` → stores JWT in Zustand + localStorage
2. `api/client.ts` interceptor reads token from store, adds `Authorization: Bearer` header
3. 401 response → clear store → redirect to `/login`
4. React Router `ProtectedRoute` wrapper checks `isAuthenticated` before rendering

---

### Phase B4: Decommission Angular (Week 5)

1. Verify all pages functional in React frontend
2. Run E2E tests (Playwright) against React frontend + backend
3. Remove `frontend/` directory (Angular)
4. Rename `frontend-react/` → `frontend/`
5. Update root `README.md` with new setup instructions

---

## Track C — Infrastructure & Tooling

### Phase C1: Build & CI Updates (Week 1–2)

| Area | Current | Target |
|------|---------|--------|
| Java version in CI | 17 | 21 |
| Node.js version | 18.x (Angular CLI) | 20.x+ (Vite) |
| Backend build | `mvn spring-boot:run` | Same (Maven wrapper updated) |
| Frontend build | `ng build` → `dist/` | `vite build` → `dist/` |
| Frontend dev | `ng serve` → port 4200 | `vite dev` → port 5173 (configurable to 4200) |
| Test runner (FE) | Karma + Jasmine | Vitest |
| E2E | None | Playwright |
| Code coverage | None | JaCoCo (backend) + Istanbul/v8 (frontend) |

### Phase C2: Proxy & CORS Configuration

**During migration (both frontends running):**
- Angular on port 4200 → proxies to backend 8080
- React on port 5173 → Vite proxy to backend 8080

**After migration:**
- React on port 5173 (or 4200) → Vite proxy to backend 8080
- Backend CORS configured for the React origin

---

## Side-by-Side Comparison

```
┌─────────────────────────────────────┬──────────────────────────────────────┐
│          CURRENT STATE              │          TARGET STATE                │
├─────────────────────────────────────┼──────────────────────────────────────┤
│  Java 17                            │  Java 21 (records, virtual threads) │
│  Spring Boot 3.2.5                  │  Spring Boot 4.x (Spring FW 7)      │
│  Angular 17 + TypeScript 5.4        │  React 19 + TypeScript 5.6          │
│  Angular CLI + Webpack              │  Vite (10x faster builds)           │
│  RxJS + Angular Services            │  TanStack Query + Zustand           │
│  No state management                │  Zustand stores                     │
│  No auth                            │  JWT + Spring Security 7            │
│  No test coverage reporting         │  JaCoCo + Istanbul                  │
│  package-by-layer                   │  Bounded-context packages           │
│  MockDataStore (ConcurrentHashMap)  │  Repository abstraction + profiles  │
│  7 REST endpoints                   │  12+ REST endpoints, versioned      │
│  No OpenAPI                         │  springdoc auto-generated           │
└─────────────────────────────────────┴──────────────────────────────────────┘
```

---

## Timeline (Gantt-style)

```
Week:  1        2        3        4        5        6        7
       ┌────────┬────────┬────────┬────────┬────────┬────────┬────────┐
 A1    │███████ │        │        │        │        │        │        │  Java 17→21
 A2    │        │████████│████████│        │        │        │        │  Spring Boot 3→4
 A3    │        │        │████████│████████│        │        │        │  API modernization
 B1    │████████│        │        │        │        │        │        │  React scaffolding
 B2    │        │████████│████████│████████│        │        │        │  Component migration
 B3    │        │        │        │████████│████████│        │        │  State & Auth
 B4    │        │        │        │        │████████│        │        │  Decommission Angular
 C1    │████████│████████│        │        │        │        │        │  Build & CI
 C2    │████████│        │        │        │        │        │        │  Proxy & CORS
       │        │        │        │        │        │        │        │
 TEST  │  unit  │  unit  │ integ  │ integ  │  e2e   │  e2e   │ final  │  Continuous testing
       └────────┴────────┴────────┴────────┴────────┴────────┴────────┘
```

---

## Regression Safety Rules

1. **All 34 existing acceptance criteria must pass after every phase.**
2. Backend tests run after A1 (Java 21) and A2 (Spring Boot 4) — zero tolerance for regression.
3. Angular frontend remains functional until React frontend passes all E2E tests.
4. Both frontends can run simultaneously during migration (different ports).
5. API contract (request/response shapes, status codes, error messages) is **frozen** during migration — no behavioral changes.

---

## Human Approval Gates

| Gate | When | What to Review |
|------|------|---------------|
| **Gate 1** | After Phase A1 | Java 21 compiles, all tests pass, records look correct |
| **Gate 2** | After Phase A2 | Spring Boot 4 runs, all tests pass, no deprecation warnings |
| **Gate 3** | After Phase B2 | React components match Angular functionality |
| **Gate 4** | Before Phase B4 | Full E2E suite passes on React, approve Angular decommission |
| **Gate 5** | Final | Complete modernization review, approve merge to main |
