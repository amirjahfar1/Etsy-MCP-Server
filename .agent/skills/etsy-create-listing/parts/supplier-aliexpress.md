<!-- part of SKILL.md Step 3; read only for AliExpress-sourced products -->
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
`product-details.txt` form (groups LISTING, PRICE AND OPTIONS, PRODUCT FACTS, RESEARCH, RISK, NOTES) is the standard intake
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
- **Shipping, processing and delivery days:** follow `../../_shared/shipping-rule.md` (country list, 3-4 day processing, 8-12 day delivery, reuse a matching profile, else create one). Do not ask the owner for them or read them off the supplier page.
- **Customization — always ask explicitly, never infer.** Confirm directly
  with the user whether this AliExpress product is a **customizable/
  personalized item** (buyer submits a name, photo, text, or size at
  checkout) or a **normal, non-personalized item** — AliExpress listings
  don't reliably state this the way a Merchize product page does. This
  answer decides whether Step 4b's `update_listing_personalization` step runs
  at all, and feeds the `when_made: made_to_order` standing rule below for
  personalized items.
