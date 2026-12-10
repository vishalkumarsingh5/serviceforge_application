# Multi-Tool AI Agent Configuration

This repository is configured to work with multiple AI coding tools while maintaining a single source of truth for the workflow, agent roles, and skills.

## Supported Tools

- **Claude Code** (Anthropic)
- **GitHub Copilot** (Microsoft)
- **Codex CLI** or any AGENTS.md-aware agent

## Architecture

### Single Source of Truth

All tools follow the same workflow and agent definitions:

```
AGENTS.md                          # Entry point for all tools
├── pipeline/orchestration.md      # Tool-agnostic workflow (SDLC)
├── .github/agents/*.md            # Agent role definitions (source of truth)
├── .github/skills/*/SKILL.md      # Skill definitions (source of truth)
└── pipeline/
    ├── features/                  # Feature specifications
    ├── decisions/                 # Architecture decisions
    └── rules/                     # Project-wide rules
```

### Tool-Specific Configurations

Each tool has its own directory with tool-specific wiring:

```
.claude/                           # Claude Code configuration
├── README.md                      # Claude Code guide
├── agents/                        # Copies of .github/agents/
├── skills/                        # Copies of .github/skills/
└── sync-from-github.ps1           # Sync script

.github/                           # GitHub Copilot configuration
├── copilot-instructions.md        # Copilot guide
├── agents/                        # Agent definitions (source)
├── skills/                        # Skill definitions (source)
└── prompts/                       # Reusable prompt files
```

## Workflow

All tools implement the same SDLC pipeline:

```
Feature Intent
    ↓
BA Agent → Specification
    ↓
Architect Agent → ADR
    ↓
Review Agent → Design Review (Ready/Not ready)
    ↓
[Human Approval Checkpoint]
    ↓
Planning Agent → Implementation Plan
    ↓
Developer Agent → Implementation
    ↓
Tester Agent → Verification
    ↓ (if tests fail, max 3 cycles)
Debug Agent → Fix → Developer → Tester
    ↓
Review Agent → Implementation Review (Ship/No-Ship)
    ↓
[Human Approval Checkpoint]
    ↓
(Optional) Create Draft PR
```

## Agent Roles

All tools use the same agent roles:

| Agent | Responsibility |
|-------|----------------|
| **BA Agent** | Create feature specifications |
| **Architect Agent** | Record technical decisions and identify risks |
| **Review Agent** | Perform design and implementation reviews |
| **Planning Agent** | Create implementation plans |
| **Developer Agent** | Implement approved specifications |
| **Tester Agent** | Verify against Definition of Done |
| **Debug Agent** | Investigate and fix defects |
| **Memory Agent** | Maintain project memory |
| **MCP Agent** | Design MCP tools/resources |

## Skills

All tools use the same skills:

| Skill | Purpose |
|-------|---------|
| **build-code-skill** | Backend/frontend coding conventions |
| **spec-generation-skill** | Feature specification template |
| **migration-safety-skill** | Data model evolution safety |
| **create-pr-skill** | Draft PR creation process |
| **review-pr-skill** | PR review process |

## Tool-Specific Invocation

### Claude Code

```
# Full workflow
"Develop this feature: <intent>"

# Specific agents
"@ba-agent Create a spec for: <intent>"
"@developer-agent Implement feature-3-job-assignment.md"
"@tester-agent Verify Feature 2"
"@debug-agent Investigate reservation failure"
```

### GitHub Copilot

```
# Full workflow
"Develop this feature: <intent>"

# Specific agents (via prompts)
Use slash commands or reference .github/prompts/ files
```

### Codex CLI

```
# Read AGENTS.md, then pipeline/orchestration.md
# Follow agent definitions in .github/agents/ as plain Markdown
```

## Maintenance

### Updating Agent Definitions

1. **Edit source:** Update files in `.github/agents/`
2. **Sync to Claude:** Run `.claude/sync-from-github.ps1`
3. **Test both tools:** Verify in Claude Code and GitHub Copilot

### Updating Skills

1. **Edit source:** Update files in `.github/skills/`
2. **Sync to Claude:** Run `.claude/sync-from-github.ps1`
3. **Test both tools:** Verify in Claude Code and GitHub Copilot

### Sync Script

```powershell
# From repository root
.\.claude\sync-from-github.ps1
```

This copies all agents and skills from `.github/` to `.claude/`.

## Workflow State

Both tools maintain the same state files:

- **`pipeline/workflow-state.json`** — Current stage, status, agent handoffs, retry counts
- **`pipeline/token-usage.json`** — Token budget tracking
- **`pipeline/features/feature-N-*.md`** — Feature specifications
- **`pipeline/decisions/feature-N-decisions.md`** — Architecture decisions

## Memory Integration

Both tools use the same memory architecture:

- **Storage:** `pipeline/decisions/` for feature decisions
- **Service:** Memory Agent for cross-feature retrieval
- **Budget:** 500 tokens per task, max 3 records, 75 tokens each
- **Content:** Durable lessons, approved decisions, recurring findings, reusable procedures

## Token Budget

Both tools enforce the same token budgets:

- **Per-stage limits:** Input, output, and total tokens
- **Feature total limit:** Cumulative across all stages
- **Warning threshold:** Narrow context before limit
- **Enforcement:** Stop and require human approval when limit reached

See `pipeline/guardrails/token-budget.json` for current limits.

## Human Checkpoints

Both tools require human review at:

1. **After design review** — Approve specification and design
2. **After implementation review** — Approve Ship/No-Ship decision
3. **When blocked** — Resolve blockers, test failures (after 3 cycles), or token limits

## Benefits of Multi-Tool Support

### Consistency
- Same workflow regardless of tool
- Same artifacts produced
- Same quality gates enforced

### Flexibility
- Choose tool based on context (IDE, CLI, web)
- Switch tools mid-project without losing context
- Team members can use different tools

### Maintainability
- Single source of truth for workflow
- Update once, sync to all tools
- Clear separation of tool-agnostic vs tool-specific

## Getting Started

### With Claude Code
1. Read [`CLAUDE.md`](CLAUDE.md)
2. Review [`.claude/README.md`](.claude/README.md)
3. Start with: `"Develop this feature: <intent>"`

### With GitHub Copilot
1. Read [`.github/copilot-instructions.md`](.github/copilot-instructions.md)
2. Review agent definitions in [`.github/agents/`](.github/agents/)
3. Start with: `"Develop this feature: <intent>"`

### With Codex CLI
1. Read [`AGENTS.md`](AGENTS.md)
2. Read [`pipeline/orchestration.md`](pipeline/orchestration.md)
3. Follow agent definitions in [`.github/agents/`](.github/agents/)

## Questions?

- **Workflow:** See [`pipeline/orchestration.md`](pipeline/orchestration.md)
- **Agent roles:** See [`.github/agents/`](.github/agents/)
- **Skills:** See [`.github/skills/`](.github/skills/)
- **Project overview:** See [`README.md`](README.md)
