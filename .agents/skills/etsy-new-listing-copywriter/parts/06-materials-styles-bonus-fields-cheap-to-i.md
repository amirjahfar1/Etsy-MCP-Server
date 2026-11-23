<!-- part of SKILL.md; parent keeps the index -->
### Materials & Styles (bonus fields, cheap to include)

- `materials`: array of strings, **letters/numbers/whitespace only** — no
  punctuation, no hyphens ("100% cotton" is invalid; "cotton" is valid).
- `styles`: up to **2**, each **≤45 characters**, letters/numbers/whitespace
  only. Pull from Step 2's niche vocabulary.

### Pre-flight validation (run before presenting, every time)

- [ ] Title ≤140 chars; primary keyword inside the first ~40; `% : & +`
      each used at most once; no repeated keyword phrase
- [ ] Exactly 13 tags; every tag ≤20 chars; valid characters only; all
      lowercase; no exact duplicates of each other or the title; intents
      spread, not rephrased
- [ ] Hook ≤~160 chars and reads as an ad headline standing alone
- [ ] Description 150-400 words, scannable structure
- [ ] Materials/styles character rules met
- [ ] Every major copy choice traceable to a Phase 1 finding
- [ ] **Line-up test.** Place this draft's first ~40 title characters and its
      description hook next to the equivalent from the top 3 benchmark
      listings. Answer in one sentence each: what does this listing offer
      that those three don't, and would the hook survive standing alone in a
      Google snippet next to them? If the honest answer to the first is
      "nothing," rewrite the differentiator segment before presenting —
      don't let a title merely comply with the rules while reading
      identically to everything it's competing against.
- [ ] **Copy QA Gate** (`../_shared/etsy-seo-standards.md`) — full checklist
      passed: no em dashes, grade 5-7 reading level, no AI-tell phrasing, no
      misleading claims, not copied verbatim from a competitor,
      no leftover placeholders, tone matches the shop's voice. **This gate is
      mandatory — do not present the report or call `create_draft_listing`
      on copy that hasn't passed it.** If fixing
      a QA item changes length (e.g. splitting a long sentence), re-check the
      field-limit boxes above too.
- [ ] This checklist enforces the **exact same rules `etsy-listing-qa-check`
      checks against live listings** (same shared standards file). Passing
      here means a QA-check run against the created draft should also pass —
      if it doesn't, something changed between drafting and creation (e.g. a
      user tweak after this report was shown) and is worth investigating.

---
