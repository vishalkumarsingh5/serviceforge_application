# Review Workflow Plugin Inventory

## Reusable agent

- `agents/review-agent.md` — distinct design, implementation, and pull request review duties.

## Reusable skills

- `skills/review-pr-skill/SKILL.md` — PR context gathering, diff review, findings, and reporting.
- `skills/create-pr-skill/SKILL.md` — optional, explicitly invoked, confirmed draft-PR workflow.
- `guardrails/release-policy.json` — required PR-creation and shipping conditions used by the
  draft-PR skill.

## Hook and instructions

- `hooks/secrets-scan.json` — pre-tool-use hook registration.
- `hooks/secret-scan.cjs` — pattern-based scanner implementation; requires Node.js.
- `instructions/review-checklist.instructions.md` — post-test Ship/No-Ship checklist.

## MCP configuration

- `.mcp.json.example` is an inactive template only. GitHub MCP is host-provided and must be
  configured according to the host's supported format. No credentials are included.
- The source repository's `serviceforge-dispatch` server is application-specific and is not part
  of this review plugin.
- The current host environment does not expose draft-PR creation or branch-protection/ruleset
  reads. The workflow documents manual handoff and owner/admin verification for these limitations.

## Exclusions

No application code, tests, reports, feature-specific evidence, or secrets are packaged.
