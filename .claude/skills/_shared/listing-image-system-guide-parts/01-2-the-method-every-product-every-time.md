<!-- part of listing-image-system-guide.md; parent keeps the index -->
## 2. The method (every product, every time)

**0. Ask first, always (owner rule 2026-10-23), before any planning or generating:**
   - Q1: "Images already ready hain (jo folder me hain wohi use karun), ya main generate karun?"
   - **Ready** -> those images are the gallery as they are: `image-plan.mjs init`, then `use` for each in the folder's order (featured first, size chart as named); no generation, no review step; checks still run and are reported. Done.
   - **Generate** -> do NOT start. First list what the folder holds (count, each file with its role and a one-line description of what you see after opening it), then Q2: "Folder me ye N images hain; in me se kaun kaun si generate karni hain (aur kaun si jaisi hain waisi rakhni hain)? Naye shots chahiye to batao." Wait for the answer. Per image the owner can say keep / regenerate / base a new shot on it; only then build the slot plan. Anything not mentioned stays as it is.

1. **Inventory** the folder: `node scripts/image-plan.mjs init "<folder>" --category <c> --style "<style lock>"`. Open every raw image with the Read
   tool (not only the featured one) and the supplier spec text. Note what the raw photos already prove (colours, closure, scale, back side).
2. **Classify** the product into a recipe in section 4 (or "other" and build one from reference listings: open 3-5 top reference listings
   in the browser pane and look at their galleries; never copy their images, only learn which jobs they show).
3. **Style lock**: one sentence opening every prompt of this listing so all images look like one shoot: background family, light, mood, camera
   distance, shape (always landscape 4:3 unless the owner says otherwise). Source: `shop-dna.json` `brand.visual_notes` + `aesthetic_styles`,
   then the recipe default. Example: "Soft daylight product photo, warm off-white linen background, landscape 4:3, product centred with wide
   margin, no text, no watermark, no brand marks."
4. **Slot plan** (table to the owner): slot number, job, `raw` (use as it is) or `generated` (from which raw refs), planned prompt, alt text (what will be visible; correct it after review if the image differs). Mark the unedited actual-item photo with `use ... --real`.
   Raw vs generated per slot is the owner's choice (section 0 below); section 3 says what is safe to generate.
5. **Generate** slot by slot (`gen-image.mjs --slot N`, refs = the raw images the slot depends on). Never generate a product without a raw ref.
6. **Claude reviews** each result (open it; compare with the raw ref; checklist in section 5) and records `image-plan.mjs review`.
7. **Owner reviews**: show every generated image (path + one-line verdict) plus the status table, **before anything goes to Etsy**. The owner
   says approve / regenerate (with what to change) / reject. Only then `image-plan.mjs approve|reject`.
8. **Regenerate** = `gen-image.mjs --slot N --iterate --prompt "<what to fix>"`: Codex sees the raw refs **and the previous version** and saves
   `NN-role-v2` next to v1 (nothing is overwritten). **Regenerate all** = loop the slots one by one, same rules, new version each.
9. **Gate**: `image-plan.mjs final` refuses while any slot is unapproved, runs the Etsy checks, and prints the ordered upload list. That list is
   what the create-draft table shows (rank, renamed file, alt text, raw/generated) and what gets uploaded. On upload, the chosen files are
   copied into the listing folder under their keyword names (`etsy-seo-standards.md` "Image alt text") and the manifest travels with them.
