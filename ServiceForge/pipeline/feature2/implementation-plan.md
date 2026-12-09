# Feature 2 Incremental Plan: Individual Part Lookup

## Scope

Implement only the approved incremental change: retrieve one catalog part by ID using
`GET /api/parts/{id}`. Return `200` with the part's current available quantity, or `404` in the
existing `ApiError` shape for an unknown ID. The store/service lookup must be read-only and return
a defensive copy; `MockDataStore.findPart` currently exposes a live `Part`.

Do not re-implement or expand reservation behavior. Preserve the in-memory/mock architecture,
reservation atomicity and idempotency, valid-technician eligibility, Feature 1's 45-minute policy,
and the deferral of operational metrics. The existing scheduled job plus a valid existing
`technicianId` satisfies the booked-slot requirement; do not add reservation setup for this lookup.
No Angular behavior or data-model changes are planned.

## Ordered implementation tasks

1. **Add a defensive part lookup — Backend Developer**
   - **Depends on:** None.
   - **Work:** Provide a service/store read path by ID that returns an isolated copy and does not
     permit callers to mutate stored inventory. Preserve the existing catalog behavior.
   - **Done checks:** Existing ID returns a copy with the stored current quantity; missing ID is
     represented as absent; mutating the returned object leaves stored stock unchanged; existing
     reservation code continues to use its controlled mutation path.

2. **Expose the individual-part endpoint — Backend Developer**
   - **Depends on:** Task 1.
   - **Work:** Add `GET /api/parts/{id}` through the existing controller and response conventions.
   - **Done checks:** A known ID returns `200` with the current available quantity; an unknown ID
     returns `404` with the established `ApiError` response shape; no stock or reservation state
     changes during either lookup.

3. **Cover lookup and immutability — Tester**
   - **Depends on:** Tasks 1 and 2.
   - **Work:** Add focused service/store and controller tests for successful lookup, current
     quantity, unknown ID/error shape, and defensive-copy/read-only behavior.
   - **Done checks:** Each case has an assertion for its expected status/data or error shape;
     defensive-copy test proves stored stock is unchanged after attempting to mutate the returned
     value; focused tests pass.

4. **Update verification documentation — Tester**
   - **Depends on:** Task 3.
   - **Work:** Update `pipeline/feature2/test-plan.md` with the individual-lookup cases and update
     `pipeline/feature2/validation-report.md` with their evidence and any remaining gaps.
   - **Done checks:** The test plan maps known-ID/current-quantity, unknown-ID/404, and
     read-only-copy checks to named tests; the report records actual outcomes and does not claim
     unrun checks as passing.

5. **Run regression verification and record the tested revision — Tester**
   - **Depends on:** Tasks 3 and 4.
   - **Work:** Run backend tests, confirm existing reservation/idempotency and Feature 1 regression
     coverage remains passing, and record the exact tested commit/revision and worktree context in
     the validation report.
   - **Done checks:** `mvn test` passes with zero failures/errors; existing atomicity, idempotency,
     and 45-minute-policy regression tests remain green; validation report identifies the tested
     revision and command/result.

## Risks and mitigations

- **Live-object mutation could corrupt inventory:** return a defensive copy and test that mutating
  the lookup result cannot change stored quantity.
- **Endpoint could diverge from established API behavior:** reuse existing controller conventions
  and assert the current `ApiError` shape for 404.
- **Incremental work could disturb completed reservation behavior or unrelated local edits:** keep
  code scope to lookup only; preserve the current dirty worktree and verify reservation regression
  tests without resetting or overwriting local changes.

## Remaining shipping blockers (outside this change's scope)

- The worktree is already dirty, and existing test reports do not establish the exact revision
  tested for this increment. Preserve all local changes; identify and record the precise revision
  and working-tree context used for final verification.
- Complete the previously requested manual Angular workflow review (loading/empty states, job and
  quantity entry, success/error feedback, stock refresh, and ambiguous-network retry). No Angular
  changes are included in this plan.
- Obtain the owner/admin policy check before shipping.

The requirements and design addendum are Ready; there is no remaining scope or contract blocker
for implementing the lookup. These shipping gates do not expand this plan.
