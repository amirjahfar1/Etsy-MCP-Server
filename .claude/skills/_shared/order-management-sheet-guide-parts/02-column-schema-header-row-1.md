<!-- part of order-management-sheet-guide.md; parent keeps the index -->
### Column schema (header row 1)

| Col | Header | Source | Notes |
|---|---|---|---|
| A | Listing ID | — | write as `=HYPERLINK("https://www.etsy.com/listing/<id>","<id>")`, same convention as `Orders!Listing ID` |
| B | Listing Title | live Etsy (`get_listings_by_ids`/`get_listing`) | |
| C | Account | the connected-account name, capitalized (`Itrat`, `Abbas`, …) — plain text, matches `Orders!Account`'s convention, no dropdown |
| D | Type | derived (`physical`/`download` from the live listing, or the local record's own `type` field) | dropdown: `Physical` / `Digital` |
| E | Status | live Etsy `state` (`draft`→`Draft`, `active`→`Active`, `inactive`→`Inactive`, `edit`→`Edit (Frozen)`, `expired`→`Expired`, `sold_out`→`Sold Out`) | dropdown: `Draft` / `Active` / `Inactive` / `Edit (Frozen)` / `Expired` / `Sold Out` |
| F | Price | live Etsy (`get_listings_by_ids` — the listing's current price, not the local record's, which can drift stale) | currency format |
| G | Quantity | live Etsy | |
| H | Product ID | **local only** — `data/listings/<account>/<listing_id>/record.json`'s (or the flat digital `.json`'s) `product_id` field | this doesn't exist anywhere in Etsy's API, local record is the only source |
| I | Source | **local only** — the local record's `sources` array (per `product-registry-guide.md`'s mandatory sourcing rule), condensed to `"<label>: <value>"` for the first entry (note `"+N more"` if there's more than one) | **leave blank if the local record has no `sources` field — never fabricate a source.** Most listings created before 2026-08-01 predate the sourcing rule and genuinely have none on file; that's expected, not an error |
| J | Created Date | live Etsy (`get_listing`'s `creation_timestamp`/`original_creation_timestamp`, formatted `YYYY-MM-DD`) | local records don't store this |

**Why live Etsy for columns B/E/F/G/J but local-only for H/I:** Etsy's API
is the authoritative, always-current source for anything it actually
exposes (title, state, price, quantity, creation date) — the local
`record.json` can drift stale between edits. But `product_id` and `sources`
exist **only** in the local record; Etsy has no equivalent field for
either, so those two columns can only ever be as complete as the local
bookkeeping is.

### Keeping it current

- **On every new listing this system creates** (`etsy-create-listing`,
  `etsy-new-listing-copywriter`, `etsy-copy-listing`, or any ad-hoc draft),
  for **whichever account it's on** — append a row here in the same turn as
  the listing-record write (same local-bookkeeping reasoning as everywhere
  else, no separate confirmation). Pull `Source` from that listing's own
  `sources` array if the create flow captured one (per the mandatory
  sourcing rule); if it somehow wasn't captured, leave the cell blank
  rather than guessing — don't block the row from being added over a
  missing source.
- **Existing/already-published listings** get backfilled from
  `data/listings/<account>/` (folder-based for physical, flat-file for
  digital) cross-referenced with a batched `get_listings_by_ids` call per
  account (up to 100 IDs per call) for the live-sourced columns. This is a
  bulk read-and-aggregate job — per `CLAUDE.md`'s model-usage rule, delegate
  it to a **Haiku** subagent, never do the file-by-file reading in the main
  thread.
- If a listing is later deleted from Etsy (per the "one current record per
  product" rule elsewhere in this project), remove its row here too, same
  as removing its local record folder.
