# System changelog

Every system change (skills, guides, scripts, server code, rules) bumps `system-version.json` and adds an entry here. The upgrade script
(`scripts/upgrade.mjs`) prints the entries between the installed version and the new one, so each entry says what changed **and what, if
anything, must be done by hand** ("Migration"). Format: `## [version] - date`.

## [3.0.0] - 2026-12-11
- Server: uploads no longer hang after a token refresh; writes need `account` when several shops are active; safer personalization and token handling; broken trending tool removed; tests added (the CI file `etsy-mcp-server/ci.yml` is not active).
- Measurement: `snapshot.mjs`, `pull-sales.mjs` (no buyer details), `weekly-review.mjs`; run daily at session start.
- Research: one procedure; separate demand, difficulty and newcomer heuristics replace "opportunity"; shared brand check.
- Listings: new title rule (about 15 words, 70-125 characters, warnings only), `listing-lint.mjs`, `delivery-footer.mjs`, category attributes, descriptive alt text. Warehouse and custom-order footer lines only when the shop DNA says so.
- Owner-supplied data is optional everywhere. CLAUDE.md slimmed; detail moved to `_shared/claude-md-*.md`.
- Claude: setup adds a confirm hook for delete, shipment and shop-settings tools.
- Migration: `node scripts/setup.mjs` (rebuilds the server, syncs skills, adds the hook), then restart the AI tool. Tell the system when a shop's warehouse or custom-order claim is true (`footer_claims` in its shop DNA).

## [2.10.0] - 2026-12-11
- New skill `etsy-publish-by-id`: a listing ID with "publish" or "draft" first asks same (light polish) or research (owner picks tags), then copies everything else 100%. No system gates in this flow; one table confirmation.
- `clone-plan.mjs` takes `--copy` (new title/description/tags, shown old -> new) and `--publish`; `clone-verify.mjs` takes `--copy`.
- Migration: `node scripts/setup.mjs --sync-skills`; restart the AI tool.

## [2.9.1] - 2026-12-05
- An update never restarts setup: no OS, key, account or Shop DNA questions on an already set up PC; existing Shop DNA is never rebuilt.
- Migration: `node scripts/setup.mjs --sync-skills`.

## [2.9.0] - 2026-12-05
- `scripts/keyword-research.mjs`: pulls, counts, picks winning listings (reviews, favorites or rank) and saves JSON plus HTML into the product folder, so raw results no longer pass through the model.
- 5-7 follow-up searches are variations of the given keywords. Chat shows the top 25 keywords.
- Title rule: 90-125 characters (max 140), 1-2 target terms, must read as a product name.
- New command `/update-project`: pulls the latest system from GitHub and verifies it.
- Migration: `node scripts/setup.mjs --sync-skills`; restart the AI tool.

## [2.8.40] - 2026-12-04
- Spreadsheet IDs removed from system files; Google Sheets is now optional, with IDs in `data/sheets.json` (`_shared/google-sheets-optional.md`).
- Migration: if you use the sheets, copy `templates/sheets.example.json` to `data/sheets.json` and paste your own spreadsheet IDs; then `node scripts/setup.mjs --sync-skills`.

## [2.8.39] - 2026-12-04
- Fresh-install ready: all account-specific names, IDs and rules removed from system files (including the one-account "no digital listings" rule).
- Removed a real API key and shared secret that were written in `project-layout.md`.
- Setup installs `uv` itself (besides npm packages); Node.js, Git and Python are listed for the owner to install.
- After setup the owner is asked which account to set up.
- Migration: run `node scripts/setup.mjs --check`. If your shop had an account-specific rule (e.g. physical products only), add it to that shop's DNA. Regenerate any Etsy app key that was written in the old guide.

## [2.8.38] - 2026-12-04
- Onboarding now delivers full logo and banner prompts from Shop DNA (layers, opacity, lifestyle vs plain references; banner references mandatory): `_shared/brand-prompt-guide.md`.
- Migration: `node scripts/setup.mjs --sync-skills`.

## [2.8.37] - 2026-12-04
- Shop sync guide: correct employee access note (personal GitHub repos have no read-only collaborator role).
- Migration: `node scripts/setup.mjs --sync-skills`.

