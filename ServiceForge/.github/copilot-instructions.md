# Copilot instructions — ServiceForge

Read `AGENTS.md` at the repo root first — it is the tool-agnostic entry point every tool in this repo shares. This file only adds Copilot-specific pointers.

## The pipeline

Any "develop this feature: `<intent>`" request must follow the SDLC in `pipeline/orchestration.md`: BA → Architect → design Review → Planning → Developer → Tester → implementation Review, with at most 3 automated Debug → Developer → Tester retry cycles for failures. Require human review before proceeding if verification still fails after the third cycle. The Review Agent is used twice, once after architecture and once after testing before the Ship/No-Ship decision. Do not skip stages or review gates.

## Project review standard

After testing, the Review Agent must use `.github/instructions/review-checklist.instructions.md`
as the project standard for implementation review and the ship/no-ship decision. The existing
Review Agent instructions are in `.github/agents/review-agent.md`.

The repository hook at `.github/hooks/secrets-scan.json` registers a `preToolUse` command.
Copilot sends each tool name and its arguments to `.github/hooks/secret-scan.cjs` before execution.
The scanner inspects proposed content for file-write, edit, patch, and recognized shell-write
calls; it returns a deny decision when it detects secret-like values. The hook requires Node.js
and a trusted workspace. Detection is pattern-based, not exhaustive; Copilot hook timeouts are
fail-open, so this is not a substitute for secret-management or repository-scanning controls. Do
not copy secret values into reports; use redacted descriptions.

The review report must identify what passed, what failed or remains incomplete, what needs human
review, and conclude with a **Ship** or **No-Ship** recommendation supported by evidence. Do not
recommend Ship when required evidence is missing or a material blocker remains.

## Role definitions

The workflow roles are defined under `.github/agents/` and are readable as Markdown. Reusable
slash-command prompts for the BA, Developer, and Tester are under `.github/prompts/`; follow
`pipeline/orchestration.md` for the remaining role handoffs and both Review Agent stages.
After implementation review, users can explicitly invoke `.github/skills/create-pr-skill/SKILL.md`
to prepare and, after confirmation, create a draft PR. The prepare-only
`.github/prompts/prepare-draft-pr.prompt.md` does not open a PR.
When asked to review a pull request, the Review Agent uses `.github/skills/review-pr-skill/SKILL.md`
for PR-specific inspection and reporting.

## Skills

Load `.github/skills/build-code-skill/SKILL.md` before writing backend or frontend code — it has the package layout, DI style, REST conventions, and Angular conventions this repo expects. `.github/skills/spec-generation-skill/SKILL.md` and `.github/skills/migration-safety-skill/SKILL.md` apply to the BA role and to data-model changes respectively.

## Conventions to always respect

- No real database — mock/in-memory data only (`MockDataStore` on the backend).
- Constructor injection only on the backend; no HTTP calls inside Angular components, always through a service.
- Every feature has exactly one spec file under `pipeline/features/`, never merged with another feature's spec.
