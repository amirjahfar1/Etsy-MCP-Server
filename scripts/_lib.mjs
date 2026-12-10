// Shared helpers for the project's Node scripts (works on macOS, Windows, Linux; no dependencies).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const readJson = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
export const tryJson = (p) => { try { return readJson(p); } catch (e) { return { __error__: String(e.message || e) }; } };
export const exists = (p) => fs.existsSync(p);
export const isDir = (p) => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };
export const listDir = (p) => (isDir(p) ? fs.readdirSync(p).sort() : []);
export const writeJson = (p, o) => fs.writeFileSync(p, JSON.stringify(o, null, 2) + "\n");
export const arg = (name) => { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : undefined; };
export const flag = (name) => process.argv.includes(name);
export const sevRank = { high: 0, med: 1, low: 2 };

// ---- brand / franchise screen (one implementation for every script; terms in scripts/risk-terms.txt) ----
const RISK_FILE = path.join(ROOT, "scripts", "risk-terms.txt");
// Terms that are ordinary words without their hyphen ("off white" is a colour), so only the hyphenated spelling counts.
const HYPHEN_ONLY = new Set(["off-white"]);
const plain = (s) => String(s ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/&#0?39;|&apos;|[\u2018\u2019\u02bc]/g, "'");
const spaced = (s) => " " + s.split(/[^\p{L}\p{N}]+/u).filter(Boolean).join(" ") + " ";
let riskCache;
function riskTerms() {
  if (riskCache) return riskCache;
  let lines = [];
  try { lines = fs.readFileSync(RISK_FILE, "utf8").split(/\r?\n/).map((l) => l.trim().toLowerCase()).filter((l) => l && !l.startsWith("#")); } catch { /* optional file */ }
  riskCache = lines.map((term) => {
    const t = plain(term).replace(/'/g, "");
    const forms = HYPHEN_ONLY.has(term) ? [] : [spaced(t)];
    if (/[-\/]/.test(term) && !HYPHEN_ONLY.has(term)) forms.push(spaced(t.replace(/[-\/]/g, ""))); // spider-man -> spiderman, ac/dc -> acdc
    return { term, forms };
  });
  return riskCache;
}
// Returns the risk-terms.txt entries found in a string (or array of strings). Whole words only; hyphen, slash, apostrophe,
// possessive and accent differences do not hide a match. A hit is a review flag, not a verdict.
export function findRiskTerms(text) {
  const raw = plain(Array.isArray(text) ? text.join(" | ") : text);
  const hay = [spaced(raw.replace(/'/g, "")), spaced(raw.replace(/'s(?![\p{L}\p{N}])/gu, "").replace(/'/g, ""))];
  return riskTerms().filter(({ term, forms }) => (HYPHEN_ONLY.has(term) ? new RegExp("(?<![a-z0-9])" + term + "(?![a-z0-9])").test(raw) : forms.some((f) => hay.some((h) => h.includes(f))))).map((x) => x.term);
}

// ---- keyword research files and statistics (no API calls) ----
export const normKey = (s) => String(s || "").toLowerCase().replace(/&#0?39;|['\u2019]/g, "").split(/[^a-z0-9]+/).filter(Boolean).join(" ");
export const stemWords = (s) => normKey(s).split(" ").filter(Boolean).map((w) => w.replace(/(?<=..)s$/, ""));
export const PRECIOUS = /sterling|925|solid gold|\b(10|14|18|22)\s?k\b|tungsten|moissanite|diamond|gemstone|platinum/i;

// Date a search was pulled: the saved pulled_at, else the date in its folder name. Never the file's modification time.
export const folderDate = (file) => (String(file).match(/\d{4}-\d{2}-\d{2}/g) || []).pop() || null;
export const ageInDays = (iso) => { const t = Date.parse(iso || ""); return Number.isNaN(t) ? null : Math.max(0, Math.floor((Date.now() - t) / 86400000)); };
export function readSearch(file) {
  let d; try { d = readJson(file); } catch { return null; }
  if (!d?.term || !Array.isArray(d.results)) return null;
  if (!d.pulled_at) d.pulled_at = folderDate(file);
  return d;
}
// All searches of a research folder, noise removed once, so every count afterwards uses the same listings.
// state.json (written by keyword-research.mjs) says which terms belong to the run and which are "adjacent" (synonym/audience)
// terms; an adjacent search only counts listings that name the product (last word of a given keyword).
export function loadSearches(folder, { reject = null } = {}) {
  const sf = path.join(folder, "state.json");
  const state = exists(sf) ? tryJson(sf) : {};
  const re = reject || (state.reject ? new RegExp(state.reject, "i") : null);
  const run = state.terms ? new Set([...(state.seeds || []), ...state.terms, ...(state.adjacent || [])].map(normKey)) : null;
  const adjacent = new Set((state.adjacent || []).map(normKey));
  const nouns = new Set((state.seeds || []).map((s) => stemWords(s).pop()).filter(Boolean));
  const onProduct = (r) => !nouns.size || stemWords([r.title, ...(r.tags || [])].join(" ")).some((w) => nouns.has(w));
  const out = [];
  for (const f of listDir(folder).filter((f) => f.endsWith(".json"))) {
    const d = readSearch(path.join(folder, f));
    if (!d || (run && !run.has(normKey(d.term)))) continue;
    const isAdj = adjacent.has(normKey(d.term));
    out.push({ ...d, adjacent: isAdj, read: d.results.length, results: d.results.filter((r) => !(re && re.test(r.title || "")) && (!isAdj || onProduct(r))) });
  }
  return out;
}
// Different listings across searches, and how many of them use each tag.
export function tagUse(searches) {
  const listings = new Map(), use = new Map();
  for (const s of searches) for (const r of s.results) listings.set(r.listing_id, r);
  for (const r of listings.values()) for (const t of new Set((r.tags || []).map(normKey))) if (t) use.set(t, (use.get(t) || 0) + 1);
  return { listings, use };
}

const medianOf = (a, digits = 2) => { const v = a.filter((x) => typeof x === "number" && !Number.isNaN(x)).sort((x, y) => x - y); if (!v.length) return null; const m = (v.length - 1) / 2; return +((v[Math.floor(m)] + v[Math.ceil(m)]) / 2).toFixed(digits); };

// Difficulty is a labelled heuristic from result count and the strength of ranks 1-10. The thresholds are judgment, not
// measured against sales.
export function difficultyLevel(count, leaderFav, leaderSales) {
  if (count == null) return null;
  const points = (count >= 50000 ? 2 : count >= 10000 ? 1 : 0) + (leaderFav >= 200 ? 2 : leaderFav >= 50 ? 1 : 0) + (leaderSales >= 10000 ? 1 : 0);
  return points >= 3 ? "high" : points >= 1 ? "medium" : "low";
}
export const DEMAND_NOTE = "Demand, difficulty and newcomer success are heuristics from public listing data. Etsy's API gives no search volume and no sales per listing.";

// d = one per-term file ({term,total_count,pulled_at,results[]}). excludeRe = optional RegExp for noise titles.
// Listing ages are measured on the day of the pull, because the favorite counts are from that day.
export function termMetrics(d, { excludeRe = null, listingId = null } = {}) {
  const asOf = (Date.parse(d.pulled_at || "") || Date.now()) / 1000;
  const all = d.results || [];
  const used = excludeRe ? all.filter((r) => !excludeRe.test(r.title || "")) : all;
  const ownIdx = listingId == null ? -1 : all.findIndex((r) => String(r.listing_id) === String(listingId));
  const top = used.slice(0, 10);
  const age = (r) => { const t = r.original_created ?? r.created; return typeof t === "number" ? Math.max(0, (asOf - t) / 86400) : null; };
  const hasFav = used.some((r) => typeof r.num_favorers === "number");
  const rates = used.filter((r) => typeof r.num_favorers === "number" && age(r) != null && age(r) <= 180).map((r) => r.num_favorers / Math.max(14, age(r)));
  const dated = used.filter((r) => age(r) != null);
  const young = dated.filter((r) => age(r) <= 90);
  const reviewed = top.filter((r) => typeof r.reviews_90d === "number");
  const top10Fav = medianOf(top.map((r) => r.num_favorers));
  const shopSales = medianOf(top.map((r) => r.shop_sales), 0);
  return {
    etsy_listings: d.total_count, sample: all.length, usable: used.length, has_fav: hasFav,
    thin: used.length < 25 && d.total_count >= 40, own_rank: ownIdx >= 0 ? ownIdx + 1 : null, pulled_at: d.pulled_at || null,
    demand_fav_day: rates.length >= 3 ? medianOf(rates, 3) : null, demand_n: rates.length,
    reviews_90d_top10: reviewed.length ? reviewed.reduce((s, r) => s + r.reviews_90d, 0) : null,
    difficulty: difficultyLevel(d.total_count, top10Fav, shopSales), top10_fav_med: top10Fav, top10_shop_sales_med: shopSales,
    newcomer_pct: dated.length ? Math.round((100 * young.filter((r) => r.num_favorers > 0 || r.reviews_90d > 0).length) / dated.length) : null,
    fav_sum: hasFav ? used.reduce((s, r) => s + (typeof r.num_favorers === "number" ? r.num_favorers : 0), 0) : null,
    med_price: medianOf(used.map((r) => r.price_converted ?? r.price)),
  };
}