## [2.8.36] - 2026-12-04
- Shop sync: `scripts/shop-sync.mjs` carries each shop's DNA, shop kit, listing records, sources and metrics between PCs through a private repo or folder, matched by the real Etsy shop_id.
- Migration: `node scripts/setup.mjs --sync-skills`; then once per PC `node scripts/shop-sync.mjs setup <your private repo>` and `node scripts/shop-sync.mjs sync` (guide `_shared/shop-sync-guide.md`).

## [2.8.35] - 2026-12-04
- "Update my system" command and once-per-24-hours update check: `scripts/update-check.mjs` (repo read from `system-version.json`).
- Migration: none (run `node scripts/setup.mjs --sync-skills` if skill copies differ).

## [2.8.34] - 2026-12-03
- Audit: `tag-audit.mjs --listing` explains for each current tag why it ranks or not and suggests improve, optimize or replace (audit-framework B2).
- Migration: `node scripts/setup.mjs --sync-skills`.

## [2.8.33] - 2026-12-03
- New `_shared/audit-framework.md`: performance review, featured image comparison, 100-point score, findings table, keep-or-research keyword rule.
- Audit and optimize skills now audit first and tie every change to a finding. Keyword report layout locked; dashboard rows grouped and compact.
- Migration: `node scripts/setup.mjs --sync-skills`.

## [2.8.32] - 2026-12-03
- Keyword dashboard: include/exclude words, min/max ranges, group and competition filters, per-keyword shortlist, separate shortlist table, one-click copy.
- Fixed keyword report layout in `_shared/keyword-report-structure.md` (all top 100 rows in chat).
- Migration: `node scripts/setup.mjs --sync-skills`, then `node scripts/keyword-dashboard.mjs`.

## [2.8.31] - 2026-12-03
- Keyword dashboard: `scripts/keyword-dashboard.mjs` builds `data/keyword-library/dashboard.html` (all saved research, same layout), rebuilt on every library save.
- Migration: none.

## [2.8.30] - 2026-12-03
- Keyword reports: research summary table, all keywords in tables, `keyword-library.mjs show`; skills stay project-local.
- Migration: `node scripts/setup.mjs --sync-skills`.

## [2.8.29] - 2026-12-03
- Keyword research skill rewritten: numbers breakdown (`scripts/keyword-breakdown.mjs`), competitor title/description analysis, gap report, keyword proposal the owner approves before any copy, placement check. New gate B0.
- Migration: `node scripts/setup.mjs --sync-skills`.

## [2.8.28] - 2026-12-03
- Intake template: added a comment block with the steps for choosing or creating the shipping and processing profile (country list stays only in shipping-rule.md).
- Migration: `node scripts/new-product.mjs --refresh-templates`.

## [2.8.27] - 2026-12-03
- Shipping country list APPROVED by the owner (US, UK, Japan free; the rest 5).
- Intake form: added product context (category, description notes, spec paste, included/care), research (reference links, words to avoid) and a media group (ready/generate, variant photos, AI images, real item photo); checker updated.
- Migration: `node scripts/new-product.mjs --refresh-templates`.

## [2.8.26] - 2026-12-03
- Intake form shortened: account, source link (AliExpress ID read from it), product name, material, size, selling price, variations, personalization, 2-3 keywords, notes. Cost, buyer, selling points and risk questions removed.
- New `scripts/shipping-profile.mjs`: finds the account profile that matches the shipping rule and remembers it (`data/shipping-profiles.json`), so it is created once. Needs the rule update (Japan free, once-per-account step) in `.claude/`.
- Migration: `node scripts/new-product.mjs --refresh-templates`, then `node scripts/setup.mjs --sync-skills`.

## [2.8.25] - 2026-12-03
- **One shipping rule** for every new physical listing: `.claude/skills/_shared/shipping-rule.md` (the only free / $5 country list; 3-4 day processing, 8-12 day delivery; reuse a matching profile, else create, never edit an existing one). Replaces the jewelry, AliExpress flat-table, Merchize markup and secondary_cost rules; skills, listing gates and CLAUDE.md point to it. The country list is marked PROPOSED until the owner approves it.
- Migration: run `node scripts/setup.mjs --sync-skills`. No live profile or listing is changed.

