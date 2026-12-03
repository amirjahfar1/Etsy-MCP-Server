# Etsy Management System

This project is a local MCP-based system for managing Etsy shop(s) through Claude. The architecture supports multiple connected Etsy accounts; only one is connected today, but adding another is just running the OAuth helper again with a new name — no code changes needed.

## Standing rule — system updates from GitHub (owner instruction 2026-12-04)

- **Start of every session:** run `node scripts/update-check.mjs --auto` once. The script limits itself to one check per 24 hours. Say nothing if it skipped or is up to date; if it updated, report old -> new version and the "Migration" lines, and ask for a restart of the AI tool.
- **"Update my system" / "system update karo":** run `node scripts/update-check.mjs` (this command is the owner's approval, no second yes), then follow the "Migration" lines, run `node scripts/setup.mjs --check` and report.
- If it stops (local edits, local commits, offline), report that; never force, reset or discard anything. Pushing to GitHub happens only when the owner asks.

## Standing rule — each shop's DNA and overview travels with the shop (owner instruction 2026-12-04)

- **Start of every session:** after the update check, run `node scripts/shop-sync.mjs sync --auto`. Say nothing if it prints nothing; report downloads, conflicts, skipped accounts and "NO SHOP DNA".
- After a Shop DNA, launch plan or shop kit change, and on "shop data sync karo": `node scripts/shop-sync.mjs sync`. On a new PC, an employee install, or a missing `shop-dna.json`: run `node scripts/shop-sync.mjs identify` and sync before offering onboarding.
- Shops are matched by the real Etsy shop_id, never the local name. Shop data goes only to the owner's private repo or folder, **never** to this system repo. Setup and limits: `.claude/skills/_shared/shop-sync-guide.md`.

## Routing — read this first

Task → skill → guide → tool-gotcha file → script: `.claude/skills/_shared/routing-map.md`. File list: `.claude/token-optimisation/ROUTES.md`. Open only the row you need; sharded files open via their parent index.

## First run / broken setup — run `etsy-setup` first (explicit user instruction, 2026-10-07)

If any of these is true — no `.mcp.json` (Claude) or no Antigravity MCP config, `etsy-mcp-server/build/index.js` or `node_modules` missing, the `etsy` MCP tools are unavailable/failed to connect, or the project was just copied from another machine/OS — **do not start Etsy work.** Run the **`etsy-setup`** skill (`.claude/skills/etsy-setup/SKILL.md`): it asks **which OS (macOS / Windows / Linux) and which AI tool (Claude / Antigravity / both)**, runs `node scripts/setup.mjs`, verifies with `node scripts/setup.mjs --check`, and then guides connecting a shop and onboarding. Never ask the user to paste API secrets into chat — they go in `etsy-mcp-server/.env` (edited by the user, or typed into the setup script's own prompt in their terminal).

## Standing rule — every system update must work on macOS + Windows and in Claude + Codex + Antigravity

Every change must work on macOS + Windows and in Claude + Antigravity + Codex: Node-only scripts, no machine paths, mirror skills (`node scripts/setup.mjs --sync-skills`), one-place rules, bump `system-version.json` + `CHANGELOG.md` with a Migration line, run `node scripts/setup.mjs --check`, and state what could not be tested. Read the 10-point checklist before finishing any system change. Full rule (verbatim): `.claude/skills/_shared/system-change-checklist.md`.

## Standing rule — sync every project skill change across all three platforms (strict)

Every project skill change, including changes to its supporting files and `_shared` guides, must reach Claude, Codex, and Antigravity in the same turn. Make the change in `.claude/skills/`, the source for Claude. Then run `node scripts/setup.mjs --sync-skills` to update `.agents/skills/` for Codex and `.agent/skills/` for Antigravity. Run `node scripts/setup.mjs --check` and confirm both mirrors match the source. For a skill rename or removal, also verify that the old path is gone from both mirrors. A skill change is complete only after all three copies are verified.

## Safety rule — ALWAYS CONFIRM BEFORE WRITE/DELETE

Any tool call that **creates, updates, or deletes** data on Etsy (listings, shop settings, sections, shipping profiles, orders, etc.) must be confirmed with the user **before** it is executed. Show what will change (which item, which fields, old → new values) and wait for an explicit "yes/haan/confirm" before calling the tool. This applies to every `create_*`, `update_*`, and `delete_*` tool below — never call them straight off a single ambiguous request. Read-only tools (`get_*`, `find_*`, `search_*`, `list_*`) do not need confirmation.

Reason: these actions are live and mostly irreversible against a real, active shop — an accidental delete or edit cannot be undone through the API.

## Standing rule — no digital/download listings on abbas_etsy (explicit user instruction, 2026-07-29)

`abbas_etsy` only sells physical products. Never create a digital/download listing (`type: "download"` or `"both"`, or any listing whose deliverable is a downloadable file — SVG/PNG/AI bundles, digital templates, etc.) on this account. This applies to every skill/flow that creates or clones listings (`etsy-create-listing`, `etsy-copy-listing`, `etsy-new-listing-copywriter`, `upload_listing_file`, or any ad-hoc draft) — if a request would result in a digital listing and the target account is `abbas_etsy`, stop and flag it to the user rather than proceeding (suggest `itrat_etsy` instead, since that's where this shop's whole SVG/digital line already lives — see `data/product-registry.json`). Physical listings for `abbas_etsy` are unaffected by this rule.

## Standing rule — show the full write payload as a table, not prose (explicit user instruction, 2026-07-23)

Whenever confirming a `create_*`/`update_*` call before executing it (per the safety rule above), present **every field being written** as a single markdown table, not a mix of headers, bullet lists, and blockquotes. This applies to `create_draft_listing`, `update_listing`, `update_listing_inventory`, `update_listing_personalization`, `upload_listing_image`/`upload_listing_video`, and every other confirmed write: title, tags, description, price, category, shipping, processing, return policy, personalization, materials, styles, variants, images — all of it goes in the table, not just the "easy" fields. This replaces the old habit of showing title/tags/description as headed prose blocks and the rest as a separate bullet table; going forward, everything about to be written is one table, shown before the write, every time.

- **Create calls** (nothing to compare against): two columns, `| Field | Value |`.
- **Update calls**: three columns, `| Field | Old Value | New Value |` — this is what actually satisfies the Safety rule's "old → new values" requirement above; a 2-column table on an update silently drops the old value the safety rule requires showing.
- **Multi-line fields in a cell** (a full description with paragraph breaks, a long tag list): join line breaks with `<br>` inside that cell so the table itself doesn't break — a raw blank line inside a markdown table cell splits the row. Variant matrices with more than ~10-15 rows may be summarized (e.g. "24 SKUs: 3 colors × 8 sizes, all $48.32, qty 50") rather than listed one row per SKU, to keep the table itself readable — call out any per-SKU value that actually differs instead of listing every identical row.

## Standing rule — when a live API call errors, fix it AND document it

Whenever a `create_*`/`update_*` call to the Etsy API fails with an error this project didn't already know about (a missing required field, a field-name mismatch, an unexpected format rule, an API limit) — don't just patch it in the moment for that one call and move on:

1. **Diagnose the real cause** — check the exact field/requirement via the `etsy-docs` MCP (`get_endpoint` for the operationId), don't guess from the error text alone.
2. **If it's a bug in this server's code** (`etsy-mcp-server/src/index.ts`) — fix it, rebuild (`npm run build`), and tell the user the running MCP server needs a session restart to pick up the new build (it won't reload itself mid-session).
3. **If it's a genuine Etsy API requirement a skill's field-gathering step didn't ask for** — update that skill's `SKILL.md` so the next run asks for/handles it upfront instead of discovering it live again. Name the **exact error message** the API returned next to the fix, not just a vague "handle this correctly" — that's what makes the note findable next time a similar error shows up. Follow the standing three-platform skill sync rule above.
4. **If it's project-wide knowledge** (not specific to one skill's flow, e.g. a generic-dispatcher fix or a field quirk that affects multiple tools) — add it to this file's "Which tool to call" section instead of a single skill.

The goal: this system gets more reliable with use — the same live-API error should never happen twice.

## Standing rule — every keyword research is saved in the keyword bank (clusters), and fresh research is reused (explicit user instruction, 2026-11-26)

Save every Etsy keyword research with `node scripts/keyword-bank.mjs ingest` (cluster + intent) into `data/keyword-bank.json`; before any new pull run `keyword-bank.mjs check` and decide: reuse fresh research (<=14 days; 15-30 days for market data/candidates) or pull new (missing, stale, no favorites data, a current tag needing a fresh own rank, seasonal window, owner request), and report "reused X, pulled Y". Full rule: `.claude/skills/_shared/keyword-bank-guide.md`.

## Standing rule — the listings-record JSON is mandatory on every draft/publish/update

Every draft/publish/update writes or syncs `data/listings/<account>/<listing_id>/record.json` in the same turn (no confirmation needed): every live field, variants, images, personalization; create a missing record from live state. Full rule (verbatim): `.claude/skills/_shared/listing-rules.md`.

## Standing rule — verify physical/construction claims against the actual photo before writing copy

Before writing any claim about how the product looks or is built, open the featured image (and others) with Read and check closures, construction technique, silhouette, material, color; never copy spec-sheet claims the photo contradicts. Full rule (verbatim): `.claude/skills/_shared/listing-rules.md`.

## Standing rule — jewelry listings match the featured image to a saved aesthetic/style before writing copy

→ Read `.claude/skills/_shared/jewelry-rules.md` (section above, verbatim) for ANY jewelry listing (create/clone/rewrite/optimize): style match to featured image, competitor research, avg-price report, gallery renaming, product-details sections.

## Standing rule — every listing description carries a computed DELIVERY TIME FRAME block

Every description (create or any later description edit) ends with the fixed DELIVERY TIME FRAME block, day ranges computed from that listing's real processing + shipping profiles (US line, slowest international line), and its no-returns line must match the listing's `return_policy_id`. Full rule (verbatim): `.claude/skills/_shared/listing-rules.md`.

## Standing rule — one shipping rule for every listing (explicit user instruction, 2026-12-03)

Every new physical listing takes its shipping and processing profile from `.claude/skills/_shared/shipping-rule.md` (the only place the free / $5 country list lives; 3-4 day processing, 8-12 day delivery): reuse a matching profile, else create one (table-confirmed). Applies to create and copy flows, not `etsy-clone-exact`.

## Standing rule — jewelry listings share one shipping profile and always disclose a production partner

→ Read `.claude/skills/_shared/jewelry-rules.md` (section above, verbatim) for ANY jewelry listing: shipping per `shipping-rule.md`, who_made=someone_else + production partner, generic profile naming.

## Standing rule — every jewelry draft/publish syncs its status to the "Ready Products" Google Sheet

→ Read `.claude/skills/_shared/jewelry-rules.md` (section above, verbatim) after a jewelry draft/publish: Ready Products sheet status (google-sheets MCP is disabled in this project; enable it first if the sync is needed).

## Standing rule — the "Rings Keyword Research - eRank" Google Sheet is the jewelry keyword source

→ Read `.claude/skills/_shared/jewelry-rules.md` (section above, verbatim) before writing jewelry title/tags: keyword sheet source (google-sheets MCP disabled here; ask the owner before re-enabling).

## Standing rule — every draft/publish syncs its tags to the tags database, and every new draft checks the bank first (STRICT, no exceptions)

After every draft/publish/tag edit save all final tags into `data/tags-database.json` (no duplicate tag per category, increment counts); before every new draft check the bank by product type and show the saved tags first. Full rule (verbatim): `.claude/skills/_shared/listing-rules.md`.

## Standing rule — every listing carries a `product_id`, and the cross-account product registry stays current

Every listing record carries a `product_id`; resolve it against `data/product-registry.json` (reuse for the same design on another account, else mint a slug) and check the registry before any new publish. Full rule (verbatim): `.claude/skills/_shared/listing-rules.md`.

## Standing rule — every product carries a sourcing record (`sources`), shared across every account it's published to

**Hard blocker:** no `create_draft_listing` until at least one source (supplier link or plain text) is confirmed; stored as a `sources` array in `data/product-registry.json` and mirrored in every listing record of that `product_id`; propagate to all accounts carrying the product. Full rule (verbatim): `.claude/skills/_shared/listing-rules.md`.

## Standing rule — a deactivated/replaced listing collapses to exactly one current record per product

→ Read `.claude/skills/_shared/ops-rules.md` (section above, verbatim) when a listing is frozen/deactivated/replaced by a new listing_id.

## Standing rule — every order shown to the owner carries the shipping address in AliExpress form fields AND as one line

→ Read `.claude/skills/_shared/ops-rules.md` (section above, verbatim) whenever the owner asks for orders or an order must be placed on AliExpress: show address as AliExpress form table + one line.

## Standing rule — emailing a customer always goes through the `gmail` MCP (Amir Ali's account), draft-then-approve

→ Read `.claude/skills/_shared/ops-rules.md` (section above, verbatim) before emailing any customer: draft, approve, send via `gmail` MCP only (if `mcp__gmail` is denied in lean-MCP mode, show the draft and ask the owner to send it).

## Standing rule — the "Etsy Order" Google Sheet is the shop's cross-account order & customer record

→ Read `.claude/skills/_shared/ops-rules.md` (section above, verbatim) ONLY when the owner explicitly asks for the Etsy Order sheet (on-demand; skill `etsy-order-sheet-sync`).

## Standing rule — images and video are uploaded by Claude as part of listing creation (explicit user instruction, 2026-10-07)

Whatever images/video a product has (the staging folder in `Add Product/…`, or paths/links the user gave), **Claude uploads them itself when the listing is created** — the user never uploads media by hand and is not asked per file. The create-draft confirmation table (see "show the full write payload as a table") must therefore **include the media**: every image in rank order with its renamed filename and `alt_text`, the video (if any), and the size chart (apparel). **Approval of that one table covers the draft and all its image/video uploads** — this is the single exception to "one confirmation per write" (`upload_listing_image` / `upload_listing_video` for a listing whose create-table was just approved need no separate yes). Then: `create_draft_listing` → `upload_listing_image` for each image (rank order, `alt_text` + `rank` together) → `upload_listing_video` → copy the files into `data/listings/<account>/<listing_id>/images|video/` and write every `listing_image_id`/`video_id` into the record. Missing/unreadable file → say which one and continue with the rest; don't abort the listing. This does **not** extend to uploading media onto an *existing* listing outside a creation flow (that stays a normal confirmed write) and requires verification of the applicable Etsy image policy before the create confirmation.

## Standing rule — shop onboarding builds a "Shop DNA" per account, and a new shop gets a 7-day launch plan

→ Read `.claude/skills/_shared/ops-rules.md` (section above, verbatim) for a new/running shop onboarding, Shop DNA, 7-day launch plan (skill `etsy-shop-onboarding`).

## Standing rule — rank-first title formula + evidence-based tags (explicit user instruction 2026-10-07; upgraded 2026-10-21 after a 16-term / 640-listing study)

A listing title is never written from the supplier text or from memory. Pull the **top 40** `search_listings` results for the buyer's search term (`sort_on: score`, `currency: "USD"`, `include_description: false`; Haiku sub-agent for the read), save one file per term (`scripts/term-file.mjs`), and run **`node scripts/keyword-stats.mjs <folder> --exclude "<noise regex>"`**: the model quotes its numbers, it never counts by eye. Characters 1-40 follow the term type the script reports (*motif* terms lead the title verbatim; *style/format* terms live in tags and later segments); after that, a segment is added only if it is an evidenced phrase. **Use the full title length**: target **135-140 characters, never above 140**, filled with distinct evidenced keyword phrases and never padding (owner decision 2026-10-21, final; the 2026-10 sample's median of 109 characters is context, not a target). The **13 tags are built by slot** (head term, format, motif synonyms, style, finish, audience, gift intent, occasion, max 3 labelled "own angle"), with >=10 of 13 evidenced in the research; ready-made sets in `.claude/skills/_shared/tag-templates.md`. Patterns are cached in `data/title-patterns.json` (re-check after 30 days); raw pulls live in dated folders under `data/research/<category-slug>/<date>/`. Procedure and honest limits: `.claude/skills/_shared/rank-first-title-guide.md`; field rules: `etsy-seo-standards.md` (Title, Tag slot model).

## Standing rule — keyword breakdown and owner approval before any listing copy (explicit user instruction, 2026-12-03)

Every create, copy, rewrite and optimize follows the `etsy-keyword-research` skill: pull, show the full keyword breakdown with numbers, analyse how competitors write titles and descriptions, report gaps, propose keywords with where each goes and why, **wait for yes**, then write (title stays 135-140 characters and must read naturally) and run `node scripts/keyword-breakdown.mjs check`.

Report layout is fixed: `.claude/skills/_shared/keyword-report-structure.md` (all top 100 keywords in chat tables, one dashboard file with filters and shortlist).

## Standing rule — optimize only from audit findings (owner instruction 2026-12-03)

Audit first (`.claude/skills/_shared/audit-framework.md`: performance, featured image comparison, score out of 100, findings table), then optimize like a new listing; keep working tags, research again only by that file's section E.

## Standing rule — a listing change is judged by measurement, not by belief

→ Read `.claude/skills/_shared/ops-rules.md` (section above, verbatim) before editing title/tags/price/primary image or claiming a change worked.

## Standing rule — onboarding delivers logo and banner prompts built from Shop DNA (owner instruction 2026-12-04)

Every shop onboarding gives the owner complete, copy-ready logo and banner prompts filled from `shop-dna.json`; a banner is always built from reference images. Templates and design rules: `.claude/skills/_shared/brand-prompt-guide.md`.

## Owner decisions of 2026-10-21 and what is still pending

→ Read `.claude/skills/_shared/ops-rules.md` (section above, verbatim) for pending owner decisions (price rule, experiments E1-E4, catalog fit).

## Standing rule — one ordered gate checklist for every listing create/clone/rewrite (2026-10-07)

`.claude/skills/_shared/listing-gates.md` is the single ordered list of mandatory gates (shop DNA → account status → registry → tags bank → `sources` hard-block → trademark screen → photo verification → jewelry style match → production partner → rank-first title → price average → Copy QA → DELIVERY TIME FRAME → table-confirmed write → listings-record/tags/registry/sheet bookkeeping → final verification). `etsy-create-listing`, `etsy-new-listing-copywriter`, `etsy-copy-listing`, `etsy-optimize-listing` and `etsy-seasonal-keywords` link to it instead of carrying their own copies (a 2026-10-07 audit found them drifted from this file). If a skill and this file/the checklist disagree, the checklist and this file win — fix the skill. **When adding a new mandatory rule, add it to the checklist too**, not only here.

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

## Standing rule — what a new listing needs is one page (2026-10-21)

`.claude/skills/_shared/new-listing-requirements.md` is the single checklist of what the owner must provide (account, physical/digital, **sources**, images/video, price, personalization, variants, product-type extras) versus what the system produces or looks up, plus Etsy's hard API requirements and the account prerequisites. Answer "what do I need for a new listing?" from it, and keep it current when a gate changes.

## Standing rule — one intake template for every product, checked before a listing is created (2026-10-21)

The product intake file is `product-details.txt` in **"KEY: value" format (v3)**, one universal form for every product (canonical copy: `templates/product-details/product-details.txt`; `Add Product/` is local-only). It asks, in groups: account and **source link** (supplier ID read from it); product (name, category, material, size, description notes, spec paste, included/care); selling price (no cost price), variations, personalization; research (2-3 keywords, optional reference links, words to avoid; target buyer and selling points come from competitor analysis); media (ready or generate, variant photos, AI images, real item photo); notes. No risk questions on the form (the brand screen gate still runs). Shipping is not asked: `shipping-rule.md` decides it, and `node scripts/shipping-profile.mjs` finds or remembers the account's one profile. Old v2 files are still checked. Create a folder with `node scripts/new-product.mjs <aliexpress|jewelry|custom> "<name>" [--category Rings]`, refresh the local `_template` copies with `node scripts/new-product.mjs --refresh-templates`, and run **`node scripts/check-product-details.mjs "<folder>"` before every listing**: it reports missing REQUIRED fields, conflicts (returns vs the no-returns DELIVERY footer, `925` claims to verify, AI-looking filenames, deactivated/unknown account, digital on `abbas_etsy`, too few images). Returns follow the DELIVERY TIME FRAME footer.

## Standing rule — every new listing starts by asking for the product folder path

**First action for any new listing: ask "Is product ke folder ka path kya hai?" and wait**; then run `node scripts/product-folder.mjs "<path>"`, look at the images, read every text file, summarise folder contents/gaps to the owner before drafting. Not for clone/copy/optimize/seasonal. Full rule (verbatim): `.claude/skills/_shared/listing-rules.md`.

## Project layout

→ Full folder/store layout, account store, `accounts.json`, connecting a new account (remote OAuth): `.claude/skills/_shared/project-layout.md`. Read it when you need to find where data lives or to connect an account.
Key paths: `data/` (local stores, gitignored), `Add Product/` (staging), `scripts/` (Node helpers), `etsy-mcp-server/` (server + credentials), `.claude/skills/` (+ mirror `.agent/skills/`), `.claude/skills/_shared/` (guides), `.claude/token-optimisation/ROUTES.md` (routing map).

### Session account context

Once the user tells you which account to work on (by name, or by giving you keys to connect one), **treat that as the active account for the rest of the session** — pass it as the `account` argument on every subsequent tool call without asking again. Only re-confirm if the user names a different account or the request is ambiguous about which shop it targets. Don't make the user repeat "on account X" for every message.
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

## Agency skills — `.claude/skills/`

That shared file also holds the **Copy QA Gate** — a mandatory checklist (no em dashes, grade 5-7 reading level, no AI-tell phrasing, no misleading claims, not copied verbatim from competitor research, tone matches the shop's voice) that `etsy-new-listing-copywriter`, `etsy-optimize-listing`, and `etsy-seasonal-keywords` must run against any drafted title/tags/description **before** showing it to the user and **again immediately before** the `create_draft_listing`/`update_listing` call. No listing copy reaches the user's screen or Etsy's API without clearing it first.

**Standing rule (2026-08-06, explicit user instruction — SUPERSEDES the 2026-07-22 "no trademark checking" rule below): every listing this system creates or clones must be screened for branded/trademarked/licensed content before the create/clone write — never list a branded product, full stop.** The 2026-07-22 rule below ("no trademark, branding, logo, or licensed-character checking of any kind") is reversed as of this date. Reason: two abbas_etsy listings ("Appa Hoodie, Avatar The Last Airbender...", listing_ids 4542392204 and 4542411318) were confirmed frozen by Etsy (`state` stuck on `edit`, cannot be set back to `active` via the API) for using the trademarked "Avatar: The Last Airbender" franchise name — this is exactly the same class of IP violation that got itrat_etsy permanently suspended (see the "Official Etsy policy reference library" section below). No more of these should ever reach `create_draft_listing`/`update_listing` in the first place.

- **What this screen catches**: franchise/show/movie/game titles (e.g. "Avatar: The Last Airbender", "Harry Potter", "Pokemon"), licensed character names, sports team/league names, celebrity names, and third-party brand/logo names (e.g. "Nike", "Disney") appearing anywhere in the product concept, title, tags, or description of a listing about to be drafted, cloned, or rewritten. A generic style/aesthetic descriptor inspired by a franchise ("gothic", "kawaii", "streetwear") is fine — a literal franchise/character/brand name is not.
- **Where this applies**: `etsy-create-listing`, `etsy-copy-listing`, `etsy-new-listing-copywriter`, `etsy-product-ideation` (don't hand off a branded concept to the copywriter in the first place), `etsy-optimize-listing`, `etsy-seasonal-keywords`, and any ad-hoc listing create/clone/rewrite — every skill or flow that can put a title/tags/description into `create_draft_listing`/`update_listing`.
- **What to do when caught — ask once, then the user's answer is final (explicit user instruction, 2026-10-07):** before the write, tell the user plainly which term/artwork triggered the flag and why (cite the abbas_etsy freeze as the precedent) and ask a single yes/no: *list it anyway?* **If the user says yes, list it — regardless of any scan result, flag, risk level, AI-image note or earlier warning. Do not re-ask, do not block, do not downgrade the listing, and do not refuse a later step (images, video, publish) because of the same flag.** If the user says no, stop. The confirmation is per product (a "yes" for one product is not a standing yes for the next). Flags from `etsy-risk-scan`/`scripts/risk-prefilter.mjs` are advisory input to that one question, never a gate that overrides the user's answer. Never silently draft a branded listing, and never rewrite the branded name into a disguised phrasing unless the user asks for that.
- **This does not revive the trademark-symbol formatting note** — the title-field rule allowing ™/©/® *characters* (regex-wise) in `../_shared/etsy-seo-standards.md` is unrelated to this check and stays as-is; this rule is about franchise/brand *names*, not the punctuation marks.

Skill index (names, when to use which, family grouping), the superseded 2026-07-22 trademark note and the Haiku/Sonnet note: `.claude/skills/_shared/skills-index.md`; routing of every file: `.claude/token-optimisation/ROUTES.md`.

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

## Token optimisation
- Token rules (`.agents/skills/token-optimisation/`): locate first (`.claude/token-optimisation/ROUTES.md` area, then CODEMAP/code graph/`grep -n`), read ranges, only what the task needs; no re-read of unchanged files (except after compaction or a tool change); cap command output.
- Never use or switch to the strongest model (Fable) unasked: ask the owner first (`rules/models.md` L6).
- Tiny clear request: say it back in one line and do it. Bigger: short plan, 1-3 questions with defaults, wait for yes.
- No recaps or file dumps in replies. Guarded big files are queried, not opened (`rules/bigfiles.md`).
- `/tips` (Claude) or `$tips` (Codex) lists every optimisation.
- Flagged expensive session: offer `rules/session-review.md`.
- Owner says the token system was updated: run `sh .agents/skills/token-optimisation/scripts/update.sh`, then follow its report.
<!-- TOKEN-OPTIMISATION:END -->
