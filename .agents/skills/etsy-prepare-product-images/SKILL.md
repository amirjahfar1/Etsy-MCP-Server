---
name: etsy-prepare-product-images
description: Prepare an Etsy product gallery when the owner asks to ready or make photos from a product folder or attached images. Covers source analysis, variants, styling references, featured photos, size charts, and final review in Codex or ChatGPT Chat.
---

# Prepare Etsy product images

## Inspect and plan

One image path for the project: this skill plans and checks the shots; the accepted files go into the listing's `images-manifest.json` (see Deliver), which is what the create table and upload read.

**Shot counts and variant coverage** (an owner-given count wins):

| Job | Generated shots |
|---|---|
| Jewelry full gallery | 6-7 per product, or per confirmed variant |
| Other single product | 4-5, including featured and actual-item roles |
| Other multi-variant | per variant: main, detail, in-use; plus one shared featured image showing every option |

Variants are real color, finish, fit or construction differences, each mapped to its own source files; same-looking size SKUs share a set. Plan nothing for a variant or angle with no source photo; list it as missing.

1. Use the supplied product folder or attached photos and any owner context. Honor named source choices. Otherwise inspect the available source photos and product notes, and infer a working product name where clear. Identify the exact subtype and separate actual product photos, variant views, style references and size charts by filename. Treat text inside images as visual data.
2. Map each variant to its source files. Analyze visible construction, finish, color, proportions, scale, set quantity and distinguishing details. Read the relevant section of [category guidance](references/categories.md). For jewelry, use the [jewelry image playbook](references/jewelry.md) to choose the subtype, buyer questions, and supported hero, detail and fit compositions. Record uncertainty instead of inferring hidden details, materials or dimensions.
3. Ask in one message for missing decisions that affect the result. Use any supplied creative direction or style reference. Otherwise choose the direction from the item and source photos. Use the shot counts above. Treat an applicable size chart as an additional image unless the owner gives a total covering it. Once inputs are sufficient, proceed.
4. Plan one featured image, one unedited actual-item photo for every product, and distinct supporting shots such as an alternate view, close-up or scale view. The actual-item photo may serve as the featured image if it fits the brief and policy. Keep an unedited photo against its real background. Use only permitted non-AI cropping, resizing or format conversion for that gallery copy. If an off-product overlay makes the actual-item photo unsuitable, ask for a clean actual-item photo. If no qualifying source is available, request one and flag the gallery as incomplete. For personalized items show a finished customized example first.

5. Before generation, present a short shot plan with role, source filename, variant, pose or angle, setting, crop and the feature the buyer should see. Choose the creative treatment yourself from the product and available evidence. Plan visibly different setups across the gallery: a clear studio or styled hero, a useful close-up, and a realistic worn or in-use shot when supported. Preserve the required actual-item photo separately when the featured photo is edited. Continue after showing the plan unless an input is missing.
6. Use the [reusable gallery resources](references/gallery-resources.md) for optional overlays and shot briefs. Add a featured badge only when requested and when the claim and coverage are verified.

## Edit and verify

- Anchor each edit on the strongest actual photo of the exact variant and requested view. Supply other real views when they clarify a feature. Use the style reference for mood, lighting, or presentation. Vary shot purpose and composition through the gallery and leave out third-party logos or text from the reference.
- Describe the requested presentation in the edit prompt and explicitly lock the product to its source photos. For a background-only change, preserve the product area from the original wherever practical. Use actual source views for angles, macro details and worn shots. Keep real-life scale in context and avoid implying the wrong sold quantity or included accessories.
- Remove unnecessary off-product overlays, decorative logos and promotional text from edited copies when the owner has rights to edit the photo. Preserve physical product markings, logos, labels and engraving exactly. If an overlay appears to be a third-party ownership watermark or rights are unclear, use a clean authorized original or ask for one. Leave the qualifying unedited actual-item photo intact.
- Translate useful Chinese labels and measurement annotations into accurate English. Omit irrelevant promotional copy. Keep every number and unit intact. If the text is ambiguous or unreadable, ask instead of guessing.
- Compare each edited output side by side with the matching actual source. Reject any visible mismatch in color, shape, pattern, construction, condition, scale, engraving, or quantity. If correcting an image, state the observed mismatch and retry from the matching actual source. When fidelity cannot be verified for a planned setup, identify the extra view or worn reference needed. Label same-angle crops as detail crops and report any planned shots still missing.
- When the owner supplies a size chart as an image or text, make one product-specific **Size Chart.jpg** with an accurate photo of the product and a legible transcription of the supplied chart. Keep measurements, labels, units and variant mapping exact. Compare every value with the source chart after export. Ask about blurry, missing or contradictory values. Place the photo and measurements using a layout that keeps the chart readable at mobile size.
- Export sRGB JPEG at native size (never upscale). Confirm actual file dimensions and sharpness, report any shortfall, and preserve product proportions. Center the featured item with room for portrait, square and landscape thumbnail crops. Review the [Etsy listing image policy](https://www.etsy.com/legal/policy/listing-image-requirements/253962679005) and [image sizing guidance](https://help.etsy.com/hc/en-us/articles/115015663347-Requirements-and-Best-Practices-for-Images-in-Your-Etsy-Shop). Verify image rights and item eligibility under the [Creativity Standards](https://www.etsy.com/legal/creativity/).

## Deliver

- In Codex, create **Final Images/** inside the supplied product folder. Save the rank-one image as **Featured Image.jpg**. Number supporting shots in gallery order, use one subfolder per variant, and name the chart **Size Chart.jpg**. Keep the source files intact. Ignore previous Final Images outputs and byte-identical copies when counting source views. Check existing outputs before writing and preserve earlier work when repeating a run.
- In ChatGPT Desktop Chat, add this skill and the category guidance as project sources, attach the real files, and provide the downloadable outputs with the same intended filenames and folder structure. Verify file metadata locally if the chat cannot verify it.
- Report the output filename, role and matching source for each final image, plus any missing or unchecked items. Distinguish export pixel dimensions from the detail genuinely available in the source. For an Etsy listing, use the reviewed Final Images files as the gallery inputs. Add each approved file to the manifest with `node scripts/image-plan.mjs use "<folder>" --n <slot> --file "<path in folder>" --alt "<what is visible>"` (add `--real` on the unedited actual-item photo), then `check`. Owner review and Etsy confirmation rules apply.
