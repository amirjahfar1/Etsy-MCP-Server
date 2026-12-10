#!/usr/bin/env node
// Weekly review per shop from local files only (no API calls). Run snapshot.mjs and pull-sales.mjs first.
//   node scripts/weekly-review.mjs [--account <name>] [--days 7]
// Optional bookkeeping (local files only):
//   --account <a> --log "<what was done in Shop Manager>" [--listing <id>]   promotion/ads log, judged later
//   --account <a> --handled <transaction_id>                                 mark a review as answered
//   --set-cost <product_id> <unit_cost> [supplier_shipping]                  optional; adds the margin figures
import fs from "node:fs";
import path from "node:path";
import { ROOT, METRICS, day, usableShops, snapshotDates, readSnapshot, logRows, readLines, writeFileAtomic, arg, flag, tryJson, listDir } from "./_api.mjs";

const REGISTRY = path.join(ROOT, "data", "product-registry.json");
const today = day();
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
const shift = (d, n) => new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10);
const die = (m) => { console.error(m); process.exit(1); };
const median = (a) => { const v = [...a].sort((x, y) => x - y); return v.length ? (v[Math.floor((v.length - 1) / 2)] + v[Math.ceil((v.length - 1) / 2)]) / 2 : null; };
const signed = (n) => (n >= 0 ? `+${n}` : `${n}`);
const changesFile = (name) => path.join(METRICS, `${name}-changes.jsonl`);

if (flag("--set-cost")) {
  const i = process.argv.indexOf("--set-cost"), [id, cost, ship] = process.argv.slice(i + 1, i + 4);
  const hasShip = ship !== undefined && !ship.startsWith("--");
  const reg = tryJson(REGISTRY), p = (reg.products || []).find((x) => x.product_id === id);
  if (!p) die(`No product "${id}" in data/product-registry.json`);
  if (!(Number(cost) >= 0) || (hasShip && !(Number(ship) >= 0))) die("Cost and shipping must be numbers");
  p.unit_cost = Number(cost);
  if (hasShip) p.supplier_shipping = Number(ship);
  writeFileAtomic(REGISTRY, JSON.stringify(reg, null, 2) + "\n");
  console.log(`Saved cost for ${id}.`);
  process.exit(0);
}
if (flag("--log") || flag("--handled")) {
  const name = arg("--account");
  if (!name) die("--log and --handled need --account");
  await usableShops(name).catch((e) => die(e.message));
  if (flag("--log")) {
    const action = arg("--log");
    if (!action || action.startsWith("--")) die('Usage: --account <a> --log "<action>" [--listing <id>]');
    const f = changesFile(name), old = fs.existsSync(f) ? fs.readFileSync(f, "utf8").trim() : "";
    const row = { date: today, type: "promotion", action, listing_id: arg("--listing") ? Number(arg("--listing")) : undefined, fields: ["promotion"] };
    writeFileAtomic(f, (old ? old + "\n" : "") + JSON.stringify(row) + "\n");
    console.log("Logged.");
  } else {
    const rows = logRows(name, "reviews"), r = rows.find((x) => String(x.transaction_id) === arg("--handled"));
    if (!r) die("No stored review with that transaction_id");
    r.handled = today;
    writeFileAtomic(path.join(METRICS, name, "reviews.jsonl"), rows.map((x) => JSON.stringify(x)).join("\n") + "\n");
    console.log("Marked as handled.");
  }
  process.exit(0);
}

const window = Number(arg("--days")) || 7;
const products = tryJson(REGISTRY).products || [];
const costOf = (name, listingId) => {
  const p = products.find((x) => (x.listings || []).some((l) => l.account === name && String(l.listing_id) === String(listingId)));
  return p && typeof p.unit_cost === "number" ? p.unit_cost + (Number(p.supplier_shipping) || 0) : null;
};
const sold = (sales, from, to, listing) => sales.filter((s) => s.date > from && s.date <= to && (!listing || s.listing_id === String(listing)) && s.amount > (s.refunded || 0));
const units = (rows) => rows.reduce((n, s) => n + (s.quantity || 0), 0);
const revenue = (rows) => rows.reduce((n, s) => n + s.amount - (s.refunded || 0), 0);
// ledger lines that are Etsy charges: money going out that is not a payout, refund, payment or collected tax
const NOT_FEE = /disburse|payout|bill|recoup|reversal|refund|reserve|^payment|payment_gross|sales_tax|marketplace_tax|buyer_?tax/i;

