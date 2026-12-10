<!-- part of etsy-seo-standards.md; parent keeps the index -->
## Standard footer — DELIVERY TIME FRAME block (mandatory on every physical listing)

Every physical listing's description ends with this block. **It is generated, never typed or copied from another listing:**

```
node scripts/delivery-footer.mjs --profiles data/shops/<account>/profiles.json --shipping-id <id> --processing-id <id> --return-policy-id <id> --account <account>
node scripts/delivery-footer.mjs --record data/listings/<account>/<id>/record.json     # from a saved listing
```

Manual input when no saved profile file exists: `--shipping <saved get_shop_shipping_profile.json> --processing 3-4 --returns no --exchanges no`.

- Always: delivery days (processing + transit, computed) and a returns line that matches the listing's return policy.
- The EU/Vietnam warehouse line and the "we will create the one just for you" line appear **only** when `data/shops/<account>/shop-dna.json` has `footer_claims.intl_warehouses` / `footer_claims.custom_on_request` set to `true` (owner-confirmed). Absent = left out; do not ask, do not add them by hand.
- Paste the output unchanged after the description; Copy QA does not rewrite it. Digital listings have no footer.
- **Live listings are never changed automatically** to match this; only in an owner-confirmed update. Exact clone and publish-by-id keep the source's block.
