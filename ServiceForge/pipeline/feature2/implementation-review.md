# Feature 2 Final Implementation Review

**Decision: Not ready to ship**

## Scope and evidence

- Narrowed implementation review used the approved Feature 2 specification/DoD, metrics deferral
  addendum, prior unresolved findings, focused incremental validation evidence, targeted lookup
  and unknown-technician implementation/tests, and the ENV-1 release-policy conditions.
- The live Angular-to-API verification in the validation report exercised successful reservation
  and rejected-insufficient-stock paths against the running Spring Boot API on 2026-12-09.
- Latest Maven run: `mvn test` in `backend` passed 35 tests on branch
  `sdlc-improvements` at HEAD `529855b3ae1100c1b1bacd68910ecb4dac946557` with a dirty working tree.
- Metrics are expressly deferred and are not a Feature 2 ship gate.

## Checklist results

| Item | Status | Evidence |
|---|---|---|
| Requirements | **Pass** | The approved DoD includes individual catalog lookup and unknown/missing technician rejection; the targeted implementation and tests cover both. |
| Test evidence | **Blocked** | The report identifies the branch, HEAD, dirty worktree, Maven result, Angular build, and live integration results. It does not establish a clean exact release snapshot. |
| Correctness and business rules | **Pass** | Lookup returns current quantity and 404 for unknown IDs; store/service copies are defensive; unknown technician rejection leaves stock and reservation state unchanged. |
| Integration and error handling | **Pass** | The live Angular UI sent a multi-part reservation to the API and received 201; the UI refreshed stock to match API GETs. An over-stock request returned 409 with visible error feedback, and subsequent API GETs confirmed no stock mutation. |
| Architecture and compatibility | **Pass** | Incremental lookup follows existing controller/service/store conventions and introduces no database or external service. |
| Regression and maintainability | **Pass** | Targeted diff is limited to lookup and unknown-technician coverage; 35 Maven tests pass on the documented dirty worktree. |
| Documentation | **Pass** | The validation report discloses the dirty worktree, deferred metrics, prior mock-only evidence, and later live API integration results, including the remaining source-revision limitation. |

## Blocking findings

- **E-1 — Exact shipped revision is not verified.** The report identifies a dirty worktree at branch
  `sdlc-improvements`, HEAD `529855b3ae1100c1b1bacd68910ecb4dac946557`, but dirty trees have no exact
  committed snapshot and release policy requires review and tests on the exact source revision.
  **Required correction:** preserve current changes while a human identifies the exact revision or
  change set to test; Tester reruns affected verification on that exact revision before review.
- **E-2 — Working tree is dirty.** PR/release policy requires a clean worktree and a published exact
  source head; the review must not presume dirty changes are clean or committed.
  **Required correction:** human direction for exact commit/worktree disposition and Tester
  verification of the resulting source head.
- **ENV-1 — Release policy remains unverifiable.** The environment cannot verify required
  branch-protection/ruleset policy or PR/required-check status. Owner/admin confirmation is required
  before PR creation or shipping.
  **Required correction:** repository owner/admin verifies policy, exact required checks, source
  publication, duplicate PR status, and human approvals.

## Resolved UI findings

- **H-1 resolved:** browser scenarios provide client behavior evidence with controlled fixtures.
- **INT-1 resolved:** the validation report records live API evidence: a multi-part reservation
  returned 201 with visible success and refreshed stock; an insufficient-stock request returned
  409 with visible error and unchanged stock confirmed by API GETs. This closes the exercised
  integration paths, not verification of a clean release revision.

## Non-blocking disposition

- **Travel-buffer boundary test:** **not separately required by approved Feature 2 DOD.** The DOD
  requires the 45-minute travel-buffer policy to remain unchanged. The existing
  `reservationPreservesScheduledJobsAndTravelBufferConstant` assertion covers that non-mutation
  requirement. The test-plan row for less-than/exactly/greater-than gaps is not an approved Feature
  2 boundary requirement and may be excluded as a Feature 2 ship gate.
- **Operational metrics:** resolved/deferred; no metrics instrumentation or collection evidence is
  required.

## Final decision

**No-Ship.** The implementation and targeted tests pass, and live UI-to-API integration is now
verified for the exercised success and rejection paths. E-1 and E-2 remain because verification
was performed on a dirty worktree rather than the exact clean, published release source. ENV-1
remains because owner/admin confirmation of required release policy and checks is outstanding.
Reconsider Ship only after the release source is identified and verified clean, and ENV-1 is
resolved.
