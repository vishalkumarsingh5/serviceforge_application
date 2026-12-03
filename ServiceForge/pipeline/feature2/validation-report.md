# Feature 2 Validation Report

## Scope and result

Reviewed Feature 2 against `pipeline/features/feature-2-stock-and-parts-reservation.md`,
`pipeline/feature-2-requirements.md`, and `pipeline/feature2/test-plan.md`, including the current
working-tree implementation and tests.

**Result: Partial coverage; current automated suites pass.** Core reservation behavior is covered,
but the test plan has explicitly listed gaps and some metrics or interface cases are not
implemented.

## Effort, Copilot use, and test automation

- **Planning:** Active time was not separately tracked.
- **Implementation:** Active time was not separately tracked.
- **Verification:** Recorded runtimes were 3.314 s for the full Maven suite, 5.201 s for the
  Feature 2-only Maven run, and 2.146 s for the latest Angular build.
- **GitHub Copilot:** Assisted with Feature 2 planning/documentation, backend and Angular
  implementation, test authoring, and acceptance-criteria coverage review.
- **Automatic test execution:** Running `mvn test` from `backend` invokes Maven Surefire, which
  discovers and runs the JUnit tests under `backend/src/test/java`, including both Feature 2 test
  classes. The repository has no GitHub Actions workflow, so tests are not automatically triggered
  on pushes or pull requests. The frontend defines a build command but no automated test script.

## Test execution

| Command | Result |
|---|---|
| `mvn test` (from `backend`) | **Passed** — 31 tests, 0 failures, 0 errors, 0 skipped. Feature 2 contributes 26 tests; Feature 1 contributes 5 regression tests. |
| `npm.cmd run build` (from `frontend`) | **Passed** — Angular build completed. No frontend automated test script is configured. |

## Acceptance-criteria traceability

| Requirement | Passing test evidence | Status |
|---|---|---|
| AC-1: Retrieve catalog and current available quantities | `PartsReservationControllerTest.getPartsReturnsCatalogQuantities`; `PartsReservationServiceTest.retrievesCatalogWithCurrentQuantities` | **Covered** for full catalog. Test-plan-only individual lookup is not exposed as an endpoint/service action. |
| AC-2: Accept one or more part/quantity entries for an existing job | `PartsReservationControllerTest.reservesOnePartThroughApiAndDecrementsStock`, `reservesMultiplePartsThroughApi`; matching service tests | **Covered.** |
| AC-3: Require existing scheduled job with technician assignment/booked slot | `PartsReservationServiceTest.rejectsUnknownJobWithoutMutation`, `rejectsJobWithoutTechnicianWithoutMutation`, `rejectsNonScheduledJobWithoutMutation`; controller rejection tests | **Covered for the available model** (scheduled state and technician assignment). There is no separate booked-slot model to test independently. |
| AC-4: Require existing parts and positive whole-number quantities | `PartsReservationServiceTest.rejectsUnknownPartWithoutMutation`, `rejectsZeroNegativeFractionalAndMissingQuantitiesWithoutMutation`; `PartsReservationControllerTest.apiRejectsInvalidPartAndQuantitiesWithoutMutation` | **Covered** for unknown/missing part ID and invalid numeric quantities at service/API levels. |
| AC-5: Record complete reservation against job and decrement stock | `PartsReservationServiceTest.reservesOnePartAndAssociatesItWithTheScheduledJob`, `reservesMultiplePartsAtomicallyAndDecrementsEveryLine`, `reservesExactAvailableQuantityLeavingZeroStock`; controller success tests | **Covered.** |
| AC-6: Reject invalid/insufficient request without reservation or stock changes | Invalid-case service tests and `assertNoReservation` assertions; `rejectsInsufficientStockAndMultiPartUnavailabilityAtomically`; controller rejection cases | **Covered** for tested invalid job, assignment/status, part, quantity, empty request, and insufficient-stock cases. |
| AC-7: Aggregate duplicate lines before stock check and record | `PartsReservationServiceTest.aggregatesDuplicatePartsAndRejectsDuplicateExceedingStock`; `PartsReservationControllerTest.apiReplaysIdempotencyKeyAndRejectsChangedPayloadAsConflict` | **Covered** for sufficient and excessive aggregate quantities, including no-record assertion on excess. |
| AC-8: Previously reserved stock is unavailable to later reservations | `PartsReservationServiceTest.laterReservationCannotExceedRemainingStock`, `laterReservationCanUseStockAtOrBelowRemainingQuantity` | **Covered.** |
| AC-9: Feature 2 does not change the 45-minute policy | `PartsReservationServiceTest.reservationPreservesScheduledJobsAndTravelBufferConstant` | **Covered for the Feature 2 non-mutation requirement:** job times and the 45-minute constant remain unchanged. The separate test-plan travel-gap scenario is not exercised. |
| AC-10: Require idempotency key; replay same request; conflict on changed job/request | `PartsReservationServiceTest.idempotencyReplayReturnsOriginalReservationAndChangedPayloadConflicts`; `PartsReservationControllerTest.apiRejectsEmptyRequestMissingHeaderAndMissingQuantity`, `apiReplaysIdempotencyKeyAndRejectsChangedPayloadAsConflict` | **Covered.** Same logical request (including duplicate lines) replays; changed quantity and changed job conflict; missing header rejects. |

