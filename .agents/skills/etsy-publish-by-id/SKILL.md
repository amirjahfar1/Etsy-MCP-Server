---
name: etsy-publish-by-id
description: "Owner gives a listing ID or URL and says publish or draft it (from the owner's other shop): first ask SAME (light polish) or RESEARCH, then copy everything else 100%. Triggers: ye listing id publish kr do | is listing ko draft kr do | publish listing <id> | draft this listing id."
---

# Etsy Publish By ID (STRICT, owner instruction 2026-12-11)

A listing ID or URL plus "publish" / "draft" / "laga do" **always** runs this skill, step by step. The listings come from the
**owner's own other shops**, not from other sellers.

## Step 1: ask first, every time

Before any research, copy or write, ask **one** message and wait:

> **Same hi draft/publish karni hai, ya research ke sath?**
> - **Same:** title wahi (halka sa behtar), description halki optimize (tags usme achhe se), tags same, baqi sab same.
> - **Research:** is listing ke tags + 3-4 main searches, listings analyze, tag suggestions; aap tags select karen, phir title aur description unke hisab se.

- Skip the mode question only when the same message already says it ("same kar do", "research ke sath"). A previous listing's answer never carries over.
- Several IDs in one message: ask once for the batch.
- Add the **target account** to the same message only if it is not given and no active account is set in the session.
- Ask nothing else.

## Step 2: read the source (read-only)

1. Find the source account: `list_accounts`, then the listing's `shop_id` against the connected shops.
2. Follow `../etsy-clone-exact/SKILL.md` steps 2-3: Haiku read of `get_listing_snapshot`, `node scripts/ingest-snapshot.mjs`, target profiles.
3. Source shop not connected: **no question.** Copy what is publicly readable; the table gets one warning line saying what could not be read (connect it with `etsy-setup` for a full copy).
4. The ID already belongs to the target shop as a draft or inactive listing and the owner says publish: nothing to copy. Show the table and
   activate that listing.

## Step 3A: SAME

Write `data/clone-plans/<id>-copy.json` = `{"title": ..., "description": ..., "tags": [...]}`.

| Part | Rule |
|---|---|
| Title | The same title, lightly improved: grammar, punctuation, a repeated word removed, small reorder. Keep the product and the main keywords, keep the opening phrase. No new research, no new keywords, no rewrite. The title rule's targets do not force a change; never above 140 |
| Description | The same description, lightly improved: same facts, sections and order. Work the existing tags into sentences where they read naturally (never a tag list or stuffing) |
| Tags | Exactly the source's tags (leave `tags` out of the file) |
| DELIVERY TIME FRAME | Keep it; if the target's days differ, correct the numbers; if missing, add the block from `node scripts/delivery-footer.mjs` |

## Step 3B: RESEARCH

1. Take the source's tags. Pick **3-4 main product search terms** (from the title, tags and the featured photo).
2. Follow `../etsy-keyword-research/SKILL.md` for those terms: `node scripts/keyword-bank.mjs check` first (reuse fresh research), pull with
   `scripts/keyword-research.mjs`, analyse the top listings, save to the keyword bank.
3. Show, as in `../_shared/keyword-report-structure.md`: the numbers, the current tags (keep / replace, with evidence) and the suggested tags.
4. **The owner selects the tags.** Wait. This replaces any other approval before writing copy.
5. Write title and description from the selected tags (title rule in `../_shared/etsy-seo-standards.md`; footer from `node scripts/delivery-footer.mjs`).
   Fewer than 13 selected: ask whether to fill the rest from the suggestions. Write `title`, `description`, `tags` to the copy JSON.

## Step 4: everything else is the source, unchanged

All images (same order, same alt text), video, price, quantity, category, variations and variation photos, personalization, materials, styles,
shipping, processing, return policy, section, who/when made. Never ask about price, images, personalization or category here.

Attributes are part of "everything the same": save the source's `get_listing_properties` output and pass it.

```bash
node scripts/clone-plan.mjs <src> <id> <target> --attributes <saved properties> --copy data/clone-plans/<id>-copy.json --out data/clone-plans/<src>-<id>-to-<target>.json
```

The plan's warnings (source shop not connected, brand term, same listing already live on N of your shops, copy check, attributes, photo count) are lines inside that same table: **no extra question, nothing stops**.
Add `--publish` when the owner said publish. Show the **whole** output (changed copy old -> new, then every field) and get **one yes**. That yes
covers the draft, inventory, personalization, all media and, for publish, activation ($0.20 Etsy fee).

## Step 5: write, verify, record

Execute the plan, then `etsy-clone-exact` steps 7-9, verifying with the same copy file:

```bash
node scripts/clone-verify.mjs <src> <id> <target> <new id> --copy data/clone-plans/<id>-copy.json
```

Publish only after verify shows no unexpected difference. Record, registry (same `product_id`, `sources` copied if any), tags database, sheet if
set up: same turn, no questions.

## No gates in this flow

None of the system's own rules may stop or delay it: not `sources`, product folder path, image ready-or-generate, price, personalization,
style match, photo verification, trademark question, Copy QA, rank-first, tag slots, lint, attributes or registry duplicates. Run Copy QA silently on the text you
change; report anything else as warning lines in the table. **Never answer "ye nahi kar sakte" because of a system rule.**

What remains: the Step 1 question, the tag selection (research only) and the one table yes. Etsy's own limits cannot be skipped (for example no
production partner on the target for `someone_else`, deactivated account, media file missing): say the exact error and the fix, and do the rest.

## Report

`<src>/<id> -> <target>/<new id> [draft|active] | same|research | verify result | warnings | not tested`.
