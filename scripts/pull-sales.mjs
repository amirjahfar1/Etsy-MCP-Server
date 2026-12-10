#!/usr/bin/env node
// Sales, fees and review ratings into data/metrics/<account>/{sales,fees,reviews}.jsonl. Read-only on Etsy.
// Stored: listing, quantity, amounts, dates, ship country, rating. NEVER buyer name, email, address, messages,
// personalization text or review text.
//   node scripts/pull-sales.mjs [--account <name>] [--auto] [--full]
import path from "node:path";
import { runPerShop, pages, money, day, saveRows, writeFileAtomic, tryJson, flag, ROOT, METRICS } from "./_api.mjs";

const DAY = 86400;
const registry = tryJson(path.join(ROOT, "data", "product-registry.json")).products || [];

function saleRows(receipt, account) {
  const tx = receipt.transactions || [];
  const gross = tx.map((t) => (money(t.price) || 0) * (t.quantity || 1) - (Number(t.shop_coupon) || 0));
  const total = gross.reduce((a, b) => a + b, 0);
  const status = String(receipt.status || "").toLowerCase();
  const refund = (receipt.refunds || []).reduce((s, r) => s + (money(r.amount) || 0), 0);
  return tx.map((t, i) => ({
    transaction_id: String(t.transaction_id), receipt_id: String(receipt.receipt_id), listing_id: String(t.listing_id),
    product_id: registry.find((p) => (p.listings || []).some((l) => l.account === account && String(l.listing_id) === String(t.listing_id)))?.product_id,
    quantity: t.quantity, amount: +gross[i].toFixed(2), shipping: money(t.shipping_cost), currency: t.price?.currency_code,
    refunded: status === "fully refunded" || status === "canceled" ? +gross[i].toFixed(2) : total ? +Math.min(gross[i], (refund * gross[i]) / total).toFixed(2) : 0,
    date: day((receipt.created_timestamp ?? receipt.create_timestamp) * 1000), country: receipt.country_iso || null, status,
    shipped: Boolean(receipt.is_shipped), ship_by: t.expected_ship_date ? day(t.expected_ship_date * 1000) : null,
    shipped_on: t.shipped_timestamp ? day(t.shipped_timestamp * 1000) : null,
    updated: receipt.updated_timestamp ?? receipt.update_timestamp,
  }));
}
const feeRow = (e) => ({
  entry_id: String(e.entry_id), date: day((e.created_timestamp ?? e.create_date) * 1000), amount: e.amount / 100, currency: e.currency,
  // short type codes only; free text is not stored
  type: [e.ledger_type, e.description].find((x) => /^[A-Za-z0-9_ :-]{1,40}$/.test(x || "")) || "other",
  ref_type: e.reference_type || null, ref_id: e.reference_id ? String(e.reference_id) : null,
});

await runPerShop("pull-sales", async ({ name, shopId }, get) => {
  const stateFile = path.join(METRICS, name, "pull-state.json");
  const old = flag("--full") ? {} : tryJson(stateFile), state = old.__error__ ? {} : old;
  const now = Math.floor(Date.now() / 1000), notes = [], got = [];
  const save = (k) => { state[k] = now; writeFileAtomic(stateFile, JSON.stringify(state) + "\n"); };
  const part = async (label, fn) => { try { got.push(await fn()); } catch (e) { notes.push(`${label} not pulled: ${e.message}`); } };

  await part("orders", async () => {
    const receipts = await pages(get, `/application/shops/${shopId}/receipts`, { was_paid: true, min_last_modified: state.orders ? state.orders - 3 * DAY : undefined });
    const added = saveRows(name, "sales", receipts.flatMap((r) => saleRows(r, name)));
    save("orders");
    return `${added} new order lines`;
  });
  await part("fees", async () => {
    let added = 0;
    for (let from = state.fees ? state.fees - 3 * DAY : now - 365 * DAY; from < now; from += 30 * DAY) {
      const entries = await pages(get, `/application/shops/${shopId}/payment-account/ledger-entries`, { min_created: from, max_created: Math.min(from + 30 * DAY, now) });
      added += saveRows(name, "fees", entries.map(feeRow));
    }
    save("fees");
    return `${added} new ledger lines`;
  });
  await part("reviews", async () => {
    const since = state.reviews;
    const reviews = await pages(get, `/application/shops/${shopId}/reviews`, { min_created: since ? since - 3 * DAY : undefined });
    const rows = reviews.map((r) => ({ transaction_id: String(r.transaction_id), listing_id: String(r.listing_id), rating: r.rating, date: day((r.created_timestamp ?? r.create_timestamp) * 1000), has_text: Boolean(r.review), updated: r.updated_timestamp ?? r.update_timestamp }));
    const added = saveRows(name, "reviews", rows);
    if (since) for (const r of rows.filter((x) => x.rating <= 3 && x.updated > since)) notes.push(`new ${r.rating}-star review on listing ${r.listing_id} (${r.date})`);
    save("reviews");
    return `${added} new reviews`;
  });
  if (!got.length) throw new Error(notes.join("; "));
  return { summary: got.join(", "), notes };
});
