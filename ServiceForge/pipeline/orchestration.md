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
- **Retry limit:** If design review returns **Not ready**, route to BA Agent (requirement gaps) or
  Architect Agent (technical concerns) for remediation, then re-review. Allow at most **3 design
  review retry cycles**. Track in `workflow-state.json` field `designReviewRetryCount`. After the
  third **Not ready** result, stop automated work and require human review before proceeding.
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
  failed verification. The initial Tester run is not a retry cycle. Allow at most **3 debug loop
  retry cycles**. Track in `workflow-state.json` field `debugLoopRetryCount`. After the third
  cycle, if verification still fails, stop automated work and require human review before
  proceeding.
- **Loop:** For each cycle, Developer applies the fix, then Tester reruns affected tests and updates
  the validation report. Before starting each cycle, check `debugLoopRetryCount` against
  `maxRetries` (3). If limit reached, set workflow status to `blocked`, add failure ID
  `RETRY-LIMIT-DEBUG`, set `nextAgent` to `Human`, and stop. Do not start implementation review
  while required tests are failing or unverified.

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

### Ship outcome: automated shipping workflow

When the implementation review returns **Ship**, the Review Agent must execute the automated
shipping workflow per `pipeline/guardrails/automated-shipping-workflow.md`. This automation is
**mandatory**, not optional.

**Automated steps (executed immediately after Ship decision):**
1. **Commit approved changes** — Stage all changes, create standardized commit, record SHA in
   pipeline tracking
2. **Push branch to remote** — Push with force-with-lease, record push status in pipeline tracking
3. **Create draft pull request** — Search for duplicates, create draft PR if none exists, record
   PR number and URL in pipeline tracking
4. **Verify and report** — Confirm all automation steps completed, update pipeline tracking with
   final status

**Enforcement:**
- Each step checks pipeline tracking for idempotency (skip if already done)
- Any failure blocks automation, adds specific finding, requires human fix
- Duplicate prevention: check before commit/push/PR creation
- Never merge automatically — draft PRs only, human approval required

**Pipeline tracking:** The `release` section records commit SHA, push status, and PR details. See
`pipeline/PIPELINE-TRACKING-MIGRATION.md` for schema.

**Error recovery:** If automation fails partway through (e.g., commit succeeded but push failed),
pipeline tracking preserves state. Human fixes the issue, Review Agent resumes from failed step
(idempotent).

### 9 — Review Agent: pull request review (post-automation)

- **Role:** `.github/agents/review-agent.md`
- **Skill:** `.github/skills/review-pr-skill/SKILL.md`
- **Trigger:** Automated shipping workflow completed successfully (draft PR created)
- **Inputs:** The created draft PR (number and URL from pipeline tracking), PR metadata, diff,
  commit history, CI/CD status checks
- **Work:** Load and follow `.github/skills/review-pr-skill/SKILL.md` to inspect the PR. Review
  the diff against the approved specification, verify commit message follows standards, check that
  all required files are included, confirm CI checks are passing or in progress, and validate PR
  description completeness.
- **Output:** A PR review report with actionable findings and one of three recommendations:
  - **Approve** — PR is ready for human merge approval
  - **Request changes** — Blocking issues found, requires fixes before merge
  - **Comment** — Non-blocking suggestions or observations
- **Action:** Post the review findings as a GitHub PR comment using the appropriate GitHub API tool.
  Do not merge the PR — human approval is always required.
- **Gate:** This review is informational and does not block the workflow. The PR remains in draft
  state awaiting human review and merge approval regardless of the PR review outcome.

### No-Ship resolution

When the implementation review returns **No-Ship**, the Review Agent must update the review report
and pipeline tracking file: set the outcome to No-Ship, status to `blocked`, record blocking
finding IDs, and name the next agent and a specific `nextAction`. **Do NOT execute the automated
shipping workflow** when outcome is No-Ship.

**Retry enforcement:** Before routing remediation, check `retry_tracking.implementation_review_retry_count`
against max (3). If the limit is reached, set `status` to `blocked`, add failure ID
`RETRY-LIMIT-REVIEW`, set next action to `Human`, and stop. Do not proceed with automated
remediation after the third **No-Ship** result.

**Routing (when under retry limit):**
- Route unresolved requirement, scope, design, or policy decisions to **Human**. If the human
  approves a specification or decision change, send it through the appropriate BA/Architect
  artifact update before implementation resumes.
