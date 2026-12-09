# SDLC Workflow Dashboard

| Dashboard field | Value |
|---|---|
| Feature | Feature 2 — Stock and Parts Reservation |
| Snapshot | 2026-12-09 |
| Workflow state last verified | 2026-12-09 15:52 (+05:30) |

## Current status

| Item | Status |
|---|---|
| Stage | Optional Draft PR |
| Workflow | **Blocked** |
| Last agent | Draft PR workflow |
| Next agent | Human |
| Review outcome | **Ship** |
| PR status | No matching PR found for `sdlc-improvements` → `c3-shipping-sharing`; none created. |

## Verification and retries

- Current branch HEAD `052fc9d7295501f3f90958fca22784a1372eded0` is published on
  `origin/sdlc-improvements`; local and remote refs match and the worktree is clean.
- On that exact HEAD, `mvn test` passed 35 tests (0 failures/errors/skips) and
  `npm.cmd run build` passed (hash `5a474ab90ca0218c`). No backend/frontend source changed since
  the previously tested commit `77b4d03c54a058d6e51be77dbee97268b925bb1c`.
- Current implementation review and validation evidence record **Ship** and the resolution of
  E-1, E-2, INT-1, and ENV-1.
- Historical live integration passed on dirty HEAD `529855b3ae1100c1b1bacd68910ecb4dac946557`:
  multi-part reservation returned 201 and refreshed stock; insufficient-stock request returned
  409 and left stock unchanged. The report explicitly does not claim this live run on 77b4d03.
- Latest implementation review: **Ship**; finding dispositions are recorded in the implementation
  review and validation report.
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

- **E-1 (closed):** Backend tests and frontend build passed on current HEAD
  `052fc9d7295501f3f90958fca22784a1372eded0`.
- **E-2 (closed):** Current source branch is published and the worktree is clean.
- **INT-1 (closed by human disposition):** Live UI/API 201 success and 409 rejection/no-mutation
  evidence is recorded at `529855b3ae1100c1b1bacd68910ecb4dac946557`; no live browser rerun is
  claimed on `052fc9d`.
- **ENV-1 (closed by owner confirmation):** Required check dispositions and approval were
  confirmed by the user; both checks passed on current HEAD.
- **Optional PR check policy (blocked):** GitHub MCP cannot read target branch protection/rulesets.
  Human confirmation of the complete required-check set for `c3-shipping-sharing` is still needed
  before draft creation.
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

1. **Human:** confirm the authoritative required-check set for target branch `c3-shipping-sharing`.
2. Prepare the exact draft request, manually scan title/body for secrets, obtain explicit
   confirmation, and recheck for duplicates immediately before creation.

## Sources

- [Workflow state](./workflow-state.json)
- [Token usage](./token-usage.json)
- [Token budget](./guardrails/token-budget.json)
- [Implementation review](./feature2/implementation-review.md)
- [C3 shipping readiness report](./feature2/c3-shipping-readiness-report.md)
- [Release policy](./guardrails/release-policy.json)
