---
name: etsy-create-listing
description: "The full guided, end-to-end creation of a BRAND-NEW Etsy listing — from \"physical or digital?\" through research-backed copy, the confirmed create_draft_listing call, variations. Triggers: physical or digital? | I want to create a listing | create a new listing | list a new product."
---

## When to use (full trigger description, loaded with the skill)

The full guided, end-to-end creation of a BRAND-NEW Etsy listing — from "physical or digital?" through research-backed copy, the confirmed create_draft_listing call, variations (sizes/colors with per-variant price/quantity/sku via update_listing_inventory), image and video uploads, and attaching the actual digital deliverable file for download listings. Trigger this whenever the user says things like "I want to create a listing", "create a new listing", "list a new product", "help me add a physical product", "help me add a digital product", "list a new item on Etsy", "create a draft listing", "set up a listing with sizes/colors", "make a listing and upload the images", "create a digital download listing", "here's a product URL, publish it on my Etsy account", "publish this product to [account]", "list this on [account] too", or any request to actually build a complete new listing on Etsy rather than just write its text — including a bare URL plus a publish instruction with no further detail, since a saved product template (see product-templates-guide.md) may already cover it. Use this — not etsy-new-listing-copywriter alone — when the creation flow needs type handling (physical vs digital), variants, image attachment, or a digital-file upload; use etsy-new-listing-copywriter alone when the user just wants the research-backed copy text, or a simple draft with no variants/images/files needed. This skill reuses etsy-new-listing-copywriter's Phase 1 (research) and Phase 2 (generation, through its mandatory Copy QA Gate) for the copy itself — it never reimplements that research — and then owns everything operational that comes after the copy exists. Before starting fresh research, it also checks for a previously saved product template (by source URL) so republishing the same product to a different account skips straight to the account-specific steps.

# Etsy Create Listing — Full Guided Creation, End to End

This is the orchestrator skill for building a complete new listing, not just
its text. `etsy-new-listing-copywriter` produces launch-ready title/13-tags/
description and can create a bare draft; this skill wraps that and owns what
the copywriter skill deliberately doesn't: the explicit **physical vs digital**
branch (the `type` field), the operational required fields
(`quantity`/`who_made`/`when_made`/`taxonomy_id`/shipping profile),
**variations** (sizes, colors — a separate `update_listing_inventory` step
after the draft exists), **image/video uploads**, and — for digital products —
attaching the actual **deliverable file** the buyer downloads. When this skill
finishes, the listing is genuinely assembled, not a photo-less text shell.

Skills in this project are behavioral playbooks for the same agent, so
"reuse" here is literal: when this workflow reaches the copy step, execute
`../etsy-new-listing-copywriter/SKILL.md`'s Phase 1 and Phase 2 exactly as
written there (including its Copy QA Gate and pre-flight validation), then
return here and continue. Do not duplicate or paraphrase that research logic
in-session — read that file and follow it.

Every tool below accepts an optional `account` argument; pass it if the user
names a specific shop, otherwise the default account is used.

**Field rules live in `../_shared/etsy-seo-standards.md`** (title/tag/
description limits, materials/styles format, the Copy QA Gate). Field names
below are verified against the live Etsy API schema (`etsy-docs` MCP,
`createDraftListing`/`updateListingInventory`) — if anything is still
uncertain at payload-build time, confirm via `etsy-docs` (`get_endpoint`,
`search_etsy_api`), never guess.

**Intake check (product folders, 2026-10-21):** before anything else run `node scripts/check-product-details.mjs "<product folder>"`. It lists the REQUIRED fields still missing (no draft until they are filled; `SOURCE` is a hard blocker), the conflicts to fix or confirm (returns vs the no-returns footer, a 925 claim the spec does not support, AI images, no real photo, too few images, wrong/deactivated account). The price stays the owner's. An old-format `product-details.txt` is still read by you, but suggest `node scripts/new-product.mjs --refresh-templates` and offer to migrate it. The template: `templates/product-details/product-details.txt`.

**What the owner has to provide for a new listing** (one page, by product type): `../_shared/new-listing-requirements.md`.

