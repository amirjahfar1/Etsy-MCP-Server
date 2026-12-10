// Read-only Etsy API access and local metric files for snapshot.mjs, pull-sales.mjs, weekly-review.mjs and sync-diff.mjs.
// No dependencies (Node >= 18). Tokens are shared with the running MCP server: an access token is reused until Etsy says 401,
// the refresh runs under a lock, accounts.json is re-read before an atomic temp+rename write, and tokens are never printed.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { ROOT as REAL_ROOT, arg, flag, exists, isDir, listDir, tryJson } from "./_lib.mjs";

// overrides exist for tests only; a URL override is honoured only for this machine, so tokens can never be redirected
const local = (u) => (u && /^http:\/\/(127\.0\.0\.1|localhost):\d+(\/|$)/.test(u) ? u.replace(/\/$/, "") : null);
export const ROOT = process.env.ETSY_ROOT || process.env.SHOP_SYNC_ROOT || REAL_ROOT;
export const API_BASE = local(process.env.ETSY_API_BASE) || "https://openapi.etsy.com/v3";
const TOKEN_URL = local(process.env.ETSY_TOKEN_URL) || "https://api.etsy.com/v3/public/oauth/token";
const SRV = path.join(ROOT, "etsy-mcp-server");
const ACCOUNTS = path.join(SRV, "accounts.json");
const PRIVATE = path.join(SRV, ".oauth-pending"); // gitignored, same disk as accounts.json
export const METRICS = path.join(ROOT, "data", "metrics");

const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
export const day = (d = new Date()) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
export const money = (m) => (m && m.divisor ? m.amount / m.divisor : null);
export const hash10 = (v) => crypto.createHash("sha1").update(JSON.stringify(v ?? null)).digest("hex").slice(0, 10);

// ---------------------------------------------------------------- accounts
export async function loadAccounts() {
  for (let i = 0; ; i++) {
    try { return JSON.parse(fs.readFileSync(ACCOUNTS, "utf8").replace(/^﻿/, "")); }
    catch (e) {
      if (e.code === "ENOENT") return { default_account: "", accounts: {} };
      if (i >= 4) throw new Error("etsy-mcp-server/accounts.json is not readable JSON"); // never echo its content
      await sleep(150); // another process may be mid-write
    }
  }
}
// one local account name per real shop; deactivated ones are skipped; the name with a Shop DNA wins
export async function usableShops(only) {
  const file = await loadAccounts(), seen = new Map();
  const hasDna = (n) => exists(path.join(ROOT, "data", "shops", n, "shop-dna.json"));
  const names = Object.keys(file.accounts || {}).filter((n) => file.accounts[n].status !== "deactivated" && /^\d+$/.test(String(file.accounts[n].shop_id || "")));
  if (only) {
    if (!names.includes(only)) throw new Error(`"${only}" is not a usable account (unknown, deactivated or without shop_id)`);
    return [{ name: only, shopId: String(file.accounts[only].shop_id) }];
  }
  for (const name of names.sort((a, b) => Number(hasDna(b)) - Number(hasDna(a)))) {
    const id = String(file.accounts[name].shop_id);
    if (!seen.has(id)) seen.set(id, { name, shopId: id });
  }
  return [...seen.values()];
}
function env() {
  const out = {};
  try { for (const l of fs.readFileSync(path.join(SRV, ".env"), "utf8").split(/\r?\n/)) { const m = /^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/.exec(l); if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, ""); } } catch { /* optional */ }
  return { ...out, ...process.env };
}

