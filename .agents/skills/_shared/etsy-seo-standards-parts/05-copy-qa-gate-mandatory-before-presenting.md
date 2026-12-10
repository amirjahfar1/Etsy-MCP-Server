<!-- part of etsy-seo-standards.md; parent keeps the index -->
## Copy QA Gate — mandatory before presenting or writing

Every skill that drafts listing title/tags/description text (`etsy-new-listing-copywriter`,
`etsy-optimize-listing`, `etsy-seasonal-keywords`) must run this checklist against the
drafted copy **before** showing it to the user and again **immediately before** any
`create_draft_listing`/`update_listing` call. If a check fails, fix the copy and re-run
the checklist — never present or write copy that hasn't passed. This is a hard gate, not
a suggestion: no title/tag/description text reaches the user's screen or Etsy's API
without clearing every item below.

**Run `node scripts/listing-lint.mjs <draft.json>` first** (`{title, tags, description, materials, styles}`): it checks the mechanical items (title rule, tags, em dashes, supplier and origin words, AI phrases, placeholders, brand terms, footer). Fix every ✘ and decide each warning; the list below is for what a script cannot judge.

1. **No em dashes (—).** Rewrite with a period (new sentence), a comma, or a plain word
   like "and"/"but" instead. Em dashes are one of the most obvious AI-writing tells to
   buyers and a listing that reads as AI-generated loses trust before the sale.
2. **Grade 5-7 reading level.** Short sentences (aim under ~18 words each), everyday
   words a 10-13 year old would know, no marketing-fluff adjectives ("meticulously",
   "exquisite", "elevate", "seamless", "unparalleled", "curated"). If a sentence needs
   two commas to parse, split it into two sentences.
3. **No other AI-tell patterns.** Avoid "Whether you're X or Y", "Look no further",
   "In today's world/fast-paced life", rhetorical-question openers, and rule-of-three
   adjective stacks ("beautiful, elegant, timeless"). These read as templated, not
   written by a real shop owner.
4. **Field limits re-verified after every rewrite** (rerun the lint: title ≤140, `% : & +` once each, 13 lowercase tags of ≤20 characters).
5. **No misleading or unverifiable claims** — no fake urgency ("only 1 left!" unless
   true), no unverifiable safety/medical claims (relevant for kids' products), no
   "as seen on TV" or similar unearned authority claims.
6. **Not copied verbatim from a competitor listing.** Research (Phase 1 / step 2 in
   the copywriter and optimizer skills) reads competitor titles/tags/descriptions to
   find patterns — the draft must be original phrasing inspired by those patterns,
   never a lifted sentence or near-identical paragraph.
7. **No leftover placeholders or template artifacts** — no "[insert X]", no stray
   brackets, no double spaces or dangling punctuation from an edit pass.
8. **Tone matches the shop's chosen voice** (see the shop's `announcement`/`get_shop`
   bio, or whatever tone the user has explicitly set) — don't let one listing read
   playful and another read corporate if the shop has settled on a voice.
9. **No country-of-manufacture / origin wording anywhere in title or description** —
    never write "China", "Made in China", "CN", "Mainland China", "Jiangxi" (or any
    other supplier-country/province name), or similar origin phrasing pulled straight
    from a supplier's (AliExpress/Merchize/etc.) own spec sheet. Supplier spec blocks
    routinely include a `Place Of Origin` / `CN` field — when reusing a supplier's raw
    title/description as a starting point, strip every origin/location line before it
    ever reaches the draft the user sees. This is a shop-style rule (buyers reading
    "China" in the copy hurts perceived quality/handmade positioning), not an Etsy API
    rule, so it won't cause a rejection — but it's a hard check same as the others above.
9b. **No sourcing-platform or business-model names anywhere buyer-facing** (explicit
    user instruction, 2026-08-19) — never write "AliExpress", "1688", "dropshipping",
    "drop ship", "Merchize", "Printify", "Printful", or any other supplier/platform name
    in a listing's title, tags, or description, **or in a shipping profile's title**
    (shipping profile names are visible to Etsy and can surface to buyers) — e.g. name a
    shared jewelry shipping profile "Jewelry Shipping", never "AliExpress Jewelry
    Shipping". This is the same "buyer never sees the supply chain" principle as rule 9
    above, just covering the sourcing-platform name itself rather than the origin
    country. **This does not apply to internal local record-keeping** — the mandatory
    `sources` field (CLAUDE.md's sourcing standing rule), a product's own
    `product-details.txt`, and `data/product-registry.json` still name the real supplier/
    URL exactly as required elsewhere; this rule only bans the name from anything Etsy
    or a buyer actually sees.
10. **No branded, trademarked or licensed franchise/character/celebrity/team names** in title, tags or description (generic style words such as "gothic" are fine). On a hit, name the term and the risk (frozen listing, account suspension) and ask once, "list it anyway?" (gate A7). Yes is final for that product; no means remove the product or the term.

State in the report that this checklist was run (a one-line "QA: passed" note is
enough) — don't just apply it silently.
