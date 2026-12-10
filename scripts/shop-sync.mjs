#!/usr/bin/env node
// Carries each shop's DNA and overview between PCs. Shops are matched by the REAL Etsy shop_id (asked from Etsy for the
// account's own token), never by the local account name. Shop data goes to a PRIVATE git repo or a plain folder, never to the
// system repo. Tokens, API keys and accounts.json are never copied. Node >= 18 (+ git for repo mode), any OS.
//   node scripts/shop-sync.mjs identify                       which shops are connected here (live from Etsy) and who has DNA
//   node scripts/shop-sync.mjs setup <private repo url>       once per PC (add --pull-only for an employee who must not upload)
//   node scripts/shop-sync.mjs setup --dir <folder>           same, using a folder (Drive/USB) instead of a repo
//   node scripts/shop-sync.mjs sync                           two-way sync of every connected shop
//   Also carried: metrics (snapshots, sales, fees, review ratings, no buyer data), keyword bank and tags database.
//   flags for sync: --auto (silent unless configured and 24h passed) --dry-run --pull-only --prefer local|remote --shop <id>
// Guide: .claude/skills/_shared/shop-sync-guide.md
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { ROOT as REAL_ROOT, arg, flag, listDir, isDir, exists, writeJson } from "./_lib.mjs";
import { API_BASE, mergeRows } from "./_api.mjs";

const ROOT = process.env.SHOP_SYNC_ROOT || REAL_ROOT; // override is for testing only
const at = (...p) => path.join(ROOT, ...p);
const DATA = at("data"), CFG = at("data", "shop-sync.json"), STATE = at("data", "shop-sync-state.json"), CACHE = at("data", ".shop-sync-repo");
const TOKEN = "@this-shop", MAX_BYTES = 20 * 1024 * 1024;
const cmd = process.argv[2];
const read = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { if (e.code === "ENOENT") return d; throw new Error(`${f} is not valid JSON: ${e.message}`); } };
const die = (m) => { console.error("✘ " + m); process.exit(1); };
const save = (f, buf) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, buf); };
const hash = (buf) => crypto.createHash("sha256").update(buf).digest("hex");
const git = (cwd, ...a) => spawnSync("git", a, { cwd, encoding: "utf8", timeout: 120000, env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } });
const must = (r, what) => { if (r.status !== 0) die(`${what} failed: ${String(r.stderr || r.error).trim()}`); return r; };

// ---------------------------------------------------------------- who is really connected
function envKeys() {
  const out = {};
  try { for (const l of fs.readFileSync(at("etsy-mcp-server", ".env"), "utf8").split(/\r?\n/)) { const m = /^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/.exec(l); if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, ""); } } catch { /* optional */ }
  return out;
}
async function identify() {
  const file = read(at("etsy-mcp-server", "accounts.json"));
  if (!file?.accounts || !Object.keys(file.accounts).length) die("No Etsy account is connected on this PC (etsy-mcp-server/accounts.json). Connect the shop first (SETUP.md, 'Connect a shop').");
  const env = envKeys();
  return Promise.all(Object.entries(file.accounts).map(async ([name, a], i) => {
    await new Promise((ok) => setTimeout(ok, i * 250));
    const row = { name, localShopName: a.shop_name || "", active: a.status !== "deactivated", shopId: null, shopName: null, note: "" };
    if (!row.active) { row.note = "deactivated here, skipped"; return row; }
    const userId = String(a.access_token || "").split(".")[0];
    const key = a.api_key || env.ETSY_API_KEY, secret = a.shared_secret || env.ETSY_SHARED_SECRET;
    const localId = String(a.shop_id || "");
    if (!/^\d+$/.test(userId) || !/^\d+$/.test(localId) || !key) { row.note = "no token, shop_id or API key: reconnect the shop (SETUP.md), skipped"; return row; }
    try {
      // Etsy's own shop record names its owner; it must be the user who authorized this token (read only, no token refresh)
      const res = await fetch(`${API_BASE === "https://openapi.etsy.com/v3" ? "https://api.etsy.com/v3" : API_BASE}/application/shops/${localId}`, { headers: { "x-api-key": secret ? `${key}:${secret}` : key }, signal: AbortSignal.timeout(20000) });
      if (!res.ok) { row.note = `Etsy said ${res.status}, skipped`; return row; }
      const shop = await res.json();
      if (String(shop.user_id) !== userId) { row.note = `shop_id ${localId} in accounts.json belongs to another Etsy user than this token: reconnect the shop, skipped`; return row; }
      row.shopId = String(shop.shop_id); row.shopName = shop.shop_name;
      if (row.localShopName && row.localShopName !== row.shopName) row.note = `old local shop name "${row.localShopName}"`;
    } catch (e) { row.note = `could not reach Etsy (${e.name}), skipped`; }
    return row;
  }));
}
// one entry per real shop; several local names for the same shop are merged, the one with a DNA file is written to
function byShop(rows) {
  const m = new Map();
  for (const r of rows) if (r.shopId) (m.get(r.shopId) || m.set(r.shopId, { shopId: r.shopId, shopName: r.shopName, names: [] }).get(r.shopId)).names.push(r.name);
  for (const s of m.values()) s.names.sort((a, b) => Number(hasDna(b)) - Number(hasDna(a)));
  return [...m.values()];
}
const hasDna = (name) => exists(at("data", "shops", name, "shop-dna.json"));