## [2.8.24] - 2026-12-03
- **Product intake form v3**: one short universal `product-details.txt` (LISTING, PRICE AND OPTIONS, PRODUCT FACTS, RESEARCH, RISK, NOTES); 7 required fields plus images. `check-product-details.mjs` and `new-product.mjs` updated; filled v2 files are still checked. Shipping is no longer asked on the form.
- Migration: run `node scripts/new-product.mjs --refresh-templates` once (old templates are backed up).

## [2.8.23] - 2026-11-26
- **Keyword bank**: every keyword research is saved in `data/keyword-bank.json` with clusters and intents (`scripts/keyword-bank.mjs`: check, ingest, stage, related, list); the model decides reuse vs new pull by a documented rule (reuse <=14 days, market data 15-30 days, pull if missing/stale/no favorites/current tag needs fresh rank, seasonal override). New guide `_shared/keyword-bank-guide.md`, standing rule in CLAUDE.md and `listing-rules.md`.
- `etsy-audit-listings` gained the batch flow (`parts/01-batch-audit-and-optimize-flow.md`): selected listings, whole-catalog audit in three tiers, audit + optimize in cohorts with a control arm. `etsy-audit-listing` reads and writes the bank. `tag-audit.mjs` now shares `termMetrics()` from `_lib.mjs`.
- Migration: none. Run `node scripts/setup.mjs --sync-skills`. The bank file is created on first ingest.

## [2.8.22] - 2026-11-26
- `etsy-audit-listing` now runs a keyword evidence audit on every audit: reads the images, checks each current tag against live Etsy top-40 results (own rank, live listings per keyword, leader strength, demand proxy), researches replacement and owner-named keywords, and proposes an optimized title, 13 tags and description (table-confirmed write, record/tags-bank/metrics bookkeeping). New part `parts/02-keyword-evidence-audit.md`.
- New helper `scripts/tag-audit.mjs` (Node only, no API calls): per-tag table with own rank, Etsy listing count, top-10 strength, freshness, favorites demand proxy, relative opportunity score.
- Migration: none. Run `node scripts/setup.mjs --sync-skills` to refresh the Codex/Antigravity skill copies.

## [2.8.21] - 2026-11-25
- Made same-turn skill sync and verification mandatory for Claude, Codex, and Antigravity in `CLAUDE.md` and `AGENTS.md`.
- Migration: none. Use the existing sync and check commands after each project skill change.

## [2.8.20] - 2026-11-25
- Added a Claude + Codex choice to the existing setup menu and documented how to use both from one Etsy project folder with shared rules, skills, and account data.
- Migration: open the same project folder in both apps. Run `node scripts/setup.mjs --tool claude,codex --check` to verify an existing setup.

## [2.8.19] - 2026-11-24
- `node scripts/setup.mjs --lean-mcp [--allow github,gmail]`: one command that blocks every non-Etsy MCP server for the project (merged into the machine-local `.claude/settings.local.json`), so only `etsy`/`etsy-docs` (plus anything allowed) load into context. Measured on one machine: the first deny pass removed ~560K deferred and loaded tool schemas. When Gmail is blocked, CLAUDE.md says to show the email draft instead of sending.
- Migration: optional, per machine: `node scripts/setup.mjs --lean-mcp --allow github`, then start a new Claude session.

## [2.8.18] - 2026-11-24
- Lower fixed context: the 32 etsy-* skill descriptions shortened (~32K -> ~10K characters, one purpose sentence + sample triggers); the full trigger text moved into each skill body under "When to use", loaded only when the skill runs.
- CLAUDE.md 53 KB -> ~34 KB: listing-creation rules (sources, DELIVERY TIME FRAME, photo verification, tags bank, listings-record, product_id, product-folder-path) moved verbatim to `_shared/listing-rules.md`, the 10-point system-change checklist to `_shared/system-change-checklist.md`; one-paragraph stubs with the essence stay inline.
- Migration: none.

## [2.8.17] - 2026-11-24
- Upgrade path hardened for the token-optimisation system and Codex: `scripts/upgrade.mjs` never touches or prunes `.codex/`, `.claude/settings*.json`, `.claude/token-optimisation/`, `.agents/token-optimisation.conf` and the token skills; `.agents/skills` is now a managed mirror; the doctor runs for the tools the machine really uses. The token system (symlinks, hooks, settings) is no longer committed: it is installed per machine from its own repo.
- `setup.mjs --tool` accepts a comma list (`claude,codex`).
- UPGRADE.md: quick answer for "upgrade my other PC from the repo link", what survives, per-machine extras (Codex, token system, disabling Sheets).
- Migration: none required. Optional: `node scripts/setup.mjs --tool codex`, then `node scripts/setup.mjs --sync-skills`; token system per UPGRADE.md step 6.

