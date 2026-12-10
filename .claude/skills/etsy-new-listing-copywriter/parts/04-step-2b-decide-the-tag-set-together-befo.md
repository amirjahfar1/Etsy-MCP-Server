<!-- part of SKILL.md; parent keeps the index -->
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

### Step 4 — Synthesize

One short paragraph in the report: what ranks, the approved keywords, the gap this listing aims at, the shop voice used. A choice that cannot be traced to research or the product is labelled as theory.

---
