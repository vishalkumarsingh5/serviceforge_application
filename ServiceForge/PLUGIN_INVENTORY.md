# Review Workflow Plugin Inventory

This inventory identifies the reusable review and optional shipping components to package as a
plugin. Repository-specific feature implementation assets are not plugin contents.

## Reusable agents

- `.github/agents/review-agent.md` — conducts design and implementation reviews, and owns review
  recommendations for pull requests.

## Reusable skills

- `.github/skills/review-pr-skill/SKILL.md` — repeatable inspection and reporting workflow for
  user-requested pull request reviews.
- `.github/skills/create-pr-skill/SKILL.md` — optional, explicitly invoked, draft-only shipping
  workflow. Requires a current Ship review, confirmation, and applicable checks; never approves
  or merges.

## Hooks

- `.github/hooks/secrets-scan.json` — registers the pre-tool secret scan.
- `.github/hooks/secret-scan.cjs` — scanner implementation invoked by the hook. Node.js is a
  runtime prerequisite. The scan is pattern-based and does not cover every tool payload; it is
  not a substitute for secret-management controls.

## Instructions and workflow references

- `.github/instructions/review-checklist.instructions.md` — post-test implementation-review
  criteria and Ship/No-Ship gate.
- `pipeline/orchestration.md` — workflow context, review gates, and optional draft-PR handoff.
- `.github/copilot-instructions.md` — Copilot-specific entry point to the project review process
  and assets.

## MCP configuration and tool dependencies

- No GitHub MCP server configuration is present in this repository's `.mcp.json`. GitHub MCP
  operations are supplied by the host environment, not bundled by this plugin. The observed
  environment supports reading PR metadata and diffs, but does not expose draft-PR creation or
  branch-protection/ruleset reads. The plugin must treat those as unavailable capabilities and
  follow the documented manual handoff and owner/admin verification steps.
- The configured `serviceforge-dispatch` MCP server in `.mcp.json` exposes application
  functionality and is not required for the review workflow; do not package it as a review
  plugin dependency.

## Not included

Application code, tests, feature-specific reports or evidence, and secrets are not plugin assets.