## [2.8.16] - 2026-11-24
- ChatGPT Codex (ChatGPT login) support, fully project-local: `node scripts/setup.mjs --tool codex|all` writes `.codex/config.toml` (etsy, etsy-docs; google-sheets disabled; gitignored) and skills are mirrored into `.agents/skills/` next to the token-optimisation skills. Only Codex's own trust entry for the folder is global.
- New `node scripts/setup.mjs --sync-skills` (Node, any OS) replaces the rsync/robocopy skill sync; `--check` now compares `.claude/skills` with both `.agent/skills` and `.agents/skills`.
- AGENTS.md, SETUP.md and the etsy-setup skill describe Codex. Plain ChatGPT chat cannot run local MCP; use Codex.
- Tested on macOS: Codex sees the project's etsy MCP and 33 etsy skills. Not tested on Windows or Linux. Non-interactive `codex exec` blocks MCP calls on approval (use the interactive session).
- Migration: on each machine run `node scripts/setup.mjs --tool codex` (or `--tool all`), then `node scripts/setup.mjs --sync-skills`; start Codex inside the project folder and trust it.

## [2.8.15] - 2026-11-24
- CLAUDE.md cut from 160 KB to ~53 KB: bulky reference sections moved verbatim into `.claude/skills/_shared/` (`api-gotchas-*.md`, `project-layout.md`, `ops-rules.md`, `jewelry-rules.md`, `reference-misc.md`, `skills-index.md`), each left behind as a pointer with a trigger. Safety, confirm-before-write, listings-record, tags-bank, trademark, DELIVERY TIME FRAME and sourcing rules stay inline.
- Large skills and guides (create-listing, new-listing-copywriter, copy-listing, optimize, qa-check, seo-standards, order sheet guide, etc.) sharded into `parts/` or `<name>-parts/`; the parent keeps an index with a pointer per part.
- New `_shared/routing-map.md` (task -> skill -> guide -> tool-gotcha file -> script) plus generated `.claude/token-optimisation/ROUTES.md`.
- `google-sheets` MCP disabled for this project (`disabledMcpjsonServers` in `.claude/settings.local.json`, per machine). Sheet-sync rules apply only if re-enabled.
- Migration: none for CLAUDE.md users after upgrade; to disable Sheets on another machine add `"disabledMcpjsonServers": ["google-sheets"]` to `.claude/settings.local.json`.

## [2.8.14] - 2026-11-24
- Installed the Nextbrain token-optimisation system v0.14.0 (guard-only hooks, read guard in log mode): skills `token-optimisation`, `tips`, `token-audit`, `handoff` in `.agents/skills/` (symlinked into `.claude/skills/`), a short always-on block in CLAUDE.md, deny-read for lockfiles and `*.min.js`. All 10 Nextbrain mods enabled user-wide.
- `scripts/setup.mjs --check` now skips symlinked skill folders in the skills-sync comparison (it crashed with EISDIR on them).
- Requires `sh` and `python3` for the token system only (hooks/scripts); the Etsy scripts stay Node-only. Not tested on Windows or Antigravity.
- Migration: on another machine run `sh ~/.claude/nextbrain-token-system/install.sh --hooks=guard .` (clone the token-system repo first, see START-HERE.md there); on Windows use WSL/Git Bash or skip it.

## [2.8.13] - 2026-11-20
- Set a 5–7-image generation target for single-option jewelry and required a seamless Product + Lifestyle image for every visually distinct jewelry option.
- Added verified saving of generated results inside the supplied folder and routed both host skills through the same core workflow with on-demand references.
- Migration: replace the Desktop Chat project source with the regenerated `ChatGpt/Etsy Product Image Workflow.md` if using Desktop Chat.

## [2.8.12] - 2026-11-20
- Added mixed-folder variant identification, default coverage by visible option, variant folders and a map from each option to its main photo. Claude and Antigravity open the shared photography workflow for multi-variant jobs.
- Migration: replace the Desktop Chat project source with the regenerated `ChatGpt/Etsy Product Image Workflow.md` if using Desktop Chat.

