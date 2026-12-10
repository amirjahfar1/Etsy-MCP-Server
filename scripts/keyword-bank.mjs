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
//   list   [--cluster <slug>] [--json]    Terms with their numbers (sorted by the demand heuristic); with no --cluster lists the clusters.
//
// Reuse decision (defaults; the model may override with a reason, e.g. a seasonal spike or --refresh):
//   missing from the bank, file gone, no num_favorers in it, or older (by pulled_at) than --max-age (30 d)  -> pull
//   term is a CURRENT tag of the listing under audit and older than --rank-age (14 d)         -> pull (own rank needs a fresh page)
//   <= --rank-age days                                                                        -> reuse
//   otherwise                                                                                 -> reuse-market (fine for candidate research)
import fs from "node:fs";
import path from "node:path";
import { ROOT, arg, flag, readJson, writeJson, listDir, isDir, exists, termMetrics, readSearch, folderDate, ageInDays, DEMAND_NOTE } from "./_lib.mjs";

const BANK = path.join(ROOT, "data", "keyword-bank.json");
const key = (t) => String(t || "").toLowerCase().replace(/\s+/g, " ").trim();
const slug = (t) => key(t).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const rel = (p) => path.relative(ROOT, p).split(path.sep).join("/");
export const loadBank = () => (exists(BANK) ? readJson(BANK) : { version: 1, clusters: {}, terms: {} });
const save = (b) => { fs.mkdirSync(path.dirname(BANK), { recursive: true }); writeJson(BANK, b); };

export function decide(bank, term, { current, maxAge, rankAge, refresh }) {
  const e = bank.terms[key(term)];
  if (refresh) return { status: "pull", reason: "refresh requested" };
  if (!e) return { status: "pull", reason: "not in the bank" };
  if (!e.file || !exists(path.join(ROOT, e.file))) return { status: "pull", reason: "saved file is gone" };
  if (!e.has_fav) return { status: "pull", reason: "saved data has no favorites" };
  const age = ageInDays(e.pulled_at || e.checked);
  if (age == null) return { status: "pull", reason: "pull date unknown" };
  if (age > maxAge) return { status: "pull", reason: `stale (${age} days > ${maxAge})`, age };
  if (current.has(key(term)) && age > rankAge) return { status: "pull", reason: `current tag, own rank needs a fresh page (${age} days > ${rankAge})`, age };
  const note = e.thin ? "thin sample: consider a broader term" : "";
  return age <= rankAge ? { status: "reuse", reason: `fresh (${age} days)`, age, note } : { status: "reuse-market", reason: `usable for market data (${age} days)`, age, note };
}

// Saves every per-term file of a research folder. The date is the file's own pull date, so a reused pull never looks new,
// and an older file never overwrites newer numbers.
export function ingestFolder(dir, { cluster, name, exclude, account, listingId, role, intents = {}, date, move } = {}) {
  const bank = loadBank();
  const excludeRe = exclude ? new RegExp(exclude, "i") : null;
  const cl = (bank.clusters[cluster] ||= { name: name || cluster, terms: [] });
  if (name) cl.name = name;
  let n = 0; const notes = [];
  for (const f of listDir(dir)) {
    if (!f.endsWith(".json") || ["own.json", "stats.json", "tag-audit.json"].includes(f)) continue;
    const d = readSearch(path.join(dir, f));
    if (!d || d.total_count == null) continue;
    const term = key(d.term);
    const prev = bank.terms[term];
    const pulled = date || d.pulled_at || folderDate(dir);
    const checked = pulled ? pulled.slice(0, 10) : null;
    const used_by = [...(prev?.used_by || [])];
    if (listingId) {
      const use = { account: account || null, listing_id: String(listingId), role: role || "candidate", date: checked };
      if (!used_by.some((u) => u.account === use.account && u.listing_id === use.listing_id && u.date === use.date)) used_by.push(use);
    }
    let useCluster = cluster;
    if (prev && prev.cluster !== cluster && !move) { useCluster = prev.cluster; notes.push(`${term}: kept in cluster "${prev.cluster}" (use --move to re-assign)`); }
    if (prev?.checked && (!checked || prev.checked > checked)) {
      Object.assign(prev, { used_by: used_by.slice(-20) });
      notes.push(`${term}: bank already has a newer pull (${prev.checked}), numbers kept`);
    } else {
      const m = termMetrics(d, { excludeRe });
      delete m.own_rank; delete m.sample;
      bank.terms[term] = { cluster: useCluster, intent: intents[term] || prev?.intent || null, ...m, checked, pulled_at: pulled || null, file: rel(path.join(dir, f)), exclude: exclude || null, top40_ids: d.results.map((r) => String(r.listing_id)), used_by: used_by.slice(-20) };
      n++;
    }
    const target = (bank.clusters[useCluster] ||= { name: useCluster, terms: [] });
    if (!target.terms.includes(term)) target.terms.push(term);
    if (prev && prev.cluster !== useCluster) { const old = bank.clusters[prev.cluster]; if (old) old.terms = old.terms.filter((x) => x !== term); }
  }
  save(bank);
  return { n, notes };
}

