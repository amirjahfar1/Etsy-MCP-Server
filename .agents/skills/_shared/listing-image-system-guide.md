# Listing image system: how every Etsy listing's gallery is planned, generated, reviewed and approved

One method for every product type (jewelry, clothing, home decor, personalized, print-on-demand, accessories, digital, anything new).
The **method is fixed**; the **shot list adapts** to what the product is and what its real photos already show. Mechanics (folders,
`gen-image.mjs`) are in `image-generation-guide.md`; this file is the thinking.

## 1. Etsy's facts (official, read 2026-10-23: help.etsy.com "Requirements and Best Practices for Images in Your Etsy Shop")

| Item | Rule |
|---|---|
| File types | `.jpg .gif .png .svg .heic` only (no animated gif; transparent png shows black on Etsy). **AVIF/WebP are not accepted**: convert first (macOS: `sips -s format png in.avif --out out.png`) |
| Size | **at least 2000 px width and height recommended**; first photo **at least 635 px** or it ranks lower in search |
| File weight | over 1 MB may fail to upload on slow connections (warn, not a hard limit) |
| Shape | first photo **horizontal or square** (centre focal point survives thumbnail crops); **it sets the shape of the rest: keep all photos the same shape**; avoid square crops, prefer landscape |
| Thumbnails | Etsy crops to square, portrait and landscape views: keep the subject in the centre with a clear border |
| Colour | sRGB |
| **Authenticity** | Verify the gallery against [Etsy listing image policy](etsy-listing-image-requirements-guide.md). Most listings need an unedited actual-item photo, and every image must accurately show the item. |
| Count | the API/UI allow more than 10 (a live listing here has 16); there is no evidence-based "best number": use the plan below |
| Banners/logo | logo 500x500, profile 400x400, big shop banner min 1200x300 (recommended 1600x400), mini banner min 1200x160 (rec. 1600x213), order receipt banner min 760x100 |

Generator limit (measured 2026-10-23): Codex returns about 1150-1750 px per side (a 4:3 request came back 1448x1086). That meets the 635 px
minimum but **not** the 2000 px recommendation; `image-plan.mjs check` reports the real size of every image and the owner decides.
This system does not upscale (Etsy: enlarging loses sharpness). Real supplier/raw photos are usually larger: keep them where they fit.

## 2. The method (every product, every time)

→ `listing-image-system-guide-parts/01-2-the-method-every-product-every-time.md` (3 KB): read this part when you reach this section.

## 3. Raw vs generated: what may be generated

| Job | Raw or generated? |
|---|---|
| Anchor photos (the raw images that show true colour/construction) | the reference for everything generated; may themselves be regenerated if the owner asks (then the original stays in the folder as the ref) |
| Hero (slot 1) | owner's choice: raw as it is, or generated (clean background, better framing) from the raw ref |
| Alternate angle / back | raw if it exists; generated only if the raw ref shows enough of that side. Never invent a back print, closure or detail that no photo shows |
| Detail / macro | generated crop-style from the raw (same material, same pattern), or a raw crop |
| Colour / variant sheet | built from the raw photos of each colour; never recolour a product to make a variant that has no photo |
| Lifestyle / in-use | generated, with the raw as ref, product shape/colour/pattern unchanged |
| Scale / size reference | generated with a believable reference object (hand, coin, laptop, body); proportions must match the spec dimensions |
| Size chart / dimension / info graphic | **raw** (supplier chart or `Size charts/`) or made by the owner; generated text is unreliable. If generated: every word and number is typed into the prompt and checked letter by letter |
| Packaging / gift scene | generated; must match what is really shipped (spec/owner notes) |
| Process / workshop | only if the owner confirms the shop really does it (never invent a story) |

## 4. Recipes by product type (the shot list adapts; the method does not)

→ `listing-image-system-guide-parts/02-4-recipes-by-product-type-the-shot-list-.md` (4 KB): read this part when you reach this section.

## 5. Claude's review checklist (open the image, compare with the raw ref, then write the verdict)

Product identity (shape, colour, pattern, count, construction, closure, hardware, text/spelling) · anatomy (hands, fingers, faces, limbs) ·
no invented parts or details · scale believable and equal to the spec · background clean and consistent with the style lock · same shape/framing
as slot 1 · subject centred with border (thumbnail-safe) · no text/watermark/logo/brand/franchise look-alike · no marketplace or supplier
marks · nothing that would mislead on colour, condition, scale or material (Etsy authenticity). Verdict `ok` (state the checks), `fix` (what to
change, then `--iterate`), or `reject`. Never tell the owner an image is fine without having opened it.

## 6. Before the listing is created (gate)

If the product folder has `images-manifest.json`: show the owner the status table and every generated image; do not create the draft until
`image-plan.mjs final` passes (all slots approved, Etsy checks listed). The create-draft table's media rows come from that output. No manifest
and no generated images -> the old flow (raw images as given) still works; Claude may still offer a gallery plan.

## 7. Honest limits

Fixed output size below Etsy's 2000 px recommendation; text inside images is unreliable; hands/anatomy can fail; the generator cannot edit a
photo in place, it re-creates guided by the reference (so fidelity is checked, never assumed); AVIF/WebP must be converted; Windows needs WSL/Git Bash for the Codex script.
