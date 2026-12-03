#!/usr/bin/env node
// Does this account already have the one shipping profile of .claude/skills/_shared/shipping-rule.md? Remember it, so it is created only once.
// No API calls. The country list and costs are read from the rule file (the only place they are written).
//   node scripts/shipping-profile.mjs get <account>
//   node scripts/shipping-profile.mjs find <account> <saved get_shop_shipping_profiles.json> [--amount 5]
import fs from "node:fs";
import path from "node:path";
import { ROOT, exists, tryJson, arg } from "./_lib.mjs";

const [cmd, account, file] = process.argv.slice(2);
if (!["get", "find"].includes(cmd) || !account || (cmd === "find" && !file)) { console.error("Usage: shipping-profile.mjs get <account> | find <account> <profiles.json> [--amount 5]"); process.exit(2); }
const store = path.join(ROOT, "data", "shipping-profiles.json");
const saved = exists(store) ? tryJson(store) || {} : {};
if (cmd === "get") { console.log(saved[account] ? JSON.stringify(saved[account]) : "NONE saved: run find"); process.exit(saved[account] ? 0 : 1); }

const rule = fs.readFileSync(path.join(ROOT, ".claude", "skills", "_shared", "shipping-rule.md"), "utf8");
const amount = Number(arg("--amount") || 5);
const want = new Map();
for (const line of rule.split(/\r?\n/)) {
  const cells = line.split("|").map((x) => x.trim());
  if (cells.length < 5) continue;
  const m = /destination_(?:country_iso|region): (\w+)/.exec(cells[2]);
  const key = m ? m[1] : /^catch-all/.test(cells[2]) ? "else" : null;
  if (key) want.set(key, /^free/.test(cells[3]) ? 0 : amount);
}
if (!want.size) { console.error("No country table found in shipping-rule.md"); process.exit(2); }

const money = (c) => c.amount / c.divisor;
const keyOf = (d) => d.destination_country_iso || (d.destination_region && d.destination_region !== "none" ? d.destination_region : "else");
const matches = (p) => !p.is_deleted && p.shipping_profile_destinations?.length === want.size && p.shipping_profile_destinations.every((d) => {
  const cost = want.get(keyOf(d));
  return cost !== undefined && money(d.primary_cost) === cost && money(d.secondary_cost) === cost && d.min_delivery_days === 8 && d.max_delivery_days === 12;
}) && new Set(p.shipping_profile_destinations.map(keyOf)).size === want.size;

const data = tryJson(path.resolve(file));
const hit = (data?.results || []).find(matches);
if (hit) saved[account] = { shipping_profile_id: hit.shipping_profile_id, title: hit.title };
else delete saved[account];
fs.mkdirSync(path.dirname(store), { recursive: true });
fs.writeFileSync(store, JSON.stringify(saved, null, 2) + "\n");
if (hit) { console.log(`MATCH ${hit.shipping_profile_id} "${hit.title}": reuse it, do not create another.`); process.exit(0); }
console.log("NO MATCH: create once (confirmed write) with these destinations, 8-12 days:");
for (const [k, c] of want) console.log(`  ${k}: ${c} / ${c}`);
process.exit(1);
