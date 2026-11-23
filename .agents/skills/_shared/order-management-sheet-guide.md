# Order Management Sheet — shared schema & sync mechanics

Referenced by `etsy-order-sheet-sync` (the skill that owns this workflow) and
by any other skill that touches orders and should keep the sheet current
(`etsy-ship-assistant` after a shipment is confirmed, `etsy-morning-briefing`
when it wants a historical view). This is a **live Google Sheet**, reached
through the `google-sheets` MCP server (see `.mcp.json`), not a local
`data/*.json` file — different write-confirmation rules apply than the other
`_shared` guides in this folder (see "Confirmation discipline" below).

**On-demand only (CLAUDE.md, 2026-10-23, STRICT):** nothing in this guide runs unless the user explicitly asks for the sheet in that message. No automatic account registration, pulls or lookups.

## The sheet

- **Title:** "Etsy Order"
- **Spreadsheet ID:** `1sKw8DjlHPFxHtlR_0r4JJtWI1KhoSW7EUxXpPMDTEE4`
- **URL:** https://docs.google.com/spreadsheets/d/1sKw8DjlHPFxHtlR_0r4JJtWI1KhoSW7EUxXpPMDTEE4
- **Tabs:**
  - **`Orders`** — one row per **line item** (per transaction), not per
    receipt — a multi-item order produces multiple consecutive rows sharing
    the same `Receipt ID`. This is the sync target for everything in this
    guide. Header lives on **row 3** (row 1 holds two section-label cells,
    "Etsy Details" over columns A–L and "Supplier & Order Fulfilment" over
    columns M–S; row 2 is a blank spacer) — always write/read against row 3
    as the header row, not row 1.
  - **`Index`** — holds a reference list titled "Accounts" in column B
    (`Itrat`, `Abbas`, `Anas`, at `Index!B3:B5`). This used to back a
    dropdown on `Orders!Account`, but per explicit user instruction
    (2026-08-01) that dropdown was removed — **`Orders!Account` is plain
    text now, don't re-add data validation there.** Leave the `Index` list
    itself alone (harmless reference), just don't wire it back up.

This is the shop's **cross-account order & customer record**: since Etsy's
API has no dedicated "customer" object, the buyer name/address/order-history
fields on each `Orders` row are also this system's de facto lightweight CRM —
see "Customer-management angle" below.

## STRICT — physical orders only, never digital (explicit user instruction, 2026-08-01)

This sheet tracks **physical fulfillment** (supplier sourcing, tracking,
ship-by deadlines) — digital/download listings have no fulfillment step, so
they never belong here. **Every transaction returned by
`get_shop_receipts`/`get_receipt_transactions_by_receipt` already carries an
`is_digital` boolean** — use it directly, don't infer from title/listing
type:

- Skip any **transaction** where `is_digital` is `true` — don't write a row
  for it.
- If **every** transaction on a receipt is digital, skip the whole receipt —
  no row at all for that order.
- If a receipt mixes physical and digital line items (rare), write rows only
  for the physical transactions.
- This applies to every pull, not just a first bootstrap sync — a resync
  must never re-add a digital row even if one is passed in the scope.

## Sort order & dispatch-date highlight (explicit user instruction, 2026-08-02)

The `Orders` tab is always kept **sorted chronologically ascending by `Order
Date` (column A) — oldest order on top, newest at the bottom.** Whenever any
row is added or updated (a Workflow 1 pull, or an ad hoc conversational
status update), re-sort the full data range (`A4:T<last row>`) by column A
ascending immediately afterward — via a `batch_update` `sortRange` request
(`dimensionIndex: 0, sortOrder: "ASCENDING"`), not a manual row move. Since
Google Sheets' native sort moves formulas and cell formatting along with
each row's data, this is safe to run even with the `Listing ID` hyperlink
formula and the `Profit` formula in place — do this on every sync, not just
once.

**`Ship-by Deadline` (column S) is always highlighted** with a light
background color so the dispatch deadline is visually easy to spot — applied
once via a `repeatCell` request over `S4:S1000` (`red:1, green:0.949,
blue:0.8`, matching the same "extend to row 1000" convention as the date
number-format rule below), so it already covers every future row
automatically. Don't remove or need to reapply this on a normal sync — only
re-run it if the highlight is ever accidentally cleared.

