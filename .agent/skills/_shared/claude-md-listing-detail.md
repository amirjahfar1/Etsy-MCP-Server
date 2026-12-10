# CLAUDE.md detail: listing rules (moved out of CLAUDE.md, verbatim)

Pre-slim text of the sections CLAUDE.md now states briefly. CLAUDE.md is the authority: where this file differs from it (newer wording, or outdated lines such as the connected-account count or "the rule below"), CLAUDE.md wins. "Above"/"below" refer to the old CLAUDE.md layout.

## Safety rule — ALWAYS CONFIRM BEFORE WRITE/DELETE

Any tool call that **creates, updates, or deletes** data on Etsy (listings, shop settings, sections, shipping profiles, orders, etc.) must be confirmed with the user **before** it is executed. Show what will change (which item, which fields, old → new values) and wait for an explicit "yes/haan/confirm" before calling the tool. This applies to every `create_*`, `update_*`, and `delete_*` tool below — never call them straight off a single ambiguous request. Read-only tools (`get_*`, `find_*`, `search_*`, `list_*`) do not need confirmation.

Reason: these actions are live and mostly irreversible against a real, active shop — an accidental delete or edit cannot be undone through the API.

## Standing rule — show the full write payload as a table, not prose (explicit user instruction, 2026-07-23)

Whenever confirming a `create_*`/`update_*` call before executing it (per the safety rule above), present **every field being written** as a single markdown table, not a mix of headers, bullet lists, and blockquotes. This applies to `create_draft_listing`, `update_listing`, `update_listing_inventory`, `update_listing_personalization`, `upload_listing_image`/`upload_listing_video`, and every other confirmed write: title, tags, description, price, category, shipping, processing, return policy, personalization, materials, styles, variants, images — all of it goes in the table, not just the "easy" fields. This replaces the old habit of showing title/tags/description as headed prose blocks and the rest as a separate bullet table; going forward, everything about to be written is one table, shown before the write, every time.

- **Create calls** (nothing to compare against): two columns, `| Field | Value |`.
- **Update calls**: three columns, `| Field | Old Value | New Value |` — this is what actually satisfies the Safety rule's "old → new values" requirement above; a 2-column table on an update silently drops the old value the safety rule requires showing.
- **Multi-line fields in a cell** (a full description with paragraph breaks, a long tag list): join line breaks with `<br>` inside that cell so the table itself doesn't break — a raw blank line inside a markdown table cell splits the row. Variant matrices with more than ~10-15 rows may be summarized (e.g. "24 SKUs: 3 colors × 8 sizes, all $48.32, qty 50") rather than listed one row per SKU, to keep the table itself readable — call out any per-SKU value that actually differs instead of listing every identical row.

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

## Standing rule — complete the listing, then check it by script

Before every create/update confirmation table run `node scripts/listing-lint.mjs`. Build the DELIVERY block with `node scripts/delivery-footer.mjs` (warehouse and custom-order lines only when `shop-dna.json` `footer_claims` says they are true). Fill category attributes (`node scripts/attributes-plan.mjs`, values only from the photo or spec, shown in the same table). The first description sentence says what the item is; alt text describes what the photo shows. Existing live listings change only through a confirmed table.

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

## Standing rule — images and video are uploaded by Claude as part of listing creation (explicit user instruction, 2026-10-07)

Whatever images/video a product has (the staging folder in `Add Product/…`, or paths/links the user gave), **Claude uploads them itself when the listing is created** — the user never uploads media by hand and is not asked per file. The create-draft confirmation table (see "show the full write payload as a table") must therefore **include the media**: every image in rank order with its renamed filename and `alt_text`, the video (if any), and the size chart (apparel). **Approval of that one table covers the draft and all its image/video uploads** — this is the single exception to "one confirmation per write" (`upload_listing_image` / `upload_listing_video` for a listing whose create-table was just approved need no separate yes). Then: `create_draft_listing` → `upload_listing_image` for each image (rank order, `alt_text` + `rank` together) → `upload_listing_video` → copy the files into `data/listings/<account>/<listing_id>/images|video/` and write every `listing_image_id`/`video_id` into the record. Missing/unreadable file → say which one and continue with the rest; don't abort the listing. This does **not** extend to uploading media onto an *existing* listing outside a creation flow (that stays a normal confirmed write) and requires verification of the applicable Etsy image policy before the create confirmation.

