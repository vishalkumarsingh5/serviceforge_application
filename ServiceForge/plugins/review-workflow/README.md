# ServiceForge Review Workflow Plugin

This plugin packages the reusable review agent, pull request review and draft-shipping skills,
implementation-review checklist, and pre-tool secret-scanning hook.

## Contents

- `agents/` — Review Agent instructions for design, implementation, and PR reviews.
- `skills/review-pr-skill/` — PR inspection and review reporting workflow.
- `skills/create-pr-skill/` — optional, explicit, draft-only PR shipping workflow.
- `guardrails/release-policy.json` — mandatory PR-creation policy enforced by the create-PR skill.
- `instructions/` — post-test implementation-review checklist.
- `hooks/` — secret scanning hook registration and scanner.
- `.mcp.json.example` — non-active placeholder for environment-specific MCP setup.
- `PLUGIN_INVENTORY.md` — packaged assets and external dependencies.

## Setup notes

Use this plugin with a Copilot host that supports the agent, skill, hook, and MCP configuration
formats in this package. The manifest contains plugin metadata; hosts may require additional
installation configuration.

The secret scanner requires Node.js and is pattern-based, not exhaustive. A host must support
pre-tool-use command hooks for the scanner registration to run. The scanner does not inspect
GitHub MCP request payloads; the create-PR skill therefore requires a manual secret-content check
before sending a PR title or description.

GitHub MCP is supplied by the host rather than bundled here. The example MCP file is a placeholder
only and must be replaced with configuration supported by the selected host. In the environment
this workflow was designed for, PR metadata and diffs are readable, but draft-PR creation and
branch-protection/ruleset reads are unavailable. The skills require a manual PR handoff and
repository owner/admin verification where those capabilities are missing.

The plugin never automatically creates, approves, or merges PRs. Draft creation is user-invoked
and requires explicit confirmation.