// ---------------------------------------------------------------- the files that belong to one shop
const walk = (d) => listDir(d).flatMap((n) => { const p = path.join(d, n); return n.startsWith(".") ? [] : isDir(p) ? walk(p) : [p]; });
const isText = (rel) => /\.(json|jsonl|md|txt|csv)$/i.test(rel);
const toStore = (rel, buf, names) => {
  if (!isText(rel)) return buf;
  let s = buf.toString("utf8").replace(/\r\n/g, "\n");
  for (const n of names) s = s.split(`"account": ${JSON.stringify(n)}`).join(`"account": "${TOKEN}"`).split(`"account":${JSON.stringify(n)}`).join(`"account":"${TOKEN}"`);
  return Buffer.from(s);
};
const toLocal = (rel, buf, name) => (isText(rel) ? Buffer.from(buf.toString("utf8").split(`"${TOKEN}"`).join(JSON.stringify(name))) : buf);

const METRIC_LOGS = ["sales.jsonl", "fees.jsonl", "reviews.jsonl", "stats.jsonl"];
// canonical relative path <-> local path
function localPath(rel, name) {
  const [top, ...rest] = rel.split("/");
  if (rest.some((p) => p === ".." || p === "")) die(`unsafe path in store: ${rel}`);
  if (top === "shop") return at("data", "shops", name, ...rest);
  if (top === "listings" && /^\d+(\.json|\/record\.json)$/.test(rest.join("/"))) return at("data", "listings", name, ...rest);
  if (rel === "metrics/snapshots.jsonl") return at("data", "metrics", `${name}.jsonl`);
  if (rel === "metrics/changes.jsonl") return at("data", "metrics", `${name}-changes.jsonl`);
  if (top === "metrics" && /^snapshots\/\d{4}-\d{2}-\d{2}\.json$/.test(rest.join("/"))) return at("data", "metrics", name, rest[1]);
  if (top === "metrics" && rest.length === 1 && METRIC_LOGS.includes(rest[0])) return at("data", "metrics", name, rest[0]);
  return null; // anything else in the store is ignored
}
function localFiles(names) {
  const files = new Map();
  const add = (rel, f) => { if (!files.has(rel) && exists(f) && fs.statSync(f).size <= MAX_BYTES) files.set(rel, toStore(rel, fs.readFileSync(f), names)); };
  for (const name of names) {
    const shopDir = at("data", "shops", name), listDirPath = at("data", "listings", name);
    for (const f of walk(shopDir)) add("shop/" + path.relative(shopDir, f).split(path.sep).join("/"), f);
    for (const n of listDir(listDirPath)) {
      if (/^\d+\.json$/.test(n)) add(`listings/${n}`, path.join(listDirPath, n));
      else if (/^\d+$/.test(n)) add(`listings/${n}/record.json`, path.join(listDirPath, n, "record.json")); // images/video are not synced
    }
    add("metrics/snapshots.jsonl", at("data", "metrics", `${name}.jsonl`));
    add("metrics/changes.jsonl", at("data", "metrics", `${name}-changes.jsonl`));
    for (const n of listDir(at("data", "metrics", name))) {
      if (/^\d{4}-\d{2}-\d{2}\.json$/.test(n)) add(`metrics/snapshots/${n}`, at("data", "metrics", name, n));
      else if (METRIC_LOGS.includes(n)) add(`metrics/${n}`, at("data", "metrics", name, n));
    }
  }
  return files;
}

