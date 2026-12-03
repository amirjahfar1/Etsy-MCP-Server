<!-- part of SKILL.md; parent keeps the index -->
## Step 1A — NEW shop: the question set

Ask in **two short rounds with `AskUserQuestion`** (max 4 questions each), then one free-text round. Only these — each
one changes what gets written. Don't ask what `get_shop`/`list_accounts` already answers (name, currency, country).

**Round 1 — what the shop is**
1. **Category / niche** (multi-select; the "other" box covers anything): Jewelry · Clothing & apparel · Home decor / wall
   art · Personalized gifts · Accessories & bags · Digital products · Other. Then ask for the **specific niche in a few
   words** ("gothic silver rings for men", "cottagecore dresses") — the category alone is too broad to write copy for.
   *Digital:* check CLAUDE.md first — `abbas_etsy` may not list digital products; apply that rule, don't just proceed.
2. **What it sells and how it's produced**: AliExpress/other supplier dropship · Merchize/Printify print-on-demand ·
   handmade by the owner · in-house print/embroidery · digital files · mix. This decides `who_made`, the production-partner
   requirement, the shipping profile pattern, and the image rules.
3. **Target buyer**: who buys (women / men / unisex / gift buyers), age range, and main countries (default US/UK/CA/AU).
4. **Price tier**: budget (<$20) · mid ($20-50) · premium ($50+). Ask for the target margin only if they volunteer it;
   otherwise default to "price below the researched competitor average" (CLAUDE.md step 3b).

**Round 2 — brand and logistics**
5. **Style / vibe**: pick up to **two** from `../_shared/etsy-aesthetic-styles-guide.md` (offer the 4 most likely for the
   chosen niche as options; the rest via "other"). Explain it feeds the listings' `styles` field.
6. **Ships from + speed**: country the parcels ship from, and processing and delivery per `shipping-rule.md` (3-4 + 8-12 days).
7. **Shop name**: *already chosen* (give it) · *need ideas*. If ideas: produce 8, each checked with `get_shop_by_name`
   (a `found:false` means no exact match — still tell the user Etsy does the final availability check at registration;
   the tool uses fuzzy search). Avoid brand/trademark-adjacent names.
8. **Assets on hand**: logo · banner · product photos · a video · none. Decides which Day-2 tasks are `user` vs brief-only.

**Round 3 — free text (one message, all optional)**
9. *"Owner facts for the About page: who is behind the shop, why this niche, anything real about the process (2-3 lines is
   enough)."* and *"Anything we must never sell or never say?"* → `identity.never_sell`, `brand.avoid_words`,
   `rules_for_claude`.

**Category-specific follow-up (one extra question, only for the chosen category):**
- Jewelry: metal/finish and stones, men/women/unisex, sizes offered. (Jewelry rules in CLAUDE.md apply: shared jewelry
  shipping profile, `someone_else` + production partner, style matching.)
- Clothing: men/women/unisex, size range, print method (DTG / embroidery / supplier-printed).
- Home decor / personalized gifts: is personalization offered, what the buyer enters (name/date/photo).
- Digital: file types, license terms, instant-download delivery message.

Stop asking once these are answered. If an answer is unclear, ask **that one** question again — never guess a niche.
