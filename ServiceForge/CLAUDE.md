# CLAUDE.md — ServiceForge (Claude Code)

@AGENTS.md

The above import brings in the tool-agnostic project rules. Everything below is Claude-Code-specific.

## Agents

This repo defines specialized agents under `.claude/agents/`, matching the workflow roles in `pipeline/orchestration.md`. All agent definitions are compatible with Claude Code's subagent system.

### Core Workflow Agents

These agents implement the standard SDLC pipeline defined in `pipeline/orchestration.md`:

- **`ba-agent`** — Business Analyst: turns a feature intent into a scoped, testable specification under `pipeline/features/`. Use as the first role in the feature workflow; does not write application code.

- **`architect-agent`** — Architecture: reviews ServiceForge feature requirements, records architecture decisions, and identifies implementation risks while preserving the existing application architecture and business rules.

- **`review-agent`** — Design & Implementation Review: performs two distinct reviews:
  1. **Design review** (before implementation): challenges assumptions, identifies gaps and risks
  2. **Implementation review** (after testing): applies `.github/instructions/review-checklist.instructions.md` and makes Ship/No-Ship decisions
  3. **Automated shipping** (on Ship): commits changes, pushes branch, creates draft PR, reviews PR, posts findings per `pipeline/guardrails/automated-shipping-workflow.md`

- **`planning-agent`** — Planning: turns approved feature requirements and design decisions into a dependency-aware implementation plan with owners, risks, and measurable completion checks.

- **`developer-agent`** — Implementation: implements an approved feature specification into backend and/or frontend code. Use only after the BA specification is reviewed; does not invent or expand feature scope.

- **`tester-agent`** — Verification: verifies an implemented feature against its specification's Definition of Done. Use after the Developer step; does not test requirements the spec does not claim.

- **`debug-agent`** — Debugging: investigates software defects by reproducing the behavior, tracing the root cause, checking affected business rules, and proposing minimal fixes.

### Specialized Agents

- **`memory-agent`** — Memory Management: maintains and retrieves ServiceForge project memory using the documented memory architecture and token budget.

- **`mcp-agent`** — MCP Development: designs and reviews focused Model Context Protocol tools, resources, prompts, and schemas for ServiceForge.

- **`orchestrator-feature2`** — Feature 2 Orchestrator: coordinates Feature 2 Parts Reservation from requirements through implementation and tests, enforcing the required agent handoffs and dependencies.

### Invoking Agents

Invoke agents using Claude Code's standard subagent syntax:

```
"Develop this feature: <intent>" 
→ Routes through: ba-agent → architect-agent → review-agent (design) → planning-agent 
  → developer-agent → tester-agent → review-agent (implementation)
  per pipeline/orchestration.md
```

For specific roles:
```
"@ba-agent Create a spec for: <intent>"
"@developer-agent Implement feature-3-job-assignment.md"
"@tester-agent Verify Feature 2 against its Definition of Done"
"@debug-agent Investigate why part reservation fails for duplicate requests"
```

## Skills

Skills live under `.claude/skills/<skill-name>/SKILL.md` (standard Claude Agent Skills format) and are loaded automatically when relevant:

### Core Skills

- **`build-code-skill`** — Backend + frontend stack conventions for this repo. Covers package layout, dependency-injection style, REST response shapes, and component/service conventions. Load this before implementing any feature spec.

- **`spec-generation-skill`** — How the BA agent turns intent into a feature spec. Defines the required specification template and Definition of Done format.

- **`migration-safety-skill`** — How to evolve the mock data model without breaking existing consumers. Use whenever a change would alter the shape of the in-memory mock data model (adding/removing/renaming a field on Technician, Job, or any future model, or adding a new model entirely).

### Shipping Skills

- **`create-pr-skill`** — Use only when the user explicitly asks to create a draft pull request from changes that passed ServiceForge's implementation review. Enforces preconditions, checks for duplicates, validates CI status, and creates draft PRs only.

- **`review-pr-skill`** — Use when the Review Agent is asked to review a GitHub pull request. Defines how to inspect PR metadata, diffs, and evidence and report actionable findings.

