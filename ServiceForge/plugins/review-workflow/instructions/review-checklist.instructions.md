---
applyTo: "**/agents/review-agent.md"
---

# Implementation Review Checklist

Use this checklist for post-test code review and the ship/no-ship decision. Review the current
implementation against its approved feature specification; do not broaden scope or repeat the
Tester step.

## Required evidence

Review the feature specification and Definition of Done, relevant approved design decisions, the
implementation under review, and the Tester validation report. Confirm the report applies to the
revision being reviewed. Missing, stale, or ambiguous evidence is not a pass.

For each applicable item, record **Pass**, **Blocked**, or **Not applicable**, with concise
evidence. Explain every Blocked or Not applicable result.

## Checklist

- **Requirements:** Acceptance criteria and Definition-of-Done items are implemented as written.
  Nothing is silently omitted, changed, or added.
- **Test evidence:** The validation report maps testable requirements to assertions, records
  commands and results, and identifies failures, gaps, skips, and unsupported cases.
- **Correctness and business rules:** Normal, boundary, and failure cases preserve approved rules
  and leave data/state consistent when an operation fails.
- **Integration and error handling:** Affected boundaries use established contracts, validation,
  and error behavior. Errors are explicit rather than hidden by silent fallbacks.
- **Architecture and compatibility:** The implementation follows project conventions and
  decisions, preserves affected behavior, and introduces no unapproved infrastructure.
- **Regression and maintainability:** Changes are focused and understandable, with no evident
  regressions or unresolved material risks.
- **Documentation:** Directly affected documentation and decision records are accurate; relevant
  shipping limitations are disclosed.

## Decision

Choose **Ready to ship** only when every applicable item passes, no material blocker remains, and
Tester evidence supports the approved Definition of Done.

Choose **Not ready to ship** if a requirement is unmet or unverified, required evidence is missing
or stale, relevant tests fail, or a material correctness, compatibility, or architecture risk
remains. State the evidence or correction needed. Separate blockers from non-blocking
recommendations and cite the affected requirement or checklist item. Do not modify application
code, tests, requirements, or approved decisions during review.
