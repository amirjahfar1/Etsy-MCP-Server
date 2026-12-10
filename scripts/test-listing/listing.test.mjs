// Run: node --test scripts/test-listing/listing.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const SCRIPTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "etsy-listing-"));
const file = (name, o) => { const p = path.join(dir, name); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify(o)); return p; };
const run = (script, ...a) => spawnSync(process.execPath, [path.join(SCRIPTS, script), ...a], { encoding: "utf8" });

const good = {
  title: "Silver Octopus Ring, Adjustable Tentacle Wrap Band, Gothic Ocean Jewelry",
  tags: ["octopus ring", "tentacle ring", "wrap ring", "adjustable ring", "gothic ring", "gothic jewelry", "ocean jewelry", "silver ring", "gift for her", "gift for him", "sea lover gift", "birthday gift", "kraken ring"],
  description: "This is an adjustable octopus ring. " + "It wraps around the finger and fits most hands. ".repeat(10) + "\nDELIVERY TIME FRAME:\n- 11-16 business days",
};

test("lint passes a good listing", () => {
  const r = run("listing-lint.mjs", file("good.json", good), "--data", dir, "--json");
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.notEqual(JSON.parse(r.stdout).verdict, "FAIL");
});

test("lint finds known faults, and only warns with --warn-only", () => {
  const bad = file("bad.json", { title: "Ring ring", tags: ["Gothic Ring", "this tag is far too long to use"], description: "Look no further — from AliExpress." });
  const r = run("listing-lint.mjs", bad, "--data", dir, "--json");
  assert.equal(r.status, 1);
  const msgs = JSON.parse(r.stdout).findings.map((f) => f.msg).join("\n");
  for (const re of [/repeated word/, /characters \(target 70-125\)/, /over 20/, /not lowercase/, /em dash/, /supplier/, /AI-style/, /footer missing/]) assert.match(msgs, re);
  assert.equal(run("listing-lint.mjs", bad, "--data", dir, "--warn-only").status, 0);
});

const record = {
  account: "shopA",
  shipping_profile: { destinations: [{ destination_country_iso: "US", min_delivery_days: 8, max_delivery_days: 12 }, { destination_region: "none", min_delivery_days: 8, max_delivery_days: 12 }] },
  processing_profile: { min_processing_days: 3, max_processing_days: 4 },
  return_policy: { accepts_returns: false, accepts_exchanges: false },
};

test("footer: computed days, optional claim lines absent unless confirmed", () => {
  const rec = file("rec.json", record);
  const a = run("delivery-footer.mjs", "--record", rec, "--data", dir);
  assert.equal(a.status, 0, a.stderr);
  assert.match(a.stdout, /11-16 business days within US, and 11-16 business days \(about 2 to 3 weeks\)/);
  assert.match(a.stdout, /do not accept returns or exchanges/);
  assert.doesNotMatch(a.stdout, /Vietnam|personal touch/);
  file("shops/shopA/shop-dna.json", { footer_claims: { intl_warehouses: true, custom_on_request: true } });
  const b = run("delivery-footer.mjs", "--record", rec, "--data", dir);
  assert.match(b.stdout, /Vietnam/);
  assert.match(b.stdout, /personal touch/);
});

test("footer: returns line follows the policy", () => {
  const r = run("delivery-footer.mjs", "--record", file("ret.json", { ...record, return_policy: { accepts_returns: true, accepts_exchanges: true, return_deadline: 30 } }), "--data", dir);
  assert.match(r.stdout, /accept returns and exchanges.*30 days/);
  assert.doesNotMatch(r.stdout, /do not accept/);
});

test("attributes: plan only listed values from photo or spec, then verify and save", () => {
  const props = file("props.json", { results: [
    { property_id: 200, name: "Primary color", supports_attributes: true, is_multivalued: false, possible_values: [{ value_id: 1, name: "Silver" }] },
    { property_id: 201, name: "Occasion", supports_attributes: true, possible_values: [{ value_id: 2, name: "Birthday" }] },
  ] });
  const values = file("values.json", { "Primary color": { values: ["silver"], from: "photo" }, Occasion: { values: ["Birthday"], from: "guess" } });
  const r = run("attributes-plan.mjs", "--properties", props, "--values", values, "--listing-id", "9", "--json");
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.deepEqual(out.calls.map((c) => c.args), [{ listing_id: 9, property_id: 200, value_ids: [1], values: ["Silver"] }]);
  assert.equal(out.problems.length, 1);
  const rec = file("attr-rec.json", {});
  const live = file("live.json", { results: [{ property_id: 200, property_name: "Primary color", value_ids: [1], values: ["Silver"] }] });
  assert.equal(run("attributes-plan.mjs", "--verify", live, "--record", rec).status, 0);
  assert.equal(JSON.parse(fs.readFileSync(rec, "utf8")).attributes[0].values[0], "Silver");
});

test("clone plan: no invented postcode, no silent partner, attributes copied, warnings only for rules", () => {
  const data = path.join(dir, "clone");
  const dest = { destination_country_iso: "US", primary_cost: { amount: 0, divisor: 100 }, secondary_cost: { amount: 0, divisor: 100 }, min_delivery_days: 8, max_delivery_days: 12 };
  const L = { title: "Ring", description: "x", tags: [], listing_type: "physical", state: "active", price: { amount: 1000, divisor: 100 }, quantity: 5, who_made: "someone_else", when_made: "made_to_order", taxonomy_id: 1, shipping_profile_id: 7 };
  file("clone/listings/src/1/record.json", { product_id: "p", images: [], sources: [] });
  file("clone/listings/src/1/raw/snapshot.json", { listing: { data: L }, shipping_profile: { data: { title: "S", origin_country_iso: "PK", shipping_profile_destinations: [dest] } } });
  file("clone/shops/tgt/profiles.json", { shipping_profiles: [], return_policies: [], processing_profiles: [], sections: [], production_partners: [{ production_partner_id: 1, partner_name: "A" }, { production_partner_id: 2, partner_name: "B" }] });
  const attrs = file("attrs.json", { results: [{ property_id: 200, property_name: "Primary color", value_ids: [1], values: ["Silver"] }] });
  const r = run("clone-plan.mjs", "src", "1", "tgt", "--data", data, "--attributes", attrs, "--json");
  const plan = JSON.parse(r.stdout);
  assert.ok(plan.blockers.some((b) => /postal code/.test(b)));
  assert.ok(plan.blockers.some((b) => /--partner/.test(b)));
  assert.ok(plan.steps.some((s) => s.tool === "update_listing_property"));
  assert.ok(plan.warnings.some((w) => /Copy check/.test(w)));
  assert.ok(!JSON.stringify(plan).includes('"10001"'));
});
