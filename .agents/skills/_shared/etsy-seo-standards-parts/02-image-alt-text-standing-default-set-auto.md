<!-- part of etsy-seo-standards.md; parent keeps the index -->
## Image alt text — standing default, set automatically, no need to ask

**Updated 2026-08-19 (explicit user instruction, STRICT/hard rule — supersedes the 2026-07-23 tag-rotation rule below):** alt_text is now derived from the image's own **renamed, keyword-rich local filename**, not pulled from the tags array.

1. **Rename every gallery image locally before upload** (this was already a jewelry-specific rule — see CLAUDE.md's jewelry standing rule step 6 — it is now a hard, project-wide rule for every skill that uploads listing images, not jewelry-only): generic source filenames (`ChatGPT Image Aug 17...png`, a random UUID filename, etc.) become a keyword-rich, hyphenated name built from the product's core name + matched style/keywords, sequentially numbered (e.g. `octopus-tentacle-antique-ring-2.jpg`, `-3.jpg`). Do this for every non-featured, non-size-chart gallery image before calling `upload_listing_image`.
2. **Set that image's `alt_text` to the renamed filename itself**, extension stripped and hyphens replaced with spaces (e.g. `octopus-tentacle-antique-ring-2.jpg` → alt_text `octopus tentacle antique ring 2`) — not a tag pulled from the tags array. Filename and alt_text should read as the same string, one in kebab-case for the file, one in plain words for the alt attribute.
3. **Featured/thumbnail image**: stays on its own naming convention (the `Featured` marker in the filename, per the existing rule) — it is not renamed like the gallery images. Its `alt_text` instead uses the **product's core/plain name** (the same name recorded in that product's intake file's BASIC INFO section), e.g. `adjustable octopus tentacle wrap ring`.
4. **Size chart image** (when one exists): also stays on its own naming convention (`Size Chart`/`size chart`), and its `alt_text` is simply `size chart` — plain and accurate, not a tag or the product name.
5. If there are more gallery images than distinct keyword variations to draw on, it's fine for the alt_text to repeat the product's core descriptive phrase across images (all photos are the same product) — this is not the same failure mode the old tag-rotation rule was avoiding (spreading 13 *tags* thin), since filenames/alt_text here describe the product, not enumerate its keyword slots.

Set alt_text at upload time (`alt_text` param) when possible; for images already uploaded without it, `upload_listing_image` can update an existing image's `alt_text`/`rank` in place by passing its `listing_image_id` (no `image_path`) — confirmed live, this does **not** require deleting the image first, despite the tool description mentioning `listing_image_id` mainly in the context of re-assigning a *deleted* image.

**Retroactive scope (explicit user instruction, 2026-08-19):** this rule applies going forward from the point it was adopted — listings published before this rule was written are not retroactively fixed unless the user separately asks for that cleanup pass.

<details>
<summary>Superseded rule, kept for history (2026-07-23 to 2026-08-19)</summary>

Each uploaded image got **exactly one tag** as its `alt_text`, not the full tag list. The listing's 13 tags were assigned to images **in tag order, one tag per image** (image 1 → tag 1, image 2 → tag 2, ...); if there were fewer images than tags, only the first N tags got used and the rest went unused for alt-text purposes. If there were ever more images than tags (13), it wrapped back to tag 1. This is no longer the active rule — see above.

</details>
