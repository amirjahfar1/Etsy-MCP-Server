# Upgrading an existing installation from GitHub

**For Claude, Antigravity or any AI agent.** If the user gives you this repository's link (`https://github.com/amirjahfar1/Etsy-MCP-Server`) and asks to
*upgrade / update / sync the existing Etsy system*, do exactly this. Humans can run the same commands. The upgrade only replaces **system files**
(skills, guides, scripts, server code, rules, docs). It never touches the user's local state and never touches Etsy.

**Never overwritten, never deleted, never read out loud:** `etsy-mcp-server/.env`, `etsy-mcp-server/accounts.json`, `etsy-mcp-server/.oauth-pending/`,
`sheets-oauth.json`, `sheets-token.json`, `.mcp.json`, `data/` (listing records, tags database, registry, shop DNA, research, metrics),
`Add Product/`, `Shoots/`, `Size charts/`, `node_modules/`, `etsy-mcp-server/build/`.
Requirements: Node >= 18 and git on the machine (macOS, Windows or Linux). The commands are identical on every OS (`node`, `git`).

## Quick answer (the owner just gives the repo link)

Owner says: *"Upgrade my existing Etsy system from https://github.com/amirjahfar1/Etsy-MCP-Server"* on the PC that has the older version. Agent: do
steps 0-5 below (find folder -> bootstrap clone -> dry-run -> yes -> apply -> verify). **What survives untouched, so every MCP keeps working:**
`.mcp.json` (Claude), the global Antigravity MCP config, `.codex/config.toml` (Codex), `etsy-mcp-server/.env`, `accounts.json` (all connected shops),
`sheets-*.json`, `data/`, `Add Product/`, `.claude/settings.local.json` (e.g. your disabled `google-sheets` choice), the token-optimisation install. The upgrade
only replaces system files (skills, guides, scripts, server code, `CLAUDE.md`, docs), rebuilds the Etsy MCP server only if its code changed, and runs the doctor
for exactly the tools that machine uses (Claude / Antigravity / Codex, detected from their configs). Nothing is pushed and nothing on Etsy is touched.

## Already installed from this repo

