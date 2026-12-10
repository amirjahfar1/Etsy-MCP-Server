# Shared Etsy standards — referenced by all etsy-* audit/optimize/create skills

Read this once per run if any of the field limits or blind spots below are unclear. Keeping this in one place means a fix here (e.g. a tag-length rule) doesn't require editing every skill that touches listing copy. Facts below are confirmed straight from the live Etsy Open API schema (`etsy-docs` MCP, `createDraftListing`/`updateListing`) and Etsy's own seller-handbook guidance — not guessed.

## Listing Completeness Gate — mandatory, no exceptions

→ `etsy-seo-standards-parts/01-listing-completeness-gate-mandatory-no-e.md` (7 KB): read this part when you reach this section.

## Image alt text — standing default, set automatically, no need to ask

→ `etsy-seo-standards-parts/02-image-alt-text-standing-default-set-auto.md` (3 KB): read this part when you reach this section.

## Final-report verification — mandatory before telling the user a draft is done

Any time a skill reports the result of building/cloning a draft listing
(the Step 5 / final-summary style report), verify — don't just recite what
was *intended* — against the listing's actual current state:

- **Images**: re-check `get_listing_images` (or the upload responses
  already in hand) actually shows every image that was supposed to be
  uploaded. Don't report "N images uploaded" from memory of the plan;
  confirm the count matches what's live.
- **Variants**: if variants were supposed to be created, confirm
  `update_listing_inventory`'s response (or a fresh `get_listing_inventory`)
  actually contains every combination that was promised — count them
  against the expected size × color (or whatever axes) matrix, not just
  "the call returned 200."

