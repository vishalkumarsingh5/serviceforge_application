---
name: create-pr-skill
description: Use only when explicitly asked to prepare and create a draft pull request after a Ship review.
---

# Create Draft Pull Request Skill

This is an optional, user-invoked shipping workflow. Create draft pull requests only; never approve
or merge a pull request.

Before assessing readiness, read the plugin's `guardrails/release-policy.json` (relative to the
plugin root) and enforce every `pull_request_creation` gate. The bundled policy is required. When
running inside the source repository, require `pipeline/guardrails/release-policy.json` to exist,
be valid, and match the bundled policy. In a standalone plugin installation, the bundled policy
is authoritative. Stop if the applicable policy is missing or invalid, the repository and
bundled policies differ, or any required condition is false or unverified. Do not waive the gates.
Re-read and recheck the policy immediately before any creation attempt. The `shipping` section
does not authorize merge or release; this skill never performs either action.

## Preconditions

1. Read the applicable feature specification, Tester validation report, and implementation review.
2. Require the latest implementation review to recommend **Ship** and confirm its tested revision
   matches the current branch head. Missing, stale, partial, or **No-Ship** evidence blocks
   creation. Do not override the approved review.
3. Inspect the repository remote, current source branch and commit, working-tree status, and
   available checks. Do not expose credentials embedded in remote URLs.
4. Require a clean working tree and confirm the source branch is available on the intended
   repository or fork. Do not imply uncommitted or unpushed changes will be included.
5. Search PRs in **all states** for an exact match on repository, qualified source branch, and
   target branch. If a match exists, report its URL and state, then stop for human direction. If
   PR history or duplicate status cannot be checked, stop and report the limitation.
6. Determine required checks from the target branch's authoritative protection/ruleset policy.
   Do not assume every reported check is required or that unreported checks passed. If the policy
   cannot be read, ask a repository owner/admin to confirm the required checks or confirm none are
   required. Record human verification as such; do not proceed until resolved.
7. Evaluate every required check on the exact current source head:
   - **Passed:** continue only when all required checks passed.
   - **Failed:** block until fixed, relevant tests rerun, and review evidence is current.
   - **Pending:** wait for completion.
   - **Missing/unavailable:** treat as unverified and block until a result is available or an
     owner/admin confirms from the authoritative policy that it does not apply or is not required.
     Record the disposition; do not infer success from a skipped or absent run.
   Report optional check failures or missing statuses; they block only if policy marks them
   required.
8. Establish repository owner/name, source branch (including fork owner if applicable), target
   branch, title, and description. Ask for any value that cannot be established; never guess.
9. Prepare a concise title and description covering change summary, scope, exact test status and
   tested revision, review outcome, relevant report references, and known limitations. Include
   blockers accurately and exclude secrets.

## Preview and create

1. Present the complete request: repository, source/target branches, `draft: true`, title, full
   description, test status and revision, review outcome, and disclosed limitations.
2. Require explicit user confirmation of this exact request. Any change to repository, branches,
   title, or description requires new confirmation.
3. Before sending the request, inspect the title and description for credentials or other secret
   values. The package hook scans recognized file and shell writes only; it does not scan GitHub
   MCP request payloads. Treat this as a manual check and do not send content that may contain a
   secret.
4. If the host provides a supported draft-creation operation, recheck for a matching PR in all
   states immediately before creation. If one exists, stop; otherwise create with the confirmed
   values and `draft: true`.
5. If creation errors or times out, do not retry immediately. Search for a matching PR:
   - If found, report its URL and state and do not create another.
   - If no match exists and failure is definite, report it and wait for human direction before
     another attempt.
   - If the result is ambiguous or PR history cannot be checked, report creation as unconfirmed
     and require human verification before retrying.
   The check-and-create sequence is not atomic; this recovery step avoids blind duplicate attempts.
6. If the host has no supported creation operation, do not use shell, direct API, or another
   unapproved route. Return a copy-ready handoff only if every `pull_request_creation` policy gate
   has passed; otherwise report the blocker without preparing a creation handoff. State clearly
   that no PR was created.
7. After successful creation, report the PR URL and verify it is open and marked draft. If
   verification is unavailable, state that creation could not be independently confirmed.

Never create a PR from a **No-Ship** or unreviewed change. This skill never changes the review
outcome, approves, or merges.
