# Rank-first title

A title is **not** written from the supplier text or from memory. It starts from what the top listings for the buyer's search term do.
The procedure is `../etsy-keyword-research/SKILL.md` and only that: pull, breakdown, proposal, owner's yes, write, check. This file
only adds how to read the results when writing the title. The model never counts by eye.

## The title rule

> Item name first, a clear readable product name; about 15 words or fewer; no repeated words; target 70-125 characters, never above
> 140; no sale or shipping words; 1-2 target terms. Outside the target is a warning, never a block.

Also: `% : & +` once each. `node scripts/keyword-breakdown.mjs check <draft.json>` enforces it (FIX = broken rule, WARNING = outside a target).

## Reading the pattern

For title-structure numbers on a research folder:

```
node scripts/keyword-stats.mjs <research folder> --exclude "<noise regex>" --md
```

It reports, per term: usable sample, exact phrase in the first 40 characters, term type, lead phrases, head term used as a tag,
title length and like-for-like price. Quote its numbers; never recount.

- **Term type.** *Motif* term (`dragon ring`): the phrase is the item name and leads the title. *Style or format* term
  (`gothic ring`): keep the motif and product noun first; the style word follows, or lives in a tag.
- Pick the buyer's term (motif plus product noun), not the supplier's product name.
- Add a second phrase only when it is evidenced (on at least 10% of the sample's tags or titles) and says something new.
- Borrow the lead phrase and structure, never a competitor's sentence.
- Shop DNA overrides market mimicry on voice and `never_sell`. Brand or franchise names are dropped, whatever the data shows.
- Fewer than 25 usable listings for a term: say the sample is thin.
- Price: report only (CLAUDE.md price rule); the like-for-like median matters more than the plain average.

## Honest limits (say them)

- **There is no search-volume data.** Demand, difficulty and newcomer columns are heuristics from public listing data.
- API `score` order approximates Etsy relevance; it is not the personalised, ad-mixed page a buyer sees, and the keyword filter
  forces every result to contain the term.
- A 40-listing, one-day sample is a signal, not proof. "Top-ranked" is not "selling".
- This improves relevance matching only; photos, price and reviews drive conversion. Judge by your own views and favorites after
  publishing (`measurement-guide.md`).
