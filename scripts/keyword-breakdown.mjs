#!/usr/bin/env node
// Keyword breakdown shown to the owner before any title/tags are written, and the placement check of the finished draft.
// No API calls. Node >= 18, identical on macOS, Windows and Linux. Procedure: .claude/skills/etsy-keyword-research/SKILL.md
//   node scripts/keyword-breakdown.mjs table <research folder> --seed "term one|term two" [--min 4] [--exclude "<regex>"]
//   node scripts/keyword-breakdown.mjs funnel <research folder> [--min 3] [--reject "<regex of other products>"]
//   node scripts/keyword-breakdown.mjs check <draft.json>   { "title", "tags": [], "description", "primary", "chosen": [] }
import fs from "node:fs";
import path from "node:path";
import { ROOT, arg, readJson, listDir, termMetrics } from "./_lib.mjs";

const [cmd, target] = process.argv.slice(2);
const norm = (s) => " " + String(s || "").toLowerCase().replace(/'/g, "").split(/[^a-z0-9]+/).filter(Boolean).join(" ") + " ";
const has = (text, phrase) => norm(text).includes(norm(phrase));

if (cmd === "table" && target) {
  const exclude = arg("--exclude") ? new RegExp(arg("--exclude"), "i") : null;
  const seeds = (arg("--seed") || "").split("|").map((s) => s.trim().toLowerCase()).filter(Boolean);
  const min = Number(arg("--min") || 4);
  const files = new Map();
  for (const f of listDir(target).filter((f) => f.endsWith(".json"))) {
    let d; try { d = readJson(path.join(target, f)); } catch { continue; }
    if (d?.term && Array.isArray(d.results)) files.set(d.term.toLowerCase(), d);
  }
  const missing = seeds.filter((s) => !files.has(s));
  if (!seeds.length || missing.length) { console.error(seeds.length ? "No saved search for seed term(s): " + missing.join(", ") : '--seed "term|term" is required (the owner keywords)'); process.exit(2); }
  const sample = new Map();
  for (const s of seeds) for (const r of files.get(s).results) if (!exclude || !exclude.test(r.title)) sample.set(r.listing_id, r);
  const listings = [...sample.values()];
  const tags = new Map();
  for (const r of listings) for (const t of new Set((r.tags || []).map((x) => x.toLowerCase().trim()))) tags.set(t, (tags.get(t) || 0) + 1);
  let brands = [];
  try { brands = fs.readFileSync(path.join(ROOT, "scripts", "risk-terms.txt"), "utf8").split(/\r?\n/).map((l) => l.trim().toLowerCase()).filter((l) => l && !l.startsWith("#")); } catch { /* optional */ }
  const keys = new Set([...seeds, ...files.keys(), ...[...tags].filter(([, n]) => n >= min).map(([t]) => t)]);
  const rows = [...keys].map((k) => {
    const m = files.has(k) ? termMetrics(files.get(k), { excludeRe: exclude }) : null;
    return { k, tag: tags.get(k) || 0, title: listings.filter((r) => has(r.title, k)).length, m, brand: brands.some((b) => has(k, b)) };
  }).sort((a, b) => b.tag + b.title - (a.tag + a.title));
  const n = (x) => (x == null ? "-" : x.toLocaleString("en-US"));
  console.log(`Sample: ${listings.length} different listings (top results of: ${seeds.join(", ")}). Distinct tags found: ${tags.size}.\n`);
  console.log("| Keyword | Used as tag (listings) | Used in title (listings) | Etsy listings for this search | Top-10 favorites (median) | Favorites, top 40 | Opportunity | Note |");
  console.log("|---|---|---|---|---|---|---|---|");
  for (const r of rows) console.log(`| ${r.k} | ${r.tag}/${listings.length} | ${r.title}/${listings.length} | ${r.m ? n(r.m.etsy_listings) : "not searched"} | ${r.m ? n(r.m.top10_fav_med) : "-"} | ${r.m ? n(r.m.fav_sum) : "-"} | ${r.m?.opportunity ?? "-"} | ${r.brand ? "BRAND: do not use" : r.m?.thin ? "thin sample" : ""} |`);
  const todo = rows.filter((r) => !r.m && !r.brand).map((r) => r.k);
  if (todo.length) console.log(`\nNot searched yet (search the relevant ones before choosing): ${todo.join(", ")}`);
} else if (cmd === "funnel" && target) {
  // Every saved search of the folder -> how much was searched, analysed, extracted and filtered. Full keyword list goes to all-keywords.csv.
  const min = Number(arg("--min") || 3);
  const reject = arg("--reject") ? new RegExp(arg("--reject"), "i") : null;
  const searches = [];
  for (const f of listDir(target).filter((f) => f.endsWith(".json"))) { let d; try { d = readJson(path.join(target, f)); } catch { continue; } if (d?.term && Array.isArray(d.results)) searches.push(d); }
  if (!searches.length) { console.error("no saved searches in " + target); process.exit(2); }
  const listings = new Map();
  for (const s of searches) for (const r of s.results) listings.set(r.listing_id, r);
  const keys = new Map();
  const add = (k, field, id) => { const e = keys.get(k) || { tag: new Set(), title: new Set() }; e[field].add(id); keys.set(k, e); };
  for (const [id, r] of listings) {
    for (const x of r.tags || []) add(norm(x).trim(), "tag", id);
    for (const part of String(r.title || "").split(/[,|\u2013\u2014()\/]| - /)) {
      const w = norm(part).trim().split(" ").filter(Boolean);
      for (let n = 2; n <= 3; n++) for (let i = 0; i + n <= w.length; i++) { const g = w.slice(i, i + n); if (!["for", "and", "the", "with", "a", "of"].some((s) => g[0] === s || g[n - 1] === s)) add(g.join(" "), "title", id); }
    }
  }
  keys.delete("");
  let brands = [];
  try { brands = fs.readFileSync(path.join(ROOT, "scripts", "risk-terms.txt"), "utf8").split(/\r?\n/).map((l) => l.trim().toLowerCase()).filter((l) => l && !l.startsWith("#")); } catch { /* optional */ }
  const searched = new Map(searches.map((s) => [norm(s.term).trim(), s]));
  const rows = [...keys].map(([k, e]) => {
    const used = new Set([...e.tag, ...e.title]).size;
    const status = brands.some((b) => has(k, b)) ? "removed: brand" : reject?.test(k) ? "removed: wrong product" : used < min ? "removed: rare" : k.length > 20 ? "title/description only (over 20 chars)" : "candidate";
    return { k, tag: e.tag.size, title: e.title.size, used, status, m: searched.has(k) ? termMetrics(searched.get(k)) : null };
  }).sort((a, b) => b.used - a.used);
  const count = (s) => rows.filter((r) => r.status.startsWith(s)).length;
  const csv = ["keyword,used_as_tag,used_in_title,listings_using,status,etsy_listings,top10_fav_median,fav_top40,opportunity",
    ...rows.map((r) => [r.k, r.tag, r.title, r.used, r.status, r.m?.etsy_listings ?? "", r.m?.top10_fav_med ?? "", r.m?.fav_sum ?? "", r.m?.opportunity ?? ""].join(","))];
  fs.writeFileSync(path.join(target, "all-keywords.csv"), csv.join("\n") + "\n");
  console.log("| Step | Count |\n|---|---|");
  console.log(`| Etsy searches run | ${searches.length} |\n| Results read | ${searches.reduce((n, s) => n + s.results.length, 0)} |\n| Different listings analysed | ${listings.size} |\n| Different keywords extracted (tags + title phrases) | ${rows.length} |`);
  console.log(`| Removed: used by fewer than ${min} listings | ${count("removed: rare")} |\n| Removed: brand | ${count("removed: brand")} |\n| Removed: wrong product | ${count("removed: wrong")} |\n| Too long for a tag (title/description only) | ${count("title/description")} |\n| Tag candidates left | ${count("candidate")} |`);
  console.log(`| Candidates with their own search numbers | ${rows.filter((r) => r.status === "candidate" && r.m).length} |\n`);
  console.log(`Full list: ${path.join(target, "all-keywords.csv")}\n`);
  console.log("| Keyword | Listings using it | Etsy listings | Top-10 favorites | Favorites, top 40 | Opportunity |\n|---|---|---|---|---|---|");
  for (const r of rows.filter((r) => r.m && !r.status.startsWith("removed")).sort((a, b) => b.used - a.used)) console.log(`| ${r.k} | ${r.used}/${listings.size} | ${r.m.etsy_listings.toLocaleString("en-US")} | ${r.m.top10_fav_med} | ${r.m.fav_sum} | ${r.m.opportunity} |`);
  console.log("\nTop candidates not searched yet: " + rows.filter((r) => r.status === "candidate" && !r.m).slice(0, 25).map((r) => `${r.k} (${r.used})`).join(", "));
} else if (cmd === "check" && target) {
  const d = readJson(path.resolve(target));
  const title = d.title || "", tags = d.tags || [], desc = d.description || "", fail = [];
  if (title.length < 90 || title.length > 140) fail.push(`title is ${title.length} characters (target 90-125, never above 140)`);
  else if (title.length > 125) console.log(`Note: title is ${title.length} characters, above the 90-125 target.`);
  if (!d.primary || !has(title.slice(0, 40), d.primary)) fail.push("primary keyword is not complete inside the first 40 title characters");
  for (const c of "%:&+") if (title.split(c).length > 2) fail.push(`"${c}" used more than once in the title`);
  const count = new Map();
  for (const w of norm(title).trim().split(" ")) if (w.length > 2 && !["for", "and", "the", "with"].includes(w)) count.set(w, (count.get(w) || 0) + 1);
  for (const [w, c] of count) if (c > 2) fail.push(`word "${w}" appears ${c} times in the title`);
  if (tags.length !== 13) fail.push(`${tags.length} tags (needs 13)`);
  for (const t of tags) if (t.length > 20 || t !== t.toLowerCase() || !/^[\p{L}\p{Nd}][\p{L}\p{Nd} '\-]*$/u.test(t)) fail.push(`bad tag "${t}"`);
  if (new Set(tags).size !== tags.length) fail.push("duplicate tags");
  if (!d.primary || !has(desc.slice(0, 160), d.primary)) fail.push("primary keyword is not in the first 160 description characters");
  console.log("| Chosen keyword | Title | Tag | Description |\n|---|---|---|---|");
  for (const k of d.chosen || []) {
    const where = [has(title, k), tags.some((t) => has(t, k)), has(desc, k)];
    console.log(`| ${k} | ${where.map((x) => (x ? "yes" : "-")).join(" | ")} |`);
    if (!where.some(Boolean)) fail.push(`approved keyword "${k}" is used nowhere`);
    if (where[0] && !where[1] && k.length <= 20) fail.push(`"${k}" is in the title but not a tag`);
  }
  console.log(fail.length ? "\nFIX:\n- " + fail.join("\n- ") : "\nPASS");
  process.exit(fail.length ? 1 : 0);
} else { console.error('Usage: keyword-breakdown.mjs table <folder> --seed "a|b" [--min 4] [--exclude re] | funnel <folder> [--min 3] [--reject re] | check <draft.json>'); process.exit(2); }