// product registry (sources) and remembered shipping profile: merged entry by entry, only this shop's listings leave the PC
const union = (a = [], b = [], key = (x) => JSON.stringify(x)) => [...new Map([...b, ...a].map((x) => [key(x), x])).values()];
function mergeProducts(mine, theirs) { // `mine` wins on a clash
  const m = new Map(theirs.map((p) => [p.product_id, p]));
  for (const p of mine) {
    const o = m.get(p.product_id);
    if (!o) { m.set(p.product_id, p); continue; }
    const out = { ...o, ...p, listings: union(p.listings, o.listings, (l) => `${l.account}|${l.listing_id}`) };
    if (p.sources || o.sources) out.sources = union(p.sources, o.sources);
    m.set(p.product_id, out);
  }
  return [...m.values()].sort((a, b) => String(a.product_id).localeCompare(String(b.product_id)));
}
function localProducts(names) {
  const reg = read(at("data", "product-registry.json"), { products: [] });
  return (reg.products || []).flatMap((p) => {
    const listings = (p.listings || []).filter((l) => names.includes(l.account)).map((l) => ({ ...l, account: TOKEN }));
    if (!listings.length) return [];
    const { accounts_published, ...rest } = p; // names other shops
    return [{ ...rest, listings }];
  });
}
function writeProducts(incoming, name) {
  const f = at("data", "product-registry.json"), reg = read(f, { products: [] });
  const mapped = incoming.map((p) => ({ ...p, listings: (p.listings || []).map((l) => ({ ...l, account: name })) }));
  reg.products = reg.products || [];
  let changed = 0;
  for (const p of mapped) { // only add what is missing; what is already on this PC is never rewritten
    const o = reg.products.find((x) => x.product_id === p.product_id);
    if (!o) { reg.products.push(p); changed++; continue; }
    const before = JSON.stringify(o);
    for (const [k, v] of Object.entries(p)) if (o[k] === undefined) o[k] = v;
    for (const l of p.listings) if (!(o.listings || (o.listings = [])).some((x) => x.account === l.account && String(x.listing_id) === String(l.listing_id))) o.listings.push(l);
    for (const src of p.sources || []) if (!(o.sources || []).some((x) => JSON.stringify(x) === JSON.stringify(src))) (o.sources || (o.sources = [])).push(src);
    if (JSON.stringify(o) !== before) changed++;
  }
  if (changed) { fs.mkdirSync(DATA, { recursive: true }); writeJson(f, reg); }
  return changed;
}

// ---------------------------------------------------------------- the store (private repo or folder)
function publicRepo(url) {
  const m = /github\.com[/:]([^/]+)\/([^/]+?)(\.git)?\/?$/.exec(url);
  return m ? { owner: m[1], repo: m[2] } : null;
}
async function assertPrivate(url) {
  const system = read(path.join(REAL_ROOT, "system-version.json"))?.repo || "";
  const norm = (u) => u.toLowerCase().replace(/\.git\/?$|\/$/g, "").replace(/^git@github\.com:/, "https://github.com/");
  if (norm(url) === norm(system)) die("That is the system repo (it is shared). Shop data needs its own PRIVATE repo.");
  const g = publicRepo(url);
  if (!g) return;
  const res = await fetch(`https://api.github.com/repos/${g.owner}/${g.repo}`, { headers: { "user-agent": "shop-sync" }, signal: AbortSignal.timeout(20000) }).catch(() => null);
  if (res?.status === 200) die(`${g.owner}/${g.repo} is PUBLIC: anyone could read your shop data. Make it private (GitHub: Settings, Danger Zone, Change visibility) and run again.`);
  if (res?.status !== 404) die(`Could not confirm that ${g.owner}/${g.repo} is private (GitHub said ${res?.status ?? "nothing"}). Nothing was synced; try again later.`);
}
async function openStore(cfg) {
  if (cfg.dir) { fs.mkdirSync(cfg.dir, { recursive: true }); return cfg.dir; }
  await assertPrivate(cfg.repo);
  if (!exists(path.join(CACHE, ".git")) || git(CACHE, "remote", "get-url", "origin").stdout.trim() !== cfg.repo) {
    fs.rmSync(CACHE, { recursive: true, force: true }); fs.mkdirSync(DATA, { recursive: true });
    must(git(DATA, "clone", "-c", "core.autocrlf=false", cfg.repo, CACHE), "git clone (check the repo URL and your GitHub access)");
  }
  must(git(CACHE, "fetch", "origin"), "git fetch");
  if (git(CACHE, "rev-parse", "--verify", "origin/main").status === 0) { must(git(CACHE, "checkout", "-f", "-B", "main", "origin/main"), "git checkout"); git(CACHE, "clean", "-fdq"); }
  else git(CACHE, "symbolic-ref", "HEAD", "refs/heads/main"); // empty repo
  return CACHE;
}

