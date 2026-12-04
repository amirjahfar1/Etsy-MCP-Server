#!/usr/bin/env node
// Keyword research + top-listing analysis in one script, so raw Etsy results never pass through the model.
// Read-only public GETs. Uses ONE key: the --account's own app key if it has one, else etsy-mcp-server/.env.
// Node >= 18, macOS, Windows, Linux.
//   start   --seeds "term|term" --type "<product type>" [--account name] [--reject re]   -> pulls the given terms, lists variations
//   expand  <folder> --terms "5-7 variations" [--product <dir>] [--include "<listing url|id>,..."] -> pulls, scores, saves, digest
//   compare <folder> <listing_id>                                                     -> our listing against the winners
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { ROOT, arg, readJson, writeJson, listDir, exists, isDir, termMetrics } from "./_lib.mjs";
import { buildDashboard } from "./keyword-dashboard.mjs";

const die = (m) => { console.error(m); process.exit(1); };
const [cmd, target, extra] = process.argv.slice(2);
const norm = (s) => String(s || "").toLowerCase().replace(/&#39;|'/g, "").split(/[^a-z0-9]+/).filter(Boolean).join(" ");
const stem = (w) => w.replace(/(?<=..)s$/, "");
const words = (s) => norm(s).split(" ").map(stem).filter(Boolean);
const slug = (s) => norm(s).replace(/ /g, "-");
const today = () => new Date().toISOString().slice(0, 10);
const rel = (p) => path.relative(ROOT, p).split(path.sep).join("/");
const FRESH_DAYS = 14, now = Date.now() / 1000;

// ---------- Etsy (4 requests/second, retry on 429)
let headers, last = 0;
function auth(account) {
  const envFile = path.join(ROOT, "etsy-mcp-server", ".env"), accFile = path.join(ROOT, "etsy-mcp-server", "accounts.json");
  const env = Object.fromEntries((exists(envFile) ? fs.readFileSync(envFile, "utf8") : "").split(/\r?\n/).filter((l) => /^\w+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]));
  const store = exists(accFile) ? readJson(accFile) : {};
  const name = account || store.default_account, a = store.accounts?.[name];
  if (account && !a) die(`No connected account "${account}".`);
  const key = a?.api_key || env.ETSY_API_KEY, secret = a?.api_key ? a.shared_secret : env.ETSY_SHARED_SECRET;
  if (!key || !secret) die("No Etsy app key: fill etsy-mcp-server/.env or pass --account <name>.");
  headers = { "x-api-key": `${key}:${secret}` };
}
async function get(p, params = {}) {
  const url = new URL("https://openapi.etsy.com/v3/application" + p);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  for (let i = 0; ; i++) {
    const wait = last + 250 - Date.now(); if (wait > 0) await new Promise((r) => setTimeout(r, wait)); last = Date.now();
    const r = await fetch(url, { headers });
    if (r.status === 429 && i < 4) { await new Promise((res) => setTimeout(res, 1500 * (i + 1))); continue; }
    if (r.status === 401 || r.status === 403) die(`Etsy refused the app key (${r.status}). Pass --account <name> for an account with a working key, or fix etsy-mcp-server/.env.`);
    if (!r.ok) throw new Error(`Etsy ${r.status} on ${p}`);
    return r.json();
  }
}
const money = (m) => (m?.amount != null ? m.amount / m.divisor : null);

