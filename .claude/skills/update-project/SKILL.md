---
name: update-project
description: "/update-project: pulls the latest system changes from the project's GitHub repo into this install and verifies it. Triggers: /update-project | update project | project update karo."
---

# Update project

Typing the command is the owner's approval; ask nothing first.

1. From the project root: `node scripts/update-check.mjs` (repo and branch come from `system-version.json`, i.e. https://github.com/amirjahfar1/Etsy-MCP-Server).
2. If it updated: follow the new `CHANGELOG.md` "Migration" lines, then `node scripts/setup.mjs --check`. Only if it fails, repair with `node scripts/setup.mjs --yes --tool <the tools this PC already uses>`; no setup questions.
3. Report old -> new version, what changed, any step left for the owner, and ask for a restart of the AI tool.

This PC is already set up: follow the "existing install is never set up again" rule in `CLAUDE.md` (no setup, account or Shop DNA questions).

If it stops (local edits, local commits, offline), say which files or why. Never force, reset, stash or discard anything, and never push.
Local data and secrets (`.env`, `accounts.json`, `sheets-*.json`, `.mcp.json`, `data/`, `Add Product/`) are never touched. Details: `etsy-system-upgrade`, `UPGRADE.md`.
