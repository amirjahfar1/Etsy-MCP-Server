# Measuring whether a listing change worked

Signals available: each active listing's cumulative **`views`** and **`num_favorers`**, daily snapshots in
`data/metrics/<account>/<date>.json` (`scripts/snapshot.mjs`), and order lines in `data/metrics/<account>/sales.jsonl`
(`scripts/pull-sales.mjs`, no buyer data). Views are directional (they can read 0 for reasons unrelated to traffic). There is no
conversion, search-term or Ads API. `scripts/weekly-review.mjs` applies the protocol below to every logged change.

Session start: `node scripts/snapshot.mjs --auto` and `node scripts/pull-sales.mjs --auto` (once a day, silent unless something needs
saying, never fail a session).

## Protocol

1. **Log every change.** Whenever a title, tags, price or primary image changes (any skill, any ad-hoc edit), append one line to
   `data/metrics/<account>-changes.jsonl`: `{"date","listing_id","fields":["title","tags"],"old_hash","new_hash","experiment_id","arm"}`
   (`arm` = `changed` or `control`). The weekly snapshot also stores `title_hash` / `tags_hash`, so an edit that was never logged still
   shows up as a hash change and must be reconciled.
2. **Snapshot daily** (automatic at session start) and read once a week: `node scripts/weekly-review.mjs`. A day without a session has
   no snapshot; comparisons use the nearest earlier date.
3. **Change in cohorts, never all at once.** Pair comparable listings (same product type, similar age and views), put half in the changed
   arm and half in an unchanged control arm (alternate by current views rank). Holidays and Etsy-wide traffic move both arms equally.
4. **Wait at least 14 days** after a change before reading anything (re-indexing, weekly noise); judge at **28 days**.
5. **Signal:** views/day over the 28 days after vs the 28 days before, as a ratio per arm. A change "worked" only if the changed arm's
   median ratio is **>=1.5x** the control arm's **and** the changed arm gained **>=10 absolute views**. A favorite on a 0-favorite
   listing is noted but is not proof. A sale (receipt) overrides everything.
6. **Report honestly.** With 3-8 listings per arm this is directional evidence. Repeat a winning change on a second cohort before
   writing it into a rule. Record each result under its `experiment_id` in `data/metrics/experiments.json` (hypothesis, arms, dates, ratios, verdict).

## Optional owner numbers
Nothing here is required and nothing is blocked without it; do not ask again if it is not given. If the owner shares an Etsy Stats or
Ads screenshot, append one line to `data/metrics/<account>/stats.jsonl` with only what is visible, for example
`{"date":"2026-12-11","period":"30d","visits":0,"orders":0,"ads_spend":0,"ads_revenue":0,"search_terms":[]}`. The weekly review shows the last line.

## Promotions and ads (Shop Manager, owner only)
The public API cannot create sales or coupons or control Ads. This is a checklist for the owner, offered when useful, never nagged:

| Action in Shop Manager | When it is worth doing |
|---|---|
| Abandoned-cart and favorited-item offers | once per shop, then leave on |
| Thank-you coupon for past buyers | once per shop |
| Sale event with an end date | around a gift season; check the margin first if unit costs exist |
| Etsy Ads: small daily budget on a few proven listings | after those listings have views and a clean audit; stop if spend per sale exceeds the margin |
| Offsite Ads setting | check whether the shop can opt out, and decide |
| Social or Pinterest posts of listing photos | any time |

Log every action the owner reports, so it can be judged:
`node scripts/weekly-review.mjs --account <a> --log "10% sale 12-15 to 12-22" [--listing <id>]`. The review compares units sold in the
same number of days before and after (from 14 days on). Overlapping actions cannot be separated; say so.

## Experiments queued by the 2026-10-21 research (proposals only; each one edits live listings and needs its own table-confirmed write)

| id | Hypothesis | Arms | Label |
|---|---|---|---|
| E1 | Tags with market evidence beat invented long-tail tags | retag 7 of the shop's newest 15 listings to the slot model; keep 8 | causal-likely mechanism, effect size unknown |
| E2 | Adding the exact head term as a tag raises views | add it to 4 older listings that lack it; keep 4 | correlational so far |
| E3 | ~~Shorter titles lose nothing~~ | **Withdrawn 2026-10-21**: the owner decided to use the full title length. Re-open only if the owner asks. | n/a |
| E4 | ~~Raise under-p25 prices~~ | **Withdrawn 2026-10-21**: pricing is the owner's decision; the system does not propose price experiments. | n/a |

Nothing in this file authorises changing a live listing; it only defines how to judge a change once the owner has approved it.
