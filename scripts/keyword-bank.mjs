#!/usr/bin/env node
// Keyword bank: every keyword researched on Etsy is saved here, grouped in clusters, so the next audit can REUSE fresh research
// instead of pulling the same top 40 again. No API calls, Node >= 18, identical on macOS, Windows and Linux.
// Store: data/keyword-bank.json (local, gitignored). The raw per-term files stay in data/research/<cluster>/<date>/<term>.json.
//
// Commands
//   check  "<term>" ["<term>" ...] [--current "a|b"] [--max-age 30] [--rank-age 14] [--refresh] [--json]
//          Decides per term: reuse | reuse-market | pull   (the DECISION rule, see below)
//   ingest <folder> --cluster <slug> [--name "Cluster name"] [--account A --listing-id ID --role current|candidate]
//          [--intents '{"dragon ring":"head"}'] [--exclude "<regex>"] [--date YYYY-MM-DD] [--move]
//          Saves every per-term file of a research folder (made by term-file.mjs) into the bank with its metrics and cluster.
//   stage  <out-folder> "<term>" ...      Copies the saved per-term files into one folder so tag-audit.mjs can read cached + fresh together.
//   related "<words>" [--limit 20]        Already-researched terms containing all the words (candidate ideas without any API call).
//   list   [--cluster <slug>] [--json]    Terms with their numbers (sorted by opportunity); with no --cluster lists the clusters.
//
// Reuse decision (defaults; the model may override with a reason, e.g. a seasonal spike or --refresh):
//   missing from the bank, file gone, no num_favorers in it, or older than --max-age (30 d)  -> pull
//   term is a CURRENT tag of the listing under audit and older than --rank-age (14 d)         -> pull (own rank needs a fresh page)
//   <= --rank-age days                                                                        -> reuse
//   otherwise                                                                                 -> reuse-market (fine for candidate research)
import fs from "node:fs";
import path from "node:path";
import { ROOT, arg, flag, readJson, writeJson, listDir, isDir, exists, termMetrics } from "./_lib.mjs";

const BANK = path.join(ROOT, "data", "keyword-bank.json");
const cmd = process.argv[2];
const VALUE = new Set(["--current", "--max-age", "--rank-age", "--cluster", "--name", "--account", "--listing-id", "--role", "--intents", "--exclude", "--date", "--limit"]);
const pos = []; for (let i = 3; i < process.argv.length; i++) { const a = process.argv[i]; if (VALUE.has(a)) i++; else if (!a.startsWith("--")) pos.push(a); }
const key = (t) => String(t || "").toLowerCase().replace(/\s+/g, " ").trim();
const slug = (t) => key(t).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const today = () => new Date().toISOString().slice(0, 10);
const ageDays = (d) => Math.floor((Date.now() - new Date(d + "T00:00:00Z").getTime()) / 86400000);
const rel = (p) => path.relative(ROOT, p).split(path.sep).join("/");
const load = () => (exists(BANK) ? readJson(BANK) : { version: 1, clusters: {}, terms: {} });
const save = (b) => { fs.mkdirSync(path.dirname(BANK), { recursive: true }); writeJson(BANK, b); };
const usage = () => { console.error(fs.readFileSync(new URL(import.meta.url), "utf8").split("\n").slice(1, 22).join("\n").replace(/^\/\/ ?/gm, "")); process.exit(2); };

function decide(bank, term, { current, maxAge, rankAge, refresh }) {
  const e = bank.terms[key(term)];
  if (refresh) return { status: "pull", reason: "refresh requested" };
  if (!e) return { status: "pull", reason: "not in the bank" };
  if (!e.file || !exists(path.join(ROOT, e.file))) return { status: "pull", reason: "saved file is gone" };
  if (!e.has_fav) return { status: "pull", reason: "saved data has no favorites (demand proxy)" };
  const age = ageDays(e.checked);
  if (age > maxAge) return { status: "pull", reason: `stale (${age} days > ${maxAge})`, age };
  if (current.has(key(term)) && age > rankAge) return { status: "pull", reason: `current tag, own rank needs a fresh page (${age} days > ${rankAge})`, age };
  const note = e.thin ? "thin sample: consider a broader term" : "";
  return age <= rankAge ? { status: "reuse", reason: `fresh (${age} days)`, age, note } : { status: "reuse-market", reason: `usable for market data (${age} days)`, age, note };
}

