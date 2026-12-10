# Keyword report structure (owner instruction 2026-12-03, STRICT)

Every keyword research answer in chat uses this order. No section is skipped or shortened. If one has no data, keep its heading and say why.

| # | Section | Rule |
|---|---|---|
| 1 | Research summary | Table: searches and terms, results read, different listings, keywords extracted, removed and why, kept, with live counts, with deep data, reused vs pulled |
| 2 | Top 25 keywords | The script's table, unchanged: keyword, lane, listings using, winners using, Etsy listings, difficulty, demand, new reviews, newcomers. `-` where not measured. Keep the line under it saying these are heuristics and there is no search-volume data. All other rows are in the dashboard |
| 3 | Winning listings | The script's table (why chosen: recent reviews, rising, favorites, rank, owner link), then why each performs |
| 4 | Gaps | Table |
| 5 | Proposal | `Keyword, Use in, Why` table, then wait for yes |
| 6 | Dashboard | Link `<product folder>/keyword-research/keywords.html` (and `data/keyword-library/dashboard.html`) |

## Dashboard
- Two copies of the same page, always inside the project: all types in `data/keyword-library/dashboard.html`, and one type in `<product folder>/keyword-research/keywords.html`, always built by `node scripts/keyword-dashboard.mjs` (also run by `keyword-library.mjs top --save`). Never hand-write or add another page.
- It has: product type picker, include and exclude words, min/max ranges (used as tag, Etsy listings, demand, newcomers, favorites, characters), group and competition checkboxes, "only with favorites data", "fits a tag", keyword tables kept in their four groups (never merged into one), a + shortlist icon on every row, "shortlist all shown", a separate shortlist table and one-click copy (comma, lines, table).
- The shortlist is kept in the browser that made it, per product type. When the owner pastes it back into chat, treat it as their chosen keywords for the proposal.
- Run commands from the project root and do not leave the shell inside a subfolder: the app then refuses to open the file as "outside this session folder".
- **Layout is locked (owner instruction 2026-12-03):** every product type and every research uses this same page and chat order: four group tables, compact fixed-height rows, icon buttons, normal page scroll (no inner scroll box). Change it only when the owner asks.
