# Feature 2 Implementation Review

## Review context

- **Review date:** 2026-12-05
- **Implementation commit:** `87bacefe24840a938df778b21ded8ae4229b3944`
- **Current review HEAD:** `d1fd1e05f0ed8b3e8e1deb13bf851baaab5ce3af`
- **Evidence:** [Feature 2 specification](../features/feature-2-stock-and-parts-reservation.md),
  [requirements](../feature-2-requirements.md), [architecture ADR](../decisions/feature-2-architecture-adr.md),
  [design review](../decisions/feature-2-design-review.md), [test plan](./test-plan.md),
  [Tester validation report](./validation-report.md), and [test results](./test-results.md).
- Feature 2 source files have no working-tree diff from HEAD. The validation report was committed
  after the implementation commit and says it reviewed the current working tree; it does not name
  the tested commit explicitly.

## Checklist results

| Checklist item | Status | Evidence |
|---|---|---|
| Requirements | **Blocked** | Finding F-1: the Feature 2 requirements specify reservation success rate, rejection rate by reason, and processing latency, but the implementation does not collect these metrics. |
| Test evidence | **Blocked** | Finding F-1 has no instrumentation or passing metric-collection test evidence; the Tester report explicitly says these metrics cannot be verified. The Angular UI also has build-only verification. |
| Correctness and business rules | **Pass, with human confirmation** | Reservation validation, aggregation, stock checks, atomic mutation, and idempotency are covered; confirm the job/technician assignment satisfies the separate booked-slot wording. |
| Integration and error handling | **Pass** | Angular HTTP calls use a service; backend validation, not-found, and conflict responses use the established response shapes/statuses. |
| Architecture and compatibility | **Pass** | The change follows the in-memory store and constructor-injection conventions and introduces no database or external service. |
| Regression and maintainability | **Pass** | Feature 2's current source is unchanged from the reviewed commit; supplied tests cover stock concurrency and existing job/travel-buffer non-mutation. |
| Documentation | **Blocked** | The specification's Definition of Done and the requirements/test plan differ on metrics and individual lookup; resolve and align these artifacts before ship approval. |

## Blocking finding

### F-1 — Required reservation metrics are not collected

- **Requirement:** `pipeline/feature-2-requirements.md`, Metrics section, calls for reservation
  success rate, rejection rate grouped by reason, and processing latency distribution. The
  Feature 2 test plan also requires these metrics to be collectable at exit.
- **Evidence:** No reservation metric instrumentation is present in the reviewed backend sources.
  The Tester validation report explicitly says success/rejection grouping and latency
  instrumentation are not implemented and cannot be verified.
- **Review result:** **Fail — blocking.** Passing functional tests show reservation behavior in
  those test cases; they do not provide the required operational measurements.
- **Required action:** Implement the specified collection and reporting mechanism, define the
  reporting period/output contract, and have the Tester verify success counts, rejection reasons,
  and latency distribution. Alternatively, the product owner must explicitly defer/remove these
  requirements and align the approved requirements and test plan before review can pass.

## Passed

- **Core acceptance behavior:** The validation report maps all 10 acceptance criteria to passing
  backend tests. Coverage includes catalog quantities, scheduled-job checks, quantity validation,
  all-or-nothing updates, duplicate-line aggregation, sequential stock availability, and
  idempotent replay/conflict behavior.
- **Atomicity and concurrency:** The service serializes reservation processing, and the store
  checks every requested quantity before mutating stock. The Tester reports passing tests for
  multi-part failure atomicity and competing requests for the last stock.
- **API contracts:** The controller returns the established response shapes and status codes:
  invalid requests as 400, missing jobs/parts as 404, and state/stock/idempotency conflicts as 409.
- **Architecture:** The backend uses the existing in-memory `MockDataStore` and constructor
  injection. Frontend HTTP calls are in an Angular service rather than the component.
- **Test evidence:** The Tester reports `mvn test` passed with 31 tests (0 failures, 0 errors,
  0 skipped), including 26 Feature 2 tests, and `npm.cmd run build` completed. This review relied
  on those recorded results and did not rerun the Tester step.
- **Feature 1 preservation:** The reservation tests report that jobs and their times remain
  unchanged and the 45-minute constant remains 45. The current working-tree difference in the
  Feature 1 scheduling service removes obsolete comments only; it does not alter the booking
  predicate or travel-buffer behavior.

## Secrets hook validation

- **Command:** `node --test .github/hooks/secret-scan.test.cjs`
- **Outcome:** **Passed** — 7 tests. The synthetic API-key file-write attempt was denied before
  the temporary path existed, and the fake value was not included in the hook response.
- This validates the pre-write scanner only; it does not verify Feature 2 behavior or resolve
  blocking finding F-1.

## Failed or incomplete

- **Reservation metrics — blocking gap (F-1).** The requirements and test-plan exit criteria
  specify success rate, rejection rate by reason, and processing latency, but the implementation
  has no instrumentation to collect them.
- **Individual-part catalog lookup — planned case absent.** The test plan calls for retrieving one
  catalog part and marks the case P1, but the implementation exposes only `GET /api/parts`. The
  full-catalog endpoint satisfies the Feature 2 Definition of Done as written; the individual
  lookup is a test-plan deviation that needs an explicit disposition.
- **Frontend behavior — build-only verification.** The Angular build passed, but the validation
  report identifies no automated UI tests. Therefore end-to-end interaction and user-visible
  error/retry behavior are not demonstrated by the supplied test evidence.

## Needs human review

1. **Resolve metrics scope:** confirm whether metrics are required for this release. If yes, add
   them and test them. If no, explicitly defer or remove the metrics exit criteria from the
   approved requirements/test plan.
2. **Resolve individual lookup scope:** confirm whether a part-by-ID lookup is required. If yes,
   implement and test it; otherwise approve the test-plan deviation.
3. **Confirm the booked-slot model assumption:** the requirement says a job must have a booked
   technician slot. The current data model represents assignment with `technicianId`; there is no
   separate slot entity. Confirm that a scheduled job with a valid technician assignment is the
   intended equivalent.
4. **Manually review the Angular workflow:** verify loading and empty states, selecting a job,
   entering multiple quantities, visible success/error feedback, stock refresh after success, and
   retry behavior after an ambiguous network failure.
5. **Confirm tested revision if code has moved:** the validation report lacks an explicit tested
   commit SHA. The reported tests are associated with the implementation commit by repository
   history and no Feature 2 source changes are present in the current worktree, but record the
   tested revision in future validation reports.

## Recommendation: No-Ship

The reported automated suites pass and the core Definition-of-Done behavior is well covered.
**Finding F-1 independently requires No-Ship:** required reservation success/rejection and latency
metrics cannot currently be collected or verified. The P1 individual-lookup test-plan case and the
booked-slot interpretation also need disposition. Do not ship until the metrics are implemented
and tested, or explicitly deferred through approved requirement/test-plan changes, and the
remaining scope questions are resolved. Rerun affected verification before reconsidering the
decision.
