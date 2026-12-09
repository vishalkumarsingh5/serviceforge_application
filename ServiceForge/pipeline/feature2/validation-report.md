# Feature 2 Validation Report

## Scope and result

Reviewed Feature 2 against `pipeline/features/feature-2-stock-and-parts-reservation.md`,
`pipeline/feature-2-requirements.md`, and `pipeline/feature2/test-plan.md`, including the current
working-tree implementation and tests.

**Result: Partial coverage; current automated suites pass.** Core reservation behavior is covered,
but the test plan has explicitly listed gaps and some interface cases are not implemented.

**Scope update (2026-12-08):** Operational reservation metric collection and reporting are deferred
to a future enhancement and are not Feature 2 acceptance criteria or shipping gates. The absence
of that instrumentation is not a test failure. Tests must still verify the behavioral invariants
that successful reservations do not oversell stock and rejected requests do not mutate stock or
reservation state.

## Incremental individual-part lookup verification (2026-12-08)

**Result for this increment: PASS.** The current working-tree implementation and focused regressions
were tested; this does not certify a clean or committed revision.

- Branch: `sdlc-improvements`
- HEAD: `529855b3ae1100c1b1bacd68910ecb4dac946557`
- Worktree: dirty (pre-existing modifications were present; this work did not clean or overwrite them).
- Test context: tests ran against the current working tree, including its uncommitted implementation
  and test changes. Do not interpret these results as validation of the clean committed HEAD.

| Requirement | Test evidence and assertion | Status |
|---|---|---|
| Known part ID returns current quantity | `PartsReservationControllerTest.getPartReturnsCurrentQuantityForKnownId` reserves 3 units, then GETs `/api/parts/101` and asserts ID/SKU/name and available quantity `17`. | **Covered / passed** |
| Unknown part ID returns 404 `ApiError` | `PartsReservationControllerTest.getPartReturns404ApiErrorForUnknownId` asserts HTTP 404 and `message` equal to `No part with id 999`. | **Covered / passed** |
| Service/store result is a defensive copy | `PartsReservationServiceTest.findPartReturnsDefensiveCopiesThatCannotMutateStock` decreases the service-returned and store-returned copies, then asserts stored and subsequently returned stock remain `20`. | **Covered / passed** |
| Scheduled job with unknown technician ID is rejected without mutation | `PartsReservationServiceTest.rejectsScheduledJobWithUnknownTechnicianWithoutMutation` asserts rejection, identical stock snapshot, and no reservation. Existing null technician coverage remains in `rejectsJobWithoutTechnicianWithoutMutation`. | **Covered / passed** |

No lookup-specific testability or data-model blocker remains for these cases. No frontend tests
were run or required for this backend-only increment.

## Browser-based Angular workflow review (2026-12-08)

**Outcome: client workflow scenarios passed with controlled API mocks; live frontend/backend
integration remains unverified.** The review exercised the Angular app in a browser. No application
code or test files were changed.

- The frontend was served at `http://127.0.0.1:4200/`; `npm.cmd start -- --host 127.0.0.1
  --port 4200` compiled successfully.
- A backend launch via the Java debugger initially reported a started session, but a subsequent
  session check found no active session and `GET http://localhost:8080/api/parts` failed with
  connection refused. The launch was not retried.
- With the real API unavailable, the browser first showed the loading message, then the visible
  load error, empty catalog/jobs messages, and a disabled Reserve button.
- With browser-intercepted API fixtures, an empty catalog/job response showed both empty states.
  A scheduled job and two catalog parts then showed the job selector and quantity inputs.
- Clicking Reserve without selecting a job displayed `Select a scheduled job.` Selecting the job
  and reserving 2 filters plus 1 belt showed `Reservation #1 created for job #1.` and refreshed
  available stock to 18 filters and 7 belts.
- For retry behavior, the mock committed a second reservation (1 filter and 2 belts) but returned
  a simulated 502 response. The UI displayed `Simulated response lost after commit.` Retrying the
  unchanged request reused the same idempotency key; three POST attempts produced only two unique
  mock reservations, and the final refreshed stock was 17 filters and 5 belts.

These browser observations verify Angular client state/rendering against controlled responses,
not a live connection to the Spring Boot backend. The mock exercise was not added as a persistent
automated test. The transient `Reserving...` state was not separately observed.

## Current-branch verification (2026-12-09)

- Branch: `sdlc-improvements`.
- HEAD: `529855b3ae1100c1b1bacd68910ecb4dac946557`.
- Worktree: dirty, with 43 `git status --porcelain` entries, including changes outside Feature 2
  and untracked files. These results describe the current working tree, not a clean, exact release
  snapshot.

| Command / check | Result |
|---|---|
| `mvn test` (working directory `backend`) | **Passed** — 35 tests, 0 failures, 0 errors, 0 skipped; BUILD SUCCESS; total time 4.609 s. Ran against the dirty working tree above. |
| `npm.cmd run build` (working directory `frontend`) | **Passed** — Angular build completed successfully. |
| Frontend `http://127.0.0.1:4200/` | HTTP 200 from the Angular dev server. |
| Backend debugger / `GET http://localhost:8080/api/parts` | **Not verified** — debugger reported a started session, but a follow-up found no active session. The API request first failed to connect and later timed out. No second Java launch was attempted. |

