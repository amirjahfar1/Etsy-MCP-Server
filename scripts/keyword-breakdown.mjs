#!/usr/bin/env node
// Keyword breakdown shown to the owner before any title/tags are written, and the placement check of the finished draft.
// No API calls. Node >= 18, identical on macOS, Windows and Linux. Procedure: .claude/skills/etsy-keyword-research/SKILL.md
//   node scripts/keyword-breakdown.mjs table <research folder> --seed "term one|term two" [--min 4] [--exclude "<regex>"]
//   node scripts/keyword-breakdown.mjs funnel <research folder> [--min 3] [--reject "<regex of other products>"]
//   node scripts/keyword-breakdown.mjs check <draft.json> [--research <folder>]
//        draft: { "title", "tags": [], "description", "primary", "chosen": [], "targets"?: [], "category"?, "attributes"?: [], "brand_approved"?: [] }
//        FIX (exit 1) = a rule is broken. WARNING = outside a target; never a block.
import fs from "node:fs";
import path from "node:path";
import { ROOT, arg, readJson, termMetrics, loadSearches, tagUse, findRiskTerms, normKey, DEMAND_NOTE } from "./_lib.mjs";

const [cmd, target] = process.argv.slice(2);
const norm = (s) => " " + normKey(s) + " ";
const has = (text, phrase) => norm(text).includes(norm(phrase));
const cell = (x) => (x == null ? "-" : x.toLocaleString("en-US", { maximumFractionDigits: 3 }));
const HEAD = "Etsy listings | Difficulty (heuristic) | Demand fav/day (heuristic) | Newcomers % | Top-10 favorites";
const cols = (m) => (m ? [cell(m.etsy_listings), m.difficulty ?? "-", cell(m.demand_fav_day), m.newcomer_pct ?? "-", cell(m.top10_fav_med)] : ["not searched", "-", "-", "-", "-"]).join(" | ");

// ---------- title and tag rule ----------
const SMALL = new Set(["a", "an", "and", "the", "for", "with", "of", "in", "on", "to", "or", "by"]);
const SALE = /\b(sale|discount(ed)?|clearance|best price|cheap|deal|free (shipping|delivery)|fast (shipping|delivery)|shipping|ships? (free|fast))\b|\d+\s?% off/i;
// month and day of each season's peak (moving holidays approximated)
const SEASONS = [["christmas", /\b(christmas|xmas|stocking stuffer)/, 12, 25], ["halloween", /\bhalloween/, 10, 31], ["valentine's day", /\bvalentine/, 2, 14], ["mother's day", /\bmothers? day/, 5, 10], ["father's day", /\bfathers? day/, 6, 18], ["easter", /\beaster\b/, 4, 5], ["thanksgiving", /\bthanksgiving/, 11, 26], ["back to school", /\bback to school/, 9, 1]];
const daysUntil = (month, day, from) => { let t = Date.UTC(from.getUTCFullYear(), month - 1, day); if (t < from.getTime() - 86400000) t = Date.UTC(from.getUTCFullYear() + 1, month - 1, day); return Math.round((t - from.getTime()) / 86400000); };

