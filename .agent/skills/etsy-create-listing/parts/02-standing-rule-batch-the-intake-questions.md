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

### Step 2 — Research first? Then get the copy

Ask whether the user wants **research done first**.

- **Yes:** ask the same benchmark-sourcing question used across this skill
  set: "Do you already have preferred keywords/tags you want used, do you
  want to give me 2-3 top-ranking listings so I can analyze their tags into
  common vs unique and we decide together, or should I search myself?" Then
  execute `etsy-new-listing-copywriter`'s **Phase 1 (Research)** and
  **Phase 2 (Generation)** exactly as documented in that
  file — its product brief, benchmark selection, tag frequency analysis,
  internal-benchmark check, pre-flight validation, and mandatory Copy QA Gate
  all apply unchanged. When that skill's copy-paste report exists (title,
  full 13 tags, description), return here to Step 3. Do not stop at that
  skill's "want me to create a draft?" offer — this skill owns the creation
  flow from here.
- **No:** collect a minimal brief directly (what the product is, materials/
  files included, intended price, who it's for) and draft the title, 13 tags,
  and description against `../_shared/etsy-seo-standards.md`'s field rules.
  **Still run the Copy QA Gate from that shared file before presenting any
  copy** — skipping research never means skipping the gate. Label the copy as
  un-researched so the user knows it's theory-grounded, not market-grounded.

Either way, nothing proceeds to Step 3 until the user is happy with the copy.
If they tweak it, re-run the Copy QA Gate against the tweaked text.

### Step 3 — Collect the operational fields (branch on Step 1)

**Supplier SKU/pricing sheet — mandatory first, when sourced from Merchize (or any supplier that ships one)**

Before asking anything else in this step: if the product came from Merchize
(or the user names another supplier that provides a per-product SKU/pricing
spreadsheet), **that sheet is a hard requirement, not optional** — never
build variants, a price, or a shipping profile from memory, estimation, or
a prior listing's numbers. Ask for the absolute local path to the file (or
the pasted data) and read it before continuing with anything else in this
step.

Merchize's sheet format (confirmed from the shop's real files):

- Columns: `SKU product`, `Printing method`, `SIZES`, `SKU variant` — one row
  per variant combination.
- **Tier-wise pricing** — Merchize prices vary by order-volume tier; **this
  shop always uses Tier 1** pricing. Confirm the sheet's Tier 1 column/section
  before reading any cost — never pull a different tier's numbers by mistake.
