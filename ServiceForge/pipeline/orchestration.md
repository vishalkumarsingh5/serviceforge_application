# The "develop this feature" SDLC

This is the single, tool-agnostic description of how a feature moves from intent to a ship
decision in this repository. Tool-specific instructions point here so the same gates and handoffs
apply in Claude Code, GitHub Copilot, Codex, or a manual workflow.

## The trigger

Anyone — human or agent — can start the workflow with:

> **"Develop this feature: `<intent>`"**

## Workflow

Run the stages in order. The Review Agent has two separate responsibilities: a design review
before planning and implementation, and an implementation review after successful testing.

### 1 — BA Agent: define the feature

- **Role:** `.github/agents/ba-agent.md`
- **Skill:** `.github/skills/spec-generation-skill/SKILL.md`
- **Work:** Turn the intent into one feature specification under `pipeline/features/`, including
  scope, dependencies, acceptance criteria, and a testable Definition of Done. Check existing
  feature specifications and decisions before defining dependencies.
- **Output:** The feature specification.

### 2 — Architect Agent: record technical decisions

- **Role:** `.github/agents/architect-agent.md`
- **Work:** Review the specification, requirements, existing architecture, and relevant decisions.
  Record significant technical choices and risks in the feature ADR under `pipeline/decisions/`.
  Do not implement application code.
- **Output:** An architecture recommendation and the feature ADR.

### 3 — Review Agent: design review

- **Role:** `.github/agents/review-agent.md`
- **Inputs:** The feature specification and requirements, ADR, and relevant project decisions and
  rules.
- **Work:** Challenge assumptions, identify requirement gaps and risks, and decide whether the
  design is ready for planning.
- **Output:** A design review documenting **Ready** or **Not ready**, findings, and open questions.
- **Gate:** Resolve blocking findings and obtain human approval of the specification/design before
  planning and implementation. Do not proceed on unresolved material ambiguity.

### 4 — Planning Agent: plan approved work

- **Role:** `.github/agents/planning-agent.md`
- **Inputs:** The approved specification, ADR, and design-review findings.
- **Work:** Create a dependency-aware implementation plan with owners, risks, and measurable done
  checks. Preserve approved scope and decisions.
- **Output:** The feature implementation plan.

### 5 — Developer Agent: implement the approved scope

- **Role:** `.github/agents/developer-agent.md`
- **Skills:** `.github/skills/build-code-skill/SKILL.md` and, when changing the mock data model,
  `.github/skills/migration-safety-skill/SKILL.md`.
- **Work:** Implement the approved specification and plan, following all applicable
  `pipeline/rules/*.md`. Do not silently expand scope or change approved decisions.
- **Output:** The implementation and any focused tests needed for the planned work.

### 6 — Tester Agent: verify against the specification

- **Role:** `.github/agents/tester-agent.md`
- **Inputs:** The specification's Definition of Done, test plan when available, implementation,
  and relevant testability requirements.
- **Work:** Map requirements to assertions, add tests for testable requirements that lack
  coverage, run the relevant suites, and record exact commands and results. Do not treat
  unsupported or untested requirements as passing.
- **Output:** A validation report with coverage, gaps, test results, and a pass/partial/fail
  conclusion.
- **Gate:** The implementation Review Agent runs only after required verification has passed.

### 7 — Debug Agent: investigate failed verification (conditional)

- **Role:** `.github/agents/debug-agent.md`
- **Trigger:** Tester results show a failure or reproducible defect.
- **Work:** Reproduce and trace the defect, identify affected requirements and business rules, and
  hand a minimal fix recommendation to the Developer. The Debug Agent does not silently change
  requirements or implement a fix unless explicitly asked.
- **Retry limit:** A retry cycle is one Debug investigation, Developer fix, and Tester retest after
  failed verification. The initial Tester run is not a retry cycle. Allow at most **3 automated
  retry cycles**.
- **Loop:** For each cycle, Developer applies the fix, then Tester reruns affected tests and updates
  the validation report. If verification still fails after the third cycle, stop automated work
  and require human review before proceeding. Do not start implementation review while required
  tests are failing or unverified.

### 8 — Review Agent: implementation review and ship decision

- **Role:** `.github/agents/review-agent.md`
- **Checklist:** `.github/instructions/review-checklist.instructions.md`
- **Inputs:** The approved specification and Definition of Done, ADR and design review,
  implementation revision, test plan/results, and Tester validation report.
- **Work:** Apply the implementation review checklist to the tested revision. Record what passed,
  what failed or remains incomplete, what needs human review, blocking and non-blocking findings,
  and the evidence for the final recommendation.
