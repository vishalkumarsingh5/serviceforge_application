# Feature 2 Memory Architecture — Parts Reservation

## Memory types

- **Semantic:** stable facts and business rules, such as all-or-nothing reservations and the
  45-minute technician travel buffer.
- **Procedural:** how to reserve parts safely, run tests, and hand off work between agents.
- **Episodic:** durable lessons confirmed by implementation or testing, including verified defect
  causes and corrective guidance. Keep full outcomes in their feature reports.
- **Working:** temporary task context, current files, open questions, and in-progress decisions;
  keep this only in the active task context or workflow state, not persistent shared memory.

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

- Store durable requirements in `pipeline/features/` and `pipeline/feature-2-requirements.md`.
- Store accepted decisions in `pipeline/decisions/`.
- Store reusable implementation rules in `pipeline/rules/`.
- Store complete test outcomes, review findings, and feature handoffs with the relevant feature
  artifacts. Shared memory may hold only concise, source-linked reusable summaries.

An event becomes a memory candidate only when it produces one of the retained knowledge types:
confirm lessons through resolution or verification, record decisions only after approval, retain
review findings only when they recur across reviews or changes, and retain procedures only after
successful verification and when they are reusable. Non-recurring findings stay in their review
reports.

## Injection and retrieval

- Retrieve at most **3 memory records per workflow stage**, and keep each summary to **75 estimated
  tokens or fewer**. Keep the total injected memory under **500 estimated tokens per task**; use
  fewer records if needed to stay within the task budget.
- Prioritize, in order: confirmed and currently applicable decisions/rules; relevant reusable
  lessons and verified procedures; and recurring review findings. Exclude superseded records. Do
  not store proposed decisions; if legacy proposed records are retrieved, label them as unapproved
  and verify their status against the canonical source.
- Select the smallest relevant entries, verify them against current canonical files, and summarize
  durable outcomes with source links. Do not inject entire histories or unrelated memories.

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
