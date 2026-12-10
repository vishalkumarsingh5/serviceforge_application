# Pipeline Tracking Migration Guide

## Overview

ServiceForge has migrated from separate `workflow-state.json` and `workflow-dashboard.md` files to
a unified feature-specific pipeline JSON file (for example, `feature2-pipeline.json`). This provides
**minimal essential** workflow tracking in a single, structured, machine-readable format.

## What Changed

### Old Approach (Deprecated)
- **`pipeline/workflow-state.json`** — Compact workflow state with retry tracking
- **`pipeline/workflow-dashboard.md`** — Human-readable dashboard with detailed status
- **`pipeline/token-usage.json`** — Separate token tracking (old blocking system)
- **Manual synchronization** required between files

### New Approach (Current)
- **`pipeline/featureN-pipeline.json`** — Single minimal tracking file per feature
- **Essential data only:** current stage, retry counts, evidence paths, blocking findings, next action
- **Token tracking:** Optional `token_summary` section with warning-based tracking
- **Machine-readable** JSON format suitable for automation and tooling
- **Lightweight** — 70-100 lines vs. 300+ lines in verbose format

## Migration Path

### For Existing Features (Feature 2)
Feature 2 continues using the legacy format (`workflow-state.json` and `workflow-dashboard.md`)
until its next major update. The new `feature2-pipeline.json` has been created as the canonical
tracking file going forward.

**Action required:**
- New updates should modify `feature2-pipeline.json`
- Legacy files remain for reference but are no longer updated
- Agents should read from `feature2-pipeline.json` for current state

### For New Features (Feature 3+)
All new features must use the pipeline JSON format from the start.

**Action required:**
- Create `pipeline/featureN-pipeline.json` at feature kickoff
- Do not create `workflow-state.json` or `workflow-dashboard.md`
- Follow the schema defined in `feature2-pipeline.json`

## Pipeline JSON Schema

### Minimal Schema (Current)

```json
{
  "schema_version": 1,
  "feature": {
    "id": "feature-N",
    "name": "Feature Name",
    "specification": "path/to/spec.md"
  },
  "status": {
    "current_stage": "stage_id",
    "overall_status": "pending|in_progress|completed|blocked|failed",
    "review_outcome": "Ship|No-Ship|null"
  },
  "retry_tracking": {
    "design_review_retry_count": 0,
    "debug_loop_retry_count": 0,
    "implementation_review_retry_count": 0,
    "max_retries_per_type": 3
  },
  "stages": [
    {
      "id": "stage_id",
      "status": "pending|in_progress|completed|failed|blocked",
      "evidence": ["file1.md", "file2.java"]
    }
  ],
  "release": {
    "commit_sha": "abc123...|null",
    "commit_created_at": "ISO 8601 timestamp|null",
    "commit_message": "First line of commit message|null",
    "push_status": "success|failed|null",
    "push_commit_sha": "abc123...|null",
    "push_branch": "branch-name|null",
    "push_remote": "origin|null",
    "pushed_at": "ISO 8601 timestamp|null",
    "pr_number": 123|null,
    "pr_url": "https://github.com/owner/repo/pull/123|null",
    "pr_status": "created|exists|failed|null",
    "pr_state": "draft|null",
    "pr_created_at": "ISO 8601 timestamp|null",
    "pr_base_branch": "main|null",
    "pr_head_branch": "branch-name|null",
    "pr_review_status": "approve|request_changes|comment|null",
    "pr_review_posted_at": "ISO 8601 timestamp|null"
  },
  "token_summary": {
    "tracked_total": 156000|null,
    "feature_budget": 280000,
    "warning_threshold": 224000,
    "extreme_threshold": 420000,
    "warning_level": "none|warning|overrun|extreme",
    "notes": "Optional tracking notes"
  },
  "metadata": {
    "created_at": "ISO 8601 timestamp",
    "last_updated": "ISO 8601 timestamp"
  }
}
```

### Review Stage Additional Fields

For `implementation_review` or `design_review` stages, add:

```json
{
  "id": "implementation_review",
  "status": "blocked",
  "review_outcome": "No-Ship",
  "automation_status": "completed|failed|null",
  "automation_completed_at": "ISO 8601 timestamp|null",
  "blocking_findings": [
    {
      "id": "E-1",
      "description": "Finding description"
    }
  ],
  "next_action": "Specific action required"
}
```

### Release Section (Automated Shipping Workflow)

The `release` section tracks the automated shipping workflow that executes when implementation
review returns **Ship**. All fields are null until automation runs.

**Populated by:** Review Agent after Ship decision (per
`pipeline/guardrails/automated-shipping-workflow.md`)