- **Output:** An implementation review report and a **Ship** or **No-Ship** recommendation.
- **Gate:** Recommend Ship only when applicable checklist items pass, required evidence is current,
  and no material blocker remains. Otherwise recommend No-Ship and state the corrective action or
  human decision needed.

### No-Ship resolution

When the implementation review returns **No-Ship**, the Review Agent must update the review report
and `pipeline/workflow-state.json`: set the outcome to No-Ship, status to `blocked`, record blocking
finding IDs, and name the next agent and a specific `nextAction`.

- Route unresolved requirement, scope, design, or policy decisions to **Human**. If the human
  approves a specification or decision change, send it through the appropriate BA/Architect
  artifact update before implementation resumes.
- Route a reproducible verification failure to **Debug Agent**, then follow the existing
  Debug → Developer → Tester retry loop. Route a known implementation gap in approved scope to
  **Developer Agent**, followed by **Tester Agent** verification. Route missing or stale test
  evidence without a known defect to **Tester Agent**.
- After the blockers are resolved, the Tester updates validation evidence and the Review Agent
  reviews the corrected, tested revision again. Keep the workflow blocked until that review is
  complete. No-Ship does not automatically approve a fix, change scope, create a PR, or authorize
  shipping.

The repository's pre-tool secrets-scanning hook applies when writing review artifacts. Do not put
secret values in specifications, test reports, or review reports.

## Shared project memory

Treat project memory as a shared, cross-agent retrieval service, not as the source of truth or a
copy of conversation history. The Memory Agent maintains it; any workflow agent may retrieve
relevant knowledge.

- **Read memory** at task start when prior project or feature context may apply, and just in time
  before a design, implementation, debugging, or review decision that may depend on earlier work.
  Retrieve at most 3 relevant records per stage, each no more than 75 estimated tokens, within the
  500-token task budget. Prioritize confirmed applicable decisions/rules, reusable lessons and
  procedures, then recurring review findings. Verify each against current canonical files;
  superseded or conflicting memory is not authoritative.
- **Write memory only when a workflow event produces an eligible result:** a durable lesson
  confirmed by resolution or verification; an approved decision recorded in its canonical
  artifact; a review finding that recurs across reviews or changes; or a procedure successfully
  verified and reusable in other work. First update the canonical artifact, then ask the Memory
  Agent to store a concise, source-linked summary. Label its type and status; never store an
  unapproved decision as confirmed.
- **Keep only:** Durable lessons, approved decisions, recurring review findings, and reusable
  procedures. A workflow event by itself is not a memory candidate.
- **Do not keep:** Temporary stage/status, retry counts, next-agent assignments, transient
  blockers or open questions, full reports, logs, prompts, responses, or details already captured
  in canonical artifacts. Track current workflow status in `pipeline/workflow-state.json` and
  keep full evidence in the relevant report. Never store secrets.
- **Archive:** Superseded decisions, invalidated source-linked facts, and feature-specific
  findings or lessons at feature close unless they remain reusable. Do not expire durable
  decisions by age alone; recheck their source when retrieved. The current memory tooling lacks a
  dedicated archive command, so report required maintenance and do not claim an entry was archived
  unless the store was updated.

Memory retrieval and maintenance are best-effort: the implementation has known limitations in
source validation, metadata updates, token estimation, and concurrent writes (see
`pipeline/decisions/memory-audit-report.md`). Verify successful reads and writes; serialize writes
through the Memory Agent to avoid lost updates. If memory is unavailable or cannot be verified,
continue from canonical project artifacts and report the limitation rather than assuming memory
was updated.

## Workflow state tracking

Every agent participating in an SDLC or optional shipping stage must update
`pipeline/workflow-state.json` when the stage starts and whenever it completes, fails, or needs
human review. Keep it as a compact status record; put evidence and detailed findings in the
stage's existing report.

- Set `current_stage`, `status`, and `lastAgent` for the stage being handled.
- On completion, set `status` to `completed` and `nextAgent` to the next responsible agent or
  workflow role. On failure, use `failed` or `blocked` as appropriate and record the next action.
- If human review is required, set `status` to `blocked`, set `nextAgent` to `Human`, and state
  the decision needed in `nextAction`.
- Track blocking finding IDs in `failureIds`; keep `failureReason` brief. Clear or remove findings
  when resolved, and update the status and next action accordingly.
