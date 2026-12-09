# SDLC Workflow Dashboard

| Dashboard field | Value |
|---|---|
| Feature | Feature 2 — Stock and Parts Reservation |
| Snapshot | 2026-12-09 |
| Workflow state last verified | 2026-12-09 16:06 (+05:30) |

## Current status

| Item | Status |
|---|---|
| Stage | Optional Draft PR |
| Workflow | **Blocked pending evidence publication and exact request confirmation** |
| Last agent | Draft PR workflow |
| Next agent | Human |
| Review outcome | **Ship** |
| PR status | No matching PR found for `sdlc-improvements` → `c3-shipping-sharing`; none created. |

## Verification and retries

- Evidence commit `d011d426bcf78bb5191be930736eb4c5e169d515` is published on
  `origin/sdlc-improvements`; exact-HEAD `mvn test` passed 35 tests (0 failures/errors/skips) and
  `npm.cmd run build` passed (hash `5a474ab90ca0218c`).
- Backend/frontend source did not change between application revision
  `052fc9d7295501f3f90958fca22784a1372eded0` and evidence commit `d011d42`.
- Repository owner confirms the complete required-check set for `c3-shipping-sharing` is exactly
  the two commands above; no additional required checks apply.
- Updated owner-confirmation evidence is being prepared for publication; tests must be rerun on
  the resulting final branch head before the final preview.
- Historical live integration passed on dirty HEAD `529855b3ae1100c1b1bacd68910ecb4dac946557`:
  multi-part reservation returned 201 and refreshed stock; insufficient-stock request returned
  409 and left stock unchanged. The report explicitly does not claim this live run on 77b4d03.
- Latest implementation review: **Ship**; E-1, E-2, INT-1, and ENV-1 are closed.
- Automated Debug → Developer → Tester retry cycles: **0 / 3**.

## Token usage

- Lifetime feature total: **Unknown** (`featureTotalTokens` is `null`); historical usage was not
  reliably collected.
- Historical unknown usage is a warning, not a workflow block. Tracking baseline: 2026-12-08
  15:49 (+05:30); tracked usage since baseline: **143,581 estimated tokens**.
- Feature budget: **280,000 estimated tokens**.
- The feature cap applies to usage tracked since the baseline; lifetime usage remains unknown.
  Record estimated input, output, and total for every future stage and retry.

## Blockers and dispositions

- **E-1 (closed):** Exact-HEAD backend tests and frontend build passed on `d011d42`.
- **E-2 (closed):** Branch is published and the worktree was clean during verification.
- **INT-1 (closed by human disposition):** Live UI/API behavior passed on `529855b`; no live rerun
  is claimed on `d011d42`.
- **ENV-1 (closed):** Owner confirms no required checks beyond Maven tests and npm build for target
  `c3-shipping-sharing`; both passed on `d011d42`.
- **PR confirmation (pending):** User must confirm the complete updated request after its final
  preview. No PR has been created.
- **Optional PR budget (approved once):** The user authorized one-time continuation after an input
  estimate above the 5,000-token limit; future limits remain unchanged.
- **INT-1 (historical):** Live UI-to-API success and rejection paths passed only at
  `529855b3ae1100c1b1bacd68910ecb4dac946557`; no live rerun is claimed on 77b4d03.
- **F-1 (resolved):** Operational metrics are deferred to a future enhancement and are not a
  Feature 2 ship gate.
- **Planning budget:** First invocation exceeded its input and total caps; the user-approved
  narrowed re-invocation completed within budget.
- **Developer budget:** Input exceeded the cap; the user authorized one-time continuation to
  Tester. Future Developer invocations retain the existing limits.
- **Tester budget:** Post-hoc input estimate is 20,000–25,000 tokens against a 10,000-token cap;
  the conservative 25,000 estimate is recorded. The user approved one-time continuation; future
  Tester limits remain unchanged.
- **Implementation-review budget:** Initial pre-review input estimate exceeded the cap; the
  user-approved narrowed review completed at 6,250 input / 7,500 total. Future limits remain
  unchanged.
- **Implementation-review attempt 4:** Estimated 18,000 input / 6,000 output / 24,000 total,
  exceeding stage limits; the user later authorized one-time continuation.
- **Implementation-review attempt 5:** Estimated 5,000 input / 800 output / 5,800 total, within
  limits. Future budgets remain unchanged.

## Next actions

1. Publish the updated owner-confirmation evidence and verify final source cleanliness.
2. Rerun checks on the final branch head and present the exact draft request.
3. Obtain confirmation and recheck duplicates immediately before creation.

## Sources

- [Workflow state](./workflow-state.json)
- [Token usage](./token-usage.json)
- [Token budget](./guardrails/token-budget.json)
- [Implementation review](./feature2/implementation-review.md)
- [C3 shipping readiness report](./feature2/c3-shipping-readiness-report.md)
- [Release policy](./guardrails/release-policy.json)