**Fields:**
- `commit_sha` — SHA of commit created by automation (null if not yet committed)
- `commit_created_at` — Timestamp when commit was created
- `commit_message` — First line of commit message
- `push_status` — `"success"` if push succeeded, `"failed"` if push failed, null if not yet pushed
- `push_commit_sha` — SHA of commit that was pushed (should match `commit_sha`)
- `push_branch` — Name of branch that was pushed
- `push_remote` — Name of remote (typically `"origin"`)
- `pushed_at` — Timestamp when push succeeded
- `pr_number` — GitHub PR number (null if not yet created)
- `pr_url` — Full URL to GitHub PR
- `pr_status` — `"created"` if PR was created by automation, `"exists"` if PR already existed,
  `"failed"` if creation failed, null if not yet attempted
- `pr_state` — `"draft"` (all automated PRs are drafts)
- `pr_created_at` — Timestamp when PR was created
- `pr_base_branch` — Target branch (typically `"main"`)
- `pr_head_branch` — Source branch
- `pr_review_status` — `"approve"`, `"request_changes"`, `"comment"`, or null (PR review outcome)
- `pr_review_posted_at` — Timestamp when PR review comment was posted

**Idempotency:** Each automation step checks these fields before executing. If already done (e.g.,
`commit_sha` is not null and matches HEAD), skip that step.

**Error recovery:** If automation fails partway through (e.g., commit succeeded but push failed),
these fields preserve state. Human fixes the issue, Review Agent resumes from failed step.

### Token Summary Section (Simplified Budget Tracking)

The `token_summary` section provides optional, warning-based token budget tracking. Token overruns
generate warnings and continue automatically, with human approval required only for extreme overruns
(200%+ stage budget or 150%+ feature budget).

**Populated by:** Any workflow agent after stage completion (optional)

**Fields:**
- `tracked_total` — Cumulative tokens used across all stages (null if not tracked)
- `feature_budget` — Total feature budget (280K tokens, soft limit)
- `warning_threshold` — 80% of feature budget (224K tokens)
- `extreme_threshold` — 150% of feature budget (420K tokens, blocks workflow)
- `warning_level` — Current warning level:
  - `"none"` — 0-80% of budget (normal)
  - `"warning"` — 80-100% of budget (approaching limit)
  - `"overrun"` — 100-150% of budget (exceeded but continue)
  - `"extreme"` — 150%+ of budget (blocks, requires human approval)
- `notes` — Optional notes explaining overruns or tracking gaps

**Tracking rules:**
- Use provider metadata when available (Claude, OpenAI, Gemini usage fields)
- Skip tracking when unavailable (record as `null`, continue automatically)
- Do NOT count: pipeline updates, Git ops, GitHub API calls, memory retrieval, admin tasks
- Track only: stage execution tokens (input, output, total)

**Complete token budget rules:** See `pipeline/guardrails/token-budget-simplified.md`

### What Was Removed

The minimal schema removes verbose fields that belong elsewhere or are rarely used:

- **Token budget tracking** → Use `token_summary` section in pipeline JSON (warning-based, optional)
- **Per-stage timestamps** → Git history provides this
- **Per-stage agent/retries/notes** → Inferred from stage ID and workflow
- **Resolved findings** → Keep only blocking findings
- **Budget exceptions** → One-time decisions, not workflow state
- **References section** → Follow naming conventions instead
- **Workflow history** → Redundant with stages array

**Note:** The old `release_verification` section (from verbose schema) is replaced by the new
`release` section (automated workflow tracking).

## Agent Update Requirements

### All Agents

**Before starting a stage:**
1. Read the feature's pipeline file
2. Check retry limits if applicable (read `retry_tracking`)
3. Set stage `status` to `in_progress`
4. Update `status.current_stage` in metadata

**After completing a stage:**
1. Set stage `status` to `completed`, `failed`, or `blocked`
2. Update `evidence` array with output files
3. Update `metadata.last_updated` timestamp

### Review Agent

**Additional requirements:**
- Maintain `blocking_findings` array (only open/blocking issues)
- Set `review_outcome` ("Ship" or "No-Ship")
- Set `next_action` with specific instructions
- Check and increment retry counters before routing remediation
- Update `status.review_outcome` in metadata

### Debug Agent

**Additional requirements:**
- Check `retry_tracking.debug_loop_retry_count` before starting
- Add `RETRY-LIMIT-DEBUG` finding if limit reached
- Set `next_action` for human escalation if blocked

### Tester Agent

**Additional requirements:**
- Increment `retry_tracking.debug_loop_retry_count` after re-verification
- Set next stage based on test outcome and retry count

## Field Mapping

### From workflow-state.json to pipeline JSON

