#!/usr/bin/env node
// Category attributes (color, material, occasion, recipient, style...): plan what to set, then verify what landed. No API calls.
//   plan:   node scripts/attributes-plan.mjs --properties <saved get_taxonomy_properties> [--record record.json] [--values proposed.json] [--listing-id N] [--json]
//   verify: node scripts/attributes-plan.mjs --verify <saved get_listing_properties> --record record.json [--values proposed.json]   (saves record.attributes)
// proposed.json = {"Primary color": {"values": ["Silver"], "from": "photo"}, "Occasion": {"values": ["Birthday"], "from": "spec"}}  ("from": photo | spec only)
import path from "node:path";
import { readJson, writeJson, arg, flag } from "./_lib.mjs";

const die = (m) => { console.error("✘ " + m); process.exit(2); };
const load = (p) => {
  const v = readJson(path.resolve(p));
  return Array.isArray(v) && v[0]?.text ? JSON.parse(v.map((x) => x.text).join("")) : v;
};
const list = (v) => v.results || v;
const low = (s) => String(s).trim().toLowerCase();
const proposed = arg("--values") ? load(arg("--values")) : {};
const recPath = arg("--record") && path.resolve(arg("--record"));
const rec = recPath ? load(recPath) : {};

if (arg("--verify")) {
  if (!recPath) die("--verify needs --record");
  const live = list(load(arg("--verify"))).map(({ property_id, property_name, scale_id, value_ids, values }) => ({ property_id, property_name, scale_id: scale_id ?? null, value_ids: value_ids || [], values: values || [] }));
  const bad = [];
  for (const [name, p] of Object.entries(proposed)) {
    const hit = live.find((x) => low(x.property_name) === low(name));
    if (!hit || (p.values || []).some((v) => !hit.values.map(low).includes(low(v)))) bad.push(`${name}: wanted ${(p.values || []).join(", ")}, live ${hit ? hit.values.join(", ") : "not set"}`);
  }
  rec.attributes = live;
  writeJson(recPath, rec);
  console.log(`Saved ${live.length} attribute(s) to the record.` + (bad.length ? "\nNOT as planned:\n- " + bad.join("\n- ") : " All planned values are live."));
  process.exit(bad.length ? 1 : 0);
}

if (!arg("--properties")) die("give --properties <saved get_taxonomy_properties> (see the header of this script)");
const variation = new Set((rec.inventory_meta?.properties || []).map((p) => p.property_id));
const props = list(load(arg("--properties"))).filter((p) => p.supports_attributes && !variation.has(p.property_id));
const current = new Map((rec.attributes || []).map((a) => [a.property_id, a]));
const rows = [], calls = [], problems = [];
for (const name of Object.keys(proposed)) if (!props.some((p) => [p.name, p.display_name].some((x) => x && low(x) === low(name)))) problems.push(`"${name}" is not an attribute of this category (or is used as a variation): skipped`);
for (const p of props) {
  const label = p.display_name || p.name;
  const key = Object.keys(proposed).find((k) => [p.name, p.display_name].some((x) => x && low(x) === low(k)));
  const want = key ? proposed[key] : null, have = current.get(p.property_id)?.values?.join(", ") || "";
  let set = "";
  if (want) {
    const values = want.values || [], from = low(want.from || "");
    const hits = values.map((v) => (p.possible_values || []).find((x) => low(x.name) === low(v) && (!want.scale_id || x.scale_id === want.scale_id)));
    const max = p.is_multivalued ? p.max_values_allowed || values.length : 1;
    if (!["photo", "spec"].includes(from)) problems.push(`${label}: "from" must be photo or spec (never invented): skipped`);
    else if (!values.length || values.length > max) problems.push(`${label}: ${values.length} value(s), this attribute takes ${max}: skipped`);
    else if (hits.some((h) => !h)) problems.push(`${label}: value not in Etsy's list (${(p.possible_values || []).slice(0, 12).map((x) => x.name).join(", ") || "no fixed values: set it in Shop Manager"}): skipped`);
    else {
      set = `${hits.map((h) => h.name).join(", ")} (${from})`;
      const scale = want.scale_id ?? hits[0].scale_id;
      calls.push({ tool: "update_listing_property", args: { listing_id: arg("--listing-id") ? Number(arg("--listing-id")) : "{{listing_id}}", property_id: p.property_id, value_ids: hits.map((h) => h.value_id), values: hits.map((h) => h.name), ...(scale ? { scale_id: scale } : {}) } });
    }
  }
  rows.push({ attribute: label, current: have, proposed: set, required: !!p.is_required });
}
const empty = rows.filter((r) => !r.current && !r.proposed).map((r) => r.attribute);
if (flag("--json")) console.log(JSON.stringify({ rows, calls, empty, problems }, null, 2));
else {
  console.log("| Attribute | Current | Proposed (from) |\n|---|---|---|");
  for (const r of rows) console.log(`| ${r.attribute}${r.required ? " *required*" : ""} | ${r.current || "-"} | ${r.proposed || "-"} |`);
  if (problems.length) console.log("\n" + problems.map((x) => "! " + x).join("\n"));
  console.log(`\nStill empty (fill only if the photo or spec shows it): ${empty.join(", ") || "none"}`);
  console.log(`\nCalls after create (${calls.length}):`); calls.forEach((c) => console.log(`- update_listing_property ${JSON.stringify(c.args)}`));
}
