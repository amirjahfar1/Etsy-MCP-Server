# Jewelry standing rules (moved out of CLAUDE.md, verbatim)

Loaded on demand from CLAUDE.md pointers. Nothing here was reworded.

## Standing rule — jewelry listings match the featured image to a saved aesthetic/style before writing copy (explicit user instruction, 2026-08-19)

→ `jewelry-rules-parts/01-standing-rule-jewelry-listings-match-the.md` (10 KB): read this part when you reach this section.

## Standing rule — jewelry listings use one shared AliExpress shipping profile, and always disclose a production partner (explicit user instruction, 2026-08-19)

→ `jewelry-rules-parts/02-standing-rule-jewelry-listings-use-one-s.md` (3 KB): read this part when you reach this section.

## Standing rule — every jewelry draft/publish syncs its status to the "Ready Products" Google Sheet (explicit user instruction, 2026-08-19)

There is a second connected Google Sheet, separate from the "Etsy Order" sheet above, spreadsheet **`1AiIjKdxvsne4giYdT6mc266xr8Ly87e2q7SHiU_HpNA`**, reached through the same `google-sheets` MCP server. Its **`Ready Products`** tab is a simple two-column tracker — `Aliexpress ID` | `Status` — one row per jewelry product staged in `Add Product/Jewelry Products/` (keyed by the AliExpress product ID that also names that product's staging subfolder, e.g. `3256806165172385`). Full mechanics: `.claude/skills/_shared/ready-products-sheet-guide.md`.

- **Every time a jewelry listing's `create_draft_listing` succeeds**, find that product's row (match on the `Aliexpress ID` column) and set `Status` to `Draft`.
- **Every time that listing is published (`state: active` via `update_listing`)**, update the same row's `Status` to `Published`.
- This is local-adjacent bookkeeping against the user's own spreadsheet, not a live Etsy write — no separate confirmation needed, same reasoning as the "Etsy Order" sheet's automatic pulls and every other mandatory local-record rule in this file (listings-record, tags-database, product-registry).
- The sheet's own default value for a not-yet-touched product is `Ready` — never overwrite a row to `Ready` yourself, that status only exists until this system first touches that product.

## Standing rule — the "Rings Keyword Research - eRank" Google Sheet is the jewelry keyword source (explicit user instruction, 2026-10-21)

The owner's keyword-research sheet, spreadsheet **`1wwyTwcAaiGOQ4J3MtbOVBLPnOy08EdcZJz2JEYexVlo`** (same `google-sheets` MCP), holds eRank-researched jewelry keywords (rings today), organised by **category** and by **style** (tabs `Keywords`, `By Category`, `By Style`). For every jewelry listing (create, clone-with-rewrite, optimize, seasonal) **read it before writing the title and tags** and use its `A+ Empty niche` / `A` / `B` rows for the product's category and matched style as market evidence next to `keyword-stats.mjs`; quote the numbers from the sheet, never from memory; skip `EXCLUDE` rows; keep to its PASS rule and AVOID/branded list. When a new winning keyword is found, add it to the `Keywords` tab (no duplicates, numbers as numbers, organisation columns filled). Reading and writing this sheet is local-adjacent bookkeeping, not an Etsy call: no confirmation needed and allowed even when the owner has said "no Etsy account work". Full mechanics: `.claude/skills/_shared/jewelry-keywords-sheet-guide.md`.
