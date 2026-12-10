<!-- part of SKILL.md; parent keeps the index -->
### Step 0 — Resolve the source listing and target account

- Get a `listing_id` or a listing URL from the user; if a URL, extract the
  numeric ID from it (Etsy listing URLs are `etsy.com/listing/<id>/<slug>`).
- Confirm the **target account** to clone into — use the session's already
  active account if one is set (per this project's session-account-context
  rule in `CLAUDE.md`), otherwise ask. The source listing can belong to
  *any* shop, including the target account's own shop — all the reads in
  Step 1 are public/read-only and work regardless of who owns the source.

### Step 1 — Read the entire source listing (read-only, no confirmation needed)

Pull everything before researching or building anything:

- `get_listing_details` with `includes: [Images, Videos, Inventory]` — full
  field set: title, description, tags, materials, styles, price, quantity,
  who_made, when_made, taxonomy_id, type, processing_min/max,
  shipping_profile_id (the ID only — see the shipping caveat below).
- `get_listing_inventory` (or `get_listings_inventory_by_ids` for a batch) —
  full variation structure: `products` array, `property_values`
  (`property_id`/`property_name`/`values`), `offerings`
  (`price`/`quantity`), and the `*_on_property` arrays.
- `get_listing_personalization` — full `personalization_questions` if the
  source listing has any (public endpoint, no OAuth needed, works on any
  listing_id).
- `get_listing_images` / `get_listing_videos` — the full ordered
  image/video URL list.

**Known gap — shipping cost isn't actually clonable.** `shipping_profile_id`
on the source listing is visible, but the actual per-destination costs
behind it are only readable via `get_shop_shipping_profile`, scoped to the
*caller's own* shop — you cannot read another shop's real shipping profile
numbers through this API. The clone does not need them: shipping and processing follow
`../../_shared/shipping-rule.md`.

**Brand/trademark screen** (gate A7), right after the read: on a franchise, brand, character, team or celebrity name, name the term and the risk and ask once, "list it anyway?". Yes: continue. No: stop.

### Step 2 — Tag-seeded research, before the draft exists

1. Run `../etsy-keyword-research/SKILL.md` (the only research procedure), seeded with the source listing's own tags and this listing as a reference. Skip only when the owner says so. Never ask the user to choose tags a second time.
2. Write title, 13 tags and description from the approved keywords (title rule and description template in `../_shared/etsy-seo-standards.md`). The description is original, not a reword of the source.
3. Run `listing-lint.mjs` and the Copy QA Gate, then present the copy.
