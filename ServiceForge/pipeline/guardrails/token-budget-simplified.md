# Token Budget Guardrails (Simplified)

## Overview

Token budgets generate **warnings** instead of blocking workflow progression. Track token usage at the stage level for visibility, but only require human approval for **extreme budget overruns** (200%+ of stage budget or 150%+ of feature budget).

## Philosophy

- **Warnings, not blockers:** Budget overruns generate warnings and continue automatically
- **Stage-level tracking:** Track tokens per stage for visibility and optimization
- **Ignore operational updates:** Pipeline tracking updates do not count toward budgets
- **Human approval for extremes only:** Block only when usage is 2x+ stage budget or 1.5x+ feature budget
- **Simplify accounting:** Use provider metadata when available, skip when unavailable

## Stage Budgets (Soft Limits)

These are **guidance** values, not hard limits. Exceeding them generates a warning but does not block progression.

| Stage | Input | Output | Total | Warning Threshold |
|-------|-------|--------|-------|-------------------|
| BA | 8K | 4K | 12K | 80% (9.6K) |
| Architect | 8K | 4K | 12K | 80% (9.6K) |
| Design Review | 7K | 3K | 10K | 80% (8K) |
| Planning | 7K | 3K | 10K | 80% (8K) |
| Developer | 14K | 10K | 24K | 80% (19.2K) |
| Tester | 10K | 6K | 16K | 80% (12.8K) |
| Debug | 5K | 3K | 8K | 80% (6.4K) |
| Implementation Review | 8K | 4K | 12K | 80% (9.6K) |
| PR Review | 5K | 3K | 8K | 80% (6.4K) |

**Retry cycles:** Debug → Developer → Tester cycle budget: 48K per cycle (soft limit)

## Feature Budget (Soft Limit)

- **Total feature budget:** 280K tokens (soft limit)
- **Warning threshold:** 80% (224K tokens)
- **Extreme overrun threshold:** 150% (420K tokens) — blocks and requires human approval

## Token Tracking

### What to Track

**Track:**
- Stage execution tokens (input, output, total)
- Cumulative feature usage
- Retry cycle usage

**Do NOT track:**
- Pipeline JSON updates (operational overhead)
- Workflow state updates
- Memory retrieval operations
- Small administrative tasks (<100 tokens)

### How to Track

1. **Use provider metadata when available:**
   - Claude: `usage.input_tokens`, `usage.output_tokens`
   - OpenAI: `usage.prompt_tokens`, `usage.completion_tokens`
   - Gemini: `usageMetadata.promptTokenCount`, `usageMetadata.candidatesTokenCount`

2. **Skip tracking when unavailable:**
   - If provider metadata is missing, record usage as `null`
   - Do not estimate or guess
   - Continue workflow without blocking

3. **Record in pipeline tracking:**
   ```json
   {
     "stages": [
       {
         "id": "developer",
         "token_usage": {
           "input": 15000,
           "output": 8000,
           "total": 23000
         }
       }
     ],
     "token_summary": {
       "tracked_total": 156000,
       "feature_budget": 280000,
       "remaining": 124000,
       "warning_threshold_reached": false,
       "extreme_overrun": false
     }
   }
   ```

## Warning Levels

### Level 1: Informational (0-80% of budget)
- **Action:** None, continue normally
- **Logging:** Record usage in pipeline tracking

### Level 2: Warning (80-100% of budget)
- **Action:** Log warning, continue automatically
- **Message:** "Stage/feature approaching budget limit (X% used)"
- **Recommendation:** "Consider narrowing context or summarizing progress"

### Level 3: Overrun (100-200% stage, 100-150% feature)
- **Action:** Log overrun warning, continue automatically
- **Message:** "Stage/feature exceeded budget (X% used)"
- **Recommendation:** "Review efficiency for future stages"
- **Record:** Add note to pipeline tracking explaining overrun reason

### Level 4: Extreme Overrun (200%+ stage, 150%+ feature)
- **Action:** Block workflow, require human approval
- **Message:** "Extreme budget overrun detected (X% used)"
- **Workflow:** Set status to `blocked`, add finding `TOKEN-EXTREME-OVERRUN`
- **Next action:** Human must review and approve continuation or scope reduction

## Enforcement Rules

### Stage Budget Enforcement

