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
numbers through this API. Reuse one of the *target* account's own existing
shipping profiles (present a pick-list like `etsy-create-listing` Step 3
does) rather than pretending to clone the source's exact costs.
`processing_min`/`processing_max` from the source listing itself, however,
*is* public and can be matched against the target account's processing
profiles directly.

**Brand/trademark screen — mandatory, right after Step 1's read, before any
research starts (standing rule, 2026-08-06, explicit user instruction, see
root `CLAUDE.md`).** A "winning listing" worth cloning may itself be a
branded/licensed reseller listing — check the source's title, tags, and
description for a franchise/show/game title, licensed character name, sports
team/league name, celebrity name, or third-party brand/logo name (a generic
style word like "gothic" is fine; a literal franchise/character/brand name is
not). If one is present, **stop here** — don't run Step 2's research on a
product that can't be relisted. Flag the exact term to the user: two
abbas_etsy listings cloned with "Avatar: The Last Airbender" in the title
(4542392204, 4542411318) got frozen by Etsy for exactly this and can't be
un-frozen via the API. Full checklist: `../_shared/etsy-seo-standards.md`'s
Copy QA Gate, item 10 — this same item also re-fires naturally in Step 2.4's
QA pass on the *new* title/tags/description, but catching it here first
avoids wasting a research pass on a source that was never listable.

### Step 2 — Tag-seeded research, BEFORE the draft exists

Do this before any write, using the source listing's own tags as the seed:

1. Take the source listing's own tags (all of them, or the most specific
   5-6 if there are near-duplicates) as the seed keyword set — **do not**
   start from a generic/user-picked keyword the way
   `etsy-new-listing-copywriter` normally does, and skip that skill's own
   Step 1 benchmark-sourcing question (the seed is already decided here).
   Check `../_shared/tags-database-guide.md` first for a matching saved
   category before researching fresh.
2. **Execute `etsy-new-listing-copywriter`'s Phase 1 Steps 2, 2b, and (if
   the target account has qualifying winners) 3 exactly as written there —
   don't paraphrase or re-summarize that logic locally.** This means: the
   full Step 2 extraction (relevance-screened, favorer-weighted benchmark
   sample; title anatomy; tag-frequency table; price *and* shipping with a
   concrete price recommendation; description openers; the personalization
   tally, which this skill needs for its own Step 3 personalization
   question below; gaps; seasonal check), then **Step 2b's tag-priority
   conversation with the user** (common vs unique, which the user must
   weigh in on — never let this skill auto-pick the 13 tags from the
   frequency table alone, same rule as the copywriter itself), then Step
   3's internal-benchmark pass against the target account's own winners if
   it qualifies. This can be delegated to a subagent for the heavy
   aggregation work, same as the copywriter's own flow.
3. Generate an original title (front-loaded, distinct comma-separated
   angles, 130-139 chars) and 13 new tags, following
   `../_shared/etsy-seo-standards.md`'s field rules — driven by the
   keyword research from step 2 (what's actually working across
   top-ranking competitor listings for the seed tags), not just the
   source's own tags reworded. **Carry the best researched keywords into
   the description too**: whenever the research turns up strong,
   well-performing tags, weave the corresponding phrasing into both the
   meta title and the description's opening hook, well-optimized — this is
   the actual point of tag-seeded research, not just filling the tags
   field. The description still doesn't need the same word-for-word
   competitor-frequency treatment as title/tags, but it should reflect the
   same researched keywords, not be an independent rewrite of the source's
   own description text.
4. **Run the full Copy QA Gate** on title/tags/description before moving
   on — this is the listing's real, permanent copy, not a placeholder.
   Present it to the user for confirmation before Step 4 builds the draft.
