# Google Sheets is optional (the only place this rule lives)

The system works fully without any Google Sheet. A sheet feature is **on** only when the user wants it and its spreadsheet ID is in
`data/sheets.json` (machine-local, gitignored). Blank or missing file = off.

| Key in `data/sheets.json` | Used for | Guide |
|---|---|---|
| `etsy_order` | cross-account order and customer record | `order-management-sheet-guide.md` |
| `ready_products` | jewelry draft/published status | `ready-products-sheet-guide.md` |
| `supplier_sourcing` | supplier options and costs | `supplier-sourcing-sheet-guide.md` |
| `jewelry_keywords` | researched jewelry keywords | `jewelry-keywords-sheet-guide.md` |

- **Off:** skip that step and its gate silently. Never block a listing, never ask for a sheet during normal work, never guess an ID.
- **User asks for a sheet feature while it is off:** (1) they need their own `sheets-oauth.json` and `sheets-token.json` in the project
  root, then `node scripts/setup.mjs`; (2) enable the `google-sheets` MCP; (3) ask for their spreadsheet link and save its ID under the
  key (copy `templates/sheets.example.json` to `data/sheets.json` first). Tabs and columns are in that feature's guide.
- Wherever a guide says `<sheets.json: key>`, use the ID saved under that key.
