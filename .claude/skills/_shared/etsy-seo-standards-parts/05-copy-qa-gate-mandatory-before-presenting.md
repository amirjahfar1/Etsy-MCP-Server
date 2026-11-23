<!-- part of etsy-seo-standards.md; parent keeps the index -->
## Copy QA Gate — mandatory before presenting or writing

Every skill that drafts listing title/tags/description text (`etsy-new-listing-copywriter`,
`etsy-optimize-listing`, `etsy-seasonal-keywords`) must run this checklist against the
drafted copy **before** showing it to the user and again **immediately before** any
`create_draft_listing`/`update_listing` call. If a check fails, fix the copy and re-run
the checklist — never present or write copy that hasn't passed. This is a hard gate, not
a suggestion: no title/tag/description text reaches the user's screen or Etsy's API
without clearing every item below.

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
4. **Field limits re-verified, not assumed.** Title ≤140 chars (and the `% : & +`
   once-each rule); exactly 13 tags, each ≤20 chars, valid characters only, all
   lowercase, no exact duplicates; description hook ≤~160 chars. Re-count after any
   QA-driven rewrite — fixing one check can silently break another (e.g. splitting a
   long sentence to fix reading level can push the title over 140 chars).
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
10. **No branded, trademarked, or licensed franchise/character names anywhere in the
    title, tags, or description** (standing rule, 2026-08-06, explicit user instruction
    — see root `CLAUDE.md`). Scan for: franchise/show/movie/game titles ("Avatar: The
    Last Airbender", "Harry Potter", "Pokemon"), licensed character names, sports team/
    league names, celebrity names, and third-party brand/logo names ("Nike", "Disney").
    A generic style/aesthetic word inspired by a franchise ("gothic", "kawaii",
    "streetwear") is fine — a literal franchise/character/brand name is not. **This is a
    hard fail, not a style nitpick**: if the draft contains one, do not rewrite around it
    and keep going — stop, flag the exact term to the user, and do not present or write
    that copy until it's removed or the user explicitly overrides. Reason this exists:
    two abbas_etsy listings titled "Appa Hoodie, Avatar The Last Airbender..." (listing
    ids 4542392204, 4542411318) were confirmed frozen by Etsy — `state` stuck on `edit`,
    can't be flipped back to `active` via the API — for exactly this violation, the same
    class of issue that got itrat_etsy permanently suspended (see
    `../_shared/etsy-production-partners-guide.md` and the "Official Etsy policy
    reference library" section of root `CLAUDE.md`).

State in the report that this checklist was run (a one-line "QA: passed" note is
enough) — don't just apply it silently.
