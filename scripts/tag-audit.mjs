#!/usr/bin/env node
// Per-tag / per-keyword audit table for ONE listing: where the listing ranks, how big the competition is, how strong the top 40 is,
// and a demand proxy. The model never counts by eye: it quotes this script's output.
// Input: a folder of per-term JSON files made by scripts/term-file.mjs from `search_listings` (sort_on "score", limit 40,
// include_description false, currency USD). One file per tag or candidate keyword. No API calls. Node >= 18, macOS/Windows/Linux.
//
// Usage: node scripts/tag-audit.mjs <folder> --listing-id <id> [--own-tags "tag one|tag two"] [--exclude "<regex>"] [--md] [--out file]
//   --own-tags  the listing's current tags (pipe separated); marks each row "current" or "candidate"
//   --exclude   drop noise titles before the statistics (same idea as keyword-stats.mjs)
//   --listing   JSON of the audited listing {title, description, price, num_favorers, taxonomy_id}: adds the "why it ranks or not"
//               diagnosis for every current tag (probable reasons from observable facts, never proof) and a suggested action
//
// Columns
//   etsy_listings  total live listings for the term
//   own_rank       position of the listing in the saved results (score order), or "-" if not in them
//   difficulty     HEURISTIC low/medium/high from result count, favorites and shop sales of ranks 1-10
//   demand         HEURISTIC median favorites per day of listings under 180 days old
//   newcomers %    share of the sample under 90 days old that already has favorites or reviews
//   pulled         date of the saved search (a listing published or edited later cannot show up in it)
// Honest limits: `score` order approximates Etsy relevance but is not the page a buyer sees; the API has no search volume
// and no sales per listing. No column here is a reason on its own to drop a tag.
import fs from "node:fs";
import path from "node:path";
import { flag, arg, readJson, listDir, writeJson, termMetrics, readSearch, normKey, findRiskTerms, DEMAND_NOTE } from "./_lib.mjs";

const pos = []; for (let i = 2; i < process.argv.length; i++) { const a = process.argv[i]; if (["--listing-id", "--own-tags", "--exclude", "--out", "--listing"].includes(a)) i++; else if (!a.startsWith("--")) pos.push(a); }
const dir = pos[0];
const listingId = arg("--listing-id");
if (!dir || !listingId) { console.error('Usage: node scripts/tag-audit.mjs <folder> --listing-id <id> [--own-tags "a|b"] [--exclude "<regex>"] [--md] [--out file]'); process.exit(2); }
const exclude = arg("--exclude") ? new RegExp(arg("--exclude"), "i") : null;
const ownTags = new Set((arg("--own-tags") || "").split("|").map((s) => s.trim().toLowerCase()).filter(Boolean));
const rows = [], samples = {};
for (const f of listDir(dir)) {
  if (!f.endsWith(".json") || ["own.json", "stats.json", "tag-audit.json"].includes(f)) continue;
  const d = readSearch(path.join(dir, f));
  if (!d || d.total_count == null) continue;
  const m = termMetrics(d, { excludeRe: exclude, listingId });
  const term = d.term;
  samples[term] = d.results.filter((r) => !exclude || !exclude.test(r.title || ""));
  rows.push({ term, kind: ownTags.size ? (ownTags.has(term.toLowerCase()) ? "current" : "candidate") : "-", brand: findRiskTerms(term), ...m });
}
if (!rows.length) { console.error("no per-term files with total_count found in " + dir); process.exit(1); }
rows.sort((a, b) => (b.demand_fav_day ?? -1) - (a.demand_fav_day ?? -1) || a.etsy_listings - b.etsy_listings);

const listing = arg("--listing") ? readJson(arg("--listing")) : null;
const diagnosis = listing ? rows.filter((r) => r.kind !== "candidate").map(diagnose) : [];

