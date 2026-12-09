# Feature 2 Test Plan: Stock and Parts Reservation

## Scope and assumptions

This plan covers the test cases needed to verify the Feature 2 specification and requirements. Tests should run against an isolated in-memory data store, reset between cases, unless the actual HTTP or UI integration is explicitly identified. Mock data must include at least:

- One scheduled job with a valid technician assignment.
- One scheduled job without a technician assignment or booked technician slot.
- One existing job in a non-scheduled state.
- Parts with sufficient stock, exact-quantity stock, and insufficient stock.
- Reservation history for one or more existing jobs.

## Test Cases

| AC / Ref | Test Case | Category | Priority | Estimate | Dependencies / Mocks |
|---|---|---|---|---|---|
| AC-1; EDGE-Catalog | Retrieve the parts catalog and confirm it includes each cataloged part and its current available quantity. | API/Functional | P1 | 1 hour | Mock/in-memory catalog with at least three parts and known quantities. |
| AC-1; Spec DOD-1; Incremental Lookup | Retrieve a known part by ID after a reservation and confirm the response includes its ID, SKU, name, and updated available quantity. | API/Functional | P1 | 1 hour | Known part fixture; reserve stock before lookup. |
| Spec DOD-1; Incremental Lookup | Retrieve an unknown part ID and verify HTTP 404 with an `ApiError` message. | Negative/API | P1 | 1 hour | MockMvc/controller endpoint; ID absent from catalog. |
| Spec DOD-1; Incremental Lookup | Mutate a returned service/store part copy and verify the stored available quantity remains unchanged. | Unit/Defensive Copy | P1 | 1 hour | In-memory store and service; known part fixture. |
| AC-3; Spec DOD; Incremental Lookup Regression | Reject a scheduled job whose non-null `technicianId` does not identify an existing technician, with no stock mutation or reservation. | Negative/Regression | P1 | 1 hour | Scheduled job fixture with unknown technician ID; stock snapshot. |
| AC-2; AC-4 | Submit a valid one-part reservation for an existing scheduled job with a positive whole-number quantity. | API/Functional | P1 | 1.5 hours | Valid scheduled job, assigned technician, available part; transaction mock/store. |
| AC-2; AC-5 | Submit a valid multi-part reservation for an existing scheduled job and confirm every line is processed. | API/Functional | P1 | 2 hours | Valid job and at least two parts with sufficient stock. |
| AC-3; EDGE-UnknownJob | Submit a reservation with an unknown job ID and verify rejection before stock or reservation state changes. | Negative | P1 | 1 hour | Mock store with no matching job; catalog fixture. |
| AC-3; EDGE-NoTechnician | Submit a reservation for a job that exists but has no technician assignment or booked technician slot and verify rejection. | Negative | P1 | 1.5 hours | Mock job with a missing technician and/or missing booked slot. |
| AC-3; EDGE-NonScheduledJob | Submit a reservation for an existing job in CANCELLED or COMPLETED state and verify rejection. | Negative | P1 | 1 hour | Mock job fixtures in at least one non-scheduled state. |
| AC-4; EDGE-UnknownPart | Submit a reservation containing a part ID/SKU that does not exist and verify clear rejection. | Negative | P1 | 1 hour | Mock catalog without the requested part. |
| AC-4; EDGE-QuantityZero | Submit a reservation with quantity `0` and verify rejection with no stock or reservation change. | Input Validation | P1 | 1 hour | Valid job and part; mock store snapshot. |
| AC-4; EDGE-QuantityNegative | Submit a reservation with a negative quantity and verify rejection with no stock or reservation change. | Input Validation | P1 | 1 hour | Valid job and part; mock store snapshot. |
| AC-4; EDGE-QuantityFractional | Submit a reservation with a fractional quantity such as `1.5` and verify rejection. | Input Validation | P1 | 1 hour | Valid job and part; mock store snapshot. |
| AC-4; EDGE-MissingQuantity | Submit a part line that omits quantity and verify clear validation rejection. | Input Validation | P1 | 1 hour | Valid job and part; mock request parser. |
| AC-4; EDGE-EmptyParts | Submit an empty part list and verify rejection with no stock or reservation change. | Input Validation | P1 | 1 hour | Valid scheduled job; mock store snapshot. |
| AC-4; EDGE-EmptyRequest | Submit an empty request body or request with no job/parts and verify clear validation rejection. | Input Validation | P1 | 1 hour | API controller/request parser; mock store snapshot. |
| AC-5; Spec DOD-3 | Reserve a valid multi-part request and verify the reservation is associated with the job and every requested stock quantity is decremented by the full reserved amount. | Integration/Atomicity | P1 | 2 hours | Valid scheduled job, assigned technician, transaction-capable mock store. |
| AC-5; EDGE-ExactQuantity | Reserve exactly the entire available quantity of a part and verify success and that remaining quantity becomes zero. | Boundary | P1 | 1.5 hours | Part fixture with a known quantity such as 1 or 5. |
| AC-6; Spec DOD-4 | Submit a request with insufficient stock for one part and verify no stock changes and no reservation record is created. | Negative/Atomicity | P1 | 1.5 hours | Known available quantity lower than requested quantity; store snapshot. |
| AC-6; EDGE-MultiPartUnavailable | Submit a multi-part request where one part is unavailable and one is available, and verify the entire request fails atomically. | Atomicity | P1 | 2 hours | Two-part fixture, one sufficient and one insufficient. |
| AC-6; EDGE-FailureNoAssociation | Reject an invalid or insufficient-stock request and verify no job/part reservation association or reservation record remains. | Atomicity | P1 | 1.5 hours | Reservation repository/store plus job fixture; snapshot before and after. |
| AC-7; EDGE-DuplicateSufficient | Submit duplicate entries for one part whose aggregated quantity is within available stock and verify one reservation line/association with the summed quantity and one total stock decrement. | Functional/Atomicity | P1 | 2 hours | Part fixture with sufficient stock and duplicate-line request. |
| AC-7; EDGE-DuplicateExceedsStock | Submit duplicate entries for one part whose aggregated quantity exceeds available stock and verify rejection with no stock change or reservation record. | Negative/Atomicity | P1 | 1.5 hours | Part fixture with quantity lower than aggregated request. |
| AC-7; Spec DOD-6 | Repeat a duplicate-part request and verify quantities are summed for both stock validation and reservation recording. | API/Functional | P1 | 1.5 hours | Single valid job, mock catalog/store, duplicate request fixture. |
| AC-8; EDGE-LaterReservation | Reserve part quantity for one job, then submit a later valid job request exceeding the remaining quantity and verify rejection. | Concurrency/Sequence | P1 | 2 hours | Two scheduled jobs, one part, and sequential reservation requests. |
| AC-8; EDGE-LaterReservationSuccess | After one reservation, verify that stock equal to or below the remaining quantity can still be reserved by a later job. | Functional/Sequence | P1 | 1.5 hours | Two scheduled jobs and remaining-stock fixture. |
| AC-8; Spec DOD-7 | Reserve stock against one job and verify that stock reserved for that job is excluded from later availability calculations. | Integration | P1 | 1.5 hours | In-memory catalog with stock counters and reservation records. |
| AC-9; Spec DOD-8 | Create a reservation and verify existing scheduled jobs and their start/end times remain unchanged, including the 45-minute travel-buffer policy. | Regression | P1 | 1.5 hours | Feature 1 technician/job fixtures and availability service. |
| AC-9; TravelBuffer | Verify reservation operations do not create, remove, or modify the travel buffer between existing technician jobs. | Regression | P1 | 1.5 hours | Feature 1 availability service; scheduled technician jobs separated by less than or more than 45 minutes. |
| AC-5/AC-8; INV-Oversell | Verify through boundary and competing-request tests that no successful reservation produces negative available stock. | Concurrency/Boundary | P1 | 2 hours | Synchronization-capable mock store or concurrent HTTP requests. This verifies behavior, not metric collection. |
| AC-6; INV-Atomicity | For rejection cases, verify no reservation is created and no part quantity changes. | Audit/Atomicity | P1 | 2 hours | Store snapshots before/after and fixtures for invalid job/status, unknown part, invalid quantity, and insufficient stock. This verifies behavior, not metric collection. |
| Spec DOD-2; AC-2 | Verify a reservation with multiple positive whole-number parts records only after all requested lines are validated. | API/Atomicity | P1 | 1.5 hours | Valid job and multiple catalog fixtures. |
| Spec DOD-4; AC-6 | Verify missing job, unscheduled job, unknown part, and invalid quantity each return a clear rejection and leave data unchanged. | Negative/Matrix | P1 | 2 hours | Parameterized fixtures for all rejection categories and store snapshots. |