- Route a reproducible verification failure to **Debug Agent**, then follow the existing
  Debug → Developer → Tester retry loop (subject to its own retry limit). Route a known
  implementation gap in approved scope to **Developer Agent**, followed by **Tester Agent**
  verification. Route missing or stale test evidence without a known defect to **Tester Agent**.
- After the blockers are resolved, the Tester updates validation evidence and the Review Agent
  reviews the corrected, tested revision again. Increment `retry_tracking.implementation_review_retry_count`
  after each re-review completes. Keep the workflow blocked until that review is complete. No-Ship
  does not automatically approve a fix, change scope, create a PR, or authorize shipping.

The repository's pre-tool secrets-scanning hook applies when writing review artifacts. Do not put
secret values in specifications, test reports, or review reports.

## Shared project memory

Treat project memory as a shared, cross-agent retrieval service, not as the source of truth or a
copy of conversation history. The Memory Agent maintains it; any workflow agent may retrieve
relevant knowledge.

ServiceForge uses a three-tier memory classification system: **semantic** (stable facts and
business rules), **episodic** (specific events and outcomes), and **procedural** (how-to
knowledge). Each type has distinct creation rules, retrieval priorities, and token budgets. See
`pipeline/guardrails/memory-classification-guide.md` for complete details.

### Memory Type Selection Guide

**When to create semantic memory:**
- Approved business rules or domain constraints
- Architectural decisions recorded in ADRs
- System invariants or design principles
- Timeless facts that apply across features

**When to create episodic memory:**
- Verified defect causes with resolution lessons
- Test outcomes that reveal durable insights
- Recurring review findings (3+ occurrences)
- Implementation lessons from specific events

**When to create procedural memory:**
- Successfully verified implementation procedures
- Effective debugging or testing approaches
- Standard review checklists or workflows
- Reusable step-by-step guidance

### Memory Operations

- **Read memory** at task start when prior project or feature context may apply, and just in time
  before a design, implementation, debugging, or review decision that may depend on earlier work.
  Retrieve by type priority: **semantic first** (up to 150 tokens), **episodic second** (up to
  200 tokens), **procedural third** (up to 150 tokens). Retrieve at most 3 records per type per
  stage, within the 500-token task budget. Prioritize confirmed applicable decisions/rules,
  reusable lessons and procedures, then recurring review findings. Verify each against current
  canonical files; superseded or conflicting memory is not authoritative.

- **Write memory only when a workflow event produces an eligible result:** a durable lesson
  confirmed by resolution or verification; an approved decision recorded in its canonical
  artifact; a review finding that recurs across reviews or changes; or a procedure successfully
  verified and reusable in other work. First update the canonical artifact, then ask the Memory
  Agent to store a concise, source-linked summary. **Classify the memory type** (semantic,
  episodic, or procedural) and label its status; never store an unapproved decision as confirmed.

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

Every agent participating in an SDLC or optional shipping stage must update the feature's pipeline
tracking file (for example, `pipeline/feature2-pipeline.json`) when the stage starts and whenever
it completes, fails, or needs human review. Keep it as a compact status record; put evidence and
detailed findings in the stage's existing report.

### Pipeline Tracking File Structure

Each feature has a dedicated pipeline JSON file (for example, `feature2-pipeline.json`) that tracks:
- **Feature metadata:** ID, name, description, specification references
- **Overall status:** Current stage, overall status, review outcome, PR status
- **Token budget:** Feature cap, tracked usage, remaining budget
- **Retry tracking:** Separate counters for each retry type (design review, debug loop,
  implementation review)
- **Stage details:** For each workflow stage:
  - Stage ID and name
  - Status (pending/in_progress/completed/failed/blocked)
  - Agent responsible
  - Start and completion timestamps
  - Evidence files
  - Retry count
  - Token usage (input/output/total)
  - Notes and context
- **Review findings:** Blocking and resolved findings with IDs, severity, status, descriptions
- **Release verification:** Commit hashes, test results, worktree status, branch/PR status
- **Budget exceptions:** Documented overages with resolutions
- **Workflow history:** Timestamped events and state transitions

### Stage Update Requirements

- Set `status` to `in_progress` when starting a stage, `completed` on success, `failed` or
  `blocked` when blocked or requiring human review.
