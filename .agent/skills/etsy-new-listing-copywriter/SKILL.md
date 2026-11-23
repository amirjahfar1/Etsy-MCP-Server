---
name: etsy-new-listing-copywriter
description: "Writes launch-ready title, 13 tags, and description for a BRAND-NEW Etsy product that doesn't have a listing yet — copy-paste-ready text, produced through a mandatory research-first flow. Triggers: help me create a new Etsy listing | write tags for this new item."
---

## When to use (full trigger description, loaded with the skill)

Writes launch-ready title, 13 tags, and description for a BRAND-NEW Etsy product that doesn't have a listing yet — copy-paste-ready text, produced through a mandatory research-first flow (read what's actually ranking for the target keyword, and the shop's own best-sellers if this extends an existing line) before any copy is generated. Trigger this whenever the user says things like "I'm about to list a new product, write the title/tags/description", "help me create a new Etsy listing", "give me a meta title and description for my new [product]", "write tags for this new item", "I'm launching a new product, what should the listing copy be", or describes a new product and wants the SEO copy for it. Use this — not etsy-optimize-listing — when the product does NOT already have a listing on Etsy; use etsy-optimize-listing instead when a listing already exists and needs rewriting; and when the creation flow also needs variants (sizes/colors), image uploads, or a digital deliverable file attached, use etsy-create-listing — the fuller end-to-end creation skill that reuses this skill's research and copy phases — while this skill alone remains right for just the copy text or a simple no-variant draft. Never skip straight to generating copy on a bare one-line request — this skill's whole value is doing the keyword/competitor research first. Every draft is checked against the same field/style rules etsy-listing-qa-check enforces before it's shown, and any created draft should get an independent etsy-listing-qa-check pass afterward; for deeper keyword coverage than this skill's own quick research pass, etsy-keyword-research is the heavier dedicated pre-step to run first.

# Etsy New Listing Copywriter — Research First, Then Write

This skill produces launch-ready copy — title, 13 tags, and description — for a
product that **does not exist on Etsy yet**. That's what separates it from
`etsy-audit-listing` and `etsy-optimize-listing`, which work on live listings:
here there is no existing listing to critique, so the deliverable is
copy-paste-ready text the seller drops into the listing form (or, only on
explicit request and after confirmation, a draft created via
`create_draft_listing`).

The non-negotiable shape of this skill is **research → generate, in that
order**. A seller's instinct is to ask "give me a title for my new mug" and get
one back in five seconds. Resist that instinct, even when the user pushes for
speed. Copy written without research is written against *general SEO theory*,
and general theory produces the same title every AI tool on the internet
produces — which means it competes head-on with thousands of identically
generic listings and ranks behind all of the established ones. Copy written
*after* research is grounded in two things theory can't give you: the exact
keyword phrases Etsy's search is rewarding **in this niche, right now** (read
off the listings actually ranking), and — when the product extends an existing
line — the phrasing and voice that **this shop's own buyers already respond
to**. Ten minutes of research is the difference between copy that sounds
plausible and copy that has a reason to exist.

Every tool below accepts an optional `account` argument; pass it if the user
names a specific shop, otherwise the default account is used.

**Field rules live in `../_shared/etsy-seo-standards.md`.** Read it if any
limit below feels uncertain — it is the single source of truth shared across
all etsy-* skills, so a correction there propagates everywhere. The hard
constraints are also restated inline in Phase 2 at the exact point each field
is drafted, because a constraint mentioned once at the top and forgotten by
the time the tags are written is how invalid drafts happen. If a field name or
limit is still unclear, confirm it via the read-only `etsy-docs` MCP
(`get_endpoint`, `search_etsy_api`) — never guess in a payload.

## Safety — this skill's default output is text, not a write

→ `parts/01-safety-this-skill-s-default-output-is-te.md` (3 KB): read this part when you reach this section.

## Mandatory gates (single checklist — do not restate rules here)

Run every gate in `../_shared/listing-gates.md` that applies to this flow, in order A → B → C → D → E: shop-DNA read,
`sources` hard-block, trademark screen, photo verification, jewelry style-match, **rank-first title**
(`../_shared/rank-first-title-guide.md`), Copy QA Gate, **DELIVERY TIME FRAME** block, table-confirmed write,
listings-record / tags-bank / registry bookkeeping, final verification. The steps below add flow-specific detail only;
they never override a gate. If this file ever disagrees with that checklist or CLAUDE.md, the checklist wins — report the
contradiction to the user instead of choosing silently.

## Phase 1 — RESEARCH

