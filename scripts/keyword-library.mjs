#!/usr/bin/env node
// Keyword library: one file per product type, so the same research is not done twice. Local store data/keyword-library/ (gitignored).
// No API calls. Node >= 18, identical on macOS, Windows and Linux.
//   node scripts/keyword-library.mjs check "<product type or keyword>"     -> exists (ask the owner) | related | new
//   node scripts/keyword-library.mjs list
//   node scripts/keyword-library.mjs show "<product type>"              the saved research as tables
//   node scripts/keyword-library.mjs top <research folder> --type "<product type>" [--reject "<regex>"] [--top 100]
//        -> lists the keywords still without a live listing count in <folder>/counts.json
//   same command with --save once counts.json is filled -> writes data/keyword-library/<type>.md + .csv and the index
import fs from "node:fs";
import path from "node:path";
import { ROOT, arg, flag, readJson, writeJson, listDir, exists, termMetrics } from "./_lib.mjs";
import { buildDashboard } from "./keyword-dashboard.mjs";

const LIB = path.join(ROOT, "data", "keyword-library"), INDEX = path.join(LIB, "index.json");
const index = exists(INDEX) ? readJson(INDEX) : {};
const norm = (s) => String(s || "").toLowerCase().replace(/'/g, "").split(/[^a-z0-9]+/).filter(Boolean).join(" ");
const words = (s) => new Set(norm(s).split(" ").map((w) => w.replace(/s$/, "")));
const slug = (s) => norm(s).replace(/ /g, "-");
const age = (d) => Math.floor((Date.now() - Date.parse(d)) / 86400000);
const [cmd, target] = process.argv.slice(2);

if (cmd === "list") {
  console.log("| Product type | Researched | Keywords | File |\n|---|---|---|---|");
  for (const [t, e] of Object.entries(index)) console.log(`| ${t} | ${e.date} (${age(e.date)} days ago) | ${e.keywords} | ${e.file} |`);
} else if (cmd === "show" && target) {
  const e = index[norm(target)];
  if (!e) { console.error(`Nothing saved for "${target}". See: keyword-library.mjs list`); process.exit(1); }
  console.log(fs.readFileSync(path.join(ROOT, e.file), "utf8"));
} else if (cmd === "check" && target) {
  const w = words(target);
  const same = Object.keys(index).find((t) => [...words(t)].sort().join() === [...w].sort().join());
  if (same) console.log(`EXISTS: "${same}" researched ${index[same].date} (${age(index[same].date)} days ago), ${index[same].keywords} keywords, ${index[same].file}\nASK THE OWNER: show the existing research, or research again?`);
  else {
    const related = Object.entries(index).filter(([t, e]) => [...words(t), ...(e.seeds || []).flatMap((s) => [...words(s)])].some((x) => w.has(x)));
    console.log(related.length ? `RELATED: no research for "${target}" itself. Show these keywords too, then research the new type:\n` + related.map(([t, e]) => `- ${t} (${e.date}) ${e.file}`).join("\n") : `NEW: nothing saved for "${target}". Research it.`);
  }
} else if (cmd === "top" && target && arg("--type")) {
  const type = norm(arg("--type")), top = Number(arg("--top") || 100);
  const reject = arg("--reject") ? new RegExp(arg("--reject"), "i") : null;
  const searches = [];
  for (const f of listDir(target).filter((f) => f.endsWith(".json"))) { let d; try { d = readJson(path.join(target, f)); } catch { continue; } if (d?.term && Array.isArray(d.results)) searches.push(d); }
  if (!searches.length) { console.error("no saved searches in " + target); process.exit(2); }
  const listings = new Map();
  for (const s of searches) for (const r of s.results) listings.set(r.listing_id, r);
  let brands = [];
  try { brands = fs.readFileSync(path.join(ROOT, "scripts", "risk-terms.txt"), "utf8").split(/\r?\n/).map((l) => l.trim().toLowerCase()).filter((l) => l && !l.startsWith("#")); } catch { /* optional */ }
  const used = new Map();
  for (const r of listings.values()) for (const t of new Set((r.tags || []).map(norm))) if (t) used.set(t, (used.get(t) || 0) + 1);
  const picked = [...used].filter(([k]) => !reject?.test(k) && !brands.some((b) => ` ${k} `.includes(` ${b} `))).sort((a, b) => b[1] - a[1]).slice(0, top);
  const countsFile = path.join(target, "counts.json");
  const counts = exists(countsFile) ? readJson(countsFile) : {};
  const searched = new Map(searches.map((s) => [norm(s.term), s]));
  const rows = picked.map(([k, n]) => { const m = searched.has(k) ? termMetrics(searched.get(k)) : null; return { k, n, total: m?.etsy_listings ?? counts[k] ?? null, fav: m?.fav_sum ?? null, opp: m?.opportunity ?? null }; });
  const need = rows.filter((r) => r.total == null).map((r) => r.k);
  if (!flag("--save") || need.length) { console.log(need.length ? `Need a live count (search_listings limit 1, write {"keyword": count} to ${countsFile}):\n${need.join("\n")}` : "All counts present: run again with --save."); process.exit(need.length ? 1 : 0); }
  const GENERAL = /\b(gift|gifts|present|christmas|birthday|valentine|mothers?|bridesmaid|wedding|stocking|anniversary|graduation|for (her|him|women|woman|girls?|mom))\b/;
  const typeWords = words(type);
  const group = (r) => (GENERAL.test(r.k) && ![...words(r.k)].some((w) => ["clip", "claw"].includes(w) && typeWords.has(w)) ? "General (gift, audience, occasion)" : r.total >= 50000 ? "High competition (50,000+ listings)" : [...words(r.k)].some((w) => typeWords.has(w)) ? "Specific to this product type" : "Related style and accessory words");
  const groups = ["Specific to this product type", "Related style and accessory words", "High competition (50,000+ listings)", "General (gift, audience, occasion)"];
  const level = (t) => (t >= 50000 ? "high" : t >= 10000 ? "medium" : "low");
  let md = `# Keyword research: ${type}\nDate: ${new Date().toISOString().slice(0, 10)} · ${searches.length} searches · ${listings.size} different listings · top ${rows.length} keywords by tag use.\nFavorites and opportunity exist only for keywords with their own full search. Etsy gives no search volume.\n`;
  const dropped = [...used.keys()].filter((k) => reject?.test(k) || brands.some((b) => ` ${k} `.includes(` ${b} `))).length;
  md += `\n## Research summary (how this was done)\n| Step | What was done | Count |\n|---|---|---|\n`;
  md += [
    ["1. Searches", "Etsy search_listings, relevance order, top 40 each", searches.length],
    ["2. Results read", "results returned by those searches", searches.reduce((s, x) => s + x.results.length, 0)],
    ["3. Listings analysed", "different listings after removing repeats", listings.size],
    ["4. Tags extracted", "different tags on those listings", used.size],
    ["5. Removed", "other products (filter) and brand terms", dropped],
    ["6. Kept", "most used tags", rows.length],
    ["7. Live counts", "kept keywords with an Etsy listing count", rows.filter((r) => r.total != null).length],
    ["8. Deep data", "kept keywords with their own top-40 (favorites, opportunity)", rows.filter((r) => r.opp != null).length],
  ].map((x) => `| ${x.join(" | ")} |`).join("\n") + "\n";
  md += `\nSearch terms used: ${searches.map((s) => s.term).join(", ")}\n`;
  for (const g of groups) {
    const list = rows.filter((r) => group(r) === g);
    md += `\n## ${g} (${list.length})\n| # | Keyword | Used as tag | Etsy listings | Competition | Favorites, top 40 | Opportunity |\n|---|---|---|---|---|---|---|\n`;
    list.forEach((r, i) => { md += `| ${i + 1} | ${r.k} | ${r.n}/${listings.size} | ${r.total.toLocaleString("en-US")} | ${level(r.total)} | ${r.fav ?? "-"} | ${r.opp ?? "-"} |\n`; });
  }
  fs.mkdirSync(LIB, { recursive: true });
  const base = path.join(LIB, slug(type));
  fs.writeFileSync(base + ".md", md);
  fs.writeFileSync(base + ".csv", ["keyword,group,used_as_tag,etsy_listings,fav_top40,opportunity", ...rows.map((r) => [r.k, group(r).split(" (")[0].replace(/,/g, ""), r.n, r.total, r.fav ?? "", r.opp ?? ""].join(","))].join("\n") + "\n");
  index[type] = { date: new Date().toISOString().slice(0, 10), keywords: rows.length, file: path.relative(ROOT, base + ".md").split(path.sep).join("/"), research_folder: path.relative(ROOT, path.resolve(target)).split(path.sep).join("/"), seeds: searches.map((s) => s.term), reject: arg("--reject") || null };
  writeJson(INDEX, index);
  fs.writeFileSync(path.join(LIB, "index.md"), "# Product types researched\n| Product type | Date | File |\n|---|---|---|\n" + Object.entries(index).map(([t, e]) => `| ${t} | ${e.date} | ${path.basename(e.file)} |`).join("\n") + "\n");
  console.log(md);
  console.log(`Dashboard: ${path.relative(ROOT, buildDashboard())}`);
} else { console.error('Usage: keyword-library.mjs list | show "<type>" | check "<type>" | top <folder> --type "<type>" [--reject re] [--top 100] [--save]'); process.exit(2); }
