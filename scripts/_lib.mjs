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

// ---- keyword statistics shared by tag-audit.mjs and keyword-bank.mjs (no API calls) ----
const medianOf = (a) => { const v = a.filter((x) => typeof x === "number" && !Number.isNaN(x)).sort((x, y) => x - y); if (!v.length) return null; const m = (v.length - 1) / 2; return +((v[Math.floor(m)] + v[Math.ceil(m)]) / 2).toFixed(2); };
const round2 = (x) => (x == null ? null : +x.toFixed(2));
// d = one per-term file ({term,total_count,results[]}) from scripts/term-file.mjs. excludeRe = optional RegExp for noise titles.
export function termMetrics(d, { excludeRe = null, listingId = null } = {}) {
  const now = Date.now() / 1000;
  const all = d.results || [];
  const used = excludeRe ? all.filter((r) => !excludeRe.test(r.title || "")) : all;
  const ownIdx = listingId == null ? -1 : all.findIndex((r) => String(r.listing_id) === String(listingId));
  const top10Fav = medianOf(used.slice(0, 10).map((r) => r.num_favorers));
  const hasFav = used.some((r) => typeof r.num_favorers === "number");
  const favSum = hasFav ? used.reduce((s, r) => s + (typeof r.num_favorers === "number" ? r.num_favorers : 0), 0) : null;
  const fresh = used.length ? Math.round((100 * used.filter((r) => typeof r.updated === "number" && now - r.updated < 90 * 86400).length) / used.length) : null;
  const competition = Math.log10(d.total_count + 1) * (1 + Math.log10(1 + (top10Fav || 0)));
  const opportunity = competition > 0 && favSum != null ? Math.log10(1 + favSum) / competition : null;
  return {
    etsy_listings: d.total_count, sample: all.length, usable: used.length, has_fav: hasFav,
    thin: used.length < 25 && d.total_count >= 40, own_rank: ownIdx >= 0 ? ownIdx + 1 : null,
    top10_fav_med: top10Fav, fresh_90d_pct: fresh, fav_sum: favSum, med_price: medianOf(used.map((r) => r.price_converted ?? r.price)),
    competition: round2(competition), opportunity: round2(opportunity),
  };
}