// ---------------------------------------------------------------- token refresh
async function withLock(fn) {
  const lock = path.join(PRIVATE, "accounts.lock");
  fs.mkdirSync(PRIVATE, { recursive: true });
  for (let waited = 0; ; waited += 100) {
    try { fs.closeSync(fs.openSync(lock, "wx")); break; }
    catch (e) {
      if (!["EEXIST", "EPERM"].includes(e.code)) throw e;
      try { if (Date.now() - fs.statSync(lock).mtimeMs > 60000) fs.rmSync(lock, { force: true }); } catch { /* gone */ }
      if (waited > 45000) throw new Error("token lock is busy (etsy-mcp-server/.oauth-pending/accounts.lock)");
      await sleep(100);
    }
  }
  try { return await fn(); } finally { fs.rmSync(lock, { force: true }); }
}
async function writeAccounts(data) {
  const tmp = path.join(PRIVATE, `accounts.${process.pid}.tmp`);
  let mode = 0o600, target = ACCOUNTS;
  try { target = fs.realpathSync(ACCOUNTS); mode = fs.statSync(target).mode & 0o777; } catch { /* new file */ }
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + "\n", { mode });
  for (let i = 0; ; i++) {
    try { fs.renameSync(tmp, target); return; }
    catch (e) {
      if (i >= 10) throw new Error(`could not replace accounts.json (${e.code}); the new tokens are kept in ${tmp}`);
      await sleep(200); // Windows: the file can be briefly open elsewhere
    }
  }
}
export async function refreshToken(name, usedAccessToken) {
  await withLock(async () => {
    const acct = (await loadAccounts()).accounts[name];
    if (!acct) throw new Error(`account "${name}" disappeared from accounts.json`);
    if (acct.access_token !== usedAccessToken) return; // already refreshed by the server or another script
    const sent = acct.refresh_token;
    const res = await fetch(TOKEN_URL, {
      method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, signal: AbortSignal.timeout(20000),
      body: new URLSearchParams({ grant_type: "refresh_token", client_id: acct.api_key || env().ETSY_API_KEY || "", refresh_token: sent }),
    });
    const body = res.ok ? await res.json() : null;
    if (!body) await sleep(2000); // the server may have just spent this token and not saved yet
    const file = await loadAccounts(), now = file.accounts[name]; // re-read right before writing
    if (!now || now.refresh_token !== sent) return; // someone else rotated it meanwhile: keep theirs
    if (!body?.access_token || !body?.refresh_token) throw new Error(`token refresh failed (${res.status}) for "${name}": reconnect the shop if this repeats`);
    now.access_token = body.access_token;
    now.refresh_token = body.refresh_token;
    await writeAccounts(file);
  });
}

// ---------------------------------------------------------------- GET only, at most 4 requests a second
let nextSlot = 0;
async function slot() {
  const at = Math.max(Date.now(), nextSlot);
  nextSlot = at + 250;
  await sleep(at - Date.now());
}
export function client(name) {
  return async function get(route, params = {}) {
    const url = new URL(API_BASE + route);
    for (const [k, v] of Object.entries(params)) if (v !== undefined) url.searchParams.set(k, String(v));
    let refreshed = false;
    for (let attempt = 0; ; attempt++) {
      const acct = (await loadAccounts()).accounts[name];
      if (!acct || acct.status === "deactivated") throw new Error(`account "${name}" is not usable`);
      const e = env(), key = acct.api_key || e.ETSY_API_KEY, secret = acct.shared_secret || e.ETSY_SHARED_SECRET;
      await slot();
      const res = await fetch(url, { headers: { "x-api-key": secret ? `${key}:${secret}` : key, authorization: `Bearer ${acct.access_token}` }, signal: AbortSignal.timeout(30000) });
      if (res.ok) return res.json();
      if (res.status === 401 && !refreshed) { refreshed = true; await refreshToken(name, acct.access_token); continue; }
      if ((res.status === 429 || res.status >= 500) && attempt < 3) { await sleep(Math.min(Number(res.headers.get("retry-after")) || attempt + 1, 10) * 1000); continue; }
      const why = await res.json().then((b) => String(b.error || "")).catch(() => "");
      throw new Error(`Etsy ${res.status} on ${route}${why ? `: ${why.slice(0, 160)}` : ""}`);
    }
  };
}
export async function pages(get, route, params = {}) {
  const all = [];
  for (let offset = 0; ; offset += 100) {
    const page = await get(route, { ...params, limit: 100, offset });
    const rows = page.results || [];
    all.push(...rows);
    if (rows.length < 100 || all.length >= (page.count ?? Infinity)) return all;
  }
}

