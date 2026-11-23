<!-- part of etsy-seo-standards.md; parent keeps the index -->
## Standard footer — DELIVERY TIME FRAME block (mandatory on every physical listing)

**Explicit user instruction, 2026-07-30, applies to every connected account (not just
one shop).** Every physical listing's description — every new one created going
forward, and every existing one already on Etsy — must end with this block, verbatim
except the two day-range placeholders:

```
DELIVERY TIME FRAME:
-------------------------------
- Our estimated delivery time (processing time included) is around <US_MIN>-<US_MAX> business days within US, and <INTL_MIN>-<INTL_MAX> business days (about <INTL_WEEKS>) for International shipping. If you have the exact date that you need the items, please let us know.
- For international orders: We will ship from our other warehouses in the EU and Vietnam, depending on the customer's address, to optimize shipping time and cost.
- Wanna add a personal touch for your item? Feel free to contact us, we will be happy to create the one just for you.
***Please note that your order is made uniquely for you, as each item is produced individually after purchase, so we do not accept returns or exchanges.
Please double-check your order before placing it, or feel free to message us if you need help reviewing your selections.
We also cannot offer support or replacements for items that have been used or washed.
Thank you for your understanding!
```

- **`<US_MIN>-<US_MAX>` and `<INTL_MIN>-<INTL_MAX>` are computed per listing, never
  hardcoded and never copied from another listing's block.** This section previously
  showed this block with fixed numbers ("8-10 business days"/"2-3 weeks") pasted
  in verbatim — that was a documentation bug (it contradicted CLAUDE.md's own standing
  rule that these numbers must be computed from the listing's real processing +
  shipping profile) and it caused every listing built or edited against this doc to
  carry the same wrong "8-10"/"2-3 weeks" text regardless of its actual configured
  delivery time. Caught and fixed 2026-08-01 during a shop-wide processing/shipping
  time standardization — see CLAUDE.md's own footer rule for the exact computation
  (processing_min/max + the US destination's, and slowest international destination's,
  min/max_delivery_days from the listing's real shipping profile).
- **Physical listings only.** Digital/download listings don't ship, so this footer
  doesn't apply to them — confirmed with the user 2026-07-30 when bulk-adding this to
  itrat_etsy's catalog (39 physical listings got it; 8 digital SVG/clipart listings
  were explicitly excluded).
- **Applies to every skill that creates or rewrites a physical listing's description**
  (`etsy-create-listing`, `etsy-new-listing-copywriter`, `etsy-copy-listing`,
  `etsy-optimize-listing`) — append this block after the rest of the description is
  finalized, not before (it's a fixed footer, not part of the Copy QA Gate's drafted
  copy — don't run QA rewrites on this block itself, it's pasted verbatim every time
  except the two computed day ranges).
- **Every account, not just one shop** — this is a shop-wide policy applied uniformly,
  not something scoped to whichever account happened to request it first.
- Counts toward the description's overall length (see the 150-400 word ideal above for
  the *rest* of the description) — the footer itself is fixed overhead, roughly 130
  words, so keep the product-specific portion tight enough that the combined
  description doesn't balloon past what buyers will actually read.
