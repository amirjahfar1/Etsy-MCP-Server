<!-- part of SKILL.md; parent keeps the index -->
### Standing rule — batch the intake questions, and pull the image ask forward

Steps 0a, 1, 1b, and 1c ask four independent questions — core name,
physical/digital, variants, personalization — none of which depends on the
answer to another. Asking them one at a time across four separate messages
costs the user four round trips for no ordering reason. **Batch them into
one intake message** ("What's the product, is it physical or digital, does
it have variants, and is it personalized?") and accept the answers however
they come back, still confirming each explicitly rather than assuming.

**Also pull the image-path request forward into this same intake message**
("and have your image files ready — I'll need at least one local path
before the draft can be created") rather than waiting until Step 3's image
step, deep after the research/copy work is already done. Asking early means
a "no images yet" answer pauses the flow *before* time is spent on
research/copy that would otherwise sit finished and unusable — see Step 3's
hard block on this same requirement.

### Standing rule — reused templates across accounts

A saved product template (`../_shared/product-templates-guide.md`) may have
first been written for a *different* account. Before reusing its copy/images
on a new account, re-check that nothing in it references the account it was
originally written for either — copy should match whichever account it's
being published to now, never a prior one.

### Step 2 — Research, then the copy

Run `../etsy-keyword-research/SKILL.md` (the only research procedure), including its proposal and the owner's yes. Do not skip it on your own and do not ask "research or not?". Only if the owner says to skip: draft from the brief with `../_shared/etsy-seo-standards.md`, label the copy "not researched", and still run the lint and Copy QA Gate.

Then draft with `etsy-new-listing-copywriter`'s Phase 2 (title, 13 tags, description) and return here; do not stop at that skill's draft offer. If the owner tweaks the copy, rerun lint and QA.

### Step 3 — Collect the operational fields (branch on Step 1)

**Supplier-specific rules:** read `supplier-merchize.md` (supplier ships a SKU/pricing sheet: mandatory before any price) or `supplier-aliexpress.md` (AliExpress source), only the one that applies.

**Standing rule — always ask for the exact price to set, every single
listing, no exceptions.** Never silently reuse a previous listing's markup
formula or assume "same as last time" even if the user gave one earlier in
the same session — always ask explicitly what price (or markup rule) to use
for *this* product before computing anything. A markup formula from an
earlier listing is a hint, not a standing default. **If Step 2's research
ran, restate its concrete price finding inline in the same question rather
than asking blind** — e.g. "research shows this niche averaging $X (landed
$Y with shipping), with a suggested price of $Z because <reason> — what
price should I set?" The user still decides every time; they just decide
with the number already in front of them instead of having to ask for it
back.

**Standing rule — `price` cannot be changed via `update_listing` once the
draft exists.** Confirmed via `etsy-docs`: `updateListing`'s request body has
no `price` field at all. Calling `update_listing` with a `price` argument
does not error — it returns 200 with the price silently unchanged, which
reads as success unless the returned value is checked. **Any price change
after `create_draft_listing` must go through `update_listing_inventory`**
(Step 5's endpoint), even for a listing with no real size/color variants —
call `get_listing_inventory` first to get the auto-generated single-product
record, then resend it with the updated `offerings[].price`. Always re-fetch
after any price-change call and confirm the number actually moved before
telling the user it's done.

Show both markup answers plainly in the write-confirmation payload (Step 4/Step 5's
report) so the markup is visible next to the numbers it produced, not hidden
inside a pre-computed price. Save the sheet's absolute path to
`supplier_sku_sheet_path` and the exact markup rule (e.g. "Tier 1 base cost +
$8 flat, shipping passed through with no markup") into the product
template's `variants.pricing_markup` per
`../_shared/product-templates-guide.md`, so a future republish of the same
product doesn't require re-reading the sheet from scratch — but always
re-confirm with the user that the saved markup numbers still apply before
reusing them, since markup strategy can change between runs.

**Universal (both types)** — all verified required fields of
`createDraftListing`:

- `quantity` (int) — **standing rule: always 999 for physical listings, no
  question asked.** For digital listings, 999 is also the shop default;
  still don't ask unless the user wants something else.
- `title`, `description`, `price` — from Step 2's approved copy.
- `who_made` — enum `i_did` | `someone_else` | `collective`. **Standing rule
  — never let this block the flow:** `who_made: "someone_else"` requires the
  target account to have at least one declared Production Partner on file, or
  `create_draft_listing` fails opaquely. Check with `get_shop_production_partners`
  (read-only, no confirmation) before building the Step 4 payload. If it
  returns a partner, use `who_made: "someone_else"` + `production_partner_ids`.
  **If it returns `count: 0`, do not stop and ask the user whether to add one
  — use `who_made: "i_did"` instead and continue the flow.** This is the
  shop's accepted standing practice (confirmed on a shop with zero
  production partners and where every existing supplier-sourced listing
  already uses `i_did`) — don't re-raise it as a blocker, just state which
  `who_made` value was used in the Step 4 confirmation payload so the user
  sees it.
- `when_made` — enum: `made_to_order`, `2020_2026`, `2010_2019`, `2007_2009`,
  `before_2007`, `2000_2006`, `1990s` … `1700s`, `before_1700`. **Standing
  rule: any custom/personalized product (buyer supplies a name, photo, text,
  size customization, etc. at purchase) always gets `made_to_order`** — don't
  ask, it's inherent to the product type.
- `taxonomy_id` (int) — the category. **Always confirmed with the user,
  never silently chosen.** Resolve a best-inferred candidate from the
  product brief (look it up via the `etsy-docs` MCP —
  `search_etsy_api`/`get_endpoint` — never guess a raw number with no
  lookup behind it), then **present the category name and id to the user
  and ask them to confirm it or name a different one** before it goes into
  the Step 4 payload. Don't treat "the live `create_draft_listing` call
  will reject a bad id anyway" as a substitute for asking — a wrong-but-valid
  category (e.g. a mug filed under "Home Decor > Wall Art" instead of
  "Kitchen & Dining > Drinkware") won't error at all, it'll just misfile
  the listing silently. If the user gives their own category instead,
  look that one up and confirm it resolves to a real taxonomy id the same
  way.
- `type` — set it **explicitly on the create call** from Step 1's answer
  (`physical` | `download` | `both`). Never leave it to the API default.
- `shop_section_id` — call `get_shop_sections` and offer a short pick-list
  (or "no section" as an explicit choice, not a silent default) — sections
  drive the shop's own storefront navigation, and a listing that never gets
  asked about one quietly skips a real merchandising field.
- `return_policy_id` — call `get_shop_return_policies` and offer a pick-list
  the same way. Applies to physical and digital listings alike; don't skip
  asking just because the product is a digital download.

**Physical branch:**

- `shipping_profile_id` — **required when `type` is `physical`**. Call
  `get_shop_shipping_profiles` and present a short pick-list of the shop's
  existing profiles and pick the one matching `../../_shared/shipping-rule.md` — don't ask the user to
  know a raw ID. If none matches, create one via
  `create_shop_shipping_profile` (needs `title`, `origin_country_iso`,
  `primary_cost`, `secondary_cost`, min/max processing days) — that is its
  own separately-confirmed write, with its own payload shown and its own
  explicit "yes" before calling.
- `readiness_state_id` — **also required when `type` is `physical`**
  (confirmed live: omitting it fails `create_draft_listing` with `"A
  readiness_state_id is required for physical listings."`). Call
  `get_processing_profiles` alongside the shipping-profile lookup above and
  use the 3-4 day one (`shipping-rule.md`); only call
  `create_processing_profile` if none exists, as its own separately-confirmed
  write.
- `materials` — **not optional in practice: get at least 1 real material for
  every physical listing**, even a one-word answer ("cotton", "ceramic").
  It's a genuine filtered-search field on Etsy, and a listing that skips it
  is quietly less discoverable. Array, letters/numbers/whitespace only —
  see the shared standards file.
- `styles` (array, up to 2, each ≤45 chars, letters/numbers/whitespace
  only) — **must get an explicit answer or an explicit "skip" before
  `create_draft_listing`, never silently omitted.** This field is
  **create-only**: `update_listing` has no `style`/`styles` field at all, so
  a skipped-now styles field is permanently lost, not deferred — the only
  way back is deleting and recreating the draft or editing manually in
  Etsy's own UI. Ask for it here, and make sure the user actually answers
  (yes or explicit no) rather than the question quietly going unanswered.
- Also worth asking in the same batch, genuinely optional: `item_weight` /
  `item_length` / `item_width` / `item_height` with `item_weight_unit`
  (`oz`,`lb`,`g`,`kg`) and `item_dimensions_unit`
  (`in`,`ft`,`mm`,`cm`,`m`,`yd`,`inches`); `processing_min`/`processing_max`.
- **Variants:** already asked in Step 1b — if the option sets or per-option
  price/quantity/SKU weren't fully pinned down there, finalize them here.
  The answers feed Step 5.

**Digital branch:**

- No shipping profile needed — don't ask for one.
- Ask for the **exact absolute local file path** of the digital deliverable
  (the file the buyer downloads) — never guess or construct a path. This
  feeds Step 7.

**Images and video (both types) — a first-class step, not an afterthought:**

- Ask for the **absolute local path(s)** of the image file(s) to attach, and
  the order they should appear in (rank 1 = first/leftmost, the thumbnail).
  Rename gallery files to readable hyphenated names, and write each `alt_text` as one sentence describing what is visible in that photo
  (`../../_shared/etsy-seo-standards.md` "Image alt text"). Send `alt_text` and `rank` together. Warn, never block: no unedited real photo, AI images without a disclosure line.
- Ask whether they have a listing video (Etsy allows one) and its local path.
- **Hard block, no exceptions: do not call `create_draft_listing` until at
  least one real image path has been collected.** Per the Listing
  Completeness Gate in `../_shared/etsy-seo-standards.md`, a photo-less draft
  is an incomplete listing, not a placeholder to fill in "later." If the user
  has no image ready yet, pause the entire creation flow here — do not
  proceed to Step 4 — and resume once at least one image is provided. Never
  create the draft first on the promise that images will follow.