// ---------------------------------------------------------------- sync one shop
function syncShop(store, shop, st, opts, report) {
  const name = shop.names[0], dir = path.join(store, "shops", shop.shopId);
  const mine = localFiles(shop.names), theirs = new Map();
  for (const f of walk(dir)) {
    const rel = path.relative(dir, f).split(path.sep).join("/");
    if (localPath(rel, name)) theirs.set(rel, isText(rel) ? Buffer.from(fs.readFileSync(f, "utf8").replace(/\r\n/g, "\n")) : fs.readFileSync(f));
  }
  const base = st[shop.shopId] || (st[shop.shopId] = {});
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const r = { shop, up: [], down: [], conflicts: [] };
  const pull = (rel, buf) => {
    r.down.push(rel); if (opts.dry) return;
    const f = localPath(rel, name);
    if (exists(f)) save(at("data", "shop-sync-backup", stamp, shop.shopId, ...rel.split("/")), fs.readFileSync(f));
    save(f, toLocal(rel, buf, name)); base[rel] = hash(buf);
  };
  const push = (rel, buf) => { if (opts.pullOnly) return; r.up.push(rel); if (opts.dry) return; save(path.join(dir, ...rel.split("/")), buf); base[rel] = hash(buf); };
  for (const rel of new Set([...mine.keys(), ...theirs.keys()])) {
    const l = mine.get(rel), t = theirs.get(rel);
    if (!t) push(rel, l);
    else if (!l) pull(rel, t);
    else if (l.equals(t)) base[rel] = hash(l);
    else if (hash(l) === base[rel]) pull(rel, t);
    else if (hash(t) === base[rel]) push(rel, l);
    else if (/^metrics\/(sales|fees|reviews)\.jsonl$/.test(rel)) { // one row per order line / ledger entry / review
      const rows = (b) => b.toString().split("\n").filter(Boolean).map((x) => JSON.parse(x));
      const all = Buffer.from(mergeRows(rows(t), rows(l)).map((x) => JSON.stringify(x)).join("\n") + "\n");
      pull(rel, all); push(rel, all);
    } else if (rel.startsWith("metrics/snapshots/")) { // same day on two PCs: all listings, this PC wins
      const a = JSON.parse(t), b = JSON.parse(l);
      const all = Buffer.from(JSON.stringify({ ...a, ...b, listings: [...new Map([...a.listings, ...b.listings].map((x) => [x.listing_id, x])).values()] }, null, 1) + "\n");
      pull(rel, all); push(rel, all);
    } else if (rel.endsWith(".jsonl")) { // logs: keep every line from both sides
      const all = Buffer.from([...new Set([...t.toString().split("\n"), ...l.toString().split("\n")].filter(Boolean))].join("\n") + "\n");
      pull(rel, all); push(rel, all);
    } else if (opts.prefer === "remote") pull(rel, t);
    else if (opts.prefer === "local") push(rel, l);
    else r.conflicts.push(rel);
  }
  const remoteProducts = read(path.join(dir, "products.json"), []);
  const merged = mergeProducts(localProducts(shop.names), remoteProducts);
  if (remoteProducts.length && !opts.dry && writeProducts(remoteProducts, name)) r.down.push("product registry (sources)");
  if (!opts.pullOnly && merged.length && JSON.stringify(merged) !== JSON.stringify(remoteProducts)) { r.up.push("products.json"); if (!opts.dry) save(path.join(dir, "products.json"), JSON.stringify(merged, null, 2) + "\n"); }

  const shipFile = at("data", "shipping-profiles.json"), ship = read(shipFile, {});
  const shipRemote = read(path.join(dir, "shipping.json")), shipLocal = shop.names.map((n) => ship[n]).find(Boolean);
  if (shipRemote && !shipLocal) { r.down.push("shipping profile"); if (!opts.dry) { fs.mkdirSync(DATA, { recursive: true }); writeJson(shipFile, { ...ship, [name]: shipRemote }); } }
  else if (shipLocal && !shipRemote && !opts.pullOnly) { r.up.push("shipping.json"); if (!opts.dry) save(path.join(dir, "shipping.json"), JSON.stringify(shipLocal, null, 2) + "\n"); }

  const dnaInStore = theirs.has("shop/shop-dna.json") || (!opts.pullOnly && mine.has("shop/shop-dna.json"));
  r.dna = dnaInStore || mine.has("shop/shop-dna.json");
  if (!opts.dry && !opts.pullOnly && r.up.length) save(path.join(dir, "shop.json"), JSON.stringify({ shop_id: shop.shopId, shop_name: shop.shopName, has_dna: dnaInStore, updated: new Date().toISOString() }, null, 2) + "\n");
  report.push(r);
}

