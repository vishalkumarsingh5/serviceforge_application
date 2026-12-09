---
name: create-pr-skill
description: Use only when the user explicitly asks to create a draft pull request from changes that passed ServiceForge's implementation review.
---

# Create Draft Pull Request Skill

This is an optional, user-invoked shipping workflow. It is not an automatic SDLC stage. Create
draft pull requests only; never approve or merge a pull request.

Before evaluating creation readiness, read `pipeline/guardrails/release-policy.json` and enforce
its `pull_request_creation` requirements. If the file is missing, invalid, conflicts with this
skill, or any required condition is false or unverified, stop and report the blocker. Do not waive
policy conditions or proceed to PR creation until every condition and the explicit user
confirmation are satisfied.

## Preconditions

1. Read `pipeline/orchestration.md`, the applicable feature specification, Tester validation
   report, and implementation review.
2. Require the latest implementation review to recommend **Ship** and confirm its tested revision
   matches the current branch head. Missing, stale, partial, or **No-Ship** review evidence blocks
   creation. Do not override the approved review.
3. Inspect the repository remote, current source branch and commit, working-tree status, and
   available checks. Do not expose credentials embedded in remote URLs.
4. Require a clean working tree and confirm the source branch is available on the intended GitHub
   repository or fork. Do not imply uncommitted or unpushed changes will be included.
5. Search PRs in **all states** for an exact match on repository, qualified source branch, and
   target branch. This includes open, closed, and merged PRs. If a match exists, do not create
   another: report its URL and state, then stop for human direction. If PR history or duplicate
   status cannot be checked, stop and report the limitation.
6. Determine required CI checks from the target branch's GitHub branch-protection/ruleset policy.
   Do not assume every reported check is required, or that unreported checks passed. The GitHub
   MCP tools available in this environment do not expose branch-protection/ruleset settings. If
   the policy or required-check list cannot be read, ask the repository owner/admin to verify the
   authoritative policy and provide the required check names or confirm that none are required.
   Record that this was human-verified rather than tool-verified; do not proceed until resolved.
7. Evaluate the latest result for every required check:
   - Count only results attached to the exact current source-branch head commit.
   - **Passed:** continue only when all applicable required checks passed.
   - **Failed:** block creation until failures are fixed, affected tests rerun, and review evidence
     is current.
   - **Pending/in progress:** wait; do not create until all required checks complete.
   - **Missing/unavailable:** treat as unverified and block creation until a result is available
     or an owner/admin confirms from the authoritative branch policy that the check does not apply
     or is not required. Record that disposition; do not infer success from a skipped or absent
     run, or treat a discretionary waiver as a passing result.
   Report optional check failures or missing statuses, but they do not block unless policy marks
   them required.
8. Establish and verify repository owner/name, source branch (including fork owner if applicable),
   target branch, title, and description. Ask the user for any value that cannot be established;
   never guess a required field.
9. Prepare a concise title and description covering the change summary, scope, exact test status
   and tested revision, implementation-review outcome, relevant report references, and known
   limitations. Include blockers accurately; a Ship decision does not permit hiding known
   limitations. Exclude secrets.

## Preview and create

1. Present the complete request before creation:
   - Repository owner/name.
   - Source and target branches.
   - Draft status: `true`.
   - Title and full description.
   - Test status and tested revision.
   - Implementation review outcome and any disclosed limitations.
2. Require the user to explicitly confirm this exact draft PR request before creating it. Any
   change to repository, branches, title, or description requires a new confirmation.
3. Before sending the request to GitHub, inspect the exact title and description for credentials
   or other secret values. The repository secrets hook only scans recognized file-write and shell
   write calls; it does not scan GitHub MCP request payloads. Treat this as a manual safety check,
   do not send content that may contain a secret, and do not copy any detected value into the
   report. The hook's pattern-based checks are not a guarantee that content is secret-free.
4. If GitHub MCP provides a supported draft-creation operation, recheck for a matching PR in all
   states immediately before creation. If one now exists, stop and report it. Otherwise create
   using the confirmed repository, source/target branches, title, description, and `draft: true`.
5. If creation returns an error or times out, do not retry immediately. Search PRs in all states
   for the exact repository, qualified source branch, and target branch:
   - If a matching PR exists, report its URL and state and do not create another.
   - If no match exists and the create operation definitively failed, report the failure and wait
     for human direction before another attempt.
   - If the result is ambiguous or PR history cannot be checked, stop; report creation as
     unconfirmed and require human verification before retrying.
   A pre-create check cannot make the check-and-create sequence atomic; this recovery step handles
   a concurrent request or an uncertain create result without blindly duplicating it.
6. If GitHub MCP cannot create PRs, do not attempt a shell command, direct API call, or another
   unapproved route. In the current environment, no supported GitHub MCP draft-creation operation
   is available. Return the complete confirmed request in a copy-ready format for the user to
   create manually in GitHub, and state clearly that no PR was created. This manual handoff is the
   fallback; do not imply creation or verification.
7. After successful MCP creation, report the PR URL and verify it is open and marked draft. If
   verification is unavailable, state that creation could not be independently confirmed.

This skill never approves, merges, or changes the review outcome. Do not create a PR from a
**No-Ship** or unreviewed change, even if a draft could technically be opened.
