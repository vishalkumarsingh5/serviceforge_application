# Claude Code Configuration for ServiceForge

This directory contains Claude Code-specific agent definitions and skills for the ServiceForge repository. The configuration enables a structured, multi-agent SDLC workflow for feature development.

## Quick Start

When working with Claude Code in this repository:

1. **Read the entry point:** Start with [`CLAUDE.md`](../CLAUDE.md) at the repo root
2. **Understand the workflow:** Review [`pipeline/orchestration.md`](../pipeline/orchestration.md) for the complete SDLC
3. **Invoke agents:** Use `@agent-name` syntax to invoke specific workflow roles

## Directory Structure

```
.claude/
├── README.md              # This file
├── agents/                # Agent role definitions
│   ├── ba-agent.md
│   ├── architect-agent.md
│   ├── review-agent.md
│   ├── planning-agent.md
│   ├── developer-agent.md
│   ├── tester-agent.md
│   ├── debug-agent.md
│   ├── memory-agent.md
│   ├── mcp-agent.md
│   └── orchestrator-feature2.md
└── skills/                # Reusable knowledge modules
    ├── build-code-skill/
    ├── spec-generation-skill/
    ├── migration-safety-skill/
    ├── create-pr-skill/
    └── review-pr-skill/
```

## Agents

### Core Workflow Agents (SDLC Pipeline)

These agents implement the standard feature development workflow:

| Agent | Role | When to Use |
|-------|------|-------------|
| **ba-agent** | Business Analyst | First step: turn feature intent into a specification |
| **architect-agent** | Architecture | After BA: record technical decisions and identify risks |
| **review-agent** | Design & Implementation Review | Two stages: design review (before implementation) and implementation review (after testing) |
| **planning-agent** | Planning | After design review: create implementation plan |
| **developer-agent** | Implementation | After planning: implement the approved specification |
| **tester-agent** | Verification | After development: verify against Definition of Done |
| **debug-agent** | Debugging | When tests fail: investigate and propose fixes |

### Specialized Agents

| Agent | Purpose |
|-------|---------|
| **memory-agent** | Maintain and retrieve project memory |
| **mcp-agent** | Design and review MCP tools/resources |
| **orchestrator-feature2** | Coordinate Feature 2 end-to-end |

## Skills

Skills are reusable knowledge modules loaded automatically when relevant:

| Skill | Purpose | When Loaded |
|-------|---------|-------------|
| **build-code-skill** | Backend/frontend conventions | Before implementing any code |
| **spec-generation-skill** | Feature spec template | When BA creates specifications |
| **migration-safety-skill** | Data model evolution | When changing mock data models |
| **create-pr-skill** | Draft PR creation | When user explicitly requests PR creation |
| **review-pr-skill** | PR review process | When reviewing GitHub pull requests |

## Example Workflows

### Full Feature Development

```
User: "Develop this feature: Allow technicians to mark themselves unavailable for specific time ranges"

→ Claude Code routes through:
   1. @ba-agent → creates feature-N-technician-unavailability.md
   2. @architect-agent → records ADR in pipeline/decisions/
   3. @review-agent → design review (Ready/Not ready)
   4. [Human approval checkpoint]
   5. @planning-agent → creates implementation plan
   6. @developer-agent → implements backend + frontend
   7. @tester-agent → verifies against Definition of Done
   8. @review-agent → implementation review (Ship/No-Ship)
```

### Specific Agent Invocation

```
User: "@ba-agent Create a spec for: Real-time job status updates"
User: "@developer-agent Implement feature-3-job-assignment.md"
User: "@tester-agent Verify Feature 2 against its Definition of Done"
User: "@debug-agent Investigate why part reservation fails for duplicate requests"
```

### After Implementation Review

```
User: "Create a draft PR for Feature 2"
→ Claude Code loads create-pr-skill
→ Validates Ship review, CI checks, no duplicates
→ Creates draft PR (requires explicit confirmation)
```

## Workflow State

The workflow maintains state in two files:

- **`pipeline/workflow-state.json`** — Current stage, status, agent handoffs, retry counts, blocking findings
- **`pipeline/token-usage.json`** — Token budget tracking per stage and feature total

Every agent updates these files when stages start, complete, fail, or need human review.

## Memory Integration

The Memory Agent maintains a shared retrieval service:

- **Read:** At task start when prior context may apply (max 3 records, 75 tokens each, 500 token budget)
- **Write:** Only for durable lessons, approved decisions, recurring findings, reusable procedures
- **Storage:** `pipeline/decisions/` for feature decisions; memory service for cross-feature retrieval

See [`pipeline/orchestration.md`](../pipeline/orchestration.md) for complete memory guidelines.

## Token Budget Enforcement

Before each stage, agents read `pipeline/guardrails/token-budget.json` and enforce:

- Per-stage input/output/total limits
- Feature total limit
- Warning thresholds

When limits are reached:
1. Stop current stage and automatic progression
2. Update `workflow-state.json` with `blocked` status
3. Set `nextAgent` to `Human` with specific decision request
4. Require explicit human approval to continue

## Human Checkpoints

The workflow requires human review at:

1. **After design review** — Approve specification and design before implementation
2. **After implementation review** — Approve Ship/No-Ship decision
3. **When blocked** — Resolve material blockers, test failures after 3 retry cycles, or token budget limits

## Relationship to GitHub Copilot Setup

This repository supports both Claude Code and GitHub Copilot:

**Shared (tool-agnostic):**
- `AGENTS.md` — entry point for all tools
- `pipeline/orchestration.md` — workflow definition
- `.github/agents/*.md` — agent role definitions (source of truth)
- `.github/skills/*/SKILL.md` — skill definitions (source of truth)
- `pipeline/features/` — feature specifications
- `pipeline/decisions/` — architecture decisions
- `pipeline/rules/` — project-wide rules

**Claude Code specific:**
- `.claude/agents/` — copies of agent definitions for Claude Code
- `.claude/skills/` — copies of skills for Claude Code
- `CLAUDE.md` — Claude Code guidance

**GitHub Copilot specific:**
- `.github/prompts/` — reusable prompt files
- `.github/copilot-instructions.md` — Copilot guidance

Both tools follow the same workflow and produce the same artifacts; only invocation syntax differs.

## Maintenance

When updating agent definitions or skills:

1. **Update source of truth:** Edit files in `.github/agents/` or `.github/skills/`
2. **Sync to Claude Code:** Copy updated files to `.claude/agents/` or `.claude/skills/`
3. **Test both tools:** Verify workflow works in both Claude Code and GitHub Copilot

## Getting Help

- **Workflow questions:** See [`pipeline/orchestration.md`](../pipeline/orchestration.md)
- **Agent roles:** See individual files in [`.claude/agents/`](./agents/)
- **Skills:** See individual SKILL.md files in [`.claude/skills/`](./skills/)
- **Project overview:** See [`AGENTS.md`](../AGENTS.md) and [`README.md`](../README.md)
