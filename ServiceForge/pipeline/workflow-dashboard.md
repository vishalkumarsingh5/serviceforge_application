# SDLC Workflow Dashboard

| Dashboard field | Value |
|---|---|
| Feature | Feature 2 — Stock and Parts Reservation |
| Snapshot | 2026-12-09 |
| Workflow state last verified | 2026-12-09 12:56 (+05:30) |

## Current status

| Item | Status |
|---|---|
| Stage | Implementation Review |
| Workflow | **Blocked** |
| Last agent | Review Agent |
| Next agent | Human |
| Review outcome | **No-Ship** |
| PR status | No published `sdlc-improvements` branch/upstream; PR search across states returned zero. |

## Verification and retries

- Selected release commit `77b4d03c54a058d6e51be77dbee97268b925bb1c`: `mvn test` passed 35 tests
  with 0 failures/errors/skips, and `npm.cmd run build` passed. The current local HEAD is
  documentation-only descendant `d1fb4a714e2ee57be5de4e6f872356d27799a5ef`.
- Worktree currently has 12 untracked entries, reported as intentional SDLC assets; it is not clean.
- Historical live integration passed on dirty HEAD `529855b3ae1100c1b1bacd68910ecb4dac946557`:
  multi-part reservation returned 201 and refreshed stock; insufficient-stock request returned
  409 and left stock unchanged. The report explicitly does not claim this live run on 77b4d03.
- The latest implementation review completed within budget on a narrowed evidence set; decision:
  **No-Ship**.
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

- **E-1 (closed):** Exact-HEAD backend tests and frontend build passed on
  `77b4d03c54a058d6e51be77dbee97268b925bb1c`. The old-SHA live run does not reopen this exact
  revision gate.
- **E-2 (open):** Selected release source is not published; local branch has no upstream, and 12
  untracked entries mean the worktree is not clean.
- **ENV-1 (open):** User reports owner approval and review of release checks, but the authoritative
  required-check policy and explicit pass statuses on the exact published source are not recorded.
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

1. **Human:** publish selected release source and establish a clean release worktree without
   discarding intentional assets.
2. Record authoritative required-check policy, passing statuses on exact published source/PR head,
   and required human approvals.
3. **Review Agent:** reconsider Ship/No-Ship after E-2 and ENV-1 are resolved.
4. Revisit PR preparation only after a current **Ship** review and all release-policy gates
   pass. PR creation and shipping are not automatic.

## Sources

- [Workflow state](./workflow-state.json)
- [Token usage](./token-usage.json)
- [Token budget](./guardrails/token-budget.json)
- [Implementation review](./feature2/implementation-review.md)
- [C3 shipping readiness report](./feature2/c3-shipping-readiness-report.md)
- [Release policy](./guardrails/release-policy.json)
