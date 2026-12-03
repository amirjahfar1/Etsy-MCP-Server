## Workflow (owner instruction 2026-12-03): audit first, then optimize like a new listing

1. **Audit.** Run `etsy-audit-listing` in full (`../_shared/audit-framework.md`): performance, findings table, score. An audit of this listing from the last 7 days may be reused if the listing has not changed. Show it before proposing anything.
2. **Keywords.** Start from the tag ranking diagnosis (framework B2): improve ranked tags, optimize the winnable ones, replace the rest. Then apply framework section E: keep working tags and replace the weak ones, or run new full research. Either way follow `etsy-keyword-research` for competitor analysis, gaps, the `Keyword, Use in, Why` proposal and the **owner's yes**. Pulls are top 40 per term; the report layout is `../_shared/keyword-report-structure.md`.
3. **Shop voice.** If the shop has listings with at least 5 sales in 90 days of the same product type, use their tone and structure as a second reference; if fewer than 3, say so and skip.
4. **Write like a new listing** from the approved keywords: title, 13 tags, description (etsy-keyword-research step 7), delivery block, Copy QA Gate, `keyword-breakdown.mjs check`.
5. **Image and other fixes.** For a weak featured image give the exact shot or reorder; offer `etsy-image-studio`. Price: report only, the owner decides. Attributes, category, variations: propose each with its finding.
6. **Diff.** One `Field | Old Value | New Value` table, every change citing its finding ID, plus a table of findings not fixed and why. Wait for yes, then write.
7. **After.** Record, tags database, change log, baseline views and favorites; judge after 14-28 days against the audit numbers (`../_shared/measurement-guide.md`).
