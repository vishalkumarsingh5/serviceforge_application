# Behavioral Test Scenarios — Scheduling Module

**Traces to:** feature-stories.md (S-101, S-102, S-301, S-305, S-306)

---

## Regression Tests (Existing AC — Must Pass After Refactor)

| ID | Scenario | Expected | Traces To |
|----|----------|----------|-----------|
| BT-S-001 | Book a job for an available technician | 201 Created, Job with SCHEDULED status | AC-001-08 |
| BT-S-002 | Book a job for a non-existent technician | 400, "No technician with id X" | AC-001-04, AC-001-05 |
| BT-S-003 | Book a job that overlaps an existing job (same start time) | 400, conflict error | AC-001-06 |
| BT-S-004 | Book a job that overlaps an existing job (different start time) | 400, conflict error | AC-001-06 |
| BT-S-005 | Book a job within 45-minute travel buffer of existing job | 400, conflict error | AC-001-07 |
| BT-S-006 | Book a job that starts exactly when existing job ends (after buffer) | 201 Created | AC-001-07 |
| BT-S-007 | Retrieve all technicians | 200, list of all technicians | AC-001-01 |
| BT-S-008 | Retrieve technician by ID (exists) | 200, technician object | AC-001-02 |
| BT-S-009 | Retrieve technician by ID (not found) | 404, error message | AC-001-02 |
| BT-S-010 | Retrieve jobs for a technician | 200, list of jobs | AC-001-03 |

---

## New Tests — Job Status Transitions (S-301)

| ID | Scenario | Expected | Traces To |
|----|----------|----------|-----------|
| BT-S-011 | Transition SCHEDULED → IN_PROGRESS | 200, job with IN_PROGRESS status | S-301 AC-1,2 |
| BT-S-012 | Transition SCHEDULED → CANCELLED | 200, job with CANCELLED status | S-301 AC-2 |
| BT-S-013 | Transition IN_PROGRESS → COMPLETED | 200, job with COMPLETED status | S-301 AC-2 |
| BT-S-014 | Transition IN_PROGRESS → CANCELLED | 200, job with CANCELLED status | S-301 AC-2 |
| BT-S-015 | Transition SCHEDULED → COMPLETED (invalid) | 400, "Invalid transition" | S-301 AC-3 |
| BT-S-016 | Transition COMPLETED → anything (invalid) | 400, "Invalid transition" | S-301 AC-3 |
| BT-S-017 | Transition CANCELLED → anything (invalid) | 400, "Invalid transition" | S-301 AC-3 |
| BT-S-018 | Transition for non-existent job | 404 | S-301 |
| BT-S-019 | After status change, travel buffer still enforced | Existing jobs unchanged | S-301 AC-4 |

---

## New Tests — Job Cancellation Cascade (S-305)

| ID | Scenario | Expected | Traces To |
|----|----------|----------|-----------|
| BT-S-020 | Cancel job with one committed reservation | Job CANCELLED, reservation CANCELLED, stock restored | S-305 AC-1,2 |
| BT-S-021 | Cancel job with multiple committed reservations | All reservations cancelled, all stock restored | S-305 AC-1,2 |
| BT-S-022 | Cancel job with no reservations | Job CANCELLED, no errors | S-305 |
| BT-S-023 | Cancel job with already-cancelled reservations | Skips cancelled reservations (idempotent) | S-305 AC-3 |

---

## Compliance Tests

| ID | Scenario | Rule | Expected |
|----|----------|------|----------|
| CT-S-001 | TRAVEL_BUFFER_MINUTES constant value | BR-001 | Equals 45 |
| CT-S-002 | Conflict detection uses travel buffer | BR-003 | Buffer included in overlap check |
| CT-S-003 | Only valid status transitions allowed | BR-020 | Invalid transitions rejected |
| CT-S-004 | Cancellation cascades stock restoration | BR-021 | Stock quantities restored |
