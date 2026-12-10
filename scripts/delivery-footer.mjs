#!/usr/bin/env node
// Print the DELIVERY TIME FRAME footer from the listing's REAL processing and shipping profiles. No API calls, no writes.
//   node scripts/delivery-footer.mjs --record <record.json> --account <name>
//   node scripts/delivery-footer.mjs --profiles data/shops/<a>/profiles.json --shipping-id N --processing-id N --return-policy-id N --account <name>
// Overrides / manual numbers: --shipping <saved get_shop_shipping_profile.json>  --processing 3-4  --returns yes|no  --exchanges yes|no  --deadline 30
// Optional claim lines appear only when shop-dna.json has footer_claims.intl_warehouses / footer_claims.custom_on_request = true.
import path from "node:path";
import { ROOT, readJson, arg, flag } from "./_lib.mjs";
import { footerClaims } from "./listing-lint.mjs";

const die = (m) => { console.error("✘ " + m); process.exit(2); };
const DATA = path.resolve(arg("--data") || path.join(ROOT, "data"));
const load = (p) => { // a plain JSON file or a saved MCP tool result ([{type:"text",text}])
  const v = readJson(path.resolve(p));
  return Array.isArray(v) && v[0]?.text ? JSON.parse(v.map((x) => x.text).join("")) : v;
};
const rec = arg("--record") ? load(arg("--record")) : {};
const prof = arg("--profiles") ? load(arg("--profiles")) : null;
const pick = (list, key, id, label) => (list || []).find((x) => String(x[key]) === String(id)) || die(`${label} ${id} not found in --profiles`);

let ship = rec.shipping_profile, proc = rec.processing_profile, ret = rec.return_policy;
if (prof) {
  if (arg("--shipping-id")) ship = pick(prof.shipping_profiles, "shipping_profile_id", arg("--shipping-id"), "shipping profile");
  if (arg("--processing-id")) proc = pick(prof.processing_profiles, "readiness_state_id", arg("--processing-id"), "processing profile");
  if (arg("--return-policy-id")) ret = pick(prof.return_policies, "return_policy_id", arg("--return-policy-id"), "return policy");
}
if (arg("--shipping")) ship = load(arg("--shipping"));
const dests = ship?.destinations || ship?.shipping_profile_destinations || [];
const manual = /^(\d+)-(\d+)$/.exec(arg("--processing") || "");
const pMin = manual ? +manual[1] : proc?.min_processing_days, pMax = manual ? +manual[2] : proc?.max_processing_days;
if (!dests.length) die("no shipping destinations: give --record, --profiles with --shipping-id, or --shipping");
if (pMin == null || pMax == null) die("no processing days: give --record, --processing-id or --processing 3-4");

const yes = (v) => /^(yes|true|1)$/i.test(v);
const returns = arg("--returns") ? yes(arg("--returns")) : ret?.accepts_returns;
const exchanges = arg("--exchanges") ? yes(arg("--exchanges")) : ret?.accepts_exchanges ?? (arg("--returns") ? returns : undefined);
const deadline = arg("--deadline") || ret?.return_deadline;
if (returns === undefined || exchanges === undefined) die("no return policy: give --record, --return-policy-id or --returns yes|no (the returns line must match the listing)");

const isCatchAll = (d) => !d.destination_country_iso && (!d.destination_region || d.destination_region === "none");
const us = dests.find((d) => d.destination_country_iso === "US") || dests.find(isCatchAll);
const intl = dests.filter((d) => d.destination_country_iso !== "US");
const range = (d) => {
  if (d.min_delivery_days == null || d.max_delivery_days == null) die("a destination has no delivery days (carrier-calculated): pass the numbers through a profile that has them");
  return [pMin + d.min_delivery_days, pMax + d.max_delivery_days];
};
const slowest = intl.map(range).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0];
if (!us && !slowest) die("no usable destination");
const u = us ? range(us) : null;
const weeks = ([lo, hi]) => { const a = Math.floor((lo / 5) * 2) / 2, b = Math.round((hi / 5) * 2) / 2; return a >= b ? `${b} weeks` : `${a} to ${b} weeks`; };

const parts = [];
if (u) parts.push(`${u[0]}-${u[1]} business days within US`);
if (slowest) parts.push(`${slowest[0]}-${slowest[1]} business days (about ${weeks(slowest)}) for International shipping`);
const claims = footerClaims(arg("--account") || rec.account, DATA);
const within = deadline ? ` within ${deadline} days of delivery` : "";
const returnLines = !returns && !exchanges
  ? ["***Please note that your order is made uniquely for you, as each item is produced individually after purchase, so we do not accept returns or exchanges.",
    "Please double-check your order before placing it, or feel free to message us if you need help reviewing your selections.",
    "We also cannot offer support or replacements for items that have been used or washed.",
    "Thank you for your understanding!"]
  : [returns && exchanges ? `***We accept returns and exchanges. Please message us${within} to start one.`
    : returns ? `***We accept returns but not exchanges. Please message us${within} to start a return.`
      : `***We accept exchanges but not returns. Please message us${within} to start an exchange.`,
    "Please double-check your order before placing it, or feel free to message us if you need help."];

const footer = [
  "DELIVERY TIME FRAME:", "-------------------------------",
  `- Our estimated delivery time (processing time included) is around ${parts.join(", and ")}. If you have the exact date that you need the items, please let us know.`,
  ...(claims.intl_warehouses ? ["- For international orders: We will ship from our other warehouses in the EU and Vietnam, depending on the customer's address, to optimize shipping time and cost."] : []),
  ...(claims.custom_on_request ? ["- Wanna add a personal touch for your item? Feel free to contact us, we will be happy to create the one just for you."] : []),
  ...returnLines,
].join("\n");
console.log(flag("--json") ? JSON.stringify({ footer, us: u, international: slowest ?? null, claims }, null, 2) : footer);