## [2.8.11] - 2026-11-20
- Expanded the jewelry image playbook with 24 specialty shot guides across everyday, men’s and women’s collections, formalwear, bridal, traditional and body jewelry.
- Migration: refresh the optional Desktop Chat project source with the exported guide.

## [2.8.10] - 2026-11-20
- Added jewelry subtype shot planning for hero, fit, construction and source fidelity. Image preparation can start from a product folder and an optional brief.
- Migration: replace the ChatGPT Project source with the refreshed standalone guide if using Desktop Chat.

## [2.8.8] - 2026-11-20
- Added a standalone ChatGPT Desktop Chat project guide generated from the shared Etsy product image skill, references and policy.
- Migration: replace the separate image-workflow project sources with the exported guide and paste its project instructions.

## [2.8.7] - 2026-11-20
- Added pre-generation shot planning, category-specific lifestyle framing and a reusable optional delivery badge brief.
- Migration: refresh the universal skill and its references in ChatGPT Project sources.

## [2.8.6] - 2026-11-20
- Added off-product overlay cleanup, English translation of useful labels, and text-based size charts to the universal image skill. Clarified duplicate source detection and source-quality reporting.
- Migration: refresh the universal skill in ChatGPT Project sources.

## [2.8.5] - 2026-11-20
- Added the universal product image preparation skill with category guidance, strict fidelity review, a required actual-item photo, and featured and size-chart exports in Final Images.
- Migration: refresh ChatGPT Project sources with the universal skill and category guidance.

## [2.8.4] - 2026-11-20
- Documented the portable product image workflow, category routing, style-reference intake and export targets. Updated gallery guidance to match current Etsy listing image policy.
- Migration: refresh the workflow and policy sources in any ChatGPT Project using them. Check pending galleries for a qualifying unedited photo where required.

## [2.8.3] - 2026-11-20
- Documented the Etsy product image preparation trigger, source image review, variant photo counts, category playbooks, and exact product preservation rule.
- Migration: none.

## [2.8.2] - 2026-11-20
- Added the `ChatGpt/` workspace and documented how to find its files and the existing Etsy image playbooks.
- Migration: none.

## [2.8.1] - 2026-10-29
- **Order addresses in AliExpress form format**: CLAUDE.md standing rule: every order shown to the owner carries the shipping address both broken down into AliExpress's "Edit shipping address" fields (country, first/last name, phone, street, apt, state, city, ZIP, delivery instructions) and as one line. Phone is not in the Etsy API and is flagged for manual entry.
- Migration: none.

## [2.8.0] - 2026-10-23
- **New MCP tool `find_taxonomy`** (`etsy-mcp-server/src/index.ts`): searches Etsy's real seller category tree by keyword (leaf categories with `taxonomy_id` and full path) or shows one category with parents and children. Public, no OAuth, tree cached per session. Closes the long-standing "no taxonomy_id lookup tool" gap. CLAUDE.md note replaced; the rule that a listing's final `taxonomy_id` comes from real reference listings is unchanged.
- Skills updated to use it: `etsy-new-listing-copywriter`, `etsy-copy-listing`, gate B3 in `listing-gates.md`, `new-listing-requirements.md`, `etsy-seo-standards.md` (mirrored to `.agent/skills/`).
- Migration: run `node scripts/setup.mjs` (or `cd etsy-mcp-server && npm run build`) to rebuild the server, then restart Claude / Antigravity. Nothing else.

## [2.7.1] - 2026-10-23
- Image rules relaxed by owner decision: **no image has to be an unedited original; every image of a listing may be AI-generated** (check and warning removed from `image-plan.mjs`, guide and gate A8b updated). **New intake question for every new listing: images ready (use the folder as is) or generate?** If generate: list the folder's images and ask which to generate before anything starts.
- Migration: none.

