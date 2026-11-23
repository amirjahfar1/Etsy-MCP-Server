<!-- part of SKILL.md; parent keeps the index -->
## Standing rule — variation structure clones verbatim; price, shipping, category, and personalization never do; images clone 100% as-is; copy is always researched

Don't confuse "copy the listing" with "copy the words," "copy the price,"
"copy the shipping time," "copy the category," or "copy the
personalization." What gets cloned byte-for-byte from the source listing:

- Quantity, materials, styles, type.
- The full variation/inventory *structure* (property names, values,
  per-SKU SKU) — **except price**, which is always asked (see Step 3).
- Personalization questions, **if confirmed** — cloned as a draft, but
  always **shown to the user as a readable list and explicitly confirmed**
  before the write (see Step 4.3), never silently reused just because the
  source has them. The decision to personalize at all is always confirmed
  too, not just the field list — see the personalization bullet below.
- **Every image (and video, if present) in the source listing's gallery, in
  the same order, 100% as-is** — no cropping, no watermark removal, no
  picking a subset. If the source has 10 images, all 10 get uploaded, not a
  curated handful. This is a deliberate, disclosed placeholder (see the
  standing rule below), not because the images are exempt from any quality
  bar.
- **Clothing/apparel exception — a size-chart image is mandatory in the
  gallery.** If the product being cloned is a clothing/apparel item
  (taxonomy indicates apparel, or the source title/description clearly
  describes a wearable garment), the new listing's image gallery must
  include a size-chart image — in *addition* to the cloned photos, never as
  a substitute for any of them. If one of the source listing's own photos
  is already a size chart, that satisfies the requirement (it's still
  "cloned as-is"). If the source has no size-chart image, **ask the user
  for one** (the supplier's own chart, or one they provide) before treating
  Step 4's image upload as complete — don't publish a clothing listing
  without a size chart in the gallery.

What is **never** cloned verbatim:
- **Title, tags, description** — always go through Step 2's tag-seeded
  research and the full Copy QA Gate (`../_shared/etsy-seo-standards.md`)
  before they're written anywhere — same requirement as every other
  copy-drafting skill in this project, no exception carved out for this
  one.
- **Price** — the source listing's price is shown as a reference point
  only; the user is always asked what price to set, every run, even though
  everything else is being cloned (see Step 3).
- **Shipping/processing time** — always standardized to this shop's 3-5 day
  default and confirmed with the user, regardless of whatever
  processing/shipping window the source listing actually uses (see Step
  3).
- **Category (`taxonomy_id`)** — the source listing's existing category is
  always shown to the user, never silently reused. Ask explicitly: keep
  the same category the source listing uses, or pick a different one? (see
  Step 3). To offer a different one, search with `find_taxonomy` (e.g.
  `query: "kids t-shirt"`) and show the full path with the id.
- **Whether the listing is personalized at all** — even when the source
  listing already has `personalization_questions` configured, or clearly
  has none, always confirm directly with the user based on what the
  product actually looks like (title, description, images) — don't just
  mirror whatever state the source happened to be in (see Step 3).

The point of researching copy *before* creating the draft (rather than
cloning placeholder text and rewriting later) is that the draft only ever
needs to be written once with its real copy — there is no separate "no-QA
placeholder" phase for text at all in this skill's flow.
