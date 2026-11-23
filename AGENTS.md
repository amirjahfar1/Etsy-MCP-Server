# Etsy Management System — instructions for non-Claude agents (Google Antigravity, Gemini, Codex, …)

This file is a pointer. **All project rules live in `CLAUDE.md` at the project root — read it in full before doing anything.**
It is the single source of truth (safety rule: confirm before every Etsy write; standing rules; tool map; data layout).
Do not work from this summary alone.

## Before using Etsy tools, check the installation

If `etsy-mcp-server/build/index.js` or `node_modules` is missing, the `etsy` MCP tools are unavailable, or the project was just copied from
another computer/OS: **run the `etsy-setup` skill before starting Etsy work** (`.agent/skills/etsy-setup/SKILL.md`). It asks which OS
(macOS / Windows / Linux) and which AI tool (Claude / Antigravity / both), then runs `node scripts/setup.mjs`. Human guide: `SETUP.md`.
Never ask the user to paste API keys into chat; they go in `etsy-mcp-server/.env`.

## Upgrading an existing installation

If the user gives you the GitHub repo link (`https://github.com/amirjahfar1/Etsy-MCP-Server`) and asks to upgrade/update the existing system, follow `UPGRADE.md` (skill `etsy-system-upgrade`): dry-run first, ask, apply, check customisations, run `node scripts/setup.mjs --check`, restart the tool. It never touches `.env`, `accounts.json`, `sheets-*.json`, `.mcp.json`, `data/`, `Add Product/`. Old installs have no `scripts/upgrade.mjs`: clone the repo to a temp folder and run the clone's `scripts/upgrade.mjs --project "<existing folder>"`.

## Compatibility rule for any change you make

Every edit must keep working on macOS + Windows and in Claude + Antigravity — see CLAUDE.md "every system update must work on macOS + Windows and in Claude + Antigravity" (Node-only scripts, `path.join`, no machine paths, mirror skills into `.agent/skills`, no host-only tool dependency). Run `node scripts/setup.mjs --check` before finishing.

## How the project maps onto your tools

| Where | What |
|---|---|
| `CLAUDE.md` | The rules. Read first, every session. |
| `.claude/skills/_shared/routing-map.md` | Task → skill → guide → tool-gotcha file → script. Open one row, not everything. Big files are sharded: open the parent, then only the `parts/` file it points to. |
| [`ChatGpt/README.md`](ChatGpt/README.md) | Start here for ChatGPT/Codex work files and the product image editing project. Open the relevant files directly from the Etsy root. |
| `.agent/skills/<name>/SKILL.md` | The skill playbooks (identical copy of `.claude/skills/`). Open the one whose `description` matches the request and follow it. Shared references: `.agent/skills/_shared/`. The ordered mandatory-gate list for any listing work: `.agent/skills/_shared/listing-gates.md`. |
| MCP servers | `etsy` (own server, ~100 tools), `etsy-docs` (Etsy spec), `google-sheets`. Registered globally by `node scripts/setup.mjs --tool antigravity` (Antigravity ignores project-local MCP config). |
| `scripts/*.mjs` | Deterministic helpers (no API): `local-integrity.mjs`, `sync-diff.mjs`, `risk-prefilter.mjs`, `term-file.mjs`, `keyword-stats.mjs`, `image-plan.mjs` + `gen-image.mjs` (listing image manifest/approval gate; images via the sibling `Codex` folder, bash on macOS/Linux); installer/doctor `setup.mjs`. Run with `node` — same on macOS, Windows, Linux. |
| `data/`, `Add Product/` | Local state and product staging (gitignored, per machine). |

## Start a task from the Etsy root

1. Read `CLAUDE.md`, then open the relevant project skill and any shared guides it references. For ChatGPT/Codex workspace tasks, read `ChatGpt/README.md` for the file locations.
2. Treat “X folder ki product images ready karo” as a request to prepare Etsy product photos. Open `ChatGpt/README.md` and the shared `etsy-prepare-product-images` skill for intake, preservation, category guidance, and `Final Images/` exports. Start with the owner’s folder path and any context. Use the skill’s jewelry subtype playbook to select shots from the available evidence. For ChatGPT Desktop Chat use the project sources and attached photos described in the README.
3. For any live Etsy write, follow the confirmation and bookkeeping rules in `CLAUDE.md`. Run the setup doctor before finishing a system change.

## Using this project from ChatGPT (Codex, ChatGPT login) — everything project-local

Run `node scripts/setup.mjs --tool codex` once (or `--tool all`). It writes **`.codex/config.toml`** inside this folder (the `etsy` and
`etsy-docs` MCP servers; `google-sheets` is written but `enabled = false`; gitignored, regenerated per machine) and `node scripts/setup.mjs --sync-skills`
copies the skills to **`.agents/skills/`** (what Codex scans). Start Codex *inside this folder* (CLI: `cd <project> && codex`; app: open the folder
and choose Trust). The only global item is Codex's own trust entry for the folder in `~/.codex/config.toml`; setup tells you if it is missing.
A plain ChatGPT web/desktop chat cannot run local MCP servers: use Codex for shop work (the `ChatGpt/` folder covers image prep in plain chat).
Codex wording: skills = open `.agents/skills/<name>/SKILL.md`; no `AskUserQuestion` (ask in chat); cheaper-model sub-agents are optional;
non-interactive `codex exec` blocks MCP calls on approval, use the interactive session for Etsy work. Same confirm-before-write rules.

## Translations of Claude-specific wording in CLAUDE.md and the skills

- **"Haiku sub-agent" / `Agent(model: "haiku")`**: the intent is *cheap, read-only data gathering kept separate from judgment*. If you
  can spawn a cheaper/smaller model for a read-only sub-task, do; otherwise do the reads yourself with read-only tools, keep only the
  compact result, and treat judgment/writing as a separate step. A read helper never makes Etsy writes.
- **`AskUserQuestion`**: no such tool — ask the same question in chat, short, options listed, then wait for the answer.
- **`Skill` tool / "invoke skill X"**: open `.agent/skills/X/SKILL.md` (Codex: `.agents/skills/X/SKILL.md`) and follow it.
- **`ToolSearch`**: not needed; MCP tools are listed by the connected servers.
- **"Session restart to pick up a new build"**: restart the MCP server from Antigravity's MCP panel after `npm run build`.
- **File paths**: examples use forward slashes; on Windows the same relative paths work (`scripts/setup.mjs`, `Add Product/...`).
- Confirmation rules are unchanged: show the full-payload **table**, wait for an explicit yes, then write. Local bookkeeping (listing
  records, tags DB, registry, shop DNA, sheets) needs no confirmation.
