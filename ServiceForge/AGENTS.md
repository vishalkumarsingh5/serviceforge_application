# AGENTS.md — ServiceForge

This file is the entry point any coding agent (Claude Code, GitHub Copilot, Codex CLI, or equivalent) should read first when working in this repository. It is intentionally tool-agnostic — every tool-specific file in this repo (`.claude/`, `.github/`) points back to it and to `pipeline/orchestration.md`.

## What this repo is

**ServiceForge** is a Field Service Management platform: work orders, technician scheduling, parts inventory, a customer portal, SLA tracking, mobile dispatch. This boilerplate ships with **Feature 1 — Technician Availability Calendar** already built, as the worked reference for everything built on top of it.

- **Backend:** Java 17, Spring Boot 3, in-memory mock data (no real database — this is a training boilerplate, not a production system).
- **Frontend:** Angular, calling the backend REST API, mock data end to end.

## How to run it

```bash
# Backend (from /backend)
mvn spring-boot:run          # serves http://localhost:8080

# Frontend (from /frontend)
npm install
npm start                    # serves http://localhost:4200
```

## The one rule every agent follows here

**"Develop this feature" is a standing instruction, not a one-off prompt.** Whenever anyone (human or agent) says "develop this feature: <intent>", the work must follow **[`pipeline/orchestration.md`](pipeline/orchestration.md)**: BA → Architect → design Review → Planning → Developer → Tester → implementation Review, with at most 3 automated Debug → Developer → Tester retry cycles for failures. Require human review before proceeding if verification still fails after the third cycle. The Review Agent performs both distinct reviews. Do not skip workflow stages or either review gate.

**When implementation review returns Ship:** The Review Agent automatically commits approved changes, pushes the branch, creates a draft pull request, and reviews the PR. This automation is **mandatory** and **enforced** (see `pipeline/guardrails/automated-shipping-workflow.md`). The workflow never creates a PR when review outcome is No-Ship, and never merges automatically — human approval is required for all merges.

## Where things live

| What | Where |
|---|---|
| The orchestration pipeline (tool-agnostic, read this first) | `pipeline/orchestration.md` |
| Agent role definitions (BA / Architect / Review / Planning / Developer / Tester / Debug / Memory) | `.github/agents/*.md` — readable as-is by any tool |
| Skills (reusable how-to knowledge) | `.github/skills` |
| Feature specifications (one file per feature — see the [feature-spec convention](pipeline/features/feature-1-technician-availability.md)) | `pipeline/features/feature-N-<slug>.md` |
| Decisions made while building a feature (what later features must remember) | `pipeline/decisions/feature-N-decisions.md` |
| Project-wide rules | added under `pipeline/rules/` as they're written — none exist yet; the first one gets created the first time a shipped bug needs a standing rule against recurring |
| Workflow tracking (per feature) | `pipeline/featureN-pipeline.json` — unified tracking file per feature |
| Retry policy and enforcement | `pipeline/guardrails/retry-policy.md` |
| Memory classification system | `pipeline/guardrails/memory-classification-guide.md` |
| Automated shipping workflow | `pipeline/guardrails/automated-shipping-workflow.md` |

## Workflow Tracking

Each feature has a dedicated pipeline JSON file (for example, `feature2-pipeline.json`) that tracks:
- Feature metadata and current status
- All workflow stages with evidence
- Retry tracking with independent counters for each retry type
- Review findings (blocking only)
- **Release tracking:** commit SHA, push status, PR number/URL (populated by automated shipping workflow)

See `pipeline/PIPELINE-TRACKING-MIGRATION.md` for schema details and migration guide.

## Automated Shipping Workflow

When implementation review returns **Ship**, the Review Agent automatically:
1. **Commits** all approved changes with standardized message
2. **Pushes** branch to remote with force-with-lease
3. **Creates** draft pull request with complete description
4. **Reviews** the created PR and posts findings as a GitHub comment
5. **Updates** pipeline tracking with commit SHA, push status, PR details, and review status

**Enforcement:**
- Automation is **mandatory** when review outcome is Ship
- Automation **never runs** when review outcome is No-Ship
- Each step is **idempotent** (checks pipeline tracking, skips if already done)
- **Duplicate prevention:** checks before commit/push/PR creation
- **Draft PRs only** — never merges automatically, human approval required
- **PR review is informational** — does not block workflow, PR remains draft regardless of review outcome
- **Error recovery:** pipeline tracking preserves state on partial failure

See `pipeline/guardrails/automated-shipping-workflow.md` for complete workflow and error handling.

## Memory Architecture

ServiceForge uses a three-tier memory classification system based on cognitive science principles:

- **Semantic memory** (30% budget, 150 tokens): Timeless facts, business rules, architectural decisions — highest priority
- **Episodic memory** (40% budget, 200 tokens): Time-bound events, verified defect causes, test outcomes — context-dependent
- **Procedural memory** (30% budget, 150 tokens): How-to knowledge, verified procedures, step-by-step guidance — task-dependent

**Retrieval priority order:** Semantic → Episodic → Procedural  
**Total budget:** 500 tokens per task, max 3 records per type

See `pipeline/decisions/feature-2-memory-architecture.md` for complete architecture and `pipeline/guardrails/memory-classification-guide.md` for detailed classification rules.

## Retry Enforcement

All retry types have hard limits enforced through pipeline tracking:

- **Design review retry:** Max 3 cycles (Architect → Review → Architect)
- **Debug loop retry:** Max 3 cycles (Debug → Developer → Tester)
- **Implementation review retry:** Max 3 cycles (Review → Developer → Tester → Review)

Agents must check retry count BEFORE starting a cycle and increment AFTER completing it. Human escalation is required when limits are reached.

See `pipeline/guardrails/retry-policy.md` for complete enforcement rules.

## Coding conventions

- **Backend (Java/Spring Boot):** package-by-layer (`model`, `data`, `service`, `controller`, `dto`); constructor injection, no field injection; REST endpoints return `ResponseEntity<T>`; validation errors return `400` with an `ApiError` body; not-found returns `404` with an `ApiError` body.
- **Frontend (Angular):** one component per screen area under `src/app/`; HTTP calls isolated in `services/`; no business logic in components — components render and delegate.
- **Both:** no real database, no external services — mock/in-memory data only, seeded at startup. Do not introduce a database dependency without an explicit decision recorded in `pipeline/decisions/`.

## Cross-tool notes

This repository is configured for multiple AI coding tools:

- **Claude Code:** See [`CLAUDE.md`](CLAUDE.md) — imports this file and adds Claude-specific agent/skill wiring. Agent definitions in [`.claude/agents/`](.claude/agents/), skills in [`.claude/skills/`](.claude/skills/).
- **GitHub Copilot:** See [`.github/copilot-instructions.md`](.github/copilot-instructions.md) and reusable prompt files in [`.github/prompts/`](.github/prompts/). Agent definitions in [`.github/agents/`](.github/agents/), skills in [`.github/skills/`](.github/skills/).
- **Codex / any AGENTS.md-aware CLI agent:** You're already reading the right file. Go to [`pipeline/orchestration.md`](pipeline/orchestration.md) next, then read agent definitions from [`.github/agents/`](.github/agents/) as plain Markdown.

All tools follow the same workflow defined in [`pipeline/orchestration.md`](pipeline/orchestration.md) and produce the same artifacts under `pipeline/`. Only invocation syntax and tool-specific optimizations differ.
