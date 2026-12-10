# CLAUDE.md detail: system rules (moved out of CLAUDE.md, verbatim)

Pre-slim text of the sections CLAUDE.md now states briefly. CLAUDE.md is the authority: where this file differs from it (newer wording, or outdated lines such as the connected-account count or "the rule below"), CLAUDE.md wins. "Above"/"below" refer to the old CLAUDE.md layout.

# Etsy Management System

This project is a local MCP-based system for managing Etsy shop(s) through Claude. The architecture supports multiple connected Etsy accounts; only one is connected today, but adding another is just running the OAuth helper again with a new name — no code changes needed.

## Standing rule — system updates from GitHub (owner instruction 2026-12-04)

- **Start of every session:** run `node scripts/update-check.mjs --auto` once. The script limits itself to one check per 24 hours. Say nothing if it skipped or is up to date; if it updated, report old -> new version and the "Migration" lines, and ask for a restart of the AI tool.
- **"Update my system" / "system update karo":** run `node scripts/update-check.mjs` (this command is the owner's approval, no second yes), then follow the "Migration" lines, run `node scripts/setup.mjs --check` and report.
- If it stops (local edits, local commits, offline), report that; never force, reset or discard anything. Pushing to GitHub happens only when the owner asks.

## Standing rule — measure every day, and owner data is optional (owner instruction 2026-12-11)

- **Start of every session:** after the update check run `node scripts/snapshot.mjs --auto` then `node scripts/pull-sales.mjs --auto` (once a day, read-only, no buyer names or addresses), then the shop sync below. Report only the lines they print. Weekly or on "weekly review": `node scripts/weekly-review.mjs`.
- **Everything the owner could supply is optional** (product cost, Etsy Stats or Ads screenshots, real photos, supplier claims, partner info): never block, never nag; leave that part out of the report. Only what Etsy's API itself requires is required. (The sources rule for new supplier listings is unchanged.)
- No search-volume data exists and no ranking or sales result is ever promised.

## Standing rule — each shop's DNA and overview travels with the shop (owner instruction 2026-12-04)

- **Start of every session:** after the update check, run `node scripts/shop-sync.mjs sync --auto`. Say nothing if it prints nothing; report downloads, conflicts, skipped accounts and "NO SHOP DNA".
- After a Shop DNA, launch plan or shop kit change, and on "shop data sync karo": `node scripts/shop-sync.mjs sync`. On a new PC, an employee install, or a missing `shop-dna.json`: run `node scripts/shop-sync.mjs identify` and sync before offering onboarding.
- Shops are matched by the real Etsy shop_id, never the local name. Shop data goes only to the owner's private repo or folder, **never** to this system repo. Setup and limits: `.claude/skills/_shared/shop-sync-guide.md`.

## Routing — read this first

Task → skill → guide → tool-gotcha file → script: `.claude/skills/_shared/routing-map.md`. File list: `.claude/token-optimisation/ROUTES.md`. Open only the row you need; sharded files open via their parent index.

## First run / broken setup — run `etsy-setup` first (explicit user instruction, 2026-10-07)

If any of these is true — no `.mcp.json` (Claude) or no Antigravity MCP config, `etsy-mcp-server/build/index.js` or `node_modules` missing, the `etsy` MCP tools are unavailable/failed to connect, or the project was just copied from another machine/OS — **do not start Etsy work.** Run the **`etsy-setup`** skill (`.claude/skills/etsy-setup/SKILL.md`): it asks **which OS (macOS / Windows / Linux) and which AI tool (Claude / Antigravity / both)**, runs `node scripts/setup.mjs`, verifies with `node scripts/setup.mjs --check`, and then **asks the owner which account to set up**, connects it and onboards it. Never ask the user to paste API secrets into chat — they go in `etsy-mcp-server/.env` (edited by the user, or typed into the setup script's own prompt in their terminal).

## Standing rule — every system update must work on macOS + Windows and in Claude + Codex + Antigravity

Every change must work on macOS + Windows and in Claude + Antigravity + Codex: Node-only scripts, no machine paths, mirror skills (`node scripts/setup.mjs --sync-skills`), one-place rules, bump `system-version.json` + `CHANGELOG.md` with a Migration line, run `node scripts/setup.mjs --check`, and state what could not be tested. Read the 10-point checklist before finishing any system change. Full rule (verbatim): `.claude/skills/_shared/system-change-checklist.md`.

## Standing rule — when a live API call errors, fix it AND document it

Whenever a `create_*`/`update_*` call to the Etsy API fails with an error this project didn't already know about (a missing required field, a field-name mismatch, an unexpected format rule, an API limit) — don't just patch it in the moment for that one call and move on:

1. **Diagnose the real cause** — check the exact field/requirement via the `etsy-docs` MCP (`get_endpoint` for the operationId), don't guess from the error text alone.
2. **If it's a bug in this server's code** (`etsy-mcp-server/src/index.ts`) — fix it, rebuild (`npm run build`), and tell the user the running MCP server needs a session restart to pick up the new build (it won't reload itself mid-session).
3. **If it's a genuine Etsy API requirement a skill's field-gathering step didn't ask for** — update that skill's `SKILL.md` so the next run asks for/handles it upfront instead of discovering it live again. Name the **exact error message** the API returned next to the fix, not just a vague "handle this correctly" — that's what makes the note findable next time a similar error shows up. Follow the standing three-platform skill sync rule above.
4. **If it's project-wide knowledge** (not specific to one skill's flow, e.g. a generic-dispatcher fix or a field quirk that affects multiple tools) — add it to this file's "Which tool to call" section instead of a single skill.

The goal: this system gets more reliable with use — the same live-API error should never happen twice.

## Standing rule — Google Sheets is optional (owner instruction 2026-12-04)

Every sheet rule below applies only when the user wants it and `data/sheets.json` holds that sheet's ID; otherwise skip it silently, never block a listing. Full rule: `.claude/skills/_shared/google-sheets-optional.md`.

## Standing rule — a deactivated/replaced listing collapses to exactly one current record per product

→ Read `.claude/skills/_shared/ops-rules.md` (section above, verbatim) when a listing is frozen/deactivated/replaced by a new listing_id.

## Standing rule — every order shown to the owner carries the shipping address in AliExpress form fields AND as one line

→ Read `.claude/skills/_shared/ops-rules.md` (section above, verbatim) whenever the owner asks for orders or an order must be placed on AliExpress: show address as AliExpress form table + one line.

## Standing rule — emailing a customer always goes through the `gmail` MCP (the owner's account), draft-then-approve

→ Read `.claude/skills/_shared/ops-rules.md` (section above, verbatim) before emailing any customer: draft, approve, send via `gmail` MCP only (if `mcp__gmail` is denied in lean-MCP mode, show the draft and ask the owner to send it).

## Standing rule — the "Etsy Order" Google Sheet is the shop's cross-account order & customer record

→ Read `.claude/skills/_shared/ops-rules.md` (section above, verbatim) ONLY when the owner explicitly asks for the Etsy Order sheet (on-demand; skill `etsy-order-sheet-sync`).

## Standing rule — shop onboarding builds a "Shop DNA" per account, and a new shop gets a 7-day launch plan

→ Read `.claude/skills/_shared/ops-rules.md` (section above, verbatim) for a new/running shop onboarding, Shop DNA, 7-day launch plan (skill `etsy-shop-onboarding`).

## Standing rule — a listing change is judged by measurement, not by belief

→ Read `.claude/skills/_shared/ops-rules.md` (section above, verbatim) before editing title/tags/price/primary image or claiming a change worked.

## Standing rule — onboarding delivers logo and banner prompts built from Shop DNA (owner instruction 2026-12-04)

Every shop onboarding gives the owner complete, copy-ready logo and banner prompts filled from `shop-dna.json`; a banner is always built from reference images. Templates and design rules: `.claude/skills/_shared/brand-prompt-guide.md`.

## Owner decisions of 2026-10-21 and what is still pending

→ Read `.claude/skills/_shared/ops-rules.md` (section above, verbatim) for pending owner decisions (price rule, experiments E1-E4, catalog fit).

## Standing rule — account-level risk is scanned, not just screened at creation

→ Read `.claude/skills/_shared/ops-rules.md` (section above, verbatim) before batch publish or monthly: skill `etsy-risk-scan`.

## Standing rule — local records are verified against live Etsy, not trusted

→ Read `.claude/skills/_shared/ops-rules.md` (section above, verbatim) after batches of edits/weekly: skill `etsy-sync-check`.

## Standing rule — upgrading an existing installation from GitHub

→ Read `.claude/skills/_shared/ops-rules.md` (section above, verbatim) when the owner gives the GitHub link or says upgrade: `UPGRADE.md`, skill `etsy-system-upgrade`.

## Standing rule — a live listing is saved locally COMPLETELY, nothing may be missing

→ Read `.claude/skills/_shared/ops-rules.md` (section above, verbatim) when capturing/syncing a live listing locally (`get_listing_snapshot`, `ingest-snapshot.mjs`).

## Standing rule — exact clone of a listing to another account: 100% as it is, no blocks

→ Read `.claude/skills/_shared/ops-rules.md` (section above, verbatim) when the owner asks to copy a listing "as it is": skill `etsy-clone-exact`.

## Standing rule — images (logo, banner, About, listing images) are generated through the Codex project, saved per shop and per listing

→ Read `.claude/skills/_shared/ops-rules.md` (section above, verbatim) before generating any image (logo/banner/About/listing): skill `etsy-image-studio`, `gen-image.mjs`, ask ready-vs-generate first.

## Project layout

→ Full folder/store layout, account store, `accounts.json`, connecting a new account (remote OAuth): `.claude/skills/_shared/project-layout.md`. Read it when you need to find where data lives or to connect an account.
Key paths: `data/` (local stores, gitignored), `Add Product/` (staging), `scripts/` (Node helpers), `etsy-mcp-server/` (server + credentials), `.claude/skills/` (+ mirror `.agent/skills/`), `.claude/skills/_shared/` (guides), `.claude/token-optimisation/ROUTES.md` (routing map).

### Session account context

Once the user tells you which account to work on (by name, or by giving you keys to connect one), **treat that as the active account for the rest of the session** — pass it as the `account` argument on every subsequent tool call without asking again. Only re-confirm if the user names a different account or the request is ambiguous about which shop it targets. Don't make the user repeat "on account X" for every message.
- **After setup on a new install, ask the owner which account to set up** (`etsy-setup` Step 5). No account name is built into this system.
- `etsy-mcp-server/oauth-setup.js` — authorization helper, **one run per account**. **Default to the remote flow, not the localhost one** — see "Connecting a new account" below for the exact steps and why.
- `list_accounts` / `set_default_account` tools — see which accounts are connected and switch the default without re-running OAuth.
- `.mcp.json` — registers three MCP servers: `etsy` (this project's own server), `etsy-docs` (Etsy's hosted, read-only spec-knowledge server at `https://mcp.api.etsycloud.com/mcp` — has no write access, just documentation), and `google-sheets` (`mcp-google-sheets`, run via `uvx --with "mcp<2" mcp-google-sheets@latest` — the `mcp<2` pin is required, an unpinned `uvx` resolves `mcp` SDK 2.0.0 which removed the `mcp.server.fastmcp` module this package imports, failing with `ModuleNotFoundError: No module named 'mcp.server.fastmcp'`; auth is OAuth via `CREDENTIALS_PATH`/`TOKEN_PATH` pointing at `sheets-oauth.json`/`sheets-token.json` in the project root, gitignored, copied from the sibling SEO project's already-authorized Google account). See the "Etsy Order" Google Sheet standing rule above and `.claude/skills/_shared/order-management-sheet-guide.md` for what this server is used for.

## Which tool to call — quick map

The `etsy` MCP server exposes ~100 tools. Full parameter-level detail lives in the tool descriptions themselves, and exact field names for any endpoint can always be looked up live via the **`etsy-docs` MCP's `get_endpoint`** tool (pass the Etsy `operationId`) — don't hand-maintain a duplicate field reference here, it will drift from the real API.

**Array-typed fields are auto-coerced.** Every write tool that goes through the generic dispatcher (`callWriteEndpoint` in `index.ts`) runs `coerceJsonLikeStrings` on the arguments before building the request: any argument that arrives as a *string* shaped like a JSON array/object (e.g. `tags` arriving as the literal text `["a","b"]` instead of a real array — this happened in practice and produced either an opaque `400`/`"Request failed with status code 400"` or, once the array shape did get through, Etsy's own `"contains invalid characters"` on `/tags` from the literal `[`/`"`/`,` characters) gets `JSON.parse`d back into its real type first. This is a permanent server-side fix, not a per-call workaround — no skill needs to special-case array fields because of it. If a future write call still 400s on an array-shaped field, check this function still runs before assuming the field name or value is wrong.

**Tool gotchas moved (verbatim) — read BEFORE any call in that group:**
- Public reads, `search_listings`, own-listing read/write (`create_draft_listing`, `update_listing`: `readiness_state_id`, `legacy=true`, `who_made`/production partner, `taxonomy_id` sourcing, `styles`/`price` create-only, personalization): `.claude/skills/_shared/api-gotchas-listings.md`
- Variations/inventory (`update_listing_inventory`: `property_name`, `is_enabled`, `*_on_property`, no ids, price is a decimal): `.claude/skills/_shared/api-gotchas-inventory.md`
- Images, video, digital files (`upload_listing_image` alt_text+rank together): `.claude/skills/_shared/api-gotchas-media.md`
- Return policies, shop settings/sections (`create_shop_section` title <= 20 chars), shipping profiles (costs per `shipping-rule.md`, `origin_postal_code`), processing profiles, orders/receipts (`carrier_name` "Other"), payments, Google Sheets tools, reviews, user scopes: `.claude/skills/_shared/api-gotchas-shop-orders.md`
Use `etsy-docs` `get_endpoint <operationId>` for exact fields. Array fields are auto-coerced server-side (`coerceJsonLikeStrings`).

## Official Etsy policy reference library — read on demand, not preloaded

→ Read `.claude/skills/_shared/reference-misc.md` (section above, verbatim) before judging policy risk, images, AI disclosure, fees, production partners.

## Deploying to Google Antigravity

→ Read `.claude/skills/_shared/reference-misc.md` (section above, verbatim) when setting up or changing Antigravity/MCP config, or syncing skill copies.

## Handing this project to someone else

→ Read `.claude/skills/_shared/reference-misc.md` (section above, verbatim) when copying the project for another person/shop.

## Rate limits

Per API key: **5 requests/second, 5,000/day**. Be careful with loops over many listings/orders — batch where a tool supports it (e.g. `get_listings_by_ids`) instead of one call per item.

## Model usage — Haiku for research/reads, Sonnet for planning/writing (STRICT, no exceptions)

**This is a hard, non-negotiable rule, not a default or a suggestion.** Whenever work is delegated to a subagent — the `Agent` tool, or a `Workflow` script's `agent()` calls — the model choice is dictated strictly by task type:

- **Reading = always Haiku.** Any research / reading / data-gathering step — competitor `search_listings` sweeps, reading a large saved tool-result file, summarizing a listing's inventory/variation structure, pulling and aggregating live API data, scanning multiple files for a fact — **must** use the **Haiku** model (`model: "haiku"` on the `Agent` tool; `opts.model: "claude-haiku-4-5-20251001"` inside a `Workflow` script's `agent()` call). No exceptions for "this read is important" or "this file is small" — task type alone decides, not size or perceived importance. This work is mechanical extraction/aggregation, not judgment, and Haiku handles it well at a fraction of the cost and latency.
- **Writing = always Sonnet.** Any planning, synthesis, or writing step — drafting title/tags/description, deciding how to fix something, running the Copy QA Gate, writing this file or a skill file, any step that requires judgment rather than extraction — **must** stay on the main session model (Sonnet, or whatever the user is running). Never delegate this down to Haiku, ever, for any reason.

Do not blend the two in one subagent call ("read this and also decide X") — split into a Haiku read step and a Sonnet judgment step instead, even if it costs an extra round trip.

This applies retroactively to every skill's workflow, not just newly written ones: `etsy-audit-listing`, `etsy-audit-listings`, `etsy-competitor-research`, `etsy-keyword-research`, `etsy-optimize-listing`, `etsy-new-listing-copywriter`, `etsy-create-listing`, `etsy-copy-listing`, `etsy-niche-scanner`, and any other skill that delegates a research/aggregation step to a subagent should pass `model: "haiku"` on that call. If a skill's workflow text doesn't yet say this explicitly, follow this rule anyway — it overrides an unstated default, not just a documented one.

## Roadmap

→ Read `.claude/skills/_shared/reference-misc.md` (section above, verbatim) for the build roadmap.