// One per-term file, same shape as scripts/term-file.mjs. Reuses a pull of the last FRESH_DAYS days.
async function pull(term, folder) {
  const file = path.join(folder, slug(term) + ".json");
  const parent = path.dirname(folder);
  for (const d of listDir(parent).reverse()) {
    const f = path.join(parent, d, slug(term) + ".json");
    if (exists(f) && Date.now() - fs.statSync(f).mtimeMs < FRESH_DAYS * 86400000) { if (f !== file) fs.copyFileSync(f, file); return { ...readJson(file), reused: true }; }
  }
  const data = await get("/listings/active", { keywords: term, limit: 40, sort_on: "score", currency: "USD" });
  const d = { term, total_count: data.count, results: data.results.map((r, i) => ({
    rank: i + 1, listing_id: r.listing_id, shop_id: r.shop_id, title: r.title, tags: r.tags || [], price: money(r.price), currency: r.price?.currency_code,
    price_converted: money(r.converted_price) ?? undefined, quantity: r.quantity, created: r.created_timestamp, original_created: r.original_creation_timestamp,
    updated: r.updated_timestamp, num_favorers: r.num_favorers, taxonomy_id: r.taxonomy_id, desc_len: (r.description || "").length, desc_first_200: (r.description || "").replace(/\s+/g, " ").slice(0, 200),
  })) };
  writeJson(file, d);
  return d;
}
const loadTerms = (folder) => listDir(folder).filter((f) => f.endsWith(".json")).map((f) => { try { return readJson(path.join(folder, f)); } catch { return null; } }).filter((d) => d?.term && Array.isArray(d.results));
const brandTerms = () => { try { return fs.readFileSync(path.join(ROOT, "scripts", "risk-terms.txt"), "utf8").split(/\r?\n/).map((l) => l.trim().toLowerCase()).filter((l) => l && !l.startsWith("#")); } catch { return []; } };
const isBrand = (k, b) => b.some((x) => ` ${norm(k)} `.includes(` ${norm(x)} `));

// A variation keeps the seed's own words: at least two of them (one for a one-word seed).
const isVariation = (phrase, seeds) => { const p = new Set(words(phrase)); return seeds.some((s) => { const w = words(s); return w.filter((x) => p.has(x)).length >= Math.min(2, w.length); }); };

async function start() {
  const seeds = (arg("--seeds") || "").split("|").map((s) => s.trim()).filter(Boolean), type = arg("--type");
  if (!seeds.length || !type) die('start needs --seeds "term|term" and --type "<product type>"');
  auth(arg("--account"));
  const folder = path.join(ROOT, "data", "research", slug(type), today());
  fs.mkdirSync(folder, { recursive: true });
  const pulled = [];
  for (const s of seeds) pulled.push(await pull(s, folder));
  writeJson(path.join(folder, "state.json"), { type, seeds, account: arg("--account") || null, reject: arg("--reject") || null });
  const reject = arg("--reject") ? new RegExp(arg("--reject"), "i") : null, brands = brandTerms(), used = new Map();
  for (const d of pulled) for (const r of d.results.slice(0, 15)) {
    const phrases = new Set([...r.tags.map(norm), ...r.title.split(/[,|•·–—/;:()]| - /).map(norm)]);
    for (const p of phrases) if (p && p.length <= 40 && isVariation(p, seeds) && !seeds.map(norm).includes(p) && !reject?.test(p) && !isBrand(p, brands)) (used.get(p) || used.set(p, new Set()).get(p)).add(r.listing_id);
  }
  console.log(`Folder: ${rel(folder)}\n\n| Given keyword | Etsy listings | Results | Reused |\n|---|---|---|---|`);
  for (const d of pulled) console.log(`| ${d.term} | ${d.total_count} | ${d.results.length} | ${d.reused ? "yes" : "-"} |`);
  console.log("\n| Variation found in the top 15 listings | Listings using it |\n|---|---|");
  for (const [p, s] of [...used].sort((a, b) => b[1].size - a[1].size).slice(0, 25)) console.log(`| ${p} | ${s.size} |`);
  console.log('\nPick 5-7 variations true for the product, then: expand <folder> --terms "a|b|c|d|e" --product "<product folder>"');
}

function outline(desc) {
  const lines = desc.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  return lines.filter((l) => l.length <= 45 && (/:$/.test(l) || (l === l.toUpperCase() && /[A-Z]{3}/.test(l)))).slice(0, 8);
}
const unescape = (s) => String(s || "").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
async function details(ids) {
  const out = [];
  for (let i = 0; i < ids.length; i += 100) out.push(...(await get("/listings/batch", { listing_ids: ids.slice(i, i + 100).join(","), includes: "Shop,Images,Videos" })).results);
  return out;
}
const card = (l, extraInfo) => ({
  listing_id: l.listing_id, url: l.url, title: unescape(l.title), title_chars: unescape(l.title).length, tags: (l.tags || []).map(unescape), favorites: l.num_favorers ?? null, views: l.views || null,
  shop: l.shop?.shop_name ?? null, shop_sales: l.shop?.transaction_sold_count ?? null, shop_reviews: l.shop?.review_count ?? null,
  age_days: l.original_creation_timestamp ? Math.round((now - l.original_creation_timestamp) / 86400) : null,
  price: money(l.price), currency: l.price?.currency_code, images: l.images?.length ?? null, video: !!l.videos?.length, personalizable: !!l.is_personalizable, has_variations: !!l.has_variations,
  description_start: unescape(l.description).replace(/\s+/g, " ").slice(0, 600), description_sections: outline(unescape(l.description)), description_chars: (l.description || "").length, ...extraInfo,
});

