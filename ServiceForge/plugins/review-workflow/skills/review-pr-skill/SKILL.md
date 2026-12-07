---
name: review-pr-skill
description: Use when asked to review a GitHub pull request. Defines PR inspection and evidence-based reporting.
---

# Review Pull Request Skill

Use this workflow for a user-requested pull request review. The Review Agent owns the review
judgment; this skill provides the repeatable PR-specific inspection and reporting process.

## Gather review context

1. Establish the repository and pull request number or URL. Ask the user if either is ambiguous.
2. Read PR metadata: title, description, head and base branches/revisions, changed-file list, and
   available CI/check status. Record unavailable information as missing; do not infer it.
3. Retrieve and inspect the complete PR diff. If the diff or required files cannot be accessed,
   state the limitation and do not imply that inaccessible changes were reviewed.
4. Read enough surrounding code and relevant tests to understand each changed path. For feature
   work, also read the approved specification, design decisions, validation report, and applicable
   project instructions.
5. Confirm test and review evidence applies to the PR head revision. Treat stale, missing, or
   partial evidence as a limitation, not a pass.

## Evaluate the changes

- Check the diff against the stated PR purpose, approved requirements, project conventions, and
  relevant business rules.
- Prioritize demonstrable correctness defects, data consistency, failure behavior, regressions,
  and missing or misleading test evidence.
- Report actionable findings only. For each, include severity, changed file and line when
  available, triggering scenario, impact, and concise correction direction.
- Separate blocking findings from non-blocking recommendations. Do not invent issues to fill a
  report or treat out-of-scope work as a defect unless it creates a real dependency or risk.
- If the PR is also the feature's implementation-review gate, apply
  `../../instructions/review-checklist.instructions.md` and state **Ready to ship** or **Not ready
  to ship**. Otherwise, make a PR review recommendation (**Approve**, **Request changes**, or
  **Comment**) supported by findings and evidence.

## Report and permissions

Return a concise review containing:

- PR identity and head revision reviewed.
- Review scope and evidence inspected, including test/check status.
- Blocking findings or an explicit statement that none were found.
- Non-blocking recommendations and evidence limitations.
- The appropriate review recommendation.

Do not modify the PR, post a review, create comments, push commits, or change files unless the user
explicitly asks. A recommendation in the report is not a review submitted to GitHub.
