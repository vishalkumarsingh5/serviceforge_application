# Token Spend Forecast — ServiceForge Target Engineering

**Date:** 2026-12-11  
**Budget model:** Per-wave estimates based on task complexity and agent routing.

---

## Assumptions

- **Automated tasks**: ~500 tokens per task (simple refactors, file moves, boilerplate generation)
- **Agent-assisted tasks**: ~2,000 tokens per task (business logic, concurrency, state management)
- **Review cycles**: ~1,500 tokens per design/implementation review
- **Test generation**: ~1,000 tokens per test suite
- **Re-work (retry)**: 30% buffer on agent-assisted tasks

---

## Per-Wave Forecast

| Wave | Automated Tasks | Agent Tasks | Reviews | Tests | Retries (30%) | **Total Tokens** |
|------|:-:|:-:|:-:|:-:|:-:|:-:|
| 1 — Foundation | 10 × 500 = 5,000 | 3 × 2,000 = 6,000 | 2 × 1,500 = 3,000 | 1 × 1,000 = 1,000 | 1,800 | **16,800** |
| 2 — Security | 9 × 500 = 4,500 | 5 × 2,000 = 10,000 | 2 × 1,500 = 3,000 | 2 × 1,000 = 2,000 | 3,000 | **22,500** |
| 3 — Features | 8 × 500 = 4,000 | 6 × 2,000 = 12,000 | 2 × 1,500 = 3,000 | 2 × 1,000 = 2,000 | 3,600 | **24,600** |
| 4 — State Mgmt | 4 × 500 = 2,000 | 6 × 2,000 = 12,000 | 2 × 1,500 = 3,000 | 2 × 1,000 = 2,000 | 3,600 | **22,600** |

---

## Total Forecast

| Category | Tokens |
|----------|-------:|
| Automated tasks | 15,500 |
| Agent-assisted tasks | 40,000 |
| Reviews (design + implementation per wave) | 12,000 |
| Test generation | 7,000 |
| Retry buffer (30%) | 12,000 |
| **Grand total** | **86,500** |

---

## Spend Cadence

```
Week 1–2 (Wave 1):  16,800 tokens  — cumulative:  16,800
Week 3–4 (Wave 2):  22,500 tokens  — cumulative:  39,300
Week 5–7 (Wave 3):  24,600 tokens  — cumulative:  63,900
Week 8–9 (Wave 4):  22,600 tokens  — cumulative:  86,500
```

---

## Cost Controls

1. **Per-feature cap:** 500 tokens per feature as defined in existing pipeline tracking schema.
2. **Retry limit:** Max 3 retry cycles per review type (per pipeline/guardrails/retry-policy.md).
3. **Early exit:** If a wave's actual spend exceeds 150% of forecast, pause and re-plan.
4. **Monitoring:** Track actual vs. forecast after each wave in target-engineering-state.json.
