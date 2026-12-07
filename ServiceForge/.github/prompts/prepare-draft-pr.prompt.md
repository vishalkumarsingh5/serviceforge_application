---
mode: agent
description: "Prepare all required details for a draft pull request; do not open it"
---

Run only when the user explicitly invokes this prompt (for example, `/prepare-draft-pr`). Read the
feature's specification, Tester validation report, and implementation review. Inspect the current
repository remote and source branch, and verify that test/review evidence applies to the current
revision. Do not expose credentials embedded in remote URLs.

Prepare a draft PR request with every field below:

- **Repository:** owner/name.
- **Source branch:** branch containing the changes; include the owner prefix if it is from a fork.
- **Target branch:** confirmed base branch.
- **Draft:** `true`.
- **Title:** concise and feature-specific.
- **Description:** summary and scope, implementation notes, test commands/results, review outcome,
  and known limitations.
- **Test status:** exact recorded results and the tested revision, or **Missing/Unverified**.
- **Review outcome:** the implementation review's **Ship** or **No-Ship** recommendation, or
  **Missing**.
- **Blockers:** outstanding review findings and missing verification, or **None**.

Do not guess required values. If repository, source branch, target branch, title, or description
cannot be established, ask the user for the missing information and mark the request incomplete
until confirmed. Clearly report missing test/review evidence and blockers; a No-Ship outcome may
be included for a draft, but must never be presented as merge-ready.

Return the prepared request for the user to review. Do not create or edit repository files, commit,
push, or open a pull request.