## Standing rule — rank-first title formula + evidence-based tags (explicit user instruction 2026-10-07; upgraded 2026-10-21 after a 16-term / 640-listing study)

A listing title is never written from the supplier text or from memory. All research follows **one** procedure, the `etsy-keyword-research` skill: pulls are made and counted by `node scripts/keyword-research.mjs`, and the model quotes the script's numbers, never counting by eye. Demand, difficulty and newcomer columns are heuristics, not search volume. **Title rule (SEO best practice, owner instruction 2026-12-11; replaces 90-125):** item name first, a clear readable product name; about 15 words or fewer; no repeated words; target 70-125 characters, never above 140; no sale or shipping words; 1-2 target terms. Outside the target is a warning, never a block. **Tags:** all 13, varied multi-word phrases (<=20 characters), not repeating category or attribute words, no expired season, nothing the photo contradicts. Field rules: `etsy-seo-standards.md`; details: `.claude/skills/_shared/rank-first-title-guide.md`.

## Standing rule — keyword breakdown and owner approval before any listing copy (explicit user instruction, 2026-12-03)

Every create, copy, rewrite and optimize follows the `etsy-keyword-research` skill: pull, show the full keyword breakdown with numbers, analyse how competitors write titles and descriptions, report gaps, propose keywords with where each goes and why, **wait for yes**, then write (title rule above) and run `node scripts/keyword-breakdown.mjs check`.

Report layout is fixed: `.claude/skills/_shared/keyword-report-structure.md` (top 25 keywords and the winning listings in chat; all keywords in the dashboard, with a copy in the product folder).

## Standing rule — optimize only from audit findings (owner instruction 2026-12-03)

Audit first (`.claude/skills/_shared/audit-framework.md`: performance, featured image comparison, score out of 100, findings table), then optimize like a new listing; keep working tags, research again only by that file's section E.

## Standing rule — one ordered gate checklist for every listing create/clone/rewrite (2026-10-07)

`.claude/skills/_shared/listing-gates.md` is the single ordered list of mandatory gates (shop DNA → account status → registry → tags bank → `sources` hard-block → trademark screen → photo verification → jewelry style match → production partner → title rule → price average → Copy QA → DELIVERY TIME FRAME → table-confirmed write → listings-record/tags/registry/sheet bookkeeping → final verification). `etsy-create-listing`, `etsy-new-listing-copywriter`, `etsy-copy-listing`, `etsy-optimize-listing` and `etsy-seasonal-keywords` link to it instead of carrying their own copies (a 2026-10-07 audit found them drifted from this file). If a skill and this file/the checklist disagree, the checklist and this file win — fix the skill. **When adding a new mandatory rule, add it to the checklist too**, not only here.

## Standing rule — what a new listing needs is one page (2026-10-21)

`.claude/skills/_shared/new-listing-requirements.md` is the single checklist of what the owner must provide (account, physical/digital, **sources**, images/video, price, personalization, variants, product-type extras) versus what the system produces or looks up, plus Etsy's hard API requirements and the account prerequisites. Answer "what do I need for a new listing?" from it, and keep it current when a gate changes.

## Standing rule — one intake template for every product, checked before a listing is created (2026-10-21)

The product intake file is `product-details.txt` in **"KEY: value" format (v3)**, one universal form for every product (canonical copy: `templates/product-details/product-details.txt`; `Add Product/` is local-only). It asks, in groups: account and **source link** (supplier ID read from it); product (name, category, material, size, description notes, spec paste, included/care); selling price (no cost price), variations, personalization; research (2-3 keywords, optional reference links, words to avoid; target buyer and selling points come from competitor analysis); media (ready or generate, variant photos, AI images, real item photo); notes. No risk questions on the form (the brand screen gate still runs). Shipping is not asked: `shipping-rule.md` decides it, and `node scripts/shipping-profile.mjs` finds or remembers the account's one profile. Old v2 files are still checked. Create a folder with `node scripts/new-product.mjs <aliexpress|jewelry|custom> "<name>" [--category Rings]`, refresh the local `_template` copies with `node scripts/new-product.mjs --refresh-templates`, and run **`node scripts/check-product-details.mjs "<folder>"` before every listing**: it reports missing REQUIRED fields, conflicts (returns vs the no-returns DELIVERY footer, `925` claims to verify, AI-looking filenames, deactivated/unknown account, too few images). Returns follow the DELIVERY TIME FRAME footer.

