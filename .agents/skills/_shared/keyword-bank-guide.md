# Keyword bank — save every keyword research, reuse it when it is fresh (owner instruction 2026-11-26)

Every Etsy keyword research this system does is saved in `data/keyword-bank.json` (local, gitignored), grouped in **clusters**, so the next
audit or listing in the same niche does not pull the same top 40 again. Tool: `node scripts/keyword-bank.mjs` (Node only, no API calls).
This is **not** the tags database: `data/tags-database.json` stores the final tags that were published; the keyword bank stores the
*research evidence* (listings on Etsy, strength of the leaders, demand proxy, opportunity score) for any term that was looked at.

## What is stored
- `terms["<keyword>"]`: cluster, intent (head / style / format / material / audience / gift / occasion / motif), checked date, path of the saved
  per-term file (`data/research/<cluster>/<date>/<term>.json`), Etsy listing count, top-10 favorites median, freshness, favorites sum
  (demand proxy), median price, competition and opportunity, the ids of the top 40, and which listings used it (`used_by`).
- `clusters["<slug>"]`: a name and its terms. A cluster is a product niche, for example `dragon-rings`, `skeleton-necklaces`, `custom-pet-portraits`.
  Name the cluster after the buyer's head term in kebab-case, reuse an existing cluster when the niche already exists (`list` shows them), and
  give each term an intent so the 13-tag slot model can be filled from the bank.

## The decision rule: reuse or pull new? (the model decides, with this default)
Run `node scripts/keyword-bank.mjs check "<term>" ... --current "<the listing's current tags, pipe separated>"` once per listing (or once per batch).

| Result | Meaning | Action |
|---|---|---|
| `reuse` | researched within 14 days and has favorites data | use the saved numbers, no API call |
| `reuse-market` | 15-30 days old | fine for **candidate** keywords and market numbers; for the listing's **current** tags it is re-pulled (own rank needs a fresh page) |
| `pull` | not in the bank, saved file gone, no favorites data, older than 30 days, or `--refresh` | one `search_listings` call, then ingest |

The model may override the default **with a stated reason**, for example: a seasonal window started (Christmas, Valentine's, Mother's Day:
pull again even if 10 days old), the owner asks for a fresh look, the sample was thin, or a big change in the niche is known.
Say in the report how many terms were reused and how many were pulled ("reused 14, pulled 6").

## Save procedure (every research, no confirmation needed: local bookkeeping)
1. Pull only the `pull` terms: `search_listings` with `keywords: <term>`, `sort_on: "score"`, `limit: 40`, `currency: "USD"`, `include_description: false`; convert with
   `node scripts/term-file.mjs <raw> "<term>" data/research/<cluster>/<YYYY-MM-DD>/<term-slug>.json`.
2. Save them: `node scripts/keyword-bank.mjs ingest data/research/<cluster>/<YYYY-MM-DD> --cluster <cluster> --name "<Cluster name>" --account <account> --listing-id <id> --role current|candidate --intents '{"<term>":"head"}'`.
   A term that already sits in another cluster stays there unless `--move` is passed.
3. Build one folder for the audit table: `node scripts/keyword-bank.mjs stage <work-folder> "<term>" ...` (copies the reused files), then
   `node scripts/tag-audit.mjs <work-folder> --listing-id <id> --own-tags "..." --md`.
4. Suggest candidates without any API call: `node scripts/keyword-bank.mjs related "<words>"`, `list`, `list --cluster <slug>`.

## Honest limits
Saved numbers describe the day they were pulled; search results drift weekly. The bank holds evidence, not search volume (the API has none).
A cluster is only as good as the terms in it; do not call a niche "researched" because it has a cluster.
