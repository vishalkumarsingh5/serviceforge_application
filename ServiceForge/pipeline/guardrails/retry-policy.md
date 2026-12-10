# Retry Policy and Enforcement

This document defines the retry limits and enforcement mechanisms for the ServiceForge SDLC workflow.

## Schema Version
1

## Retry Limits

All retry limits are **hard limits** enforced through `pipeline/workflow-state.json` tracking:

| Retry Type | Max Cycles | Stages Involved | Tracking Field |
|------------|-----------|-----------------|----------------|
| **Design Review Retry** | 3 | BA → Architect → Review (design) | `designReviewRetryCount` |
| **Debug-Developer-Tester Loop** | 3 | Debug → Developer → Tester | `debugLoopRetryCount` |
| **Implementation Review Remediation** | 3 | Review (implementation) → [remediation] → Review | `implementationReviewRetryCount` |

## Definitions

### Design Review Retry Cycle
One complete cycle consists of:
1. Review Agent performs design review
2. Returns **Not ready** with blocking findings
3. BA Agent or Architect Agent addresses findings
4. Review Agent re-reviews the updated design

**Initial review is not a retry.** Count starts at 0 and increments after each **Not ready** → remediation → re-review cycle.

### Debug-Developer-Tester Loop Cycle
One complete cycle consists of:
1. Tester reports verification failure
2. Debug Agent investigates and proposes fix
3. Developer Agent implements fix
4. Tester Agent re-runs affected tests

**Initial Tester run is not a retry.** Count starts at 0 and increments after each Debug → Developer → Tester cycle.

### Implementation Review Remediation Cycle
One complete cycle consists of:
1. Review Agent performs implementation review
2. Returns **No-Ship** with blocking findings
3. Appropriate agent(s) address findings per routing rules
4. Tester updates validation evidence (if needed)
5. Review Agent re-reviews the corrected implementation

**Initial review is not a retry.** Count starts at 0 and increments after each **No-Ship** → remediation → re-review cycle.

## Workflow State Tracking

### Required Fields in `workflow-state.json`

```json
{
  "retryTracking": {
    "designReviewRetryCount": 0,
    "debugLoopRetryCount": 0,
    "implementationReviewRetryCount": 0,
    "maxRetries": 3
  }
}
```

### Backward Compatibility

Existing `retryCount` field maps to `debugLoopRetryCount` for backward compatibility. New workflows should use the structured `retryTracking` object.

## Enforcement Rules

### Before Starting a Retry Cycle

Every agent initiating a retry cycle must:

1. **Read current retry count** from `workflow-state.json`
2. **Check against limit:**
   - If `retryCount >= maxRetries` (3), **STOP**
   - Set `status` to `blocked`
   - Set `nextAgent` to `Human`
   - Add appropriate failure ID to `failureIds`
   - Set `nextAction` with specific human decision needed
3. **If under limit**, proceed with retry cycle

### After Completing a Retry Cycle

Every agent completing a retry cycle must:

1. **Increment retry count** in `workflow-state.json`
2. **Update workflow state:**
   - Set `lastAgent` to current agent
   - Set `nextAgent` to next agent in cycle or workflow
   - Update `lastVerifiedAt` if verification occurred
3. **Check if limit reached:**
   - If `retryCount == maxRetries` after increment, add warning to state
   - Next failure will trigger human escalation

### When Limit is Reached

When any retry count reaches `maxRetries` (3):

1. **Stop all automatic progression**
2. **Update `workflow-state.json`:**
   ```json
   {
     "status": "blocked",
     "nextAgent": "Human",
     "failureIds": ["RETRY-LIMIT-DESIGN" | "RETRY-LIMIT-DEBUG" | "RETRY-LIMIT-REVIEW"],
     "failureReason": "Specific retry type reached maximum of 3 cycles without resolution.",
     "nextAction": "Human: Review [specific findings], decide whether to: (1) approve scope/design change, (2) authorize additional retry cycles with explicit limit, (3) pause feature for investigation, or (4) cancel feature."
   }
   ```
3. **Do not proceed** until explicit human approval

## Retry Routing Rules

### Design Review Retry

**Trigger:** Review Agent returns **Not ready** from design review

**Routing:**
- Requirement gaps, scope ambiguity → **BA Agent**
- Architecture concerns, technical risks → **Architect Agent**
- Policy conflicts, unresolved decisions → **Human**