## Standing rule — every new listing starts by asking for the product folder path

**First action for any new listing: ask "Is product ke folder ka path kya hai?" and wait**; then run `node scripts/product-folder.mjs "<path>"`, look at the images, read every text file, summarise folder contents/gaps to the owner before drafting. Not for clone/copy/optimize/seasonal. Full rule (verbatim): `.claude/skills/_shared/listing-rules.md`.

## Agency skills — `.claude/skills/`

That shared file also holds the **Copy QA Gate** — a mandatory checklist (no em dashes, grade 5-7 reading level, no AI-tell phrasing, no misleading claims, not copied verbatim from competitor research, tone matches the shop's voice) that `etsy-new-listing-copywriter`, `etsy-optimize-listing`, and `etsy-seasonal-keywords` must run against any drafted title/tags/description **before** showing it to the user and **again immediately before** the `create_draft_listing`/`update_listing` call. No listing copy reaches the user's screen or Etsy's API without clearing it first.

**Standing rule (2026-08-06, explicit user instruction — SUPERSEDES the 2026-07-22 "no trademark checking" rule below): every listing this system creates or clones must be screened for branded/trademarked/licensed content before the create/clone write — never list a branded product silently** (ask once, below; `etsy-publish-by-id` only warns). The 2026-07-22 rule below ("no trademark, branding, logo, or licensed-character checking of any kind") is reversed as of this date. Reason: a franchise name in a listing can get it permanently frozen by Etsy (`state` stuck on `edit`, cannot be set back to `active` via the API), and repeated IP violations get the account suspended. No such listing should ever reach `create_draft_listing`/`update_listing` in the first place.

- **What this screen catches**: franchise/show/movie/game titles (e.g. "Avatar: The Last Airbender", "Harry Potter", "Pokemon"), licensed character names, sports team/league names, celebrity names, and third-party brand/logo names (e.g. "Nike", "Disney") appearing anywhere in the product concept, title, tags, or description of a listing about to be drafted, cloned, or rewritten. A generic style/aesthetic descriptor inspired by a franchise ("gothic", "kawaii", "streetwear") is fine — a literal franchise/character/brand name is not.
- **Where this applies**: `etsy-create-listing`, `etsy-copy-listing`, `etsy-new-listing-copywriter`, `etsy-product-ideation` (don't hand off a branded concept to the copywriter in the first place), `etsy-optimize-listing`, `etsy-seasonal-keywords`, and any ad-hoc listing create/clone/rewrite — every skill or flow that can put a title/tags/description into `create_draft_listing`/`update_listing`.
- **What to do when caught — ask once, then the user's answer is final (explicit user instruction, 2026-10-07):** before the write, tell the user plainly which term/artwork triggered the flag and why (cite the freeze/suspension risk above) and ask a single yes/no: *list it anyway?* **If the user says yes, list it — regardless of any scan result, flag, risk level, AI-image note or earlier warning. Do not re-ask, do not block, do not downgrade the listing, and do not refuse a later step (images, video, publish) because of the same flag.** If the user says no, stop. The confirmation is per product (a "yes" for one product is not a standing yes for the next). Flags from `etsy-risk-scan`/`scripts/risk-prefilter.mjs` are advisory input to that one question, never a gate that overrides the user's answer. Never silently draft a branded listing, and never rewrite the branded name into a disguised phrasing unless the user asks for that.
- **This does not revive the trademark-symbol formatting note** — the title-field rule allowing ™/©/® *characters* (regex-wise) in `../_shared/etsy-seo-standards.md` is unrelated to this check and stays as-is; this rule is about franchise/brand *names*, not the punctuation marks.

Skill index (names, when to use which, family grouping), the superseded 2026-07-22 trademark note and the Haiku/Sonnet note: `.claude/skills/_shared/skills-index.md`; routing of every file: `.claude/token-optimisation/ROUTES.md`.
