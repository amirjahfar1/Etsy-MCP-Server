<!-- part of order-management-sheet-guide.md; parent keeps the index -->
### Registering a new account (mandatory whenever a new Etsy account connects)

Per `CLAUDE.md`'s "Connecting a new account" step 5 — explicit user
instruction, 2026-08-01: every newly-connected account must be added here
immediately, before any orders are ever pulled for it, so the dashboard
tracks it from day one. Mechanics:

1. **Insert one row**, not overwrite — use `batch_update`'s
   `insertDimension` (`ROWS`) on the `Index` sheet, `startIndex` = the row
   directly above the current `TOTAL` row (i.e. push the new account row in
   just before `TOTAL`, not after it). Inserting (rather than appending past
   the end) makes Sheets auto-extend the `TOTAL` row's `SUM()` ranges and
   both charts' domain/series ranges to include the new row — no manual
   range-editing needed on the `TOTAL` formulas or the charts.
2. Write the account's display name into that new row's first cell, and
   copy the **nine formulas** (`Total Orders` through `Total Profit`,
   columns C–K) from an existing account row into the rest of the new row
   (same pattern as above, just pointing at the new row's own `$B` cell).
3. Also append the same account name to `Index!B3:B5`'s `Accounts`
   reference list (extend by one row below the last existing entry).
4. This registers the account for tracking only — it does not pull any
   orders. Do Workflow 1 below (or wait for the user to ask) to actually
   populate that account's rows on the `Orders` tab.