## [2.7.0] - 2026-10-23
- **Listing image system**: `_shared/listing-image-system-guide.md` (Etsy's official image rules read from help.etsy.com, one fixed method, recipes per product type: jewelry, clothing, print-on-demand, home decor, personalized, accessories, digital, other; raw-vs-generated rules; review checklist), `scripts/image-plan.mjs` + `scripts/_images.mjs` (`images-manifest.json` in the product/listing folder: raw vs generated, versions, Claude's review, owner approval, final upload order, Etsy checks), `gen-image.mjs --slot N [--iterate]` (regenerate from the raw refs + previous version, saved as new version), gate A8b/C0b in `listing-gates.md`, `etsy-image-studio` extended, `etsy-create-listing` points to it.
- Migration: none beyond 2.6.0 (Codex project needed for generation; the manifest and checks work without it).

## [2.6.0] - 2026-10-23
- **Image generation via Codex + ChatGPT**: new skill `etsy-image-studio`, guide `_shared/image-generation-guide.md`, script `scripts/gen-image.mjs`, CLAUDE.md standing rule. Shop text assets are saved per account in `data/shops/<account>/shop-kit/`, generated shop graphics in `data/shops/<account>/brand/`, listing images in the product staging folder / listing folder `generated/`. `etsy-shop-onboarding` now saves the setup kit there and offers the image skill.
- Migration: needs the sibling `Codex` project (logged in to ChatGPT) next to the project folder, or set `ETSY_CODEX_DIR`; its `generate-image.sh` must accept reference images (4th argument onward). Mac/Linux only (bash). Nothing else.

## [2.5.2] - 2026-10-23
- **"Etsy Order" sheet is on-demand only**: it is no longer read, written or registered automatically (new-account step 5, order lookups, setup, briefing); only when the user explicitly asks. CLAUDE.md rule + `etsy-order-sheet-sync`, `etsy-setup`, `etsy-morning-briefing`, `order-management-sheet-guide.md` updated.
- Migration: none.

## [2.5.1] - 2026-10-22
- Jewelry keyword sheet mirrored into the tags bank (`data/tags-database.json`, `rings-*` categories, source `erank-sheet`, only tag-valid keywords); format documented in `tags-database-guide.md`.
- Migration: none (the bank is local data; re-create it from the sheet if wanted).

## [2.5.0] - 2026-10-21
- **Jewelry keyword sheet integrated** ("Rings Keyword Research - eRank", id `<removed>`): new guide `_shared/jewelry-keywords-sheet-guide.md`, CLAUDE.md standing rule, gate B1c in `listing-gates.md`. The sheet itself was organised: `Keywords` got Category / Style Group / Primary Style / Extra Styles / Family / Flags / Ratio / Priority / Tag-ready columns, two live tabs `By Category` and `By Style` (with a style explorer) were added, wrong-intent rows are marked EXCLUDE, numbers stored as text were converted to real numbers. 73 seed terms from the `Styles & Types` tab were added to `Keywords` (Status `TO RESEARCH`, no numbers, hidden from the views) so `Keywords` is the one complete list.
- Migration: none for the system files. Anyone using their own copy of the sheet must give the `google-sheets` MCP access to it and replace the spreadsheet id in the guide and CLAUDE.md.

## [2.4.0] - 2026-10-21
- **Every new listing starts by asking for the product folder path** (CLAUDE.md STRICT rule, gate A0, Step 0 of `etsy-create-listing`): never guessed, and everything in the folder (images, video, text/instruction files, sheets, documents) is used. New `scripts/product-folder.mjs` resolves the path on any OS (absolute, `~`, relative, or just the folder name under `Add Product/`, also with `[draft]`/`[active]`/` - created`) and prints the full inventory, all text, the featured/size-chart/AI-looking files and the intake check.
- Migration: none.

## [2.3.0] - 2026-10-21
One better intake template for every product, checked before listing.
- `templates/product-details/product-details.txt` (v2, "KEY: value", [REQUIRED]/[BEST]/[CLAUDE] tags) replaces the separate AliExpress and Jewelry templates and adds source, buyer/occasions, USPs, keywords, risk answers (brand/AI/watermark), dimensions, cost/price, personalization details, media notes and apparel/digital extras. The stale shipping/return lines are removed.
- `scripts/check-product-details.mjs` (missing required fields, conflicts, margin), `scripts/new-product.mjs` (create a product folder, `--refresh-templates` for the local `_template` copies).
- Migration: run `node scripts/new-product.mjs --refresh-templates` to refresh your local `Add Product/*/_template` files (old ones are saved as `product-details.backup-<time>.txt`); products already filled in the old format keep working, Claude reads them as before.

