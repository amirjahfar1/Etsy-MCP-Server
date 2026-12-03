# Keyword report structure (owner instruction 2026-12-03, STRICT)

Every keyword research answer in chat uses this order. No section is skipped or shortened. If one has no data, keep its heading and say why.

| # | Section | Rule |
|---|---|---|
| 1 | Research summary | Table: searches and terms, results read, different listings, keywords extracted, removed and why, kept, with live counts, with deep data, reused vs pulled |
| 2 | Top 100 breakdown | **Every row, up to 100**, in chat, never a selection or "see the file". Four tables: specific to the product type, related style words, high competition (50,000+), general (gift, audience, occasion). Columns: #, keyword, used as tag, Etsy listings, competition, favorites, opportunity. `-` where not measured. Numbering runs 1 to 100 |
| 3 | Competitor analysis | Table (needs the product; say so if not yet known) |
| 4 | Gaps | Table |
| 5 | Proposal | `Keyword, Use in, Why` table, then wait for yes |
| 6 | Dashboard | Link `data/keyword-library/dashboard.html` |

Before sending, count the rows in section 2 against the saved library file.

## Dashboard
- One file only: `data/keyword-library/dashboard.html`, always inside the project, always built by `node scripts/keyword-dashboard.mjs` (also run by `keyword-library.mjs top --save`). Never hand-write or add another page.
- It has: product type picker, include and exclude words, min/max ranges (used as tag, Etsy listings, favorites, opportunity, characters), group and competition checkboxes, "only with favorites data", "fits a tag", keyword tables kept in their four groups (never merged into one), a + shortlist icon on every row, "shortlist all shown", a separate shortlist table and one-click copy (comma, lines, table).
- The shortlist is kept in the browser that made it, per product type. When the owner pastes it back into chat, treat it as their chosen keywords for the proposal.
- Run commands from the project root and do not leave the shell inside a subfolder: the app then refuses to open the file as "outside this session folder".
- **Layout is locked (owner instruction 2026-12-03):** every product type and every research uses this same page and chat order: four group tables, compact fixed-height rows, icon buttons, normal page scroll (no inner scroll box). Change it only when the owner asks.
