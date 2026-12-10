# Etsy Management System

Local MCP-based system for managing Etsy shop(s) through Claude; several Etsy accounts can be connected (one OAuth run per account, no code changes).

This file holds the rules in force: trigger, core and path. **Read the named file before doing that task.** Long text of the shortened rules, verbatim: `.claude/skills/_shared/claude-md-listing-detail.md` and `claude-md-system-detail.md`; if a detail file disagrees with this file, this file wins.

## Session start (every session, in this order)

1. **Updates:** `node scripts/update-check.mjs --auto` once (self-limited to one check per 24 hours). Say nothing if it skipped or is up to date; if it updated, report old -> new version and the "Migration" lines, and ask for a restart of the AI tool.
2. **Measurement:** `node scripts/snapshot.mjs --auto` then `node scripts/pull-sales.mjs --auto` (once a day, read-only, no buyer names or addresses). Report only the lines they print.
3. **Shop sync:** `node scripts/shop-sync.mjs sync --auto`. Say nothing if it prints nothing; report downloads, conflicts, skipped accounts and "NO SHOP DNA".

## Standing rule — system updates from GitHub (owner instruction 2026-12-04)

- **"Update my system" / "system update karo":** run `node scripts/update-check.mjs` (this command is the owner's approval, no second yes), then follow the "Migration" lines, run `node scripts/setup.mjs --check` and report.
- If it stops (local edits, local commits, offline), report that; never force, reset or discard anything. Pushing to GitHub happens only when the owner asks.
- Owner gives the GitHub link or says upgrade: `UPGRADE.md`, skill `etsy-system-upgrade`.

## Standing rule — measure every day, and owner data is optional (owner instruction 2026-12-11)

- Daily pulls: Session start, step 2. Weekly or on "weekly review": `node scripts/weekly-review.mjs`.
- **Everything the owner could supply is optional** (product cost, Etsy Stats or Ads screenshots, real photos, supplier claims, partner info): never block, never nag; leave that part out of the report. Only what Etsy's API itself requires is required. (The sources rule for new supplier listings is unchanged.)
- No search-volume data exists and no ranking or sales result is ever promised.

## Standing rule — each shop's DNA and overview travels with the shop (owner instruction 2026-12-04)

- After a Shop DNA, launch plan or shop kit change, and on "shop data sync karo": `node scripts/shop-sync.mjs sync`. On a new PC, an employee install, or a missing `shop-dna.json`: run `node scripts/shop-sync.mjs identify` and sync before offering onboarding.
- Shops are matched by the real Etsy shop_id, never the local name. Shop data goes only to the owner's private repo or folder, **never** to this system repo. Setup and limits: `.claude/skills/_shared/shop-sync-guide.md`.

## Routing — read this first

Task → skill → guide → tool-gotcha file → script: `.claude/skills/_shared/routing-map.md`. File list: `.claude/token-optimisation/ROUTES.md`. Skill index: `.claude/skills/_shared/skills-index.md`. Open only the row you need; sharded files open via their parent index.

## Standing rule — an existing install is never set up again (owner instruction 2026-12-05; the only place this rule lives)

An update (`/update-project`, "update my system", the daily check) is **not** a new install. If the project is already built and has connected accounts, do not start `etsy-setup`, do not ask for OS, tool, keys or which account to set up, and do not offer onboarding. A shop with `data/shops/<account>/shop-dna.json` is onboarded: use it, never rebuild or re-ask it unless the owner asks. A missing DNA after an update: first try `node scripts/shop-sync.mjs sync`; if still missing, say so once, and build it only when the owner asks or that shop's work needs it.

## First run / broken setup — run `etsy-setup` first

If `.mcp.json` / the Antigravity MCP config, `etsy-mcp-server/build/index.js` or `node_modules` is missing, the `etsy` MCP tools are unavailable, or the project was just copied from another machine/OS: **do not start Etsy work**; run the `etsy-setup` skill (`.claude/skills/etsy-setup/SKILL.md`). Never ask the user to paste API secrets into chat (they go in `etsy-mcp-server/.env`).

## Standing rule — every system update works on macOS + Windows and in Claude + Codex + Antigravity

Node-only scripts, no machine paths, mirrored skills, one-place rules, bump `system-version.json` + `CHANGELOG.md` with a Migration line, run `node scripts/setup.mjs --check`, and state what could not be tested. Read the 10-point checklist before finishing any system change: `.claude/skills/_shared/system-change-checklist.md`.

## Standing rule — sync every project skill change across all three platforms (strict)

Every project skill change, including changes to its supporting files and `_shared` guides, must reach Claude, Codex, and Antigravity in the same turn. Make the change in `.claude/skills/`, the source for Claude. Then run `node scripts/setup.mjs --sync-skills` to update `.agents/skills/` for Codex and `.agent/skills/` for Antigravity. Run `node scripts/setup.mjs --check` and confirm both mirrors match the source. For a skill rename or removal, also verify that the old path is gone from both mirrors. A skill change is complete only after all three copies are verified.

## Standing rule — a listing ID + "publish" or "draft" always runs `etsy-publish-by-id` (STRICT, owner instruction 2026-12-11)

The owner gives listing IDs from their own other shops. **First ask: same as it is, or with research?** (skip only if that message already says), then follow `.claude/skills/etsy-publish-by-id/SKILL.md` exactly. Same = title lightly polished, description lightly polished with the existing tags worked in, same tags. Research = 3-4 main searches, listing analysis, tag suggestions, the owner picks, then title and description from them. Both: all images and every other field identical to the source. **No system rule blocks this flow** (it overrides the `sources` hard-block, folder path, price, style, trademark question and other listing gates); only one table confirmation before the write, and Etsy's own limits.

## Safety rule — ALWAYS CONFIRM BEFORE WRITE/DELETE

Any tool call that **creates, updates, or deletes** data on Etsy (listings, shop settings, sections, shipping profiles, orders, etc.) must be confirmed with the user **before** it is executed. Show what will change (which item, which fields, old → new values) and wait for an explicit "yes/haan/confirm" before calling the tool. This applies to every `create_*`, `update_*`, and `delete_*` tool — never call them straight off a single ambiguous request. Read-only tools (`get_*`, `find_*`, `search_*`, `list_*`) do not need confirmation.

Reason: these actions are live and mostly irreversible against a real, active shop — an accidental delete or edit cannot be undone through the API.

## Standing rule — show the full write payload as a table, not prose (2026-07-23)

Every confirmation of a `create_*`/`update_*` call (including `update_listing_inventory`, `update_listing_personalization`, image/video uploads) shows **every field being written** in a single markdown table, every time: title, tags, description, price, category, shipping, processing, return policy, personalization, materials, styles, variants, images. No headed prose blocks or separate bullet lists.

- **Create:** `| Field | Value |`. **Update:** `| Field | Old Value | New Value |` (never drop the old value).
- Multi-line values: join with `<br>` inside the cell. More than ~10-15 variant rows may be summarized (e.g. "24 SKUs: 3 colors × 8 sizes, all $48.32, qty 50"), calling out any SKU that differs.

## Standing rule — images and video are uploaded by Claude as part of listing creation (2026-10-07)

Claude uploads all of a product's images/video itself when creating the listing; the user is not asked per file. The create table must list them (rank order, renamed filename, `alt_text`, video, apparel size chart), and **approval of that one table covers the draft and all its uploads** — the single exception to one confirmation per write. Uploading onto an **existing** listing is still its own confirmed write. Verify the applicable Etsy image policy before the create confirmation. Upload order, local copies, missing files: `claude-md-listing-detail.md`.

## Standing rule — every new listing starts by asking for the product folder path

**First action for any new listing: ask "Is product ke folder ka path kya hai?" and wait**; then run `node scripts/product-folder.mjs "<path>"`, look at the images, read every text file, summarise contents/gaps to the owner before drafting. Not for clone/copy/optimize/seasonal or publish-by-ID. Full rule: `.claude/skills/_shared/listing-rules.md`.

## Standing rule — one ordered gate checklist for every listing create/clone/rewrite (2026-10-07)

`.claude/skills/_shared/listing-gates.md` is the single ordered list of mandatory gates; follow it. If a skill disagrees with it or this file, the checklist and this file win — fix the skill. **When adding a new mandatory rule, add it to the checklist too.**

## Standing rule — what a new listing needs, and the intake template (2026-10-21)

- "What do I need for a new listing?" is answered from `.claude/skills/_shared/new-listing-requirements.md`; keep it current when a gate changes.
- Intake file `product-details.txt` ("KEY: value", v3; canonical `templates/product-details/product-details.txt`). New folder: `node scripts/new-product.mjs`. **Before every listing run `node scripts/check-product-details.mjs "<folder>"`.** Fields and options: `claude-md-listing-detail.md`.

## Standing rule — every product carries a sourcing record (`sources`) and a `product_id`

- **Hard blocker:** no `create_draft_listing` until at least one source (supplier link or plain text) is confirmed; stored as a `sources` array in `data/product-registry.json`, mirrored in every listing record of that `product_id`, and propagated to all accounts carrying the product.
- Every listing record carries a `product_id`, resolved against `data/product-registry.json` (reuse for the same design on another account, else mint a slug). Check the registry before any new publish.
- Full rules: `.claude/skills/_shared/listing-rules.md`.

## Standing rules — listing bookkeeping (same turn, no confirmation needed)

Full rules: `.claude/skills/_shared/listing-rules.md`.

- **Listings-record JSON is mandatory** on every draft/publish/update: write or sync `data/listings/<account>/<listing_id>/record.json` (every live field, variants, images, personalization); create a missing record from live state.
- **Tags database (STRICT):** after every draft/publish/tag edit save all final tags into `data/tags-database.json` (no duplicate tag per category, increment counts); before every new draft check the bank by product type and show the saved tags first.
- **Keyword bank:** save every research with `node scripts/keyword-bank.mjs ingest`; run `keyword-bank.mjs check` before any new pull, reuse fresh research (<=14 days; 15-30 days for market data/candidates), and report "reused X, pulled Y". Guide: `keyword-bank-guide.md`.

## Standing rules — writing listing copy

- **Verify claims against the photo:** before writing any claim about how the product looks or is built, open the featured image (and others) with Read and check closures, construction, silhouette, material, color; never copy spec-sheet claims the photo contradicts. (`listing-rules.md`)
- **DELIVERY TIME FRAME:** every description (create or any later description edit) ends with this block, day ranges computed from that listing's real processing + shipping profiles (US line, slowest international line); its no-returns line must match `return_policy_id`. Build it with `node scripts/delivery-footer.mjs` (warehouse and custom-order lines only when `shop-dna.json` `footer_claims` says they are true). (`listing-rules.md`)
- **Complete, then check by script:** before every create/update confirmation table run `node scripts/listing-lint.mjs`. Fill category attributes (`node scripts/attributes-plan.mjs`, values only from the photo or spec, shown in the same table). The first description sentence says what the item is; alt text describes what the photo shows. Existing live listings change only through a confirmed table.
- **Copy QA Gate** (in `.claude/skills/_shared/etsy-seo-standards.md`): no em dashes, grade 5-7 reading level, no AI-tell phrasing, no misleading claims, not copied verbatim from competitors, shop's voice. Run it on drafted title/tags/description **before** showing it **and again immediately before** `create_draft_listing`/`update_listing`.

## Standing rule — keyword breakdown and owner approval before any listing copy (2026-12-03)

Every create, copy, rewrite and optimize follows the `etsy-keyword-research` skill: pull, show the full keyword breakdown with numbers, analyse how competitors write titles and descriptions, report gaps, propose keywords with where each goes and why, **wait for yes**, then write (title rule below) and run `node scripts/keyword-breakdown.mjs check`. Report layout is fixed: `.claude/skills/_shared/keyword-report-structure.md`.

## Standing rule — rank-first title formula + evidence-based tags

A listing title is never written from the supplier text or from memory. All research follows **one** procedure, the `etsy-keyword-research` skill: pulls are made and counted by `node scripts/keyword-research.mjs`, and the model quotes the script's numbers, never counting by eye. Demand, difficulty and newcomer columns are heuristics, not search volume.

**Title (owner instruction 2026-12-11; replaces 90-125):** item name first, a clear readable product name; about 15 words or fewer; no repeated words; target 70-125 characters, never above 140; no sale or shipping words; 1-2 target terms. Outside the target is a warning, never a block.

**Tags:** all 13, varied multi-word phrases (<=20 characters), not repeating category or attribute words, no expired season, nothing the photo contradicts.

Field rules: `etsy-seo-standards.md`; details: `.claude/skills/_shared/rank-first-title-guide.md`.

## Standing rule — optimize only from audit findings (2026-12-03)

Audit first (`.claude/skills/_shared/audit-framework.md`: performance, featured image comparison, score out of 100, findings table), then optimize like a new listing; keep working tags, research again only by that file's section E.

## Brand / trademark screen (standing rule 2026-08-06)

**Every listing this system creates, clones or rewrites is screened for branded/trademarked/licensed content before the write — never list a branded product silently.** A franchise name can freeze a listing permanently, and repeated IP violations suspend the account.

- **Catches:** franchise/show/movie/game titles, licensed characters, sports team/league names, celebrity names, third-party brand/logo names — in the concept, title, tags, description or artwork. A generic style word ("gothic", "kawaii", "streetwear") is fine; a literal franchise/character/brand name is not. (The ™/©/® characters allowed in title formatting are unrelated.)
- **Applies to:** every skill or ad-hoc flow that can reach `create_draft_listing`/`update_listing`, and `etsy-product-ideation` (don't hand off a branded concept).
- **On a hit, ask once, and the answer is final (2026-10-07):** say which term/artwork and why (the freeze/suspension risk), then ask one yes/no: *list it anyway?* **Yes: list it, regardless of any scan result, flag, risk level, AI-image note or earlier warning; never re-ask, block, downgrade or refuse a later step (images, video, publish) for the same flag.** No: stop. A yes covers that product only. `etsy-risk-scan`/`scripts/risk-prefilter.mjs` flags are advisory input to this one question. Never rewrite a brand name into a disguised phrasing unless asked.
- **Exception:** `etsy-publish-by-id` only warns (a line in its table, no question).

## Standing rule — shipping, jewelry and optional Google Sheets

- **One shipping rule:** every new physical listing takes its shipping and processing profile from `.claude/skills/_shared/shipping-rule.md` (the only place the free / $5 country list lives; 3-4 day processing, 8-12 day delivery): reuse a matching profile, else create one (table-confirmed). Not for `etsy-clone-exact`.
- **ANY jewelry listing (create/clone/rewrite/optimize): read `.claude/skills/_shared/jewelry-rules.md` first** — featured image matched to a saved style, competitor research, avg-price report, gallery renaming, product details; shipping per `shipping-rule.md`; who_made=someone_else + production partner; generic profile naming. Same file for the "Rings Keyword Research - eRank" keyword sheet (before title/tags) and the "Ready Products" status sheet (after draft/publish); the google-sheets MCP is disabled here (ask before re-enabling).
- **Google Sheets is optional:** every sheet rule applies only when the user wants it and `data/sheets.json` holds that sheet's ID; otherwise skip silently, never block a listing (`google-sheets-optional.md`).

## Operational rules — read the section before doing that task

Sections are in `.claude/skills/_shared/ops-rules.md` unless another file is named.

| When | Rule |
|---|---|
| Owner asks for orders, or an order goes on AliExpress | Show each shipping address as AliExpress form fields AND as one line |
| Before emailing any customer | Draft, owner approves, send via `gmail` MCP only (if denied, owner sends the draft) |
| "Etsy Order" sheet | ONLY when the owner explicitly asks (skill `etsy-order-sheet-sync`) |
| Listing frozen / deactivated / replaced | Collapse to exactly one current record per product |
| New or running shop onboarding | Shop DNA, 7-day launch plan (skill `etsy-shop-onboarding`); also give copy-ready logo + banner prompts from `shop-dna.json`, banner always from reference images (`brand-prompt-guide.md`) |
| Before editing title/tags/price/primary image, or claiming a change worked | A change is judged by measurement, not belief |
| Price rule, experiments E1-E4, catalog fit | Pending owner decisions of 2026-10-21 |
| Before batch publish, or monthly | Account risk scan (skill `etsy-risk-scan`) |
| After batches of edits, or weekly | Verify local records against live Etsy (skill `etsy-sync-check`) |
| Capturing/syncing a live listing | Save it COMPLETELY (`get_listing_snapshot`, `ingest-snapshot.mjs`) |
| Copy a listing "as it is" | Exact clone, 100%, no blocks (skill `etsy-clone-exact`) |
| Before generating any image | Ask ready-vs-generate; generate via Codex (`etsy-image-studio`, `gen-image.mjs`), saved per shop and listing |

## Standing rule — when a live API call errors, fix it AND document it

On a `create_*`/`update_*` error this project didn't know: diagnose with `etsy-docs` `get_endpoint` (don't guess from the error text), fix it, and document it with the **exact error message**: server bug → `etsy-mcp-server/src/index.ts`, `npm run build`, tell the user to restart the session; skill gap → that skill's `SKILL.md` (then the three-platform sync); project-wide → the "Which tool to call" section below. The same live-API error should never happen twice.

## Project layout and accounts

Key paths: `data/` (local stores, gitignored), `Add Product/` (staging), `scripts/` (Node helpers), `etsy-mcp-server/` (server + credentials), `.claude/skills/` (+ mirrors `.agent/skills/`, `.agents/skills/`), `.claude/skills/_shared/` (guides). Full layout, account store and connecting a new account (`etsy-mcp-server/oauth-setup.js`, one run per account, **remote flow by default**): `.claude/skills/_shared/project-layout.md`. MCP servers in `.mcp.json` (`etsy`, `etsy-docs`, `google-sheets` and its `mcp<2` pin): `claude-md-system-detail.md`.

### Session account context

Once the user names the account (or gives keys to connect one), it is the active account for the session: pass it as `account` on every tool call without asking again; re-confirm only if the user names another or the shop is ambiguous. No account name is built in; after a new install ask which one to set up. `list_accounts` / `set_default_account` show and switch accounts.

## Which tool to call — quick map

Exact field names for any endpoint: `etsy-docs` `get_endpoint <operationId>` (don't keep a duplicate field reference here). String arguments shaped like JSON arrays/objects are auto-coerced server-side (`coerceJsonLikeStrings`).

**Read the gotcha file BEFORE any call in that group** (`.claude/skills/_shared/`):

- Public reads, `search_listings`, own-listing read/write (`create_draft_listing`, `update_listing`, personalization): `api-gotchas-listings.md`
- Variations/inventory (`update_listing_inventory`): `api-gotchas-inventory.md`
- Images, video, digital files (`upload_listing_image`: alt_text+rank together): `api-gotchas-media.md`
- Return policies, shop settings/sections, shipping and processing profiles, orders/receipts, payments, Sheets tools, reviews, user scopes: `api-gotchas-shop-orders.md`

**Rate limits** per API key: 5 requests/second, 5,000/day. Batch where a tool supports it (e.g. `get_listings_by_ids`).

## Reference — read on demand

`.claude/skills/_shared/reference-misc.md`: official Etsy policy library (before judging policy risk, images, AI disclosure, fees, production partners); Antigravity/MCP config setup or changes and skill-copy syncing; handing the project to another person/shop; build roadmap.

## Model usage — Haiku for research/reads, Sonnet for planning/writing (STRICT, no exceptions)

**A hard rule for all delegated work** (`Agent` tool or `Workflow` `agent()` calls), in every skill, whether or not the skill says so:

- **Reading = always Haiku** (`model: "haiku"`; in a Workflow `opts.model: "claude-haiku-4-5-20251001"`): research, data gathering, competitor sweeps, large tool-result files, inventory summaries, live-data aggregation, multi-file scans. Task type alone decides, not size or importance.
- **Writing = always Sonnet** (the main session model, or whatever the user is running): planning, synthesis, drafting title/tags/description, deciding fixes, Copy QA, writing this file or a skill. **Never delegate it down to Haiku.**
- Never blend the two in one subagent call: split into a Haiku read step and a Sonnet judgment step.

<!-- TOKEN-OPTIMISATION:BEGIN -->
## Token optimisation
- Token rules (`.agents/skills/token-optimisation/`): locate first (`.claude/token-optimisation/ROUTES.md` area, then CODEMAP/code graph/`grep -n`), read ranges, only what the task needs; no re-read of unchanged files (except after compaction or a tool change); cap command output.
- Never use or switch to the strongest model (Fable) unasked: ask the owner first (`rules/models.md` L6).
- Tiny clear request: say it back in one line and do it. Bigger: short plan, 1-3 questions with defaults, wait for yes.
- No recaps or file dumps in replies. Guarded big files are queried, not opened (`rules/bigfiles.md`).
- `/tips` (Claude) or `$tips` (Codex) lists every optimisation.
- Flagged expensive session: offer `rules/session-review.md`.
- Owner says the token system was updated: run `sh .agents/skills/token-optimisation/scripts/update.sh`, then follow its report.
<!-- TOKEN-OPTIMISATION:END -->
