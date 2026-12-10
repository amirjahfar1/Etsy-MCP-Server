---
name: etsy-image-studio
description: "Generates images for an Etsy shop through the Codex project and the owner's ChatGPT login (no API key): shop logo, banner, About-section photos, and listing images. Triggers: logo bana do | banner bana do | about ki image | listing ki images generate karo."
---

## When to use (full trigger description, loaded with the skill)

Generates images for an Etsy shop through the Codex project and the owner's ChatGPT login (no API key): shop logo, banner, About-section photos, and listing images, and saves them in the right place per shop and per listing. Also saves the shop's text assets (About, announcement, FAQ, policies, tagline) per account. For listings it plans the whole gallery per product type (jewelry, clothing, home decor, personalized, POD, accessories, digital), generates/regenerates from the raw photos, tracks every version in images-manifest.json and makes the owner approve before upload. Trigger on: "logo bana do", "banner bana do", "about ki image", "listing ki images generate karo", "chatgpt se image banwao", "is shop ka logo/banner", "generate image for listing X", "shop graphics", "save the About text for this shop".

# Etsy Image Studio

Read first: `../_shared/listing-image-system-guide.md` (Etsy's image rules, the method, recipes per product type, review checklist, gate) and `../_shared/image-generation-guide.md` (folder layout, commands, shop graphics). Everything here is
local bookkeeping or local generation, not an Etsy write; uploading to Etsy is separate and table-confirmed as usual.

## Steps

1. **Resolve the target.** Which account (session account context applies) and what: logo / banner / About photos / other graphic /
   images for a listing. A listing that is not published yet needs its staging folder (ask "is product ke folder ka path kya hai?" if
   not given, per CLAUDE.md); a live one needs its `listing_id`.
2. **Read the brief.** `data/shops/<account>/shop-dna.json` and, for shop graphics, `shop-kit/*-brief.md`. Missing DNA -> offer
   `etsy-shop-onboarding`, then carry on with what the owner tells you. For listing images read the listing record / product folder and
   **look at the real photos** (Read tool) so the prompt describes the true product.
3. **Plan out loud.** One short table: asset, prompt (full text), `--ref` images, destination file. State the count and that each
   image takes about 1-2 minutes of the ChatGPT plan. Wait for a go-ahead only if the batch is more than ~4 images or the prompt
   is ambiguous; a single clearly requested image just runs.
4. **Generate** one at a time with `node scripts/gen-image.mjs ...` (long Bash timeout, up to 6 minutes). Failure -> report it; no API fallback.
5. **Judge each result** by opening the file: spelling of the shop name, edges/crop, resemblance to the real product, stray text or
   marks, brand look-alikes. Regenerate (next `-vN`) with a sharper prompt when it fails; say what you changed. Show the owner the
   files with their paths.
6. **Finish**: shop graphics -> after the owner picks, copy to `brand/final/` and update `setup_checklist` in `shop-dna.json`
   (`done` only on the owner's word that it is uploaded). Listing images -> follow the guide's rule 6 for upload and record sync;
   AI-disclosure and image-requirement questions go to the owner before the upload table.

## Listing gallery flow (the manifest is Claude's memory of what is raw, what was generated and what is approved)

**Step 0 (always, for a new listing): ask "images already ready (use what is in the folder) or should I generate?"** Ready -> `image-plan.mjs init` + `use` for every image in the folder as it is, then `final`; stop there. Mark the unedited actual-item photo with `use ... --real`. Generate -> open the folder's images, tell the owner "folder me ye N images hain" (file, role, what you see), ask **which of them to generate / keep / use as base for new shots**, and wait. Only then continue. Verify even a ready-made gallery against the [current listing image policy](../_shared/etsy-listing-image-requirements-guide.md), including an unedited actual-item photo where required.

Read the manifest: `node scripts/image-plan.mjs show "<folder>"` (or `init` if none). Then:
1. **Plan**: classify the product, set the style lock, build the slot plan (`image-plan.mjs init/slot/use`) and show it as one table.
2. **Generate** each generated slot: `node scripts/gen-image.mjs --account <a> --kind listing --product "<folder>" --slot N` (raw refs come from the slot). Raw AVIF/WebP refs: convert first.
3. **Review**: open the image next to its raw ref, run the checklist, record `image-plan.mjs review`. Fix obvious failures yourself with `--iterate --prompt "<fix>"` before showing the owner (max 2 automatic retries per slot, then show it and say what is wrong).
**Alt text** (`--alt`) describes what is visible in that image, one sentence. `check` warns about a missing real photo and the AI disclosure line.
4. **Owner review**: list every generated image with its path and your verdict + `image-plan.mjs show`. The owner approves, asks a change ("is image ko regenerate karo, background light karo") or rejects. A change = `--iterate`; "sab regenerate" = all generated slots one by one. Record `approve`/`reject` only on the owner's word.
5. **Before the listing**: `image-plan.mjs final` must pass; its list feeds the create-draft table. Existing live listing: same flow in `data/listings/<account>/<id>/`, upload as a table-confirmed write, then sync `record.json`.
Answer "which image is which / which one are we using" from the manifest, never from memory.

## Saving shop text (About etc.)

When the owner asks for, or approves, shop text, write it to `data/shops/<account>/shop-kit/<file>` (names in the guide), one file
per asset, overwriting only the file being edited. Text passes the Copy QA Gate; unconfirmed owner facts stay `[OWNER TO CONFIRM]`.

## Honest limits

No Etsy API writes logo, banner, About, FAQ or policies: the owner pastes/uploads them. The generator gives a fixed size and cannot
edit a supplier photo in place; it can only produce a new image guided by `--ref`.
