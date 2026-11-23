<!-- part of SKILL.md; parent keeps the index -->
## Workflow

1. **Identify the core keyword(s).** Call `get_listing_details` on the target listing. Extract its primary keyword(s) from the current title and tags — the phrases a buyer would actually type. Treat this as a starting suggestion to confirm in step 2, not a final answer.

2. **Check the tags database, then ask the user how to source the external benchmark, before searching anything.** First check `../_shared/tags-database-guide.md`'s database for a category matching this listing's product/niche. Ask directly, adding a third option if a matching category has saved tags: "Do you want to give me specific best-selling / competitor listings to benchmark against, should I search for them myself, or should I use the saved tags already in the database for `<category>`?"
   - **User provides listings:** wait for their listing URLs/IDs (or shop names). Call `get_listing_details` on exactly those as the external benchmark set — skip the keyword search below.
   - **Skill searches:** ask the user for **3-5 target keywords** to research (offer the keyword extracted in step 1 as a starting suggestion, but let them confirm or replace it). For each keyword, call `search_listings` and fetch **10-15 results per keyword**, not 2-3, then `get_listing_details` on that set.
   - **Use saved tags:** treat the database's saved tags for that category as this run's tag findings (skip the live search), but still re-validate each against the current field/style rules before drafting — a title/description still needs fresh research, so this option only substitutes for the tag half of the benchmark.

3. **Deeply analyze the benchmark set like a competitive-research agency would, not a quick skim.** For each listing, read:
   - **Title construction** — is the primary keyword front-loaded? Length used, separators/punctuation style, benefit words, what repeats across listings.
   - **Description construction** — how it opens, structure (bullets vs prose), what info leads (size/use/material/personalization), tone.
   - **Tags** — the exact tags each listing uses.
   Treat a pattern as real only if **at least half the sample shares it** — 2 listings doing the same thing is coincidence, not a signal. State plainly that ranking is also driven by factors this rewrite cannot copy (listing age, historical conversion rate, review volume) — matching a top listing's structure doesn't guarantee matching its rank.

4. **Run a tag frequency analysis and report it as counts, not a vibe.** Tally every tag across the full benchmark set. Report explicitly which tags are **common** (used by a majority of the benchmark — high-signal, worth including) versus **unique/long-tail** (used by only one or two listings — lower competition, worth testing) — e.g. "7 of the 13 recommended tags appear in 60%+ of the benchmark; 4 are unique long-tail finds used by only one listing." This tag list is what step 8 builds the title and description around — **tags come first, then copy is written to work the winning tags in naturally**, not the other way around. Right after presenting this analysis (skip if this run used saved database tags from step 2 rather than fresh research), automatically save these tags to the tags database — no need to ask — see `../_shared/tags-database-guide.md` for the save workflow.

5. **Pull the internal benchmark — the shop's own winners, defined precisely.** Pull `get_receipt_transactions_by_shop` over a **trailing 90-day window** (or the last ~100 transactions if the shop is slow, whichever gives more signal), count sales per `listing_id`, and only treat a listing as a "winner" if it has **at least 5 sales** in that window. Prefer winners that are the **same product type / section** as the target — a top-selling listing from a completely different product line has the wrong title cadence to imitate. **If fewer than 3 listings qualify as winners, skip the internal benchmark and say so explicitly in the report** rather than forcing a comparison against a thin or mismatched sample. Batch listing detail lookups with `get_listings_by_ids` — respect the 5 req/s, 5,000/day limit.

6. **Extract the shop's own voice.** Before drafting anything, read the description style of the shop's qualifying winners (and the shop's `get_shop` announcement/bio) — recurring phrases, tone, formatting conventions (bullet lists vs prose, emoji use, how sizing/shipping info is presented). The rewrite should sound like this shop, not like a generic AI-optimized listing — otherwise every "optimized" listing in the shop converges on the same voice and the brand gets diluted.

7. **Diff the target against both benchmarks**, leading with tags since the title and description are derived from them:
   - **Tag usage** — all **13 slots** filled with distinct long-tail phrases from the step 4 frequency analysis that the target is missing? Every proposed tag must be **≤20 characters**, **all lowercase**, and not an exact duplicate of another tag or the title (see `../_shared/etsy-seo-standards.md`) — a rewrite the API rejects (or that fails the shop's own lowercase style rule) after the user already confirmed it is a wasted round-trip.
   - **Title structure** — is the primary keyword front-loaded like the winners? Length used? Does it work in the highest-value tags from step 4?
   - **Description structure** — does it open strong and cover what/size/format/use the way winners do, in the shop's own voice from step 6, while naturally working in the winning tags?
   - **Price positioning** — compare **landed price** (listing price + primary domestic shipping rate from the shop's shipping profile), not bare price, against the shop's winners and the competitor band. Under- or over-priced for the signal? Note that competitor prices may reflect an active sale the API can't distinguish from list price — flag as a caveat, don't assert certainty.
   - **Seasonality** — if the target listing currently carries deliberately-inserted seasonal keywords mid-window (see `etsy-seasonal-keywords`), don't recommend stripping them just because they look unusual; fold them into the rewrite instead of discarding them.

8. **Produce the rewrite** — start from the step 4 tag list, then build a concrete new title and description draft (in the shop's voice) that naturally work those tags in, plus a landed-price recommendation, each justified by what the benchmarks showed. If the internal benchmark was skipped (step 5), say the rewrite leans more heavily on the external benchmark and flag that as a lower-confidence recommendation.

9. **Run the Copy QA Gate before presenting the diff.** The full checklist lives in
   `../_shared/etsy-seo-standards.md` — no em dashes, grade 5-7 reading level, no
   AI-tell phrasing, no misleading claims, not
   copied verbatim from the competitor benchmark read in step 2-3, no leftover
   placeholders, tone matches the shop's voice. **This is a hard gate: the NEW
   title/tags/description must pass it before the diff is shown to the user, and
   again immediately before `update_listing` is called** (a user's field-specific
   edit after seeing the diff needs its own QA pass too). Note "QA: passed" in the
   report per the shared file's instruction.

If a field name is unclear on any endpoint, confirm via the read-only `etsy-docs` MCP (`get_endpoint`, `search_etsy_api`) before building the `update_listing` payload.
