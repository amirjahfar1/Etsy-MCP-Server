---
name: etsy-keyword-research
description: "Keyword research and competitor analysis with a numbers breakdown, owner-approved keyword choice, then title, description and tags. Triggers: keyword research | what tags should I use | find keywords for [product] | new listing title and tags | help my listings rank."
---

# Etsy keyword research (owner instruction 2026-12-03)

Used by **every** create, copy, rewrite and optimize flow, and on its own. Order is fixed: research, breakdown, proposal, **owner's yes**, writing, check. No title, tag or description is drafted before the yes.

All pulling, counting and saving is done by `scripts/keyword-research.mjs`: no sub-agent, and no `search_listings` calls for research (raw results must never pass through the model). Judgment stays on the main model.

## Presentation and scope (owner instruction 2026-12-03)
- **Follow `../_shared/keyword-report-structure.md` exactly** (fixed section order, top 25 keywords and the winners in chat, all rows in the dashboard). Read it before writing any research answer.
- **Every keyword shown to the owner is in a table** (keyword, use, live Etsy listings, competition, favorites, opportunity; `-` where not measured). Never keywords as a comma list or prose.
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
`node scripts/keyword-research.mjs start --seeds "k1|k2" --type "<product type>" [--account <name>] [--reject "<regex of other products>"]`
Pulls newer than 14 days are reused. It uses one app key (the account's own, else `.env`); if Etsy refuses it, ask the owner which account to use. Never try other keys on your own.

## 4. Pick 5-7 variations, expand
From the script's variation list pick 5-7 that are **variations of the given keywords** (they keep the seed's words; no synonym, style, material or audience angles) and true for the product.
`node scripts/keyword-research.mjs expand <folder> --terms "a|b|c|d|e" --product "<product folder>" [--include "<listing urls>"]`
If one shows over 60% the same listings as the seeds, swap it. Winners are picked for review count, favorites **or** rank (review text is never read). Etsy's API has no per-listing sales and no bestseller badge: never claim either. If the owner picks bestseller listings on Etsy, pass their links in `--include`; do not scrape Etsy pages.

## 5. Why the winners perform
| Listing | Title: how it is built | Tags it leans on | Price vs market | Offer (images, video, variations, personalization) | Description: opening and sections | Why it likely performs | What it misses |
|---|---|---|---|---|---|---|---|

Then **What the winners share** and **Our plan** (changes in priority order, each tied to what winners do or miss; gaps used must be true for our product). This is correlation, not proof: say so. Look at images only when the owner asks.

## 6. Show the owner (Roman Urdu if that is how they write)
A. Search counts, the **top 25 keywords** and the **winners** table from the script, unchanged, with the link to `keywords.html`.
B. **Proposal**:

| Keyword | Use in | Why (numbers + product fit) |
|---|---|---|

Roles: **Primary** (1: exact product, widely used by ranking listings; wins over a higher opportunity score) · **Title support** (3-5) · **Tag only** (rest) · **Description only** · **Rejected** (brand/franchise, wrong product, unprovable claim, too weak), each with its reason.
C. The analysis and plan from step 5.
Say plainly: Etsy gives no search volume; favorites and usage are a proxy.
**Then stop and wait for yes.** The owner may add, drop or move keywords; show the changed proposal again.

## 7. Write from the approved keywords only
**Title:** follow the title rule in `../_shared/etsy-seo-standards.md` (Title): 90-125 characters (never above 140), 1-2 target terms plus general phrases, reads as a product name. `% : & +` once each, no brand names.
**Tags (13, each 20 characters or less, lowercase):** every approved keyword that fits is a tag, including the title phrases; fill the rest by the slot model (`../_shared/etsy-seo-standards.md`), at most 3 without evidence. No near-duplicates (singular and plural count as one).
**Description:** first 160 characters say what the product is with the primary keyword, in a natural sentence. Then short sections: what makes it useful (the gaps), size and fit, material and finish, what is included and care, gift or occasion. Support keywords appear once where they fit, no keyword lists. Then the DELIVERY TIME FRAME block.
Run the Copy QA Gate and brand screen.

## 8. Check, then present
Save `{title, tags, description, primary, chosen}` as JSON in a temporary folder, run `node scripts/keyword-breakdown.mjs check <file>`, fix until PASS. Present the normal one-table write confirmation plus the keyword placement table the script printed. After the write: tags database, listing record, `data/title-patterns.json`.

## Existing listings
Same steps, then `node scripts/keyword-research.mjs compare <folder> <listing_id>` for the gap against the winners, plus `node scripts/tag-audit.mjs` for each current tag's own rank (`../etsy-audit-listing/parts/02-keyword-evidence-audit.md`). Never remove a tag the listing ranks for. Apply one listing at a time, old and new shown, each confirmed. Judge after 14-28 days.
