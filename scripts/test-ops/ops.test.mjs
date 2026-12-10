// Offline tests against a local mock of Etsy. Nothing here can reach the real API or the real accounts.json:
// every script runs with ETSY_ROOT = a temp folder and API/token URLs on 127.0.0.1.
//   node --test scripts/test-ops/ops.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const SCRIPTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const now = Math.floor(Date.now() / 1000);
const money = (n) => ({ amount: Math.round(n * 100), divisor: 100, currency_code: "USD" });
const listing = (id, extra = {}) => ({ listing_id: id, state: "active", title: `Ring ${id}`, tags: ["a", "b"], views: 5, num_favorers: 1, price: money(20), quantity: 3, original_creation_timestamp: now - 90 * 86400, ending_timestamp: now + 5 * 86400, ...extra });

function mock() {
  const s = { valid: new Set(["1.good", "2.good"]), refreshes: 0, calls: [], listings: [listing(11), listing(12)], fail: false };
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://x");
    const send = (code, body) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
    if (url.pathname === "/token") {
      let body = "";
      req.on("data", (d) => (body += d));
      req.on("end", () => {
        s.refreshes++;
        const sent = new URLSearchParams(body).get("refresh_token");
        if (sent !== "refresh-old") return send(400, { error: "invalid_grant" });
        s.valid.add("1.new");
        setTimeout(() => send(200, { access_token: "1.new", refresh_token: "refresh-new" }), 150);
      });
      return;
    }
    s.calls.push(url.pathname);
    if (s.fail) return send(400, { error: "boom" });
    const token = String(req.headers.authorization || "").replace("Bearer ", "");
    const open = url.pathname.endsWith("/batch") || /^\/application\/shops\/\d+$/.test(url.pathname);
    if (!open && !s.valid.has(token)) return send(401, { error: "invalid_token" });
    const list = (results) => send(200, { count: results.length, results });
    if (url.pathname === "/application/shops/100") return send(200, { shop_id: 100, user_id: 1, shop_name: "MockShop" });
    if (url.pathname.endsWith("/listings")) return list(s.listings);
    if (url.pathname.endsWith("/batch")) return list([listing(12, { state: "inactive" })]);
    if (url.pathname.endsWith("/receipts")) return list([{ receipt_id: 7, status: "Paid", is_shipped: false, created_timestamp: now - 3600, updated_timestamp: now - 3600, country_iso: "US", name: "SECRET BUYER", buyer_email: "secret@buyer.test", first_line: "SECRET STREET", city: "SECRETCITY", zip: "99999", message_from_buyer: "SECRET NOTE",
      transactions: [{ transaction_id: 701, listing_id: 11, quantity: 2, price: money(20), shipping_cost: money(0), expected_ship_date: now, variations: [{ formatted_value: "SECRET NAME" }] }] }]);
    if (url.pathname.endsWith("/ledger-entries")) return list([{ entry_id: 1, amount: -400, currency: "USD", ledger_type: "transaction", created_timestamp: now - 3600 }, { entry_id: 2, amount: -5000, currency: "USD", ledger_type: "DISBURSE2", created_timestamp: now - 3600 }]);
    if (url.pathname.endsWith("/reviews")) return list([{ transaction_id: 701, listing_id: 11, rating: 2, review: "SECRET REVIEW TEXT", created_timestamp: now - 3600, updated_timestamp: now - 3600 }]);
    send(404, { error: "nope" });
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok({ s, server, url: `http://127.0.0.1:${server.address().port}` })));
}

const write = (f, o) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof o === "string" ? o : JSON.stringify(o, null, 2) + "\n"); };
const json = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
function project(accounts) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "etsy-ops-"));
  write(path.join(root, "etsy-mcp-server", "accounts.json"), { default_account: "Alpha", note: "keep me", accounts });
  write(path.join(root, "data", "product-registry.json"), { products: [{ product_id: "ring-one", listings: [{ account: "Alpha", listing_id: 11 }] }] });
  return root;
}
const account = (token, extra = {}) => ({ shop_id: "100", access_token: token, refresh_token: "refresh-old", api_key: "key", shared_secret: "sec", custom: 1, ...extra });
const two = (token) => ({ Alpha: account(token, { status: "active" }), Dead: account("2.good", { shop_id: "200", status: "deactivated" }) });
function run(root, url, script, ...args) {
  return new Promise((ok) => {
    const child = spawn(process.execPath, [path.join(SCRIPTS, script), ...args], { env: { ...process.env, ETSY_ROOT: root, SHOP_SYNC_ROOT: root, ETSY_API_BASE: url, ETSY_TOKEN_URL: `${url}/token` } });
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    child.on("close", (code) => ok({ code, out }));
  });
}
const files = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(d, e.name)) : [path.join(d, e.name)]));
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

