<!-- part of SKILL.md; parent keeps the index -->
### Title

**Rank-first (mandatory, 2026-10-07):** before writing any title, run the procedure in
`../_shared/rank-first-title-guide.md` — top-20 ranking listings for the buyer's search term, lead-phrase pattern
shown as a table — and build characters 1-40 from that pattern. The structure notes below only govern the
remaining characters and the hard field limits.

Constraints (hard, from the API — see `../_shared/etsy-seo-standards.md`):
**max 140 characters**; letters, numbers, punctuation, math symbols,
whitespace, ™ © ® allowed; the characters **`%` `:` `&` `+` may each appear
at most ONCE** — a second use is an API rejection, so if the draft needs
"Mix & Match" and "Salt & Pepper", one of them gets rewritten.

Structure: `[Primary Keyword] | [Secondary Keyword + Modifier] | [Occasion
or Recipient]`

- The **first ~40 characters** carry the most search weight — they must
  contain the primary keyword phrase from Step 2, verbatim as buyers type
  it, not a prettier paraphrase of it.
- **Repetition:** the product noun may appear twice ("Octopus Ring, ... Ocean
  Jewelry, ... Statement Ring" is normal: 41% of winners repeat "ring"). No word
  three times and no back-to-back rephrasing of the same phrase ("Dad Shirt
  Father Shirt Dad Gift" reads as spam and costs clicks). Each segment covers a
  *different* buyer angle: what it is, who it's for or the occasion,
  material/style/format modifier.
- **Use the full length: target 135-140 characters, never above 140** (owner
  decision 2026-10-21, final: use the maximum so more buyer keywords fit). Fill
  characters 1-40 from the rank-first data, then add distinct, evidenced
  keyword phrases (material, recipient, occasion, motif synonym, second style)
  until the title is within 135-140. If the first pass lands short, do not call
  it done: find another genuine buyer angle. Never fill the gap with padding or
  repeated words. See `../_shared/etsy-seo-standards.md` -> Title.
- If the user asks for a "meta title": Etsy has no separate meta-title
  field — the title IS the Google/page headline. Answer with the title.

Before presenting, **count the characters and state the count.**

### Tags — all 13, no exceptions, no near-duplicates

Constraints (hard): exactly **13 slots**, each **≤20 characters**; letters,
numbers, whitespace, `-`, `'` (cannot *start* with `-` or `'`), ™ © ® — no
other punctuation, the API rejects it. No tag may exactly duplicate another
tag or the title verbatim. **All lowercase** — this is a shop style rule
(not an API rejection), but every tag must still be written and checked as
lowercase before presenting.

Fill the 13 slots per the priorities agreed in **Step 2b**, by **buyer
intent** — not by rephrasing one keyword thirteen ways, since a near-duplicate
is technically valid and strategically worthless, wasting a slot on a search
the listing already matches. If Step 2b's answer was "you decide," fall back
to this default allocation (not a straitjacket — reallocate based on what
Step 2's frequency table showed matters in this niche):

| Slots | Intent | Sourced from |
|---|---|---|
| 2-3 | What it is (primary + one long-tail variant) | Step 2 table-stakes tags |
| 2 | Material / format | Product brief |
| 2 | Occasion (holiday, event, season) | Step 2 + calendar proximity |
| 2 | Recipient ("gift for her", "teacher gift") | Step 2 gaps |
| 2 | Use-case / placement ("nursery decor", "cricut project"); **for jewelry use the Tag slot model instead** (`../_shared/etsy-seo-standards.md`, `../_shared/tag-templates.md`) | Step 2 |
| 1-2 | Style / aesthetic ("boho", "minimalist") | Shop voice + niche vocabulary |
| 1 | Underexploited angle from Step 2's gap analysis | The "win" tag |

Multi-word tags matching real long-tail searches beat single broad words —
"personalized dog mom" works harder than "dog". Before presenting, **check
every tag's length and uniqueness** and show the character count next to
each; a confirmed draft the API bounces is a wasted round-trip.

### Description

Constraints: no hard API limit (~10,000 chars practically), but the **first
~160 characters are the search-result / Google snippet** — and the working
target for conversion is **150-400 words**, scannable, not a wall of prose.

Structure:

1. **The hook (first 160 characters).** Written like an ad headline:
   outcome + product + differentiator. Never "Welcome to my shop!", never
   scene-setting ("There's nothing quite like..."), never a materials
   recitation. It should survive being read *alone* in a Google result and
   still earn the click. Draft it separately, count its characters, then
   weld it to the top of the body.
2. **What it is / what you get** — 2-4 short lines or bullets. For digital
   products: exact file formats, dimensions, what's included, "no physical
   item shipped" stated plainly (it preempts the most common 1-star review).
3. **Details** — materials, sizes, variations, personalization options.
   Bullets, not paragraphs.
4. **How to use / how it arrives** — download instructions or
   processing/shipping expectations.
5. **One closing line** in the shop's voice — care note, invitation to the
   rest of the line, whatever the shop's winners do (Step 3). Skip it if
   there's no internal benchmark rather than inventing a personality.

Formatting follows the shop's established habits from Step 3 (bullets vs
prose, emoji or none). No keyword-stuffing — the description sells to the
human who already clicked; the title and tags did the search work.
