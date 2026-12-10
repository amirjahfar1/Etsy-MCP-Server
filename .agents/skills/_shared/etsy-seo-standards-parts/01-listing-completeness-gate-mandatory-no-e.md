<!-- part of etsy-seo-standards.md; parent keeps the index -->
## Listing Completeness Gate — mandatory, no exceptions

**A listing is never created, and a draft is never handed off as "done," until every
field in this checklist is actually collected/set — not just planned or promised for
later.** This is the single source of truth for "what does a complete listing need";
`etsy-create-listing` enforces it as a hard block before `create_draft_listing`, and
`etsy-listing-qa-check` re-checks it against every existing draft/active listing (drafts
built before this gate existed, or edited outside this system, are exactly the gap that
re-check covers). If any required item below is missing, **do not call
`create_draft_listing`** — stop and get the missing item from the user first. "The user
can add it later" is not an exception; get it now or don't create the listing yet.

**Required on every listing, physical or digital:**
- `title` — non-empty, ≤140 chars.
- `description` — non-empty.
- `price` — a real number > 0 (the exact price the user confirmed, not a placeholder).
- `quantity` — set (999 by the shop's own default rule, but must be explicitly sent).
- `who_made`, `when_made` — both set, never left to default.
- `taxonomy_id` — set to a real, looked-up category (`find_taxonomy` for a keyword search of Etsy's category tree), never guessed-and-skipped.
- `type` — explicitly `physical` / `download` / `both`, never left to the API default.
- **`sources` — at least one entry, confirmed by the user, before `create_draft_listing` is called (CLAUDE.md's sourcing standing rule, STRICT, 2026-08-04).** This applies to every listing regardless of origin — a named supplier (AliExpress/Merchize/Printify/etc., source = that supplier link) and a custom/in-house product (no supplier link, but still needs a plain-text source like "in-house DTG print") are both required to have an explicit source; "custom" is never itself a substitute for actually stating the source. A listing can have more than one source — capture all given at creation time, not just the first. Don't draft first and ask for the source afterward — get it before creating.
- **Exactly 13 tags** — every slot filled, none empty, none uppercase, none duplicate
  (see the Tags rules below).
- **At least 1 image uploaded.** A listing with zero images is incomplete — full stop.
  Do not create the draft first and "add images later" as the plan; collect at least
  one real image path from the user *before* the `create_draft_listing` confirmation.
  If the user genuinely has no image ready yet, pause the whole creation flow and come
  back once they do — don't create a photo-less draft "to hold the spot." This applies
  to every skill offering a draft-creation path, not just `etsy-create-listing` —
  `etsy-new-listing-copywriter`'s own create offer is bound by it too.
- **Image count/order — soft standard, not a hard block.** Target **8-10 images**;
  below 5, say so plainly in the final summary as a real conversion risk (buyers
  expect a full gallery, not a floor-only listing). Recommended order: hero/
  product-alone shot first (the thumbnail), **the size chart is always image
  rank 2 — immediately after the featured/hero shot — whenever a size chart
  exists for the product** (explicit user instruction, 2026-07-29; supersedes
  the earlier "ranked 2nd-3rd" guidance below it used to say). This applies to
  every product that has a size chart image available, not just clothing —
  don't bury it further down the gallery or leave it near the end. Lifestyle/
  context shots come after the size chart, then detail/scale shots, and a
  personalization example last for personalized items. This is a quality flag,
  not a `create_draft_listing` blocker — don't hold up a listing over image
  count the way a missing image entirely blocks it.

**Required additionally for physical listings (`type: physical` or `both`):**
- `shipping_profile_id` — a real profile id from `get_shop_shipping_profiles` (or a
  freshly created one), never omitted.
- `readiness_state_id` — from `get_processing_profiles`; required by the API itself
  (`"A readiness_state_id is required for physical listings."` if omitted) and required
  on every `offerings` entry in the inventory record too.
- If the listing has real variants (size/color/etc.), the `update_listing_inventory`
  call must actually have been made — a variant product left on Etsy's auto-generated
  single-product default when the copy/title clearly describes multiple options is an
  incomplete listing, not a finished simple one.
- **Any clothing/apparel listing requires a size chart image uploaded to the
  gallery** before the listing is considered complete — regardless of supplier or
  source (AliExpress, Merchize, Printify, hand-made, or any other origin). Ask the
  user for it (the supplier's own chart, a screenshot, or an image link) and upload
  it like any other listing image; don't let a clothing listing reach
  `create_draft_listing` — or, for `etsy-copy-listing`, finish its image step —
  without one. If a size chart already exists among the product's own source images,
  that satisfies the requirement.
- **The standard "DELIVERY TIME FRAME" footer (see the dedicated section below) must be
  appended to the end of the description** — explicit user instruction, 2026-07-30,
  applies to every physical listing on every connected account, not just one shop.

**Required additionally for digital listings (`type: download` or `both`):**
- At least **1 file attached** via `upload_listing_file` — the actual buyer download.
  A digital listing with no file is not sellable; `get_all_listing_files` must return a
  non-empty result before the listing is considered complete.

**Required additionally when the product is personalizable** (a name, text, photo, or
size the buyer enters at checkout — anything the title/description implies as
"custom"/"personalized"/"add your name" etc.):
- `personalization_questions` set via `update_listing_personalization` — a listing that
  reads as customizable but has no personalization question configured means the buyer
  has no way to actually tell the shop what they want. `get_listing_personalization`
  must return at least one question.

**Must get an explicit answer (yes, a value, or an explicit skip) — never silently
omitted, even though these aren't hard `create_draft_listing` blockers:**
- **AI-generated artwork disclosure** — if the product's actual design/artwork (not
  the listing copy) was created using an AI tool, Etsy requires this be disclosed in
  the description (see `../_shared/etsy-ai-disclosure-guide.md`). Ask whenever the
  product's source material is AI-generated art; doesn't apply to Claude drafting the
  listing text itself.
- Category attributes — proposed from photo/spec and shown in the create table (gate C-attr); an attribute with no evidence stays empty.
- `materials` — get at least 1 real material for every physical listing (a genuine
  filtered-search field; a listing that skips it is quietly less discoverable).
- `styles` (physical, **create-time only** — `update_listing` has no `style`/`styles`
  field at all, so a skipped-now styles field is permanently lost, not deferred).
- `shop_section_id` — pick from `get_shop_sections`, or an explicit "no section."
- `return_policy_id` — pick from `get_shop_return_policies` (physical and digital
  alike).
- `item_weight`/`item_length`/`item_width`/`item_height` with units,
  `processing_min`/`processing_max`, a listing video — genuinely optional, but still
  worth asking about once rather than never raising them.