## [2.2.0] - 2026-10-21
Complete live-listing sync, exact clone to another account, new-listing checklist.
- **Complete local copy of live listings**: new MCP tools `get_listing_snapshot` (everything about up to 10 listings in one labelled call) and `get_shop_profiles`; `scripts/ingest-snapshot.mjs` builds
  `raw/snapshot.json`, a full `record.json` (variants, personalization, profiles, buyer price...) and **downloads the image/video files**; `local-integrity` flags `no-snapshot` / `snapshot-incomplete` / `media-not-downloaded`.
- **Exact clone** (`etsy-clone-exact`, `scripts/clone-plan.mjs`, `scripts/clone-verify.mjs`): a listing is copied to another account field for field; only Etsy's own hard limits can stop it, everything else is a warning.
- `_shared/new-listing-requirements.md`: one page of what a new listing needs (owner vs system vs Etsy).
- Migration: rebuild the MCP server (`node scripts/setup.mjs`) and **restart Claude/Antigravity** so `get_listing_snapshot` / `get_shop_profiles` appear. Existing records stay valid; run a deep sync (`etsy-sync-check`, Layer 2b) to turn legacy records into complete ones.

## [2.1.0] - 2026-10-21
Evidence-based listing optimization, actual sale prices, upgrade system.
- **Titles use the full allowed length** (target 135-140, never above 140), filled with distinct evidenced keyword phrases, never padding (owner decision).
- **Rank-first titles are data-driven**: `scripts/keyword-stats.mjs` (exact-phrase metrics, term type, tag tiers/slots, like-for-like and **sale-price** statistics,
  rank gradient, own-shop gaps), `scripts/term-file.mjs`, `scripts/merge-buyer-prices.mjs`; research lives in `data/research/<category>/<date>/`.
- **Tag slot model** + ready-made 13-tag templates (`_shared/tag-templates.md`); tag tiers replace the "half the sample" bar; tags database gets `source: market|own`.
- **Actual sale price**: new MCP tool `get_buyer_prices` (list price, sale price after promotions, discount %, end date) and upgraded `search_listings`
  (`currency`, `taxonomy_id`, `buyer_country`, `include_description`, `original_created`, `num_favorers`...). Every price analysis reports list AND sale price. The pricing rule itself is unchanged: the owner decides prices.
- **Measurement loop**: `_shared/measurement-guide.md`, weekly snapshots now carry `title_hash`/`tags_hash`, change log `data/metrics/<account>-changes.jsonl`.
- **Compatibility rule** (macOS + Windows, Claude + Antigravity) in CLAUDE.md; `setup.mjs --check` verifies both skill copies match.
- **Upgrade system**: `scripts/upgrade.mjs`, `UPGRADE.md`, skill `etsy-system-upgrade`.
- Migration: rebuild the MCP server (`node scripts/setup.mjs`) and **restart Claude/Antigravity** so the new `get_buyer_prices` / `search_listings` arguments appear. No data migration needed (all new data files are created on first use).

## [2.0.0] - 2026-10-07
Shop lifecycle, risk and cross-platform setup.
- New skills: `etsy-shop-onboarding` (Shop DNA, setup kit, 7-day launch plan), `etsy-risk-scan`, `etsy-sync-check`, `etsy-setup`; `_shared/listing-gates.md` (one ordered gate checklist).
- Helper scripts ported to Node (`local-integrity`, `sync-diff`, `risk-prefilter`); cross-platform `scripts/setup.mjs` (+ `setup.sh`, `setup.cmd`), `SETUP.md`, `AGENTS.md`/`GEMINI.md`/`.agent/rules` for Antigravity.
- Branded-product rule: ask once, the user's yes is final. Media is uploaded by Claude as part of listing creation.
- Migration: run `node scripts/setup.mjs` (Python helper scripts are gone; Node >= 18 required). New data folders (`data/shops`, `data/metrics`...) are created on first use.

## [1.0.0] - 2026-07
Initial system: Etsy MCP server (multi-account), 23 skills, local data store (`data/`), Windows + Claude only.
- Layout change 2026-07-31: the data store moved from `etsy-mcp-server/data/` to `data/` at the project root and staging to `Add Product/`.
  `scripts/upgrade.mjs` moves a leftover `etsy-mcp-server/data/` to `data/` when `data/` does not exist.
