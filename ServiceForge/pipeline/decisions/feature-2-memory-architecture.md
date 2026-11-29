# Feature 2 Memory Architecture — Parts Reservation

## Memory types

- **Semantic:** stable facts and business rules, such as all-or-nothing reservations and the
  45-minute technician travel buffer.
- **Procedural:** how to reserve parts safely, run tests, and hand off work between agents.
- **Episodic:** outcomes of specific implementation, review, and test runs, including resolved
  defects.
- **Working:** temporary task context, current files, open questions, and in-progress decisions.

## Namespace

Scope memory by `repo:branch:env` (for example,
`serviceforge:feature-2-parts-reservation:dev`). Never treat memory from another repository,
branch, or environment as authoritative without checking it against current files.

## Retain vs. discard

- **Retain:** confirmed business rules, accepted ADRs, tested implementation guidance, important
  failure causes, and unresolved blockers with owners.
- **Discard:** stale assumptions, duplicate notes, transient logs, and working context after the
  task ends or the relevant decision is recorded.
- Mark facts as confirmed, proposed, or superseded; update or remove superseded facts.

## Storage locations

- Store durable requirements in `pipeline/features/` and `pipeline/feature-2-requirements.md`.
- Store accepted decisions in `pipeline/decisions/`.
- Store reusable implementation rules in `pipeline/rules/`.
- Store test outcomes and feature-specific handoffs with the relevant feature artifacts; keep
  temporary working memory in the active task context, not in application code.

## Injection and retrieval

- Limit injected memory to **500 tokens** per task. Prioritize the current requirement, applicable
  business rules, accepted decisions, and active blockers.
- Retrieve additional details just in time: search memory only when needed for the current task,
  load the smallest relevant entry, and verify it against the current spec/ADR.
- Do not inject entire histories or unrelated feature memories. Summarize durable outcomes and link
  to their source files.
