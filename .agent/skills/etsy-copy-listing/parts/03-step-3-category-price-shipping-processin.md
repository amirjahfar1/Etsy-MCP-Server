<!-- part of SKILL.md; parent keeps the index -->
### Step 3 — Category, price, shipping/processing (3-5 days), personalization — all always confirmed

**Batch these four into one decision message** — category, price, shipping,
and personalization are independent decisions with no ordering dependency
on each other, so ask all four together ("1. Category: source uses X — keep
it or change? 2. Price: source charges Y — what should this one charge?
3. Shipping: profile Z at 3-5 days — ok to use? 4. Personalize: source
has/hasn't got personalization set up — should this clone?") rather than
four separate round trips. Accept the answers in any combination; only
proceed to Step 4 once all four are explicitly settled.

- **Category (`taxonomy_id`) is always confirmed, never silently reused.**
  State the source listing's current category plainly (id and name — look
  the name up via `etsy-docs`/`get_taxonomy_properties` if `get_listing_details`
  didn't already return it readably) and ask the user directly: **use this
  same category, or pick a different one?** If they want a different
  category, resolve the new one the same way `etsy-create-listing` Step 3
  does (look it up, don't guess a raw id) and confirm that instead. Don't
  proceed to Step 4 until the category is explicitly settled either way.
- **Price is always asked, never inherited.** Show the source listing's
  price (and, if the source has multiple variants at different prices, the
  per-variant spread) purely as a reference point, then ask the user what
  price to set on the new draft — a single price, or per-variant prices if
  the source has priced variants differently. Don't proceed to Step 4 until
  they've given an explicit number (or numbers).
- `type` — taken directly from the source listing's `listing_type`.
- **Shipping/processing is always standardized to 3-5 days, and always
  confirmed before use** — this shop's standing default, independent of
  whatever processing/shipping window the source listing itself actually
  uses. Look for an existing target-account shipping profile whose
  processing time is 3-5 days; if none fits, create one
  (`create_shop_shipping_profile`, confirmed write, per the base-profile
  gotchas in `CLAUDE.md`) with `min_processing_time: 3`,
  `max_processing_time: 5`. Show the user which profile (existing or
  newly-created) will be used and get an explicit yes before Step 4 uses
  it — never silently reuse whatever profile happens to be the account
  default.
- `readiness_state_id` — pick or create a processing profile on the target
  account matching the same 3-5 day window (via `get_processing_profiles`),
  not the source listing's own `processing_min`/`max`.
- **Personalization — whether to include it at all is always confirmed,
  independent of what the source listing has.** Look at the source
  listing's title/description/images for any personalization signal (a
  name, initials, text, photo, size customization, "add your own X," etc.),
  then explicitly ask the user to confirm: should this clone be a
  personalized/customizable listing? Don't just infer it from whether
  `get_listing_personalization` happened to return questions on the
  source — a source listing can have stale/misconfigured personalization,
  or can look personalized in its copy without actually having the
  question set up. If confirmed yes, the source's own
  `personalization_questions` (if any) are the starting proposal shown to
  the user in Step 4.3 — not auto-applied. If confirmed no, skip Step 4.3
  entirely even if the source had questions configured.

### Step 4 — Build the draft (one shot, real copy from the start)

Follow `../etsy-create-listing/SKILL.md` Steps 4 through 7, with
title/tags/description from Step 2, category/price/shipping/processing
(3-5 days) all confirmed in Step 3, and quantity/materials/styles plus the
variation/image *structure* cloned from the source (personalization only
if Step 3 confirmed it):

1. `create_draft_listing` — confirmed write. Payload = Step 2's researched
   title/tags/description + the user-confirmed category (`taxonomy_id`)
   from Step 3 + the user-confirmed price from Step 3 + materials/styles
   cloned from the source + type/shipping/processing (3-5 days) from
   Step 3.
2. `update_listing_inventory` — confirmed write, rebuilding the source's
   `property_values`/`offerings` *structure* (property names, values,
   per-SKU quantity/SKU) against the *new* listing_id and the target shop's
   own `readiness_state_id` — but with the **user-confirmed price(s) from
   Step 3**, not the source's own per-SKU prices. Standard-property
   `value_id`s from the source can usually be reused as-is (they're
   taxonomy-wide, not shop-specific); custom-property slots (513/514/516)
   just need the same `property_name` and freeform `values` text
   recreated — new `value_id`s get auto-assigned.
3. `update_listing_personalization` — **skip entirely if Step 3's
   personalization confirmation came back no.** If it came back yes, show
   the user the exact list of personalization questions proposed (starting
   from the source's own questions if it had any, or built from scratch
   with the user if it didn't) — question text, type, required/optional,
   character/file limits — and get an explicit confirmation on that list
   specifically before writing. Once confirmed, submit
   `personalization_questions` (dropping each source `question_id`, since
   those are fresh on the new listing).
4. Images — download **every** source image URL (all of them, 100% as-is,
   no subset) to a local temp file, then `upload_listing_image` one at a
   time in the same order, **with no per-image confirmation** — the image
   list is part of the create table the user approved (CLAUDE.md "images
   and video are uploaded by Claude as part of listing creation"). The separate
   image-copyright disclosure above (about the photos being the source
   listing's own, not this shop's) still applies.
   **If the product is clothing/apparel**, confirm a size-chart image is
   included in this upload sequence (from the source's own gallery if it
   has one, otherwise ask the user for one) before treating this step as
   complete — see the Standing rule above.
5. Sync the listings-record file per `../_shared/listings-record-guide.md`
   after each successful write, same as always. Add a `cloned_from` field
   to the record (source `listing_id` and URL) so the lineage is
   traceable later.
