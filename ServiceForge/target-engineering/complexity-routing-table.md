# Complexity Routing Table — ServiceForge

**Date:** 2026-12-11  
**Purpose:** Score every module for migration complexity and assign a routing strategy.

---

## Scoring Criteria

| Factor | Weight | 1 (Low) | 2 (Medium) | 3 (High) |
|--------|--------|---------|------------|----------|
| Business-rule density | 30% | 0–2 rules | 3–5 rules | 6+ rules |
| Concurrency concern | 25% | No shared state | Shared state, low contention | Synchronized / TOCTOU |
| External coupling | 20% | No external deps | Config-driven deps | Hard-coded external calls |
| Test coverage risk | 15% | Full test coverage | Partial coverage | No tests |
| Data migration | 10% | No schema change | Additive fields | Breaking schema change |

---

## Module Scores

| Module | Bus. Rules | Concurrency | Ext. Coupling | Test Risk | Data Mig. | **Total** | **Route** |
|--------|:-:|:-:|:-:|:-:|:-:|:-:|---|
| **scheduling (F-001)** | 2 (BR-001–003) | 1 (no sync) | 1 (none) | 1 (covered) | 1 (add fields) | **1.3** | Automated — straightforward refactor |
| **inventory (F-002)** | 3 (BR-004–018) | 3 (synchronized commit, TOCTOU) | 1 (none) | 1 (covered) | 2 (add status field) | **2.3** | Agent-assisted — concurrency logic requires careful migration |
| **data (MockDataStore)** | 3 (BR-016–018 embedded) | 3 (all synchronized) | 1 (none) | 1 (covered) | 2 (new interface shape) | **2.3** | Agent-assisted — repository extraction from monolithic class |
| **identity (NEW)** | 1 (new rules) | 1 (stateless JWT) | 1 (none for v1) | 3 (no existing tests) | 2 (new User table) | **1.6** | Automated — greenfield with known patterns |
| **common (exception handler)** | 1 | 1 | 1 | 2 (partial) | 1 | **1.1** | Automated — simple refactor |
| **frontend/scheduling** | 1 | 1 | 1 | 3 (no frontend tests) | 1 | **1.4** | Automated — component restructure |
| **frontend/inventory** | 1 | 1 | 1 | 3 (no frontend tests) | 1 | **1.4** | Automated — component restructure |
| **frontend/auth (NEW)** | 1 | 1 | 1 | 3 (no existing tests) | 1 | **1.4** | Automated — greenfield |
| **frontend/state (NgRx)** | 1 | 1 | 1 | 3 (no existing tests) | 1 | **1.4** | Agent-assisted — NgRx integration complexity |

---

## Routing Summary

| Route | Count | Modules |
|-------|-------|---------|
| **Automated** (score < 1.5) | 5 | scheduling, common, frontend/scheduling, frontend/inventory, frontend/auth |
| **Agent-assisted** (score 1.5–2.5) | 4 | inventory, data, identity, frontend/state |
| **Human-required** (score > 2.5) | 0 | — |

---

## Key Observations

1. **Highest-risk modules** are `inventory` and `data` due to concurrency logic (synchronized
   blocks, TOCTOU protection). The repository extraction must preserve the exact semantics of
   `commitReservation()`.

2. **Greenfield modules** (identity, frontend/auth) have low inherent complexity but score
   higher on test risk because there are no existing tests to validate against.

3. **No modules exceed 2.5** — the system is well-structured for modernization. No module
   requires mandatory human implementation.
