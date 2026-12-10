#!/usr/bin/env node
// One mechanical check of a listing's title, tags and description (pass / warn / fail). No API calls, no writes.
//   node scripts/listing-lint.mjs <draft.json|record.json> [--warn-only] [--account <name>] [--ai-images] [--digital] [--data <dir>] [--json]
// draft.json = {title, tags, description, materials?, styles?, type?}; a listing record.json works as it is.
// Exit 1 when something FAILS. --warn-only (etsy-publish-by-id, etsy-clone-exact): everything is a warning, exit 0.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT, readJson, exists, flag, arg, findRiskTerms } from "./_lib.mjs";
const SUPPLIER = /\b(ali[ -]?express|alibaba|1688|drop[ -]?ship\w*|temu|dhgate|merchize|printify|printful)\b/i;
const ORIGIN = /\b(made in china|mainland china|place of origin|jiangxi|guangdong|zhejiang)\b/i;
const AI_FAIL = /\b(look no further|whether you(?:'|’)?re|in today(?:'|’)?s|meticulous\w*|exquisite\w*|unparalleled|elevate[sd]?)\b/i;
const AI_WARN = /\b(seamless\w*|curated|timeless)\b/i;
const SALE = /\b(free shipping|on sale|sale|discount\w*|clearance|\d+\s?% off|cheap)\b/i;
const PLACEHOLDER = /\[(insert|your|todo|tbd|x+)\b[^\]]*\]|<(US|INTL)_[A-Z]+>/i;
const STOP = new Set(["for", "and", "the", "with", "of", "a", "an", "in", "on", "to"]);

/** The shop's optional, owner-confirmed footer claims (data/shops/<account>/shop-dna.json -> footer_claims). Absent = false. */
export function footerClaims(account, data = path.join(ROOT, "data")) {
  const p = account && path.join(data, "shops", account, "shop-dna.json");
  const c = p && exists(p) ? readJson(p).footer_claims || {} : {};
  return { intl_warehouses: c.intl_warehouses === true, custom_on_request: c.custom_on_request === true };
}

