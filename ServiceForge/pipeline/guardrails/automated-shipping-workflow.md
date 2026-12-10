# Automated Shipping Workflow

## Overview

When the Review Agent's implementation review returns **Ship**, the workflow automatically:
1. Commits all approved changes
2. Pushes the branch to the remote
3. Creates a draft pull request
4. Reviews the created pull request and posts findings

This automation is **enforced**, not optional. The Review Agent must execute these steps when the
review outcome is Ship. The workflow **never** creates a PR when the outcome is No-Ship, and
**never** merges automatically.

## Preconditions for Automation

Before triggering automation, the Review Agent must verify:

1. **Review outcome is Ship** — Implementation review checklist passed with no blocking findings
2. **Pipeline tracking exists** — Feature has a pipeline JSON file (e.g., `feature2-pipeline.json`)
3. **Working tree is ready** — All approved changes are staged or can be staged
4. **Branch exists locally** — Current branch is valid and has commits
5. **Remote is configured** — Git remote exists and is accessible

If any precondition fails, the Review Agent must:
- Set implementation_review stage `status` to `blocked`
- Add a blocking finding with the specific failure
- Set `next_action` to describe what must be fixed
- Do NOT proceed with automation

## Automated Workflow Steps

### Step 1: Commit Approved Changes

**Enforcement:** The Review Agent must commit changes immediately after Ship decision.

**Process:**
1. Check pipeline tracking field `release.commit_sha`:
   - If present and matches current HEAD: skip commit (already committed)
   - If present but doesn't match HEAD: error (unexpected state, escalate to human)
   - If null/missing: proceed with commit

2. Stage all approved changes:
   ```bash
   git add -A
   ```

3. Create commit with standardized message:
   ```
   feat: [Feature N] <Feature Name>
   
   Implements <brief description from spec>
   
   Specification: pipeline/features/feature-N-<slug>.md
   Implementation Review: pipeline/featureN/implementation-review.md
   Validation Report: pipeline/featureN/validation-report.md
   
   Review Outcome: Ship
   Tested Revision: <commit-sha-from-validation>
   
   Co-authored-by: Review Agent <review-agent@serviceforge.local>
   ```

4. Record commit SHA in pipeline tracking:
   ```json
   {
     "release": {
       "commit_sha": "<new-commit-sha>",
       "commit_created_at": "ISO 8601 timestamp",
       "commit_message": "First line of commit message"
     }
   }
   ```

5. Update pipeline file and commit it:
   ```bash
   git add pipeline/featureN-pipeline.json
   git commit --amend --no-edit
   ```

**Error handling:**
- If commit fails: set status to `blocked`, add finding `COMMIT-FAILED`, stop automation
- If pipeline update fails: set status to `blocked`, add finding `TRACKING-UPDATE-FAILED`, stop

### Step 2: Push Branch to Remote

**Enforcement:** The Review Agent must push immediately after successful commit.

**Process:**
1. Check pipeline tracking field `release.push_status`:
   - If `"success"` and `push_commit_sha` matches current HEAD: skip push (already pushed)
   - If `"success"` but SHA doesn't match: proceed with push (new commit)
   - If `"failed"` or null: proceed with push

2. Get current branch name:
   ```bash
   git rev-parse --abbrev-ref HEAD
   ```

3. Push to remote (force-with-lease for safety):
   ```bash
   git push origin <branch-name> --force-with-lease
   ```

4. Record push status in pipeline tracking:
   ```json
   {
     "release": {
       "push_status": "success",
       "push_commit_sha": "<commit-sha>",
       "push_branch": "<branch-name>",
       "push_remote": "origin",
       "pushed_at": "ISO 8601 timestamp"
     }
   }
   ```

5. Update and push pipeline file:
   ```bash
   git add pipeline/featureN-pipeline.json
   git commit -m "chore: update pipeline tracking with push status"
   git push origin <branch-name>
   ```

**Error handling:**
- If push fails (network, auth, conflict): set `push_status` to `"failed"`, add finding
  `PUSH-FAILED`, stop automation
