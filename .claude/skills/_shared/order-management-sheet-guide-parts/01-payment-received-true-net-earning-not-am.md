<!-- part of order-management-sheet-guide.md; parent keeps the index -->
### Payment Received — true net earning, not `amount_net` (explicit user instruction, 2026-08-02)

**`get_payment_by_receipt`'s `amount_net` field is INCOMPLETE and must never be
written into the `Payment Received` column directly.** Confirmed live against
Etsy's own Shop Manager "Earnings" screen for a real receipt (gross $30.32 →
Etsy showed "You earned $21.53"): `amount_net` only accounts for the
Payment Processing Fee (and, inconsistently, sometimes sales tax pass-through
— see below) — it never subtracts the **Transaction Fee** or the
**Offsite Ads Fee** (when the order carries one), both of which are real
deductions Etsy takes before the seller ever sees the money. Using
`amount_net` as-is overstates earnings, in the observed cases by $1.50–$6.50
per order.

**The correct figure requires pulling itemized ledger entries** via
`get_payment_ledger_entries` and summing everything that actually belongs to
that receipt/payment:

1. `get_payment_by_receipt` (account, receipt_id) → `payment_id`,
   `amount_gross`, `buyer_currency` (for the number format), `create_timestamp`.
2. `get_receipt_transactions_by_receipt` (account, receipt_id) → every
   line-item's `transaction_id` (a multi-item receipt has more than one).
3. `get_payment_ledger_entries` (account, `min_created`: create_timestamp −120,
   `max_created`: create_timestamp +3600 — widen to +86400 if nothing turns up)
   → the ledger entries posted around that payment.
4. Sum: the `PAYMENT_GROSS` entry (`reference_type: "shop_payment"`,
   `reference_id: payment_id`) **minus** every entry tied to this receipt/
   payment/transaction — `PAYMENT_PROCESSING_FEE` (`reference_type:
   "processing_fee"`, `reference_id: payment_id`), every `transaction`-type
   entry (`reference_type: "transaction"`, `reference_id` in this receipt's
   transaction_ids — one per line item), `shipping_transaction`
   (`reference_type: "receipt"`, `reference_id: receipt_id`), `sales_tax`
   (same reference pattern, present whenever the order had tax), `buyer_fee`
   (same reference pattern — confirmed live 2026-08-03, a newer Etsy ledger
   line not documented anywhere else in this project; it's a real deduction
   from the seller's balance, same as sales_tax/shipping_transaction, not a
   pass-through to ignore), and `offsite_ads_fee` (same pattern, only present
   on some orders — don't treat its absence as an error). **Exclude** anything
   with `reference_type: "listing"` (e.g. `renew_sold_auto`, `listing_refund`)
   — those are listing-level fees, not part of this order's earnings.
   **Do not skip the `transaction` or `shipping_transaction` deductions** —
   confirmed live 2026-08-03: a sync miscalculated `Payment Received` by
   summing only `PAYMENT_GROSS − PAYMENT_PROCESSING_FEE − sales_tax` (and
   `buyer_fee` when present), silently dropping the `transaction`-type and
   `shipping_transaction` entries — overstating net earning by $1.42–$4.38
   per receipt in the observed cases. Every entry tied to the receipt/payment
   must be included, not just the "obvious" fee-named ones.
5. The result, divided by 100 (ledger amounts are in minor units), is the
   true `Payment Received` figure.

**Known API quirk — the ledger's own `currency` field is unreliable for
foreign-currency receipts.** Every `get_payment_ledger_entries` result
reports `"currency": "USD"` regardless of the payment's actual currency —
confirmed live: a GBP receipt's ledger `PAYMENT_GROSS` amount numerically
matched its `amount_gross` in GBP exactly (not FX-converted to real USD), so
the entries are genuinely in the original buyer currency, just mislabeled.
**Always source the currency for number-formatting from
`get_payment_by_receipt`'s `buyer_currency` field, never from the ledger
entries' own `currency` field.**

This read/aggregate job (multiple receipts × multiple chained API calls
each) is exactly the kind of bulk research task that belongs to a **Haiku**
subagent per CLAUDE.md's model-usage rule — delegate it, don't do the
per-receipt ledger math in the main thread.

### Fulfillment Status taxonomy (STRICT wording — the dashboard depends on it)

Derive from the **receipt's own fields**, not just `is_shipped`/`is_paid`:

- `is_paid` is `false` → **`Unpaid`**
- `is_paid` is `true`, `is_shipped` is `false` → **`Pending`**
- `is_shipped` is `true` **and** the receipt's raw `status` field is *not*
  `"Completed"` → **`Shipped`**
- the receipt's raw `status` field **is** `"Completed"` → **`Delivered`**
  (Etsy only sets this once the order is fully closed out — don't infer
  Delivered from `is_shipped` alone, a shipped-but-not-yet-`Completed`
  receipt is still `Shipped`)
- if `refunds` is non-empty, append `" (Refunded)"` to whichever of the
  above was computed (e.g. `"Shipped (Refunded)"`)

This four-state taxonomy (plus the manual `Order Placed?`/`Tracking Number`
columns) is exactly what the **Index tab dashboard** (below) counts — don't
invent new status words without updating the dashboard formulas too.
