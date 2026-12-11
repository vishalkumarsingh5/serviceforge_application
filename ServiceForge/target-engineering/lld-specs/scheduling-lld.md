# Low-Level Design — Scheduling Module

**Module:** `com.serviceforge.scheduling`  
**Features:** F-001 (Technician Availability & Job Booking), Job Status Transitions

---

## 1. Class Diagram

```
scheduling/
├── model/
│   ├── Technician.java          (existing — relocated)
│   ├── Job.java                 (existing — add description, priority, timestamps)
│   └── JobStatus.java           (existing — relocated)
├── repository/
│   ├── TechnicianRepository.java (interface — new)
│   └── JobRepository.java       (interface — new)
├── service/
│   ├── TechnicianAvailabilityService.java (existing — inject repos instead of MockDataStore)
│   └── JobService.java          (new — status transition logic)
├── controller/
│   ├── TechnicianController.java (existing — relocated, remove try-catch)
│   └── JobController.java       (existing — add PUT /status, remove try-catch)
└── dto/
    ├── BookJobRequest.java       (existing — relocated)
    └── JobStatusRequest.java     (new — { status: String })
```

---

## 2. TechnicianRepository Interface

```java
public interface TechnicianRepository {
    List<Technician> findAll();
    Optional<Technician> findById(Long id);
    List<Job> findJobsByTechnicianId(Long technicianId);
}
```

---

## 3. JobRepository Interface

```java
public interface JobRepository {
    Job save(Job job);
    Optional<Job> findById(Long id);
    List<Job> findByTechnicianId(Long technicianId);
    Job update(Job job);
}
```

---

## 4. JobService — Status Transition

**Allowed transitions (state machine):**

```
SCHEDULED ──→ IN_PROGRESS
SCHEDULED ──→ CANCELLED
IN_PROGRESS ──→ COMPLETED
IN_PROGRESS ──→ CANCELLED
```

**Method signature:**
```java
public Job transitionStatus(Long jobId, JobStatus targetStatus)
```

**Logic:**
1. Find job by ID → 404 if not found.
2. Validate transition: current → target is in allowed set → 400 if invalid.
3. If target is CANCELLED and job has committed reservations, cancel each and restore stock.
4. Update job status.
5. Return updated job.

---

## 5. Business Rules Preserved

| Rule | Preservation Method |
|------|-------------------|
| BR-001 (45-min travel buffer) | TechnicianAvailabilityService.TRAVEL_BUFFER_MINUTES unchanged |
| BR-002 (technician must exist) | Service calls repo.findById() — same logic |
| BR-003 (no overlapping jobs) | Conflict detection logic unchanged, uses repo.findByTechnicianId() |
| BR-020 (valid transitions) | New — enforced in JobService |
| BR-021 (cancel cascades to reservations) | New — JobService calls ReservationRepository |
