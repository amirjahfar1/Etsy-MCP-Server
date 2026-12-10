# Listing gates — the one ordered checklist for every listing create / clone / rewrite

**Single source of truth for *which* mandatory gates exist and *in what order*.** It deliberately holds no rule text of
its own beyond one line each — every row points at the authoritative section (CLAUDE.md or a shared guide). The point is
that `etsy-create-listing`, `etsy-new-listing-copywriter`, `etsy-copy-listing`, `etsy-optimize-listing` and
`etsy-seasonal-keywords` stop carrying their own drifting copies: they link here, and a rule added to this list reaches
all five at once. (A 2026-10-07 audit found the skills had drifted from CLAUDE.md: no DELIVERY TIME FRAME step, no
jewelry branch, no `sources` hard-block, and `etsy-create-listing` still taught the retired tag-rotation alt-text rule.)

**Where the rule text lives now:** the verbatim listing rules (sources hard-block, DELIVERY TIME FRAME, photo verification, tags bank, listings-record, product_id, product-folder-path) are in `.claude/skills/_shared/listing-rules.md` (CLAUDE.md keeps one-paragraph stubs); jewelry rules in `jewelry-rules.md`. Read the matching part when you reach that gate.

**Rule of precedence:** if a skill's own text disagrees with a row below or with CLAUDE.md, the row / CLAUDE.md wins —
and the skill is the thing to fix (report the contradiction to the user rather than silently choosing).

Not every gate applies to every flow. `C` = create/clone, `O` = optimize/rewrite existing, `S` = seasonal tag rotation.
`J` = jewelry only. `P` = physical only.

## A. Before research or drafting

| # | Gate | Flows | Authority |
|---|---|---|---|
| A0 | **Ask for the product folder path first** (never guess it), run `node scripts/product-folder.mjs "<path>"`, look at the images, read every text file, summarise what the folder holds before drafting | C | CLAUDE.md "every new listing starts by asking for the product folder path" |
| A1 | Read the shop's DNA (`data/shops/<account>/shop-dna.json`); if missing, say so once and offer `etsy-shop-onboarding` | C O S | `shop-dna-guide.md` |
| A2 | Account must be `active` (`list_accounts`); a deactivated account is blocked | C O S | CLAUDE.md "Account `status`" |
| A4 | Product-registry lookup — is this design already on another account? Tell the user first | C | CLAUDE.md "every listing carries a product_id" |
| A5 | Tags-bank lookup by product type; **show saved tags to the user before researching** | C O | CLAUDE.md "tags database" (STRICT) |
| A6 | `sources` captured (link or explicit text) — **hard blocker, no draft without it** | C | CLAUDE.md "every product carries a sourcing record" |
| A7 | Trademark / franchise / brand / celebrity screen of concept, title, tags, description, **and the artwork itself**. On a hit: ask the user **once** — "list it anyway?". **Yes = proceed regardless of any scan/flag/risk result; no re-asking, no blocking later steps.** No = stop | C O S | CLAUDE.md "SUPERSEDES… screened for branded content" (ask-once override, 2026-10-07) |
| A8 | Open the featured image and verify every physical/construction claim against the photo | C O | CLAUDE.md "verify physical/construction claims" |
| A8b | **Ask: images ready, or generate?** Ready -> use the folder's images as they are. Generate -> first list what is in the folder, ask **which ones to generate / keep**, then run `etsy-image-studio` (`listing-image-system-guide.md`): plan slots, generate, Claude review, **owner reviews every generated image**; no draft until `node scripts/image-plan.mjs final "<folder>"` passes (all slots approved; Etsy size/shape/type checks listed as warnings). For either branch, verify gallery eligibility, including the unedited actual-item photo where required (see the image policy guide). | C | CLAUDE.md "images … generated through the Codex project"; `listing-image-system-guide.md` |
| A9 | `J`: match featured image to a saved aesthetic; report it; pick competitor listings by searching the form's KEYWORDS (their tags are research input); fill PRODUCT ANALYSIS | C O | CLAUDE.md "jewelry listings match the featured image…"; `etsy-aesthetic-styles-guide.md` |
| A10 | `P`: `get_shop_production_partners` first → decides `who_made` (`someone_else` + partner id if any partner exists; jewelry always) | C | CLAUDE.md `create_draft_listing` gotchas / jewelry rule |
| A11 | Personalization asked explicitly (yes/no + details) — never inherited | C | `etsy-create-listing` step 1c |

## B. Copy