// Entries saved before the heuristic columns existed are recomputed from their saved file when it is still there.
function filled(e) {
  if (e.demand_fav_day !== undefined || !e.file) return e;
  const d = readSearch(path.join(ROOT, e.file));
  if (!d) return e;
  const m = termMetrics(d, { excludeRe: e.exclude ? new RegExp(e.exclude, "i") : null });
  return { ...e, demand_fav_day: m.demand_fav_day, difficulty: m.difficulty, newcomer_pct: m.newcomer_pct, top10_fav_med: m.top10_fav_med };
}
const show = (x) => (x == null ? "-" : x.toLocaleString("en-US", { maximumFractionDigits: 3 }));
const byDemand = (a, b) => (b.demand_fav_day ?? -1) - (a.demand_fav_day ?? -1);

function cli() {
const cmd = process.argv[2];
const VALUE = new Set(["--current", "--max-age", "--rank-age", "--cluster", "--name", "--account", "--listing-id", "--role", "--intents", "--exclude", "--date", "--limit"]);
const pos = []; for (let i = 3; i < process.argv.length; i++) { const a = process.argv[i]; if (VALUE.has(a)) i++; else if (!a.startsWith("--")) pos.push(a); }
const usage = () => { console.error(fs.readFileSync(new URL(import.meta.url), "utf8").split("\n").slice(1, 22).join("\n").replace(/^\/\/ ?/gm, "")); process.exit(2); };

if (cmd === "check") {
  if (!pos.length) usage();
  const bank = loadBank();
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
  const { n, notes } = ingestFolder(dir, { cluster, name: arg("--name"), exclude: arg("--exclude"), account: arg("--account"), listingId: arg("--listing-id"), role: arg("--role"), intents: arg("--intents") ? JSON.parse(arg("--intents")) : {}, date: arg("--date"), move: flag("--move") });
  console.log(`saved ${n} term(s) into cluster "${cluster}" -> data/keyword-bank.json`);
  notes.forEach((x) => console.log("note: " + x));
} else if (cmd === "stage") {
  const out = pos[0], terms = pos.slice(1);
  if (!out || !terms.length) usage();
  const bank = loadBank(); fs.mkdirSync(out, { recursive: true }); let n = 0;
  for (const t of terms) {
    const e = bank.terms[key(t)];
    if (!e || !e.file || !exists(path.join(ROOT, e.file))) { console.error(`skip ${t}: not in the bank`); continue; }
    const d = readJson(path.join(ROOT, e.file));
    writeJson(path.join(out, slug(t) + ".json"), { ...d, pulled_at: d.pulled_at || e.pulled_at || e.checked }); n++;
  }
  console.log(`staged ${n}/${terms.length} term file(s) into ${out}`);
} else if (cmd === "related") {
  if (!pos.length) usage();
  const words = key(pos.join(" ")).split(" "), bank = loadBank(), limit = Number(arg("--limit") || 20);
  const hits = Object.entries(bank.terms).filter(([t]) => { const have = t.split(" "); return words.every((w) => have.includes(w) || have.includes(w + "s")); }).map(([t, e]) => ({ t, ...filled(e) })).sort(byDemand).slice(0, limit);
  if (!hits.length) console.log("no saved term contains: " + words.join(" "));
  else { console.log("| Term | Cluster | Pulled | Etsy listings | Difficulty (heuristic) | Demand fav/day (heuristic) |\n|---|---|---|---|---|---|"); for (const e of hits) console.log(`| ${e.t} | ${e.cluster} | ${e.checked || "-"} | ${show(e.etsy_listings)} | ${e.difficulty ?? "-"} | ${show(e.demand_fav_day)} |`); console.log("\n" + DEMAND_NOTE); }
} else if (cmd === "list") {
  const bank = loadBank(), c = arg("--cluster");
  if (!c) {
    const rows = Object.entries(bank.clusters).map(([s, v]) => ({ cluster: s, name: v.name, terms: v.terms.length }));
    if (flag("--json")) console.log(JSON.stringify(rows, null, 2)); else { console.log("| Cluster | Name | Terms |\n|---|---|---|"); rows.forEach((r) => console.log(`| ${r.cluster} | ${r.name} | ${r.terms} |`)); if (!rows.length) console.log("(bank is empty)"); }
  } else {
    const rows = (bank.clusters[c]?.terms || []).map((t) => ({ term: t, ...filled(bank.terms[t]) })).sort(byDemand);
    if (flag("--json")) console.log(JSON.stringify(rows, null, 2));
    else { console.log("| Term | Intent | Pulled | Etsy listings | Difficulty (heuristic) | Demand fav/day (heuristic) | Newcomers with favorites % | Top-10 fav |\n|---|---|---|---|---|---|---|---|"); rows.forEach((r) => console.log(`| ${r.term} | ${r.intent || "-"} | ${r.checked || "-"} | ${show(r.etsy_listings)} | ${r.difficulty ?? "-"} | ${show(r.demand_fav_day)} | ${r.newcomer_pct ?? "-"} | ${r.top10_fav_med ?? "-"} |`)); console.log("\n" + DEMAND_NOTE); }
  }
} else usage();
}
if (process.argv[1] && path.basename(process.argv[1]) === "keyword-bank.mjs") cli();
