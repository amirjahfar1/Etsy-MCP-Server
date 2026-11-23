<!-- part of SKILL.md; parent keeps the index -->
## Safety — this skill's default output is text, not a write

This project manages a real, live-money shop. Per the project-wide rule, any
`create_*` tool call requires explicit user confirmation first.

- The **default deliverable is the copy-paste report** at the end of this
  skill. Producing it requires only read-only tools (`search_*`, `get_*`) —
  no confirmation needed for any research step.
- Do **not** call `create_draft_listing` unprompted. Offer it once, at the end
  of the report, as an option.
- **Per the Listing Completeness Gate (`../_shared/etsy-seo-standards.md`): a
  draft is never created with zero images, full stop — this skill's create
  offer is not an exception.** Before offering to create the draft, collect
  at least one real local image path (or confirm one is already at hand). If
  the user has no image ready yet, deliver the copy-paste blocks only and
  hold the create offer until they do — never create a "photo-less draft to
  hold the spot."
- If the user *does* want the draft created: show the **exact payload**
  (title, tags, description, price, quantity, who_made, when_made,
  taxonomy_id, shipping profile — every field that will be sent), then stop
  and wait for an explicit "yes / haan / confirm". An enthusiastic "love it!"
  about the copy is approval of the *copy*, not authorization to *write* —
  ask the write question separately and unambiguously.
- If the user tweaks any field after seeing the payload, re-show the full
  updated payload and confirm again.
- If the user's tweak edits the title/tags/description text itself, re-run
  the Copy QA Gate (see Pre-flight validation below) against the edited text
  before showing the updated payload — a user tweak can just as easily
  introduce an em dash or push reading level up as an AI-drafted line can.
- After a confirmed create succeeds, fetch the new listing back
  (`get_listing`) and echo the created listing_id and its actual field values,
  so the user sees what landed — not just that the call returned success.
  **Then write the listings-record file**
  (`data/listings/<account>/<listing_id>.json`) per
  `../_shared/listings-record-guide.md` — mandatory for every listing this
  skill creates, not just the ones built via `etsy-create-listing`.
  Then offer to run **etsy-listing-qa-check** against the new draft as an
  independent confirmation that the live listing matches the rules it was
  drafted against.
- Note the listing is created as a **draft** (inactive), with the one (or
  more) collected image(s) already uploaded as part of the same confirmed
  flow — not promised for later. Offer to add further photos/video via
  `upload_listing_image`/`upload_listing_video` if the owner has more files
  ready locally (each upload still needs its own confirmation), otherwise
  they can add them in Etsy's UI. Say plainly that the draft isn't
  buyer-visible until it's published — don't let the user assume a finished,
  live listing exists yet.

---

**Product folder first (owner rule 2026-10-21):** if this run will end in a created draft, begin by asking **"Is product ke folder ka path kya hai?"**, then `node scripts/product-folder.mjs "<path>"` and use everything in that folder (images, notes, instructions). Do not guess the folder. For copy-only requests with no draft and no folder, continue as before.