export function checkDraft(d, { evidence = null } = {}) {
  const title = d.title || "", tags = d.tags || [], desc = d.description || "", fix = [], warn = [];
  const today = d.date ? new Date(d.date + "T00:00:00Z") : new Date();
  // title
  if (!title.trim()) fix.push("title is empty");
  if (title.length > 140) fix.push(`title is ${title.length} characters (never above 140)`);
  else if (title && (title.length < 70 || title.length > 125)) warn.push(`title is ${title.length} characters (target 70-125)`);
  const words = title.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
  if (words.length > 15) warn.push(`title has ${words.length} words (about 15 or fewer)`);
  const seen = new Set(), repeated = new Set();
  for (const w of normKey(title).split(" ")) { if (!w || SMALL.has(w) || /^\d+$/.test(w)) continue; const k = w.replace(/(?<=..)s$/, ""); if (seen.has(k)) repeated.add(k); seen.add(k); }
  if (repeated.size) fix.push(`repeated word in the title: ${[...repeated].join(", ")}`);
  const sale = title.match(SALE); if (sale) fix.push(`sale or shipping wording in the title: "${sale[0]}"`);
  for (const c of "%:&+") if (title.split(c).length > 2) fix.push(`"${c}" used more than once in the title`);
  if (!d.primary) fix.push("draft has no primary keyword");
  else if (!has(title, d.primary)) warn.push(`primary keyword "${d.primary}" is not in the title as written`);
  else if (!has(title.slice(0, 40), d.primary)) warn.push("primary keyword is not complete inside the first 40 title characters (the item name should come first)");
  if ((d.targets || []).length > 2) warn.push("more than 2 target terms for the title");
  // tags
  if (tags.length !== 13) fix.push(`${tags.length} tags (use all 13)`);
  for (const t of tags) if (t.length > 20 || t !== t.toLowerCase() || !/^[\p{L}\p{Nd}][\p{L}\p{Nd} '\-]*$/u.test(t)) fix.push(`bad tag "${t}"`);
  const keys = tags.map((t) => normKey(t).split(" ").map((w) => w.replace(/(?<=..)s$/, "")).join(" "));
  if (new Set(keys).size !== keys.length) fix.push("duplicate tags (singular and plural count as one)");
  const single = tags.filter((t) => !t.trim().includes(" "));
  if (single.length) warn.push(`one-word tags (a phrase usually says more): ${single.join(", ")}`);
  const listed = [d.category, ...(d.attributes || [])].filter(Boolean).map(normKey);
  const echo = tags.filter((t) => listed.includes(normKey(t)));
  if (echo.length) warn.push(`tag only repeats the category or an attribute: ${echo.join(", ")}`);
  for (const [name, re, month, day] of SEASONS) {
    const old = tags.filter((t) => re.test(normKey(t)));
    if (old.length && daysUntil(month, day, today) > 120) warn.push(`out-of-season tag (${name} is over): ${old.join(", ")}`);
  }
  if (evidence) {
    const none = tags.filter((t) => (evidence.get(normKey(t)) || 0) < 2);
    if (none.length > 3) warn.push(`${tags.length - none.length}/${tags.length} tags seen in the research (aim for 10+); not seen: ${none.join(", ")}`);
  }
  // description and brand screen
  if (d.primary && !has(desc.slice(0, 160), d.primary)) fix.push("primary keyword is not in the first 160 description characters");
  const ok = new Set((d.brand_approved || []).map((x) => x.toLowerCase()));
  const brands = findRiskTerms([title, ...tags, desc]).filter((b) => !ok.has(b));
  if (brands.length) fix.push(`brand/franchise term: ${brands.join(", ")} (ask the owner once; if approved, list it in brand_approved)`);
  for (const k of d.chosen || []) {
    const inTitle = has(title, k), inTag = tags.some((t) => has(t, k)), inDesc = has(desc, k);
    if (!inTitle && !inTag && !inDesc) warn.push(`approved keyword "${k}" is used nowhere`);
    else if (inTitle && !inTag && k.length <= 20) warn.push(`"${k}" is in the title but not a tag`);
  }
  return { fix, warn };
}

function table() {
  const exclude = arg("--exclude") ? new RegExp(arg("--exclude"), "i") : null;
  const seeds = (arg("--seed") || "").split("|").map((s) => s.trim().toLowerCase()).filter(Boolean);
  const min = Number(arg("--min") || 4);
  const files = new Map(loadSearches(target, { reject: exclude }).map((d) => [d.term.toLowerCase(), d]));
  const missing = seeds.filter((s) => !files.has(s));
  if (!seeds.length || missing.length) { console.error(seeds.length ? "No saved search for seed term(s): " + missing.join(", ") : '--seed "term|term" is required (the owner keywords)'); process.exit(2); }
  const { listings: map, use: tags } = tagUse(seeds.map((s) => files.get(s)));
  const listings = [...map.values()];
  const keys = new Set([...seeds.map(normKey), ...[...files.keys()].map(normKey), ...[...tags].filter(([, n]) => n >= min).map(([t]) => t)]);
  const searched = new Map([...files.values()].map((d) => [normKey(d.term), d]));
  const rows = [...keys].map((k) => ({ k, tag: tags.get(k) || 0, title: listings.filter((r) => has(r.title, k)).length, m: searched.has(k) ? termMetrics(searched.get(k)) : null, brand: findRiskTerms(k).length > 0 })).sort((a, b) => b.tag + b.title - (a.tag + a.title));
  console.log(`Sample: ${listings.length} different listings (top results of: ${seeds.join(", ")}). Distinct tags found: ${tags.size}.\n`);
  console.log(`| Keyword | Used as tag (listings) | Used in title (listings) | ${HEAD} | Note |`);
  console.log("|---|---|---|---|---|---|---|---|---|");
  for (const r of rows) console.log(`| ${r.k} | ${r.tag}/${listings.length} | ${r.title}/${listings.length} | ${cols(r.m)} | ${r.brand ? "BRAND: do not use" : r.m?.thin ? "thin sample" : ""} |`);
  const todo = rows.filter((r) => !r.m && !r.brand).map((r) => r.k);
  if (todo.length) console.log(`\nNot searched yet (search the relevant ones before choosing): ${todo.join(", ")}`);
  console.log("\n" + DEMAND_NOTE);
}

// Every saved search of the folder -> how much was searched, analysed, extracted and filtered. Full list goes to all-keywords.csv.
function funnel() {
  const min = Number(arg("--min") || 3);
  const reject = arg("--reject") ? new RegExp(arg("--reject"), "i") : null;
  const searches = loadSearches(target, { reject });
  if (!searches.length) { console.error("no saved searches in " + target); process.exit(2); }
  const { listings } = tagUse(searches);
  const keys = new Map();
  const add = (k, field, id) => { const e = keys.get(k) || { tag: new Set(), title: new Set() }; e[field].add(id); keys.set(k, e); };
  for (const [id, r] of listings) {
    for (const x of r.tags || []) add(normKey(x), "tag", id);
    for (const part of String(r.title || "").split(/[,|\u2013\u2014()\/]| - /)) {
      const w = normKey(part).split(" ").filter(Boolean);
      for (let n = 2; n <= 3; n++) for (let i = 0; i + n <= w.length; i++) { const g = w.slice(i, i + n); if (!["for", "and", "the", "with", "a", "of"].some((s) => g[0] === s || g[n - 1] === s)) add(g.join(" "), "title", id); }
    }
  }
  keys.delete("");
  const searched = new Map(searches.map((s) => [normKey(s.term), s]));
  const rows = [...keys].map(([k, e]) => {
    const used = new Set([...e.tag, ...e.title]).size;
    const status = findRiskTerms(k).length ? "removed: brand" : reject?.test(k) ? "removed: wrong product" : used < min ? "removed: rare" : k.length > 20 ? "title/description only (over 20 chars)" : "candidate";
    return { k, tag: e.tag.size, title: e.title.size, used, status, m: searched.has(k) ? termMetrics(searched.get(k)) : null };
  }).sort((a, b) => b.used - a.used);
  const count = (s) => rows.filter((r) => r.status.startsWith(s)).length;
  const csv = ["keyword,used_as_tag,used_in_title,listings_using,status,etsy_listings,difficulty_heuristic,demand_fav_per_day,newcomer_pct,top10_fav_median,fav_top40",
    ...rows.map((r) => [r.k, r.tag, r.title, r.used, r.status, r.m?.etsy_listings ?? "", r.m?.difficulty ?? "", r.m?.demand_fav_day ?? "", r.m?.newcomer_pct ?? "", r.m?.top10_fav_med ?? "", r.m?.fav_sum ?? ""].join(","))];
  fs.writeFileSync(path.join(target, "all-keywords.csv"), csv.join("\n") + "\n");
  console.log("| Step | Count |\n|---|---|");
  console.log(`| Etsy searches run | ${searches.length} |\n| Results read | ${searches.reduce((n, s) => n + s.read, 0)} |\n| Different listings analysed (other products removed) | ${listings.size} |\n| Different keywords extracted (tags + title phrases) | ${rows.length} |`);
  console.log(`| Removed: used by fewer than ${min} listings | ${count("removed: rare")} |\n| Removed: brand | ${count("removed: brand")} |\n| Removed: wrong product | ${count("removed: wrong")} |\n| Too long for a tag (title/description only) | ${count("title/description")} |\n| Tag candidates left | ${count("candidate")} |`);
  console.log(`| Candidates with their own search numbers | ${rows.filter((r) => r.status === "candidate" && r.m).length} |\n`);
  console.log(`Full list: ${path.join(target, "all-keywords.csv")}\n`);
  console.log(`| Keyword | Listings using it | ${HEAD} |\n|---|---|---|---|---|---|---|`);
  for (const r of rows.filter((r) => r.m && !r.status.startsWith("removed"))) console.log(`| ${r.k} | ${r.used}/${listings.size} | ${cols(r.m)} |`);
  console.log("\nTop candidates not searched yet: " + rows.filter((r) => r.status === "candidate" && !r.m).slice(0, 25).map((r) => `${r.k} (${r.used})`).join(", "));
  console.log("\n" + DEMAND_NOTE);
}

function check() {
  const d = readJson(path.resolve(target));
  const evidence = arg("--research") ? tagUse(loadSearches(path.resolve(arg("--research")))).use : null;
  const { fix, warn } = checkDraft(d, { evidence });
  const tags = d.tags || [];
  console.log("| Chosen keyword | Title | Tag | Description |\n|---|---|---|---|");
  for (const k of d.chosen || []) console.log(`| ${k} | ${[has(d.title, k), tags.some((t) => has(t, k)), has(d.description, k)].map((x) => (x ? "yes" : "-")).join(" | ")} |`);
  if (warn.length) console.log("\nWARNING (does not block):\n- " + warn.join("\n- "));
  console.log(fix.length ? "\nFIX:\n- " + fix.join("\n- ") : "\nPASS");
  process.exit(fix.length ? 1 : 0);
}

if (process.argv[1] && path.basename(process.argv[1]) === "keyword-breakdown.mjs") {
  const run = { table, funnel, check }[cmd];
  if (run && target) run();
  else { console.error('Usage: keyword-breakdown.mjs table <folder> --seed "a|b" [--min 4] [--exclude re] | funnel <folder> [--min 3] [--reject re] | check <draft.json> [--research folder]'); process.exit(2); }
}
