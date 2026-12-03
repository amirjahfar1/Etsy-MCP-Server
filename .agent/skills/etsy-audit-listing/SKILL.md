---
name: etsy-audit-listing
description: "Deep-dive audit of ONE listing: field scores plus a keyword evidence pass (where it ranks per tag, live listings per keyword, replacement keywords, optimized title/tags/description). Triggers: audit this listing | review listing <id or url> | what's wrong with listing X | why isn't this listing selling | research keyword X for this listing."
---

## When to use (full trigger description, loaded with the skill)

Deep-dive audit of ONE specific listing against Etsy SEO and conversion best practices, scoring each field and returning concrete, per-field optimization suggestions (not just critique) — plus the top 5 highest-leverage fixes. Optionally accepts extra reference listings named by the user (the shop's own other listings, or a competitor's) to ground suggestions in a real comparison instead of generic best-practice. Trigger this whenever the user asks to "audit this listing", "review listing <id or url>", "what's wrong with listing X", "why isn't this listing selling", "check this one listing", "audit this listing and also check listings Y and Z", or points at a single item by id/URL and wants a thorough critique. Use this — not etsy-audit-listings (plural) — when exactly one listing is named as the target. It diagnoses and suggests; it edits only after an explicit, table-confirmed yes (K5). Since 2026-11-26 every audit also runs the **keyword evidence audit** below: it reads the images, checks every current tag against live Etsy results (own rank in the top 40, live listings per keyword, strength of the leaders), researches replacement keywords (and any keyword the owner names) and proposes an optimized title, 13 tags and description built from that evidence.

# Etsy Single-Listing Deep Audit

This is the specialist exam for one listing: a field-by-field critique of everything that drives its search ranking and conversion, ending in a score, a concrete optimization suggestion for every field, and a short list of the highest-leverage fixes. The audit itself is **read-only**; any change to the listing happens only in the confirmed K5 step.

Every tool accepts an optional `account` argument; pass it if the user names a specific shop, otherwise the default is used.

Read `../_shared/etsy-seo-standards.md` if unsure of a field limit or blind spot — it's shared across all five audit/optimize/QA skills (including etsy-listing-qa-check) so the rules stay consistent.

## Why field-by-field, and why suggestions not just critique

A listing that isn't selling usually has more than one thing wrong, and the owner can only see the one that bothers them. Grading title, tags, description, price, images, and attributes separately forces a complete picture and prevents "fix the title, ship it, still doesn't sell". The score-out-of-10 gives a quick before/after handle for later. And a critique that only says "tags are weak" isn't actionable — every finding below must end in a concrete "do this" suggestion, not just a diagnosis, so the owner can act on the report without a follow-up question.

## Workflow

All calls are read-only, so no confirmation is needed.

1. **`get_listing_details`** — the core call, on the target listing. Pulls title, description, tags, price, image count/order, attributes, and shipping profile in one shot.
2. **`get_reviews_by_listing`** — this listing's review signal: rating average, count, and any recurring complaint. Low or absent reviews are themselves a conversion factor.
3. **`get_listing_properties`** — attribute completeness, if `get_listing_details` doesn't already give you the full attribute picture.
4. **Reference listings, only if the user named any** — see the next section.

If any field name is unclear on an endpoint, confirm via the read-only `etsy-docs` MCP (`get_endpoint`, `search_etsy_api`) rather than guessing.

## Reference listings (optional) — audit with a real comparison in hand

The user can name extra listings alongside the target to use as a comparison while auditing — their own other listings ("audit listing #123, also check #456 and #789") or a competitor's. When they do:

