<!-- part of SKILL.md Step 3; read only for Merchize or another supplier that ships a SKU/pricing sheet -->
**Supplier SKU/pricing sheet — mandatory first, when sourced from Merchize (or any supplier that ships one)**

Before asking anything else in this step: if the product came from Merchize
(or the user names another supplier that provides a per-product SKU/pricing
spreadsheet), **that sheet is a hard requirement, not optional** — never
build variants, a price, or a shipping profile from memory, estimation, or
a prior listing's numbers. Ask for the absolute local path to the file (or
the pasted data) and read it before continuing with anything else in this
step.

Merchize's sheet format (confirmed from the shop's real files):

- Columns: `SKU product`, `Printing method`, `SIZES`, `SKU variant` — one row
  per variant combination.
- **Tier-wise pricing** — Merchize prices vary by order-volume tier; **this
  shop always uses Tier 1** pricing. Confirm the sheet's Tier 1 column/section
  before reading any cost — never pull a different tier's numbers by mistake.
- Per-product, also unique and required reading: **base cost**, **shipping
  cost** (varies by destination country/region — read every row/column
  Merchize provides, don't assume one flat worldwide rate), **minimum/maximum
  production time**, and **extra item cost** (the marginal cost for each
  additional unit in the same order — this maps to the Etsy shipping
  profile's `secondary_cost`, distinct from the first-item `primary_cost`).

**Also check the supplier's own product page for what it needs to actually
personalize the item** — separate from pricing/shipping. Look for the
supplier's own "customizable"/"design template"/"mockup" instructions (e.g.
Merchize product pages link a "Download Mockup & Template" file and note
whether printing is DTF/DTG, and whether it's produced per-order or from a
design prepared once). This tells you whether a buyer's Etsy
personalization-box text (a name, initials, a date) actually flows through
to production automatically, or whether the shop has to manually build each
order's artwork from the template before sending it to the supplier — **don't
assume either way.** If the supplier's page doesn't say and it isn't
obvious, flag this as an open question for the user before promising a
personalization box the shop can't actually service unattended.

Once the sheet is read, **before building any price payload, ask for the base price markup** (exact flat amount or percentage; never assume one), compute `price = base_cost + markup` or `base_cost * (1 + pct)` per SKU and state the formula in the confirmation payload. **Shipping is never taken from the sheet or marked up: it follows `../../_shared/shipping-rule.md`.**
