<!-- part of SKILL.md; parent keeps the index -->
### Title

Title rule: `../_shared/etsy-seo-standards.md` "Title" (item name first, about 15 words or fewer, no repeated words, 70-125 characters, never above 140, 1-2 target terms; outside the target is a warning). Build it from the approved keywords. Hard limits: `% : & +` once each.

### Tags — all 13, no exceptions, no near-duplicates

Constraints (hard): exactly **13 slots**, each **≤20 characters**; letters,
numbers, whitespace, `-`, `'` (cannot *start* with `-` or `'`), ™ © ® — no
other punctuation, the API rejects it. No tag may exactly duplicate another
tag or the title verbatim. **All lowercase** — this is a shop style rule
(not an API rejection), but every tag must still be written and checked as
lowercase before presenting.

Fill all 13 from the approved keywords by the Tag slot model (`../_shared/etsy-seo-standards.md`, `../_shared/tag-templates.md`).

Multi-word tags matching real long-tail searches beat single broad words —
"personalized dog mom" works harder than "dog". Before presenting, **check
every tag's length and uniqueness** and show the character count next to
each; a confirmed draft the API bounces is a wasted round-trip.

### Description

Use the one template in `../_shared/etsy-seo-standards.md` "Description": first sentence says plainly what the item is, then details, specs/size, use, footer (`node scripts/delivery-footer.mjs`). 150-400 words before the footer; the shop's voice; no keyword lists. For digital items state the file formats and that nothing physical ships.
