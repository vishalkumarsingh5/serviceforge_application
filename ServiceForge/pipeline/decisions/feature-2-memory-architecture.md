# Feature 2 Memory Architecture — Parts Reservation

## Memory Classification System

ServiceForge uses a three-tier memory classification based on cognitive science principles. Each
type has distinct characteristics, creation rules, and retrieval priorities.

### Memory Types

#### 1. Semantic Memory
**Stable facts, business rules, domain knowledge, and conceptual relationships.**

- **Characteristics:** Timeless, declarative, reusable, stable
- **Examples:** Business rules, domain constraints, system invariants, architectural principles
- **Creation:** ADR approval, requirement establishment, design review
- **Storage:** `pipeline/decisions/`, `pipeline/rules/`, memory store summary
- **Priority:** HIGHEST — Always retrieve first
- **Budget:** Up to 150 tokens per stage (30% of 500-token budget)

#### 2. Episodic Memory
**Specific events, experiences, and outcomes from project history.**

- **Characteristics:** Time-bound, contextual, experiential, verifiable
- **Examples:** Verified defect causes, test outcomes, recurring review findings, implementation lessons
- **Creation:** Debug verification, test confirmation, recurring findings, resolution lessons
- **Storage:** Feature reports, memory store summary
- **Priority:** MEDIUM — Retrieve when context matches
- **Budget:** Up to 200 tokens per stage (40% of 500-token budget)

#### 3. Procedural Memory
**How-to knowledge, verified procedures, workflows, and step-by-step guidance.**

- **Characteristics:** Action-oriented, sequential, verified, reusable
- **Examples:** Implementation procedures, testing procedures, debugging approaches, review checklists
- **Creation:** Successful implementation, verified testing, effective debugging, standard procedures
- **Storage:** Agent definitions, skills, memory store summary
- **Priority:** MEDIUM — Retrieve when task type matches
- **Budget:** Up to 150 tokens per stage (30% of 500-token budget)

#### 4. Working Memory
**Temporary task context, current files, open questions, and in-progress decisions.**

- **Characteristics:** Transient, task-specific, not persistent
- **Storage:** Active task context, workflow state only
- **Not stored in shared memory**

## Namespace

Scope memory by `repo:branch:env` (for example,
`serviceforge:feature-2-parts-reservation:dev`). Never treat memory from another repository,
branch, or environment as authoritative without checking it against current files.

## Retain vs. discard

- **Retain:** durable lessons, approved decisions, recurring review findings, and verified
  procedures reusable in other work.
- **Discard:** stale assumptions, duplicates, temporary workflow status or blockers, open
  questions, transient logs, full reports, and completed working context.
- Mark facts as confirmed, proposed, or superseded; update or remove superseded facts.

## Storage locations

- **Semantic memory:** Store durable requirements in `pipeline/features/` and
  `pipeline/feature-2-requirements.md`. Store accepted decisions in `pipeline/decisions/`. Store
  reusable implementation rules in `pipeline/rules/`.
- **Episodic memory:** Store complete test outcomes, review findings, and feature handoffs with
  the relevant feature artifacts. Shared memory may hold only concise, source-linked reusable
  summaries.
- **Procedural memory:** Store agent-specific procedures in agent definitions (`.github/agents/`).
  Store cross-agent procedures in skills (`.github/skills/`). Shared memory may hold concise
  summaries.

An event becomes a memory candidate only when it produces one of the retained knowledge types:
confirm lessons through resolution or verification, record decisions only after approval, retain
review findings only when they recur across reviews or changes, and retain procedures only after
successful verification and when they are reusable. Non-recurring findings stay in their review
reports.

## Injection and retrieval

- Retrieve at most **3 memory records per type per workflow stage** (max 9 total, but constrained
  by token budget). Keep each summary to **75 estimated tokens or fewer** for episodic memory,
  **50 tokens or fewer** for semantic and procedural memory.
- Keep the total injected memory under **500 estimated tokens per task**; use fewer records if
  needed to stay within the task budget.
- **Retrieval priority order:**
  1. **Semantic memory** (up to 150 tokens) — Always retrieve applicable business rules and
     architectural decisions first
  2. **Episodic memory** (up to 200 tokens) — Retrieve when context matches (similar feature,
     similar issue)
  3. **Procedural memory** (up to 150 tokens) — Retrieve when task type matches procedure domain
- Prioritize confirmed and currently applicable decisions/rules; relevant reusable lessons and
  verified procedures; and recurring review findings. Exclude superseded records. Do not store
  proposed decisions; if legacy proposed records are retrieved, label them as unapproved and
  verify their status against the canonical source.
- Select the smallest relevant entries, verify them against current canonical files, and summarize
  durable outcomes with source links. Do not inject entire histories or unrelated memories.

## Memory metadata schema

Every memory entry must include:

```json
{
  "id": "unique-identifier",
  "namespace": "repo:branch:env",
  "type": "semantic | episodic | procedural",
  "status": "confirmed | proposed | superseded",
  "retain": true | false,
  "text": "The memory content (concise summary)",
  "provenance": {
    "source": "file path(s) or canonical location",
    "capturedAt": "ISO 8601 timestamp",
    "method": "how this was verified or established",
    "verifiedBy": "agent or human who verified (optional)"
  },
  "applicability": {
    "features": ["feature-N", "feature-M"],
    "stages": ["developer", "tester", "review"],
    "contexts": ["reservation", "validation", "concurrency"]
  },
  "relationships": {
    "supersedes": ["memory-id-1"],
    "relatedTo": ["memory-id-2", "memory-id-3"]
  }
}
```

## Archival and retention

- Archive a decision or rule when it is superseded, its source is no longer valid, or it no longer
  applies to the project. Preserve the current canonical source and mark the old memory superseded.
- Reassess feature-specific lessons and review findings at feature close. Archive them unless they
  remain useful across future work; retain only a short reusable summary when they do.
- Do not archive durable decisions solely because they are old. Recheck their source whenever
  retrieved, and archive if it has changed or the decision has been replaced.
- The current memory tooling has no dedicated archive/status-update command. Do not claim an
  archive is complete unless the store was actually updated; flag required maintenance and ignore
  stale entries after checking their canonical sources.

## Complete classification guide

See `pipeline/guardrails/memory-classification-guide.md` for:
- Detailed characteristics of each memory type
- Creation rules and checklists
- Retrieval rules and ranking
- Agent-specific responsibilities
- Concrete examples for each type
- Lifecycle management and status transitions