- Record `started_at` and `completed_at` timestamps in ISO 8601 format with timezone.
- Update `metadata.current_stage_id` and `metadata.overall_status` to reflect current state.
- List evidence files (specifications, reports, implementation files) in the stage's `evidence`
  array.
- Record token usage in the stage's `token_usage` object (input, output, total).
- Add notes explaining context, budget exceptions, or special circumstances.

### Retry Tracking

- **Track retry counts** in the `retry_tracking` object with separate counters for each retry type:
  - `design_review_retry_count` — incremented after each design review **Not ready** →
    remediation → re-review cycle
  - `debug_loop_retry_count` — incremented after each Debug → Developer → Tester cycle
  - `implementation_review_retry_count` — incremented after each implementation review **No-Ship**
    → remediation → re-review cycle
- **Enforce retry limits:** Before starting any retry cycle, check the relevant counter against
  `max_retries_per_type` (3). If limit reached, set stage `status` to `blocked`, add appropriate
  `RETRY-LIMIT-*` finding to `blocking_findings`, set `next_action` to require human review, and
  stop automated progression.
- Increment the retry counter in the stage's `retries` field and in the global `retry_tracking`
  object after each retry cycle completes.

### Review Findings

For implementation review stages, maintain:
- **`blocking_findings` array:** Open findings that prevent shipping, with ID, severity, status,
  description, and next action
- **`resolved_findings` array:** Closed or historical findings with resolution notes
- **`review_outcome`:** "Ship" or "No-Ship" decision
- **`next_action`:** Specific action required to unblock (usually assigned to Human or specific
  agent)

### Workflow History

Append significant events to the `workflow_history` array:
- Stage completions
- Review decisions
- Retry cycles
- Budget exceptions
- Human interventions
- State transitions

Each entry includes: timestamp, event type, stage, agent, outcome, and relevant context.

### Token Budget Tracking (Simplified)

ServiceForge uses a **warning-based** token budget system. Budgets generate warnings instead of blocking workflow progression, with human approval required only for extreme overruns.

**Key principles:**
- **Warnings, not blockers:** Budget overruns generate warnings and continue automatically
- **Track for visibility:** Record stage-level usage for optimization, not enforcement
- **Ignore operational overhead:** Pipeline updates, Git operations, and small admin tasks don't count
- **Block only extremes:** Require human approval only for 200%+ stage budget or 150%+ feature budget

**Stage budgets (soft limits):**
- BA: 12K tokens, Architect: 12K, Design Review: 10K, Planning: 10K
- Developer: 24K, Tester: 16K, Debug: 8K, Implementation Review: 12K, PR Review: 8K
- Feature total: 280K tokens (soft limit)

**Warning levels:**
- 0-80%: Normal (no action)
- 80-100%: Warning (log, continue automatically)
- 100-200% stage / 100-150% feature: Overrun (warn, continue automatically)
- 200%+ stage / 150%+ feature: Extreme overrun (block, require human approval)

**Tracking:**
- Use provider metadata when available (Claude, OpenAI, Gemini usage fields)
- Record in pipeline tracking `token_summary` section
- Skip tracking when unavailable (record as `null`, continue automatically)
- Do NOT count: pipeline updates, Git ops, GitHub API calls, memory retrieval, admin tasks

**Complete token budget rules:** See `pipeline/guardrails/token-budget-simplified.md` for detailed enforcement, tracking, and operational overhead exclusions.

### Legacy Files

**Deprecated:** `pipeline/workflow-state.json` and `pipeline/workflow-dashboard.md` are replaced by
feature-specific pipeline JSON files (for example, `feature2-pipeline.json`). Existing features may
continue using the old format until their next major update; new features must use the pipeline
JSON format from the start.

**Deprecated:** `pipeline/guardrails/token-budget.json` is replaced by `pipeline/guardrails/token-budget-simplified.md`. The old blocking-based system is no longer used.

**Complete retry policy and enforcement rules:** See `pipeline/guardrails/retry-policy.md` for
detailed definitions, routing rules, examples, and human escalation procedures.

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
required tests cannot be run, required review evidence is missing, or any retry limit is reached
(design review, debug loop, or implementation review). Do not start a fourth automated cycle for
any retry type, silently skip a stage, or convert missing evidence into a pass; obtain human review
before any further work.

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