function diagnose(r) {
  const norm = (t) => " " + normKey(t) + " ";
  const p = norm(r.term), title = norm(listing.title), desc = String(listing.description || "");
  const all = samples[r.term].filter((x) => String(x.listing_id) !== String(listingId)), top = all.slice(0, 10);
  const inTitle = title.includes(p) ? (norm(String(listing.title).slice(0, 40)).includes(p.trimEnd()) ? "first 40" : "later") : p.trim().split(" ").every((w) => title.includes(" " + w + " ")) ? "words only" : "no";
  const inDesc = norm(desc.slice(0, 160)).includes(p) ? "opening" : norm(desc).includes(p) ? "lower" : "no";
  const topTitle = top.filter((x) => norm(x.title).includes(p)).length;
  const cats = {}; for (const x of all) cats[x.taxonomy_id] = (cats[x.taxonomy_id] || 0) + 1;
  const mainCat = Object.entries(cats).sort((a, b) => b[1] - a[1])[0] || [];
  const reasons = [], fixes = [];
  if (inTitle === "no") { reasons.push(`phrase not in title (${topTitle}/${top.length} leaders have it)`); fixes.push("use it in the title only if it reads as part of the product name"); }
  if (inDesc === "no") { reasons.push("not in description"); fixes.push("use it naturally in the description"); }
  else if (inDesc === "lower") fixes.push("use it in the first 160 characters");
  if (listing.taxonomy_id && mainCat[0] && String(listing.taxonomy_id) !== mainCat[0] && mainCat[1] > all.length / 2) { reasons.push(`category ${listing.taxonomy_id}, most results are ${mainCat[0]}`); fixes.push("check the category"); }
  if (listing.num_favorers != null && r.top10_fav_med != null && r.top10_fav_med >= Math.max(5, listing.num_favorers * 2)) reasons.push(`leaders have more favorites (${r.top10_fav_med} vs ${listing.num_favorers})`);
  if (listing.price && r.med_price && listing.price / r.med_price > 1.25) reasons.push(`price ${listing.price} vs median ${r.med_price}`);
  if (r.etsy_listings > 100000) reasons.push(`very crowded (${r.etsy_listings.toLocaleString("en-US")} listings)`);
  const action = r.brand.length ? "Brand term: raise with the owner" : r.own_rank ? "Ranked: keep" : fixes.length ? "Keep, improve the text" : "Review fit with the product; replace only if it does not describe it";
  return { term: r.term, own_rank: r.own_rank ?? null, in_title: inTitle, in_description: inDesc, reasons, fixes, action };
}

const out = { diagnosis, listing_id: String(listingId), folder: dir, generated: new Date().toISOString().slice(0, 10), thin_sample_terms: rows.filter((r) => r.thin).map((r) => r.term), rows };
if (arg("--out")) writeJson(arg("--out"), out);
if (flag("--md") || !arg("--out")) {
  console.log("| Term | Type | Etsy listings | Own rank | Difficulty (heuristic) | Demand fav/day (heuristic) | Newcomers % | Top-10 fav | Median price | Pulled |");
  console.log("|---|---|---|---|---|---|---|---|---|---|");
  for (const r of rows) console.log(`| ${r.term} | ${r.kind} | ${r.etsy_listings.toLocaleString("en-US")} | ${r.own_rank ?? "-"} | ${r.difficulty ?? "-"} | ${r.demand_fav_day ?? "-"} | ${r.newcomer_pct ?? "-"} | ${r.top10_fav_med ?? "-"} | ${r.med_price ?? "-"} | ${String(r.pulled_at || "unknown").slice(0, 10)} |`);
  console.log("\n" + DEMAND_NOTE);
  if (rows.some((r) => r.fav_sum == null)) console.log("Some saved searches have no favorite counts (older pulls): pull those terms again.");
  if (diagnosis.length) {
    console.log("\n| Tag | Own rank (top 40) | In title | In description | Possible reasons (not proof) | What to do | Suggested action |\n|---|---|---|---|---|---|---|");
    for (const d of diagnosis) console.log(`| ${d.term} | ${d.own_rank ?? "-"} | ${d.in_title} | ${d.in_description} | ${d.own_rank ? "ranking" : d.reasons.join("; ") || "no visible gap: likely age, sales history or too few favorites"} | ${d.fixes.join("; ") || "no text gap: wait for sales and favorites, check featured image"} | ${d.action} |`);
  }
  if (out.thin_sample_terms.length) console.log(`\nThin sample (<25 usable results, treat as weak evidence): ${out.thin_sample_terms.join(", ")}`);
}
