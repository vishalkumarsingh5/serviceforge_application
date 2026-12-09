# SDLC Workflow Dashboard

| Dashboard field | Value |
|---|---|
| Feature | Feature 2 — Stock and Parts Reservation |
| Snapshot | 2026-12-09 |
| Workflow state last verified | 2026-12-09 11:04 (+05:30) |

## Current status

| Item | Status |
|---|---|
| Stage | Implementation Review |
| Workflow | **Blocked** |
| Last agent | Review Agent |
| Next agent | Human |
| Review outcome | **No-Ship** |
| PR status | User reported a PR was created manually; number/status not verified here. |

## Verification and retries

- Latest incremental result: `mvn test` passed (35 tests, 0 failures/errors/skips) on the dirty
  working tree at HEAD `529855b3ae1100c1b1bacd68910ecb4dac946557`; it does not certify a clean
  committed revision. Earlier 31-test and Angular build results are historical.
- Live integration passed on the same current dirty working tree: multi-part reservation returned
  201 and refreshed stock; insufficient-stock request returned 409 and left stock unchanged.
- The final implementation review completed within budget on a narrowed evidence set; decision:
  **No-Ship**.
- Automated Debug → Developer → Tester retry cycles: **0 / 3**.

## Token usage

- Lifetime feature total: **Unknown** (`featureTotalTokens` is `null`); historical usage was not
  reliably collected.
- Historical unknown usage is a warning, not a workflow block. Tracking baseline: 2026-12-08
  15:49 (+05:30); tracked usage since baseline: **113,781 estimated tokens**.
- Feature budget: **280,000 estimated tokens**.
- The feature cap applies to usage tracked since the baseline; lifetime usage remains unknown.
  Record estimated input, output, and total for every future stage and retry.

## Blockers and dispositions

- **F-1 (resolved):** Operational metrics are deferred to a future enhancement and are not a
  Feature 2 ship gate. Oversell and failure atomicity remain behavioral requirements.
- **E-1:** The report identifies the tested dirty working tree and HEAD, but no exact clean
  source revision is verified for shipping.
- **E-2:** The worktree remains dirty; preserve changes and identify the exact revision/change set
  before release verification.
- **H-1 (resolved):** The browser review records Angular client scenarios with controlled fixtures.
- **INT-1 (resolved):** Live UI-to-API success and rejection paths verified; API responses and
  stock state are recorded in the validation report.
- **ENV-1:** The observed GitHub MCP environment lacks PR creation and branch-protection/ruleset
  reads; owner/admin verification of required checks, source publication, duplicate PR status, and
  approvals is required.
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

## Next actions

1. **Human:** identify the exact release source and arrange its verification in a clean, published
   worktree without discarding unrelated changes; obtain owner/admin release-policy confirmation.
2. **Tester Agent:** rerun required tests on that exact source.
3. **Review Agent:** reconsider Ship/No-Ship after new evidence.
4. Revisit PR preparation only after a current **Ship** review and all release-policy gates
   pass. PR creation and shipping are not automatic.

## Sources

- [Workflow state](./workflow-state.json)
- [Token usage](./token-usage.json)
- [Token budget](./guardrails/token-budget.json)
- [Implementation review](./feature2/implementation-review.md)
- [C3 shipping readiness report](./feature2/c3-shipping-readiness-report.md)
- [Release policy](./guardrails/release-policy.json)
