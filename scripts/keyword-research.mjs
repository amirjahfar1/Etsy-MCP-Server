#!/usr/bin/env node
// Keyword research + top-listing analysis in one script, so raw Etsy results never pass through the model.
// Read-only public GETs. Uses ONE key: the --account's own app key if it has one, else etsy-mcp-server/.env.
// Node >= 18, macOS, Windows, Linux. Procedure: .claude/skills/etsy-keyword-research/SKILL.md
//   start   --seeds "term|term" --type "<product type>" [--product <dir>] [--account name] [--reject re] [--country US] [--refresh]
//   expand  <folder> [--terms "variations"] [--adjacent "up to 6 synonym/audience terms"] [--product <dir>] [--include "<listing url|id>,..."]
//   compare <folder> <listing_id>      -> our listing against the winners, ranks pulled live
// Every run has its own folder. Pulls of the last 14 days are reused (age = pulled_at in the file) and every pull is
// saved into the keyword bank. Etsy gives no search volume: demand/difficulty/newcomer columns are heuristics.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { ROOT, arg, flag, readJson, writeJson, listDir, exists, isDir, termMetrics, readSearch, loadSearches, tagUse, findRiskTerms, normKey, stemWords, ageInDays, difficultyLevel, PRECIOUS, DEMAND_NOTE } from "./_lib.mjs";
import { buildDashboard } from "./keyword-dashboard.mjs";
import { loadBank, decide, ingestFolder } from "./keyword-bank.mjs";

const die = (m) => { console.error(m); process.exit(1); };
const [cmd, target, extra] = process.argv.slice(2);
const slug = (s) => normKey(s).replace(/ /g, "-");
const today = () => new Date().toISOString().slice(0, 10);
const rel = (p) => path.relative(ROOT, p).split(path.sep).join("/");
const FRESH_DAYS = 14, now = Date.now() / 1000;
const split = (s) => (s || "").split("|").map((x) => x.trim()).filter(Boolean);
const show = (x) => (x == null ? "-" : x.toLocaleString("en-US", { maximumFractionDigits: 3 }));

// ---------- Etsy (4 requests/second, retry on 429)
let headers, last = 0, country = "US";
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
const search = (keywords, more = {}) => get("/listings/active", { keywords, sort_on: "score", currency: "USD", buyer_country: country, ...more });
const money = (m) => (m?.amount != null ? m.amount / m.divisor : null);

// ---------- one per-term file. Reuses a fresh pull (keyword bank first, then earlier runs of the same product type).
const reviewCache = new Map(), tally = { reused: 0, pulled: 0 };
const usable = (d) => d && ageInDays(d.pulled_at) != null && ageInDays(d.pulled_at) <= FRESH_DAYS && d.buyer_country === country && d.results.some((r) => typeof r.num_favorers === "number");
function cached(term, folder) {
  const bank = loadBank(), entry = bank.terms[normKey(term)] || bank.terms[term.toLowerCase().trim()];
  if (entry && decide(bank, entry.term || term, { current: new Set(), maxAge: FRESH_DAYS, rankAge: FRESH_DAYS }).status !== "pull") {
    const d = readSearch(path.join(ROOT, entry.file));
    if (usable(d)) return d;
  }
  const parent = path.dirname(folder);
  const found = listDir(parent).map((run) => path.join(parent, run, slug(term) + ".json")).filter(exists).map(readSearch).filter(usable);
  return found.sort((a, b) => b.pulled_at.localeCompare(a.pulled_at))[0] || null;
}
async function pull(term, folder, refresh, reject) {
  const file = path.join(folder, slug(term) + ".json");
  const old = refresh ? null : (usable(readSearch(file)) ? readSearch(file) : cached(term, folder));
  if (old) { writeJson(file, { ...old, term }); tally.reused++; return { ...old, term, reused: true }; }
  const data = await search(term, { limit: 40 });
  const d = { term, total_count: data.count, pulled_at: new Date().toISOString(), buyer_country: country, results: data.results.map((r, i) => ({
    rank: i + 1, listing_id: r.listing_id, shop_id: r.shop_id, title: r.title, tags: r.tags || [], price: money(r.price), currency: r.price?.currency_code,
    price_converted: money(r.converted_price) ?? undefined, price_converted_currency: r.converted_price?.currency_code, quantity: r.quantity, created: r.created_timestamp, original_created: r.original_creation_timestamp,
    updated: r.updated_timestamp, num_favorers: r.num_favorers, taxonomy_id: r.taxonomy_id, desc_len: (r.description || "").length, desc_first_200: (r.description || "").replace(/\s+/g, " ").slice(0, 200),
  })) };
  // leaders (ranks 1-10): shop sales and new reviews in the last 90 days. A failure leaves "-", never stops the research.
  const noise = reject ? new RegExp(reject, "i") : null;
  const leaders = d.results.filter((r) => !noise?.test(r.title)).slice(0, 10);
  try {
    const batch = leaders.length ? (await get("/listings/batch", { listing_ids: leaders.map((r) => r.listing_id).join(","), includes: "Shop" })).results : [];
    for (const r of leaders) r.shop_sales = batch.find((l) => l.listing_id === r.listing_id)?.shop?.transaction_sold_count;
  } catch (e) { console.error(`note: leader shop sales not available (${e.message})`); }
  const since = Math.floor(now - 90 * 86400);
  for (const r of leaders) {
    if (!reviewCache.has(r.listing_id)) { try { reviewCache.set(r.listing_id, (await get(`/listings/${r.listing_id}/reviews`, { limit: 1, min_created: since })).count); } catch { reviewCache.set(r.listing_id, undefined); } }
    r.reviews_90d = reviewCache.get(r.listing_id);
  }
  writeJson(file, d);
  tally.pulled++;
  return d;
}
function saveToBank(folder, state) {
  const r = ingestFolder(folder, { cluster: slug(state.type), name: state.type, exclude: state.reject });
  console.log(`Keyword bank: ${r.n} term(s) saved. Reused ${tally.reused}, pulled ${tally.pulled} (buyer country ${country}).`);
}

