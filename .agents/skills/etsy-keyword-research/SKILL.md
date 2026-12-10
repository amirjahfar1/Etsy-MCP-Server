---
name: etsy-keyword-research
description: "Keyword research and competitor analysis with a numbers breakdown, owner-approved keyword choice, then title, description and tags. Triggers: keyword research | what tags should I use | find keywords for [product] | new listing title and tags | help my listings rank."
---

# Etsy keyword research (owner instruction 2026-12-03)

**This is the only research procedure.** Every create, copy, rewrite, optimize, seasonal, ideation and niche flow uses it; no other skill or guide pulls or scores keywords its own way. (Exact clone and publish-by-id "same" mode change no keywords and need none.) Order is fixed: research, breakdown, proposal, **owner's yes**, writing, check. No title, tag or description is drafted before the yes.

All pulling, counting and saving is done by `scripts/keyword-research.mjs`: no sub-agent, and no `search_listings` calls for research (raw results must never pass through the model). Judgment stays on the main model.

**What the numbers are.** Etsy gives **no search volume**, no sales per listing and no ranking weights. These columns are heuristics for comparing terms, not measurements of demand:

| Column | How it is computed | Read it as |
|---|---|---|
| Etsy listings | live result count (buyer country US) | size of the competition |
| Difficulty (heuristic) | result count, plus favorites and shop sales of ranks 1-10: low / medium / high | how entrenched the leaders are |
| Demand: favorites/day, newer listings (heuristic) | median over listings under 180 days old (needs 3) | do recent listings attract interest |
| New reviews 90d, top 10 | reviews left on the 10 leaders in 90 days | recent buying signal |
| Newcomers with favorites | share of the sample under 90 days old that already has favorites or reviews | can a new listing get in |

Zero or "-" means weak or not measured, not "no market". Never drop or pick a term on one column. Optional owner data (Etsy Stats screenshots, costs) is welcome when given and never blocks.

## Presentation and scope (owner instruction 2026-12-03)
- **Follow `../_shared/keyword-report-structure.md` exactly** (fixed section order, top 25 keywords and the winners in chat, all rows in the dashboard). Read it before writing any research answer.
- **Every keyword shown to the owner is in a table** (keyword, use, live Etsy listings, difficulty, demand, newcomers; `-` where not measured). Never keywords as a comma list or prose.
- The report opens with the script's search counts. JSON (`research.json`, `top-listings.json`) is the saved source; the HTML and `.md` files are generated from the research.
- This skill and its agents work **only inside this project folder**: never copy them to a user-level skills or agents folder, and never read or write research outside the project.

## 1. Know the product
Read `product-details.txt` and look at the photos. Note product noun, material, finish, size, shape, features, who it suits. Only keywords that are true for this product can win.

## 2. Seeds
The owner's 2-3 `KEYWORDS`. If a competitor listing is given: `get_listing_details` it, and add its product phrase and strongest tags as candidates. No seeds given: propose 3 and ask.

## 2b. Library check (always, before any pull)
`node scripts/keyword-library.mjs check "<product type or keyword>"`
- **EXISTS:** ask the owner: show the existing research, or research again? Do what they choose. Mention its age; over 30 days, recommend new.
- **RELATED** (for example "metal hair clip" when "hair claw clip" exists): a different product type. Show the related file first, then research the new type; reuse only searches that fit.
- **NEW:** research it.
You decide whether an input is the same product type (same item, same material or build) or a new one, and say which.