**When the user asks to "update orders from `<account>`/`<accounts>`"**:
add only whatever orders aren't already in the sheet (per the sync key
below — never duplicate an existing `(Account, Receipt ID, Listing ID)`
row) exactly as Workflow 1 already does, then re-sort per the rule above as
the last step of that same request, every time — sorting isn't a separate
ask, it's baked into every add/update.

## Sync key — how a row is matched to an order

Since rows are per-line-item, match on **(`Account`, `Receipt ID`, `Listing
ID`)** — not `Receipt ID` alone (not unique across accounts) and not
`(Account, Receipt ID)` alone (not unique across a multi-item order's rows).
In the rare case the same `Listing ID` appears twice in one receipt (two
different variants of the same listing), also compare the `Variant` column
to disambiguate.

## `Orders` tab column schema

Current header row (row 3, columns A–T) — write this row before appending
any data if the tab is ever rebuilt from scratch:

| Column | Source | Notes |
|---|---|---|
| Order Date | transaction/receipt `create_timestamp`, written as a real date value | displayed as `d mmmm yyyy` (e.g. "31 July 2026") — a sheet-wide column number format, not a text string. Write the actual date (not `YYYY-MM-DD` text) via `USER_ENTERED` input; the column's number format handles the display automatically |
| Account | the connected-account name passed to the pull, capitalized (`Itrat`, `Abbas`, `Anas` — matches `Index!B3:B5`'s casing) | **plain text, no dropdown** — see note above |
| Receipt ID | `receipt_id` | part of the sync key |
| Listing ID | transaction's `listing_id` | part of the sync key. **Write as a clickable link, not a plain number** — `=HYPERLINK("https://www.etsy.com/listing/<listing_id>","<listing_id>")`, so clicking the cell opens that listing on Etsy. Use `USER_ENTERED` value input (not `RAW`) when writing this cell or the formula won't evaluate. |
| Listing Title | transaction's `title` | |
| Variant (Size/Color) | transaction's `variations`, joined as `"<formatted_name>: <formatted_value>, ..."` | blank if no variations |
| Qty | transaction's `quantity` | |
| Customer Name | receipt's `name` | |
| Shipping Address (full) | receipt's `formatted_address`, verbatim (keep internal line breaks) | |
| Country | receipt's `country_iso` | |
| Customer Contact | always blank | **Etsy's Open API does not expose buyer email** (`buyer_email` is always `null`) — don't guess or leave a stale value, just blank |
| Payment Received | **ledger-derived true net earning** (see "Payment Received — true net earning, not `amount_net`" below) — NOT `get_payment_by_receipt`'s `amount_net` field, which is incomplete | **Write as a plain NUMBER (e.g. `40.83`), never as text with a symbol prefix (`"$40.83"`)** — the dashboard's `SUMIF` needs real numbers. Apply the currency symbol via a per-cell `numberFormat` (`CURRENCY`, pattern `"$"#,##0.00` / `"€"#,##0.00` / `"£"#,##0.00` matching that receipt's `buyer_currency`, from `get_payment_by_receipt`) instead of baking it into the value. Write only on the FIRST line-item row of each receipt, blank on subsequent rows of the same receipt (it's a receipt-level figure — `SUMIF` naturally ignores the blanks, no double-counting). This is the actual amount that lands in the seller's account after ALL Etsy deductions, not the buyer-paid gross total — don't confuse with `grandtotal` from `get_shop_receipts` |
| Supplier | manual | never auto-filled by a sync |
| Order Placed? | manual | never auto-filled by a sync — but the dashboard's `Processing` bucket reads this column (non-blank = "sent to supplier"), so a blank vs. any-value distinction matters once the user starts filling it in |
| Order ID | manual (supplier's own order reference) | never auto-filled by a sync |
| Total Sourcing Cost | manual, **always entered in USD** (explicit user instruction, 2026-08-01 — the user pays suppliers in USD regardless of what currency the buyer paid in, and always records this figure in USD) | never auto-filled by a sync |
| Tracking Number | receipt's `shipments` array once shipped, `"<carrier_name>: <tracking_code>"` | blank until shipped — the dashboard's `Tracking Pending` bucket is just "this column is blank", so keep it truly empty, not a placeholder string |
| Fulfillment Status | derived — see taxonomy below | conditional formatting colors each state — keep the exact wording (`Pending`/`Shipped`/`Delivered`/`Unpaid`, optionally `" (Refunded)"` appended) so the color rules and the dashboard's `COUNTUNIQUEIFS` wildcard matches (`"Pending*"` etc.) keep working |
| Ship-by Deadline | transaction's `expected_ship_date`, written as a real date value | displayed as `d mmmm yyyy` (e.g. "6 August 2026"), same column-format convention as `Order Date` above — blank if not present |
| Profit (approx., USD) | **formula** (col T), added 2026-08-01: `=IF(AND(L{row}<>"",P{row}<>""),L{row}-P{row},"")` | `Payment Received` (col L) minus `Total Sourcing Cost` (col P) — blank until both are populated, so an order with no sourcing cost on file yet doesn't show a misleadingly-full "profit". **Approximate by design**: `Payment Received` lands in whatever currency the buyer paid in (per that payment's own `amount_net.currency_code`), while `Total Sourcing Cost` is always USD — this is a raw subtraction across currencies, no FX conversion, same approximation the pre-existing `Total Net Sales (approx.)` dashboard figure already makes. Formatted as flat USD (`$#,##0.00`), not the row's own payment currency, so the displayed symbol never implies false FX precision. |

**Date display (explicit user instruction, 2026-08-01):** `Order Date` (col A)
and `Ship-by Deadline` (col S) are stored as real Google Sheets date values
(not text), formatted with the column-level number-format pattern
`d mmmm yyyy` — e.g. "31 July 2026", not "2026-07-31". This was set once via
a `batch_update` `repeatCell` request over rows 4–1000 of each column, so it
already covers every future synced row automatically — a sync only needs to
write the actual date (via `USER_ENTERED` input), never a manually-formatted
string, and the column format takes care of display. If a resync ever
appends rows past row 1000, extend the same `repeatCell` format range rather
than letting new rows fall back to Sheets' default date display.

The four manual columns (Supplier, Order Placed?, Order ID, Total Sourcing
Cost) are intentionally never touched by an automatic sync — that's the
user's own fulfillment tracking, a pull only ever fills the Etsy-sourced
columns. **`Profit` (col T) is likewise never written by a sync** — it's a
live formula, not a stored value, so it recalculates on its own the instant
`Total Sourcing Cost` is filled in or `Payment Received` changes; a sync
should just leave the cell alone (same as the manual columns, just for a
different reason — formula vs. deliberately-manual).

→ `order-management-sheet-guide-parts/01-payment-received-true-net-earning-not-am.md` (5 KB) covers: Payment Received — true net earning, not `amount_net` (expli; Fulfillment Status taxonomy (STRICT wording — the dashboard 

## `All Listings` tab — cross-account listing registry

Explicit user instruction, 2026-08-01. A third tab (alongside `Orders` and
`Index`) tracking **every listing this system has ever created or been
told about, across every connected account** — not orders, the listings
themselves. One row per listing.

→ `order-management-sheet-guide-parts/02-column-schema-header-row-1.md` (3 KB) covers: Column schema (header row 1); Keeping it current

## Dashboard (`Index` tab)

The `Index` tab (sheet ID `1468010829` as of 2026-08-01 — confirm with
`list_sheets`/`get_multiple_spreadsheet_summary` if this ever seems stale)
holds two things:

- **`Accounts` reference list** — `Index!B2` is the header cell (`"Accounts"`),
  `Index!B3:B5` (as of 2026-08-01: `Itrat`, `Abbas`, `Anas`) lists every
  tracked account's display name. `Orders!Account` is plain text (no
  dropdown), but this list is still what the dashboard formulas below key
  off of.
- **Fulfillment dashboard** — a title banner, a summary table, and two
  charts, starting at `Index!B8`. Table layout as of 2026-08-01 (`Total
  COGS`/`Total Profit` columns added 2026-08-01):
  - `B8:I8` merged title banner, `B9:I9` merged subtitle.
  - `B11:K11` header row: `Account | Total Orders | Total Net Sales
    (approx.) | Pending | Processing | Shipped | Delivered | Tracking
    Pending | Total COGS (USD) | Total Profit (approx.)`.
  - One data row per account (`B12`, `B13`, `B14`, … — same order as the
    `Accounts` list), formulas keyed off that row's `$B` cell, e.g. for the
    row where `$B12` = an account name:
    ```
    Total Orders:      =COUNTUNIQUEIFS(Orders!$C$4:$C$1000,Orders!$B$4:$B$1000,$B12)
    Total Net Sales:   =SUMIF(Orders!$B$4:$B$1000,$B12,Orders!$L$4:$L$1000)
    Pending:           =COUNTUNIQUEIFS(Orders!$C$4:$C$1000,Orders!$B$4:$B$1000,$B12,Orders!$R$4:$R$1000,"Pending*",Orders!$N$4:$N$1000,"")
    Processing:        =COUNTUNIQUEIFS(Orders!$C$4:$C$1000,Orders!$B$4:$B$1000,$B12,Orders!$R$4:$R$1000,"Pending*",Orders!$N$4:$N$1000,"<>")
    Shipped:           =COUNTUNIQUEIFS(Orders!$C$4:$C$1000,Orders!$B$4:$B$1000,$B12,Orders!$R$4:$R$1000,"Shipped*")
    Delivered:         =COUNTUNIQUEIFS(Orders!$C$4:$C$1000,Orders!$B$4:$B$1000,$B12,Orders!$R$4:$R$1000,"Delivered*")
    Tracking Pending:  =COUNTUNIQUEIFS(Orders!$C$4:$C$1000,Orders!$B$4:$B$1000,$B12,Orders!$Q$4:$Q$1000,"")
    Total COGS (USD):  =SUMIF(Orders!$B$4:$B$1000,$B12,Orders!$P$4:$P$1000)
    Total Profit:      =D12-J12
    ```
    Counts are on **unique Receipt ID** (`COUNTUNIQUEIFS` against
    `Orders!$C`), not row count — a multi-line-item order must not be
    double-counted as two orders. `Total Net Sales` and `Total COGS` are
    plain `SUMIF`s since `Payment Received` (col L) and `Total Sourcing Cost`
    (col P) are each only ever populated on a receipt's first row. `Total
    Profit` is a plain subtraction of those two SUMIF results (not a third
    SUMIF over `Orders!Profit`) — mathematically identical, one fewer
    dependency.
  - **Currency handling (explicit user instruction, 2026-08-01): every
    dashboard figure is treated as USD, full stop.** `Total Sourcing Cost` is
    always entered in USD by the user regardless of what the supplier
    actually bills in, and `Total Net Sales`/`Total COGS`/`Total Profit` are
    never FX-converted even though `Payment Received` lands in the buyer's
    own payment currency (EUR/GBP/USD, etc.) per receipt. This project has no
    exchange-rate source, so these dashboard columns (like the pre-existing
    `Total Net Sales (approx.)`) are **approximate roll-ups that sum
    mixed-currency numbers as if they were all the same unit** — good enough
    for a rough profit pulse, not accounting-grade P&L. Real FX-converted
    figures would need a genuine currency-conversion data source, not a
    formula tweak.
  - A `TOTAL` row directly below the last account row: `=SUM(...)` over the
    account rows for every numeric column (now including `Total COGS`/`Total
    Profit`).
  - Two charts anchored below the table (`Net Sales by Account` — pie,
    domain `B<first>:B<last>` / series `D<first>:D<last>`; `Fulfillment
    Funnel by Account` — grouped column, domain `B<first>:B<last>` / series
    `E:E`,`F:F`,`G:G`,`H:H` each `<first>:<last>`) — built via `batch_update`
    `addChart` requests with explicit `domain`/`series` source ranges (the
    simplified `add_chart` tool only accepts one contiguous range, which
    doesn't fit this table's column layout — use raw `batch_update` for any
    chart edit here). **Both charts still only read columns B–I** — adding
    `Total COGS`/`Total Profit` at J/K didn't require touching either
    chart's ranges; a future COGS/Profit chart would need its own `addChart`
    request.

→ `order-management-sheet-guide-parts/03-registering-a-new-account-mandatory-when.md` (1 KB) covers: Registering a new account (mandatory whenever a new Etsy acc

## Workflow 1 — Pull orders from Etsy and save/update the sheet

Triggered by "pull orders from `<account>` and save to the sheet", "sync
`<account>`'s orders to the sheet", "update the order sheet", or equivalent.

1. **Resolve scope.** Default to open/unshipped orders plus anything created
   in roughly the last 90 days, unless the user gives an explicit date range
   or says "all orders" / "pura order history" (then page through the full
   history — mind the 5 req/s rate limit, batch where possible).
2. **Pull receipts.** `get_shop_receipts` for the target `account`, paged as
   needed. For each receipt, pull line items via
   `get_receipt_transactions_by_receipt` (or use the `transactions` array
   already embedded in `get_shop_receipts`'s response, which carries the
   same `is_digital` flag).
3. **Filter out digital line items** per the STRICT rule above — drop any
   transaction with `is_digital: true`; drop the whole receipt if every
   transaction on it is digital. Do this before writing anything, not as a
   cleanup pass afterward.
4. **Compute the true net earning** for each remaining receipt per "Payment
   Received — true net earning, not `amount_net`" above (ledger-derived, not
   `get_payment_by_receipt`'s `amount_net` alone) — needed for the `Payment
   Received` column. Not the receipt's gross `grandtotal` either.
5. **Read the current sheet state.** `get_sheet_data` on the `Orders` tab
   (header is row 3, data starts row 4) to see which `(Account, Receipt ID,
   Listing ID)` combinations already have a row, and their current values.
6. **Diff and write, per physical line item:**
   - **No existing row** → append a new row with the full column set from
     the schema above (one row per transaction, `Payment Received` only on
     that receipt's first row, `Listing ID` written as a `HYPERLINK(...)`
     formula per the schema note above).
   - **Existing row, values changed** (status flipped to shipped, tracking
     now present, etc.) → update just the changed cells. Never touch the
     four manual fulfillment columns (Supplier, Order Placed?, Order ID,
     Total Sourcing Cost) on an automatic resync.
   - **Existing row, nothing changed** → skip it.
7. **Re-sort the full data range** (`A4:T<last row>`) chronologically
   ascending by `Order Date` — see "Sort order & dispatch-date highlight"
   above. Do this every time, even if nothing else changed.
8. **Report a short summary**: how many new rows added, how many existing
   rows updated (and roughly what changed), how many were already current,
   and how many digital line items/receipts were skipped by the filter.

This entire workflow is **local-adjacent bookkeeping against the user's own
sheet, not an Etsy write** — proceed without a confirmation prompt, per the
user's explicit instruction that this should just happen when asked. Still
report what was written so it's not a silent black box.

## Workflow 2 — Push a sheet edit back to Etsy

Triggered by "update Etsy from the sheet", "push this tracking number to
Etsy", "sheet mein jo change kiya hai wo Etsy pe bhi kr do", or the user
pointing at a specific row/receipt that now has new tracking/status info
filled in that Etsy doesn't have yet.

1. Identify the target row(s) — either the specific one the user names, or
   diff the sheet's `Tracking Number`/`Fulfillment Status` columns against
   each order's live Etsy state (`get_shop_receipt`) to find rows that are
   ahead of Etsy. Remember a receipt may span multiple rows (one per line
   item) — a shipment/status push applies to the whole receipt, so update
   every row sharing that `Receipt ID`.
2. Map the change to the correct write tool:
   - `Tracking Number` newly filled in → `create_receipt_shipment`.
   - A status change with no tracking involved → `update_shop_receipt`.
3. **This is a live Etsy write — the full `etsy-ship-assistant` confirmation
   discipline applies, no exceptions just because the source was a
   spreadsheet cell:**
   - Show the receipt id, buyer, item(s), and the exact **old status → new
     value** being pushed.
   - If it's `create_receipt_shipment`, explicitly flag that **this emails
     the buyer automatically**.
   - Get an explicit **"yes/haan/confirm"** for that specific order before
     calling the tool.
   - One order at a time — never batch-confirm multiple pushes on one yes.
4. After the Etsy write succeeds, update `Fulfillment Status` (and
   `Tracking Number` if new) on every row of that receipt — same as
   Workflow 1's write step, no separate confirmation needed for that part.

## Conversational status updates — single-order, mid-conversation triggers

Explicit user instruction, 2026-08-01: the user will often report an
order's fulfillment progress in plain conversation, not by invoking a bulk
pull or push — these need to update the sheet **immediately**, in the same
turn, without waiting for a "sync the sheet" request. Three distinct
triggers, each with its own confirmation rule:

1. **"I've processed this order"** (`"maine ye order process kar diya"`,
   `"[order] process ho gaya"`, or the user names a supplier/order id for a
   specific order) — the order has been placed with the supplier, no
   tracking yet.
   - Resolve the target row(s) from whatever the user gave (Receipt ID,
     buyer name, listing title — cross-reference `Orders` to find it if
     they didn't give the exact Receipt ID).
   - Set `Order Placed?` = `Yes` on every row sharing that Receipt ID. If
     the user also gave a supplier name or their own order reference,
     fill `Supplier`/`Order ID` too.
   - **Sheet-only bookkeeping — no confirmation needed**, same reasoning as
     Workflow 1. Just confirm back what was updated in one line.
   - This is exactly what flips the dashboard's count for that order from
     `Pending` into `Processing` (see the `Processing` formula in the
     Dashboard section above — it reads this same `Order Placed?` column).
2. **"Here's the tracking number"** with no mention of Etsy (`"iska
   tracking number ye hai"`, `"tracking add kr do"`) — the user is telling
   you to record it, not necessarily push it live yet.
   - Update `Tracking Number` and `Fulfillment Status` (→ `Shipped`) on
     every row of that receipt in the `Orders` tab.
   - **Sheet-only — no confirmation needed.** Don't call
     `create_receipt_shipment` unless the user's message actually asks for
     Etsy to be updated too (that's trigger 3) — recording a tracking
     number in the sheet and pushing it live to Etsy (which emails the
     buyer) are different-weight actions, don't conflate them.
3. **"Here's the tracking, update Etsy too"** (`"ye tracking Etsy pe bhi
   update kr do"`, `"isko etsy pe daal do"`, or any phrasing that asks for
   both) — this is Workflow 2 (a real, buyer-facing Etsy write via
   `create_receipt_shipment`):
   - Run the full per-order confirmation loop from Workflow 2 (old → new,
     flag the automatic buyer email, explicit yes) before calling the tool.
   - **The instant that Etsy write succeeds**, in the same turn, update
     `Tracking Number` + `Fulfillment Status` on every row of that receipt
     in the sheet. This is the sync guarantee the user asked for — an Etsy
     tracking push must never be left unmirrored in the sheet, even for one
     turn.

## Customer-management angle

Etsy's Open API has no standalone "customer" resource — `get_user`/
`get_user_address`/`get_user_addresses` exist but are **not currently usable
on this account's token** (missing `email_r`/`address_r`/`address_w` scopes —
see the "User Management" section of the main tool map in `CLAUDE.md`). Until
those scopes are granted, buyer identity/history lives entirely in the
`Orders` tab's per-order rows (`Customer Name`, `Shipping Address (full)`,
and order history visible by filtering/searching the sheet for that name)
plus whatever `get_shop_reviews`/`get_reviews_by_listing` surface about buyer
sentiment.
For structured repeat-buyer/bundle analysis (not just "list this buyer's
orders"), hand off to `etsy-repeat-buyer-radar` — that skill's grouping logic
is the right tool for pattern-finding, this sheet is the right tool for
per-order record-keeping.

## Tool inventory this workflow draws on

**Etsy MCP — order data (read):** `get_shop_receipts`, `get_shop_receipt`,
`get_receipt_transactions_by_receipt`, `get_receipt_transactions_by_listing`,
`get_receipt_transactions_by_shop`, `get_receipt_transaction`.
**Etsy MCP — order writes (confirm first, per Workflow 2):**
`update_shop_receipt`, `create_receipt_shipment`.
**Etsy MCP — supporting reads:** `get_payment_by_receipt` (**required on
every pull**, not optional — this is where the `Payment Received`/net-of-fees
column comes from), `get_processing_profiles`, `get_shop_shipping_profile`
(ship-by date math, same as `etsy-ship-assistant`), `get_shipping_carriers`
(valid carrier codes before any `create_receipt_shipment`).
**Google Sheets MCP:** `list_sheets`, `get_sheet_data`,
`get_multiple_sheet_data`, `find_in_spreadsheet` (reads); `add_rows`,
`add_columns`, `update_cells`, `batch_update_cells`, `batch_update` (writes to
the sheet itself — no confirmation needed per Workflow 1 above);
`get_multiple_spreadsheet_summary`/`list_spreadsheets`/`search_spreadsheets`
(discovery, rarely needed once the spreadsheet ID above is known).

## Environment note — the `google-sheets` MCP server

Runs via `uvx --with "mcp<2" mcp-google-sheets@latest` (see `.mcp.json`) —
the `mcp<2` pin is required, not optional: `mcp-google-sheets` imports
`mcp.server.fastmcp`, which was removed in `mcp` SDK 2.0.0, so an unpinned
`uvx` install resolves a broken combination
(`ModuleNotFoundError: No module named 'mcp.server.fastmcp'`). Auth is OAuth
via `CREDENTIALS_PATH`/`TOKEN_PATH` env vars pointing at `sheets-oauth.json`/
`sheets-token.json` in the project root (gitignored) — these were copied
from the sibling SEO project's already-authorized Google account, so no
fresh browser consent flow is needed unless that token is ever revoked.