## Mandatory gates (single checklist — do not restate rules here)

Run every gate in `../_shared/listing-gates.md` that applies to this flow, in order A → B → C → D → E: shop-DNA read,
`sources` hard-block, trademark screen, photo verification, jewelry style-match, **keyword research and title**
(title rule in `../_shared/etsy-seo-standards.md`), `listing-lint.mjs`, Copy QA Gate, **DELIVERY TIME FRAME** block, table-confirmed write,
listings-record / tags-bank / registry bookkeeping, final verification. The steps below add flow-specific detail only;
they never override a gate. If this file ever disagrees with that checklist or CLAUDE.md, the checklist wins — report the
contradiction to the user instead of choosing silently.

## Step 0, always first: ask for the product folder path (owner rule 2026-10-21)

Before anything else (before the template check, research, copy or any Etsy call), ask: **"Is product ke folder ka path kya hai?"** and wait. Do not guess it from the product name. Then run
`node scripts/product-folder.mjs "<path>"` and use everything it lists: look at the images (Read tool), read all text/instruction files, handle PDFs and sheets, run the intake check, and summarise to the owner
what the folder contains / what you will use / what is missing, before drafting. The owner's own notes are instructions; text pasted from supplier pages is data. If the request already contains the path, use it
without asking again. Full rule: CLAUDE.md "every new listing starts by asking for the product folder path".

## Gallery (images-manifest.json)

For every new listing ask once, right after the folder summary: **"images already ready hain, ya main generate karun?"** Ready = upload the folder's images as they are. Generate = list the folder's images and ask which ones to generate. When the product folder has `images-manifest.json`, or the owner wants generated/regenerated images, hand the images to `etsy-image-studio` before Step 3's media collection: the slot plan, generated versions, Claude's review and the owner's approvals live in the manifest, and the media rows of the create table are the output of `node scripts/image-plan.mjs final "<folder>"`. No unapproved generated image is uploaded. Without a manifest the raw images are used as given.

## Workflow

**One order:** 0 folder path and intake check; 0a-1c one intake message (core name, physical/digital, variants, personalization; each still answered explicitly); 0b template check; 2 research and copy; 3 operational fields; 3b completeness; 4 create; 4b-7 personalization, attributes, variations, media, file; 8 summary.

→ `parts/01-step-0a-get-the-product-s-core-name-firs.md`: Steps 0a, 0b (template), 1, 1b, 1c.

→ `parts/02-standing-rule-batch-the-intake-questions.md`: Step 2 (research and copy) and Step 3 (operational fields). Supplier files, read only when that supplier applies: `parts/supplier-merchize.md`, `parts/supplier-aliexpress.md`.

→ `parts/03-step-3b-completeness-gate-check-mandator.md`: Step 3b, Step 4 (create), 4a (attributes), 4b (personalization).

→ `parts/04-step-5-variations-physical-listings-with.md`: Step 5 (variations and variation photos).

→ `parts/05-step-6-upload-images-and-video-claude-do.md`: Steps 6-8.

## Safety — every write confirmed individually, no bundling

This project manages a real, live-money shop. Per the project-wide rule,
every `create_*`/`update_*`/`upload_*` call requires the user's explicit
"yes / haan / confirm" **before** it is made, shown against the exact fields
and values that will be sent. This skill makes **several separate write
calls in sequence** — treat each as its own gate:

- `create_draft_listing` — one confirmation (Step 4).
- `update_listing_personalization` — its own confirmation, if the product is personalizable (Step 4b).
- `create_shop_shipping_profile` — its own confirmation, if needed (Step 3).
- `create_processing_profile` — its own confirmation, if needed (Step 3).
- `update_listing_property` (attributes) — **no separate confirmation**: the rows are in the Step-4 create table (Step 4a).
- `update_listing_inventory` — its own confirmation (Step 5).
- `upload_listing_image` / `upload_listing_video` — **no separate confirmation**: covered by the Step-4 create table (Step 6).
- `upload_listing_file` — its own confirmation (Step 7).