## Deferred Future Enhancement: Operational Metrics

Operational instrumentation and reporting are deferred and are not exit criteria for this feature.
When implemented as a future enhancement, verify oversell and atomicity counts (both target zero),
reservation success rate, rejection rates grouped by reason, and processing-latency distribution
(including median and 95th percentile) over a defined reporting period. Oversell and atomicity
remain behavioral invariants covered by the current tests above; deferring their metric collection
does not defer those correctness checks.

## Edge Case Coverage Summary

| Edge Case | Covered by |
|---|---|
| Unknown job ID | AC-3 / UnknownJob test |
| Existing job with no booked technician slot or no technician assignment | AC-3 / NoTechnician test |
| Scheduled job with unknown technician ID | Incremental Lookup Regression / UnknownTechnician test |
| Job exists but is not scheduled | AC-3 / NonScheduledJob test |
| Known individual part ID returns current quantity | `getPartReturnsCurrentQuantityForKnownId` |
| Unknown individual part ID returns 404 `ApiError` | `getPartReturns404ApiErrorForUnknownId` |
| Returned individual part cannot mutate stored stock | `findPartReturnsDefensiveCopiesThatCannotMutateStock` |
| Scheduled job with unknown technician ID is rejected without mutation | `rejectsScheduledJobWithUnknownTechnicianWithoutMutation` |
| Unknown part ID | AC-4 / UnknownPart test |
| Quantity zero | AC-4 / QuantityZero test |
| Negative quantity | AC-4 / QuantityNegative test |
| Fractional quantity | AC-4 / QuantityFractional test |
| Missing quantity | AC-4 / MissingQuantity test |
| Empty part list | AC-4 / EmptyParts test |
| Empty request | AC-4 / EmptyRequest test |
| Duplicate entries whose combined quantity is sufficient | AC-7 / DuplicateSufficient test |
| Duplicate entries whose combined quantity exceeds stock | AC-7 / DuplicateExceedsStock test |
| One unavailable part in a multi-part request | AC-6 / MultiPartUnavailable test |
| Request exactly equal to available quantity | AC-5 / ExactQuantity test |
| Subsequent request exceeding remaining stock | AC-8 / LaterReservation test |
| Reservation failure leaves no reservation or association | AC-6 / FailureNoAssociation test |

## Acceptance Criteria Coverage Summary

| Acceptance Criterion | Covered by |
|---|---|
| AC-1 | Catalog retrieval and individual catalog-part retrieval tests |
| AC-2 | Valid one-part and multi-part reservation tests |
| AC-3 | Unknown job, missing/unknown technician, and non-scheduled job tests |
| AC-4 | Unknown part and invalid quantity/request tests |
| AC-5 | Multi-part success, stock decrement, exact-quantity, and atomic reservation tests |
| AC-6 | Insufficient stock, unavailable line, and no-association atomicity tests |
| AC-7 | Duplicate sufficient, duplicate excessive, and summed quantity tests |
| AC-8 | Sequential and remaining-stock reservation tests |
| AC-9 | 45-minute travel-buffer and Feature 1 regression tests |

## Exit Criteria

- Every acceptance criterion and listed edge case has a passing mapped test case.
- No successful reservation causes stock to fall below zero.
- No rejected request creates a reservation or changes stock.
- Failed and successful reservation behavior is verified for at least valid, invalid, insufficient, duplicate, and sequential-stock scenarios.
- Feature 1's 45-minute travel-buffer behavior is unchanged.