- Pull `get_listing_details` on each named reference listing (batch with `get_listings_by_ids` if they're all in the same shop). This is a **light pull, not a second full audit** — running the whole scored deep-audit workflow on each reference listing is out of scope here and wasteful; just read their title structure, tag list, and landed price (price + primary domestic shipping) as comparison material.
- Every suggestion in the critique below should then say, where relevant, what the reference listings do differently — "reference listing #456 uses 'boho wall decor' in an open tag slot, this listing doesn't have it" is a concrete, gradeable suggestion; "add more descriptive tags" is not.
- If the user does **not** name any reference listings, suggestions are grounded in the shared standards file's rules alone — say so plainly rather than implying a comparison happened.
- **Don't go looking for reference listings on your own.** Proactively researching the shop's best-sellers is `etsy-optimize-listing`'s job — this skill only uses reference listings the user explicitly names. The keyword evidence audit below is different: it reads the **top 40 search results for each of this listing's tags and candidate keywords** (not whole competitor listings) and that is always in scope.
- If reference listings were named, after presenting the "Reference listings used" report section, automatically save these reference listings' tags to the tags database — no need to ask — see `../_shared/tags-database-guide.md` for the schema and save workflow.

**Method (mandatory, owner instruction 2026-12-03): read `../_shared/audit-framework.md` first.** It sets the order, performance numbers, featured image comparison, the 100-point score, the findings table and the keyword keep-or-research rule.

## Step 0 — is it even sellable?

Before critiquing any SEO or copy, check `state` and `quantity` on the listing. If it isn't `active` or has `quantity` of 0, say so immediately and prominently — no amount of title/tag polish matters if the listing can't actually be bought right now. Fix this first, then continue the rest of the audit for when it's back on sale.

## What to critique, field by field — critique AND a concrete suggestion for each

→ `parts/01-what-to-critique-field-by-field-critique.md` (4 KB): read this part when you reach this section.

## Keyword evidence audit — runs on every audit, after the field-by-field pass

→ `parts/02-keyword-evidence-audit.md` (K1-K6): read this part now. Order: K1 read the images and know the product, K2 per-tag report card (`node scripts/tag-audit.mjs`), K3 replacement keywords (incl. any keyword the owner named), K4 title + 13 tags + description built together, K5 table-confirmed write and bookkeeping, K6 honest limits. The Tags and Title scores above are then set from the K2 numbers, not from the look of the tags.

## Scoring

Out of 100, exactly as `../_shared/audit-framework.md` section C. State points lost per area.

## Blind spots to state

The API gives lifetime views and favorites and the shop's sales, but no impressions, clicks, search terms or Ads data (only the owner's Etsy Stats has them). Image judgments are visual opinion. Competitor prices may be sale prices.

## Report structure

Always output in exactly this format:

```
# Listing Audit — "<title>" (id <listing_id>)

## Sellable right now?
<state/quantity check — flag immediately if not active or out of stock>

## Reference listings used
<list any user-named reference listings and a one-line pattern from each,
or "None — suggestions below are grounded in the shop's own standards file
only" if none were given>

## Performance — <pts>/10
<framework A table, Stats data if given, problem type: not found / found but not liked / liked but not bought / too early>

## Title — <pts>/15
## Tags — <pts>/25
## Description — <pts>/15
## Featured image, gallery, video — <pts>/20
<competitor image comparison table and verdict>
## Price — <pts>/5
## Attributes, category, variations — <pts>/5
(each section: critique and an exact suggestion)

## Product read from the images (K1)
<what the product really is, buyer, occasion; any claim the photo contradicts>

## Keyword evidence (K2) — paste the `tag-audit.mjs` table
<per tag: Etsy listings, own rank, top-10 strength, demand proxy, opportunity; verdict Keep / Keep low priority / Replace / Rewrite>

## Replacement keywords (K3)
<candidates with the same numbers, the best picks and why; owner-named keywords included>

## Proposed title, 13 tags, description (K4/K5)
<`| Field | Old Value | New Value |` table + added/removed tag table; waits for the owner's yes>

## Variations, personalization & category fit
<flag if missing variants/personalization competitors have, or category looks mismatched>
**Suggestion:** <what to add or correct>

## Review signal — <pts>/5
<rating, count, themes, suggestion>

## Overall score: <N>/100
<verdict>

## Findings
<framework D table, F1..>

## Keyword path
<keep and replace, or new full research, and why>

## Top 5 optimization suggestions
1. <most impactful, specific and actionable — grounded in a reference listing if one was given>
2. ...
```

## Next step

This skill diagnoses and proposes. It calls `update_listing` only after the owner approves the K5 table (standing confirm-before-write rule), never on its own. For the wider competitive pass point the user to:
- **etsy-optimize-listing** — to fix what the findings table shows: it starts from this audit, settles keywords, and presents a confirm-before-write diff.
- **etsy-listing-qa-check** — for a fast, purely mechanical rules-compliance recheck of this same listing after any fix is applied (or standalone, if the user just wants a rules pass/fail rather than the fuller strategic critique this skill gives).
