# Risk Register — ServiceForge Target Engineering

**Date:** 2026-12-11

---

| ID | Risk | Likelihood | Impact | Severity | Mitigation | Owner | Wave |
|----|------|:----------:|:------:|:--------:|------------|-------|:----:|
| R-001 | Repository extraction breaks TOCTOU protection in commitReservation() | Medium | High | **Critical** | Extract synchronized logic as-is into ReservationRepository.commitReservation(); preserve method signature; run concurrency test suite (AC-002-18, concurrent test) after refactor | Developer Agent | 1 |
| R-002 | Package restructure breaks import paths across 20+ files | High | Low | **Medium** | Use IDE refactoring tools (not manual edits); run full test suite after each module move; commit per module | Developer Agent | 1 |
| R-003 | JWT implementation introduces auth bypass vulnerability | Low | High | **Medium** | Follow OWASP JWT best practices; test expired/malformed/missing tokens; security review before merge | Security Reviewer | 2 |
| R-004 | MockDataStore interface extraction changes thread-safety semantics | Medium | High | **Critical** | Interface methods have same synchronized guarantees; JPA profile uses @Transactional; existing concurrency tests run on both profiles | Developer Agent | 1 |
| R-005 | Job status transition logic conflicts with existing reservation business rules | Medium | Medium | **Medium** | Define explicit state machine (ADR-TE-006); cancellation-with-reservation uses saga pattern (cancel reservation first, then cancel job) | Developer Agent | 3 |
| R-006 | NgRx adoption increases frontend complexity for training users | High | Low | **Low** | Provide clear NgRx tutorial in README; keep service layer unchanged so non-NgRx path is documented | Developer Agent | 4 |
| R-007 | 301 redirects for legacy paths confuse existing integrations | Low | Low | **Low** | Document migration in CHANGE-LOG; redirects active for one release cycle only | Developer Agent | 1 |
| R-008 | Idempotency-Key required=true breaks existing clients that omit header | Medium | Medium | **Medium** | Service layer already rejects missing key (returns 400); controller annotation change is cosmetic alignment; existing frontend already sends the header | Developer Agent | 2 |
| R-009 | Stock restoration on reservation cancellation allows double-restore | Medium | High | **Critical** | PartReservation.status field prevents re-cancellation; cancelReservation() checks status == COMMITTED; test with idempotent cancel calls | Developer Agent | 3 |
| R-010 | Test coverage gap for new frontend modules (auth, state) | High | Medium | **Medium** | Add Jasmine/Karma tests for all new components and services; enforce 80% coverage threshold in CI | Tester Agent | 2–4 |

---

## Risk Summary

| Severity | Count |
|----------|:-----:|
| Critical | 3 |
| Medium | 5 |
| Low | 2 |
| **Total** | **10** |

**Top 3 risks to watch:**
1. **R-001 / R-004** — Repository extraction must not break thread-safety or TOCTOU protection.
2. **R-009** — Reservation cancellation must be idempotent and state-guarded.
3. **R-003** — JWT implementation requires security review.
