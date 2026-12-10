---
name: etsy-copy-listing
description: "Clones an existing Etsy listing (yours or any other shop's — a \"winning listing\") into a brand-new draft on a connected account: variation structure and every image are copied 100% as-is. Triggers: winning listing | copy this listing | clone this listing | copy [url] to my shop."
---

> **"Publish" or "draft" this listing ID?** That is `etsy-publish-by-id`: it asks same or research first. Come here only for what it does not cover.

## When to use (full trigger description, loaded with the skill)

Clones an existing Etsy listing (yours or any other shop's — a "winning listing") into a brand-new draft on a connected account: variation structure and every image are copied 100% as-is (images are a deliberate placeholder — the user swaps in their own photos later, before/while making it public; a clothing/apparel clone additionally requires a size-chart image in the gallery). Price is never inherited — the user is always asked what to charge. Shipping/processing always follows `../_shared/shipping-rule.md`, confirmed with the user, not copied from the source. Category (`taxonomy_id`) is always confirmed too — the source's existing category is shown and the user picks reuse-it or a different one, never silently carried over. Whether the listing is personalized at all is always explicitly confirmed based on what the product actually looks like, independent of whatever personalization state the source listing happens to have. Title, tags, and description are NOT cloned verbatim — research runs first, seeded from the source listing's own tags, with the best-performing researched keywords woven into a well-optimized meta title and description, and the draft is created once with that research-backed, QA-gated copy from the start rather than a placeholder that gets rewritten after the fact. Trigger this whenever the user gives a listing ID or URL and says things like "copy this listing", "clone this listing", "copy [url] to my shop", "copy is listing ko [account] pe copy karo", "duplicate this Etsy listing", "yeh winning listing copy karo", or names a specific listing and asks to replicate it as a starting point for a new draft. Use this — not etsy-create-listing directly — whenever the source of truth is an EXISTING Etsy listing rather than a supplier/dropship URL or a from-scratch product brief; this skill reuses etsy-create-listing's operational steps (shipping/processing profile, update_listing_inventory, personalization, image upload, listings-record sync) but sources variations/images from the cloned listing and title/tags/description/price/shipping/category/personalization from fresh research or explicit user confirmation instead.

> **Want the listing copied exactly as it is, with no rewriting and no questions?** Use `etsy-clone-exact` instead. This skill (copy-listing) researches and rewrites the copy and re-asks price, shipping and personalization.

# Etsy Copy Listing — Clone the Structure, Research the Copy, Build Once

This skill exists for a specific, explicit strategy: take a proven/"winning"
listing (yours or anyone else's), clone its variation structure and every
image as-is (100% unedited), but research and write an original
title/tags/description **before** the draft is created, so the draft
exists exactly once with its real, optimized copy already in place — never
a placeholder that needs a follow-up rewrite. Price is never inherited from
the source — the user is always asked what to charge — and
shipping/processing always follows `../_shared/shipping-rule.md`
rather than copied. **Category and personalization are always explicitly
confirmed too**, never silently carried over from the source: the source's
current category is shown and the user picks reuse-it-or-change-it, and
whether the listing is personalized at all is decided fresh each run based
on what the product looks like, not just whatever state the source
happened to be in. Images stay as the source listing's own photos for now
(a clothing/apparel clone additionally requires a size-chart image in the
gallery); the user swaps the product photos in on their own timeline,
separately from this skill's job. It reuses
`../etsy-create-listing/SKILL.md`'s operational machinery (shipping,
variations, personalization, images, listings-record sync) rather than
reimplementing any of it — read that file's Steps 3-8 for the exact
mechanics referenced below.

## Standing rule — variation structure clones verbatim; price, shipping, category, and personalization never do; images clone 100% as-is; copy is always researched

→ `parts/01-standing-rule-variation-structure-clones.md` (3 KB): read this part when you reach this section.

## Standing rule — flag the image-copyright reality once, plainly, every run

Cloned images are the **source listing's own product photos** — a
different, more direct risk than a supplier's mockup gallery (which a
supplier like Merchize *wants* sellers to reuse): if the source is another
seller's listing, these are that seller's own copyrighted photos. State
plainly in the final summary of every run that the images are a temporary
placeholder copied from the source listing and should be replaced with the
user's own photos before/while making the listing public — this is the
user's own explicit stated plan for this workflow, so it's a disclosure,
not a blocking question, but it must appear every time, not just be assumed
understood after the first run.

## Mandatory gates (single checklist — do not restate rules here)

Run every gate in `../_shared/listing-gates.md` that applies to this flow, in order A → B → C → D → E: shop-DNA read,
`sources` hard-block, trademark screen, photo verification, jewelry style-match, **keyword research and title**
(title rule in `../_shared/etsy-seo-standards.md`), `listing-lint.mjs`, Copy QA Gate, **DELIVERY TIME FRAME** block, table-confirmed write,
listings-record / tags-bank / registry bookkeeping, final verification. The steps below add flow-specific detail only;
they never override a gate. If this file ever disagrees with that checklist or CLAUDE.md, the checklist wins — report the
contradiction to the user instead of choosing silently.

## Workflow

→ `parts/02-step-0-resolve-the-source-listing-and-ta.md` (6 KB) covers: Step 0 — Resolve the source listing and target account; Step 1 — Read the entire source listing (read-only, no confi; Step 2 — Tag-seeded research, BEFORE the draft exists

→ `parts/03-step-3-category-price-shipping-processin.md` (6 KB) covers: Step 3 — Category, price, shipping (shipping-rule.md), pe; Step 4 — Build the draft (one shot, real copy from the start

→ `parts/04-step-5-final-summary.md` (1 KB) covers: Step 5 — Final summary
