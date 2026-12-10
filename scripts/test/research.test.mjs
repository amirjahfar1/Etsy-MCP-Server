// Offline tests for the keyword research scripts. Run: node --test scripts/test/research.test.mjs
// The end-to-end test copies scripts/ into a temp project and mocks fetch, so it never touches Etsy or the real data/.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { findRiskTerms, termMetrics, readSearch, loadSearches, tagUse } from "../_lib.mjs";
import { checkDraft } from "../keyword-breakdown.mjs";

const SCRIPTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tmp = () => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "kw-")));
const write = (p, o) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, typeof o === "string" ? o : JSON.stringify(o)); };

test("brand terms match through hyphens, apostrophes and accents", () => {
  assert.deepEqual(findRiskTerms("Spider-Man ring"), ["spider-man"]);
  assert.deepEqual(findRiskTerms("spider man ring"), ["spider-man"]);
  assert.deepEqual(findRiskTerms("Levi’s patch"), ["levi's"]);
  assert.deepEqual(findRiskTerms("levis patch"), ["levi's"]);
  assert.deepEqual(findRiskTerms(["gift", "Disney's castle"]), ["disney"]);
  assert.deepEqual(findRiskTerms("coca cola charm"), ["coca-cola"]);
  assert.deepEqual(findRiskTerms("off white wedding earring"), []);
  assert.deepEqual(findRiskTerms("Off-White tee"), ["off-white"]);
});

test("age comes from pulled_at, then the folder date, never the file time", () => {
  const dir = path.join(tmp(), "2026-01-05-run");
  const f = path.join(dir, "a.json");
  write(f, { term: "a", total_count: 1, results: [] });
  assert.equal(readSearch(f).pulled_at, "2026-01-05");
  write(f, { term: "a", total_count: 1, pulled_at: "2026-02-01T00:00:00Z", results: [] });
  assert.equal(readSearch(f).pulled_at, "2026-02-01T00:00:00Z");
});

test("demand, difficulty and newcomers are separate; noise is removed before counting", () => {
  const asOf = "2026-06-30T00:00:00Z", day = (n) => Date.parse(asOf) / 1000 - n * 86400;
  const r = (id, age, fav, title = "dragon ring") => ({ listing_id: id, title, tags: ["dragon ring"], num_favorers: fav, original_created: day(age) });
  const d = { term: "dragon ring", total_count: 60000, pulled_at: asOf, results: [r(1, 30, 30), r(2, 100, 50), r(3, 60, 0), r(4, 2000, 900), r(5, 10, 5, "ring dish")] };
  const m = termMetrics(d, { excludeRe: /dish/i });
  assert.equal(m.demand_fav_day, 0.5); // median of 1, 0.5, 0
  assert.equal(m.newcomer_pct, 25); // of 4 usable listings, one is both new and favorited
  assert.equal(m.difficulty, "medium");
  assert.equal("opportunity" in m, false);
  const dir = tmp();
  write(path.join(dir, "dragon-ring.json"), d);
  write(path.join(dir, "wyrm.json"), { term: "wyrm", total_count: 9, results: [r(6, 5, 1, "wyrm ring"), { listing_id: 7, title: "wyrm poster", tags: [] }] });
  write(path.join(dir, "old.json"), { term: "swapped out", total_count: 1, results: [r(8, 5, 1)] });
  write(path.join(dir, "state.json"), { seeds: ["dragon ring"], terms: [], adjacent: ["wyrm"], reject: "dish" });
  const { listings } = tagUse(loadSearches(dir));
  assert.deepEqual([...listings.keys()].sort(), [1, 2, 3, 4, 6]);
});

