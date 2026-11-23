# Product Templates — shared save/reuse workflow

Referenced by `etsy-create-listing` (and any future skill that assembles a
full listing from an external source, e.g. a supplier/dropship product page).
This is a **local data store**, not an Etsy API resource — read/write it with
the ordinary Read/Write/Edit file tools, never through an `etsy` MCP tool.

## Why this exists

Building a listing from a supplier page (Merchize, Printify, etc.) means
research that doesn't change per shop: the copy (title/tags/description), the
taxonomy category, materials/styles, the variant structure (which axes, which
values, which SKUs, the pricing formula), and the image set. What genuinely
differs per Etsy account is only the **shipping profile** and **processing
profile** (both are account/shop-scoped numeric IDs, never portable) and the
final `listing_id`/URL. Once a listing has been built and the user confirms
it's good, save everything reusable so that publishing the *same* product to
a *different* (or the same) Etsy account later is "give me the URL again, or
just say the product name" — not a full re-run of research, pricing, and
image sourcing.

## File location — organized by supplier

One JSON file per product at
`../../../data/products/<Supplier Name> products/<product-slug>.json`,
relative to any skill's own folder (`.claude/skills/<name>/` or
`.agent/skills/<name>/` — both resolve to the same physical file, nothing to
keep in sync). Products are grouped into a **per-supplier subfolder** (e.g.
`data/products/Merchize products/`, later `data/products/Printify products/`)
because this shop sources from multiple different suppliers — keeping them
separate avoids naming collisions and makes it obvious at a glance which
supplier catalog a saved template came from. Derive the subfolder name from
the `supplier` field (title-case the supplier name + literal " products",
e.g. `supplier: "Merchize"` → `Merchize products/`). If a listing wasn't
built from any supplier page, use a `Custom products/` subfolder instead of
leaving `supplier` ambiguous.

The whole `data/products/` directory (all supplier subfolders under it) is
gitignored (shop-specific runtime state, like `accounts.json` and
`tags-database.json`) — create the supplier subfolder if it doesn't exist
yet. Slug the filename from the product name (e.g. "Welcome Sign" →
`welcome-sign.json`).

**`source_url` is a required field, always** — it's both the durable record
of where the product came from and the primary match key for the reuse-check
in `etsy-create-listing`'s Step 0. Never save a template without it when a
source page exists.

## Schema

→ `product-templates-guide-parts/01-schema.md` (4 KB): read this part when you reach this section.

## When to save (after `etsy-create-listing` finishes)

Once the listing is created, images are uploaded, and the user has given
final confirmation that it looks good (a plain "good"/"OK"/"looks right", not
just approval of one individual write step) — offer once: **"Save this as a
reusable product template? Next time you want to publish the same product to
another account, I can skip the research/pricing/image work."**

If yes:

1. Determine the supplier subfolder from the `supplier` field (e.g.
   `Merchize products/`) and read/create it under `data/products/` if it
   doesn't exist.
2. Build the filename from the product name slug. If a file for this
   `source_url` already exists anywhere under `data/products/` (check across
   supplier subfolders, not just the one you'd otherwise write to — a
   product's supplier shouldn't change, but don't assume), this is an
   **update**, not a new file — overwrite
   `listing_data`/`images`/`variants`/`shipping_template` with the current
   run's values (the copy may have been tweaked since last time) and
   **append** to `published_listings` rather than replacing it, so every
   account this product has ever been published to stays on record.
3. Write the file, set `last_updated`. Confirm briefly: "Saved as
   `data/products/Merchize products/welcome-sign.json` — reusable for future
   publishes."

If no: skip silently, nothing is lost — the listing itself is still live,
this is only about *future* reuse.

## When to offer reuse (start of `etsy-create-listing`)

→ `product-templates-guide-parts/02-when-to-offer-reuse-start-of-etsy-create.md` (4 KB): read this part when you reach this section.

## Blind spots — state plainly

- A template can go stale: supplier pricing changes, a shop's shipping needs
  change, competitor research ages. Use `last_updated` to flag an old
  template (e.g. "this template is from 3 months ago — supplier costs may
  have moved, worth double-checking before reusing the price formula as-is")
  rather than silently treating a saved template as current truth.
- Local image file paths are session-scoped (scratchpad directories get
  cleaned up) — always keep `source_urls` as the durable fallback, and expect
  to re-download rather than assume `local_files` still exist.
- Numeric IDs (`shipping_profile_id`, `readiness_state_id`, `taxonomy_id` is
  the one exception — taxonomy IDs are global and portable) are never
  portable across accounts — the guide above calls this out at the one place
  it matters (shipping) but it's worth restating: never copy a
  `shipping_profile_id`/`readiness_state_id` from `published_listings` into a
  *different* account's create call.