async function expand() {
  if (!target || !isDir(path.resolve(target))) die("expand needs the research folder printed by start");
  const folder = path.resolve(target), state = readJson(path.join(folder, "state.json"));
  const terms = (arg("--terms") || "").split("|").map((s) => s.trim()).filter(Boolean);
  if (!terms.length) die('expand needs --terms "a|b|..."');
  const off = terms.filter((t) => !isVariation(t, state.seeds));
  if (off.length) die(`Not a variation of the given keywords: ${off.join(", ")}`);
  auth(state.account);
  const reject = state.reject ? new RegExp(state.reject, "i") : null, brands = brandTerms();
  const seedIds = new Set(state.seeds.flatMap((s) => readJson(path.join(folder, slug(s) + ".json")).results.map((r) => r.listing_id)));
  console.log("| Variation | Etsy listings | Same listings as the given keywords |\n|---|---|---|");
  for (const t of terms) { const d = await pull(t, folder); const same = d.results.length ? Math.round((100 * d.results.filter((r) => seedIds.has(r.listing_id)).length) / d.results.length) : 0; console.log(`| ${t} | ${d.total_count} | ${same}%${same > 60 ? " (adds little: consider another)" : ""} |`); }
  const searches = loadTerms(folder);

  // live counts for the top 100 tags (script work, no model tokens)
  const use = new Map(), pool = new Map();
  for (const s of searches) for (const r of s.results) {
    if (reject?.test(r.title)) continue;
    const e = pool.get(r.listing_id) || pool.set(r.listing_id, { r, best: r.rank, searches: 0 }).get(r.listing_id);
    e.searches++; e.best = Math.min(e.best, r.rank);
  }
  for (const { r } of pool.values()) for (const t of new Set(r.tags.map(norm))) if (t) use.set(t, (use.get(t) || 0) + 1);
  const countsFile = path.join(folder, "counts.json"), counts = exists(countsFile) ? readJson(countsFile) : {};
  const searched = new Set(searches.map((s) => norm(s.term)));
  // same filter and order as keyword-library.mjs top
  const all = new Map();
  for (const s of searches) for (const r of s.results) all.set(r.listing_id, r);
  const allUse = new Map();
  for (const r of all.values()) for (const t of new Set((r.tags || []).map(norm))) if (t) allUse.set(t, (allUse.get(t) || 0) + 1);
  const top100 = [...allUse].filter(([k]) => !reject?.test(k) && !brands.some((b) => ` ${k} `.includes(` ${b} `))).sort((a, b) => b[1] - a[1]).slice(0, 100);
  for (const [k] of top100) if (!searched.has(k) && counts[k] == null) counts[k] = (await get("/listings/active", { keywords: k, limit: 1 })).count;
  writeJson(countsFile, counts);
  const lib = spawnSync(process.execPath, [path.join(ROOT, "scripts", "keyword-library.mjs"), "top", folder, "--type", state.type, "--save", ...(state.reject ? ["--reject", state.reject] : [])], { encoding: "utf8" });
  if (lib.status !== 0) die("keyword-library failed:\n" + lib.stdout + lib.stderr);

  // winners: strong reviews, strong favorites OR strong rank. Review text is never read, only the count.
  const relevant = [...pool.values()].filter((e) => isVariation(`${e.r.title} ${e.r.tags.join(" ")}`, state.seeds));
  const byRank = [...relevant].sort((a, b) => b.searches - a.searches || a.best - b.best);
  const byFav = [...relevant].sort((a, b) => (b.r.num_favorers || 0) - (a.r.num_favorers || 0));
  const candidates = [...new Map([...byRank.slice(0, 20), ...byFav.slice(0, 20)].map((e) => [e.r.listing_id, e])).values()];
  for (const e of candidates) { try { e.reviews = (await get(`/listings/${e.r.listing_id}/reviews`, { limit: 1 })).count ?? null; } catch { e.reviews = null; } }
  const chosen = new Map(), perShop = new Map();
  const take = (list, why, n) => { let got = 0; for (const e of list) { if (got >= n) break; const id = e.r.listing_id; if (chosen.has(id)) { chosen.get(id).why.push(why); got++; continue; } if ((perShop.get(e.r.shop_id) || 0) >= 2) continue; chosen.set(id, { e, why: [why] }); perShop.set(e.r.shop_id, (perShop.get(e.r.shop_id) || 0) + 1); got++; } };
  take(candidates.filter((e) => e.reviews > 0).sort((a, b) => b.reviews - a.reviews), "reviews", 4);
  take(byFav, "favorites", 4);
  take(byRank, "rank", 4);
  const include = (arg("--include") || "").split(",").map((x) => (x.match(/\d{6,}/) || [])[0]).filter(Boolean).map(Number);
  for (const id of include) chosen.set(id, { e: pool.get(id) || { r: {}, best: null, searches: 0 }, why: ["owner link", ...(chosen.get(id)?.why || [])] });
  const cards = (await details([...chosen.keys()])).map((l) => { const c = chosen.get(l.listing_id); return card(l, { why_chosen: c.why, reviews: c.e.reviews ?? null, best_rank: c.e.best, searches_seen_in: c.e.searches, price_usd: c.e.r.price_converted ?? c.e.r.price ?? null }); });

  const keywords = top100.map(([k, n]) => { const s = searches.find((x) => norm(x.term) === k); const m = s ? termMetrics(s) : null; const total = m?.etsy_listings ?? counts[k] ?? null;
    return { keyword: k, used_by: n, etsy_listings: total, competition: total == null ? null : total >= 50000 ? "high" : total >= 10000 ? "medium" : "low", favorites_top40: m?.fav_sum ?? null, opportunity: m?.opportunity ?? null, variation: isVariation(k, state.seeds), winners_using: cards.filter((c) => c.tags.map(norm).includes(k)).length }; });
  const prices = relevant.map((e) => e.r.price_converted ?? e.r.price).filter((x) => x > 0).sort((a, b) => a - b), q = (p) => prices[Math.floor((prices.length - 1) * p)] ?? null;
  const research = { date: today(), type: state.type, seeds: state.seeds, variations: terms, funnel: { searches: searches.length, results: searches.reduce((n, s) => n + s.results.length, 0), listings: all.size, relevant: relevant.length, tags: allUse.size }, price_usd: { p25: q(0.25), median: q(0.5), p75: q(0.75) }, keywords };

  const outDir = arg("--product") ? path.join(path.resolve(arg("--product")), "keyword-research") : folder;
  if (arg("--product") && !isDir(path.resolve(arg("--product")))) die("Product folder not found: " + arg("--product"));
  fs.mkdirSync(outDir, { recursive: true });
  writeJson(path.join(outDir, "research.json"), research);
  writeJson(path.join(outDir, "top-listings.json"), cards);
  writeJson(path.join(folder, "state.json"), { ...state, out: rel(outDir) });
  buildDashboard(state.type, path.join(outDir, "keywords.html"));
  const kwRows = keywords.map((k, i) => `| ${i + 1} | ${k.keyword} | ${k.used_by}/${all.size} | ${k.winners_using}/${cards.length} | ${k.etsy_listings ?? "-"} | ${k.competition ?? "-"} | ${k.favorites_top40 ?? "-"} |`);
  const head = "| # | Keyword | Listings using | Winners using | Etsy listings | Competition | Favorites, top 40 |\n|---|---|---|---|---|---|---|";
  const winners = "| Listing | Why chosen | Reviews | Favorites | Best rank / searches | Price USD | Images / video | Shop sales | Age days |\n|---|---|---|---|---|---|---|---|---|\n" +
    cards.map((c) => `| ${c.listing_id} | ${c.why_chosen.join(", ")} | ${c.reviews ?? "-"} | ${c.favorites ?? "-"} | ${c.best_rank ?? "-"} / ${c.searches_seen_in} | ${c.price_usd ?? "-"} | ${c.images} / ${c.video ? "yes" : "no"} | ${c.shop_sales ?? "-"} | ${c.age_days ?? "-"} |`).join("\n");
  const detail = cards.map((c) => `**${c.listing_id}** (${c.title_chars} chars) ${c.title}\n- tags: ${c.tags.join(", ")}\n- opens: ${c.description_start.slice(0, 220)}\n- sections: ${c.description_sections.join(" | ") || "-"}\n- variations ${c.has_variations ? "yes" : "no"}, personalization ${c.personalizable ? "yes" : "no"}`).join("\n\n");
  const med = (f) => { const v = cards.map(f).filter((x) => x != null).sort((a, b) => a - b); return v[Math.floor(v.length / 2)] ?? "-"; };
  const common = `Winners (${cards.length}): median title ${med((c) => c.title_chars)} chars, ${med((c) => c.images)} images, ${cards.filter((c) => c.video).length} with video, ${cards.filter((c) => c.has_variations).length} with variations, ${cards.filter((c) => c.personalizable).length} personalizable. Market price USD p25/median/p75: ${q(0.25)} / ${q(0.5)} / ${q(0.75)}.`;
  fs.writeFileSync(path.join(outDir, "summary.md"), `# ${state.type} (${today()})\nGiven: ${state.seeds.join(", ")}\nVariations: ${terms.join(", ")}\n\n${common}\n\n## Top keywords\n${head}\n${kwRows.slice(0, 25).join("\n")}\n\n## Winning listings\n${winners}\n`);
  console.log(`\nSearches ${research.funnel.searches}, results ${research.funnel.results}, listings ${all.size}, relevant ${relevant.length}, tags ${allUse.size}.\n${common}\n\n${head}\n${kwRows.slice(0, 25).join("\n")}\n\n${winners}\n\n${detail}\n\nSaved: ${rel(outDir)}/ (keywords.html, research.json, top-listings.json, summary.md)`);
}