If anything expected is missing from the live result, **mark it plainly
with an emoji** (e.g. ⚠️ or ❌) in the report rather than a plain-text aside
that's easy to skim past — this is a deliberate, explicit user instruction
for how gaps must be surfaced, not just a style preference. If everything
checks out, a short explicit confirmation (e.g. "✅ all 5 images present,
all 15 variants added") is expected too, not just silence implying success.

## Title — confirmed field rules

→ `etsy-seo-standards-parts/03-title-confirmed-field-rules.md` (3 KB): read this part when you reach this section.

## Tags — confirmed field rules
- **Exactly 13 tag slots.** Each tag **≤20 characters**.
- **Allowed characters**: letters, numbers, whitespace, `-` and `'` (a tag cannot *start* with `-` or `'`), and ™ © ®. No other punctuation is valid — the API rejects it.
- Etsy rejects a tag that **exactly duplicates another tag on the same listing** or duplicates the title verbatim. Near-duplicate tags (rephrasing the same word instead of covering a new buyer intent) waste a slot even if the API allows them — same "variety over repetition" principle as titles applies here: spread the 13 slots across material, occasion, recipient, use-case, style, and format angles rather than 13 minor variations of one phrase.
- **Lowercase only — no uppercase letters.** The API itself permits mixed case, but this shop's own style rule is all-lowercase tags (matches how buyers actually type search queries and keeps the 13 slots visually consistent). Flag or fix any tag containing an uppercase character before presenting or writing it — this is a shop-style rule, not an Etsy API rule, so it won't cause a rejection, but it should still be treated as a hard check by every skill that drafts or audits tags.
- A rewrite/new-listing draft that proposes a >20-char tag, an invalid character, or an uppercase letter is a wasted round-trip once the user has already confirmed it — always check length, character set, and case before presenting or writing a tag list.

## Tag slot model (added 2026-10-21, from a 16-term / 640-listing jewelry sample)

The 13 tags are filled **by slot**, and **every tag needs evidence**: it appears on >=2 listings of this run's top-40 sample (`keyword-stats.mjs` tier core/standard/niche) or in `tags-database.json` with `source: market`. At most **3 "own angle" tags** may lack evidence, and each is labelled "own angle" in the confirmation table. A tag must describe what the photo shows (a huggie is not a "stud"; a plated alloy is not "925"). Why: on the shop's newest 15 listings only ~20% of tags matched anything seen in the market sample (older, researched listings: 78%); a tag no buyer types matches no search.

| Slot | Count | Rule |
|---|---|---|
| 1 Head | 1 | The exact buyer head term as typed (`skeleton necklace`, `octopus ring`). Mandatory: a median 73% of winners use it as a tag (shop was at 35%) |
| 2 Format / type head | 1-2 | `animal wrap ring`, `adjustable ring`, `open band ring`, `dangle earrings` |
| 3 Motif synonym / motif jewelry | 2 | `tentacle ring`, `serpent ring`, `skeleton pendant`, `octopus jewelry` |
| 4 Style | 2 | The shop-DNA aesthetic, in its evidenced form only: `gothic ring`, `gothic jewelry`, `punk necklace` |
| 5 Finish / material | 1 | Colour or finish (`silver octopus ring`). `925` / `sterling` only if spec sheet and photo support it |
| 6 Audience | 1-2 | `gift for her`, `gift for him` (top-25 tags in 10 and 5 of 16 terms) |
| 7 Gift intent | 1 | `<motif> lover gift` (`ocean lover gift` 20%, `dragon lover gift` 18%) |
| 8 Occasion | 1 | Rotates (`christmas gift`); never an expired season (`halloween` after Oct 31) |
| 9 Own angle | 0-3 | Labelled; no evidence required |

Ready-made 13-tag templates per product type: `tag-templates.md`. Near-duplicate rule clarified: `skeleton necklace` and `skeleton pendant` are different buyer queries, not duplicates; the real waste is rephrasing the *same* query.

## Description — confirmed field rules
- **Order (one template for every listing):** (1) first sentence says plainly what the item is; (2) details: what you get, what makes it useful; (3) specs and size, material, finish; (4) use, care, gift or occasion, personalization; (5) the delivery footer. Short sections, no keyword lists. Word counts exclude the footer.
- **No hard character limit surfaced by the API schema** (practically Etsy allows roughly 10,000 characters), but the **first ~160 characters are what actually show as the meta-description-style snippet** in Etsy search results and Google — say what the item is there, not a scene-setting intro.
- Ideal working length for conversion: **150-400 words** (roughly under ~2,000 characters) — buyers skim, they don't read a novel; a tight scannable 200-word description usually outperforms a rambling 600-word one. Structure over length.

## Standard footer — DELIVERY TIME FRAME block (mandatory on every physical listing)

→ `etsy-seo-standards-parts/04-standard-footer-delivery-time-frame-bloc.md` (3 KB): read this part when you reach this section.

## Photos, category, tags, attributes
- **Photos:** warn (never block) when no unedited photo of the actual item is among them; when AI images are used, add an AI disclosure line to the description. No video: say so once as a warning. Details: `etsy-listing-image-requirements-guide.md`.
- **Category:** the most specific category that is true. **Tags:** all 13.
- **Attributes** (color, material, occasion, recipient, style...): filled from the photo or spec only, never invented (gate C-attr, `scripts/attributes-plan.mjs`).
- **Tag templates** older than 30 days are re-checked before reuse.

## "Meta title" clarification
Etsy has **no separate meta-title field** distinct from the listing title — the `title` field itself is what renders as the page title / browser tab / Google search result headline. When a user asks for a "meta title," that request is answered by the title field above, not a second field.

## Materials & Styles — confirmed field rules
- **`materials`**: array of strings, letters/numbers/whitespace only — no punctuation, no hyphens.
- **`styles`**: up to **2** style strings, each **≤45 characters**, letters/numbers/whitespace only.

## Copy QA Gate — mandatory before presenting or writing

→ `etsy-seo-standards-parts/05-copy-qa-gate-mandatory-before-presenting.md` (6 KB): read this part when you reach this section.

## Landed price, not bare price
A $18 listing with $7 shipping and a $25 free-shipping listing cost the buyer the same $25. When comparing prices (outlier detection, benchmarking, positioning), compute `price + shipping profile's primary domestic rate` rather than comparing bare `price` fields — otherwise "free shipping" listings look artificially cheap and get miscompared.

## Actual sale price (buyer price): visible since 2026-10-21
The owner's rule: when listings are analysed, report the **average price AND the actual sale price buyers pay after any promotion running on the listing**. Etsy exposes this for any listing (own or competitor): the `get_buyer_prices` tool (or `get_listings_by_ids` with `includes: "BuyerPrice"` + `buyer_country`) returns `list_price`, `sale_price` (null when no active promotion), `discount_pct`, `discount_end` and whether shipping is free. Always state **both**: the average **list** price of the reference set and the average **effective** price (`sale_price` if on sale, else `list_price`), the share of listings currently on sale, and the median discount. Compare like with like: own *sale* price against market *sale* prices, own *list* price against market *list* prices; mixing them gives wrong conclusions (2026-10 finding: the shop's 30% promotion was running while market prices were compared at list price, and many competitors were also 30-40% off). Promotions end (`discount_end`), so a sale-price snapshot is dated: say the date. Price **decisions** stay with the owner: this section only reports. `node scripts/merge-buyer-prices.mjs` adds these fields to research files and `keyword-stats.mjs` summarises them. Shipping is still not in the price (landed-price rule above applies).

<!-- superseded text below kept for the caveat on old tools -->
## (Superseded) Active discounts were thought to be invisible
The read tools used here don't reliably distinguish a sale price from list price. If a competitor or benchmark listing's price looks like an outlier, consider that it may be temporarily discounted rather than mispriced — say so as a caveat rather than asserting a fixed price point.