- Per-product, also unique and required reading: **base cost**, **shipping
  cost** (varies by destination country/region — read every row/column
  Merchize provides, don't assume one flat worldwide rate), **minimum/maximum
  production time**, and **extra item cost** (the marginal cost for each
  additional unit in the same order — this maps to the Etsy shipping
  profile's `secondary_cost`, distinct from the first-item `primary_cost`).

**Also check the supplier's own product page for what it needs to actually
personalize the item** — separate from pricing/shipping. Look for the
supplier's own "customizable"/"design template"/"mockup" instructions (e.g.
Merchize product pages link a "Download Mockup & Template" file and note
whether printing is DTF/DTG, and whether it's produced per-order or from a
design prepared once). This tells you whether a buyer's Etsy
personalization-box text (a name, initials, a date) actually flows through
to production automatically, or whether the shop has to manually build each
order's artwork from the template before sending it to the supplier — **don't
assume either way.** If the supplier's page doesn't say and it isn't
obvious, flag this as an open question for the user before promising a
personalization box the shop can't actually service unattended.

Once the sheet is read, **before building any price or shipping payload, ask
the user two required questions in one batch — never assume a markup:**

1. **Base price markup** — how much to add on top of Merchize's Tier 1 base
   cost per variant? Get an exact flat amount or percentage from the user;
   compute `price = base_cost + markup` (flat) or `base_cost * (1 + pct)`
   (percentage) per SKU/variant accordingly. State which formula was used
   in the confirmation payload.
2. **Shipping markup** — should that same markup also apply to the shipping
   cost, or should shipping be passed straight through unchanged?
   - **Yes** → apply the same markup rule to `primary_cost`/`secondary_cost`
     when building the shipping profile.
   - **No** → use Merchize's shipping cost and extra-item cost exactly as
     given (zero added margin) for `primary_cost`/`secondary_cost`.

**Standing rule — Everywhere Else / ROW shipping is always $10-15**, regardless
of what any individual product's markup answer above says. When building the
catch-all "everywhere else" destination (no `destination_country_iso`/
`destination_region` set — see Step 3's shipping-profile-destination
guidance): if the SKU sheet's own ROW/rest-of-world column gives a shipping
fee, use it as long as it falls in (or reasonably close to) the $10-15 band;
if the sheet gives no ROW figure at all, pick a value at random within
$10-15 rather than asking the user or defaulting to a fixed number every
time. Named-region destinations (US, CA, GB, EU) are unaffected — this only
governs the final "everywhere else" catch-all bucket.

**AliExpress — sourcing rules (parallel to the Merchize section above, but this supplier has no formal SKU/pricing sheet)**

When the product came from an AliExpress product page, there is no
spreadsheet to read — and unlike Merchize/other suppliers, **do not attempt
to scrape images, variations, pricing, or shipping/delivery time off the
AliExpress page.** The shop owner supplies all of that directly (confirmed
standing instruction, since automated scraping of AliExpress proved
unreliable in practice — heavy client-side rendering, geo-localized
pricing/currency, and this project's browser tooling repeatedly timing out
trying to screenshot/read the page). This narrows this skill's own job on
the AliExpress page down to one thing: **read the product description/
specifications text** (via a plain text fetch of the page, not screenshots)
to inform Step 2's research/copy — the same way any other research source
feeds the copywriter, nothing more.

Per-field split of responsibility for AliExpress-sourced listings. The
`Add Product/AliExpress/_template/product-details.txt` handoff file (see its
own `RESEARCH`/`IMAGES / VIDEO`/`PRICING` sections) is the standard intake
format for this — read the whole folder's text files, not just the fixed
template fields, since the owner may add extra detail outside the template.

- **Product core name** — the user states it directly (Step 0a still always
  asks/confirms it explicitly, per the standing rule above).
- **Reference listing research (optional, `RESEARCH` field in the template)**
  — if the owner gives one or more reference listing IDs/URLs (their own or a
  competitor's), fetch each via `get_listing_details`/`get_listing` before
  drafting copy and read its title, tags, and description for what's already
  working — feed this into Step 2's research/copy phase as an additional
  input alongside the normal keyword research, don't treat it as a
  replacement for that research.
- **Tags bank check — mandatory, every AliExpress product, no exceptions.**
  Per the strict standing rule in the root `CLAUDE.md` ("every new draft
  checks the bank first"), look up `tags-database.json` by the product's
  name/type **before** finalizing tags, and if a matching category exists,
  show the owner the saved tags before proceeding. This runs regardless of
  whether reference listings were also given — the two research inputs are
  additive, not either/or.
- **Variations** — the user provides the option sets directly (e.g. which
  color/design numbers or names, which sizes) — do not scrape swatches or
  dropdowns off the page. Still follows the normal Step 1b/Step 5 flow (max
  2 variation properties) once the user's option sets are in hand.
- **Media, including the size chart and the featured image** — the user
  provides the image URLs or local paths directly, **including the size
  chart image for clothing/apparel items** — do not pull images from the
  AliExpress page automatically. Add the size chart to the listing's image
  set (a normal `upload_listing_image` call, its own confirmation) — treat
  "size chart provided and uploaded" as a required item on the Step 3b
  Completeness Gate check for any AliExpress-sourced clothing listing, don't
  let one reach Step 4 without it. **Identify the featured/thumbnail image
  by filename, not just numeric rank** — the template asks the owner to
  confirm the featured file's name contains the word "Featured" (e.g.
  `1-Featured-hoodie.jpg`); use that file as `rank: 1` / the primary image
  when both a number prefix and the "Featured" marker are present, and flag
  it to the owner if the template says "yes" but no filename in `images/`
  actually contains "Featured" — don't silently guess which file that is.
- **Pricing — support either a single flat cost or a per-variant cost table,
  read from whatever the template's `PRICING` section actually contains.**
  The template asks the owner to state which model applies (`single` or
  `variant-wise`) before listing numbers — **always** derive the model from
  that answer plus the actual data given, not from an assumption: a single
  number under "Per-variant base cost" means every variant/offering uses that
  one cost; a per-variant list means each offering gets its own cost in the
  `update_listing_inventory` payload (`price_on_property` must then include
  the controlling property, per the price-on-property gotcha documented in
  the root `CLAUDE.md`). The user provides the actual base cost directly
  either way (never compute it from a geo-localized/converted page price).
  Base price markup still follows the universal standing rule below (always
  ask, every time).
- **Stock quantity — read from the template's `PRICING` section
  (`Per-variant stock quantity`), same single-vs-variant-wise logic as cost
  above.** A single number applies to every offering; a per-variant
  breakdown needs its own `quantity_on_property` entry in
  `update_listing_inventory`. Don't confuse this with `create_draft_listing`'s
  create-time `quantity` field, which is always capped at 999 regardless
  (see the root `CLAUDE.md`'s `quantity` gotcha) — this field is the real
  per-offering stock set afterward via `update_listing_inventory`.
- **Shipping cost — hard-coded flat rule, no markup question needed, and reuse one standing profile.**
  Every AliExpress-sourced listing uses these exact flat shipping rates
  regardless of what AliExpress itself charges or what markup would
  otherwise apply (updated 2026-07-22 per explicit user instruction,
  superseding an earlier USA/UK 4.99, Canada 5.99, Europe 6.99 table):
  **USA free, UK free, Europe 4.99 USD, Rest of World (catch-all, including
  Canada — folded in since the user's latest instruction only named 4
  tiers) 9.99 USD.** Before creating a new shipping profile, call
  `get_shop_shipping_profiles` and check for one already titled
  "AliExpress Shipping" on the target account — **reuse its
  `shipping_profile_id` rather than creating a duplicate profile every
  time.** Only create it once per account (confirmed write, same as any
  shipping profile creation) the first time this skill handles an
  AliExpress-sourced listing on that account; every AliExpress listing
  after that just reuses the same `shipping_profile_id`. Build it with
  `primary_cost` values of 0/0/499/999 (cents) for the US/GB/EU-region/
  catch-all destinations respectively — skip the Merchize-style
  base-cost+markup shipping calculation entirely for AliExpress products.
  Default `secondary_cost` to match `primary_cost` on each destination
  unless the user says otherwise. **This flat rate table is a standing
  default, not a one-time answer** — keep using it for every future
  AliExpress-sourced listing without asking again; only change it if the
  user explicitly says to change the shipping for a listing (their own
  stated condition for when this default should be revisited).
- **Processing time — reuse the shop's existing 3-5 day profile, don't
  create a new one.** Call `get_processing_profiles` and use whichever
  existing profile is already set to `processing_min: 3` / `processing_max: 5`
  for every AliExpress-sourced listing. Only fall back to
  `create_processing_profile` (its own confirmed write) if no such profile
  exists yet on this account.
- **Delivery/shipping time — the user provides it directly.** Do not try to
  read an estimated delivery date off the AliExpress page (it's
  geo-localized and unreliable without an order-date reference — confirmed
  in practice). Ask the user for the expected delivery-day range and use
  that as the shipping profile destination's `min_delivery_days`/
  `max_delivery_days`. Show the figures in the shipping-profile confirmation
  payload and get explicit confirmation before creating it.
- **Customization — always ask explicitly, never infer.** Confirm directly
  with the user whether this AliExpress product is a **customizable/
  personalized item** (buyer submits a name, photo, text, or size at
  checkout) or a **normal, non-personalized item** — AliExpress listings
  don't reliably state this the way a Merchize product page does. This
  answer decides whether Step 4b's `update_listing_personalization` step runs
  at all, and feeds the `when_made: made_to_order` standing rule below for
  personalized items.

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
  shop's accepted standing practice (confirmed on `itrat_etsy`, which has zero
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
  existing profiles (name, cost, processing time) — don't ask the user to
  know a raw ID. Only if none fit, offer to create one via
  `create_shop_shipping_profile` (needs `title`, `origin_country_iso`,
  `primary_cost`, `secondary_cost`, min/max processing days) — that is its
  own separately-confirmed write, with its own payload shown and its own
  explicit "yes" before calling.
- `readiness_state_id` — **also required when `type` is `physical`**
  (confirmed live: omitting it fails `create_draft_listing` with `"A
  readiness_state_id is required for physical listings."`). Call
  `get_processing_profiles` alongside the shipping-profile lookup above and
  present its existing profiles (processing days) the same way; only offer
  `create_processing_profile` if none fit, as its own separately-confirmed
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

- **Standing rule — try the source first:** when the product came from a
  source URL (Merchize or any supplier page), attempt to pull product images
  straight from that page/link before asking the user for anything. Only
  fall back to asking the user for an absolute local path or an image link
  when the source page has no usable images (none found or broken). Never
  skip straight to asking the user without trying the source link first
  when one exists.
- Ask for the **absolute local path(s)** of the image file(s) to attach, and
  the order they should appear in (rank 1 = first/leftmost, the thumbnail).
  `alt_text` is derived automatically, not asked about (hard rule, 2026-08-19,
  see `../_shared/etsy-seo-standards.md` "Image alt text"): rename each gallery
  image locally to a keyword-rich hyphenated name first, then set `alt_text` to
  that filename with the extension stripped and hyphens turned into spaces; the
  featured image uses the product's core name; a size chart uses `size chart`.
  Always send `alt_text` and `rank` together on in-place updates.
- Ask whether they have a listing video (Etsy allows one) and its local path.
- **Hard block, no exceptions: do not call `create_draft_listing` until at
  least one real image path has been collected.** Per the Listing
  Completeness Gate in `../_shared/etsy-seo-standards.md`, a photo-less draft
  is an incomplete listing, not a placeholder to fill in "later." If the user
  has no image ready yet, pause the entire creation flow here — do not
  proceed to Step 4 — and resume once at least one image is provided. Never
  create the draft first on the promise that images will follow.
