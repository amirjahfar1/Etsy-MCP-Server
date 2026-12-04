# Setup guide — run this system on any machine

The installer supports macOS, Windows and Linux. Claude and ChatGPT Codex can open the same Etsy folder. Google Antigravity is also supported.
**Install these yourself first:** **Node.js ≥ 18** ([nodejs.org](https://nodejs.org), or `brew install node`; required), **Git** ([git-scm.com](https://git-scm.com), Mac: `xcode-select --install`; for updates and shop sync) and **Python 3** ([python.org](https://www.python.org/downloads/); for optional tools).
**Installed automatically by setup:** the npm packages, the server build and `uv` (skip with `--no-auto-install`). After setup you are asked which account to set up.

## 1 · One command

| Your machine | Run (in the project folder) |
|---|---|
| macOS / Linux | `bash scripts/setup.sh` |
| Windows | `scripts\setup.cmd` (double-click, or run it in cmd / PowerShell) |
| Any OS | `node scripts/setup.mjs` |

It asks which OS and which tools you plan to use, then:

1. checks Node, npm, Git and Python, and installs `uv` if missing (only the Google Sheets integration needs it);
2. reinstalls `node_modules` if they were copied from another OS (a Windows-built `node_modules` does not work on a Mac, and vice-versa);
3. installs dependencies and builds the MCP server;
4. writes the MCP configuration **for this machine** (paths and `uvx` location are detected, nothing is hard-coded);
5. starts the server once and counts its tools to prove it works.

To set up Claude and Codex together on the current machine, run `node scripts/setup.mjs --tool claude,codex`. Add `--yes` for a non-interactive run.
Check-only, changes nothing: `node scripts/setup.mjs --check`. Re-running is always safe.

Or just tell the AI: *"setup karo"* — the **`etsy-setup`** skill asks the same two questions and does it for you.

## 2 · What you must provide (not in GitHub, on purpose)

| File | What it is | If missing |
|---|---|---|
| `etsy-mcp-server/.env` | `ETSY_API_KEY` and `ETSY_SHARED_SECRET` from your Etsy Developer App (etsy.com/developers → your app → *Keystring* / *Shared secret*) | Setup prompts for them, or edit the file yourself. **Never paste them into an AI chat.** |
| `etsy-mcp-server/accounts.json` | Your connected shops + tokens | Connect a shop (section 4), or copy the file from your other machine |
| `sheets-oauth.json`, `sheets-token.json` (project root) | **Optional.** Google Sheets access, only if you want the sheet features | Skip it: everything else works. To use sheets, add both files and your spreadsheet IDs in `data/sheets.json` (see `.claude/skills/_shared/google-sheets-optional.md`). |

All of these are gitignored — they never reach GitHub. Moving to a new computer = `git clone` + copy those files + run setup.

## 3 · Where the MCP config goes

| Tool | Config written | Notes |
|---|---|---|
| **Claude** | `.mcp.json` in the project folder | gitignored; contains this machine's paths, no secrets |
| **ChatGPT Codex** | `.codex/config.toml` in the project folder | gitignored; Google Sheets is disabled by default in this config |
| **Antigravity** | `~/.gemini/antigravity/mcp_config.json` (Windows: `%USERPROFILE%\.gemini\antigravity\mcp_config.json`) | Antigravity ignores project-local MCP config, so this global file is the one that matters. Setup **merges** into it (other tools' entries untouched, a `.bak` is saved). **Restart Antigravity after.** |

Antigravity reads `AGENTS.md` / `GEMINI.md` / `.agent/rules` (they point it at `CLAUDE.md`, the single rulebook) and the skills in `.agent/skills/`.

Then restart your AI tool, open this folder, and say **"list accounts"**.

## Bring your shop DNA to this PC

After the shop is connected: `node scripts/shop-sync.mjs setup <your private shop-data repo>` then `node scripts/shop-sync.mjs sync`. Details: `.claude/skills/_shared/shop-sync-guide.md`.

## 4 · Connect a shop (first time, or each new shop)

Uses the *remote* flow — works wherever your browser and the AI are on different machines. From `etsy-mcp-server/`:

```
node oauth-setup.js my-shop --init
```
Open the printed URL, log in as the **shop owner**, approve, and copy the `<state> <code>` line the page shows. (Your Etsy app must list
`https://aamirali.com/etsy-callback.php` as a Callback URL.) Then:

```
node oauth-setup.js my-shop --complete="<state> <code>"
```
A shop using its *own* Etsy app needs that app's keys for the command — macOS/Linux: `ETSY_API_KEY=… ETSY_SHARED_SECRET=… node oauth-setup.js …`;
Windows PowerShell: `$env:ETSY_API_KEY="…"; $env:ETSY_SHARED_SECRET="…"; node oauth-setup.js …`.

Next say **"onboard my-shop"** — the system asks whether the shop is new or already running and builds its profile (see `etsy-shop-onboarding`).

## 5 · Troubleshooting

| Symptom | Fix |
|---|---|
| Etsy tools missing / "connection closed" | `node scripts/setup.mjs --check`, then restart the AI tool |
| `ENOENT … uvx` on Mac/Windows | Config has another machine's `uvx` path → `node scripts/setup.mjs --force` (install `uv` first if absent: Mac/Linux `curl -LsSf https://astral.sh/uv/install.sh \| sh`, Windows `powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 \| iex"`) |
| `Cannot find module` / `.cmd` files on Mac | Windows `node_modules` → re-run setup (it rebuilds them) |
| `ETSY_API_KEY is required` | Fill `etsy-mcp-server/.env` |
| 401 on first Etsy call | Normal once — tokens auto-refresh. If it persists, reconnect that shop (section 4) |
| Antigravity doesn't see the servers | Restart it; confirm `~/.gemini/antigravity/mcp_config.json` has `etsy` (setup `--check` tells you) |
| Shared skills out of sync | `node scripts/setup.mjs --sync-skills` (any OS) |

## 6 · Updating

Type `/update-project` (Codex: `$update-project`), or run `git pull`, then `node scripts/setup.mjs`. Maintainers edit shared skills in `.claude/skills/`, sync both mirrors as above, and commit the source and mirror changes together.

## Optional: image generation (logo, banner, listing images)

For product photo preparation, both agents use the [shared product image skill](.claude/skills/etsy-prepare-product-images/SKILL.md), including its jewelry guidance and `Final Images/` exports.

Needs the sibling `Codex` folder (next to this project) with its own Codex CLI logged in to ChatGPT, and macOS/Linux (its `generate-image.sh` is bash; on Windows use WSL/Git Bash). Point to a different location with env `ETSY_CODEX_DIR`. Test without generating: `node scripts/gen-image.mjs --account <name> --kind logo --name t --prompt x --dry-run`. Skill: `etsy-image-studio`.

## Optional: token-optimisation system (macOS/Linux, needs `sh` + `python3`)
Installed in `.agents/skills/` (symlinked into `.claude/skills/`) from https://github.com/amirjahfar1/Nextbrain-Token-Usage-Limit-Optimisation. Update: `sh .agents/skills/token-optimisation/scripts/update.sh`. Check: `sh ~/.claude/nextbrain-token-system/install.sh --check .`. Windows: not tested; skip or use WSL.

## Claude and Codex in one folder

Open this Etsy folder in both apps and trust it in Codex. Claude reads `CLAUDE.md` directly. Codex starts with `AGENTS.md`, which points to the same rulebook. Both run the same Etsy MCP server and use the same connected accounts, product folders, records, and scripts.

Claude discovers skills in `.claude/skills/`. Codex discovers the existing mirror in `.agents/skills/`. Edit the Claude source and run `node scripts/setup.mjs --sync-skills` to refresh the mirrors. Verify both app configs and skill mirrors with `node scripts/setup.mjs --tool claude,codex --check`.
