<!-- part of product-templates-guide.md; parent keeps the index -->
## When to offer reuse (start of `etsy-create-listing`)

Before Step 1, if the user's request includes a URL (a supplier/product page)
or names a product that sounds like something built before, check every
supplier subfolder under `data/products/` for a file whose `source_url`
matches (or, absent a URL, a `product_name` that's an obvious match) — search
across all subfolders, don't assume which supplier it's under. Matching is
exact-URL-first; only fall back to name-similarity if no URL was given.

If a match exists, show a short summary — product name, when it was last
published, which accounts it's already live on — and ask: **"Found a saved
template for this product (last published to <account> on <date>). Reuse it,
or do fresh research?"**

- **Reuse:** skip Step 2 (research/copy) and the copy/taxonomy/materials/
  styles/variant-structure/pricing-formula parts of Step 3 entirely — pull
  them straight from the template. **Still go through every other
  step normally**: Step 3's shipping-profile and processing-profile lookups
  are account-specific and must be redone for *this* account —
  1. Call `get_shop_shipping_profiles`/`get_processing_profiles` on the
     target account and check for a profile whose **name matches the
     template's `shipping_template.profile_title`** (shipping profiles are
     always named after the product — e.g. "Welcome Sign Shipping", never a
     generic name — precisely so this lookup can identify a match at a
     glance, across products and across accounts).
  2. **If a matching profile exists, ask the user explicitly: reuse the
     existing profile, or create a fresh one from the template's
     `shipping_template` shape?** Never decide this silently, even though
     the existing one "fits" — the same product can legitimately need
     different rates on different runs (a rate change, a different
     fulfillment location, testing), and that's the user's call each time,
     not an inferred default.
  3. **If creating fresh, the template's `shipping_template` already has
     every field needed** (title, origin, all destinations with their
     costs/delivery days, processing days) — build and show that payload for
     the normal write confirmation **without asking the user to re-supply
     any of the countries/prices/days again**; those questions were only
     ever needed the first time a product's shipping was designed, not on
     every reuse. The confirmation is "here's the payload from the saved
     template, confirm to create it" — not a fresh round of shipping
     questions.
  4. **Confirmed live: Etsy rejects a shipping profile title that already
     exists on the shop** (`create_shop_shipping_profile` fails with
     `"Shipping profile '<title>' already exists"`). This means "create
     fresh" while a same-titled profile already exists (step 2, if the user
     picks fresh anyway on the *same* account rather than a different one)
     will fail on the exact `profile_title` from the template — **flag this
     to the user before attempting** ("this account already has a profile
     named X, a fresh one needs a distinct title, e.g. 'X 2' — proceed with
     that name, or reuse the existing one after all?") rather than
     discovering the API rejection mid-flow. This scenario is normal on a
     *different* account (no name collision there) — it only bites when
     "create fresh" is chosen on an account that already has that exact
     title.
  Either way (reused or freshly created), this is still its own confirmed
  write same as any other account. Step 4's `create_draft_listing`
  confirmation, Step 5's `update_listing_inventory` confirmation, and Step
  6's per-image `upload_listing_image` confirmations **all still happen** —
  reusing a template speeds up *research*, it never skips the project's
  confirm-before-write rule. Re-download images from `images.source_urls` if
  the `local_files` paths no longer exist (e.g. a new session's scratchpad).
  After publishing, update the template's `published_listings` per the save
  workflow above.
- **Fresh research:** proceed with the skill's normal flow from Step 1. At
  the end, still run the save-prompt above — even a fresh run on a
  previously-templated product is a chance to refresh a stale template, not
  a reason to skip saving.

If no match exists, say so plainly and proceed with the skill's normal flow —
don't turn the check into a bottleneck when there's nothing to reuse yet.