**Disposition at the time of this earlier verification:** E-1 and E-2 remained open because the
commands ran on a dirty working tree and did not establish a clean, published exact release
snapshot. INT-1 was still open because the real backend was then unavailable. The live integration
verification completed later the same day is recorded below and supersedes the earlier INT-1
status. The prior browser-intercepted API scenarios remain client-only evidence, not live
integration verification.

## Live Angular-to-API integration (2026-12-09 10:50 +05:30)

**Result: PASS for the exercised live success and rejection paths.** The browser used the actual
Angular UI and Spring Boot API; no API interception or mock fixtures were installed.

- Branch: `sdlc-improvements`.
- HEAD: `529855b3ae1100c1b1bacd68910ecb4dac946557`.
- Worktree: dirty, with 43 `git status --porcelain` entries. The result applies to this running
  working tree, not a clean/published release snapshot.
- The Angular UI loaded scheduled job #1 (Acme Corp) and catalog stock from the live backend.
  Baseline API state: part 101 `FLT-100` = 20, part 102 `BLT-220` = 8, part 103 `CAP-330` = 12.
- **Successful reservation:** selected job #1 and entered quantity 1 for part 101 and quantity 1
  for part 102. The browser observed `POST http://localhost:8080/api/jobs/1/reservations` return
  **201**. UI feedback was `Reservation #1 created for job #1.` The UI refreshed to 19 filters and
  7 belts; direct `GET /api/parts` and `GET /api/parts/101`, `/102`, `/103` confirmed quantities
  19, 7, and 12 respectively.
- **Rejected request / no mutation:** entered 999 for part 103, whose available quantity was 12.
  The same reservation endpoint returned **409**. UI displayed
  `Insufficient stock for part 103: requested 999, available 12`. Subsequent direct catalog and
  individual-part GETs still returned 19, 7, and 12, confirming the failed request did not change
  stock.
- **Runtime side effect:** the successful integration check created reservation #1 and reduced
  the in-memory quantities for parts 101 and 102 by one each. This is the expected mock-store
  behavior; it resets when the backend restarts.

This closes the live UI/API behavior verification for the exercised paths (INT-1). It does not
close E-1 or E-2: verification still ran against a dirty worktree, so it is not evidence for a
clean, exact published release revision.

## Committed revision verification (2026-12-09 12:38 +05:30)

**Result: backend test suite and frontend production build passed on the exact committed HEAD.**

- Branch: `sdlc-improvements`.
- Tested HEAD: `77b4d03c54a058d6e51be77dbee97268b925bb1c`.
- The backend and frontend source trees had no working-tree modifications at test start. The
  overall repository worktree remained dirty with 20 status entries, including unrelated changes
  and untracked files; this was not a clean release worktree.

| Command | Working directory | Result |
|---|---|---|
| `mvn test` | `backend` | **Passed** — 35 tests, 0 failures, 0 errors, 0 skipped; BUILD SUCCESS; total time 3.815 s. |
| `npm.cmd run build` | `frontend` | **Passed** — Angular production build completed successfully; build hash `5a474ab90ca0218c`. |

These commands ran with HEAD at the stated commit and no local changes in `backend/src` or
`frontend/src`. The live browser/API interaction documented in the preceding section was performed
earlier against the dirty working tree at `529855b3ae1100c1b1bacd68910ecb4dac946557`; this report
does not claim that the live interaction itself was repeated on HEAD `77b4d03...`. Publication,
whole-worktree cleanliness, and release-policy evidence are not established by these test/build
results.

## Current published revision verification (2026-12-09 15:54 +05:30)

**Result: backend tests and frontend production build passed on the current published HEAD.**

- Branch: `sdlc-improvements`.
- Tested HEAD: `d011d426bcf78bb5191be930736eb4c5e169d515`.
- `HEAD` matched `origin/sdlc-improvements`; the worktree was clean before and after verification.
- This evidence-publication commit changed review/workflow documentation only; backend and
  frontend source were unchanged from application revision
  `052fc9d7295501f3f90958fca22784a1372eded0`.

| Command | Working directory | Result |
|---|---|---|
| `mvn test` | `backend` | **Passed** — 35 tests, 0 failures, 0 errors, 0 skipped; BUILD SUCCESS; total time 4.767 s. |
| `npm.cmd run build` | `frontend` | **Passed** — Angular production build completed successfully; build hash `5a474ab90ca0218c`. |

The repository owner confirmed that the complete required-check set for target branch
`c3-shipping-sharing` is exactly `mvn test` and `npm.cmd run build`, with no additional required
checks. The GitHub MCP environment cannot independently read branch-protection/ruleset policy;
this confirmation is human-verified.

## Current release finding dispositions

- **E-1 — Closed:** the current published HEAD has passing backend tests and frontend build.
- **E-2 — Closed:** the source branch is published, local and remote heads match, and the worktree
  is clean.