test("a valid token is reused and accounts.json is left byte for byte", async (t) => {
  const m = await mock(); t.after(() => m.server.close());
  const root = project(two("1.good")), file = path.join(root, "etsy-mcp-server", "accounts.json"), before = fs.readFileSync(file, "utf8");
  const r = await run(root, m.url, "snapshot.mjs");
  assert.equal(r.code, 0, r.out);
  assert.equal(m.s.refreshes, 0);
  assert.equal(fs.readFileSync(file, "utf8"), before);
  assert.ok(!m.s.calls.some((c) => c.includes("/200/")), "deactivated shop was called");
  assert.equal(json(path.join(root, "data", "metrics", "Alpha", `${today()}.json`)).listings.length, 2);
});

test("an expired token is refreshed once across parallel scripts, other fields kept, nothing printed", async (t) => {
  const m = await mock(); t.after(() => m.server.close());
  const root = project(two("1.expired")), file = path.join(root, "etsy-mcp-server", "accounts.json");
  const [a, b] = await Promise.all([run(root, m.url, "snapshot.mjs"), run(root, m.url, "pull-sales.mjs")]);
  assert.equal(a.code, 0, a.out); assert.equal(b.code, 0, b.out);
  assert.equal(m.s.refreshes, 1);
  const saved = json(file);
  assert.equal(saved.note, "keep me");
  assert.deepEqual(saved.accounts.Alpha, { ...two("1.expired").Alpha, access_token: "1.new", refresh_token: "refresh-new" });
  assert.deepEqual(saved.accounts.Dead, two("1.expired").Dead);
  assert.doesNotMatch(a.out + b.out, /1\.new|1\.expired|refresh-/);
  assert.deepEqual(fs.readdirSync(path.join(root, "etsy-mcp-server", ".oauth-pending")), []);
});

test("--auto: silent, once a day, never fails", async (t) => {
  const m = await mock(); t.after(() => m.server.close());
  const root = project(two("1.good"));
  assert.deepEqual(await run(root, m.url, "snapshot.mjs", "--auto"), { code: 0, out: "" });
  const calls = m.s.calls.length;
  assert.deepEqual(await run(root, m.url, "snapshot.mjs", "--auto"), { code: 0, out: "" });
  assert.equal(m.s.calls.length, calls);
  m.s.fail = true;
  const failed = await run(root, m.url, "pull-sales.mjs", "--auto");
  assert.equal(failed.code, 0);
  assert.match(failed.out, /pull-sales Alpha: .*Etsy 400/);
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), "etsy-ops-"));
  assert.deepEqual(await run(empty, m.url, "snapshot.mjs", "--auto"), { code: 0, out: "" });
});

test("a refused refresh leaves accounts.json alone", async (t) => {
  const m = await mock(); t.after(() => m.server.close());
  const accounts = two("1.expired"); accounts.Alpha.refresh_token = "refresh-dead";
  const root = project(accounts), file = path.join(root, "etsy-mcp-server", "accounts.json"), before = fs.readFileSync(file, "utf8");
  const r = await run(root, m.url, "snapshot.mjs");
  assert.equal(r.code, 1);
  assert.doesNotMatch(r.out, /refresh-dead|1\.expired/);
  assert.equal(fs.readFileSync(file, "utf8"), before);
});

