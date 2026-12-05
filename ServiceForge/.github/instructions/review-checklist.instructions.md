---
applyTo: "**/.github/agents/review-agent.md"
---

# Implementation Review Checklist

Use this checklist for the Review Agent's post-test code review and ship/no-ship decision. Review
the current implementation against its approved feature specification; do not broaden scope or
repeat the Tester step.

## Required evidence

Review the feature specification and Definition of Done, relevant approved ADR/design decisions,
the implementation under review, and the Tester validation report. Confirm the report applies to
the revision being reviewed. Missing, stale, or ambiguous evidence is not a pass.

For each applicable item below, record **Pass**, **Blocked**, or **Not applicable**, with concise
evidence. Explain every Blocked or Not applicable result.

## Checklist

- [ ] **Requirements:** Acceptance criteria and Definition-of-Done items are implemented as written.
  Nothing is silently omitted, changed, or added.
- [ ] **Test evidence:** The validation report maps testable requirements to assertions, records
  actual commands and results, and identifies failures, gaps, skips, and unsupported cases. No
  requirement is considered covered by implication.
- [ ] **Correctness and business rules:** Relevant normal, boundary, and failure cases preserve
  approved business rules and leave data/state consistent when an operation fails.
- [ ] **Integration and error handling:** Affected API, service, and UI boundaries use the
  repository's established contracts, validation, and error behavior. Errors are explicit rather
  than hidden by silent fallbacks.
- [ ] **Architecture and compatibility:** The implementation follows existing project conventions
  and decisions, preserves directly affected behavior, and introduces no unapproved database,
  external service, or infrastructure.
- [ ] **Regression and maintainability:** Changes are focused and understandable, and there are no
  evident regressions, unrelated edits, or known material risks left unresolved.
- [ ] **Documentation:** Directly affected documentation and decision records are accurate; known
  limitations relevant to shipping are disclosed.

## Decision

Choose **Ready to ship** only when every applicable item passes, no material blocker remains, and
the Tester evidence supports the approved Definition of Done.

Choose **Not ready to ship** if a requirement is unmet or unverified, required evidence is missing
or stale, relevant tests fail, or a material correctness, compatibility, or architecture risk
remains. Do not waive a blocker based on an assumption. State the evidence or correction needed.

Report blocking findings separately from non-blocking recommendations. For each blocker, cite the
affected requirement or checklist item, describe the evidence, and identify the next action. Do
not modify application code, tests, requirements, or approved decisions during review. After a
correction, the Tester must rerun affected verification before the ship decision is reconsidered.