async function compare() {
  if (!target || !/^\d+$/.test(extra || "")) die("compare <research folder> <listing_id>");
  const folder = path.resolve(target), state = readJson(path.join(folder, "state.json"));
  if (!state.out) die("Run expand first.");
  const out = path.join(ROOT, state.out), research = readJson(path.join(out, "research.json")), cards = readJson(path.join(out, "top-listings.json"));
  auth(state.account);
  const [l] = await details([Number(extra)]);
  if (!l) die("Listing not found.");
  const mine = card(l, {}), have = new Set(mine.tags.map(norm));
  const med = (f) => { const v = cards.map(f).filter((x) => x != null).sort((a, b) => a - b); return v[Math.floor(v.length / 2)] ?? "-"; };
  console.log(`| Check | Ours | Winners (median or count) |\n|---|---|---|\n| Title | ${mine.title} (${mine.title_chars}) | ${med((c) => c.title_chars)} chars |`);
  console.log(`| Images | ${mine.images} | ${med((c) => c.images)} |\n| Video | ${mine.video ? "yes" : "no"} | ${cards.filter((c) => c.video).length}/${cards.length} |\n| Price | ${mine.price} ${mine.currency} | ${research.price_usd.p25} to ${research.price_usd.p75} USD (market p25-p75) |`);
  console.log(`| Variations | ${mine.has_variations ? "yes" : "no"} | ${cards.filter((c) => c.has_variations).length}/${cards.length} |\n| Description length | ${mine.description_chars} | ${med((c) => c.description_chars)} |`);
  console.log("\n| Our rank in each search (top 40) | Position |\n|---|---|");
  for (const s of loadTerms(folder)) console.log(`| ${s.term} | ${s.results.find((r) => r.listing_id === l.listing_id)?.rank ?? "not in top 40"} |`);
  console.log("\n| Tag the winners use and we do not | Winners using | Etsy listings |\n|---|---|---|");
  for (const k of research.keywords.filter((k) => k.winners_using >= Math.max(2, Math.ceil(cards.length * 0.3)) && !have.has(k.keyword)).sort((a, b) => b.winners_using - a.winners_using).slice(0, 15)) console.log(`| ${k.keyword} | ${k.winners_using}/${cards.length} | ${k.etsy_listings} |`);
}

if (cmd === "start") await start();
else if (cmd === "expand") await expand();
else if (cmd === "compare") await compare();
else die('Usage: keyword-research.mjs start --seeds "a|b" --type "x" | expand <folder> --terms "a|b" [--product dir] [--include urls] | compare <folder> <listing_id>');