test("sales carry no buyer data; review works without costs and adds margin with them", async (t) => {
  const m = await mock(); t.after(() => m.server.close());
  const root = project(two("1.good")), metrics = path.join(root, "data", "metrics");
  await run(root, m.url, "snapshot.mjs");
  assert.equal((await run(root, m.url, "pull-sales.mjs")).code, 0);
  await run(root, m.url, "pull-sales.mjs");
  const all = files(metrics).map((f) => fs.readFileSync(f, "utf8")).join("\n");
  assert.doesNotMatch(all, /SECRET|secret@|99999/);
  const sales = fs.readFileSync(path.join(metrics, "Alpha", "sales.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
  assert.equal(sales.length, 1);
  assert.equal(sales[0].amount, 40);
  assert.equal(sales[0].country, "US");
  assert.equal(sales[0].product_id, "ring-one");

  m.s.listings = [listing(11, { views: 30 })];
  const gone = await run(root, m.url, "snapshot.mjs");
  assert.match(gone.out, /12 is no longer active \(now inactive\)/);

  let r = await run(root, m.url, "weekly-review.mjs");
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /2 units, 40\.00/);
  assert.match(r.out, /Late-shipment risk/);
  assert.match(r.out, /2\* listing 11/);
  assert.doesNotMatch(r.out, /Margin|cost/i);
  await run(root, m.url, "weekly-review.mjs", "--set-cost", "ring-one", "5", "3");
  await run(root, m.url, "weekly-review.mjs", "--account", "Alpha", "--handled", "701");
  await run(root, m.url, "weekly-review.mjs", "--account", "Alpha", "--log", "10% sale started", "--listing", "11");
  await run(root, m.url, "pull-sales.mjs", "--full");
  r = await run(root, m.url, "weekly-review.mjs", "--account", "Alpha");
  // 4.00 fee on 40.00 sales = 10%; the payout line is not a fee: 20 - 2 - 8 = 10
  assert.match(r.out, /10\.0% of sales/);
  assert.match(r.out, /margin 10\.00 USD/);
  assert.doesNotMatch(r.out, /not handled/);
  assert.match(r.out, /10% sale started: too early/);
});

test("shop sync carries metrics and shared research to a folder, merged, without tokens", async (t) => {
  const m = await mock(); t.after(() => m.server.close());
  const store = fs.mkdtempSync(path.join(os.tmpdir(), "etsy-store-"));
  const a = project(two("1.good")), b = project({ Beta: account("1.good") });
  const term = (checked, used_by) => ({ checked, used_by });
  write(path.join(a, "data", "keyword-bank.json"), { version: 1, clusters: { c: { terms: ["x"] } }, terms: { x: term("2026-01-01", ["one"]) } });
  write(path.join(b, "data", "keyword-bank.json"), { version: 1, clusters: { c: { terms: ["y"] } }, terms: { x: term("2026-02-01", ["two"]), y: term("2026-01-05", []) } });
  await run(a, m.url, "snapshot.mjs"); await run(a, m.url, "pull-sales.mjs");
  for (const root of [a, b]) assert.equal((await run(root, m.url, "shop-sync.mjs", "setup", "--dir", store)).code, 0);
  const first = await run(a, m.url, "shop-sync.mjs", "sync");
  assert.equal(first.code, 0, first.out);
  const second = await run(b, m.url, "shop-sync.mjs", "sync");
  assert.equal(second.code, 0, second.out);
  const bank = json(path.join(b, "data", "keyword-bank.json"));
  assert.equal(bank.terms.x.checked, "2026-02-01");
  assert.deepEqual([...bank.terms.x.used_by].sort(), ["one", "two"]);
  assert.deepEqual([...bank.clusters.c.terms].sort(), ["x", "y"]);
  for (const f of ["sales.jsonl", "fees.jsonl", "reviews.jsonl", `${today()}.json`]) assert.ok(fs.existsSync(path.join(b, "data", "metrics", "Beta", f)), `${f} did not arrive`);
  assert.ok(!fs.existsSync(path.join(b, "data", "metrics", "Beta", "pull-state.json")));
  assert.doesNotMatch(files(store).map((f) => fs.readFileSync(f, "utf8")).join("\n"), /1\.good|refresh-old|SECRET/);
  const again = await run(b, m.url, "shop-sync.mjs", "sync");
  assert.match(again.out, /uploaded 0/);
  assert.doesNotMatch(again.out, /Shared research/);
});
