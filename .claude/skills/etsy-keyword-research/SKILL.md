---
name: etsy-keyword-research
description: "Keyword research and competitor analysis with a numbers breakdown, owner-approved keyword choice, then title, description and tags. Triggers: keyword research | what tags should I use | find keywords for [product] | new listing title and tags | help my listings rank."
---

# Etsy keyword research (owner instruction 2026-12-03)

Used by **every** create, copy, rewrite and optimize flow, and on its own. Order is fixed: research, breakdown, proposal, **owner's yes**, writing, check. No title, tag or description is drafted before the yes.

Reading and pulling is Haiku sub-agent work (direct read-only pull on hosts without sub-agents, see `AGENTS.md`); choosing and writing stay on the main model. Numbers come from scripts, never counted by eye.

## Presentation and scope (owner instruction 2026-12-03)
- **Follow `../_shared/keyword-report-structure.md` exactly** (fixed section order, all top 100 rows in chat, one dashboard with filters and shortlist). Read it before writing any research answer.
- **Every keyword shown to the owner is in a table** (keyword, use, live Etsy listings, competition, favorites, opportunity; `-` where not measured). Never keywords as a comma list or prose.
- **Every research report starts with the research summary table**: searches run and their terms, results read, different listings analysed, keywords extracted, removed and why, kept, how many have live counts and deep data. `keyword-library.mjs top --save` writes it; `keyword-library.mjs show "<type>"` prints a saved research.
- **One dashboard page:** `data/keyword-library/dashboard.html` is rebuilt on every `--save` (or `node scripts/keyword-dashboard.mjs`). Show the same tables in chat **and** give the owner that file; never build a different page or layout per research.
- Order of a report: summary, grouped keyword tables, competitor analysis, gaps, shortlist with reasons.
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

## 3. Pull
`node scripts/keyword-bank.mjs check "<terms>"` first; pull only what it marks `pull`. For each seed: `search_listings` (`sort_on: "score"`, `limit: 40`, `currency: "USD"`, `include_description: false`), then `node scripts/term-file.mjs <raw> "<term>" data/research/<category>/<date>/<term>.json`.

## 4. First breakdown, then candidate pulls
`node scripts/keyword-breakdown.mjs table data/research/<category>/<date> --seed "<seed1>|<seed2>"`
Pick every relevant keyword (usually 20-30 searches) marked "not searched" or found in competitor listings, pull each the same way, run `table` again. Then `node scripts/keyword-bank.mjs ingest <folder> --cluster <slug>`. Limits: 5 requests/second, 5,000/day.

## 4b. Research funnel (mandatory, shown first)
`node scripts/keyword-breakdown.mjs funnel <folder> --reject "<words of other products>"`
Show its table unchanged: searches run, results read, different listings analysed, keywords extracted, removed at each filter and why, candidates left, numbers per searched keyword, and where the full `all-keywords.csv` is. Search every relevant keyword it lists as not searched (normally 20-30 searches per product), run it again, then shortlist. Never present a proposal or sample without this funnel from real searches.

## 4c. Top 100 and library (mandatory)
`node scripts/keyword-library.mjs top <research folder> --type "<product type>" --reject "<other products>"` lists keywords without a live count. For each: `search_listings` with `limit: 1`, write the total `count` into `<folder>/counts.json`. Then run again with `--save`. It writes `data/keyword-library/<type>.md` and `.csv` plus the product type index, grouped: specific to this product type, related style words, high competition (50,000+), general (gift, audience, occasion). Show the owner all four groups (up to 100 keywords) and link the file.

## 5. Competitor analysis (how they write, never copy)
Choose 5-8 listings from the pulled results that match the product, preferring higher favorites. `get_listing_details` each (full description). Report:

| Listing | Title: how it is built | Description: opening 2 lines | What they cover | What they miss |
|---|---|---|---|---|

Then **Gaps we can use**: facts buyers need that competitors leave out and that are true for our product (size, fit, hair or wear type, finish, care, what is in the box, gift use). Never invent a feature.

## 6. Show the owner (Roman Urdu if that is how they write)
A. The **funnel** (4b), then the **breakdown table** from the script, unchanged. Columns: used as tag and in title (out of N different listings in the seed results), live Etsy listings for that search, median favorites of the top 10 (competition), favorites of the top 40 (interest), opportunity score.
B. **Proposal**:

| Keyword | Use in | Why (numbers + product fit) |
|---|---|---|

Roles: **Primary** (1: exact product, widely used by ranking listings; wins over a higher opportunity score) · **Title support** (3-5) · **Tag only** (rest) · **Description only** · **Rejected** (brand/franchise, wrong product, unprovable claim, too weak), each with its reason.
C. The gaps from step 5.
Say plainly: Etsy gives no search volume; favorites and usage are a proxy.
**Then stop and wait for yes.** The owner may add, drop or move keywords; show the changed proposal again.

## 7. Write from the approved keywords only
**Title (135-140 characters, never above):** primary complete in the first 40; then support keywords as readable phrases, strongest first: what it is, then style/material/finish, then use or recipient. It must read like a product name when said aloud, not a chain of "gift for her, gift for him". No word more than twice, `% : & +` once each, no brand names.
**Tags (13, each 20 characters or less, lowercase):** every approved keyword that fits is a tag, including the title phrases; fill the rest by the slot model (`../_shared/etsy-seo-standards.md`), at most 3 without evidence. No near-duplicates (singular and plural count as one).
**Description:** first 160 characters say what the product is with the primary keyword, in a natural sentence. Then short sections: what makes it useful (the gaps), size and fit, material and finish, what is included and care, gift or occasion. Support keywords appear once where they fit, no keyword lists. Then the DELIVERY TIME FRAME block.
Run the Copy QA Gate and brand screen.

## 8. Check, then present
Save `{title, tags, description, primary, chosen}` as JSON in a temporary folder, run `node scripts/keyword-breakdown.mjs check <file>`, fix until PASS. Present the normal one-table write confirmation plus the keyword placement table the script printed. After the write: tags database, listing record, `data/title-patterns.json`.

## Existing listings
Same steps, plus `node scripts/tag-audit.mjs` for each current tag's own rank (`../etsy-audit-listing/parts/02-keyword-evidence-audit.md`). Never remove a tag the listing ranks for. Apply one listing at a time, old and new shown, each confirmed. Judge after 14-28 days.