- **INT-1 — Closed by human disposition:** the live UI/API success (201) and rejection/no-mutation
  (409) paths passed on `529855b3ae1100c1b1bacd68910ecb4dac946557`. This report does not claim a
  live browser rerun on `d011d42`; current backend tests and frontend build passed separately.
- **ENV-1 — Closed by repository-owner confirmation:** required check policy and approval were
  confirmed by the user; both required commands passed on current HEAD.

## Effort, Copilot use, and test automation

- **Planning:** Active time was not separately tracked.
- **Implementation:** Active time was not separately tracked.
- **Verification:** The current committed-HEAD rerun took 3.815 s for `mvn test` and 2.113 s for
  `npm.cmd run build`. Earlier recorded runtimes were 3.314 s for the full Maven suite, 5.201 s
  for the Feature 2-only Maven run, and 2.146 s for an Angular build.
- **GitHub Copilot:** Assisted with Feature 2 planning/documentation, backend and Angular
  implementation, test authoring, and acceptance-criteria coverage review.
- **Automatic test execution:** Running `mvn test` from `backend` invokes Maven Surefire, which
  discovers and runs the JUnit tests under `backend/src/test/java`, including both Feature 2 test
  classes. The repository has no GitHub Actions workflow, so tests are not automatically triggered
  on pushes or pull requests. The frontend defines a build command but no automated test script.

## Test execution

| Command | Result |
|---|---|
| `mvn test` (working directory `backend`, 2026-12-08) | **Passed** — 35 tests, 0 failures, 0 errors, 0 skipped; BUILD SUCCESS; Maven total time 4.715 s. This run used the dirty current working tree described above, not a clean committed HEAD. |

## Acceptance-criteria traceability

| Requirement | Passing test evidence | Status |
|---|---|---|
| AC-1: Retrieve catalog and current available quantities | `PartsReservationControllerTest.getPartsReturnsCatalogQuantities`; `PartsReservationServiceTest.retrievesCatalogWithCurrentQuantities`; `PartsReservationControllerTest.getPartReturnsCurrentQuantityForKnownId`; `PartsReservationControllerTest.getPartReturns404ApiErrorForUnknownId`; `PartsReservationServiceTest.findPartReturnsDefensiveCopiesThatCannotMutateStock` | **Covered** for the complete catalog and individual lookup additions. |
| AC-2: Accept one or more part/quantity entries for an existing job | `PartsReservationControllerTest.reservesOnePartThroughApiAndDecrementsStock`, `reservesMultiplePartsThroughApi`; matching service tests | **Covered.** |
| AC-3: Require existing scheduled job with technician assignment/booked slot | `PartsReservationServiceTest.rejectsUnknownJobWithoutMutation`, `rejectsJobWithoutTechnicianWithoutMutation`, `rejectsScheduledJobWithUnknownTechnicianWithoutMutation`, `rejectsNonScheduledJobWithoutMutation`; controller rejection tests | **Covered for the available model** (missing and unknown technician assignments). There is no separate booked-slot model to test independently. |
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
| Scheduled job with unknown technician ID | `rejectsScheduledJobWithUnknownTechnicianWithoutMutation` |
| Existing job not scheduled | `rejectsNonScheduledJobWithoutMutation`; `apiRejectsCancelledOrUnassignedJobWithoutMutation` |
| Known individual part ID returns current quantity | `getPartReturnsCurrentQuantityForKnownId` |
| Unknown individual part ID returns 404 `ApiError` | `getPartReturns404ApiErrorForUnknownId` |
| Returned individual part cannot mutate stored stock | `findPartReturnsDefensiveCopiesThatCannotMutateStock` |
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

- **Individual catalog part retrieval:** the incremental lookup is now implemented and its known-ID, unknown-ID/404, current-quantity, and defensive-copy behavior passed the tests listed above.
- **Separate booked-slot absence:** the model has no separate slot entity; current tests cover the representable unassigned-job case (`technicianId == null`).
- **TravelBuffer boundary scenario:** the plan asks for less-than/exactly/greater-than 45-minute gaps in both booking orders. Feature 2 does not book jobs, and the current Feature 1 service checks interval overlap without applying the 45-minute constant as a booking-gap rule; this separate policy behavior is not covered by the Feature 2 tests.
- **Reservation metrics and latency:** success/rejection grouping and median/95th percentile latency instrumentation are not implemented. Their collection and reporting are deferred to a future enhancement; they are not current Feature 2 exit criteria.
- **Frontend interaction:** The browser review above covers empty/loading/error states, job
  selection, multi-part submission, success feedback, refreshed quantities, and retry after an
  ambiguous mocked response. Live backend integration and a persistent automated UI test remain
  unverified/unavailable.

The concurrency test was strengthened to assert the losing request fails specifically with the expected insufficient-stock error, not merely any exception.

## Handoff

No failures were observed for the incremental lookup and unknown-technician regression cases:
all four additions are covered and pass on the current working tree. This is not a clean committed
HEAD validation. Broader Feature 2 test-plan gaps listed above remain partial/not covered and are
not represented as passing. The Tester step added tests and documentation only; application
behavior was not changed during verification.
