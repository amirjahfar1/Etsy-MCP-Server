<!-- part of SKILL.md; parent keeps the index -->
## Batch flow — selected listings, the whole catalog, audit + optimize (owner instruction 2026-11-26)

Three modes. Read-only until the owner approves a batch table. Rules: Haiku (or a direct read-only pull on hosts without sub-agents) for every
Etsy read, the main model for judgment and writing; confirm-before-write on every `update_listing`; the keyword research is saved and reused
through the keyword bank (`../_shared/keyword-bank-guide.md`); the per-listing method is the keyword evidence audit of `etsy-audit-listing`
(`parts/02-keyword-evidence-audit.md`, K1-K6). Account first: if the shop has not been checked recently, offer `etsy-audit-account` (a few calls)
because the problem may be shipping, policies or reviews and not the listings.

### Mode A — selected listings (for example 5-10 ids)
1. `get_listings_by_ids` once for all of them. Collect every current tag.
2. **One bank check for the whole set**: `node scripts/keyword-bank.mjs check <all unique tags> --current "<same list>"`. Pull only the `pull` terms (each unique term is pulled once, even if five listings share it), ingest them, `stage` a work folder.
3. For each listing run K1-K4 (images, per-tag table with `tag-audit.mjs`, replacement keywords, proposed title/13 tags/description). Candidate keywords are looked up with `keyword-bank.mjs related` first; only missing ones are pulled, then ingested.
4. Report: a summary table (listing, score, biggest problem, tags kept/replaced, terms reused vs pulled), then one `Old Value / New Value` table per listing.
5. The owner approves per listing or for the whole batch. Each approved listing: `update_listing`, record.json, tags database, `data/metrics/<account>-changes.jsonl`, baseline views/favorites.

### Mode B — audit the whole catalog (diagnosis only, no change)
Three tiers so the expensive work lands only where it pays:
1. **Tier 1, every listing (cheap)**: the structural pass described in "Workflow" and "What to check on each listing" (batched `get_listings_by_ids`, no per-item loop), plus a views/favorites snapshot into `data/metrics/<account>.jsonl`.
2. **Tier 2, shortlist**: pick roughly the worst 20% (High severity first, then the ones with the most upside: decent price or reviews but weak views). State the rule used and the count; the owner can change it.
3. **Tier 3, keyword evidence audit on the shortlist** (Mode A steps 2-4), with the shared keyword bank: the first listing of a niche fills the bank, the next ones mostly reuse it. Report calls made versus saved.
Output: the severity-sorted table, shop-wide patterns, top 10 fixes, and a ranked **worklist** of listing ids for Mode C.

### Mode C — audit and optimize the whole catalog (cohorts, not all at once)
1. Run Mode B first (the worklist). Do **not** skip it.
2. **Cohorts**: split the worklist into batches of 5-10 similar listings (same niche or cluster). Put roughly half of the comparable listings in a *changed* arm and keep the rest unchanged as a *control* arm (measurement guide protocol); say which listings are control and why.
3. **Batch 1**: Mode A on the changed arm only. Owner approves per listing or per batch.
4. After the writes: same-turn bookkeeping for each listing (record.json, `tags-database.json`, change log with `experiment_id` and `arm`, baseline views/favorites).
5. **Wait 14 days minimum, judge at 28** (`measurement-guide.md`): changed arm versus control, views/day ratio >= 1.5x and >= 10 more views. If it worked, repeat on the next cohort and finally apply to the control arm; if not, stop and look for the reason (photos, price, reviews, category) before changing more.
6. Never present the result as guaranteed sales. Tags and titles decide *where* the listing shows up; photos, price, shipping, reviews and listing age decide whether it sells.

### Budget (state it before a big run)
Etsy limit 5 requests per second, 5,000 per day. Estimate before starting: unique keywords to pull (after the bank check) plus the listing reads, and tell the owner the number of calls and that reused keywords cost none. Stop and ask if a run would need more than about 1,500 calls in a day.
