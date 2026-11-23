<!-- part of SKILL.md; parent keeps the index -->
### Step 6 — Upload images and video (Claude does this; covered by the Step-4 table)

Per CLAUDE.md "images and video are uploaded by Claude as part of listing creation" (2026-10-07): the media list (rank order,
renamed filename, `alt_text`, video, size chart) was already part of the table the user approved in Step 4, so **upload every
image and the video now without asking per file**: for each image in order call `upload_listing_image` (`listing_id`, `image_path`,
`rank`, `alt_text` together), then `upload_listing_video`. Find the files yourself in the product's staging folder
(`Add Product/…`) — don't ask the user to upload anything. An unreadable/missing file is reported and skipped; the rest continue. Optional flags
`overwrite`/`is_watermarked` only if the user asks for them. **After each
successful upload, append it to the listings-record file's `images`** per
`../_shared/listings-record-guide.md`.

If there's a video: same pattern with `upload_listing_video` (`listing_id`,
`video_path`, optional `name`) — its own confirmation.

### Step 7 — Attach the digital deliverable (digital listings only)

Call `upload_listing_file` with the `listing_id` and the absolute
`file_path` the user gave in Step 3 — after showing exactly that and getting
its own confirmation. Note for the user: this tool has a **built-in safety
check** — it refuses to attach a file to a listing that isn't already
`type: download`/`both`, because attaching a file to a physical listing
silently converts it to digital and strips its shipping/variations. Since
this skill set `type: download` on the original create call, the check should
pass cleanly — but it exists, and if it ever trips here, something went wrong
with the `type` field in Step 4: stop and investigate rather than passing
`force: true`.

### Step 8 — Final summary

Re-fetch the listing one last time (`get_listing`, plus `get_listing_images`
/ `get_all_listing_files` as relevant) and present the completion summary
(see Report structure): listing_id, URL, state (it's a **draft** — not
buyer-visible until published), what was attached, and what still needs
manual action (e.g. "no images yet — required before it can go active", or
"publish when ready: that's an `update_listing` setting `state: active`, its
own confirmed write whenever you ask"). Confirm the listings-record file
(`data/listings/<account>/<listing_id>.json`) is current — it should already be, from
the incremental writes in Steps 4-6, but this is the last checkpoint before
handing off to the user. If a later `update_listing` sets `state: active`,
update that file's `state` too at that point.
