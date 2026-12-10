// End-to-end tests: the built server over stdio against a local mock Etsy.
// Never touches the real API, accounts.json or .env.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const SERVER = fileURLToPath(new URL("../build/index.js", import.meta.url));

const account = (id, extra = {}) => ({
  shop_id: String(id),
  shop_name: `Shop${id}`,
  access_token: `old-access-token-${id}`,
  refresh_token: `old-refresh-token-${id}`,
  ...extra,
});
const ONE = { default_account: "a", accounts: { a: account(1) } };
const TWO = { default_account: "a", accounts: { a: account(1), b: account(2) } };

// `handler(request)` returns [status, body] or null (= never answer).
async function setup(t, accounts, handler, env = {}) {
  const requests = [];
  const mock = http.createServer((req, res) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      const request = { method: req.method, url: req.url, headers: req.headers, body: Buffer.concat(chunks).toString("latin1") };
      requests.push(request);
      const reply = handler(request, requests);
      if (!reply) return;
      res.writeHead(reply[0], { "Content-Type": "application/json" });
      res.end(reply[1] === undefined ? "" : JSON.stringify(reply[1]));
    });
  });
  await new Promise((r) => mock.listen(0, "127.0.0.1", r));

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "etsy-mcp-test-"));
  const accountsPath = path.join(dir, "accounts.json");
  fs.writeFileSync(accountsPath, JSON.stringify(accounts, null, 2), { mode: 0o600 });

  const client = new Client({ name: "test", version: "1" });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [SERVER],
      env: {
        ...process.env,
        ETSY_API_KEY: "test-api-key",
        ETSY_SHARED_SECRET: "test-shared-secret",
        ETSY_TEST_BASE_URL: `http://127.0.0.1:${mock.address().port}`,
        ETSY_TEST_ACCOUNTS_PATH: accountsPath,
        ...env,
      },
      stderr: "ignore",
    })
  );
  t.after(async () => {
    await client.close();
    mock.closeAllConnections();
    mock.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const call = async (name, args = {}) => {
    const result = await client.callTool({ name, arguments: args }, undefined, { timeout: 10_000 });
    const text = result.content[0].text;
    return { error: !!result.isError, text, json: result.isError ? null : JSON.parse(text) };
  };
  return { call, client, requests, accountsPath, dir };
}

const isToken = (r) => r.url === "/public/oauth/token";
const newTokens = [200, { access_token: "new-access-token", refresh_token: "new-refresh-token" }];
// 401 for the old token, token endpoint rotates it, `ok` for the new one.
const expired = (ok) => (r) => {
  if (isToken(r)) return newTokens;
  if (r.headers.authorization !== "Bearer new-access-token") return [401, { error: "invalid_token" }];
  return ok(r);
};

for (const [tool, pathArg, field] of [
  ["upload_listing_image", "image_path", "image"],
  ["upload_listing_video", "video_path", "video"],
  ["upload_listing_file", "file_path", "file"],
]) {
  test(`${tool}: replays the body after a 401 refresh`, async (t) => {
    const { call, requests, dir, accountsPath } = await setup(t, ONE, expired(() => [201, { listing_id: 5 }]));
    const file = path.join(dir, "media.bin");
    fs.writeFileSync(file, "PAYLOAD-BYTES");
    const result = await call(tool, { listing_id: 5, [pathArg]: file, force: true });
    assert.equal(result.error, false, result.text);
    assert.equal(result.json._account, "a");
    const posts = requests.filter((r) => r.url.startsWith("/application/shops/1/listings/5/"));
    assert.equal(posts.length, 2);
    for (const post of posts) assert.match(post.body, new RegExp(`name="${field}"[\\s\\S]*PAYLOAD-BYTES`));
    const stored = JSON.parse(fs.readFileSync(accountsPath, "utf8"));
    assert.equal(stored.accounts.a.refresh_token, "new-refresh-token");
    if (process.platform !== "win32") assert.equal(fs.statSync(accountsPath).mode & 0o777, 0o600);
    assert.deepEqual(fs.readdirSync(path.join(dir, ".oauth-pending")), []);
  });
}

test("a request that gets no reply times out instead of hanging", async (t) => {
  const { call } = await setup(t, ONE, () => null, { ETSY_TEST_TIMEOUT_MS: "500" });
  const result = await call("update_listing", { listing_id: 5, title: "x" });
  assert.equal(result.error, true);
  assert.match(result.text, /ECONNABORTED PATCH \/application\/shops\/1\/listings\/5 \[account a\]/);
  assert.match(result.text, /may still have reached Etsy/);
});

test("parallel 401s share one token refresh", async (t) => {
  const { call, requests } = await setup(t, ONE, expired(() => [200, { ok: 1 }]));
  const results = await Promise.all([1, 2, 3, 4].map(() => call("get_shop")));
  assert.ok(results.every((r) => !r.error), results.map((r) => r.text).join("\n"));
  assert.equal(requests.filter(isToken).length, 1);
});

test("writes without account are refused when several are connected", async (t) => {
  const { call, requests, dir } = await setup(t, TWO, () => [200, { listing_id: 9 }]);
  const file = path.join(dir, "i.jpg");
  fs.writeFileSync(file, "x");
  for (const [tool, args] of [
    ["update_listing", { listing_id: 9, title: "x" }],
    ["delete_listing", { listing_id: 9 }],
    ["upload_listing_image", { listing_id: 9, image_path: file }],
  ]) {
    const result = await call(tool, args);
    assert.equal(result.error, true);
    assert.match(result.text, /"a" \(shop Shop1\), "b" \(shop Shop2\)/);
  }
  assert.equal(requests.length, 0);

  const read = await call("get_shop");
  assert.equal(read.error, false, read.text);
  const write = await call("update_listing", { account: "b", listing_id: 9, title: "x" });
  assert.deepEqual([write.json._account, write.json._shop], ["b", { shop_id: "2", shop_name: "Shop2" }]);
});

test("one usable account needs no account argument; empty replies report success", async (t) => {
  const accounts = { default_account: "a", accounts: { a: account(1), b: account(2, { status: "deactivated" }) } };
  const { call } = await setup(t, accounts, () => [204]);
  const result = await call("delete_listing", { listing_id: 9 });
  assert.equal(result.error, false, result.text);
  assert.equal(result.json.success, true);
  assert.equal(result.json._account, "a");
});

test("errors carry status and endpoint, never tokens", async (t) => {
  const { call } = await setup(t, ONE, () => [403, { error: "denied for old-access-token-1 test-shared-secret" }]);
  const result = await call("get_shop");
  assert.match(result.text, /HTTP 403 GET \/application\/shops\/1 \[account a\]: denied/);
  assert.doesNotMatch(result.text, /old-access-token|test-shared-secret/);
});

test("a failed refresh names the account and the remedy", async (t) => {
  const { call } = await setup(t, ONE, (r) => (isToken(r) ? [400, { error: "invalid_grant" }] : [401, { error: "invalid_token" }]));
  const result = await call("get_shop");
  assert.match(result.text, /account "a".*HTTP 400 POST \/public\/oauth\/token.*invalid_grant.*oauth-setup\.js a/);
  assert.doesNotMatch(result.text, /old-refresh-token/);
});

const QUESTIONS = [{ question_text: "Name" }, { question_text: "Date" }];
const PERSONALIZATION = "/application/shops/1/listings/7/personalization";
// Rejects multi-question POSTs on a listing with `existing` personalization.
const personalizationMock = (existing, batchStatus = 400, rejectSecond = false) => {
  let saved = existing;
  return (r) => {
    if (r.method === "GET") return [200, { personalization_questions: saved }];
    const questions = JSON.parse(r.body).personalization_questions;
    const added = questions.filter((q) => !q.question_id);
    if (added.length > 1) return [batchStatus, { error: "nope" }];
    if (rejectSecond && questions.length === 2) return [400, { error: "too long" }];
    saved = questions.map((q, i) => ({ ...q, question_id: q.question_id || i + 1 }));
    return [200, { personalization_questions: saved }];
  };
};
const posts = (requests) => requests.filter((r) => r.method === "POST" && r.url.startsWith(PERSONALIZATION));
const personalize = (call, questions = QUESTIONS) =>
  call("update_listing_personalization", { listing_id: 7, personalization_questions: questions });

test("personalization: one-by-one fallback for brand-new questions", async (t) => {
  const { call, requests } = await setup(t, ONE, personalizationMock([]));
  const result = await personalize(call);
  assert.equal(result.error, false, result.text);
  assert.equal(result.json.personalization_questions.length, 2);
  assert.equal(posts(requests).length, 3);
});

for (const [label, mock, questions] of [
  ["a non-400 failure", personalizationMock([], 500), QUESTIONS],
  ["an existing question_id", personalizationMock([]), [{ question_id: 4, question_text: "Old" }, ...QUESTIONS]],
  ["personalization already on the listing", personalizationMock([{ question_id: 4 }]), QUESTIONS],
]) {
  test(`personalization: no fallback with ${label}`, async (t) => {
    const { call, requests } = await setup(t, ONE, mock);
    const result = await personalize(call, questions);
    assert.equal(result.error, true);
    assert.equal(posts(requests).length, 1);
  });
}

test("personalization: a partial save is reported", async (t) => {
  const { call } = await setup(t, ONE, personalizationMock([], 400, true));
  const result = await personalize(call);
  assert.match(result.text, /only partly saved: 1 of 2.*too long/);
});

test("update_listing_property sends a urlencoded form, also after a 401", async (t) => {
  const { call, requests } = await setup(t, ONE, expired(() => [200, { property_id: 200 }]));
  const result = await call("update_listing_property", { listing_id: 5, property_id: 200, value_ids: "[1,2]", values: ["Black", "Rose Gold"], scale_id: 19 });
  assert.equal(result.error, false, result.text);
  const puts = requests.filter((r) => r.method === "PUT");
  assert.equal(puts.length, 2);
  for (const put of puts) {
    assert.match(put.headers["content-type"], /^application\/x-www-form-urlencoded/);
    assert.deepEqual(Object.fromEntries(new URLSearchParams(put.body)), { value_ids: "1,2", values: "Black,Rose Gold", scale_id: "19" });
  }
  const bad = await call("update_listing_property", { listing_id: 5, property_id: 200, value_ids: [1], values: [] });
  assert.match(bad.text, /same, non-zero length/);
});

test("tool list: annotations set, trending tool gone", async (t) => {
  const { client } = await setup(t, ONE, () => [200, {}]);
  const tools = new Map((await client.listTools()).tools.map((x) => [x.name, x.annotations]));
  assert.equal(tools.has("get_trending_listings"), false);
  for (const [name, annotations] of tools) assert.equal(typeof annotations?.readOnlyHint, "boolean", name);
  assert.equal(tools.get("get_shop").readOnlyHint, true);
  assert.equal(tools.get("search_listings").readOnlyHint, true);
  assert.equal(tools.get("delete_listing").destructiveHint, true);
  assert.equal(tools.get("create_receipt_shipment").destructiveHint, true);
  assert.equal(tools.get("create_draft_listing").destructiveHint, false);
});
