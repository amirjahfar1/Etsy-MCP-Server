<!-- part of SKILL.md; parent keeps the index -->
### Step 5 — Variations (physical listings with variants only)

Variations are **not** set via `create_draft_listing` at all — this is a
separate step against the now-existing listing, via `update_listing_inventory`
(`PUT /listings/{listing_id}/inventory`). Every requirement below is
confirmed against the live API (`etsy-docs`'s `get_endpoint` for
`updateListingInventory`/`getListingInventory`, plus errors hit in practice)
— treat this as the authoritative checklist, not just a rough shape.

**Hard limits, confirmed from the endpoint spec:**

- **Maximum 2 variation properties per listing** (e.g. Size + Color, or here
  Type + Size). The API has a `max_variations_supported` param that mentions
  a 3rd property, but it's explicitly marked "Coming soon" in Etsy's own
  docs — do not plan for 3 today. If the product brief has more than 2
  independent variant axes, tell the user this is an Etsy platform limit and
  ask which 2 matter most (or whether some axes should collapse into one
  property's values, e.g. "Small Red" / "Large Blue" as combined values).
- **No parenthesis characters `(` or `)`** in any `property_values.values`
  string — Etsy's schema explicitly disallows them. Reword instead of using
  them (e.g. "12x18 inch" not "12x18 (inches)").

**Building the payload:**

1. Call `get_listing_inventory` on the new `listing_id`. Read the
   auto-generated default single-product inventory record and the taxonomy's
   available property/value structure — the `property_id`s and `value_id`s
   you may use come from here, not from guessing.
2. Decide **standard vs custom property** for each variant axis:
   - **Standard property** (e.g. the taxonomy's built-in "Size" or "Color",
     which ships with a fixed `possible_values` list): reference it by
     `property_id` + `value_ids` from that list. No `property_name` needed —
     Etsy already knows the property's name.
   - **Custom property** (the variant axis doesn't match anything in the
     taxonomy — e.g. "Type: 1-side Printed / 2-side Printed" isn't a
     standard Etsy property): look up the taxonomy's freeform **"Custom
     Property"** slots via the `etsy-docs` MCP (`getPropertiesByTaxonomyId`
     for the listing's `taxonomy_id` — they show up with `display_name:
     "Custom Property"` and an empty `possible_values`). Reference one by
     `property_id`, supply your own values as free text in `values` (leave
     `value_ids` empty — Etsy assigns IDs on save), **and you must also send
     `property_name`** (e.g. `"Type"`) — Etsy has no name of its own for a
     custom slot. Omitting `property_name` on a custom property fails with
     `"Expected string value for 'property_name' (got NULL)"`.
3. Build the `products` array — one entry per variant combination, each with:
   - `sku` — a unique SKU string per combination if the product has real SKUs
     (e.g. from a supplier's own SKU sheet); otherwise leave blank.
   - `offerings: [{quantity, is_enabled, price, readiness_state_id}]` —
     **every offering needs its own `readiness_state_id`** (same value as the
     listing's own, from Step 3's `get_processing_profiles` lookup), even
     though it looks like listing-level data — omitting it fails with
     `"All offerings need readiness state"`.
   - `property_values` — **every product must carry the same set of
     property_ids** (e.g. if product A has Type+Size, product B can't have
     only Size) — one entry per variant axis, each combination of values
     across axes appearing exactly once across the whole `products` array.
4. If price, quantity, SKU, or processing time varies by a specific property
   (e.g. price differs by size), set the matching top-level array so Etsy
   knows which axis controls it: `price_on_property`, `quantity_on_property`,
   `sku_on_property`, `readiness_state_on_property` — each an array of the
   controlling `property_id`(s). **This is required, not optional, whenever
   that field actually differs across products** — confirmed live: 4 products
   with different `sku` values but no `sku_on_property` failed with
   `"Error: sku must be consistent across all products"`. If ANY field
   differs per product, its `*_on_property` array must list the controlling
   property_id, or the call rejects.

**Standard properties accept freeform values, not just their listed
`possible_values`** — confirmed live: sending a standard property (e.g.
`property_id: 513` for "Size" on taxonomy 2869, found via the
`get_taxonomy_properties` tool or by checking a same-taxonomy competitor's
`get_listing_inventory`) with a real-world value not in its suggested list
(`values: ["3 inch"]`, empty `value_ids`) succeeded — Etsy auto-assigned a
new `value_id`. Don't assume a standard property is a closed enum; a
sensible custom value is usually accepted, though checking
`get_taxonomy_properties`'s list first is still the safer starting point
when the exact value already exists there.
5. This is real complexity — walk through it carefully. Show the user the
   full constructed `products` payload in plain terms ("4 products: 2 types ×
   2 sizes, price varies by both, quantity uniform at 999"), alongside the
   raw payload, and **wait for its own explicit confirmation before calling
   `update_listing_inventory`**.
6. After the call, re-fetch with `get_listing_inventory` and echo the
   resulting variant table so the user sees what actually landed. **Update
   the listings-record file's `variants`** per
   `../_shared/listings-record-guide.md`.

**Variation photos:** if `VARIANT_PHOTOS` (or the owner) says which photo shows which option, upload the images first (Step 6), then call `update_variation_images` (`property_id`, `value_id` from `get_listing_inventory`, `image_id`), with that mapping shown in the inventory confirmation.

Skip this step entirely for digital listings and no-variant physical ones.