| Old Field | New Location | Notes |
|-----------|--------------|-------|
| `current_stage` | `status.current_stage` | Stage identifier |
| `status` | `status.overall_status` | Overall workflow status |
| `retryTracking.*` | `retry_tracking.*` | Snake_case naming |
| `failureIds` | `blocking_findings[].id` | Structured findings |
| `failureReason` | `blocking_findings[].description` | Per-finding descriptions |
| `nextAction` | Stage `next_action` | Per-stage or overall |
| `reviewOutcome` | `status.review_outcome` | Overall outcome |

### From workflow-dashboard.md to pipeline JSON

| Dashboard Section | New Location | Notes |
|-------------------|--------------|-------|
| Current status | `status` + current stage | Structured metadata |
| Verification and retries | `retry_tracking` | Separate section |
| Blockers | `blocking_findings` | Structured findings |
| Next actions | Stage `next_action` | Per-stage actions |

## Example: Updating a Stage

### Starting a Stage

```json
{
  "status": {
    "current_stage": "developer",
    "overall_status": "in_progress"
  },
  "stages": [
    {
      "id": "developer",
      "status": "in_progress",
      "evidence": []
    }
  ],
  "metadata": {
    "last_updated": "2026-12-10T10:00:00+05:30"
  }
}
```

### Completing a Stage

```json
{
  "status": {
    "current_stage": "tester",
    "overall_status": "in_progress"
  },
  "stages": [
    {
      "id": "developer",
      "status": "completed",
      "evidence": [
        "backend/src/main/java/com/serviceforge/service/JobAssignmentService.java",
        "frontend/src/app/components/job-assignment/job-assignment.component.ts"
      ]
    }
  ],
  "metadata": {
    "last_updated": "2026-12-10T11:30:00+05:30"
  }
}
```

### Handling Blocking Findings

```json
{
  "stages": [
    {
      "id": "implementation_review",
      "status": "blocked",
      "review_outcome": "No-Ship",
      "blocking_findings": [
        {
          "id": "E-2",
          "description": "Release source not published; worktree not clean"
        }
      ],
      "next_action": "Human: publish release source and establish clean worktree"
    }
  ]
}
```

## Validation Checklist

Before considering migration complete:

- [ ] Pipeline JSON file created with correct schema version
- [ ] All required top-level sections present (`feature`, `status`, `retry_tracking`, `stages`, `metadata`)
- [ ] Feature metadata complete and accurate
- [ ] All workflow stages defined with correct structure
- [ ] Retry tracking initialized with correct field names (snake_case)
- [ ] Agents updated to read from pipeline JSON
- [ ] Agents updated to write to pipeline JSON
- [ ] Legacy files removed or marked as deprecated

## Tooling Support

### Reading Pipeline State

```bash
# Get current stage
jq -r '.status.current_stage' pipeline/feature2-pipeline.json

# Get overall status
jq -r '.status.overall_status' pipeline/feature2-pipeline.json

# Get retry counts
jq '.retry_tracking' pipeline/feature2-pipeline.json

# Get blocking findings
jq '.stages[] | select(.id=="implementation_review") | .blocking_findings' pipeline/feature2-pipeline.json

# List all completed stages
jq '.stages[] | select(.status=="completed") | .id' pipeline/feature2-pipeline.json
```

### Updating Pipeline State

Use `jq` for safe JSON updates:

```bash
# Update stage status
jq '.stages[] |= if .id=="developer" then .status="completed" else . end' \
  pipeline/feature2-pipeline.json > temp.json && mv temp.json pipeline/feature2-pipeline.json

# Increment retry count
jq '.retry_tracking.debug_loop_retry_count += 1' \
  pipeline/feature2-pipeline.json > temp.json && mv temp.json pipeline/feature2-pipeline.json

# Update current stage
jq '.status.current_stage = "tester"' \
  pipeline/feature2-pipeline.json > temp.json && mv temp.json pipeline/feature2-pipeline.json
```

## Benefits

### Minimal and Focused
- Only essential data for agent decision-making
- 70-100 lines vs. 300+ in verbose format
- Clear signal-to-noise ratio

### Machine-Readable
- JSON format suitable for automation
- Easy to query with `jq` or similar tools
- Structured data for reporting

### Easy to Maintain
- Less to update per stage
- No redundant historical data
- Historical details belong in Git history and reports

### Scalable
- One file per feature (no shared state conflicts)
- Easy to archive completed features
- Clear separation between features

## References

- **Example pipeline file:** `pipeline/feature2-pipeline.json`
- **Orchestration guide:** `pipeline/orchestration.md` (Workflow state tracking section)
- **Agent definitions:** `.github/agents/*.md` (updated with pipeline JSON references)
- **Retry policy:** `pipeline/guardrails/retry-policy.md`

---

**Migration guide created:** 2026-12-10  
**Schema version:** 1  
**Status:** Active for Feature 2+; required for Feature 3+