export function lintListing(d, { aiImages = false, digital = false, claims = null } = {}) {
  const l = d.listing_data || d, out = [];
  const add = (level, field, msg) => out.push({ level, field, msg });
  const title = String(l.title || "").trim(), tags = l.tags || [], desc = String(l.description || "");
  const isDigital = digital || /^(download|digital)$/i.test(String(d.type || l.type || ""));

  if (!title) add("fail", "title", "empty");
  if (title.length > 140) add("fail", "title", `${title.length} characters (limit 140)`);
  else if (title && (title.length < 70 || title.length > 125)) add("warn", "title", `${title.length} characters (target 70-125)`);
  const words = title.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
  if (words.length > 15) add("warn", "title", `${words.length} words (about 15 or fewer)`);
  const seen = new Map();
  for (let w of title.toLowerCase().split(/[^\p{L}\p{N}']+/u)) { if (w.length < 3 || STOP.has(w)) continue; if (w.length > 3) w = w.replace(/s$/, ""); seen.set(w, (seen.get(w) || 0) + 1); }
  const rep = [...seen].filter(([, n]) => n > 1).map(([w]) => w);
  if (rep.length) add("warn", "title", `repeated word(s): ${rep.join(", ")}`);
  for (const c of "%:&+") if (title.split(c).length > 2) add("fail", "title", `"${c}" used more than once`);
  if (SALE.test(title)) add("warn", "title", `sale/shipping word "${title.match(SALE)[0]}"`);

  if (tags.length > 13) add("fail", "tags", `${tags.length} tags (limit 13)`);
  else if (tags.length < 13) add("warn", "tags", `${tags.length} of 13 tags used`);
  for (const t of tags) {
    if (t.length > 20) add("fail", "tags", `"${t}" is over 20 characters`);
    if (!/^[\p{L}\p{N}™©®][\p{L}\p{N} '\-™©®]*$/u.test(t)) add("fail", "tags", `"${t}" has a character Etsy rejects`);
    if (t !== t.toLowerCase()) add("fail", "tags", `"${t}" is not lowercase`);
  }
  if (new Set(tags.map((t) => t.toLowerCase().trim())).size !== tags.length) add("fail", "tags", "duplicate tags");

  const [body] = desc.split(/DELIVERY TIME FRAME/i);
  if (!desc.trim()) add("fail", "description", "empty");
  for (const [name, text] of [["title", title], ["tags", tags.join(" | ")], ["description", desc]]) {
    if (text.includes("—")) add("fail", name, "em dash");
    if (SUPPLIER.test(text)) add("fail", name, `supplier/platform word "${text.match(SUPPLIER)[0]}"`);
    if (ORIGIN.test(text)) add("fail", name, `origin wording "${text.match(ORIGIN)[0]}"`);
    else if (/\bchina\b/i.test(text)) add("warn", name, 'mentions "china": remove if it means the country');
    if (AI_FAIL.test(text)) add("fail", name, `AI-style wording "${text.match(AI_FAIL)[0]}"`);
    else if (AI_WARN.test(text)) add("warn", name, `AI-style wording "${text.match(AI_WARN)[0]}"`);
    if (PLACEHOLDER.test(text)) add("fail", name, `placeholder "${text.match(PLACEHOLDER)[0]}"`);
  }
  if (desc.trim() && !isDigital && !/DELIVERY TIME FRAME/i.test(desc)) add("fail", "description", "DELIVERY TIME FRAME footer missing (node scripts/delivery-footer.mjs)");
  const n = body.split(/\s+/).filter(Boolean).length;
  if (desc.trim() && (n < 60 || n > 400)) add("warn", "description", `${n} words before the footer (usual range 150-400)`);
  if (/^\s*(welcome|are you|looking for|do you)\b/i.test(desc)) add("warn", "description", "first sentence should say plainly what the item is");
  if (claims && /Vietnam|EU warehouse|other warehouses/i.test(desc) && !claims.intl_warehouses) add("warn", "description", "warehouse claim not confirmed in shop-dna footer_claims");
  if (claims && /we will be happy to create/i.test(desc) && !claims.custom_on_request) add("warn", "description", '"we will create one for you" claim not confirmed in shop-dna footer_claims');
  if (aiImages && !/\bAI\b|artificial intelligence/.test(desc)) add("warn", "description", "AI images are used but there is no AI disclosure line");
  if (/\b(925|sterling|solid gold|1[048]k)\b/i.test(`${title} ${tags.join(" ")} ${desc}`)) add("warn", "claims", "925/sterling/solid gold: confirm against the spec");

  const mats = l.materials || [], styles = l.styles || l.style || [];
  for (const m of mats) if (!/^[\p{L}\p{N}\s]+$/u.test(m)) add("fail", "materials", `"${m}": letters, numbers and spaces only`);
  if (styles.length > 2) add("fail", "styles", "at most 2 styles");
  for (const s of styles) if (s.length > 45 || !/^[\p{L}\p{N}\s]+$/u.test(s)) add("fail", "styles", `"${s}": up to 45 letters, numbers, spaces`);

  const brand = findRiskTerms([title, ...tags, desc]);
  if (brand.length) add("warn", "brand", `brand/franchise word(s): ${brand.slice(0, 6).join(", ")} (ask the owner once: list it anyway?)`);
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file = process.argv.slice(2).find((a, i, all) => !a.startsWith("--") && !["--account", "--data"].includes(all[i - 1]));
  if (!file) { console.error("Usage: node scripts/listing-lint.mjs <draft.json|record.json> [--warn-only] [--account name] [--ai-images] [--digital] [--json]"); process.exit(2); }
  const d = readJson(path.resolve(file)), account = arg("--account") || d.account;
  let res = lintListing(d, { aiImages: flag("--ai-images"), digital: flag("--digital"), claims: footerClaims(account, path.resolve(arg("--data") || path.join(ROOT, "data"))) });
  if (flag("--warn-only")) res = res.map((r) => ({ ...r, level: "warn" }));
  const fails = res.filter((r) => r.level === "fail").length, verdict = fails ? "FAIL" : res.length ? "WARN" : "PASS";
  if (flag("--json")) console.log(JSON.stringify({ verdict, findings: res }, null, 2));
  else { console.log(`Lint: ${verdict} (${fails} fail, ${res.length - fails} warn)`); for (const r of res) console.log(`  ${r.level === "fail" ? "✘" : "!"} ${r.field}: ${r.msg}`); }
  process.exit(fails ? 1 : 0);
}