`node scripts/update-check.mjs` checks the repo and updates (the owner's "update my system"). `--auto` runs at most once per 24 hours. On a new PC, install with `git clone` so updates are a safe fast-forward.

## 0. Find the existing install

Ask the user where the existing project folder is unless it is the current working directory (look for `etsy-mcp-server/` and `CLAUDE.md` in it).
Read its `system-version.json` if present (older installs have none: treat as pre-2.0). Do not start before you know the path.

## 1. Choose the path

| Situation | Path |
|---|---|
| The folder is a **git clone** of this repo (has `.git` and an `origin`) and already has `scripts/upgrade.mjs` | **A. in place:** `node scripts/upgrade.mjs --dry-run`, then `node scripts/upgrade.mjs` |
| Anything else (a copied folder, an old install, no git, no `scripts/upgrade.mjs`) | **B. bootstrap from a fresh clone** (below) |

### B. Bootstrap (works for any old install)

```
git clone --depth 1 https://github.com/amirjahfar1/Etsy-MCP-Server.git <TEMP>/etsy-upgrade-src
node <TEMP>/etsy-upgrade-src/scripts/upgrade.mjs --project "<existing project folder>" --dry-run
```
`<TEMP>` = any temp folder (macOS/Linux `/tmp`, Windows `%TEMP%`). Quote paths that contain spaces (e.g. `Claude Workspace`).
(Shortcut: `node <any copy of upgrade.mjs> --repo <url> --project "<folder>"` clones into a temp folder for you.)

## 2. Always dry-run first, then show the user the summary

The dry run prints: version old -> new, **NEW** files, **CHANGED** files, files **no longer shipped**, the changelog entries in between (with their
"Migration" notes) and what is protected. Summarise it for the user in plain words and **ask for a yes before applying**. Do not skip this even if
the user said "just upgrade": it costs nothing and the changed-file list is where local customisations hide.

## 3. Apply

```
node <TEMP>/etsy-upgrade-src/scripts/upgrade.mjs --project "<existing project folder>"          # path B
node scripts/upgrade.mjs                                                                       # path A (fast-forward)
```
Add `--prune` only if the user agrees to remove files the system no longer ships (they are backed up first). Replaced files are copied to
`<project>/.upgrade-backup/<timestamp>/`. The script rebuilds the MCP server only when server code or dependencies changed, then runs the doctor
(`node scripts/setup.mjs --check`). Path A refuses to run if tracked files have local edits: ask the user to commit/stash, never use `--force`
or `git reset --hard` to get around it.

## 4. Look for local customisations (do not skip)

For each file the script listed as CHANGED that the user may have edited (`CLAUDE.md`, anything in `.claude/skills/`, `scripts/risk-terms.txt`),
compare the backup with the new file:
```
git diff --no-index --stat "<project>/.upgrade-backup/<timestamp>/<file>" "<project>/<file>"
```
If the backup contains a rule or edit that the new file lacks (a user's own standing rule, their own risk terms), tell the user and offer to
port it into the new file. Keep both skill copies identical afterwards (`.claude/skills` is the source; mirror to `.agent/skills`).

## 5. Verify and finish

1. `node scripts/setup.mjs --check` in the project must end with `0 problem(s)`. If the Antigravity or Claude MCP entry is missing, run
   `node scripts/setup.mjs` (it asks OS + tool; see `SETUP.md`).
2. Tell the user to **fully restart** Claude / Antigravity (MCP servers and skills load at start).
3. After the restart, smoke-test: `list_accounts`, and if the version notes mention a new tool, call it once (e.g. `get_buyer_prices`).
4. Report: old -> new version, counts of new/changed files, backup folder, files left over (no longer shipped), the "Migration" steps from the changelog
   that still need the user, and anything you could not test (say so plainly).

## 6. Per-machine extras after an upgrade (only if the owner wants them)

- **ChatGPT Codex (project-local):** `node scripts/setup.mjs --tool codex` writes `.codex/config.toml` inside the project, then `node scripts/setup.mjs --sync-skills`
  fills `.agents/skills`. Open the project folder in Codex and trust it. Nothing else is global. Needs v2.8.16+.
- **Token-optimisation system (macOS/Linux, needs `sh` + `python3`; separate repo, never shipped here):**
  `git clone https://github.com/amirjahfar1/Nextbrain-Token-Usage-Limit-Optimisation.git ~/.claude/nextbrain-token-system` (or `git pull --ff-only` if present), then in the
  project `sh ~/.claude/nextbrain-token-system/install.sh --hooks=guard .` and `sh ~/.claude/nextbrain-token-system/install.sh --mods` once per PC. The upgrade never overwrites or prunes it.
- **Lean context (only Etsy MCP works in the project):** `node scripts/setup.mjs --lean-mcp --allow github` writes deny rules for every other MCP server (Notion, Shopify, ElevenLabs, Canva, Chrome, terminal, Gmail, ...) into `.claude/settings.local.json`. `--allow` keeps the named servers (e.g. `github,gmail`). Machine-local; start a new session. The connector ids in the script are the owner's claude.ai connectors.
- **Disable Google Sheets for a project** (no auth prompt each session): add `"disabledMcpjsonServers": ["google-sheets"]` to `.claude/settings.local.json`.
- If the doctor says skill copies differ: `node scripts/setup.mjs --sync-skills` (any OS).

## Rollback

Path B: copy the files back from `.upgrade-backup/<timestamp>/` (they keep their relative paths), then `node scripts/setup.mjs`.
Path A: `git reset --hard ORIG_HEAD` (only if the user has nothing uncommitted).

## Rules for the agent

- Local state is the user's business data: never delete it, never overwrite it, never paste secrets into chat.
- Do not push to GitHub and do not change anything on Etsy as part of an upgrade.
- If anything is unexpected (conflict, dirty tree, a protected path showing up as changed, a failing doctor), stop and ask.
- Do not say "works on Windows/Antigravity" unless you ran it there; say what was and was not verified.

## For maintainers: publishing an upgrade

1. Make the change so it works on macOS + Windows and in Claude + Antigravity (CLAUDE.md compatibility rule).
2. Mirror skills: `node scripts/setup.mjs --sync-skills` (any OS; copies to `.agent/skills` and `.agents/skills`).
3. Bump `system-version.json` and add a `CHANGELOG.md` entry with a **Migration** line (what must be done by hand, if anything).
4. `node scripts/setup.mjs --check`, commit, push. Installs pick it up through this document.
