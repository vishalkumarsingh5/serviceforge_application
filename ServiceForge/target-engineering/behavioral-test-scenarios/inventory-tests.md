# Behavioral Test Scenarios — Inventory Module

**Traces to:** feature-stories.md (S-102, S-302, S-303, S-304)

---

## Regression Tests (Existing AC — Must Pass After Refactor)

| ID | Scenario | Expected | Traces To |
|----|----------|----------|-----------|
| BT-I-001 | Retrieve all parts | 200, list of parts with current stock | AC-002-01 |
| BT-I-002 | Retrieve part by ID (exists) | 200, part object | AC-002-02 |
| BT-I-003 | Retrieve part by ID (not found) | 404, error message | AC-002-02 |
| BT-I-004 | Reserve one part for a scheduled job | 201, reservation with line item, stock decremented | AC-002-20 |
| BT-I-005 | Reserve multiple parts atomically | 201, all lines present, all stocks decremented | AC-002-17 |
| BT-I-006 | Idempotent replay (same key, same request) | 200, original reservation returned | AC-002-04 |
| BT-I-007 | Idempotent conflict (same key, different request) | 400, "already used for a different reservation" | AC-002-05 |
| BT-I-008 | Reserve without Idempotency-Key header | 400, "Idempotency-Key header is required" | AC-002-03 |
| BT-I-009 | Reserve for non-existent job | 400 | AC-002-06 |
| BT-I-010 | Reserve for non-SCHEDULED job | 400, "Job X is not scheduled" | AC-002-07 |
| BT-I-011 | Reserve for job without technician | 400, "no booked technician" | AC-002-08 |
| BT-I-012 | Reserve with empty items list | 400, "At least one part" | AC-002-09 |
| BT-I-013 | Reserve with null partId | 400, "must include a part id" | AC-002-10 |
| BT-I-014 | Reserve with null quantity | 400, "Quantity is required" | AC-002-11 |
| BT-I-015 | Reserve with decimal quantity | 400, "must be a whole number" | AC-002-12 |
| BT-I-016 | Reserve with zero/negative quantity | 400, "must be positive" | AC-002-13 |
| BT-I-017 | Reserve with insufficient stock | 400, "Insufficient stock" | AC-002-16 |
| BT-I-018 | Concurrent reservations — only one succeeds | One 201, others 400/409 | AC-002-18 |
| BT-I-019 | Duplicate part IDs — quantities aggregated | 201, combined quantity applied | AC-002-14 |
| BT-I-020 | Duplicate part IDs — combined exceeds stock | 400, insufficient stock | AC-002-15 |

---

## New Tests — Reservation Cancellation (S-302)

| ID | Scenario | Expected | Traces To |
|----|----------|----------|-----------|
| BT-I-021 | Cancel a committed reservation | 200, status=CANCELLED, stock restored | S-302 AC-1,2 |
| BT-I-022 | Cancel an already-cancelled reservation (idempotent) | 200, status=CANCELLED, stock unchanged | S-302 AC-3 |
| BT-I-023 | Cancel non-existent reservation | 404 | S-302 AC-4 |
| BT-I-024 | Cancel reservation — verify stock restored correctly | Part.availableQuantity increased by reserved amount | S-302 AC-2 |
| BT-I-025 | Cancel multi-line reservation — all parts restored | All parts' stock restored | S-302 AC-2 |
| BT-I-026 | Cancel reservation for wrong jobId | 400, "reservation does not belong to job" | S-302 |

---

## New Tests — Parts Restocking (S-303)

| ID | Scenario | Expected | Traces To |
|----|----------|----------|-----------|
| BT-I-027 | Restock a part with valid quantity | 200, availableQuantity increased | S-303 AC-1,2 |
| BT-I-028 | Restock non-existent part | 404 | S-303 AC-3 |
| BT-I-029 | Restock with zero quantity | 400 | S-303 AC-4 |
| BT-I-030 | Restock with negative quantity | 400 | S-303 AC-4 |

---

## New Tests — List Reservations for Job (S-304)

| ID | Scenario | Expected | Traces To |
|----|----------|----------|-----------|
| BT-I-031 | List reservations for job with reservations | 200, list of PartReservation | S-304 AC-1 |
| BT-I-032 | List reservations for non-existent job | 404 | S-304 AC-2 |
| BT-I-033 | List reservations for job with no reservations | 200, empty list | S-304 AC-3 |

---

## Compliance Tests

| ID | Scenario | Rule | Expected |
|----|----------|------|----------|
| CT-I-001 | TOCTOU protection in commitReservation | BR-018 | Stock re-verified inside synchronized block |
| CT-I-002 | Concurrent key protection | BR-016 | Only one commit per key succeeds |
| CT-I-003 | Only COMMITTED reservations can be cancelled | BR-022 | CANCELLED reservation returns 200, no stock change |
| CT-I-004 | Stock deduction is atomic | BR-015 | Multi-part reservation either fully commits or fully rejects |
