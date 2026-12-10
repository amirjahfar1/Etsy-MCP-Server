#!/usr/bin/env node
// Daily numbers for every active listing: views, favorites, price, quantity, state, title/tag fingerprint.
// Writes data/metrics/<account>/<YYYY-MM-DD>.json. Read-only on Etsy.
//   node scripts/snapshot.mjs [--account <name>] [--auto]
import { runPerShop, pages, listingRow, writeSnapshot, snapshotDates, readSnapshot } from "./_api.mjs";

await runPerShop("snapshot", async ({ name, shopId }, get) => {
  const live = await pages(get, `/application/shops/${shopId}/listings`, { state: "active" });
  const rows = live.map(listingRow);
  // listings that were active last time and are not now: record where they went
  const last = snapshotDates(name).at(-1);
  const here = new Set(rows.map((r) => r.listing_id));
  const gone = last ? readSnapshot(name, last).filter((r) => r.state === "active" && !here.has(r.listing_id)) : [];
  const notes = [];
  for (let i = 0; i < gone.length; i += 100) {
    const batch = gone.slice(i, i + 100);
    const res = await get("/application/listings/batch", { listing_ids: batch.map((r) => r.listing_id).join(",") });
    const found = new Map((res.results || []).map((l) => [String(l.listing_id), l]));
    for (const r of batch) {
      const row = found.has(r.listing_id) ? listingRow(found.get(r.listing_id)) : { ...r, state: "removed" };
      rows.push(row);
      if (row.state !== "active") notes.push(`listing ${r.listing_id} is no longer active (now ${row.state}): ${r.title}`);
    }
  }
  writeSnapshot(name, rows, shopId);
  return { summary: `${live.length} active listings saved`, notes };
});