**Enforcement:**
- BA or Architect updates specification/ADR
- Review Agent re-reviews updated design
- Increment `designReviewRetryCount` after re-review completes

### Debug-Developer-Tester Loop

**Trigger:** Tester Agent reports verification failure

**Routing:**
- Reproducible defect → **Debug Agent** → **Developer Agent** → **Tester Agent**
- Known implementation gap → **Developer Agent** → **Tester Agent**
- Missing/stale test evidence → **Tester Agent**

**Enforcement:**
- Debug investigates, Developer fixes, Tester re-verifies
- Increment `debugLoopRetryCount` after Tester completes re-verification
- If still failing after 3 cycles → Human escalation

### Implementation Review Remediation

**Trigger:** Review Agent returns **No-Ship** from implementation review

**Routing per `pipeline/orchestration.md`:**
- Unresolved requirement/scope/design/policy → **Human**
- Reproducible verification failure → **Debug Agent** (enters debug loop)
- Known implementation gap → **Developer Agent** → **Tester Agent**
- Missing/stale test evidence → **Tester Agent**

**Enforcement:**
- Appropriate agent(s) address findings
- Tester updates validation evidence if implementation changed
- Review Agent re-reviews corrected implementation
- Increment `implementationReviewRetryCount` after re-review completes

## Failure IDs

| Failure ID | Meaning | Next Agent |
|------------|---------|------------|
| `RETRY-LIMIT-DESIGN` | Design review retry limit (3) reached | Human |
| `RETRY-LIMIT-DEBUG` | Debug loop retry limit (3) reached | Human |
| `RETRY-LIMIT-REVIEW` | Implementation review retry limit (3) reached | Human |

## Human Decision Points

When retry limit is reached, human must decide:

1. **Approve scope/design change** → Update specification/ADR → Reset retry count → Resume workflow
2. **Authorize additional cycles** → Set new explicit limit → Resume workflow
3. **Pause for investigation** → Block workflow → Investigate root cause → Resume when resolved
4. **Cancel feature** → Archive work → Document lessons learned

## Token Budget Interaction

Each retry cycle consumes tokens from:
- Stage budgets (per invocation)
- Feature total budget (cumulative)

**Retry cycle token budget** (from `token-budget.json`):
- Max tokens per debug loop cycle: 48,000 (debug + developer + tester)
- Max 3 cycles: 144,000 tokens reserved in feature budget

**Enforcement:**
- Token limits are checked **before** retry limits
- If token budget exceeded, stop immediately (takes precedence over retry limit)
- Both limits must be satisfied to proceed

## Examples

### Example 1: Design Review Retry

```json
// Initial design review - Not ready
{
  "current_stage": "design_review",
  "status": "blocked",
  "lastAgent": "Review Agent",
  "nextAgent": "BA Agent",
  "retryTracking": {
    "designReviewRetryCount": 0,
    "maxRetries": 3
  },
  "failureIds": ["DESIGN-SCOPE-AMBIGUITY"],
  "nextAction": "BA Agent: Clarify scope boundaries for multi-part reservations"
}

// After BA fixes and re-review - Still not ready
{
  "current_stage": "design_review",
  "status": "blocked",
  "lastAgent": "Review Agent",
  "nextAgent": "Architect Agent",
  "retryTracking": {
    "designReviewRetryCount": 1,  // Incremented
    "maxRetries": 3
  },
  "failureIds": ["DESIGN-CONCURRENCY-RISK"],
  "nextAction": "Architect Agent: Address stock consistency under concurrent requests"
}

// After 3rd retry - Limit reached
{
  "current_stage": "design_review",
  "status": "blocked",
  "lastAgent": "Review Agent",
  "nextAgent": "Human",
  "retryTracking": {
    "designReviewRetryCount": 3,  // Limit reached
    "maxRetries": 3
  },
  "failureIds": ["RETRY-LIMIT-DESIGN", "DESIGN-UNRESOLVED"],
  "nextAction": "Human: Design review failed 3 times. Review findings, decide whether to approve design change, authorize additional cycles, or pause feature."
}
```

### Example 2: Debug Loop Retry