## Edge-case traceability

| Edge case | Passing test evidence |
|---|---|
| Unknown job ID | `rejectsUnknownJobWithoutMutation`; `apiRejectsUnknownJobAndLeavesStockUnchanged` |
| Existing job without technician assignment | `rejectsJobWithoutTechnicianWithoutMutation`; `apiRejectsCancelledOrUnassignedJobWithoutMutation` |
| Existing job not scheduled | `rejectsNonScheduledJobWithoutMutation`; `apiRejectsCancelledOrUnassignedJobWithoutMutation` |
| Unknown part ID | `rejectsUnknownPartWithoutMutation`; `apiRejectsInvalidPartAndQuantitiesWithoutMutation` |
| Zero / negative / fractional / missing quantity | `rejectsZeroNegativeFractionalAndMissingQuantitiesWithoutMutation`; `apiRejectsInvalidPartAndQuantitiesWithoutMutation`; `apiRejectsEmptyRequestMissingHeaderAndMissingQuantity` |
| Empty part list or empty request | `rejectsEmptyAndNullRequestsWithoutMutation`; `apiRejectsEmptyRequestMissingHeaderAndMissingQuantity` (empty JSON and empty body) |
| Duplicate part lines aggregate within stock | `aggregatesDuplicatePartsAndRejectsDuplicateExceedingStock`; API idempotency replay test |
| Duplicate part lines aggregate beyond stock | `aggregatesDuplicatePartsAndRejectsDuplicateExceedingStock`; explicit no-reservation assertion |
| One part unavailable in a multi-part request | `rejectsInsufficientStockAndMultiPartUnavailabilityAtomically`; valid-line plus unknown-part case also asserts no mutation |
| Request exactly equals available stock | `reservesExactAvailableQuantityLeavingZeroStock` |
| Later request exceeds remaining stock | `laterReservationCannotExceedRemainingStock` |
| Failed request creates no reservation/association | Explicit `assertNoReservation` assertions for invalid job, assignment, status, part, quantity, empty request, insufficient stock, duplicate-over-stock, and later-stock rejection cases |
| Same idempotency key and logical request replays without another deduction | `idempotencyReplayReturnsOriginalReservationAndChangedPayloadConflicts`; `apiReplaysIdempotencyKeyAndRejectsChangedPayloadAsConflict` |
| Same idempotency key reused for different job or quantities | Service test and API idempotency replay test assert conflict and unchanged stock/original reservation |

## Remaining test-plan items outside complete acceptance/edge coverage

- **Individual catalog part retrieval:** a test-plan case, but there is no individual-part endpoint or service action. AC-1's full-catalog behavior is tested.
- **Separate booked-slot absence:** the model has no separate slot entity; current tests cover the representable unassigned-job case (`technicianId == null`).
- **TravelBuffer boundary scenario:** the plan asks for less-than/exactly/greater-than 45-minute gaps in both booking orders. Feature 2 does not book jobs, and the current Feature 1 service checks interval overlap without applying the 45-minute constant as a booking-gap rule; this separate policy behavior is not covered by the Feature 2 tests.
- **Reservation metrics and latency:** success/rejection grouping and median/95th percentile latency instrumentation are not implemented, so those plan metrics cannot be verified.
- **Frontend interaction:** Angular build passes, but no frontend automated test script or executable UI test case is present in the plan.

The concurrency test was strengthened to assert the losing request fails specifically with the expected insufficient-stock error, not merely any exception.

## Handoff

No test failures were observed. All specification acceptance criteria and listed edge cases have
passing test evidence for the behavior representable by the current model. The test-plan-only and
instrumentation gaps above remain visible and are not represented as passing. No application
behavior was changed.
