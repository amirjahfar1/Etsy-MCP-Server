<!-- part of SKILL.md; parent keeps the index -->
### Step 2 — External benchmark: read what's actually ranking

Skip this entire step if the user chose to supply their own reference
listings in Step 1 — use those `get_listing_details` pulls as the benchmark
instead of searching.

For the confirmed candidate phrase(s) from Step 1, call `search_listings` and
take the **top 10-15 results** — not 2-3; two listings sharing a pattern is
coincidence, half the sample sharing it is a signal. Pull full details with
`get_listing_details` (batch thinking: respect the 5 req/s, 5,000/day
rate limit — don't fan out across five keyword variants at full depth).

**Relevance screen, before tallying anything.** Drop any result that isn't
genuinely the same product type as the brief — a search for "dog tag" can
return collars, art prints, or unrelated novelty items alongside real dog
tags. State how many were dropped and why. If fewer than 8 genuinely
relevant results remain after dropping, broaden the phrase or run a second
candidate before proceeding — a tally polluted by off-category listings
shifts the "at least half" bar meaningfully at this sample size.

**Weight the read toward listings with real proof of demand.**
`get_listing_details` also returns each listing's `num_favorers` (a real
cumulative count) and, for active listings, a daily-tabulated `views` count
(can read 0 for reasons unrelated to actual traffic — treat as directional,
not exact). When extracting title/tag patterns below, note which listings
carry meaningfully higher `num_favorers` than the rest of the sample — a
"unique" tag or title angle coming from a high-favorer listing is a more
credible signal than the same angle from a listing with zero favorers. This
doesn't replace the sample-wide frequency tally, it just tells you which
data points in that tally to trust more.

Extract, concretely:

- **Title anatomy** — what do the first ~40 characters of ranking titles
  contain? What separator convention dominates (pipes, commas, dashes)?
  What modifier types appear (material, size, occasion, recipient)?
- **Tag frequency table** — tally every tag across the sample. Tags appearing
  in **at least half the sample** (e.g. 8+ of 15) are the niche's
  table-stakes vocabulary — the same "at least half" bar used everywhere
  else in this skill set for pattern-detection and for the tags database's
  `common` classification; tags appearing on only 1-2 high-ranking listings
  may be underexploited angles (the database's `unique` classification).
  Both matter: the first group gets the new listing into the right searches,
  the second is where a new listing can actually win. Right after presenting
  this table (skip if this run used saved database tags instead),
  **automatically save these tags to the tags database — no need to ask** —
  see `../_shared/tags-database-guide.md` for the save workflow.
- **Price and shipping — always report both, and always end with a number
  recommendation, standing rule.** For every listing in the benchmark set
  (whether the user supplied it or this skill searched for it), pull its
  `price` and its shipping cost (primary domestic cost from
  `shipping_profile`/`get_shop_shipping_profile` when visible; note "free
  shipping"/"not visible" per listing when it isn't). Compute and state
  plainly:
  - **Average price** across the sample.
  - **Average shipping cost** across the sample (separately from price, not
    folded silently into one landed number — the seller needs to see both
    to make a shipping-profile decision, not just a sell-price decision).
  - **Landed price** (price + shipping) per the shared standards file, for
    positioning context.
  - **A concrete price suggestion for this new listing** — a specific number
    or tight range, reasoned from the average and from where this product's
    differentiators (or lack of them) justify sitting above, at, or below
    that average. Never end price research with just a range and no
    recommendation — the seller should not have to do that math themselves.
  Note that visible prices may be temporary sale prices the API can't
  distinguish — caveat, don't assert.
- **Description openers** — read the first ~160 characters of the top 3-5.
  What claim do they lead with? That's the snippet game the new listing has
  to play.
- **Personalization requirements (for any customizable/personalized
  product)** — read each benchmark listing's actual buyer-facing
  instructions (the "How to order"/"Personalization" section of the
  description, not just the tags) and tally what buyers are actually asked
  to submit — name/text, font choice, color choice, multiple names, a photo
  upload, a date, initials, number of lines, character limits, etc. Fields
  appearing in at least half the sample are this niche's standard
  personalization set; note any outliers as optional add-ons. This tally is
  not just copy research — it feeds `etsy-create-listing`'s Step 4b
  (`update_listing_personalization`) and, where a field affects price/SKU
  rather than being pure buyer text (e.g. a color or size choice), its
  Step 5 variation structure. Never invent personalization fields from
  guesswork when live competitor listings show exactly what buyers expect
  to be asked for.
- **Gaps** — angles (occasion, recipient, use-case) the ranking set is *not*
  covering. A new listing can't out-age incumbents, but it can own a phrase
  they're all ignoring.
- **Seasonal check.** If a major gifting occasion or season is roughly 2-10
  weeks out and plausibly relevant to this product, note it explicitly and
  propose dedicating one of the 13 tag slots to it in Step 2b. If the
  product is genuinely evergreen (no relevant near-term occasion), state
  that plainly instead of silently skipping the question.

Optionally sanity-check demand direction with `get_trending_listings` — if
the niche is adjacent to something currently trending, that's a phrasing
opportunity worth one tag; if not, skip it, trending data is broad-brush.
