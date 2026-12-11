# C4 Target-State Diagrams — ServiceForge

**Date:** 2026-12-11  
**Baseline:** reverse-engineering/evidence/documentation-evidence.json

---

## Context Diagram (Target)

```mermaid
graph TB
    Tech[Field Service Technician]
    Dispatch[Dispatcher]
    Admin[System Administrator]
    IdP[External Identity Provider<br/>OAuth2 — Future v2]

    SF[ServiceForge Platform<br/>Field Service Management]

    Tech -->|Views own schedule, updates job status| SF
    Dispatch -->|Books jobs, reserves parts, manages technicians| SF
    Admin -->|Manages users, restocks parts, views reports| SF
    SF -.->|OAuth2 token exchange — v2| IdP

    style SF fill:#1168bd,stroke:#0b4884,color:#ffffff
    style Tech fill:#08427b,stroke:#052e56,color:#ffffff
    style Dispatch fill:#08427b,stroke:#052e56,color:#ffffff
    style Admin fill:#08427b,stroke:#052e56,color:#ffffff
    style IdP fill:#999999,stroke:#666666,color:#ffffff
```

**Changes from current state:**
- Three distinct actor roles instead of one generic "User"
- External IdP planned for v2 (dashed line)
- Admin role added for user management and restocking

---

## Container Diagram (Target)

```mermaid
graph TB
    Tech[Technician / Dispatcher / Admin]

    subgraph ServiceForge[ServiceForge Platform]
        FE[Angular Frontend<br/>TypeScript, Angular 17+<br/>NgRx State Management<br/>Port 4200]
        BE[Spring Boot Backend<br/>Java 17, Spring Boot 3<br/>Spring Security + JWT<br/>Port 8080]
        MockDS[MockDataStore<br/>ConcurrentHashMap<br/>Default Profile]
        JPAD[JPA + PostgreSQL<br/>Spring Data JPA<br/>Prod Profile]
    end

    Tech -->|HTTPS| FE
    FE -->|REST API v1<br/>Bearer JWT| BE
    BE -->|Profile: default| MockDS
    BE -.->|Profile: prod| JPAD

    style FE fill:#1168bd,stroke:#0b4884,color:#ffffff
    style BE fill:#1168bd,stroke:#0b4884,color:#ffffff
    style MockDS fill:#1168bd,stroke:#0b4884,color:#ffffff
    style JPAD fill:#999999,stroke:#666666,color:#ffffff
    style Tech fill:#08427b,stroke:#052e56,color:#ffffff
```

**Changes from current state:**
- JWT authentication added to API communication
- Dual data-store profiles (MockDataStore retained, JPA added)
- NgRx added to frontend
- API versioned under `/api/v1/`

---

## Component Diagram — Backend (Target)

```mermaid
graph TB
    subgraph Identity[identity module]
        AuthCtrl[AuthController<br/>POST /auth/login<br/>POST /auth/refresh]
        UserCtrl[UserController<br/>GET /users/me]
        JwtFilter[JwtAuthFilter<br/>OncePerRequestFilter]
        SecurityConfig[SecurityConfig<br/>Filter chain, RBAC]
    end

    subgraph Scheduling[scheduling module]
        TechCtrl[TechnicianController<br/>GET /technicians<br/>GET /technicians/{id}<br/>GET /technicians/{id}/jobs]
        JobCtrl[JobController<br/>POST /jobs<br/>PUT /jobs/{id}/status]
        TechSvc[TechnicianAvailabilityService<br/>bookJob, getAllTechnicians<br/>getJobsForTechnician]
        JobSvc[JobService<br/>transitionStatus]
    end

    subgraph Inventory[inventory module]
        PartsCtrl[PartsReservationController<br/>GET /parts, GET /parts/{id}<br/>POST /jobs/{jobId}/reservations<br/>DELETE /jobs/{jobId}/reservations/{id}]
        PartsSvc[PartsReservationService<br/>reserveParts, cancelReservation<br/>getAllParts, restockPart]
    end

    subgraph Common[common module]
        GlobalExH[GlobalExceptionHandler<br/>@RestControllerAdvice]
        ApiErr[ApiError DTO]
    end

    subgraph DataLayer[data module]
        TechRepo[TechnicianRepository<br/>interface]
        JobRepo[JobRepository<br/>interface]
        PartRepo[PartRepository<br/>interface]
        ResRepo[ReservationRepository<br/>interface]
        MockDS[MockDataStore<br/>implements all repos<br/>@Profile default]
        JpaImpl[JPA Implementations<br/>@Profile prod]
    end

    JwtFilter --> SecurityConfig
    AuthCtrl --> SecurityConfig
    TechCtrl --> TechSvc
    JobCtrl --> TechSvc
    JobCtrl --> JobSvc
    PartsCtrl --> PartsSvc

    TechSvc --> TechRepo
    TechSvc --> JobRepo
    JobSvc --> JobRepo
    JobSvc --> ResRepo
    PartsSvc --> PartRepo
    PartsSvc --> ResRepo

    TechRepo -.-> MockDS
    JobRepo -.-> MockDS
    PartRepo -.-> MockDS
    ResRepo -.-> MockDS

    TechRepo -.-> JpaImpl
    JobRepo -.-> JpaImpl
    PartRepo -.-> JpaImpl
    ResRepo -.-> JpaImpl

    GlobalExH --> ApiErr

    style Identity fill:#2d9b2d,stroke:#1a7a1a,color:#ffffff
    style Scheduling fill:#1168bd,stroke:#0b4884,color:#ffffff
    style Inventory fill:#1168bd,stroke:#0b4884,color:#ffffff
    style Common fill:#e67e22,stroke:#d35400,color:#ffffff
    style DataLayer fill:#8e44ad,stroke:#6c3483,color:#ffffff
```

