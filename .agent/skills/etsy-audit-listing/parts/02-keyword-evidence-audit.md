<!-- part of SKILL.md; parent keeps the index -->
## Keyword evidence audit (owner instruction 2026-11-26) — every audit runs this, in this order

The field-by-field critique alone is opinion. This pass puts numbers behind every tag and builds the replacement keywords from evidence.
Reads below are research/reading work: **Haiku sub-agent** on Claude (a direct read-only pull on hosts without sub-agents, see `AGENTS.md`).
Judgment, scoring and all writing stay on the main model. The model never counts by eye: numbers come from `scripts/tag-audit.mjs`
and `scripts/keyword-stats.mjs`.

### K1. Know the product first (before any keyword)
Open the featured image and the other images with Read (rule: `listing-rules.md` photo verification). Write down what the product really
is: product noun, motif, material/finish/color, silhouette, closure or construction, likely buyer, occasion, gift or self-purchase. If the
photo contradicts a title/tag/description claim (for example "gold" but the photo is silver), flag it as a **High** finding. The
listing's own text is a hypothesis; the photo is the evidence. Also run the trademark screen (`listing-gates.md`) on the current text.

### K2. Per-tag report card (the listing's current 13 tags)
For each current tag (and the head term of the title) pull the top 40 of that exact term and save one file per term, same procedure as
`rank-first-title-guide.md` step 2: `search_listings` with `keywords: <tag>`, `sort_on: "score"`, `limit: 40`, `currency: "USD"`,
`include_description: false`; if the result overflows, `node scripts/term-file.mjs <raw> "<tag>" data/research/<category-slug>/<YYYY-MM-DD>/<tag-slug>.json`.
**Reuse or pull new? Ask the keyword bank first** (`../_shared/keyword-bank-guide.md`): `node scripts/keyword-bank.mjs check "<all current tags and title head term>" --current "<current tags, pipe separated>"`. Pull only the terms it marks `pull`, ingest them (`keyword-bank.mjs ingest ... --cluster <niche>`), and `node scripts/keyword-bank.mjs stage <work-folder> ...` to put cached and fresh term files in one folder. The model may override the default with a stated reason (seasonal window, owner asks for fresh data). Report "reused X, pulled Y".
Then run:
```
node scripts/tag-audit.mjs data/research/<category-slug>/<YYYY-MM-DD> --listing-id <id> --own-tags "tag one|tag two|..." --exclude "<noise regex>" --md
```
It prints, per tag: total live listings on Etsy, the listing's **own rank** in the sampled top 40 (or "-"), how entrenched the top 10 are
(median favorites), how fresh the leaders are, a demand proxy (sum of favorites in the sample), median price, a relative competition
index and an opportunity score. Paste the table; never recount. Terms with fewer than 25 usable results are called thin evidence.

Verdict per current tag (the model's judgment, using the table):
- **Keep**: the listing already ranks in the top 40 for it. Never remove a tag that is working.
- **Keep, low priority**: not ranking but opportunity is in the upper half, so it is winnable with the title/description support.
- **Replace**: not ranking and the term is crowded with strong leaders, or tiny with no demand proxy, or irrelevant to what K1 saw.
- **Rewrite**: the idea is right but the phrase is wrong (single word, off-pattern, over 20 characters, duplicates the title).

**Ranking diagnosis (mandatory):** run the same script with `--listing` and follow `../_shared/audit-framework.md` section B2.

### K3. Find replacement keywords (only for tags marked Replace/Rewrite and for empty slots)
New research follows `../etsy-keyword-research/SKILL.md`, the only research procedure; K2 above is the diagnosis of current tags.
Candidates come from evidence, never from imagination. Look in the bank first (`node scripts/keyword-bank.mjs related "<words>"`, `list --cluster <slug>`); only candidates the bank does not have, or has stale, get a `search_listings` pull (then ingest). Each candidate gets a row in the same table:
1. Phrases the top 40 results of the listing's head term use repeatedly in titles/tags (`keyword-stats.mjs` lead 2/3-grams and tag tiers).
2. The buyer words K1 identified (material, style, finish, recipient, occasion, motif synonyms), one term each.
3. Etsy search-bar **autocomplete suggestions** for the head term and its main variants, read with the built-in browser (a real-buyer signal). If no browser is available, say so and skip.
4. The "Rings Keyword Research - eRank" sheet for jewelry (the google-sheets MCP is disabled in this project; ask the owner before enabling it).
5. Any keywords the owner names ("research x"): treat them exactly like candidates, run the same pull and table, and report the best few with the numbers.
Rank the candidates by the opportunity score **and** relevance to K1. A cheap, empty keyword that does not describe the product is rejected. Prefer
candidates the product can honestly claim. Cap at roughly 15 candidates per listing to respect the 5 requests/second, 5,000/day limit.

### K4. Build the proposal as one coherent set (title, tags, description together)
- **Tags**: 13 slots by the slot model (`etsy-seo-standards.md` Tag slot model, `tag-templates.md`): kept tags first, then replacements; lowercase, each 20 characters or fewer, no duplicates, >=10 of 13 evidenced, at most 3 labelled "own angle".
- **Title**: the title rule in `etsy-seo-standards.md` (item name first), words from the evidence and supported by the tags. Do not repeat a word three times.
- **Description**: first 160 characters carry the head term and the main buyer benefit (this is what shows in search snippets and the top of the page), then scannable sections, the keywords used naturally (not stuffed), and the computed DELIVERY TIME FRAME block (`listing-rules.md`). Be honest that description text has a small ranking effect; its main job is conversion.
- Run the **Copy QA Gate** (`etsy-seo-standards.md`) and the trademark screen on the proposal before showing it.

### K4b. Save the research (every audit, no confirmation)
Ingest every pulled term with its cluster and intent (`keyword-bank.mjs ingest`), so the next audit in this niche starts from it.

### K5. Report the change as tables, write only after a yes
Show one table per field: `| Field | Old Value | New Value |` plus a second table with each added/removed tag, its numbers (Etsy listings, own rank,
opportunity) and the reason. If the owner approves, apply with `update_listing` under the standing confirm-before-write rule, then in the same turn:
sync `data/listings/<account>/<listing_id>/record.json`, `data/tags-database.json`, append the change to `data/metrics/<account>-changes.jsonl`,
and save the baseline views/favorites (`measurement-guide.md`). Judge the change 14-28 days later, change one listing cohort at a time, and
do not claim it worked without that comparison.

### K6. Honest limits (state them in the report)
- The API has **no search volume**; favorites in the top 40 are only a demand proxy. A keyword that looks empty may simply have no searches.
- `score` order approximates Etsy relevance; the real search page is personalised, location-aware and mixes ads. Own rank here is an estimate.
- Only the top 40 are sampled, so "not in the top 40" does not say how far down the listing is.
- Rankings also depend on photos, price, shipping, reviews and listing age, which tags cannot fix.
- Total listing counts shift daily; a result older than 30 days is re-pulled.
