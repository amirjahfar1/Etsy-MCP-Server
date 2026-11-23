<!-- part of SKILL.md; parent keeps the index -->
### Step 0a — Get the product's core name first

**Standing rule: before anything else, always ask for (or confirm) the
product's plain core name** — a short, concrete phrase for what it actually
is (e.g. "embroidered pillow case", "engraved dog tag", "SVG bundle of
sunflowers"). Don't proceed to physical/digital branching, template lookup,
or research on a bare source URL or a vague description alone — a clear core
name is what makes the rest of the flow (template matching, keyword
research, taxonomy lookup) targeted instead of guesswork. If the user already
stated it plainly in their request, just restate it back in passing to
confirm rather than asking cold; only pause and ask outright when it's
genuinely unclear what the product is.

**Brand/trademark screen — mandatory, same moment as the name check (standing
rule, 2026-08-06, explicit user instruction, see root `CLAUDE.md`).** The
instant the product's core name is known, check it (plus whatever source
URL/description came with it) for a franchise/show/game title, licensed
character name, sports team/league name, celebrity name, or third-party
brand/logo name — not a generic style word like "gothic" or "streetwear", a
literal branded/licensed name. If one is present, **stop here, before any
research or template lookup starts** — don't spend Step 0b-2's work on a
product that can't be listed. Tell the user plainly which term triggered it
and why: two abbas_etsy listings using "Avatar: The Last Airbender" in the
title (4542392204, 4542411318) got frozen by Etsy for exactly this, and
can't be un-frozen via the API. Full checklist and reasoning:
`../_shared/etsy-seo-standards.md`'s Copy QA Gate, item 10.

### Step 0b — Check for a reusable product template

Before anything else: if the user's request includes a source URL (a
supplier/dropship product page, e.g. Merchize) or names a product that sounds
like it may have been built before, check for a saved template per
`../_shared/product-templates-guide.md`. A match means Steps 1-3's
research/copy/taxonomy/materials/variant-structure/pricing work can be
skipped entirely and pulled straight from the template — **but every write
step (shipping/processing profile, `create_draft_listing`,
`update_listing_inventory`, each image upload) still happens fresh and still
needs its own confirmation**, since those are account-specific or otherwise
genuinely new for this run. Skip this step with no output if the request
clearly isn't sourced from a URL and doesn't name an existing product (a
plain "let's create a new mug listing" with no prior context needs no check).

### Step 1 — Physical or digital?

Ask whether the listing is **physical or digital**. If the user's description
already makes it obvious (e.g. "an SVG bundle" or "a ceramic mug"), state the
inference and confirm it in passing rather than asking cold — but if there is
any ambiguity, resolve it before anything else, because this answer drives the
`type` field, the shipping-profile requirement, and the digital-file step:

- **Physical** → `type: physical`, `shipping_profile_id` required, variations
  possible, no deliverable file.
- **Digital** → `type: download`, no shipping profile, a deliverable file must
  be uploaded after the draft exists.
- **Both** (sold physically AND as a download) → `type: both` — rare; needs
  the shipping profile AND the file.

### Step 1b — Single product, or does it have variants?

Right after settling physical/digital, ask whether this is a **single
product** or has **variants** (sizes, colors, styles, etc.) — before any
research starts, not later in Step 3. This early answer shapes what research
needs to cover (a variant product needs research on how competitors title/
tag *and price* across their own variants) and confirms up front whether
Step 5's `update_listing_inventory` step will run at all.

- **Single product** → no variant structure to plan; Step 5 is skipped
  later.
- **Has variants** → ask for the option sets now if the user already knows
  them (e.g. "Small / Medium / Large", "Red / Blue / Green") and whether
  price/quantity/SKU differs per option — a rough answer is fine here, it
  gets finalized against real API property/value IDs in Step 5. Flag Etsy's
  hard limit up front: **max 2 variation properties per listing**.

### Step 1c — Personalization: always confirm when the data suggests it

**Standing rule, universal — not just the Merchize/AliExpress-specific
checks in Step 3 below.** Look at whatever's actually in hand right now
(the product's core name from Step 0a, the user's own description, a
supplier source page if there is one) for any signal that a buyer
customizes this item at checkout — a name, initials, text, a photo, a
size/date, a monogram, "add your own X," etc. Whenever that signal is
present, **explicitly ask the user to confirm it's a personalized/
customizable product** — even when it seems obvious from the name (e.g.
"personalized dog tag," "custom name necklace") — and even when it seems
obviously *not* personalized. Never silently infer either way and carry
that guess forward unconfirmed. This confirmation is what:
- Decides whether Step 4b's `update_listing_personalization` runs at all.
- Feeds the `when_made: made_to_order` standing rule below for confirmed
  personalized items.
- Determines whether Step 3's supplier-capability check (can the artwork
  actually flow through to production, Merchize/AliExpress or otherwise)
  needs to happen at all.

If the user confirms it's personalized, ask what the buyer actually needs
to submit (name/text, photo, size, etc.) right here so Step 4b isn't
starting from scratch later — a rough answer is fine, it gets finalized
against research (if run) in Step 4b.
