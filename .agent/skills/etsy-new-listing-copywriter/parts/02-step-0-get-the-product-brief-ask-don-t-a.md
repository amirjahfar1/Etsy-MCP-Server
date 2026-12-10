<!-- part of SKILL.md; parent keeps the index -->
### Step 0 — Get the product brief (ask, don't assume)

If the user hasn't already provided these, ask before touching any tool.
Ask them together in one message, not as an interrogation drip:

1. **What is the product?** One or two sentences — enough to know what a buyer
   would type to find it.
2. **Format and materials** — physical or digital? What's it made of / what
   files does the buyer get? (This feeds tags, the `materials` field, and the
   description's practical section.)
3. **Intended price range** — even a rough band. Research will show the
   market band; knowing where the seller wants to sit shapes positioning
   language ("premium hand-finished" vs "budget-friendly bundle").
4. **Does this extend an existing product line in the shop?** If yes, the
   shop's own winners become a second research source. If it's a brand-new
   direction, skip the internal benchmark and say so — don't force it.
5. **Who is it for / what occasion**, if the user knows. If they don't,
   research will propose answers — that's fine, note it as a hypothesis.

If the user gives a thin brief and wants to skip questions, proceed with what
exists but label every assumption in the final report.

### Step 0b — Collect the operational fields early, not at confirmation time

`create_draft_listing` needs more than copy — `quantity`, `who_made`,
`when_made`, `taxonomy_id` (category), and a `shipping_profile_id` /
`return_policy_id` are all required or near-required fields. Gathering these
only when the full payload is shown at the end stalls the confirmation step
and forces a second round-trip. Instead, alongside the brief in Step 0:

- Call `get_shop_shipping_profiles` and `get_shop_return_policies` and offer
  the user a short pick-list of the shop's existing profiles (most shops
  reuse one or two) rather than asking them to know a raw ID.
- Ask `who_made` (i_did / someone_else / collective), `when_made`, and
  `quantity` as plain questions.
- Resolve `taxonomy_id` from real reference listings (`get_listings_by_ids`
  on the reference set, per CLAUDE.md), and use **`find_taxonomy`** (keyword
  search of Etsy's real category tree, e.g. `query: "men hoodie"`) to list
  candidates, check that an id exists, and see its full path. With zero
  reference listings, pick the closest `find_taxonomy` leaf and say it is an
  inference. Never guess a raw number with no lookup behind it — then **present the category name
  and id to the user and get explicit confirmation** (use it, or name a
  different one) before it enters the create payload. Same standing rule as
  `etsy-create-listing` Step 3: a valid-but-wrong category won't error at
  `create_draft_listing`, it'll just misfile the listing silently, so the
  live API accepting it is not a substitute for asking.

Skip this step entirely if the user only wants copy-paste text with no
`create_draft_listing` call in play.

### Step 1 — Research

Run `../etsy-keyword-research/SKILL.md`: it is the only research procedure (seeds, bank check, pull, competitor analysis, keyword proposal, the owner's yes). Seed it with any keywords or reference listings the user gave. Do not skip it on your own; only when the owner says to skip, draft from the brief and label the copy "not researched".