## Merchandising fields worth checking (often skipped, all cheap to check via `get_listing_details` / `get_listing_properties`)
- **`state` and `quantity`**: if a listing isn't `active` or has `quantity` of 0, it isn't sellable at all — check this *before* critiquing SEO/copy, since no amount of title polish fixes a listing that's out of stock or inactive.
- **Variations & personalization** (`has_variations`, `is_personalizable`): if comparable listings in the same niche commonly offer size/color/material variants or personalization and this one doesn't, that's a real gap, not cosmetic.
- **Taxonomy / category** (`taxonomy_id`): the wrong category quietly kills filtered-search visibility even with a perfect title. If unsure whether a listing's category is right for its product type, check via the `etsy-docs` MCP rather than guessing.
- **`should_auto_renew`**: Etsy charges a small fee (~$0.20) every time a listing auto-renews. A listing that's effectively dead (no sales, no views signal available, clearly neglected) left on auto-renew is a silent recurring fee leak — worth flagging in financial or catalog-health checks, not just SEO ones.
- **Video**: Etsy allows one listing video. Flag if a listing has none and comparable top performers do — you can only confirm presence/absence, not judge video quality.
- **Image alt text**: if exposed on the endpoint, empty alt text is a real accessibility/SEO gap — confirm the exact field via `etsy-docs` if uncertain rather than assuming it's absent.
- **`materials` / `who_made` / `when_made`**: category-relevant completeness on these affects filtered-search matching, same logic as other attributes.

## Blind spots — state these plainly, never paper over them
- **Listing "age" in search data is not reliable.** `created_timestamp` very likely resets on renewal (every 4 months, and on each sale of a multi-quantity listing); the real first-listed date is `original_creation_timestamp` (now returned by `search_listings` as `original_created`). So "most top results are new" may mean "most top results sold recently". Unverified until `original_created` is pulled for a sample. Do not renew or relist listings to look fresh (each renewal costs a listing fee) unless a measured experiment (`measurement-guide.md`) shows a lift.
- **API search order is not the buyer's results page.** `sort_on=score` is not personalised, location-aware or ad-mixed, and the `keywords` filter *forces* every result to contain the term (so "100% of winners contain the term" is partly selection). Position and tag metrics are less affected than presence metrics.
- No analytics/*trend* data exists via this API: no historical views-over-time, no
  visitor funnel, no click-through, no conversion data. `getListing` **does** return
  each listing's current cumulative `num_favorers` and, for active listings, a
  daily-tabulated `views` count (can read 0 for reasons unrelated to actual traffic —
  treat as directional, not exact) — `etsy-new-listing-copywriter`'s Step 2 uses these
  to weight the competitor-research sample toward listings with real proof of demand.
  It's a snapshot, not a trend, and still says nothing about a *new* listing's own
  future performance.
- No Etsy Ads API — ad performance can't be measured directly.
- `upload_listing_image`/`upload_listing_video`/`upload_listing_file` tools exist (multipart upload from a local file path) — recommending and actually uploading a new/better photo or video is possible. What's still a real gap: **judging photo quality, lighting, or composition programmatically** — that's a human-judgment call every time, and there's still no shop-banner/logo upload tool (listing-level media only).
- Discounts/sale pricing aren't reliably exposed (see above).

## When a field name is uncertain
Don't guess. Use the read-only `etsy-docs` MCP: `get_endpoint(operationId)` or `search_etsy_api` to confirm the exact field before relying on it in a report or a write payload.

## Research constants — single source of truth, don't restate a different number elsewhere

These numbers are used by `etsy-new-listing-copywriter`, `etsy-optimize-listing`,
`etsy-copy-listing`, and `etsy-listing-qa-check`. If a value needs to change, change
it here — a skill file should reference this section, not hardcode its own copy of
the number:

- **Research procedure:** `etsy-keyword-research` only; these constants describe its sample.
- **External benchmark sample size:** top **40** `search_listings` results (`limit: 40`, one call, `sort_on: score`, with `currency: "USD"` and `include_description: false`), noise-screened with `keyword-stats.mjs --exclude` (ring dishes/holders/boxes are ~30% of some jewelry samples); **>=25 usable** listings or broaden the term. Never tally by eye: run the script.
- **Tag tiers (replaces the old "common = at least half the sample" bar, which only ever selected the head term):** **core** >=50% of the usable sample, **standard** 10-49%, **niche** 5-9%, **noise** <5%. `common` in the tags database = core + standard.
- **Internal benchmark window:** trailing **90 days**, listings with **≥5 sales**
  count as winners, need **≥3 qualifying winners** to run the benchmark at all; if
  fewer than 3 at 90 days, widen once to **180 days** before skipping it entirely.
- **Shipping/processing default:** see `shipping-rule.md`.
- **Tags database staleness:** saved tags older than **~90 days** should be offered
  as "refresh recommended" rather than a neutral reuse-or-research choice — see
  `../_shared/tags-database-guide.md`.

## Seasonality awareness
Before flagging a listing's tags/title as a problem, check whether it currently carries deliberately-inserted seasonal keywords (see `etsy-seasonal-keywords`) that are mid-window — don't recommend stripping those out just because they look like a temporary oddity. Also, when prioritizing fixes, weigh whether a gift-buying window (e.g. Christmas, Valentine's, Mother's Day) is approaching — seasonal readiness can outrank a generic fix if the timing is close.