function review(name) {
  const dates = snapshotDates(name);
  if (!dates.length) return console.log(`\n== ${name}: no snapshot yet (node scripts/snapshot.mjs --account "${name}")`);
  const last = dates.at(-1), latest = readSnapshot(name, last);
  const base = dates.filter((d) => d <= shift(last, -window)).at(-1) || (dates.length > 1 ? dates[0] : null);
  const prev = new Map((base ? readSnapshot(name, base) : []).map((r) => [r.listing_id, r]));
  const sales = logRows(name, "sales"), fees = logRows(name, "fees"), reviews = logRows(name, "reviews");
  const changes = readLines(changesFile(name));
  const active = latest.filter((r) => r.state === "active");
  const short = (r, n = 40) => String(r?.title || "").slice(0, n);
  const label = (r) => `${r.listing_id} ${short(r)}`;
  const actions = [];

  console.log(`\n== ${name}: ${active.length} active, numbers of ${last}${base ? ` against ${base}` : " (first snapshot, no comparison yet)"}`);
  if (daysBetween(last, today) > 2) console.log(`  Snapshot is ${daysBetween(last, today)} days old: run snapshot.mjs for current numbers.`);
  const recent = sold(sales, shift(today, -window), today);
  console.log(sales.length ? `  Sales, last ${window} days: ${units(recent)} units, ${revenue(recent).toFixed(2)} ${sales[0].currency || ""}` : "  Sales: none stored.");

  if (base) {
    const moved = active.filter((r) => prev.has(r.listing_id)).map((r) => ({ r, v: r.views - prev.get(r.listing_id).views, f: r.favorites - prev.get(r.listing_id).favorites }));
    console.log(`  Views ${signed(moved.reduce((n, m) => n + m.v, 0))}, favorites ${signed(moved.reduce((n, m) => n + m.f, 0))}`);
    for (const m of moved.filter((x) => x.v > 0 || x.f > 0).sort((a, b) => b.v - a.v).slice(0, 3)) console.log(`  Mover: ${label(m.r)} (views ${signed(m.v)}, favorites ${signed(m.f)})`);
    for (const r of latest.filter((x) => x.state !== "active" && prev.get(x.listing_id)?.state === "active")) {
      console.log(`  Left active: ${label(r)} (now ${r.state})`);
      actions.push(`Check why ${r.listing_id} is ${r.state}.`);
    }
    const edited = active.filter((r) => { const p = prev.get(r.listing_id); return p && (p.title_hash !== r.title_hash || p.tags_hash !== r.tags_hash) && !changes.some((c) => String(c.listing_id) === r.listing_id && c.date >= base); });
    if (edited.length) console.log(`  Title or tags changed without a change log line: ${edited.map((r) => r.listing_id).join(", ")}`);
  }

  const older = base && daysBetween(base, last) >= 14;
  const dead = active.filter((r) => r.created && daysBetween(r.created, today) >= 60 && !sold(sales, shift(today, -90), today, r.listing_id).length && (r.views <= 10 || (older && prev.has(r.listing_id) && r.views - prev.get(r.listing_id).views <= 0)));
  if (dead.length) {
    console.log(`  Dead (60+ days old, almost no views, no sale in 90 days): ${dead.length}`);
    for (const r of dead.slice(0, 5)) console.log(`    ${label(r)} (${r.views} views)`);
    actions.push(`Audit dead listing ${dead[0].listing_id}, then rework or retire it.`);
  }
  const expiring = active.filter((r) => r.ending && r.ending >= today && daysBetween(today, r.ending) <= 14);
  if (expiring.length) {
    console.log(`  Expiring within 14 days: ${expiring.map((r) => `${r.listing_id} (${r.ending})`).join(", ")}`);
    actions.push(`Decide on renewal of ${expiring.length} expiring listing(s).`);
  }
  const open = sales.filter((s) => !s.shipped && s.ship_by && !/cancel|refunded|completed/.test(s.status) && daysBetween(today, s.ship_by) <= 2);
  if (open.length) {
    const orders = new Map(open.map((s) => [s.receipt_id, s.ship_by]));
    console.log(`  Late-shipment risk, order (ship by): ${[...orders].slice(0, 5).map(([id, d]) => `${id} (${d})`).join(", ")}`);
    actions.unshift(`Ship or add tracking for ${orders.size} order(s).`);
  }
  const bad = reviews.filter((r) => r.rating <= 3 && !r.handled);
  if (bad.length) {
    console.log(`  Reviews of 3 stars or less not handled: ${bad.slice(0, 3).map((r) => `${r.rating}* listing ${r.listing_id} ${r.date} (id ${r.transaction_id})`).join("; ")}`);
    actions.unshift("Answer the low review(s) in Shop Manager, then mark them with --handled.");
  }
  const winners = new Map();
  for (const s of sold(sales, shift(today, -90), today)) winners.set(s.listing_id, (winners.get(s.listing_id) || 0) + s.quantity);
  const best = [...winners].sort((a, b) => b[1] - a[1])[0];
  if (best) actions.push(`Build on seller ${best[0]} ${short(latest.find((r) => r.listing_id === best[0]))} (${best[1]} units in 90 days): variant or related design.`);

  changeResults(name, changes, dates, latest, sales);
  margins(name, active, sales, fees);

  const stats = readLines(path.join(METRICS, name, "stats.jsonl")).at(-1);
  if (stats) console.log(`  Last Stats/Ads entry: ${JSON.stringify(stats)}`);
  if (actions.length) console.log("  Next actions:\n" + actions.slice(0, 5).map((a, i) => `    ${i + 1}. ${a}`).join("\n"));
}

