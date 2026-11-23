<!-- part of SKILL.md; parent keeps the index -->
### Step 2b — Decide the tag set together before writing anything

Do not let Phase 2 auto-pick the 13 tags from the frequency table alone.
Present the **common** (≥half the sample) and **unique** (1-2 listings)
lists from Step 2 as two clearly separated groups, and ask the user which
they want prioritized for the 13 slots — leaning harder into common
table-stakes terms, chasing more unique/underexploited angles, mixing in
specific tags of their own choosing, or "you decide, go with the default
allocation." If the user gave preferred keywords/tags directly back in
Step 1, fold those in here too so there's one agreed list, not two competing
ones. Wait for this answer before Phase 2 drafts the title, tags, or
description — the title's keyword segments and the description's angle
should trace back to whatever priorities got agreed here, not just to the
raw frequency table.

### Step 3 — Internal benchmark: the shop's own voice and winners
*(only if Step 0 said this extends an existing line)*

- Pull `get_receipt_transactions_by_shop` over a trailing 90-day window,
  count sales per listing_id, and treat listings with **≥5 sales** as
  winners. Fetch their details in one `get_listings_by_ids` batch call.
  Prefer winners from the **same product type** as the new product — a
  best-selling item from an unrelated line has the wrong cadence to imitate.
- From those winners, extract: title cadence, which tag *types* they lean on,
  price positioning, and description formatting habits (bullets vs prose,
  emoji or none, how sizing/files/shipping info is presented).
- Call `get_shop` and read the announcement/bio for brand voice.
- **If fewer than 3 listings qualify as winners at the 90-day window, widen
  once to a trailing 180-day window before giving up** — a seasonal or
  slower-moving shop can have genuine winners the 90-day cut misses. Label
  which window ended up being used in the report. **Only skip this
  benchmark entirely, and say so plainly, if still fewer than 3 winners at
  180 days** — the copy then leans on the external benchmark alone, and
  that's a stated confidence downgrade, not something to hide.

The point of this step: the new listing should read like *this shop wrote
it*, not like an SEO tool wrote it. Voice consistency across a shop is a
conversion asset; twenty listings that all sound like the same generic
optimizer dilute the brand.

### Step 4 — Synthesize before writing anything

One short paragraph, stated to the user in the report: "Here's what's ranking
for X, here's the vocabulary the niche uses, here's the gap this listing will
aim at, here's the voice it will be written in, here's the tag set we agreed
on in Step 2b." Every generation decision in Phase 2 must trace back to a
line in this synthesis. If a decision can't be traced to research, it's
theory — flag it as such.

---