- Increment `retryCount` for each completed automated Debug → Developer → Tester retry cycle, not
  for the initial Tester run. Do not exceed `maxRetries` (3). After the limit, set the state to
  blocked and route `nextAgent` to `Human`.
- Keep `lastVerifiedAt` current when verification or review evidence is updated. Do not copy
  detailed test output or review content already recorded in reports into the state file.
- Keep token usage separate in `pipeline/token-usage.json`; do not add token metrics to the
  workflow state.

### Token-budget enforcement

Before each stage, read `pipeline/guardrails/token-budget.json` and apply that stage's input,
output, and total limits. Track each stage invocation (including retries) in
`pipeline/token-usage.json`; update the tracked total from recorded invocation totals. Use provider
usage metadata when available, otherwise a consistent estimate. Unknown historical usage is a
warning, not a workflow block: establish a tracking baseline before the next stage, keep lifetime
`featureTotalTokens` unknown, and enforce the feature cap against tracked usage from the baseline.
Record input, output, and total tokens for every future stage invocation. If a future stage remains
unmeasurable after applying the consistent estimator, pause automatic progression before starting
another stage and resolve its usage record.

- At the configured warning threshold, narrow context and summarize progress without skipping
  required work.
- If any stage limit or the feature total limit is reached or exceeded, stop the current stage and
  all automatic progression. Record the invocation and concise summary in `token-usage.json`.
- Update `workflow-state.json`: keep the current stage, set `status` to `blocked`, set `lastAgent`
  to the agent that reached the limit, set `nextAgent` to `Human`, add
  `TOKEN-STAGE-BUDGET` or `TOKEN-FEATURE-BUDGET` to `failureIds`, and describe the limit and
  requested decision in `failureReason` and `nextAction`.
- Continue only after explicit human approval to re-scope or authorize a budget change. Record the
  approved change in `token-budget.json` before resuming. Never increase a limit or resume
  automatically.

Record estimated input, output, and total tokens for each invocation, with a short summary only.
Total equals input plus output. Never store full prompts, responses, or transcripts.

Example `stageRuns` entry in `pipeline/token-usage.json`:

```json
"stageRuns": [
  {
    "stage": "developer",
    "attempt": 1,
    "estimatedInputTokens": 12000,
    "estimatedOutputTokens": 2500,
    "totalTokens": 14500,
    "summary": "Implemented the approved reservation changes."
  }
]
```

## Optional: user-invoked draft PR workflow

After implementation review, a user may explicitly invoke
`.github/skills/create-pr-skill/SKILL.md` to prepare and, after presenting the full request and
receiving explicit confirmation, create a draft PR. This is not an automatic SDLC stage. The skill
requires a current **Ship** review and matching test evidence, creates draft PRs only, and never
approves or merges. If the GitHub creation capability is unavailable, it returns the prepared
request without claiming that a PR was created. The prepare-only
`.github/prompts/prepare-draft-pr.prompt.md` remains available when the user only wants the request
prepared.

GitHub MCP capabilities vary by environment. In the current environment, no supported draft-PR
creation operation or branch-protection/ruleset read operation is exposed. PR creation therefore
uses the skill's copy-ready manual handoff, and required CI policy must be verified by a repository
owner/admin. Do not treat either limitation as successful automated verification. The skill also
requires a manual secret-content check because the repository pre-tool secrets hook does not scan
GitHub MCP request payloads.

## Safe recovery

Stop and surface the issue to a human rather than guessing when a specification lacks a testable
Definition of Done, architecture or design review has unresolved blockers, approved scope conflicts,
required tests cannot be run, required review evidence is missing, or verification still fails
after 3 automated Debug → Developer → Tester retry cycles. Do not start a fourth automated cycle,
silently skip a stage, or convert missing evidence into a pass; obtain human review before any
further work.

## Human checkpoints

- Review and approve the specification and design before planning and implementation.
- Resolve any material design, test-plan, or implementation-review blockers before proceeding.
- The final Ship/No-Ship recommendation must be supported by the implementation review evidence.

## Running this in each tool

- **Claude Code:** Follow the role definitions and skills in `.github/agents/` and
  `.github/skills/` in the order above.
- **GitHub Copilot:** Use the available agent definitions and prompt files under `.github/` and
  preserve the same handoffs and review gates.
- **Codex / any `AGENTS.md`-reading CLI agent:** `AGENTS.md` points here. Read the relevant role
  definitions under `.github/agents/` as plain Markdown and follow this workflow.
- **Manual workflow:** The role definitions under `.github/agents/` describe each handoff; complete
  the stages in order and retain their outputs.