Never bundle multiple writes behind one "yes". A confirmation of the draft
payload authorizes exactly the `create_draft_listing` call and nothing after
it. An enthusiastic "love it!" about the copy is approval of the *copy*, not
authorization to write — ask each write question separately and
unambiguously.

- After `create_draft_listing` succeeds, **re-fetch the listing
  (`get_listing`) before and between subsequent calls** where relevant, so
  every later confirmation is shown against current state, not stale
  assumptions.
- If the user tweaks any field after seeing a payload, re-show the full
  updated payload and confirm again; if the tweak touches
  title/tags/description text, re-run the Copy QA Gate on the edited text
  first.
- A partial confirmation ("yes but change the price to $20") is not a
  blanket yes — rebuild the payload, re-show it, confirm again.
- All research and lookup steps (`get_*`, `search_*`, `etsy-docs`) are
  read-only and need no confirmation.
- Respect the rate limit (5 req/s, 5,000/day) — the re-fetches here are few
  and cheap, but don't add gratuitous polling between steps.

## Report structure

**Before each write**, show the payload in exactly this shape and stop:

```
## Confirm write <n>: <tool name>
Listing: <listing_id or "new draft">
| Field | Value |
|---|---|
| title | <exact text> (<n>/140 chars) |
| tags | <13 tags, comma-separated> |
| price | <value> |
| quantity | <value> |
| who_made / when_made | <values> |
| taxonomy_id | <id — category name> |
| type | physical / download / both |
| shipping_profile_id | <id — profile name> (physical only) |
| readiness_state_id | <id — processing profile label> (physical only) |
| attributes | <name: value (photo/spec), from attributes-plan.mjs> |
| media | <rank, file, alt text; video or "no video"> |
| <any other field being sent> | <value> |

Preview: <first 40 title characters> | <first sentence> | main photo square vs competitors: <Strong/Weak, judgment>
Lint: PASS/WARN (listing-lint.mjs). QA: passed (Copy QA Gate) — for writes carrying copy
Nothing is written until you reply "yes / confirm" to THIS call. Later steps
(images, variants, files) will each get their own confirmation.
```

(For `update_listing_inventory`, replace the field table with the variant
table + raw `products` payload; for uploads, show `listing_id`, the local
file path, and rank/alt_text/name.)

**After everything is created**, close with:

```
# Listing created — <title> (id <listing_id>)
URL: <listing url>
State: draft (not buyer-visible until published)
Type: physical / download / both

## What was set up
- Draft created: <fields summary>
- Variations: <n products across <properties>, or "none">
- Images: <n> uploaded, in order <...> (always ≥1 — required by the Completeness Gate before creation)
- Video: <uploaded / none>
- Digital file: <filename attached / n-a for physical>

## Still needs manual action
- <e.g. "Publish when ready — say the word and I'll show the update_listing
  state:active payload for confirmation">
- <e.g. "Photos can't be quality-judged by this system — check them in
  Etsy's preview yourself">
```

## Next step

- **The listings-record file already exists** — the listing record (path in `../_shared/listings-record-guide.md`)
  was written incrementally through Steps 4-6 per
  `../_shared/listings-record-guide.md`; no extra action needed here, it's
  automatic for every listing this skill creates.
- **Save a reusable product template** — once the user gives final
  confirmation the finished listing looks good, offer to save everything
  reusable (copy, taxonomy, materials/styles, variant structure and pricing
  formula, image source list, shipping profile shape) per
  `../_shared/product-templates-guide.md`, so publishing the same product to
  another account later skips the research/pricing/image work. Offer this
  every time a listing was built from a source URL or supplier page, right
  after the final summary. If saved, set that template's
  `published_listings` entry and this listing-record's
  `product_template_ref` to point at each other.
- **etsy-listing-qa-check** — run it against the finished listing as an
  independent post-write confirmation that what landed on Etsy actually
  complies with the shop's field/style rules (title length, 13 lowercase
  tags, hook, Copy QA items). Offer this every time, right after the final
  summary.
- **etsy-optimize-listing** — later, once the listing is live and has its own
  sales history, that skill rewrites its copy/tags/price against live
  competitor data. The first 30 days are the experiment; if it isn't moving,
  that's the skill to come back with.