// ---------------------------------------------------------------- metric files
export const readLines = (f) => {
  try { return fs.readFileSync(f, "utf8").split(/\r?\n/).filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }); }
  catch { return []; }
};
export function writeFileAtomic(f, text) {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = `${f}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, f);
}
// keyed logs (sales, fees, reviews): one row per key; the newer `updated` wins; fields only one side has are kept
export const rowKey = (r) => String(r.transaction_id ?? r.entry_id ?? JSON.stringify(r));
export function mergeRows(oldRows, newRows) {
  const m = new Map();
  for (const r of [...oldRows, ...newRows]) {
    const k = rowKey(r), o = m.get(k);
    m.set(k, !o ? r : (r.updated ?? 0) >= (o.updated ?? 0) ? { ...o, ...r } : { ...r, ...o });
  }
  return [...m.values()];
}
export const logRows = (name, kind) => mergeRows([], readLines(path.join(METRICS, name, `${kind}.jsonl`)));
export function saveRows(name, kind, rows) {
  if (!rows.length) return 0;
  const f = path.join(METRICS, name, `${kind}.jsonl`), have = readLines(f), before = new Set(have.map(rowKey));
  const all = mergeRows(have, rows);
  writeFileAtomic(f, all.map((r) => JSON.stringify(r)).join("\n") + "\n");
  return all.filter((r) => !before.has(rowKey(r))).length;
}
// snapshots: data/metrics/<account>/<YYYY-MM-DD>.json, one file a day; a second run the same day updates it
export const snapshotDates = (name) => listDir(path.join(METRICS, name)).map((n) => /^(\d{4}-\d{2}-\d{2})\.json$/.exec(n)?.[1]).filter(Boolean);
export const readSnapshot = (name, date) => tryJson(path.join(METRICS, name, `${date}.json`)).listings || [];
export function listingRow(l) {
  return {
    listing_id: String(l.listing_id), state: l.state, views: l.views, favorites: l.num_favorers,
    price: typeof l.price === "number" ? l.price : money(l.price), currency: l.price?.currency_code, quantity: l.quantity,
    created: l.original_creation_timestamp ? day(l.original_creation_timestamp * 1000) : undefined,
    ending: l.ending_timestamp ? day(l.ending_timestamp * 1000) : undefined,
    title: String(l.title || "").slice(0, 60), title_hash: hash10(l.title), tags_hash: hash10((l.tags || []).map((t) => String(t).toLowerCase())),
  };
}
export function writeSnapshot(name, listings, shopId, date = day()) {
  const old = snapshotDates(name).includes(date) ? tryJson(path.join(METRICS, name, `${date}.json`)) : {};
  const rows = new Map((old.listings || []).map((r) => [r.listing_id, r]));
  for (const r of listings) rows.set(r.listing_id, { ...rows.get(r.listing_id), ...JSON.parse(JSON.stringify(r)) });
  writeFileAtomic(path.join(METRICS, name, `${date}.json`), JSON.stringify({ date, shop_id: shopId ?? old.shop_id, listings: [...rows.values()] }, null, 1) + "\n");
}

// ---------------------------------------------------------------- shared command shell: --account, --auto
// --auto: at most one attempt a day, silent unless there is something to say, always exit 0 (never fails a session).
export async function runPerShop(kind, work) {
  const auto = flag("--auto"), stampFile = path.join(METRICS, ".auto.json");
  let failed = false;
  try {
    const stamp = tryJson(stampFile), key = kind + (arg("--account") ? `:${arg("--account")}` : "");
    if (auto && stamp[key] === day()) return;
    const shops = await usableShops(arg("--account"));
    if (!shops.length) { if (!auto) console.log("No usable Etsy account."); return; }
    if (auto) writeFileAtomic(stampFile, JSON.stringify({ ...(stamp.__error__ ? {} : stamp), [key]: day() }) + "\n");
    for (const shop of shops) {
      try {
        const { summary, notes = [] } = await work(shop, client(shop.name));
        if (!auto) console.log(`${shop.name}: ${summary}`);
        for (const n of notes) console.log(`${shop.name}: ${n}`);
      } catch (e) { failed = true; console.log(`! ${kind} ${shop.name}: ${e.message}`); }
    }
  } catch (e) { failed = true; console.log(`! ${kind}: ${e.message}`); }
  finally { process.exitCode = failed && !auto ? 1 : 0; }
}
export { arg, flag, exists, isDir, listDir, tryJson };
