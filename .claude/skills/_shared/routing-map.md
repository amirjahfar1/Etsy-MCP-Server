# Routing map: which skill, tool, script and file for which task

Read ONLY the row that matches the request. Auto-generated file list: `.claude/token-optimisation/ROUTES.md`. Rules always in force live in `CLAUDE.md`; everything else is opened from here. Big files are sharded: open the parent, then only the `parts/` file it points to.

| Task | Skill | Read (in `.claude/skills/_shared/`) | Tool gotchas | Scripts / data |
|---|---|---|---|---|
| New listing (any type) | `etsy-create-listing` (copy only: `etsy-new-listing-copywriter`) | `listing-gates.md`, `listing-rules.md` (sources, DELIVERY block, record, tags bank, product_id), `new-listing-requirements.md`, `shipping-rule.md`, `etsy-seo-standards.md`, `rank-first-title-guide.md`, `tag-templates.md` | `api-gotchas-listings.md`, `api-gotchas-inventory.md`, `api-gotchas-media.md` | `product-folder.mjs`, `check-product-details.mjs`, `keyword-stats.mjs`; `data/tags-database.json`, `data/product-registry.json` |
| Jewelry listing | same as above | + `jewelry-rules.md`, `etsy-aesthetic-styles-guide.md`, `jewelry-keywords-sheet-guide.md` | same | `Add Product/Jewelry Products/` |
| **Listing ID/URL + "publish" or "draft"** (own other shop) | `etsy-publish-by-id` (ask same or research first) | nothing else up front | `api-gotchas-listings.md` | `clone-plan.mjs --copy --publish`, `clone-verify.mjs --copy` |
| Clone as is to another account | `etsy-clone-exact` | `listing-gates.md` (warnings only) | `api-gotchas-listings.md` | `clone-plan.mjs`, `clone-verify.mjs`, `get_listing_snapshot` |
| Copy + rewrite another listing | `etsy-copy-listing` | `listing-gates.md`, `etsy-seo-standards.md` | `api-gotchas-listings.md` | `data/research/` |
| Rewrite / improve a live listing | `etsy-optimize-listing` (check only: `etsy-listing-qa-check`; diagnose + keyword evidence audit: `etsy-audit-listing`) | `etsy-seo-standards.md`, `rank-first-title-guide.md`, `measurement-guide.md` | `api-gotchas-listings.md` | `tag-audit.mjs`, `keyword-bank.mjs`, `keyword-stats.mjs`, `term-file.mjs`; `data/keyword-bank.json`, `data/metrics/`, `data/research/` |
| Tags, keywords, seasonal | `etsy-keyword-research`, `etsy-seasonal-keywords` | `keyword-bank-guide.md`, `tags-database-guide.md`, `tag-templates.md` | none | `keyword-bank.mjs`, `keyword-stats.mjs`, `term-file.mjs` |
| Images / logo / banner | `etsy-image-studio`, `etsy-prepare-product-images` | `brand-prompt-guide.md`, `image-generation-guide.md`, `listing-image-system-guide.md`, `etsy-listing-image-requirements-guide.md` | `api-gotchas-media.md` | `gen-image.mjs`, `image-plan.mjs` |
| Orders, shipping, tracking | `etsy-ship-assistant`, `etsy-morning-briefing` | `ops-rules.md` (address rule, email rule) | `api-gotchas-shop-orders.md` | none (order sheet only if the owner asks: `etsy-order-sheet-sync`) |
| Customer email | none | `ops-rules.md` | `gmail` MCP only | none |
| Reviews, repeat buyers | `etsy-review-insights`, `etsy-review-responder`, `etsy-repeat-buyer-radar` | none | `api-gotchas-shop-orders.md` | none |
| Money, fees, pricing | `etsy-financial-report`, `etsy-fee-watchdog`, `etsy-pricing-audit` | `etsy-fees-guide.md` | `api-gotchas-shop-orders.md` | none |
| Market research / ideas | `etsy-niche-scanner`, `etsy-competitor-research`, `etsy-product-ideation` | `rank-first-title-guide.md` | none | `data/research/` |
| Shop health / storefront; several or all listings (audit / audit + optimize) | `etsy-audit-account`, `etsy-audit-listings`, `etsy-storefront-audit` | `etsy-shop-setup-guide.md`, `keyword-bank-guide.md`, `measurement-guide.md` | `api-gotchas-shop-orders.md` | none |
| New shop / onboarding | `etsy-shop-onboarding` | `shop-dna-guide.md`, `launch-7day-playbook.md` | `api-gotchas-shop-orders.md` | `data/shops/<account>/` |
| Risk / policy / brand terms | `etsy-risk-scan` | `account-risk-guide.md`, `etsy-production-partners-guide.md`, `etsy-ai-disclosure-guide.md` | none | `risk-prefilter.mjs`, `risk-terms.txt` |
| Records vs live Etsy | `etsy-sync-check` | `listings-record-guide.md`, `product-registry-guide.md` | none | `local-integrity.mjs`, `sync-diff.mjs`, `ingest-snapshot.mjs` |
| Shop DNA on another PC / employee, "shop data sync" | none | `shop-sync-guide.md` | none | `shop-sync.mjs` |
| Sourcing a product | `etsy-supplier-sourcing` | `supplier-sourcing-sheet-guide.md` | none | none |
| Changing the system itself | none | `system-change-checklist.md` | none | `setup.mjs --check`, `--sync-skills` |
| Setup / upgrade / Antigravity | `etsy-setup`, `etsy-system-upgrade`, `update-project` | `reference-misc.md`, `project-layout.md` | none | `setup.mjs`, `upgrade.mjs`, `UPGRADE.md`, `SETUP.md` |
| Where is X stored / connect account | none | `project-layout.md` | none | `etsy-mcp-server/accounts.json` |
| Weekly review, what is selling, profit | none | `measurement-guide.md` | none | `snapshot.mjs`, `pull-sales.mjs`, `weekly-review.mjs` |
| Check a listing's copy, footer, attributes | `etsy-listing-qa-check` | `etsy-seo-standards.md` | `api-gotchas-listings.md` | `listing-lint.mjs`, `delivery-footer.mjs`, `attributes-plan.mjs` |
| Token cost / long chat | `token-audit`, `tips`, `handoff` | `.agents/skills/token-optimisation/` | none | `/token-meter`, `/savings` |

## MCP servers in this project
- `etsy` (all shop reads/writes, every write confirmed first), `etsy-docs` (read-only spec lookup: `get_endpoint <operationId>`).
- `google-sheets` is DISABLED here (`disabledMcpjsonServers` in `.claude/settings.local.json`). Sheet rules in `jewelry-rules.md` / `ops-rules.md` apply only if the owner re-enables it.
- `gmail` (global): customer email only, draft then approve.

## Model split
Reads and aggregation: Haiku sub-agent. Planning and writing: main model.