// protocol: _shared/measurement-guide.md
function changeResults(name, changes, dates, latest, sales) {
  const rows = changes.filter((c) => c.date && daysBetween(c.date, today) <= 90).slice(-8);
  if (!rows.length) return;
  console.log("  Changes and promotions:");
  const snap = (d) => (d ? new Map(readSnapshot(name, d).map((r) => [r.listing_id, r])) : new Map());
  for (const c of rows) {
    const n = daysBetween(c.date, today), id = c.listing_id == null ? null : String(c.listing_id);
    const what = c.type === "promotion" ? c.action : `${(c.fields || []).join("+")} change`;
    const head = `    ${c.date} ${id || "shop"} ${what}:`;
    if (n < 14) { console.log(`${head} too early (first look ${shift(c.date, 14)}, judge ${shift(c.date, 28)})`); continue; }
    const after = units(sold(sales, c.date, today, id)), before = units(sold(sales, shift(c.date, -n), c.date, id));
    const salesText = sales.length ? `, units ${before} before -> ${after} after` : "";
    if (!id) { console.log(`${head} ${n} days${salesText || ", no sales data"}`); continue; }
    const atDate = dates.filter((d) => d <= c.date && daysBetween(d, c.date) <= 7).at(-1);
    const at = snap(atDate), start = at.get(id)?.views ?? c.baseline?.views, now = latest.find((r) => r.listing_id === id);
    if (!now || start == null) { console.log(`${head} no baseline views${salesText}`); continue; }
    const gained = now.views - start, span = daysBetween(atDate || c.date, dates.at(-1));
    let text = `${head} views ${signed(gained)} in ${span} days${salesText}`;
    const oldDate = atDate && dates.filter((d) => daysBetween(d, atDate) >= 14).at(-1);
    if (oldDate && span >= 14) {
      const old = snap(oldDate);
      const rate = (key) => { const a = old.get(key), b = at.get(key), z = latest.find((r) => r.listing_id === key); if (!a || !b || !z) return null; const was = (b.views - a.views) / daysBetween(oldDate, atDate); return was > 0 ? (z.views - b.views) / span / was : null; };
      const own = rate(id), touched = new Set(changes.filter((x) => x.date >= oldDate).map((x) => String(x.listing_id)));
      const control = median(latest.filter((r) => !touched.has(r.listing_id)).map((r) => rate(r.listing_id)).filter((x) => x != null));
      if (own != null && control != null) text += `, rate x${own.toFixed(2)} (unchanged listings x${control.toFixed(2)})${n >= 28 ? (own >= 1.5 * control && gained >= 10 ? " = worked" : " = no clear effect") : " (judge at 28 days)"}`;
    } else text += " (no before-rate: direction only)";
    console.log(text);
  }
}

// only when unit costs were supplied; otherwise nothing is shown and nothing is asked
function margins(name, active, sales, fees) {
  const rows = active.map((r) => ({ r, cost: costOf(name, r.listing_id) })).filter((x) => x.cost != null);
  if (!rows.length) return;
  const from = shift(today, -90), rev = revenue(sold(sales, from, today));
  const currency = rows[0].r.currency, charges = fees.filter((f) => f.date > from && !NOT_FEE.test(f.type) && f.currency === currency);
  const rate = rev > 0 && charges.length ? Math.max(0, -charges.reduce((n, f) => n + f.amount, 0)) / rev : null;
  console.log(`  Margin per unit = price - ${rate == null ? "cost (Etsy fees NOT deducted, no fee data)" : `Etsy charges (${(rate * 100).toFixed(1)}% of sales, last 90 days) - cost`}; also the most an ad sale may cost:`);
  const out = rows.map(({ r, cost }) => ({ r, cost, margin: r.price * (1 - (rate || 0)) - cost })).sort((a, b) => a.margin - b.margin);
  for (const x of out.slice(0, 10)) console.log(`    ${x.r.listing_id} ${String(x.r.title || "").slice(0, 30)}: price ${x.r.price}, cost ${x.cost.toFixed(2)}, margin ${x.margin.toFixed(2)} ${currency || ""}`);
  if (out.length > 10) console.log(`    (${out.length - 10} more with higher margin)`);
}

const names = arg("--account") ? [arg("--account")] : (await usableShops()).map((s) => s.name);
const list = names.length ? names : listDir(METRICS).filter((n) => snapshotDates(n).length);
if (!list.length) console.log("No shops to review.");
for (const n of list) review(n);
