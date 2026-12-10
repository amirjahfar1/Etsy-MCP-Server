<!-- part of SKILL.md; parent keeps the index -->
### Step 3b — Completeness Gate check (mandatory, before any write)

Before showing the Step 4 confirmation payload, walk the full **Listing
Completeness Gate** checklist in `../_shared/etsy-seo-standards.md` against
everything collected so far and confirm every required item for this
listing's type (physical/digital/personalizable) is actually in hand — not
merely discussed or planned. If anything required is still missing (an
image, `taxonomy_id`, `shipping_profile_id`/`readiness_state_id` for a
physical listing, a deliverable file path for a digital one, etc.), **stop
here and go get it from the user** — do not proceed to Step 4 with a gap and
a plan to patch it in afterward. State plainly which items were checked and
confirmed present before moving on.

### Step 4 — Create the draft (confirmed write #1)

Generate the footer (`node scripts/delivery-footer.mjs`, physical only), save the draft as JSON and run `node scripts/listing-lint.mjs` on it. Prepare attributes: save `get_taxonomy_properties`, propose values only from photo or spec in a values file, run `node scripts/attributes-plan.mjs --properties <saved> --values <file>`.

Show the **complete `create_draft_listing` payload** — every field exactly as
it will be sent (see Report structure) — re-run the Copy QA Gate one final
time against the title/tags/description going into it, then stop and wait for
an explicit "yes / haan / confirm". After the call succeeds, fetch the new
listing back with `get_listing` and echo the created `listing_id`, its URL,
and the actual field values that landed — not just "success". **Then write
the listings-record file** per
`../_shared/listings-record-guide.md` (path given there) — this is mandatory, not an ask, for
every listing this skill creates.

### Step 4a — Attributes (approved in the create table)

Call `update_listing_property` for each row the plan printed (`listing_id`, `property_id`, `value_ids`, `values`, `scale_id`). Then save `get_listing_properties` and run `node scripts/attributes-plan.mjs --verify <saved> --record <record.json> --values <file>`: it records them and lists anything that did not land. A failed attribute is reported (not tested live yet: diagnose with `etsy-docs`), and never stops the listing.

### Step 4b — Personalization (only if the product takes buyer customization)

**Ground the field set in research, not guesswork.** If Phase 1's research
ran (`etsy-new-listing-copywriter`'s Step 2), it already tallied what
competitor listings actually ask buyers to submit for this product type
(name/text, font, color, initials, photo upload, number of lines, etc.) —
use that tally as the starting proposal for this listing's
`personalization_questions`. Cross-check it against Step 3's supplier
capability check (can the supplier actually take that field through to
production, or does the shop have to hand-build the artwork from a
template?) before finalizing. Present the proposed field list to the user
for confirm/adjust — never invent fields from scratch when live competitor
data and the supplier's own product page already show what's expected. If
research was skipped for this listing, ask the user directly what a buyer
needs to submit for the item to be made correctly.

If the product needs a buyer-facing customization box (a name, initials, text,
photo, or similar entered at checkout — common for any "custom"/"personalized"
listing), this is **not** part of `create_draft_listing` — Etsy deprecated the
old `is_personalizable`/`personalization_is_required`/
`personalization_char_count_max`/`personalization_instructions` fields on
`createDraftListing`/`updateListing` (removal date April 9, 2026, confirmed
via `etsy-docs`). Use the dedicated **`update_listing_personalization`** tool
instead, as its own separately-confirmed write right after the draft exists.

**The real request body is NOT a flat `is_personalizable`/`personalization_*`
shape** — `etsy-docs`'s `get_endpoint` misleadingly describes it that way, but
calling it with those fields fails live with `"Error: Missing input
parameter: [personalization_questions]"`. Confirmed correct shape (via
`etsy-docs`'s `get_schema` for `...ListingPersonalization` and the
`tutorials/personalization/multiple-and-new-question-type-support-examples`
guide):

- Body is `personalization_questions`: an array of question objects, each
  `{question_text, instructions, question_type, required,
  max_allowed_characters, max_allowed_files, options}`.
  - `question_type` — `text_input` for a name/text box (the common case for
    "custom"/"personalized" products), `dropdown` (needs `options: [{label}]`),
    `unlabeled_upload`/`labeled_upload` for photo uploads. **`labeled_upload`
    requires an `options` array** — one `{label}` per upload slot (e.g.
    "Front"/"Back", or "Dad"/"Mom"/"Children"), and `max_allowed_files` must
    equal the number of labels — confirmed live via `"Request failed with
    status code 400"` when `labeled_upload` was sent with no `options`. For a
    single generic photo/file field (the common case — "upload your photo"),
    use **`unlabeled_upload`** instead, which needs no `options` at all.
  - `required` — ask the user whether the buyer must fill it in to check out.
    `required: false` works fine (an earlier note in this project's docs
    claiming otherwise was wrong and has been corrected).
  - `instructions` — the prompt text shown to the buyer (e.g. "Enter the name
    or text you want embroidered").
  - `max_allowed_characters` — a reasonable limit for `text_input` (e.g.
    30-50 for a name/short phrase); ask if unsure.
- This call **fully replaces** all personalization on the listing — when
  adding to or editing existing questions, first call `get_listing_personalization`
  and include each existing question's `question_id` in the array, or that
  question is deleted.
- The endpoint also requires the query param
  `?supports_multiple_personalization_questions=true` — already baked into
  the `update_listing_personalization` tool's path in `index.ts`, nothing to
  add manually; omitting it on a raw call 409s.
- **A fresh listing's first-ever multi-question submission can 400 opaquely.**
  Confirmed live: posting 2-3 brand-new questions at once (none carrying a
  `question_id` yet) failed with `"Request failed with status code 400"` and
  no error detail, while the identical questions succeeded when added one at
  a time. The `update_listing_personalization` tool now **handles this
  automatically** (tries the full batch first, falls back to incremental
  one-at-a-time submission on failure) — build and show the full intended
  question list as normal, no need to manually split the call.

Show the constructed `personalization_questions` payload, get explicit
confirmation, then call it. Skip this step entirely for a non-personalizable
product.
