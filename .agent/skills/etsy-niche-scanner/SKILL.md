---
name: etsy-niche-scanner
description: "Scans a keyword or product niche on Etsy to map saturation, price tiers, dominant title/tag patterns, and gaps worth entering — a go/no-go read before the user invests in a new product line. Triggers: is [niche] worth entering on Etsy | scan the market for [keyword] | how saturated is [product category] | find underserved niches for me."
---

## When to use (full trigger description, loaded with the skill)

Scans a keyword or product niche on Etsy to map saturation, price tiers, dominant title/tag patterns, and gaps worth entering — a go/no-go read before the user invests in a new product line. Trigger whenever the user says anything like "is [niche] worth entering on Etsy", "scan the market for [keyword]", "how saturated is [product category]", "find underserved niches for me", "should I sell [product]", "what's the competition like for [keyword]", or asks whether a space is too crowded or where the openings are. Also trigger if the user is weighing a new category and wants a market read before committing, even without these exact words. Prefer this skill over casual searches whenever the intent is sizing up a market opportunity.

# Etsy Niche Scanner

Answer one question honestly: is this niche worth entering, and if so, where's the opening? A good scan separates a genuinely fresh gap from a graveyard where a handful of established shops already own every search.

Every tool here is **read-only** (`search_*` / `get_*`). No confirmation gate applies.

## The core honesty caveat

Etsy gives **no search volume**, no sales per listing and no ad data. Result counts, favorites, recent reviews and newcomer success are
public signals used as heuristics. Say this in the report. Owner data (Etsy Stats) is optional and never blocks.

## Workflow

All pulling and counting is done by the research script, following `../etsy-keyword-research/SKILL.md` (the only research procedure;
never route raw search results through the model).

1. `node scripts/keyword-research.mjs start --seeds "<niche term>|<variant>" --type "<niche>" [--reject "<other products>"]`
2. `node scripts/keyword-research.mjs expand <folder> --terms "<variations>" --adjacent "<up to 6 synonym or audience terms>"`
3. Read from its output: result count, difficulty, demand, new reviews on the leaders, newcomers with favorites, shop concentration
   (share of the 5 biggest shops), like-for-like price band, and the winners' offer (images, video, variations, personalization).

There is no trending endpoint. Momentum can only be read from new reviews in 90 days, rising newer listings, and, if an older pull
exists in the keyword bank, how counts and top listings changed since then. With one pull, say "momentum unknown".

## Reading saturation

- **Fragmented** (many shops, low top-5 share, newcomers collecting favorites): enterable.
- **Shop-dominated** (few shops hold a large share, leaders with high shop sales, no newcomers): hard head-on; find a flank (sub-niche,
  price tier, format).
- **Thin** (few results): a gap or no demand. Without recent reviews or favorites, say it cannot be told apart.

## Report structure

1. **Niche snapshot:** the script's tables unchanged, price band, concentration, and the heuristics warning.
2. **Title and tag patterns:** from the script (`keyword-stats.mjs <folder> --md` for structure). Save the tags per
   `../_shared/tags-database-guide.md`.
3. **Verdict:** fragmented, shop-dominated or thin, with the numbers behind it.
4. **Gap opportunities:** 2-4, each tied to something observed and screened for brand names.
5. **Bottom line:** enter or skip, and through which gap. A clear "skip" is a good answer.