```json
// Initial test failure
{
  "current_stage": "tester",
  "status": "failed",
  "lastAgent": "Tester Agent",
  "nextAgent": "Debug Agent",
  "retryTracking": {
    "debugLoopRetryCount": 0,
    "maxRetries": 3
  },
  "failureIds": ["TEST-RESERVATION-DUPLICATE"],
  "nextAction": "Debug Agent: Investigate duplicate reservation test failure"
}

// After 1st debug cycle completes
{
  "current_stage": "tester",
  "status": "failed",
  "lastAgent": "Tester Agent",
  "nextAgent": "Debug Agent",
  "retryTracking": {
    "debugLoopRetryCount": 1,  // Incremented after cycle
    "maxRetries": 3
  },
  "failureIds": ["TEST-IDEMPOTENCY-VIOLATION"],
  "nextAction": "Debug Agent: Investigate idempotency key enforcement failure"
}

// After 3rd cycle - Limit reached
{
  "current_stage": "tester",
  "status": "blocked",
  "lastAgent": "Tester Agent",
  "nextAgent": "Human",
  "retryTracking": {
    "debugLoopRetryCount": 3,  // Limit reached
    "maxRetries": 3
  },
  "failureIds": ["RETRY-LIMIT-DEBUG", "TEST-STILL-FAILING"],
  "nextAction": "Human: Debug loop completed 3 cycles without resolving test failures. Review debug reports, decide whether to authorize additional cycles or pause for investigation."
}
```

### Example 3: Implementation Review Retry

```json
// Initial implementation review - No-Ship
{
  "current_stage": "implementation_review",
  "status": "blocked",
  "lastAgent": "Review Agent",
  "nextAgent": "Developer Agent",
  "retryTracking": {
    "implementationReviewRetryCount": 0,
    "maxRetries": 3
  },
  "failureIds": ["IMPL-MISSING-VALIDATION"],
  "reviewOutcome": "No-Ship",
  "nextAction": "Developer Agent: Add input validation per checklist finding IMPL-MISSING-VALIDATION"
}

// After remediation and re-review - Still No-Ship
{
  "current_stage": "implementation_review",
  "status": "blocked",
  "lastAgent": "Review Agent",
  "nextAgent": "Tester Agent",
  "retryTracking": {
    "implementationReviewRetryCount": 1,  // Incremented
    "maxRetries": 3
  },
  "failureIds": ["IMPL-TEST-COVERAGE-GAP"],
  "reviewOutcome": "No-Ship",
  "nextAction": "Tester Agent: Add missing test coverage for edge cases identified in review"
}

// After 3rd retry - Limit reached
{
  "current_stage": "implementation_review",
  "status": "blocked",
  "lastAgent": "Review Agent",
  "nextAgent": "Human",
  "retryTracking": {
    "implementationReviewRetryCount": 3,  // Limit reached
    "maxRetries": 3
  },
  "failureIds": ["RETRY-LIMIT-REVIEW", "IMPL-QUALITY-CONCERNS"],
  "reviewOutcome": "No-Ship",
  "nextAction": "Human: Implementation review returned No-Ship 3 times. Review findings, decide whether to approve scope reduction, authorize additional cycles, or pause feature."
}
```

## Monitoring and Reporting

### Workflow Dashboard

The workflow dashboard (`pipeline/workflow-dashboard.md`) must display:

```markdown
## Retry Status

- Design Review: **1 / 3** cycles used
- Debug Loop: **0 / 3** cycles used
- Implementation Review: **2 / 3** cycles used

⚠️ **Warning:** Implementation Review has 1 retry remaining before human escalation.
```

### Audit Trail

Every retry cycle must be logged in the relevant stage report with:
- Retry cycle number
- Findings that triggered retry
- Actions taken
- Outcome of retry
- Timestamp

## Migration from Legacy Format

Existing workflows using flat `retryCount` field:

```json
// Legacy format
{
  "retryCount": 2,
  "maxRetries": 3
}

// Migrated format
{
  "retryCount": 2,  // Kept for backward compatibility
  "retryTracking": {
    "designReviewRetryCount": 0,
    "debugLoopRetryCount": 2,  // Mapped from legacy retryCount
    "implementationReviewRetryCount": 0,
    "maxRetries": 3
  }
}
```

## Summary

✅ **3 retry types** with independent tracking
✅ **Hard limit of 3 cycles** per type
✅ **Enforced through workflow-state.json**
✅ **Human escalation** when limit reached
✅ **Token budget integration**
✅ **Clear routing rules** for each retry type
✅ **Audit trail** in stage reports
✅ **Backward compatible** with existing workflows
