#!/usr/bin/env node
// Per-tag / per-keyword audit table for ONE listing: where the listing ranks, how big the competition is, how strong the top 40 is,
// and a demand proxy. The model never counts by eye: it quotes this script's output.
// Input: a folder of per-term JSON files made by scripts/term-file.mjs from `search_listings` (sort_on "score", limit 40,
// include_description false, currency USD). One file per tag or candidate keyword. No API calls. Node >= 18, macOS/Windows/Linux.
//
// Usage: node scripts/tag-audit.mjs <folder> --listing-id <id> [--own-tags "tag one|tag two"] [--exclude "<regex>"] [--md] [--out file]
//   --own-tags  the listing's current tags (pipe separated); marks each row "current" or "candidate"
//   --exclude   drop noise titles before the statistics (same idea as keyword-stats.mjs)
//
// Columns
//   etsy_listings  total live listings for the term (search_listings `count`)
//   own_rank       position of the listing in the sampled results (score order), or "-" if it is not in them
//   top10_fav_med  median num_favorers of ranks 1-10: how entrenched the leaders are (higher = harder)
//   fresh_90d_%    share of the sample updated/sold/renewed in the last 90 days (low = leaders are stale = easier)
//   fav_sum        total favorites across the sample: DEMAND PROXY only (the API has no search volume)
//   med_price      median price of the sample
//   competition    log10(etsy_listings+1) * (1 + log10(1 + top10_fav_med))   (relative index, not a real-world unit)
//   opportunity    log10(1 + fav_sum) / competition   (only for COMPARING terms within one run; higher = better)
// Honest limits: `score` order approximates Etsy relevance but is not the personalised, ad-mixed page a buyer sees; the keyword filter
// forces every result to contain the term; favorites are a weak proxy for searches; no sales/conversion data exists in the API.
import fs from "node:fs";
import path from "node:path";
import { flag, arg, readJson, listDir, writeJson, termMetrics } from "./_lib.mjs";

const pos = []; for (let i = 2; i < process.argv.length; i++) { const a = process.argv[i]; if (["--listing-id", "--own-tags", "--exclude", "--out"].includes(a)) i++; else if (!a.startsWith("--")) pos.push(a); }
const dir = pos[0];
const listingId = arg("--listing-id");
if (!dir || !listingId) { console.error('Usage: node scripts/tag-audit.mjs <folder> --listing-id <id> [--own-tags "a|b"] [--exclude "<regex>"] [--md] [--out file]'); process.exit(2); }
const exclude = arg("--exclude") ? new RegExp(arg("--exclude"), "i") : null;
const ownTags = new Set((arg("--own-tags") || "").split("|").map((s) => s.trim().toLowerCase()).filter(Boolean));
const rows = [];
for (const f of listDir(dir)) {
  if (!f.endsWith(".json") || ["own.json", "stats.json", "tag-audit.json"].includes(f)) continue;
  let d; try { d = readJson(path.join(dir, f)); } catch { continue; }
  if (!d || !Array.isArray(d.results) || d.total_count == null) continue;
  const m = termMetrics(d, { excludeRe: exclude, listingId });
  const term = d.term || f.replace(/\.json$/, "");
  rows.push({ term, kind: ownTags.size ? (ownTags.has(term.toLowerCase()) ? "current" : "candidate") : "-", ...m });
}
if (!rows.length) { console.error("no per-term files with total_count found in " + dir); process.exit(1); }
rows.sort((a, b) => (b.opportunity ?? -1) - (a.opportunity ?? -1) || a.competition - b.competition);
rows.forEach((r, i) => { r.opportunity_rank = i + 1; });

const out = { listing_id: String(listingId), folder: dir, generated: new Date().toISOString().slice(0, 10), thin_sample_terms: rows.filter((r) => r.thin).map((r) => r.term), rows };
if (arg("--out")) writeJson(arg("--out"), out);
if (flag("--md") || !arg("--out")) {
  console.log("| # | Term | Type | Etsy listings | Own rank | Top-10 fav (median) | Fresh 90d % | Fav sum (demand proxy) | Median price | Competition | Opportunity |");
  console.log("|---|---|---|---|---|---|---|---|---|---|---|");
  for (const r of rows) console.log(`| ${r.opportunity_rank} | ${r.term} | ${r.kind} | ${r.etsy_listings.toLocaleString("en-US")} | ${r.own_rank ?? "-"} | ${r.top10_fav_med ?? "-"} | ${r.fresh_90d_pct ?? "-"} | ${r.fav_sum ?? "n/a"} | ${r.med_price ?? "-"} | ${r.competition} | ${r.opportunity ?? "n/a"} |`);
  if (rows.some((r) => r.fav_sum == null)) console.log("\nn/a = the saved search results have no num_favorers (older pulls): re-pull that term to get a demand proxy.");
  if (out.thin_sample_terms.length) console.log(`\nThin sample (<25 usable results, treat as weak evidence): ${out.thin_sample_terms.join(", ")}`);
}
