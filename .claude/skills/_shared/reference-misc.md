# Reference sections (moved out of CLAUDE.md, verbatim)

Loaded on demand from CLAUDE.md pointers. Nothing here was reworded.

## Official Etsy policy reference library — read on demand, not preloaded

`.claude/skills/_shared/` also holds a set of reference docs summarizing Etsy's own
published policies (fetched straight from Etsy's Help Center / House Rules / Seller
Handbook, not from general knowledge). These aren't loaded by default — read the
specific one that's relevant to the task at hand, the same way `etsy-seo-standards.md`
already works:

- **`etsy-shop-setup-guide.md`** — About Section fields/limits, shop team roles, and
  the 4 shop-policy tabs (Returns & exchanges, Cancellations, Privacy, Fixed). Read
  when auditing storefront completeness (`etsy-audit-account`, `etsy-storefront-audit`)
  or when the user asks what their About section/policies should say. Flags clearly
  that none of this is API-writable — hand the user exact text to paste into Shop
  Manager rather than implying a tool can write it.
- **`etsy-production-partners-guide.md`** — what legitimately counts as a production
  partner vs. what Etsy calls reselling ("working with non-qualifying businesses to
  source products... may result in penalties up to and including account
  suspension"). Read before onboarding a new supplier relationship, and whenever
  judging whether an AliExpress/Merchize/Printify-sourced product's design genuinely
  originates from this shop vs. is a supplier's own pre-existing catalog item being
  relisted — the `who_made`/`production_partner_ids` fields satisfy *disclosure*, not
  automatically the underlying reselling question.
- **`etsy-listing-image-requirements-guide.md`** — when a stock/mockup photo is
  actually allowed (personalized items' *additional* images; production-partner items
  where the partner prints *your* design onto a base item) vs. when a real photo of
  the actual product is required (production-partner items where the partner
  manufactures a unique design; personalized items' *first* image). Read before
  approving any non-photographed image for a listing.
- **`etsy-ai-disclosure-guide.md`** — if a product's design/artwork (not the listing
  copy) was itself AI-generated, the description must disclose that. Read whenever a
  product's source material is AI-generated art.
- **`etsy-fees-guide.md`** — listing/transaction/Offsite-Ads/subscription fee
  structure and rates. Read for `etsy-financial-report`, `etsy-pricing-audit`,
  `etsy-fee-watchdog`, or any "why was I charged X" question.

These were pulled together 2026-08-06 after itrat_etsy's account was permanently
suspended for repeated Creativity Standards violations — worth treating the
production-partners and image-requirements guides above as live risk areas for this
shop's supplier-sourced catalog, not just background reading.

Known blind spots baked into these skills' honesty about limits: no Etsy search-term, traffic-funnel or conversion API (only each active listing's *cumulative* `views`/`num_favorers` via `getListing`, snapshotted weekly), no Ads API, and no COGS data (profit margin needs the user to supply product costs once). Don't let a skill imply it has data it doesn't. (Image/video/digital-file upload used to be a gap — it's now wired up, see the tool map above; skills referencing "no image-upload tool" are stale and should be corrected if noticed.)

## Deploying to Google Antigravity

**Update 2026-10-07 — Antigravity optimization and cross-platform setup:** every skill, standing rule and script in this project works identically in Claude and Antigravity, on macOS, Windows and Linux. `AGENTS.md` and `GEMINI.md` (project root) and `.agent/rules/00-etsy-project.md` (always-on rule) tell Antigravity to read this file first and translate Claude-specific wording (Haiku sub-agents, `AskUserQuestion`, the Skill tool) into its own tools. **Setup is one cross-platform Node script, `scripts/setup.mjs`** (launchers: `scripts/setup.sh` on macOS/Linux, `scripts\setup.cmd` on Windows): it asks which OS and which AI tool (Claude / Antigravity / both), rebuilds `node_modules` if it was copied from another OS, builds the server, writes the MCP config for *this* machine (project `.mcp.json` for Claude; the global `~/.gemini/antigravity/mcp_config.json` for Antigravity — merged, with a `.bak`, other tools' entries untouched, no secrets written because the server reads `etsy-mcp-server/.env` itself), and smoke-tests the server. `node scripts/setup.mjs --check` is a read-only doctor. The `etsy-setup` skill drives the same flow conversationally. Full human guide: `SETUP.md`. Keep `.agent/skills/` in sync after any skill edit (`node scripts/setup.mjs --sync-skills` (any OS; copies to `.agent/skills` and `.agents/skills`) and confirm `diff -rq .claude/skills .agent/skills` is empty before committing. `.gitattributes` pins LF line endings so Windows↔macOS copies stop producing whole-file diffs.

This project also runs on Google Antigravity, not just Claude Code. Two independent things are set up for it — they don't share storage, so both matter:

1. **Skills** — `.agent/skills/` at the project root is a full copy of `.claude/skills/` (identical `SKILL.md` format; Antigravity just reads a different folder name). It's part of the project folder, so copying/cloning the whole project carries it over automatically — nothing to redo. Keep it in sync with `.claude/skills/` any time a skill changes (re-copy the folder, or symlink).
2. **MCP server registration** — Antigravity has a known bug where project-local MCP config (`.agent/mcp_config.json`, `.antigravitycli/mcp_config.json`) is silently discovered but ignored; only the **global, per-machine** config actually spawns servers: `~/.gemini/antigravity/mcp_config.json` (Settings → Customizations → Open MCP Config in the Antigravity UI edits this same file). This file lives **outside** the project folder, so it is *not* carried over when the project is copied/cloned — every machine that runs Antigravity against this project needs the `etsy` and `etsy-docs` entries added there by hand:
   ```json
   "etsy": {
     "type": "stdio",
     "command": "node",
     "args": ["<absolute-path-to>/etsy-mcp-server/build/index.js"],
     "env": { "ETSY_API_KEY": "...", "ETSY_SHARED_SECRET": "..." }
   },
   "etsy-docs": { "type": "http", "url": "https://mcp.api.etsycloud.com/mcp" }
   ```
   (Entry shape uses `"type"`, not `$typeName` — verified against this machine's actual working config; some blog posts describe an older/different schema.) After editing, restart Antigravity (or reopen the project) for the new server to load.

## Handing this project to someone else

Someone getting a copy of this project for **their own** Etsy shop (not svgpngkingdom) needs to:

1. **Copy the whole project folder**, including `.claude/skills/` and `.agent/skills/` — the skill playbooks are shop-agnostic and work unchanged for any shop.
2. **Get their own Etsy Developer app** ([etsy.com/developers/register](https://www.etsy.com/developers/register)) for their own `ETSY_API_KEY` / `ETSY_SHARED_SECRET`.
3. **Build the server**: `cd etsy-mcp-server && npm install && npm run build`.
4. **Set their own credentials**: copy `etsy-mcp-server/.env.example` → `.env`, fill in their key/secret.
5. **Connect their shop**: `node oauth-setup.js <their-shop-name>` — opens a browser, writes their own `accounts.json`. This is what makes every tool (`get_shop`, `update_listing`, etc.) operate on *their* shop instead of svgpngkingdom.
6. **Wire up their AI tool**:
   - *Claude Code*: `.mcp.json` itself is gitignored (it holds this machine's real API key/secret) — copy the committed `.mcp.json.example` to `.mcp.json` and fill in your own path/credentials (or delete the `env` block entirely — the server already falls back to reading its own `.env` file if the host doesn't inject these vars).
   - *Antigravity*: add the same `etsy`/`etsy-docs` entries to **their own** `~/.gemini/antigravity/mcp_config.json` per the section above — this is per-machine and can't be skipped by copying the project.

Nothing inside the skills needs editing — they call tools by name, not by a hardcoded shop ID, so once steps 1–6 are done, every skill (`etsy-audit-account`, `etsy-optimize-listing`, etc.) works against the new shop unchanged.

## Roadmap

1. ✅ **Multi-account credential store** — `accounts.json` holds `{ default_account, accounts: { <name>: { shop_id, shop_name, access_token, refresh_token, api_key?, shared_secret? } } }`. Every OAuth tool has an optional `account` arg; `list_accounts`/`set_default_account` manage it. `api_key`/`shared_secret` are optional per-account overrides for accounts connected through their own separate Etsy Developer App (falls back to `.env` when absent). Done.
2. ✅ **Per-account OAuth/refresh** — `oauth-setup.js <account-name>` writes into `accounts.json`; `index.ts` keeps one axios client + 401-refresh-interceptor per account (`Map`-based cache in `getOauthClient`). Done.
3. **Fill functional gaps**: Receipts/Orders (mark shipped, tracking) ✅ → listing image/video/digital-file upload (multipart, via the `form-data` package — file upload has a built-in listing-type safety check, see above) ✅ → Shop Return Policies ✅ → listing inventory/variations (SKU, per-variation price/quantity) ✅ → Payments/Ledger (read-only) ✅ → User/UserAddress + private Reviews (blocked on scopes, see above).
4. **Safeguards** (not started) — server-side `confirm: true` required param on delete/high-risk-update tools (so a missed confirmation errors instead of silently executing), optional `ETSY_DRY_RUN` mode, an append-only `logs/writes.jsonl` audit log of every mutating call, and a shared rate-limit queue since all accounts draw from one app's 5 QPS / 5,000-per-day budget.
5. **Polish** (not started) — proactive token refresh before expiry (not just on 401), a `ping_account` smoke-test tool.

Nothing in this roadmap requires restructuring the existing 47-spec generic dispatcher in `index.ts`.

<!-- TOKEN-OPTIMISATION:BEGIN -->