- If remote doesn't exist: set status to `blocked`, add finding `REMOTE-NOT-CONFIGURED`, stop
- If branch protection prevents push: set status to `blocked`, add finding
  `BRANCH-PROTECTED`, stop

### Step 3: Create Draft Pull Request

**Enforcement:** The Review Agent must create a draft PR immediately after successful push.

**Process:**
1. Check pipeline tracking field `release.pr_number`:
   - If present and > 0: skip PR creation (already exists)
   - If null/0: proceed with PR creation

2. Search for existing PRs (all states) matching:
   - Repository: current repository
   - Source branch: current branch (including fork if applicable)
   - Target branch: `main` (or configured default branch)

3. If matching PR exists:
   - Record PR number and URL in pipeline tracking
   - Set `pr_status` to `"exists"` (not `"created"`)
   - Skip creation, continue to verification

4. If no matching PR exists, create draft PR:
   - **Title:** `[Feature N] <Feature Name>`
   - **Description:**
     ```markdown
     ## Feature Summary
     <Brief description from specification>
     
     ## Specification
     - Feature Spec: `pipeline/features/feature-N-<slug>.md`
     - Architecture Decisions: `pipeline/decisions/feature-N-decisions.md`
     
     ## Testing
     - Validation Report: `pipeline/featureN/validation-report.md`
     - Tested Revision: <commit-sha>
     - Test Results: <summary from validation report>
     
     ## Review
     - Implementation Review: `pipeline/featureN/implementation-review.md`
     - Review Outcome: **Ship**
     - Reviewed Revision: <commit-sha>
     
     ## Workflow Tracking
     - Pipeline: `pipeline/featureN-pipeline.json`
     - Retry Counts: Design=X, Debug=Y, Review=Z
     
     ---
     
     **Status:** Draft (ready for human review)
     **Merge:** Do not merge until human approval
     ```
   - **Draft:** `true`
   - **Base:** `main` (or configured default branch)
   - **Head:** current branch

5. Record PR details in pipeline tracking:
   ```json
   {
     "release": {
       "pr_number": 123,
       "pr_url": "https://github.com/owner/repo/pull/123",
       "pr_status": "created",
       "pr_state": "draft",
       "pr_created_at": "ISO 8601 timestamp",
       "pr_base_branch": "main",
       "pr_head_branch": "<branch-name>"
     }
   }
   ```

6. Update and push pipeline file:
   ```bash
   git add pipeline/featureN-pipeline.json
   git commit -m "chore: update pipeline tracking with PR details"
   git push origin <branch-name>
   ```

**Error handling:**
- If PR creation fails: set `pr_status` to `"failed"`, add finding `PR-CREATION-FAILED`, stop
- If duplicate PR detected after creation: record existing PR, set `pr_status` to `"duplicate"`,
  do not create another
- If GitHub API unavailable: set status to `blocked`, add finding `GITHUB-API-UNAVAILABLE`, stop

### Step 4: Review the Created Pull Request

**Enforcement:** The Review Agent must review the created PR to provide feedback before human merge.

**Process:**
1. Load `.github/skills/review-pr-skill/SKILL.md` for PR review guidance

2. Fetch PR details using PR number from pipeline tracking:
   - Use GitHub API tool to get PR metadata, diff, commit history, CI status
   - PR number is in `release.pr_number`
   - PR URL is in `release.pr_url`

3. Inspect the pull request:
   - **Diff review:** Verify changes match approved specification scope
   - **Commit history:** Check commit message follows standards (from Step 1 template)
   - **Files included:** Confirm all required files are present (implementation, tests, docs)
   - **CI status:** Check that CI/CD checks are passing or in progress
   - **PR description:** Validate description completeness (feature summary, spec refs, testing, review)

4. Generate review findings with one of three recommendations:
   - **Approve** — PR is ready for human merge approval (all checks pass, no issues found)
   - **Request changes** — Blocking issues found that must be fixed before merge
   - **Comment** — Non-blocking suggestions or observations

