<!-- part of etsy-seo-standards.md; parent keeps the index -->
## Title — confirmed field rules
- **Max 140 characters.** Applies to physical, digital, and vintage listings alike.
- **Title rule (owner decision 2026-12-11; the only place this rule lives).** Item name first, a clear readable product name; about 15 words or fewer; no repeated words; target 70-125 characters, never above 140; no sale or shipping words; 1-2 target terms. Outside the target is a warning, never a block. The other keywords go to tags, attributes and the description. Never pad to reach a length. `node scripts/listing-lint.mjs` checks it.
- **Allowed characters**: letters, numbers, punctuation, mathematical symbols, whitespace, and ™ © ®. The characters **`% : & +` may each be used at most once** in a title — the API rejects a title using any of them twice.
- **Etsy's own suggested-title feature exists**: `get_listing_details`/`getListing` can return a `suggested_title` field (English-language shops, existing listings only) — worth checking as a sanity comparison when one is available, but never assume it's present.
- **Lead:** the item name comes first because buyers and the search snippet read it first. Etsy publishes no word-position weighting.
- **Evidence:** which words lead comes from `etsy-keyword-research` (the only research procedure), not from taste or memory. A *motif* term (`octopus ring`) usually belongs in the name; *style* and *format* words (`gothic`, `adjustable wrap`) can ride in tags and later segments.