## 3. Pull the given keywords
`node scripts/keyword-research.mjs start --seeds "k1|k2" --type "<product type>" --product "<product folder>" [--account <name>] [--reject "<regex of other products>"]`
Each run gets its own folder, so two products never mix. The script reads the keyword bank first, reuses pulls from the last 14 days (age = the saved pull date), saves every pull into the bank and prints "reused X, pulled Y" (no separate bank command). `--refresh` forces new pulls: use it for a seasonal window or on request. `--country` defaults to US. It uses one app key (the account's own, else `.env`); if Etsy refuses it, ask the owner which account to use. Never try other keys on your own.

## 4. Pick variations and adjacent terms, expand
From the two script lists pick:
- **`--terms`: 5-7 variations** that keep the seed's words and are true for the product.
- **`--adjacent`: up to 6 synonym or audience terms** buyers may use instead (`wyrm ring`, `viking ring`, `fantasy jewelry`), only ones true for the product. An adjacent search counts only listings that name the product.

`node scripts/keyword-research.mjs expand <folder> --terms "a|b|c|d|e" --adjacent "f|g" --product "<product folder>" [--include "<listing urls>"]`
If a term shows over 60% the same listings as the seeds, swap it. Winners are picked for new reviews, being a newer listing that is rising, favorites or rank (review text is never read). Never claim sales or a bestseller badge. If the owner picks listings on Etsy, pass their links in `--include`; do not scrape Etsy pages.

## 5. Why the winners perform
| Listing | Title: how it is built | Tags it leans on | Price vs market | Offer (images, video, variations, personalization) | Description: opening and sections | Why it likely performs | What it misses |
|---|---|---|---|---|---|---|---|

Then **What the winners share** and **Our plan** (changes in priority order, each tied to what winners do or miss; gaps used must be true for our product). This is correlation, not proof: say so. Look at images only when the owner asks.

## 6. Show the owner (Roman Urdu if that is how they write)
A. Search counts, the **top 25 keywords** and the **winners** table from the script, unchanged, with the link to `keywords.html`.
B. **Proposal**:

| Keyword | Use in | Why (numbers + product fit) |
|---|---|---|

Roles: **Primary** (1: exact product, widely used by ranking listings; wins over better heuristic numbers) · **Title support** (3-5) · **Tag only** (rest) · **Description only** · **Rejected** (brand/franchise, wrong product, unprovable claim, too weak), each with its reason.
C. The analysis and plan from step 5.
Say plainly: Etsy gives no search volume; difficulty, demand and newcomers are heuristics.
**Then stop and wait for yes.** The owner may add, drop or move keywords; show the changed proposal again.

## 7. Write from the approved keywords only
**Title rule** (the only one for new writing):
> Item name first, a clear readable product name; about 15 words or fewer; no repeated words; target 70-125 characters, never above 140; no sale or shipping words; 1-2 target terms. Outside the target is a warning, never a block.

Also `% : & +` once each and no brand names. Never copy a competitor's title.
**Tags:** use all 13, each 20 characters or less, lowercase. Varied multi-word phrases that say different things: every approved keyword that fits, then synonym, format, style, audience and gift phrases (slot model in `../_shared/etsy-seo-standards.md`), at most 3 without evidence. Do not spend tags repeating the category or attribute words, no near-duplicates (singular and plural count as one), no season that is over.
**Description:** first 160 characters say what the product is with the primary keyword, in a natural sentence. Then short sections: what makes it useful (the gaps), size and fit, material and finish, what is included and care, gift or occasion. Support keywords appear once where they fit, no keyword lists. Then the DELIVERY TIME FRAME block.
Run the Copy QA Gate and brand screen.

## 8. Check, then present
Save `{title, tags, description, primary, chosen, targets, category, attributes}` as JSON in a temporary folder, run `node scripts/keyword-breakdown.mjs check <file> --research <folder>`. Fix every **FIX** line until PASS. **WARNING** lines never block: fix them when it costs nothing, otherwise show them to the owner. Brand terms the owner approved go in `brand_approved`. Present the normal one-table write confirmation plus the keyword placement table the script printed. After the write: tags database and listing record.

## Existing listings
Same steps, then `node scripts/keyword-research.mjs compare <folder> <listing_id>`: it pulls each term live (first 100 results), shows our rank, the gap against the winners, and logs ranks to `data/research/rank-history.jsonl`. `node scripts/tag-audit.mjs` shows each current tag (`../etsy-audit-listing/parts/02-keyword-evidence-audit.md`). Never remove a tag the listing ranks for, and never replace one on a heuristic number alone: replace only when it does not describe the product, or ranks nowhere and a better-fitting researched phrase exists. Apply one listing at a time, old and new shown, each confirmed. Judge after 14-28 days.