| # | Gate | Flows | Authority |
|---|---|---|---|
| B00 | **Audit before optimizing**: findings table and score from `audit-framework.md`; every proposed change cites a finding | O | `audit-framework.md` |
| B0 | **Keyword research first**, by `etsy-keyword-research` (the only research procedure): numbers, competitor title/description analysis, gaps and a keyword proposal are shown and the owner says yes **before** any title/tags/description; the draft passes `keyword-breakdown.mjs check`. Never skipped silently: only when the owner says skip, and the copy is then labelled "not researched" | C O | `etsy-keyword-research` skill |
| B1 | **Title rule**: item name first, a clear readable product name; about 15 words or fewer; no repeated words; target 70-125 characters, never above 140; no sale or shipping words; 1-2 target terms. Outside the target is a warning, never a block. Words come from the B0 research | C O S(title edits) | `etsy-seo-standards.md` Title |
| B1b | **Tag slot model**: 13 tags by slot, exact head term as a tag, >=10 of 13 evidenced, <=3 labelled "own angle", no expired season, no tag the photo contradicts | C O S | `etsy-seo-standards.md` Tag slot model, `tag-templates.md` |
| B1c | `J`, only if the sheet is set up (`google-sheets-optional.md`): read the "Rings Keyword Research - eRank" sheet for the product's category and matched style; use `A+`/`A`/`B` keywords as evidence, skip `EXCLUDE`; quote its numbers | C O S | CLAUDE.md "Rings Keyword Research sheet is the jewelry keyword source"; `jewelry-keywords-sheet-guide.md` |
| B1d | **Description**: first sentence says plainly what the item is, then details, specs/size, use, footer | C O | `etsy-seo-standards.md` Description |
| B2 | Reference listings pulled -> report their **average list price AND average actual sale price after active promotions** (`get_buyer_prices`), % on sale, median discount, and the same for the listing being analysed. The owner decides the price; the system only reports (rule unchanged, 2026-10-21) | C O | CLAUDE.md step 3b; `etsy-seo-standards.md` Actual sale price |
| B3 | Most specific category: `taxonomy_id` comes from real reference listings, not memory; `find_taxonomy` finds candidates, validates an id and shows its full path (fallback when no reference listing exists) | C | CLAUDE.md "taxonomy_id is always sourced from real reference listings" |
| B4 | `node scripts/listing-lint.mjs` (title, tags, description, brand terms, supplier words, em dashes, footer) then the Copy QA Gate — before showing **and** before writing | C O S | `etsy-seo-standards.md` |
| B5 | `P`: **DELIVERY TIME FRAME** block from `node scripts/delivery-footer.mjs` (real profiles and return policy; claim lines only if `shop-dna.json` `footer_claims` says true). Live listings are never changed automatically | C O(description) | `etsy-seo-standards.md` footer |
| B6 | `J`: description states what the piece is **and** its size/dimensions (or "adjustable, fits most") | C O | CLAUDE.md jewelry rule |

## C. The write (every Etsy write is table-confirmed first)

| # | Gate | Flows | Authority |
|---|---|---|---|
| C1 | One markdown table of **every** field (`Field \| Value` on create, `Field \| Old \| New` on update); wait for explicit yes | C O S | CLAUDE.md "show the full write payload as a table" |
| C1a | **Preview with the table**: first 40 title characters, first sentence, and the main photo seen as a square beside competitor main photos (judgment, say so) | C O | — |
| C-attr | **Attributes**: save `get_taxonomy_properties`, run `node scripts/attributes-plan.mjs` with values proposed from photo/spec only; rows go in the same table; `update_listing_property` after create; read back with `get_listing_properties` and `attributes-plan.mjs --verify` (saves to the record). A failed attribute is reported, it does not stop the listing | C O | `listings-record-guide.md` |
| C-var | Variation photos given (`VARIANT_PHOTOS`): link them after inventory and upload with `update_variation_images`, mapping shown in the table | C | `api-gotchas-inventory.md` |
| C2 | `create_draft_listing`: `quantity` ≤ 999, `styles` (plural, create-only), `readiness_state_id` | C | CLAUDE.md `create_draft_listing` gotchas |
| C3 | Price changes after creation go through `update_listing_inventory` only; re-fetch to confirm | O | CLAUDE.md gotchas |
| C4 | `P`: shipping profile and processing profile per the one shipping rule (country list, 3-4 + 8-12 days; reuse a match, else create, never edit an existing one) | C | `shipping-rule.md` |
| C5 | `J`: generic profile name, `who_made: someone_else` + production partner | C | `jewelry-rules.md` |
| C0 | **Media is part of the create table** (every image in rank order + alt_text, video, size chart). One approval covers the draft **and** all image/video uploads — Claude uploads them itself from the staging folder, no per-file confirmation | C | CLAUDE.md "images and video are uploaded by Claude" |
| C0b | With a manifest, the table's media rows are the output of `image-plan.mjs final` (rank, file, alt, raw/generated); generated images are never uploaded unapproved; if any image was AI-generated or AI-edited, offer the AI-edit line for the description (Etsy best practice, `etsy-ai-disclosure-guide.md`) | C | `listing-image-system-guide.md` |
| C6 | Images: rename gallery files; **alt text describes what is visible in that photo**; always pass `alt_text` and `rank` together on in-place updates. Warn (never block): no unedited real photo, no video; AI images used -> AI disclosure line | C | `etsy-seo-standards.md` Image alt text |
| C7 | When an API call errors in a way the project didn't know: diagnose via `etsy-docs`, fix, **document it in the right place** | C O S | CLAUDE.md "when a live API call errors, fix it AND document it" |

