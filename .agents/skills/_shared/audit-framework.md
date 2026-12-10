# Listing audit framework (owner instruction 2026-12-03)

The one scoring and findings method for `etsy-audit-listing`, `etsy-audit-listings` and `etsy-optimize-listing`. Optimization starts from these findings.

## Order
Performance, product (photos), tags, title, description, featured image, everything else, findings table, score. Read-only. Numbers from tools and scripts; image and copy judgments are labelled as judgment.

## A. Performance (how it is doing, before any critique)
| Metric | Source | Note |
|---|---|---|
| State, quantity, age, last renewal | `get_listing` | inactive or no stock is a High finding first |
| Views, favorites (lifetime), favorites per 100 views, views per day of age | `get_listing`; trend from `data/metrics/<account>.jsonl` if snapshots exist | `age` from the original creation date |
| Units and revenue, last 30 and 90 days, lifetime | `get_receipt_transactions_by_listing` | |
| Rough conversion: lifetime units / lifetime views | computed | label "rough" |
| Reviews: rating, count, complaint themes | `get_reviews_by_listing` | |
| Rank against the shop | same numbers for the shop's active listings of the same type (batched) | say how many were compared |

**Etsy Stats:** ask the owner once for a Stats screenshot or export of this listing (visits, impressions or clicks, search terms, last 30 days). The API has none of these. If not given, continue and say so.

Name the problem type, with its evidence: **not found** (few views: tags, title, category), **found but not liked** (views, few favorites: featured image, price), **liked but not bought** (favorites, no sales: price, shipping, description, reviews, variations). With little data (under 100 views or under 14 days old) say "too early to tell".

## B. Checks per area
- **Product:** open every image; write what it really is; any claim a photo contradicts is High.
- **Tags:** per-tag report card (`etsy-audit-listing/parts/02-keyword-evidence-audit.md`, K2): own rank, live listings, strength, demand; verdict Keep / Keep low priority / Replace / Rewrite. Also unused slots, over 20 characters, duplicates.
- **Title:** primary keyword complete in the first 40; the title rule (`etsy-seo-standards.md`: readable item name, about 15 words, 70-125 characters, no repeats; outside is Low severity); run `listing-lint.mjs --warn-only`; matches kept tags and the photos; difference from the strongest competitors.
- **Description:** first 160 characters; what it is, size, material, use, care, what is included, delivery block; buyer questions competitors answer and this one does not; keywords used naturally.
- **Featured image:** download and **open it**, then open the featured images of 5-8 strong competitors for the primary keyword. Compare in a table: product clearly the subject, fills the square crop, still readable at thumbnail size, sharp and well lit, true color, background contrast, scale or on-model context, text/collage/watermark clutter, stands out in the row. Verdict Strong / Weak / Poor with the concrete reshoot or reorder instruction. This is visual judgment, not measured data.
- **Gallery and video:** count, order, missing angles (size, detail, in use, packaging), video present.
- **Other:** price plus shipping and actual sale price against competitors, attributes (`get_listing_properties`, empty ones via `attributes-plan.mjs`), category (most specific), unedited real photo, AI disclosure, footer claims, variations, personalization, shipping and processing, auto-renew.

## B2. Tag ranking diagnosis (mandatory in every audit, owner instruction 2026-12-03)
Save the listing as JSON `{title, description, price (what the buyer pays), num_favorers, taxonomy_id}` and run
`node scripts/tag-audit.mjs <folder> --listing-id <id> --own-tags "a|b" --listing <listing.json> --exclude "<other products>" --md`.
Show both tables for all current tags, none skipped. Every tag answers: is it ranking, if not why, and what to do.

| Case | What to do |
|---|---|
| Ranked | Never remove. Improve: phrase earlier in the title, in the first 160 description characters, matching attributes. State the current position so it can be compared later |
| Not ranked, "Keep, optimize" (fits the product, winnable) | Keep the tag and close the gaps in title, description, category |
| Not ranked, "Replace" (crowded, weak opportunity) or the photos contradict it | Research a new tag; show old and new numbers side by side |

The script suggests; the model may overrule with a stated reason (product fit first). Reasons are probable, not proven: Etsy does not publish why a listing ranks. Only the top 40 are sampled. With no visible gap, say age, sales history and favorites are the likely cause and wait before changing.

## C. Score out of 100
| Area | Points |
|---|---|
| Tags | 25 |
| Featured image 15, gallery and video 5 | 20 |
| Title | 15 |
| Description | 15 |
| Performance | 10 |
| Price | 5 |
| Attributes, category, variations | 5 |
| Reviews | 5 |

Show points lost per area and why. No data (new listing, no reviews): mark "not scored" and give the total out of the points that were scored.

## D. Findings table (the input to optimization)
| ID | Area | Problem | Evidence (number or what the photo shows) | Severity | Fix | Who (system / owner) |
|---|---|---|---|---|---|---|

IDs F1, F2... Severity High / Medium / Low, sorted High first. No finding without evidence. Photo reshoots are the owner's.

## E. Keywords: keep or research again
Run **new full research** (`etsy-keyword-research`: product from photos, top listings, keyword dashboard, proposal, owner's yes) when any is true:
- fewer than 7 of the current tags are Keep or Keep low priority;
- the main keyword in the title does not match the product;
- the library has no research for this product type, or it is over 30 days old;
- the owner asks.

Otherwise **keep the working tags** and research only replacements for Replace/Rewrite tags and empty slots (keyword bank first). A tag the listing ranks for is never removed. State which path was taken and why.
