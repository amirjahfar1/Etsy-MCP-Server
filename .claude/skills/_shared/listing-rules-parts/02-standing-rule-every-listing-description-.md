<!-- part of listing-rules.md; parent keeps the index -->
## Standing rule — every listing description carries a computed DELIVERY TIME FRAME block (explicit user instruction, 2026-07-30)

Every listing's description — on `create_draft_listing`, and any later `update_listing` that touches the description — ends with a `DELIVERY TIME FRAME` block. This is mandatory, not optional, for every skill/flow that writes a description (`etsy-create-listing`, `etsy-new-listing-copywriter`, `etsy-copy-listing`, `etsy-optimize-listing`, `etsy-seasonal-keywords`, or any ad-hoc description edit) — never ship a description without it. Run this as part of Copy QA, not a step that can be skipped because the user didn't ask for it explicitly on a given turn.

The block's boilerplate text is fixed, verbatim every time except the two day-range placeholders:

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

**The `<US_MIN>-<US_MAX>` and `<INTL_MIN>-<INTL_MAX>` numbers are computed per listing, never hardcoded or copied from a previous listing's block.** Add that listing's real processing-profile min/max days (the `readiness_state_id`/processing profile actually attached to this listing) to its real shipping-profile transit days (`get_shop_shipping_profile`'s destinations): use the **US destination's** `min_delivery_days`/`max_delivery_days` for the US line, and the **slowest international destination's** (typically the catch-all/ROW, or EU if ROW isn't set) for the International line — then convert that day range to an approximate week count for the `<INTL_WEEKS>` parenthetical (e.g. 9-19 days → "about 1.5 to 3 weeks"). A different shipping or processing profile means different numbers — recompute every time, don't reuse another listing's figures.

**This block's "we do not accept returns or exchanges" line must match the listing's actual `return_policy_id`.** Before attaching this block, check the return policy being used on the listing: if it accepts returns/exchanges, that directly contradicts this boilerplate — flag the conflict to the user rather than silently shipping a self-contradictory listing (own no-returns policy vs. a return policy that says otherwise). This shop keeps both a returns-accepted and a no-returns `return_policy_id` (see `get_shop_return_policies`) specifically so a made-to-order/no-returns listing can use the matching one.
