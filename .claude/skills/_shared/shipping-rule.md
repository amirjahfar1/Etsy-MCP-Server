# Shipping rule (the ONLY place the free / $5 country list lives)

Owner instruction, 2026-12-03. Applies to every **new physical listing** on every account, product type and supplier. Other skills and guides link here; never copy the list.
It replaces: jewelry "US free / rest $5, 3-5 + 10-15 days", the "AliExpress Shipping" flat table (US/GB free, EU 4.99, rest 9.99), the Merchize shipping markup and "ROW $10-15", the 2026-08-03 "secondary_cost $5 on every destination" rule, and the 3-5 day processing default.

## Country list
**Status: APPROVED by the owner, 2026-12-03** (US and UK stay free by the owner's choice although duty/VAT applies there). Shipping-profile writes still follow the normal table confirmation.

| Destination | Profile entry | Buyer pays (first item / extra item) |
|---|---|---|
| United States | `destination_country_iso: US` | free (0 / 0) |
| United Kingdom | `destination_country_iso: GB` | free (0 / 0) |
| Japan | `destination_country_iso: JP` | free (0 / 0) |
| Canada | `destination_country_iso: CA` | 5 / 5 |
| New Zealand | `destination_country_iso: NZ` | 5 / 5 |
| Australia | `destination_country_iso: AU` | 5 / 5 |
| European Union | `destination_region: eu` | 5 / 5 |
| Europe outside the EU | `destination_region: non_eu` | 5 / 5 |
| Everywhere else | catch-all (no country, no region) | 5 / 5 |

Criterion: free where the order costs the owner no extra import duty/VAT; 5 where AliExpress adds it.

**Facts to know (web check 2026-12-03, mostly secondary sources):**
- US: the duty-free low-value exemption is suspended; AliExpress parcels are dutiable. US "free" is the owner's choice, not a no-cost country.
- UK: 20% VAT applies on parcels up to GBP 135 (customs duty relief ends by 2028). UK "free" is also the owner's choice.
- EU: VAT plus a EUR 3 duty per item type since 2026-07-01. Australia and New Zealand: GST on low-value imports. Canada: GST/HST above CAD 20.
- Japan: parcels up to JPY 10,000 are exempt from duty and consumption tax (a change is planned around 2028): free.
- Countries inside "everywhere else" were not checked one by one.

## Amounts, timing, origin
- **Amount:** 5 means USD 5.00. `primary_cost` is in the **shop's currency**: on a non-USD shop, show the amount you intend to send and ask first.
- **Processing:** 3-4 days (processing profile min 3 / max 4).
- **Delivery (transit, processing not included):** `min_delivery_days: 8`, `max_delivery_days: 12` on every destination.
- **DELIVERY TIME FRAME block** therefore reads 11-16 business days (about 2 to 3 weeks) for both lines. Still compute it from the profiles actually attached.
- **Origin:** keep the account's existing `origin_country_iso` / `origin_postal_code`; if the account has no profile, ask.

## Which profile to use (every create / copy)
**One profile per account, created only once.** First `node scripts/shipping-profile.mjs get <account>`. If nothing is saved (or the saved id is gone from live), save the `get_shop_shipping_profiles` answer to a file and run `node scripts/shipping-profile.mjs find <account> <file> [--amount N]`: it reuses and remembers a match, or prints the destinations to create. After creating, run `find` again so the id is remembered.
1. `get_shop_shipping_profiles` and `get_processing_profiles` on the target account.
2. A shipping profile **matches** only if every row above has the same cost and 8-12 delivery days, with nothing extra that charges differently. A processing profile matches only at 3-4. Match by content, not by title.
3. Match found: reuse its id.
4. No match: create a new one (table-confirmed write), title `Worldwide Shipping 8-12 Days` (never a supplier or "dropshipping" word). **Never edit an existing profile to fit**: live listings use it.
5. No 3-4 processing profile: `create_processing_profile` `{min_processing_time: 3, max_processing_time: 4, readiness_state: "made_to_order"}` (confirmed write; keep the readiness state the account already uses if it differs).

## How to create (API)
`create_shop_shipping_profile` needs `title`, `origin_country_iso`, `origin_postal_code`, `primary_cost`, `secondary_cost`, one real `destination_country_iso` (US), `min_delivery_days`, `max_delivery_days`. Then one `create_shipping_profile_destination` per remaining row, catch-all last. `secondary_cost` can never exceed `primary_cost`. Errors: `api-gotchas-shop-orders.md`. Read the profile back and compare with the table. Not yet tried live: the `non_eu` region next to the separate GB entry.

## Not covered
Digital listings; `etsy-clone-exact` and `etsy-publish-by-id` (copy the source "as it is"); listings already live (changed only when the owner asks); a one-off exception written in a product's `NOTES`.