5. Post review findings as GitHub PR comment:
   - Use appropriate GitHub API tool (e.g., `add_issue_comment` or `pull_request_review_write`)
   - Include review recommendation, specific findings, and evidence
   - Format as structured markdown for readability

6. Record PR review status in pipeline tracking:
   ```json
   {
     "release": {
       "pr_review_status": "approve|request_changes|comment",
       "pr_review_posted_at": "ISO 8601 timestamp"
     }
   }
   ```

**Important notes:**
- This review is **informational** and does not block the workflow
- The PR remains in **draft state** awaiting human approval regardless of review outcome
- Do NOT merge the PR — human approval is always required
- If PR review fails to post, log warning but continue (non-blocking)

**Error handling:**
- If PR fetch fails: log warning, skip review, continue to Step 5
- If review post fails: log warning, continue to Step 5 (review is informational)

### Step 5: Verify and Report

**Enforcement:** The Review Agent must verify all automation steps completed successfully.

**Process:**
1. Verify pipeline tracking has all required fields:
   - `release.commit_sha` (not null)
   - `release.push_status` = `"success"`
   - `release.pr_number` > 0
   - `release.pr_url` (not null)

2. Update implementation_review stage:
   ```json
   {
     "id": "implementation_review",
     "status": "completed",
     "review_outcome": "Ship",
     "automation_status": "completed",
     "automation_completed_at": "ISO 8601 timestamp"
   }
   ```

3. Update overall status:
   ```json
   {
     "status": {
       "current_stage": "shipped",
       "overall_status": "completed",
       "review_outcome": "Ship"
     }
   }
   ```

4. Generate final report:
   ```markdown
   # Automated Shipping Workflow Complete
   
   ## Review Outcome
   **Ship** — All checklist items passed, no blocking findings
   
   ## Automation Results
   ✓ Commit created: <commit-sha>
   ✓ Branch pushed: <branch-name> to origin
   ✓ Draft PR created: #<pr-number>
   
   ## Pull Request
   - URL: <pr-url>
   - Status: Draft
   - Base: main
   - Head: <branch-name>
   
   ## Next Steps
   1. Human review of draft PR
   2. Address any PR feedback
   3. Human approval and merge (when ready)
   
   **Note:** This PR was created automatically after implementation review returned Ship.
   Do not merge until human approval.
   ```

**Error handling:**
- If any verification fails: set status to `blocked`, add finding with specific failure, require
  human investigation

## Duplicate Prevention

### Commit Duplication
- **Check:** Before committing, verify `release.commit_sha` is null or matches current HEAD
- **Prevention:** If SHA exists and doesn't match HEAD, block with finding `UNEXPECTED-COMMIT-STATE`
- **Idempotency:** If SHA matches HEAD, skip commit (already done)

### Push Duplication
- **Check:** Before pushing, verify `release.push_status` and `push_commit_sha`
- **Prevention:** If status is `"success"` and SHA matches HEAD, skip push (already done)
- **Idempotency:** Multiple pushes of same commit are safe (force-with-lease prevents conflicts)

### PR Duplication
- **Check:** Before creating PR, search all PR states for exact match (repo + source + target)
- **Prevention:** If matching PR exists, record its details and skip creation
- **Idempotency:** If `release.pr_number` exists, skip creation (already done)

## No-Ship Enforcement

**Rule:** When review outcome is **No-Ship**, the automated workflow must NOT execute.

**Enforcement:**
1. Review Agent checks review outcome before automation
2. If outcome is No-Ship:
   - Set implementation_review stage `status` to `blocked`
   - Record blocking findings
   - Set `next_action` per No-Ship resolution routing
   - Do NOT commit, push, or create PR
   - Do NOT set `automation_status`

3. Pipeline tracking remains in blocked state:
   ```json
   {
     "status": {
       "current_stage": "implementation_review",
       "overall_status": "blocked",
       "review_outcome": "No-Ship"
     },
     "release": {
       "commit_sha": null,
       "push_status": null,
       "pr_number": null
     }
   }
   ```

## Never Merge Automatically

**Rule:** The automated workflow creates **draft** PRs only. Merging requires human approval.