→ `parts/02-step-0-get-the-product-brief-ask-don-t-a.md` (5 KB) covers: Step 0 — Get the product brief (ask, don't assume); Step 0b — Collect the operational fields early, not at confi; Step 1 — Form the keyword hypothesis, then confirm how to be

→ `parts/03-step-2-external-benchmark-read-what-s-ac.md` (6 KB) covers: Step 2 — External benchmark: read what's actually ranking

→ `parts/04-step-2b-decide-the-tag-set-together-befo.md` (2 KB) covers: Step 2b — Decide the tag set together before writing anythin; Step 3 — Internal benchmark: the shop's own voice and winner; Step 4 — Synthesize before writing anything

## Phase 2 — GENERATION

Everything here is drafted against Phase 1's findings, with the field rules
enforced *at the point of writing*, not remembered from the top of the file.

→ `parts/05-title.md` (5 KB) covers: Title; Tags — all 13, no exceptions, no near-duplicates; Description

→ `parts/06-materials-styles-bonus-fields-cheap-to-i.md` (2 KB) covers: Materials & Styles (bonus fields, cheap to include); Pre-flight validation (run before presenting, every time)

## Report structure

Always output in exactly this format:

```
# New Listing Copy — <product name>

## Research summary
**Target keyword(s):** <phrases, and why — from Step 2>
**What's ranking now:** <title/tag patterns observed in the top 10-15>
**Average price:** <$X across the sample>
**Average shipping:** <$X across the sample, or "mostly free shipping" / "not visible on N of the sample">
**Landed price band:** <range, with sale-price caveat>
**Suggested price for this listing:** <concrete number or tight range, with the one-line reasoning>
**The gap this listing aims at:** <underexploited angle>
**Shop voice basis:** <internal winners used, or "skipped — fewer than 3
qualifying winners / new product direction; external benchmark only">

## Copy rationale
<3-5 bullets tracing the title/tag/description choices to research findings>

---
COPY-PASTE BLOCKS
---

## TITLE  (<n>/140 chars)
```
<title text>
```

## TAGS  (13/13 — paste into the tag field one at a time)
```
<tag 1>
<tag 2>
...
<tag 13>
```
(each shown with its character count in the rationale above if any is near 20)

## DESCRIPTION  (<n> words — first 160 chars are the search snippet)
```
<full description text>
```

## MATERIALS / STYLES (optional fields)
```
materials: <...>
styles: <...>
```

## Want me to create this as a draft listing?
I can create this directly as an unpublished draft via create_draft_listing
— I'll need at least one real image file path from you first (this shop
never creates a draft with zero images). If you want that, I'll first show
you the complete payload — every field exactly as it will be sent — and
wait for your explicit confirmation before calling anything. Otherwise, the
blocks above are ready to paste into Etsy's listing form. After a confirmed
create, I'll offer to run etsy-listing-qa-check against the new draft as an
independent rules check.

## Honest limits
<the blind-spots paragraph below, adapted to this run>
```

## Blind spots — state these plainly, never paper over them

- The Etsy API exposes **no search-volume, click-through, conversion data, or
  historical traffic trend**. It does return each benchmark listing's
  current cumulative `num_favorers` and a daily-tabulated `views` count
  (active listings only) — Phase 1's Step 2 now uses these as a
  demand-weighting signal on the sample, but they're a snapshot, not a
  trend line, and still say nothing about *this* new listing's own future
  performance. This copy is a **well-grounded hypothesis, not a ranking
  guarantee** — new listings also compete on factors no copy can control
  (listing age, review history, conversion track record, photo quality).
- Photos are likely the single biggest conversion lever. This system **can**
  upload them (`upload_listing_image`/`upload_listing_video`, if the owner
  has files ready locally) but still **can't evaluate** them — judging
  quality, lighting, or composition is entirely on the seller, and worth
  saying out loud rather than letting great copy imply a finished listing.
- Competitor prices observed in research may be temporary sale prices the
  API can't distinguish from list price.
- Right after a draft is created, run **etsy-listing-qa-check** against it as
  an independent confirmation — it re-checks the live listing against the
  exact same field/style rules this copy was drafted against, catching
  anything a last-minute user tweak might have broken.
- The honest instruction to leave the user with: **treat the first 30 days
  as the experiment.** Watch actual sales (favorites/views can only be
  checked manually in Etsy's own seller dashboard — this system has no API
  access to that data); if the listing isn't moving, come back and run
  `etsy-optimize-listing` against it — by then it
  will be a live listing with its own data, which is exactly what that
  sibling skill is for.
