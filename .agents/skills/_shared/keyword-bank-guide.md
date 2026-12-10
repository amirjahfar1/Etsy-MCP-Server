# Keyword bank: every research saved, fresh research reused (owner instruction 2026-11-26)

`data/keyword-bank.json` (local, gitignored) holds every researched term, grouped in **clusters** (product niches). It is not the tags
database: `data/tags-database.json` stores tags that were published; the bank stores research evidence. Tool:
`node scripts/keyword-bank.mjs` (Node only, no API calls).

## Normally you do nothing
`keyword-research.mjs start` and `expand` check the bank before pulling and save every pull into it, in a cluster named after the
product type. Report the line it prints: "Reused X, pulled Y".

## Stored per term
Cluster, intent, `pulled_at` (the day the data came from Etsy, never the file date), saved per-term file, Etsy listing count, difficulty,
demand (favorites per day on newer listings), new reviews on the leaders, newcomer success, favorites, median price, top 40 ids,
`used_by`. Entries saved before 2026-12-11 are still readable; the new columns are recomputed from their saved file when it exists.

## Reuse or pull new
Age comes from `pulled_at`. The research script reuses up to 14 days (same buyer country, favorites present) and `--refresh` forces a
pull. For questions outside a research run: `node scripts/keyword-bank.mjs check "<term>" ... --current "<current tags, pipe separated>"`.

| Result | Meaning | Action |
|---|---|---|
| `reuse` | 14 days old or less | use the saved numbers |
| `reuse-market` | 15-30 days | fine for candidate and market numbers; a listing's current tags are pulled again |
| `pull` | missing, file gone, no favorites, older than 30 days, or `--refresh` | research it again |

Pull again with a stated reason when a seasonal window starts, the owner asks, the sample was thin, or the niche changed.

## Other commands
- `list`, `list --cluster <slug>`, `related "<words>"` (whole words): ideas without API calls, sorted by the demand heuristic.
- `stage <folder> "<term>" ...`: copy saved files into one folder for `tag-audit.mjs`.
- `ingest <folder> --cluster <slug> [--account A --listing-id ID --role current|candidate]`: only for per-term files made outside the
  research script, or to record which listing used a term. An older file never overwrites newer numbers.

## Honest limits
Saved numbers describe the day they were pulled. The API has **no search volume**; difficulty, demand and newcomer success are
heuristics. A niche is not "researched" just because it has a cluster.
