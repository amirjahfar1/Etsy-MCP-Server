<!-- part of SKILL.md; parent keeps the index -->
### Listings-record file (local bookkeeping — the one thing this skill DOES fix, not just flag)
Per `../_shared/listings-record-guide.md`, **every listing this system has ever drafted, published, or updated must have a current `data/listings/<account>/<listing_id>.json` record** — this is mandatory, not opt-in, and every field present in the live listing must be captured in it, nothing skipped. Check:
- File exists at `data/listings/<account>/<listing_id>.json`.
- Every field in the file's `listing_data` matches the live listing (`get_listing`) — title, tags, description, price, quantity, who_made, when_made, taxonomy_id, materials, styles, shipping_profile_id, readiness_state_id, return_policy_id, processing_min/max.
- `variants` matches live `get_listing_inventory` (or is `null` if the listing has none).
- `images` matches live `get_listing_images` (id/rank/alt_text per image).
- `state` matches the listing's live state.

Unlike every other check in this skill, **this one is not read-only** — a missing or stale record is local bookkeeping, not an Etsy write, so fix it directly: create the file if absent, or update whichever fields are stale, using Write/Edit (never an `etsy` MCP tool for this file). No user confirmation needed for this specific fix (same as the guide's own sync-on-every-update rule) — just mention briefly that the record was created/synced.