// A variation keeps the seed's own words: at least two of them (one for a one-word seed).
const isVariation = (phrase, seeds) => { const p = new Set(stemWords(phrase)); return seeds.some((s) => { const w = stemWords(s); return w.filter((x) => p.has(x)).length >= Math.min(2, w.length); }); };
const metricCols = (m) => [show(m.etsy_listings), m.difficulty ?? "-", show(m.demand_fav_day), show(m.reviews_90d_top10), m.newcomer_pct == null ? "-" : m.newcomer_pct + "%"];
const METRIC_HEAD = "Etsy listings | Difficulty (heuristic) | Demand: favorites/day, newer listings (heuristic) | New reviews 90d, top 10 | Newcomers with favorites";
function concentration(searches) {
  const { listings } = tagUse(searches), shops = new Map();
  for (const r of listings.values()) shops.set(r.shop_id, (shops.get(r.shop_id) || 0) + 1);
  const top5 = [...shops.values()].sort((a, b) => b - a).slice(0, 5).reduce((s, n) => s + n, 0);
  return listings.size ? `${listings.size} listings from ${shops.size} shops; the 5 biggest shops hold ${Math.round((100 * top5) / listings.size)}%.` : "no listings";
}

async function start() {
  const seeds = split(arg("--seeds")), type = arg("--type");
  if (!seeds.length || !type) die('start needs --seeds "term|term" and --type "<product type>"');
  country = (arg("--country") || "US").toUpperCase();
  auth(arg("--account"));
  const product = arg("--product") ? slug(path.basename(path.resolve(arg("--product")))) : "";
  const base = path.join(ROOT, "data", "research", slug(type), `${today()}-${product || new Date().toISOString().slice(11, 19).replace(/:/g, "")}`);
  let folder = base;
  for (let i = 2; exists(path.join(folder, "state.json")); i++) folder = `${base}-${i}`;
  fs.mkdirSync(folder, { recursive: true });
  const state = { type, seeds, terms: [], adjacent: [], account: arg("--account") || null, reject: arg("--reject") || null, country };
  const pulled = [];
  for (const s of seeds) pulled.push(await pull(s, folder, flag("--refresh"), state.reject));
  writeJson(path.join(folder, "state.json"), state);
  const searches = loadSearches(folder);
  const variations = new Map(), others = new Map();
  for (const d of searches) for (const r of d.results.slice(0, 15)) {
    const phrases = new Set([...r.tags.map(normKey), ...r.title.split(/[,|•·–—/;:()]| - /).map(normKey)]);
    for (const p of phrases) {
      if (!p || p.length > 40 || seeds.map(normKey).includes(p) || findRiskTerms(p).length) continue;
      const bucket = isVariation(p, seeds) ? variations : p.includes(" ") && p.length <= 20 ? others : null;
      if (bucket) (bucket.get(p) || bucket.set(p, new Set()).get(p)).add(r.listing_id);
    }
  }
  console.log(`Folder: ${rel(folder)}\n\n| Given keyword | ${METRIC_HEAD} | Pulled | Reused |\n|---|---|---|---|---|---|---|---|`);
  for (const d of pulled) {
    const m = termMetrics(searches.find((s) => s.term === d.term) || d);
    console.log(`| ${d.term} | ${metricCols(m).join(" | ")} | ${String(m.pulled_at).slice(0, 10)} | ${d.reused ? "yes" : "-"} |`);
    const hit = findRiskTerms(d.term); if (hit.length) console.log(`WARNING: brand/franchise term in "${d.term}": ${hit.join(", ")}`);
  }
  console.log(`\n${concentration(searches)}\n${DEMAND_NOTE}`);
  const table = (head, map) => { console.log(`\n| ${head} | Listings using it |\n|---|---|`); for (const [p, s] of [...map].sort((a, b) => b[1].size - a[1].size).slice(0, 25)) console.log(`| ${p} | ${s.size} |`); };
  table("Variation (keeps your keyword's words)", variations);
  table("Other wording in these listings (synonym / style / audience)", others);
  saveToBank(folder, state);
  console.log('\nNext: expand <folder> --terms "5-7 variations" --adjacent "up to 6 synonym or audience terms" --product "<product folder>"');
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
const median = (values) => { const v = values.filter((x) => x != null).sort((a, b) => a - b); if (!v.length) return "-"; const m = (v.length - 1) / 2; return Math.round((v[Math.floor(m)] + v[Math.ceil(m)]) / 2); };

async function expand() {
  if (!target || !isDir(path.resolve(target))) die("expand needs the research folder printed by start");
  const folder = path.resolve(target), state = readJson(path.join(folder, "state.json"));
  const terms = split(arg("--terms")), adjacent = split(arg("--adjacent"));
  if (!terms.length && !adjacent.length) die('expand needs --terms "a|b" and/or --adjacent "c|d"');
  const off = terms.filter((t) => !isVariation(t, state.seeds));
  if (off.length) die(`Not a variation of the given keywords: ${off.join(", ")} (synonym and audience terms go in --adjacent)`);
  if (adjacent.length > 6) die(`--adjacent takes at most 6 terms (got ${adjacent.length}).`);
  const branded = [...terms, ...adjacent].flatMap(findRiskTerms);
  if (branded.length) die(`Brand/franchise term, not researched: ${[...new Set(branded)].join(", ")}`);
  if (arg("--product") && !isDir(path.resolve(arg("--product")))) die("Product folder not found: " + arg("--product"));
  country = state.country || "US";
  auth(state.account);
  Object.assign(state, { terms, adjacent });
  const pulled = [];
  for (const t of [...terms, ...adjacent]) pulled.push(await pull(t, folder, flag("--refresh"), state.reject));
  writeJson(path.join(folder, "state.json"), state);
  const searches = loadSearches(folder);
  const seedIds = new Set(searches.filter((s) => state.seeds.includes(s.term)).flatMap((s) => s.results.map((r) => r.listing_id)));
  console.log("| Added term | Lane | Etsy listings | Same listings as the given keywords |\n|---|---|---|---|");
  for (const d of pulled) {
    const s = searches.find((x) => x.term === d.term), n = s?.results.length || 0;
    const same = n ? Math.round((100 * s.results.filter((r) => seedIds.has(r.listing_id)).length) / n) : 0;
    console.log(`| ${d.term} | ${s?.adjacent ? "adjacent" : "variation"} | ${show(d.total_count)} | ${same}%${same > 60 ? " (adds little: consider another)" : ""}${s?.adjacent && n < 10 ? " (few results name the product)" : ""} |`);
  }

  // live counts for the top 100 tags (script work, no model tokens). Same noise and brand filter as keyword-library.mjs.
  const { listings, use } = tagUse(searches);
  const countsFile = path.join(folder, "counts.json"), counts = exists(countsFile) ? readJson(countsFile) : {};
  const searched = new Set(searches.map((s) => normKey(s.term)));
  const top100 = [...use].filter(([k]) => !findRiskTerms(k).length && !(state.reject && new RegExp(state.reject, "i").test(k))).sort((a, b) => b[1] - a[1]).slice(0, 100);
  for (const [k] of top100) if (!searched.has(k) && counts[k] == null) counts[k] = (await search(k, { limit: 1 })).count;
  writeJson(countsFile, counts);
  const lib = spawnSync(process.execPath, [path.join(ROOT, "scripts", "keyword-library.mjs"), "top", folder, "--type", state.type, "--save", ...(state.reject ? ["--reject", state.reject] : [])], { encoding: "utf8" });
  if (lib.status !== 0) die("keyword-library failed:\n" + lib.stdout + lib.stderr);

  // winners: new reviews, favorites, rank, or a newer listing rising fast. Review text is never read, only the count.
  const pool = new Map();
  for (const s of searches) for (const r of s.results) {
    const e = pool.get(r.listing_id) || pool.set(r.listing_id, { r, best: r.rank, searches: 0 }).get(r.listing_id);
    e.searches++; e.best = Math.min(e.best, r.rank);
  }
  const relevant = [...pool.values()].filter((e) => isVariation(`${e.r.title} ${e.r.tags.join(" ")}`, state.seeds));
  const ageOf = (e) => { const t = e.r.original_created ?? e.r.created; return t ? (now - t) / 86400 : null; };
  const rate = (e) => (e.r.num_favorers || 0) / Math.max(14, ageOf(e) ?? 3650);
  const byRank = [...relevant].sort((a, b) => b.searches - a.searches || a.best - b.best);
  const byFav = [...relevant].sort((a, b) => (b.r.num_favorers || 0) - (a.r.num_favorers || 0));
  const rising = relevant.filter((e) => ageOf(e) != null && ageOf(e) <= 120 && e.r.num_favorers >= 3).sort((a, b) => rate(b) - rate(a));
  const candidates = [...new Map([...byRank.slice(0, 20), ...byFav.slice(0, 20), ...rising.slice(0, 10)].map((e) => [e.r.listing_id, e])).values()];
  const since = Math.floor(now - 90 * 86400);
  for (const e of candidates) { try { e.reviews = (await get(`/listings/${e.r.listing_id}/reviews`, { limit: 1, min_created: since })).count ?? null; } catch { e.reviews = null; } }
  const chosen = new Map(), perShop = new Map();
  const take = (list, why, n) => { let got = 0; for (const e of list) { if (got >= n) break; const id = e.r.listing_id; if (chosen.has(id)) { chosen.get(id).why.push(why); got++; continue; } if ((perShop.get(e.r.shop_id) || 0) >= 2) continue; chosen.set(id, { e, why: [why] }); perShop.set(e.r.shop_id, (perShop.get(e.r.shop_id) || 0) + 1); got++; } };
  take(candidates.filter((e) => e.reviews > 0).sort((a, b) => b.reviews - a.reviews), "recent reviews", 4);
  take(rising, "rising (newer)", 3);
  take(byFav, "favorites", 3);
  take(byRank, "rank", 3);
  const include = (arg("--include") || "").split(",").map((x) => (x.match(/\d{6,}/) || [])[0]).filter(Boolean).map(Number);
  for (const id of include) chosen.set(id, { e: pool.get(id) || { r: {}, best: null, searches: 0 }, why: ["owner link", ...(chosen.get(id)?.why || [])] });
  const cards = (await details([...chosen.keys()])).map((l) => { const c = chosen.get(l.listing_id); return card(l, { why_chosen: c.why, reviews_90d: c.e.reviews ?? null, best_rank: c.e.best, searches_seen_in: c.e.searches, price_usd: c.e.r.price_converted ?? (c.e.r.currency === "USD" ? c.e.r.price : null) }); });

  const adjacentKeys = new Set(adjacent.map(normKey));
  const keywords = top100.map(([k, n]) => { const s = searches.find((x) => normKey(x.term) === k); const m = s ? termMetrics(s) : null; const total = m?.etsy_listings ?? counts[k] ?? null;
    return { keyword: k, lane: adjacentKeys.has(k) ? "adjacent" : isVariation(k, state.seeds) ? "variation" : "tag", used_by: n, etsy_listings: total, difficulty: m?.difficulty ?? difficultyLevel(total), demand_fav_day: m?.demand_fav_day ?? null, reviews_90d_top10: m?.reviews_90d_top10 ?? null, newcomer_pct: m?.newcomer_pct ?? null, favorites_top40: m?.fav_sum ?? null, winners_using: cards.filter((c) => c.tags.map(normKey).includes(k)).length }; });
  // like for like: precious-metal and gemstone listings are left out unless the product itself is one
  const precious = PRECIOUS.test([state.type, ...state.seeds].join(" "));
  const prices = relevant.filter((e) => precious || !PRECIOUS.test(`${e.r.title} ${e.r.tags.join(" ")}`)).map((e) => e.r.price_converted ?? (e.r.currency === "USD" ? e.r.price : null)).filter((x) => x > 0).sort((a, b) => a - b);
  const q = (p) => prices[Math.floor((prices.length - 1) * p)] ?? null;
  const read = searches.reduce((n, s) => n + s.read, 0);
  const research = { date: today(), buyer_country: country, type: state.type, seeds: state.seeds, variations: terms, adjacent, funnel: { searches: searches.length, results: read, listings: listings.size, relevant: relevant.length, tags: use.size, reused: tally.reused, pulled: tally.pulled }, price_usd: { n: prices.length, p25: q(0.25), median: q(0.5), p75: q(0.75) }, keywords };

  const outDir = arg("--product") ? path.join(path.resolve(arg("--product")), "keyword-research") : folder;
  fs.mkdirSync(outDir, { recursive: true });
  writeJson(path.join(outDir, "research.json"), research);
  writeJson(path.join(outDir, "top-listings.json"), cards);
  writeJson(path.join(folder, "state.json"), { ...state, out: rel(outDir) });
  buildDashboard(state.type, path.join(outDir, "keywords.html"));
  const kwRows = keywords.map((k, i) => `| ${i + 1} | ${k.keyword} | ${k.lane} | ${k.used_by}/${listings.size} | ${k.winners_using}/${cards.length} | ${metricCols(k).join(" | ")} |`);
  const head = `| # | Keyword | Lane | Listings using | Winners using | ${METRIC_HEAD} |\n|---|---|---|---|---|---|---|---|---|---|`;
  const winners = "| Listing | Why chosen | New reviews 90d | Favorites | Best rank / searches | Price USD | Images / video | Shop sales | Age days |\n|---|---|---|---|---|---|---|---|---|\n" +
    cards.map((c) => `| ${c.listing_id} | ${c.why_chosen.join(", ")} | ${c.reviews_90d ?? "-"} | ${c.favorites ?? "-"} | ${c.best_rank ?? "-"} / ${c.searches_seen_in} | ${c.price_usd ?? "-"} | ${c.images} / ${c.video ? "yes" : "no"} | ${c.shop_sales ?? "-"} | ${c.age_days ?? "-"} |`).join("\n");
  const detail = cards.map((c) => `**${c.listing_id}** (${c.title_chars} chars) ${c.title}\n- tags: ${c.tags.filter((t) => !findRiskTerms(t).length).join(", ")}${c.tags.some((t) => findRiskTerms(t).length) ? " (brand tags hidden)" : ""}\n- opens: ${c.description_start.slice(0, 220)}\n- sections: ${c.description_sections.join(" | ") || "-"}\n- variations ${c.has_variations ? "yes" : "no"}, personalization ${c.personalizable ? "yes" : "no"}`).join("\n\n");
  const common = `Winners (${cards.length}): median title ${median(cards.map((c) => c.title_chars))} chars, ${median(cards.map((c) => c.images))} images, ${cards.filter((c) => c.video).length} with video, ${cards.filter((c) => c.has_variations).length} with variations, ${cards.filter((c) => c.personalizable).length} personalizable. Market price USD p25/median/p75: ${q(0.25)} / ${q(0.5)} / ${q(0.75)} (n=${prices.length}${prices.length < 15 ? ", too few to rely on" : ""}; item price without shipping). ${concentration(searches)}`;
  fs.writeFileSync(path.join(outDir, "summary.md"), `# ${state.type} (${today()}, buyer country ${country})\nGiven: ${state.seeds.join(", ")}\nVariations: ${terms.join(", ") || "-"}\nAdjacent: ${adjacent.join(", ") || "-"}\n\n${common}\n${DEMAND_NOTE}\n\n## Top keywords\n${head}\n${kwRows.slice(0, 25).join("\n")}\n\n## Winning listings\n${winners}\n`);
  console.log(`\nSearches ${searches.length}, results ${read}, listings ${listings.size}, relevant ${relevant.length}, tags ${use.size}.\n${common}\n${DEMAND_NOTE}\n\n${head}\n${kwRows.slice(0, 25).join("\n")}\n\n${winners}\n\n${detail}\n`);
  saveToBank(folder, state);
  console.log(`Saved: ${rel(outDir)}/ (keywords.html, research.json, top-listings.json, summary.md)`);
}

// Ranks are pulled live: a listing published or edited after the research would otherwise look unranked.
async function compare() {
  if (!target || !/^\d+$/.test(extra || "")) die("compare <research folder> <listing_id>");
  const folder = path.resolve(target), state = readJson(path.join(folder, "state.json"));
  if (!state.out) die("Run expand first.");
  const out = path.join(ROOT, state.out), research = readJson(path.join(out, "research.json")), cards = readJson(path.join(out, "top-listings.json"));
  country = state.country || "US";
  auth(state.account);
  const [l] = await details([Number(extra)]);
  if (!l) die("Listing not found.");
  const mine = card(l, {}), have = new Set(mine.tags.map(normKey));
  console.log(`| Check | Ours | Winners (median or count) |\n|---|---|---|\n| Title | ${mine.title} (${mine.title_chars} chars, ${mine.title.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length} words) | ${median(cards.map((c) => c.title_chars))} chars |`);
  console.log(`| Images | ${mine.images} | ${median(cards.map((c) => c.images))} |\n| Video | ${mine.video ? "yes" : "no"} | ${cards.filter((c) => c.video).length}/${cards.length} |\n| Price | ${mine.price} ${mine.currency}${mine.currency === "USD" ? "" : " (not comparable without conversion)"} | ${research.price_usd.p25} to ${research.price_usd.p75} USD (market p25-p75) |`);
  console.log(`| Variations | ${mine.has_variations ? "yes" : "no"} | ${cards.filter((c) => c.has_variations).length}/${cards.length} |\n| Description length | ${mine.description_chars} | ${median(cards.map((c) => c.description_chars))} |`);
  const brandHit = findRiskTerms([mine.title, ...mine.tags]);
  if (brandHit.length) console.log(`| Brand/franchise terms in title or tags | ${brandHit.join(", ")} | - |`);
  const all = [...new Set([...state.seeds, ...(state.terms || research.variations || []), ...(state.adjacent || [])])];
  const history = path.join(ROOT, "data", "research", "rank-history.jsonl");
  console.log(`\n| Search (live ${today()}, buyer country ${country}) | Our position (first 100) |\n|---|---|`);
  for (const term of all) {
    // one page of 100: Etsy refuses a higher offset for key-only (public) requests
    const i = (await search(term, { limit: 100 })).results.findIndex((r) => r.listing_id === l.listing_id);
    const rank = i < 0 ? null : i + 1;
    fs.mkdirSync(path.dirname(history), { recursive: true });
    fs.appendFileSync(history, JSON.stringify({ at: new Date().toISOString(), listing_id: l.listing_id, term, country, rank }) + "\n");
    console.log(`| ${term} | ${rank ?? "not in first 100"} |`);
  }
  console.log("\nAPI order is an approximation of what a buyer sees.");
  console.log(`\n| Tag the winners use and we do not (research of ${research.date}) | Winners using | Etsy listings |\n|---|---|---|`);
  for (const k of research.keywords.filter((k) => k.winners_using >= Math.max(2, Math.ceil(cards.length * 0.3)) && !have.has(k.keyword)).sort((a, b) => b.winners_using - a.winners_using).slice(0, 15)) console.log(`| ${k.keyword} | ${k.winners_using}/${cards.length} | ${k.etsy_listings} |`);
}

if (cmd === "start") await start();
else if (cmd === "expand") await expand();
else if (cmd === "compare") await compare();
else die('Usage: keyword-research.mjs start --seeds "a|b" --type "x" | expand <folder> --terms "a|b" [--adjacent "c|d"] [--product dir] [--include urls] | compare <folder> <listing_id>');