```
if stage_total > (stage_budget * 2.0):
    # Extreme overrun: block and require human approval
    set_status("blocked")
    add_finding("TOKEN-EXTREME-OVERRUN-STAGE")
    set_next_action("Human: Review stage efficiency, approve continuation or reduce scope")
    stop_automatic_progression()
elif stage_total > stage_budget:
    # Overrun: warn and continue
    log_warning(f"Stage exceeded budget: {stage_total}/{stage_budget} tokens")
    add_note_to_pipeline(f"Stage overrun: {reason}")
    continue_automatically()
elif stage_total > (stage_budget * 0.8):
    # Warning: log and continue
    log_info(f"Stage approaching budget: {stage_total}/{stage_budget} tokens")
    continue_automatically()
else:
    # Normal: continue
    continue_automatically()
```

### Feature Budget Enforcement

```
if feature_total > (feature_budget * 1.5):
    # Extreme overrun: block and require human approval
    set_status("blocked")
    add_finding("TOKEN-EXTREME-OVERRUN-FEATURE")
    set_next_action("Human: Review feature scope, approve continuation or reduce scope")
    stop_automatic_progression()
elif feature_total > feature_budget:
    # Overrun: warn and continue
    log_warning(f"Feature exceeded budget: {feature_total}/{feature_budget} tokens")
    add_note_to_pipeline(f"Feature overrun: {reason}")
    continue_automatically()
elif feature_total > (feature_budget * 0.8):
    # Warning: log and continue
    log_info(f"Feature approaching budget: {feature_total}/{feature_budget} tokens")
    continue_automatically()
else:
    # Normal: continue
    continue_automatically()
```

## Operational Overhead Exclusions

**Do NOT count these toward budgets:**
- Pipeline JSON file updates (read/write)
- Workflow state updates
- Memory retrieval queries (<500 tokens total per stage)
- Git operations (commit, push, branch)
- GitHub API calls (PR creation, comments)
- File system operations (read/write small files)
- Administrative tasks (<100 tokens each)

**Rationale:** These are necessary workflow overhead, not feature implementation work.

## Unknown Usage Handling

**When token usage cannot be determined:**
1. Record usage as `null` in pipeline tracking
2. Log informational message: "Token usage unavailable for stage X"
3. Continue workflow automatically
4. Do NOT treat unknown as zero
5. Do NOT block progression

**Feature total with unknown stages:**
- Sum only known stage usage
- Note which stages have unknown usage
- Continue normally

## Budget Adjustment

**Automatic adjustments:** None. Budgets are fixed guidance values.

**Human-approved adjustments:**
1. Human reviews extreme overrun
2. Human decides: continue as-is, reduce scope, or increase budget
3. If budget increase approved, document in pipeline tracking:
   ```json
   {
     "budget_adjustments": [
       {
         "stage": "developer",
         "original_budget": 24000,
         "adjusted_budget": 36000,
         "reason": "Complex multi-service integration",
         "approved_by": "Human",
         "approved_at": "2026-12-10T14:30:00+05:30"
       }
     ]
   }
   ```

## Migration from Old System

**Old system (blocking):**
- Stage budget exceeded → blocked, required human approval
- Feature budget exceeded → blocked, required human approval
- Unknown usage → warning, required baseline establishment

**New system (warning-based):**
- Stage budget exceeded → warning, continue automatically
- Feature budget exceeded → warning, continue automatically
- Extreme overrun (2x stage, 1.5x feature) → blocked, require human approval
- Unknown usage → log info, continue automatically

**Transition:**
1. Remove `approved_overrun_exceptions` from token-budget.json (no longer needed)
2. Update orchestration.md to reference this simplified guardrail
3. Update pipeline tracking schema to use `token_summary` instead of `token_budget`
4. Remove blocking logic from agent instructions

## Summary

**Key principles:**
1. ✅ **Warnings, not blockers** — Budget overruns generate warnings, not blocks
2. ✅ **Track for visibility** — Record usage for optimization, not enforcement
3. ✅ **Ignore overhead** — Operational tasks don't count toward budgets
4. ✅ **Block only extremes** — Human approval only for 2x+ stage or 1.5x+ feature overruns
5. ✅ **Skip when unavailable** — Unknown usage is logged and ignored, not blocking

**Benefits:**
- Faster workflow progression (no budget blocks)
- Better developer experience (warnings instead of errors)
- Visibility for optimization (track usage patterns)
- Safety net for extremes (block only truly excessive usage)
- Simpler implementation (less accounting overhead)