**Changes from current state:**
- Identity module added (green) with auth controllers and JWT filter
- Scheduling module gains JobService for status transitions
- Inventory module gains reservation cancellation and restock
- Common module gains GlobalExceptionHandler
- Data layer abstracted behind repository interfaces
- Dual implementation (MockDataStore + JPA)

---

## Component Diagram — Frontend (Target)

```mermaid
graph TB
    subgraph AuthModule[auth module — lazy loaded]
        LoginComp[LoginComponent]
        AuthGuard[AuthGuard]
        AuthInterceptor[AuthInterceptor<br/>JWT header injection]
        AuthService[AuthService<br/>login, refresh, logout]
    end

    subgraph SchedulingModule[scheduling module — lazy loaded]
        CalendarComp[TechnicianCalendarComponent]
        JobBookingComp[JobBookingComponent]
        TechService[TechnicianService]
    end

    subgraph InventoryModule[inventory module — lazy loaded]
        PartsComp[PartsReservationComponent]
        RestockComp[RestockComponent — ADMIN]
        PartsService[PartsReservationService]
    end

    subgraph StateModule[NgRx state]
        AuthStore[Auth Store<br/>user, token, role]
        ScheduleStore[Scheduling Store<br/>technicians, jobs]
        InventoryStore[Inventory Store<br/>parts, reservations]
        Effects[Effects<br/>HTTP side effects]
    end

    subgraph SharedModule[shared module]
        ErrorInterceptor[ErrorInterceptor<br/>401 → login, toast errors]
        LoadingSpinner[LoadingSpinnerComponent]
        ToastService[ToastService]
    end

    LoginComp --> AuthStore
    AuthGuard --> AuthStore
    AuthInterceptor --> AuthStore
    CalendarComp --> ScheduleStore
    JobBookingComp --> ScheduleStore
    PartsComp --> InventoryStore
    RestockComp --> InventoryStore

    Effects --> AuthService
    Effects --> TechService
    Effects --> PartsService

    style AuthModule fill:#2d9b2d,stroke:#1a7a1a,color:#ffffff
    style SchedulingModule fill:#1168bd,stroke:#0b4884,color:#ffffff
    style InventoryModule fill:#1168bd,stroke:#0b4884,color:#ffffff
    style StateModule fill:#e67e22,stroke:#d35400,color:#ffffff
    style SharedModule fill:#8e44ad,stroke:#6c3483,color:#ffffff
```

---

## Deployment Diagram (Target)

```mermaid
graph LR
    subgraph DevMachine[Developer Machine]
        FEDev[Angular CLI<br/>ng serve :4200]
        BEDev[Spring Boot<br/>mvn spring-boot:run :8080<br/>Profile: default → MockDataStore]
    end

    subgraph ProdEnv[Production Environment — Future]
        NGX[Nginx / CDN<br/>Static Angular build]
        BEProd[Spring Boot JAR<br/>Profile: prod → JPA]
        PG[PostgreSQL 15+]
    end

    FEDev --> BEDev
    NGX --> BEProd
    BEProd --> PG

    style DevMachine fill:#1168bd,stroke:#0b4884,color:#ffffff
    style ProdEnv fill:#999999,stroke:#666666,color:#ffffff
```