if (cmd === "check") {
  if (!pos.length) usage();
  const bank = load();
  const opt = { current: new Set((arg("--current") || "").split("|").map(key).filter(Boolean)), maxAge: Number(arg("--max-age") || 30), rankAge: Number(arg("--rank-age") || 14), refresh: flag("--refresh") };
  const out = pos.map((t) => { const e = bank.terms[key(t)]; return { term: key(t), ...decide(bank, t, opt), cluster: e?.cluster || null, file: e?.file || null }; });
  if (flag("--json")) console.log(JSON.stringify(out, null, 2));
  else {
    console.log("| Term | Decision | Why | Cluster |\n|---|---|---|---|");
    for (const r of out) console.log(`| ${r.term} | ${r.status} | ${r.reason}${r.note ? "; " + r.note : ""} | ${r.cluster || "-"} |`);
    const n = (s) => out.filter((r) => r.status === s).length;
    console.log(`\nreuse ${n("reuse")}, reuse-market ${n("reuse-market")}, pull ${n("pull")} (only the "pull" terms need search_listings calls)`);
  }
} else if (cmd === "ingest") {
  const dir = pos[0], cluster = arg("--cluster");
  if (!dir || !cluster || !isDir(dir)) usage();
  const bank = load();
  const excludeRe = arg("--exclude") ? new RegExp(arg("--exclude"), "i") : null;
  const intents = arg("--intents") ? JSON.parse(arg("--intents")) : {};
  const folderDate = (/(\d{4}-\d{2}-\d{2})/.exec(dir.split(/[\\/]/).join("/")) || [])[1];
  const checked = arg("--date") || folderDate || today();
  const cl = (bank.clusters[cluster] ||= { name: arg("--name") || cluster, terms: [] });
  if (arg("--name")) cl.name = arg("--name");
  let n = 0; const notes = [];
  for (const f of listDir(dir)) {
    if (!f.endsWith(".json") || ["own.json", "stats.json", "tag-audit.json"].includes(f)) continue;
    let d; try { d = readJson(path.join(dir, f)); } catch { continue; }
    if (!d || !Array.isArray(d.results) || d.total_count == null) continue;
    const term = key(d.term || f.replace(/\.json$/, ""));
    const prev = bank.terms[term];
    const m = termMetrics(d, { excludeRe });
    let useCluster = cluster;
    if (prev && prev.cluster !== cluster && !flag("--move")) { useCluster = prev.cluster; notes.push(`${term}: kept in cluster "${prev.cluster}" (use --move to re-assign)`); }
    const used_by = prev?.used_by || [];
    if (arg("--listing-id")) used_by.push({ account: arg("--account") || null, listing_id: String(arg("--listing-id")), role: arg("--role") || "candidate", date: checked });
    bank.terms[term] = {
      cluster: useCluster, intent: intents[term] || prev?.intent || null, checked, file: rel(path.join(dir, f)),
      etsy_listings: m.etsy_listings, usable: m.usable, has_fav: m.has_fav, thin: m.thin, top10_fav_med: m.top10_fav_med,
      fresh_90d_pct: m.fresh_90d_pct, fav_sum: m.fav_sum, med_price: m.med_price, competition: m.competition, opportunity: m.opportunity,
      top40_ids: (d.results || []).map((r) => String(r.listing_id)), used_by: used_by.slice(-20),
    };
    const target = (bank.clusters[useCluster] ||= { name: useCluster, terms: [] });
    if (!target.terms.includes(term)) target.terms.push(term);
    if (useCluster !== cluster || (prev && prev.cluster !== useCluster)) { /* moved or kept */ }
    if (prev && prev.cluster !== useCluster) { const old = bank.clusters[prev.cluster]; if (old) old.terms = old.terms.filter((x) => x !== term); }
    n++;
  }
  save(bank);
  console.log(`saved ${n} term(s) into cluster "${cluster}" (checked ${checked}) -> data/keyword-bank.json`);
  notes.forEach((x) => console.log("note: " + x));
} else if (cmd === "stage") {
  const out = pos[0], terms = pos.slice(1);
  if (!out || !terms.length) usage();
  const bank = load(); fs.mkdirSync(out, { recursive: true }); let n = 0;
  for (const t of terms) {
    const e = bank.terms[key(t)];
    if (!e || !exists(path.join(ROOT, e.file))) { console.error(`skip ${t}: not in the bank`); continue; }
    fs.copyFileSync(path.join(ROOT, e.file), path.join(out, slug(t) + ".json")); n++;
  }
  console.log(`staged ${n}/${terms.length} term file(s) into ${out}`);
} else if (cmd === "related") {
  if (!pos.length) usage();
  const words = key(pos.join(" ")).split(" "), bank = load(), limit = Number(arg("--limit") || 20);
  const hits = Object.entries(bank.terms).filter(([t]) => words.every((w) => t.includes(w))).sort((a, b) => (b[1].opportunity ?? -1) - (a[1].opportunity ?? -1)).slice(0, limit);
  if (!hits.length) console.log("no saved term contains: " + words.join(" "));
  else { console.log("| Term | Cluster | Checked | Etsy listings | Opportunity |\n|---|---|---|---|---|"); for (const [t, e] of hits) console.log(`| ${t} | ${e.cluster} | ${e.checked} | ${e.etsy_listings.toLocaleString("en-US")} | ${e.opportunity ?? "n/a"} |`); }
} else if (cmd === "list") {
  const bank = load(), c = arg("--cluster");
  if (!c) {
    const rows = Object.entries(bank.clusters).map(([s, v]) => ({ cluster: s, name: v.name, terms: v.terms.length }));
    if (flag("--json")) console.log(JSON.stringify(rows, null, 2)); else { console.log("| Cluster | Name | Terms |\n|---|---|---|"); rows.forEach((r) => console.log(`| ${r.cluster} | ${r.name} | ${r.terms} |`)); if (!rows.length) console.log("(bank is empty)"); }
  } else {
    const rows = (bank.clusters[c]?.terms || []).map((t) => ({ term: t, ...bank.terms[t] })).sort((a, b) => (b.opportunity ?? -1) - (a.opportunity ?? -1));
    if (flag("--json")) console.log(JSON.stringify(rows, null, 2));
    else { console.log("| Term | Intent | Checked | Etsy listings | Top-10 fav | Fav sum | Opportunity |\n|---|---|---|---|---|---|---|"); rows.forEach((r) => console.log(`| ${r.term} | ${r.intent || "-"} | ${r.checked} | ${r.etsy_listings.toLocaleString("en-US")} | ${r.top10_fav_med ?? "-"} | ${r.fav_sum ?? "n/a"} | ${r.opportunity ?? "n/a"} |`)); }
  }
} else usage();
