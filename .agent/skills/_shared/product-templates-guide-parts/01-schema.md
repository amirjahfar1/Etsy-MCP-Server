<!-- part of product-templates-guide.md; parent keeps the index -->
## Schema

```json
{
  "product_name": "<human name, e.g. \"Welcome Sign\">",
  "source_url": "<the supplier/product page this was built from>",
  "supplier": "<e.g. \"Merchize\", or null if not sourced from one>",
  "product_type": "physical | download | both",
  "first_created": "<ISO date>",
  "last_updated": "<ISO date>",
  "listing_data": {
    "taxonomy_id": 0,
    "taxonomy_path": "<e.g. \"Home & Living > Home Decor > Wall Decor > Wall Hangings > Signs\">",
    "who_made": "i_did | someone_else | collective",
    "when_made": "made_to_order | ...",
    "materials": ["..."],
    "styles": ["..."],
    "title": "<exact copy-paste title>",
    "tags": ["<13 tags>"],
    "description": "<exact copy-paste description>"
  },
  "images": {
    "source_urls": ["<original supplier image URLs, for re-downloading if the local cache is gone>"],
    "local_files": ["<absolute local paths used at upload time, if still present>"],
    "alt_texts": ["<matching alt_text per image, same order>"],
    "video_source_url": null,
    "video_local_file": null
  },
  "variants": {
    "axes": [
      {"name": "<e.g. \"Type\">", "property_type": "standard | custom", "property_id": 0, "values": ["..."]}
    ],
    "price_on_property": true,
    "sku_on_property": true,
    "combinations": [
      {"sku": "<sku>", "values": {"<axis name>": "<value>"}, "base_cost": 0, "price": 0, "quantity": 999}
    ],
    "pricing_formula": "<plain-language note, e.g. \"base_cost + $10 flat markup, user-specified\">",
    "pricing_markup": {
      "base_markup_type": "flat | percent",
      "base_markup_value": 0,
      "shipping_markup_applied": false,
      "notes": "<e.g. \"Tier 1 base cost + $8 flat, shipping passed through with no markup\" — see etsy-create-listing Step 3's mandatory supplier-sheet + markup-question workflow>"
    }
  },
  "shipping_template": {
    "profile_title": "<always name it after the product, e.g. \"Welcome Sign Shipping\" — never a generic name like \"Standard Shipping\", so a same-name lookup on a new account can identify a match at a glance>",
    "origin_country_iso": "US",
    "origin_postal_code": "<if applicable>",
    "processing_days": {"min": 0, "max": 0},
    "destinations": [
      {"destination_country_iso": "<or omit>", "destination_region": "<or omit>", "primary_cost": 0, "secondary_cost": 0, "min_delivery_days": 0, "max_delivery_days": 0}
    ],
    "note": "shipping_profile_id and readiness_state_id are account-specific — never reuse the numeric IDs across accounts, only this template's shape. This shape is self-sufficient: every country/region/cost/delivery-day field a fresh create_shop_shipping_profile call needs is already here, so reusing it on a new account never requires re-asking the user for rates."
  },
  "supplier_sku_sheet_path": "<absolute local path to a supplier cost/SKU spreadsheet — REQUIRED (not null) whenever supplier is \"Merchize\", since every Merchize product ships one; see etsy-create-listing Step 3 for the mandatory read-before-pricing workflow. Null only for suppliers/products that genuinely have no such sheet.>",
  "personalization_research": {
    "common_fields": ["<e.g. \"name/text input\", \"color choice\", \"font choice\" — from etsy-new-listing-copywriter Step 2's competitor tally, fields in at least half the benchmark sample>"],
    "optional_fields": ["<e.g. \"hardware/attachment type\", \"multiple names\" — 1-2 listings only>"],
    "supplier_capability_notes": "<what the supplier's own product page said about how a buyer's personalization reaches production (auto per-order vs. shop hand-builds from a template) per etsy-create-listing Step 3, or \"unconfirmed — verify with supplier\" if the page didn't say>"
  },
  "published_listings": [
    {
      "account": "<connected account name>",
      "shop_id": 0,
      "listing_id": 0,
      "url": "<etsy listing URL>",
      "shipping_profile_id": 0,
      "readiness_state_id": 0,
      "published_date": "<ISO date>"
    }
  ]
}
```
