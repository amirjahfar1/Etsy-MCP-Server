<!-- part of SKILL.md; parent keeps the index -->
### Title, tags, description, materials, styles
Run `node scripts/listing-lint.mjs <record.json> [--ai-images]` for each listing (it works on the saved record; sync a stale record first) and report its findings: title rule, 13 tags and their format, em dashes, supplier/origin words, AI phrases, placeholders, brand terms, footer, materials and styles. Title length, word count and repeats are warnings, never fails. Rules: `../_shared/etsy-seo-standards.md`.

By judgment, in addition:
- No near-duplicate tags; flag fewer than 4 buyer-intent buckets or more than 4 tags in one.
- The first description sentence says plainly what the item is.
- Alt text of each image describes what is visible in that photo (not filename words or a tag list) and differs between images.
- Attributes: flag empty ones (`get_listing_properties`, `attributes-plan.mjs`).
- Footer days match the attached profiles and the returns line matches the policy (`delivery-footer.mjs`). Live footers are only reported, never changed.

### Market fit (advisory; needs the latest research for the listing's category, otherwise skip it and say so)
Uses the newest `data/research/<category-slug>/<date>/stats.json` (see `../_shared/rank-first-title-guide.md`) and `data/title-patterns.json`.
- **Head term:** the exact head term is one of the 13 tags. Flag if missing (market median 73%).
- **Evidence ratio:** at least 10 of 13 tags appear in the category stats (>=2 listings) or in the tags bank with `source: market`. Report "n/13 evidenced".
  More than 3 unevidenced tags is a flag.
- **Title lead:** for a *motif* term the exact phrase is in the first 40 characters.
- **Expired seasonal tags:** a `halloween` tag after Oct 31, `christmas` after Dec 26, `valentine` after Feb 15.
- **Price band:** a price below the like-for-like p25 or above p75 (advisory only, never a fail; the owner's "price below average" instruction is unchanged).
- **Material claim:** `925` / `sterling` / `solid gold` in title, tags or materials must match PRODUCT ANALYSIS / the spec sheet; flag for review if the product says plated or alloy.
- **Tag-to-photo truth:** a format word (stud, hoop, choker, cuff, huggie) must match the product type shown.

### Listing Completeness Gate (from `../_shared/etsy-seo-standards.md`)
This is the same hard checklist `etsy-create-listing` is required to clear **before** a
draft is ever created — this skill re-checks it against listings that may have been
created before the gate existed, built by hand outside this system, or edited in a way
that dropped a required field. Call `get_listing` (already fetched above), plus
`get_listing_images`, `get_listing_inventory`, `get_all_listing_files` (digital/both
only), and `get_listing_personalization` — all read-only, no OAuth write scope needed.

- **`price` > 0** and **`quantity`** set.
- **`who_made`** and **`when_made`** both set (not null).
- **`taxonomy_id`** set (not null/0).
- **`type`** explicitly physical/download/both.
- **At least 1 image** (`get_listing_images` non-empty) — a listing with zero images
  fails this check regardless of how good its copy is.
- **Image count/order — warn, not fail.** Below 5 images, flag it as a conversion-risk
  warning (target is 8-10 per `../_shared/etsy-seo-standards.md`'s Completeness Gate) —
  don't fail the listing over this the way a zero-image listing fails, but don't stay
  silent about it either.
- **Every image has non-empty `alt_text`** (<=250 characters). Fixable in place with `upload_listing_image` and that `listing_image_id` (confirmed write).
- **Warnings only:** no unedited real photo noted; AI images without a disclosure line; no video.
- **Physical/both only**: `shipping_profile_id` set; `readiness_state_id` set on the
  listing and on every `offerings` entry in `get_listing_inventory`. **Clothing/apparel
  listings additionally need a size-chart image** in the gallery (see the shared
  Completeness Gate) — flag if the images show no chart-like image and nothing in the
  local record notes one.
- **Digital/both only**: `get_all_listing_files` returns at least 1 file — a digital
  listing with no attached file cannot actually be bought. Also check the description
  states plainly that no physical item ships (the shared field rules require this line
  for digital listings — it preempts the most common 1-star review on digital
  products); flag if it's missing.
- **Personalizable products only** (title/description implies "custom"/"personalized"/
  "add your name" etc.): `get_listing_personalization` returns at least 1 question.
  When it does, also re-validate every question against the payload rules in
  `../_shared/api-gotchas-listings.md` (`question_text` 1-45 chars; `instructions` ≤120 chars and absent
  entirely on `dropdown` questions; `labeled_upload` has an `options` array with
  `max_allowed_files` matching the label count and ≥2; `unlabeled_upload`'s
  `max_allowed_files` is also ≥2, never 1; at most one upload-type question per
  listing) — this catches a manually-edited or pre-system listing that would 400
  opaquely on a future `update_listing_personalization` call, before that call is
  ever attempted.
- **Price-positioning check, only if a research price band was recorded.** If the
  listing's record (`listings-record-guide.md`) has a non-null
  `research` object (see `../_shared/listings-record-guide.md`), compare the live
  `price` against its `landed_price_band`. Warn (don't fail) if the live price sits
  well outside that band with nothing in the record explaining why — this is meant to
  catch silent price drift after creation, not to second-guess a deliberate
  since-changed price.

This is the one non-copy category this skill checks, because a missing required field
(no image, no shipping profile, no digital file) makes a listing literally unsellable —
a bigger problem than any tag/title rule violation, and worth surfacing in the same
mechanical pass rather than waiting for `etsy-audit-listing` to catch it later.