test("title and tag rule: limits are warnings, broken rules are fixes", () => {
  const tags = ["dragon ring", "wrap ring", "gothic ring", "adjustable ring", "fantasy jewelry", "dragon jewelry", "statement ring", "silver dragon", "gift for him", "gift for her", "medieval ring", "open band ring", "mythical creature"];
  const base = { primary: "dragon ring", title: "Dragon Ring, Adjustable Gothic Wrap Band", tags, description: "This dragon ring wraps around the finger.", date: "2026-12-11" };
  const short = checkDraft(base);
  assert.deepEqual(short.fix, []);
  assert.match(short.warn.join(), /target 70-125/);
  const bad = checkDraft({ ...base, title: "Dragon Ring Sale, Gothic Rings with Free Shipping " + "x".repeat(100), tags: [...tags.slice(0, 11), "halloween ring", "goth"] });
  assert.match(bad.fix.join(), /never above 140/);
  assert.match(bad.fix.join(), /repeated word in the title: ring/);
  assert.match(bad.fix.join(), /sale or shipping/);
  assert.match(bad.warn.join(), /out-of-season tag \(halloween/);
  assert.match(bad.warn.join(), /one-word tags.*goth/);
  assert.match(checkDraft({ ...base, tags: tags.slice(0, 12) }).fix.join(), /use all 13/);
  assert.match(checkDraft({ ...base, title: "Spider-Man Dragon Ring" }).fix.join(), /brand/);
});

test("start, expand, compare and the keyword bank work together (mocked Etsy)", () => {
  const root = tmp();
  fs.cpSync(SCRIPTS, path.join(root, "scripts"), { recursive: true, filter: (s) => path.basename(s) !== "test" });
  write(path.join(root, "etsy-mcp-server", ".env"), "ETSY_API_KEY=k\nETSY_SHARED_SECRET=s\n");
  write(path.join(root, "mock.mjs"), `
const now = Math.floor(Date.now() / 1000);
const listing = (i) => ({ listing_id: 1000000 + i, shop_id: i % 7, title: "Dragon Ring number " + i, tags: ["dragon ring", "wrap ring", "spider-man ring", "fantasy gift"], price: { amount: 1500, divisor: 100, currency_code: "USD" }, num_favorers: i, original_creation_timestamp: now - i * 86400 * 5, created_timestamp: now, description: "d", url: "u", shop: { shop_name: "s", transaction_sold_count: 10, review_count: 2 }, images: [1], videos: [] });
const all = Array.from({ length: 40 }, (_, i) => listing(i + 1));
globalThis.fetch = async (url) => {
  const u = new URL(url), p = u.pathname.replace("/v3/application", "");
  if (p === "/listings/active" && u.searchParams.get("buyer_country") !== "US") return new Response("{}", { status: 400 });
  const body = p === "/listings/active" ? { count: 4000, results: all.slice(0, Number(u.searchParams.get("limit"))) }
    : p === "/listings/batch" ? { results: u.searchParams.get("listing_ids").split(",").map((id) => listing(Number(id) - 1000000)) }
    : { count: 2, results: [] };
  return new Response(JSON.stringify(body), { status: 200 });
};
`);
  const run = (script, ...args) => {
    const r = spawnSync(process.execPath, ["--import", pathToFileURL(path.join(root, "mock.mjs")).href, path.join(root, "scripts", script), ...args], { encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr + r.stdout);
    return r.stdout;
  };
  const started = run("keyword-research.mjs", "start", "--seeds", "dragon ring", "--type", "dragon ring");
  assert.match(started, /pulled 1/);
  assert.doesNotMatch(started, /spider/i);
  const folder = path.join(root, started.match(/Folder: (\S+)/)[1]);
  const expanded = run("keyword-research.mjs", "expand", folder, "--terms", "silver dragon ring", "--adjacent", "wyrm ring");
  assert.doesNotMatch(expanded, /spider/i);
  assert.match(expanded, /\| wyrm ring \| adjacent \|/);
  const second = run("keyword-research.mjs", "start", "--seeds", "dragon ring", "--type", "dragon ring");
  assert.match(second, /Reused 1, pulled 0/);
  assert.notEqual(second.match(/Folder: (\S+)/)[1], started.match(/Folder: (\S+)/)[1]);
  const bank = JSON.parse(fs.readFileSync(path.join(root, "data", "keyword-bank.json"), "utf8"));
  assert.ok(bank.terms["dragon ring"].pulled_at && bank.terms["wyrm ring"]);
  assert.match(run("keyword-research.mjs", "compare", folder, "1000003"), /\| dragon ring \| 3 \|/);
  assert.match(run("keyword-bank.mjs", "list", "--cluster", "dragon-ring"), /Demand fav\/day/);
  run("keyword-library.mjs", "show", "dragon ring");
  run("keyword-breakdown.mjs", "funnel", folder);
  run("keyword-breakdown.mjs", "table", folder, "--seed", "dragon ring");
  run("tag-audit.mjs", folder, "--listing-id", "1000003");
  run("keyword-stats.mjs", folder, "--md");
});
