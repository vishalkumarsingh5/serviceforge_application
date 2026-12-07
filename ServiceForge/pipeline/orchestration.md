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

The repository's pre-tool secrets-scanning hook applies when writing review artifacts. Do not put
secret values in specifications, test reports, or review reports.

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