**Enforcement:**
1. All PRs created by automation have `draft: true`
2. PR description explicitly states "Do not merge until human approval"
3. No agent has permission to approve or merge PRs
4. No automation step includes merge logic

**Human responsibilities:**
1. Review draft PR
2. Address any feedback
3. Mark PR as "Ready for review" (remove draft status)
4. Approve PR
5. Merge PR (when ready)

## Pipeline Tracking Schema

Add `release` section to pipeline JSON:

```json
{
  "release": {
    "commit_sha": "abc123...",
    "commit_created_at": "2026-12-10T12:00:00+05:30",
    "commit_message": "feat: [Feature 2] Stock and Parts Reservation",
    "push_status": "success|failed|null",
    "push_commit_sha": "abc123...",
    "push_branch": "feature-2-parts-reservation",
    "push_remote": "origin",
    "pushed_at": "2026-12-10T12:01:00+05:30",
    "pr_number": 123,
    "pr_url": "https://github.com/owner/repo/pull/123",
    "pr_status": "created|exists|failed|null",
    "pr_state": "draft",
    "pr_created_at": "2026-12-10T12:02:00+05:30",
    "pr_base_branch": "main",
    "pr_head_branch": "feature-2-parts-reservation",
    "pr_review_status": "approve|request_changes|comment|null",
    "pr_review_posted_at": "2026-12-10T12:03:00+05:30"
  }
}
```

**New fields for PR review (Step 4):**
- `pr_review_status`: Review recommendation (approve/request_changes/comment/null)
- `pr_review_posted_at`: Timestamp when review comment was posted to GitHub
```

## Error Recovery

### Commit Failed
- **Cause:** Merge conflict, file lock, disk full
- **Action:** Set status to `blocked`, add finding `COMMIT-FAILED`, require human fix
- **Recovery:** Human resolves issue, requests re-review

### Push Failed
- **Cause:** Network error, auth failure, branch protection, conflict
- **Action:** Set `push_status` to `"failed"`, add finding `PUSH-FAILED`, require human fix
- **Recovery:** Human resolves issue, Review Agent retries push (idempotent)

### PR Creation Failed
- **Cause:** GitHub API error, duplicate PR, missing permissions
- **Action:** Set `pr_status` to `"failed"`, add finding `PR-CREATION-FAILED`, require human fix
- **Recovery:** Human resolves issue, Review Agent retries PR creation (with duplicate check)

### Partial Completion
- **Scenario:** Commit succeeded, push failed
- **State:** `commit_sha` recorded, `push_status` = `"failed"`, `pr_number` = null
- **Recovery:** Human fixes push issue, Review Agent resumes from push step (idempotent)

## Audit Trail

All automation steps are recorded in pipeline tracking:

1. **Commit:** `release.commit_sha`, `commit_created_at`, `commit_message`
2. **Push:** `release.push_status`, `push_commit_sha`, `pushed_at`
3. **PR:** `release.pr_number`, `pr_url`, `pr_created_at`
4. **PR Review:** `release.pr_review_status`, `pr_review_posted_at`
5. **Verification:** `implementation_review.automation_status`, `automation_completed_at`

Git history provides additional audit trail:
- Commit history shows when changes were committed
- Push history shows when branch was pushed
- PR history shows when PR was created
- PR comments show review findings and recommendations

## Security Considerations

1. **Secrets scanning:** Pre-tool hook scans commits and PR descriptions for secrets
2. **Force-with-lease:** Prevents accidental overwrites during push
3. **Draft PRs only:** Prevents accidental merges
4. **No auto-merge:** Human approval required for all merges
5. **Audit trail:** Complete record of all automation steps

## References

- Implementation review checklist: `.github/instructions/review-checklist.instructions.md`
- Orchestration workflow: `pipeline/orchestration.md`
- Pipeline tracking schema: `pipeline/PIPELINE-TRACKING-MIGRATION.md`
- Create PR skill: `.github/skills/create-pr-skill/SKILL.md`
- Secrets scanning hook: `.github/hooks/secrets-scan.json`
