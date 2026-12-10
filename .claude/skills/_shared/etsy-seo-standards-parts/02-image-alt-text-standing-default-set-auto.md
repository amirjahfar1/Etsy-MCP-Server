<!-- part of etsy-seo-standards.md; parent keeps the index -->
## Image alt text — standing default, set automatically, no need to ask

**Alt text describes what is visible in that photo (2026-12-11; replaces the filename-words rule).** One plain sentence per image: the item, what can be seen and the view, e.g. `Silver octopus wrap ring worn on an index finger, side view`. Open the image first. Not a keyword list, not the tags, no unconfirmed material claim; keep it under about 250 characters; it differs from image to image. Size chart: `Size chart` plus what it measures.

Files are still renamed to readable hyphenated names before upload (`octopus-ring-side.jpg`); the featured image keeps its `Featured` marker and the size chart its `Size Chart` name. Write the alt text at the slot-plan step (`image-plan.mjs ... --alt`), show it in the create table, and send `alt_text` with `rank`. On an existing image `upload_listing_image` with its `listing_image_id` (no `image_path`) updates both in place. Existing live listings are not changed unless the owner asks.