## Memory Architecture

Feature-by-feature decisions (the facts a later feature may need to retrieve) are logged under `pipeline/decisions/`, one file per feature — starting with `pipeline/decisions/feature-1-decisions.md`. 

The Memory Agent maintains a shared, cross-agent retrieval service following these principles:

### Memory Classification System

ServiceForge uses a three-tier memory classification based on cognitive science principles:

- **Semantic memory** (30% budget, 150 tokens): Timeless facts, business rules, architectural decisions — highest priority
- **Episodic memory** (40% budget, 200 tokens): Time-bound events, verified defect causes, test outcomes — context-dependent
- **Procedural memory** (30% budget, 150 tokens): How-to knowledge, verified procedures, step-by-step guidance — task-dependent

**Retrieval priority order:** Semantic → Episodic → Procedural  
**Total budget:** 500 tokens per task, max 3 records per type

### Memory Operations

- **Read memory** at task start when prior project or feature context may apply
- **Write memory** only when a workflow event produces an eligible result (durable lesson, approved decision, recurring review finding, or reusable procedure)
- **Keep only** durable lessons, approved decisions, recurring review findings, and reusable procedures
- **Do not keep** temporary stage/status, retry counts, transient blockers, full reports, logs, or details already in canonical artifacts

See `pipeline/decisions/feature-2-memory-architecture.md` for complete memory architecture and `pipeline/guardrails/memory-classification-guide.md` for detailed classification rules, creation checklists, and retrieval algorithms.

## Workflow State Tracking

Every agent participating in the SDLC must update `pipeline/workflow-state.json` when stages start, complete, fail, or need human review. This provides a compact status record separate from detailed evidence in stage reports.

Key fields:
- `current_stage` — current workflow stage
- `status` — `pending`, `in_progress`, `completed`, `failed`, or `blocked`
- `lastAgent` / `nextAgent` — agent handoff tracking
- `retryCount` / `maxRetries` — automated retry tracking (max 3 cycles)
- `failureIds` / `failureReason` — blocking finding tracking

See `pipeline/orchestration.md` for complete workflow state and token-budget enforcement rules.

## Workflow Tracking

Each feature has a dedicated pipeline JSON file (for example, `feature2-pipeline.json`) that provides unified workflow tracking:

**Structure:**
- **Feature metadata:** ID, name, description, specification references
- **Current status:** Stage, overall status, review outcome, PR status
- **Token budget:** Feature cap, tracked usage, remaining budget
- **Retry tracking:** Independent counters for design review, debug loop, implementation review (max 3 each)
- **Stages:** Complete tracking for each workflow stage with evidence, timestamps, token usage, notes
- **Review findings:** Blocking and resolved findings with structured details
- **Release verification:** Commit hashes, test results, worktree status, branch/PR status
- **Workflow history:** Timestamped events and state transitions

**Benefits:**
- Single source of truth (replaces `workflow-state.json` + `workflow-dashboard.md`)
- Machine-readable JSON format suitable for automation
- Complete audit trail with workflow history
- Per-stage evidence and token tracking

See `pipeline/PIPELINE-TRACKING-MIGRATION.md` for complete schema and migration guide.

## Claude Code vs GitHub Copilot

Both tools share the same:
- Tool-agnostic workflow in `pipeline/orchestration.md`
- Agent role definitions in `.github/agents/` (also copied to `.claude/agents/`)
- Skills in `.github/skills/` (also copied to `.claude/skills/`)
- Feature specifications, decisions, and rules under `pipeline/`

**Claude Code specific:**
- Agent definitions in `.claude/agents/` with frontmatter metadata
- Skills in `.claude/skills/` following Claude Agent Skills format
- This `CLAUDE.md` file for Claude-specific guidance

**GitHub Copilot specific:**
- Reusable prompt files in `.github/prompts/`
- `.github/copilot-instructions.md` for Copilot-specific guidance
- Integration with Copilot's task/subagent system

Both tools can read and follow the same workflow; the differences are in invocation syntax and tool-specific optimizations.
