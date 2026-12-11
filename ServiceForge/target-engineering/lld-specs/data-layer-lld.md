# Low-Level Design — Data Layer Module

**Module:** `com.serviceforge.data`  
**Purpose:** Repository abstraction with dual-profile implementation (MockDataStore + JPA)

---

## 1. Class Diagram

```
data/
├── TechnicianRepository.java       (interface)
├── JobRepository.java              (interface)
├── PartRepository.java             (interface)
├── ReservationRepository.java      (interface)
├── mock/
│   └── MockDataStore.java          (existing — implements all 4 interfaces, @Profile("default"))
└── jpa/                            (future — @Profile("prod"))
    ├── JpaTechnicianRepository.java
    ├── JpaJobRepository.java
    ├── JpaPartRepository.java
    └── JpaReservationRepository.java
```

---

## 2. MockDataStore Refactoring Strategy

### Current state
- Single `@Component` class with all CRUD operations.
- Synchronized methods for thread safety.
- `commitReservation()` contains TOCTOU protection and idempotency logic.

### Target state
- Implements `TechnicianRepository`, `JobRepository`, `PartRepository`, `ReservationRepository`.
- All existing synchronized methods preserved as-is.
- New methods added: `updateJob()`, `cancelReservation()`, `findReservationsByJobId()`.
- Annotated with `@Profile("default")`.

### Migration steps
1. Create the 4 interfaces with method signatures matching MockDataStore's existing public methods.
2. Add `implements` clause to MockDataStore.
3. Rename methods where interface naming differs (e.g., `findTechnician()` → `findById()` overloads resolved by return type or separate interface).
4. Add `@Profile("default")` annotation.
5. Run all 34 AC tests — zero changes expected.

---

## 3. Thread Safety Contract

| Repository Method | Thread Safety Guarantee |
|-------------------|------------------------|
| `findAll()`, `findById()` | ConcurrentHashMap read — safe |
| `save(Job)` | synchronized — updates jobs map AND technician's job list |
| `commitReservation()` | synchronized — TOCTOU check + stock deduction + reservation creation |
| `cancelReservation()` | synchronized — status check + stock restoration |
| `update(Job)` | synchronized — status field mutation |

**Contract:** Any repository implementation (mock or JPA) must provide equivalent atomicity guarantees. JPA implementations use `@Transactional` with optimistic locking (`@Version`) to match.

---

## 4. New Methods on MockDataStore

### updateJob(Job job)
```
synchronized:
1. Find existing job by ID → throw if not found.
2. Replace in jobs map.
3. Return updated job.
```

### cancelReservation(Long reservationId)
```
synchronized:
1. Find reservation by ID → throw if not found.
2. If status == CANCELLED → return as-is (idempotent).
3. For each line item: Part.restoreStock(quantity).
4. Set status = CANCELLED.
5. Return updated reservation.
```

### findReservationsByJobId(Long jobId)
```
synchronized:
1. Stream reservationsById values.
2. Filter by jobId.
3. Return as list.
```

---

## 5. Seed Data Updates

Add to `initializeSeedData()`:

```java
// Users (Wave 2)
users.put(1L, new User(1L, "alice", BCrypt.hash("alice123"), TECHNICIAN, 1L));
users.put(2L, new User(2L, "bob", BCrypt.hash("bob123"), TECHNICIAN, 2L));
users.put(3L, new User(3L, "dispatcher1", BCrypt.hash("dispatch123"), DISPATCHER, null));
users.put(4L, new User(4L, "admin", BCrypt.hash("admin123"), ADMIN, null));
```