// ---------------------------------------------------------------- keyword bank and tags database (all shops, private target only)
const later = (a, b) => (String(a ?? "") >= String(b ?? "") ? a : b);
const isObject = (x) => x && typeof x === "object" && !Array.isArray(x);
function deepMerge(mine, theirs) {
  if (mine === undefined) return theirs;
  if (theirs === undefined) return mine;
  if (Array.isArray(mine) && Array.isArray(theirs)) return union(mine, theirs);
  if (!isObject(mine) || !isObject(theirs)) return mine;
  if (mine.checked || theirs.checked) { // one keyword measurement: the newer one as a whole
    const out = { ...(later(mine.checked, theirs.checked) === mine.checked ? mine : theirs) };
    if (Array.isArray(mine.used_by) || Array.isArray(theirs.used_by)) out.used_by = union(mine.used_by, theirs.used_by);
    return out;
  }
  const mineNewer = String(mine.last_seen ?? "") >= String(theirs.last_seen ?? "");
  const out = {};
  for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
    const both = isObject(mine[k]) || Array.isArray(mine[k]);
    out[k] = both || mineNewer ? deepMerge(mine[k], theirs[k]) : deepMerge(theirs[k], mine[k]);
  }
  if (out.times_seen !== undefined) out.times_seen = Math.max(mine.times_seen || 0, theirs.times_seen || 0);
  if (mine.first_saved && theirs.first_saved) out.first_saved = mine.first_saved < theirs.first_saved ? mine.first_saved : theirs.first_saved;
  for (const k of ["last_seen", "last_updated"]) if (mine[k] && theirs[k]) out[k] = later(mine[k], theirs[k]);
  return out;
}
const canon = (x) => JSON.stringify(x, (_, v) => (isObject(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
function syncShared(store, opts) {
  const r = { up: [], down: [] };
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  for (const file of ["keyword-bank.json", "tags-database.json"]) {
    const here = at("data", file), there = path.join(store, "shared", file);
    const mine = read(here), theirs = read(there);
    if (!mine && !theirs) continue;
    const all = !mine ? theirs : !theirs ? mine : deepMerge(mine, theirs);
    if (!mine || canon(all) !== canon(mine)) {
      r.down.push(file);
      if (!opts.dry) { if (mine) save(at("data", "shop-sync-backup", stamp, "shared", file), fs.readFileSync(here)); save(here, JSON.stringify(all, null, 2) + "\n"); }
    }
    if (!opts.pullOnly && (!theirs || canon(all) !== canon(theirs))) { r.up.push(file); if (!opts.dry) save(there, JSON.stringify(all, null, 2) + "\n"); }
  }
  return r;
}

// ---------------------------------------------------------------- commands
if (cmd === "identify") {
  const rows = await identify();
  console.log("Local account | Real Etsy shop | shop_id | DNA on this PC | Note");
  for (const r of rows) console.log(`${r.name} | ${r.shopName || "?"} | ${r.shopId || "?"} | ${hasDna(r.name) ? "yes" : "no"} | ${r.note}`);
  for (const s of byShop(rows)) if (s.names.length > 1) console.log(`Same shop connected ${s.names.length} times: ${s.names.join(", ")} (${s.shopName})`);
} else if (cmd === "setup") {
  const dir = arg("--dir"), repo = dir ? null : process.argv[3];
  if (!dir && (!repo || repo.startsWith("--"))) die("Usage: shop-sync.mjs setup <private repo url> [--pull-only]   or   setup --dir <folder> [--pull-only]");
  const cfg = { ...(dir ? { dir: path.resolve(dir) } : { repo }), pull_only: flag("--pull-only") };
  await openStore(cfg);
  fs.mkdirSync(DATA, { recursive: true }); writeJson(CFG, cfg); fs.rmSync(STATE, { force: true });
  console.log(`Shop sync set up (${cfg.dir || cfg.repo}${cfg.pull_only ? ", download only" : ""}). Next: node scripts/shop-sync.mjs sync --dry-run`);
} else if (cmd === "sync") {
  const auto = flag("--auto"), cfg = read(CFG);
  if (!cfg) { if (auto) process.exit(0); die("Not set up on this PC. Run: node scripts/shop-sync.mjs setup <private repo url>"); }
  const state = read(STATE, {});
  if (auto && Date.now() - Date.parse(state.synced_at || 0) < 24 * 3600 * 1000) process.exit(0);
  const prefer = arg("--prefer");
  if (prefer && !["local", "remote"].includes(prefer)) die("--prefer must be local or remote");
  const opts = { dry: flag("--dry-run"), pullOnly: flag("--pull-only") || !!cfg.pull_only, prefer };
  const rows = await identify();
  let shops = byShop(rows);
  if (arg("--shop")) shops = shops.filter((s) => s.shopId === arg("--shop"));
  for (const r of rows) if (r.active && !r.shopId) console.log(`! ${r.name}: ${r.note}`);
  if (!shops.length) die("No connected shop could be confirmed with Etsy; nothing synced.");
  const store = await openStore(cfg), report = [], st = state.shops || {};
  for (const s of shops) syncShop(store, s, st, opts, report);
  // a one-shop sync (used to prepare a copy for someone else) never carries the all-shop research files
  const shared = arg("--shop") ? { up: [], down: [] } : syncShared(store, opts);
  const uploads = report.some((r) => r.up.length) || shared.up.length > 0;
  if (!opts.dry && !cfg.dir && uploads) {
    must(git(CACHE, "add", "-A"), "git add");
    if (git(CACHE, "status", "--porcelain").stdout.trim()) {
      must(git(CACHE, "-c", "user.name=shop-sync", "-c", "user.email=shop-sync@localhost", "commit", "-qm", `shop sync ${new Date().toISOString().slice(0, 10)}`), "git commit");
      must(git(CACHE, "push", "-q", "origin", "main"), "git push (no write access? use setup ... --pull-only; if someone else just pushed, run sync again)");
    }
  }
  if (!opts.dry) { fs.mkdirSync(DATA, { recursive: true }); writeJson(STATE, { synced_at: new Date().toISOString(), shops: st }); }
  let conflicts = 0;
  for (const r of report) {
    conflicts += r.conflicts.length;
    if (auto && !r.up.length && !r.down.length && !r.conflicts.length) continue;
    console.log(`\n${r.shop.shopName} (${r.shop.shopId}) = local "${r.shop.names.join('", "')}"`);
    console.log(`  ${opts.dry ? "would download" : "downloaded"} ${r.down.length}, ${opts.dry ? "would upload" : "uploaded"} ${r.up.length}`);
    for (const f of r.down.filter((x) => !x.startsWith("listings/"))) console.log(`  ↓ ${f}`);
    if (r.conflicts.length) console.log(`  CONFLICT (changed on both sides, left as is): ${r.conflicts.join(", ")}\n  Choose: sync --shop ${r.shop.shopId} --prefer local|remote`);
    if (!r.dna) console.log("  NO SHOP DNA anywhere yet: build it with etsy-shop-onboarding on a PC that knows this shop, then sync.");
  }
  if (shared.up.length || shared.down.length) console.log(`\nShared research: ${opts.dry ? "would download" : "downloaded"} ${shared.down.join(", ") || "nothing"}; ${opts.dry ? "would upload" : "uploaded"} ${shared.up.join(", ") || "nothing"}`);
  if (opts.dry) console.log("\nDry run: nothing was changed.");
  process.exit(conflicts ? 2 : 0);
} else die("Commands: identify | setup | sync");