## D. Bookkeeping — same turn as the Etsy write, no confirmation needed

| # | Gate | Authority |
|---|---|---|
| D1 | `data/listings/<account>/<listing_id>/record.json` created/updated with **every** live field (+ personalization, `product_id`, `sources`) | `listings-record-guide.md` |
| D2 | Every final tag saved to `data/tags-database.json` (no duplicates; increment instead) | `tags-database-guide.md` |
| D3 | `data/product-registry.json` entry + `sources` propagated to sibling listings of the same `product_id` | `product-registry-guide.md` |
| D4 | `data/title-patterns.json` updated if a new rank-first pattern was researched | `rank-first-title-guide.md` |
| D5 | `J`, only if the sheet is set up (`google-sheets-optional.md`): "Ready Products" sheet row → `Draft` on create, `Published` on activate | `ready-products-sheet-guide.md` |
| D6 | `J`: rename the product's staging folder with the ` - created` suffix | CLAUDE.md "Add Product/Jewelry Products" |
| D7 | Replacement of a frozen/deactivated listing collapses to exactly one current record per `product_id` | CLAUDE.md "a deactivated/replaced listing collapses…" |

## E. After the write

| # | Gate | Authority |
|---|---|---|
| E1 | Final-report verification — re-read the live listing and check each field actually landed | `etsy-seo-standards.md` "Final-report verification" |
| E2 | Independent `etsy-listing-qa-check` on the new/changed listing | skill |
| E3 | If the shop is in its launch week, tick the matching `launch-plan.json` task | `launch-7day-playbook.md` |
| E4 | **Log the change** for measurement: append `{date, listing_id, fields, old_hash, new_hash, experiment_id, arm}` to `data/metrics/<account>-changes.jsonl`; judge it later per `measurement-guide.md` (14-day wait, 28-day read, control arm) | C O S | `measurement-guide.md` |

## Exact clone (`etsy-clone-exact`) uses a reduced set

A mechanical, field-for-field copy of a live listing to another account does **not** run the research/rewrite/ask gates (A5-A9, A11, B1-B6 are warnings at most, never stops; `listing-lint` only warns). The source's attributes are copied like every other field. It keeps:
A2 (target account active), A10 (production partner: Etsy-hard), C0/C1 (one table covering the draft and all media), C2 (create-time limits), C7 (document new API errors),
D1-D3 and D5 (record, registry under the same `product_id`, sources copied, sheet), E1 (verify with `clone-verify.mjs`). Details: `.claude/skills/etsy-clone-exact/SKILL.md`.

## Publish / draft by listing ID (`etsy-publish-by-id`) has no system gates

The owner's listings from their other shops (2026-12-11). Nothing above stops it, including A6 `sources`, A7 trademark question, A0, A8b and B0.
It adds no question for lint, brand terms, footer, photos or attributes: those are warning lines inside the same table, and attributes are copied from the source. It keeps only: the same-or-research question, tag selection (research), C0/C1 one table, Etsy's own limits, and D1-D3, D5, E1 bookkeeping and
verification. Details: `.claude/skills/etsy-publish-by-id/SKILL.md`.

## How skills use this file

Each listing skill carries one short block at the top of its workflow:

> **Mandatory gates:** run every gate in `../_shared/listing-gates.md` that applies to this flow (A→B→C→D→E). This skill's
> own steps below add flow-specific detail only; they never override a gate.

That is all a skill should say about these rules. If a skill needs to explain *how* it satisfies a gate in its own
flow (e.g. `etsy-copy-listing` explaining why price is never inherited), that stays in the skill — the gate list stays here.
