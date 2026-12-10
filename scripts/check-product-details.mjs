#!/usr/bin/env node
// Check a product's intake file BEFORE a listing is created: what is missing, what is inconsistent, what is ready.
// Reads the product folder (product-details.txt in "KEY: value" format, v3 or older v2 + the image files). No API calls, no writes.
// Node >= 18, identical on macOS, Windows and Linux.
//   node scripts/check-product-details.mjs "<product folder or product-details.txt>" [--json]
import fs from "node:fs";
import path from "node:path";
import { ROOT, tryJson, exists, isDir, listDir, flag } from "./_lib.mjs";

const target = process.argv.slice(2).find((a) => !a.startsWith("--"));
if (!target) { console.error('Usage: node scripts/check-product-details.mjs "<product folder or product-details.txt>" [--json]'); process.exit(2); }
const file = isDir(target) ? path.join(target, "product-details.txt") : target;
const folder = path.dirname(file);
if (!exists(file)) { console.error("No product-details.txt found at " + file); process.exit(2); }

// ---- parse "KEY [TAG]: value" lines (+ continuation lines)
const KEY = /^([A-Z][A-Z0-9_]{2,})(?:\s*(\*|\[[^\]]+\]))?\s*:\s*(.*)$/;
const fields = new Map(), order = [];
let cur = null;
for (const line of fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n").split("\n")) {
  if (/^\s*#/.test(line) || /^===/.test(line)) { cur = null; continue; }
  const m = KEY.exec(line);
  if (m) { cur = { key: m[1], tag: (m[2] || "").replace(/^\[|\]$/g, ""), value: m[3].trim() }; fields.set(cur.key, cur); order.push(cur.key); continue; }
  if (cur && line.trim()) cur.value += (cur.value ? "\n" : "") + line.trim();
}
if (!fields.size) { console.log("✘ This file is in the OLD format (no KEY: value lines).\n  Create the new one with: node scripts/new-product.mjs --refresh-templates   then copy your answers across, or ask Claude to migrate this file.\n  Old files are still readable by Claude; the checker just cannot score them."); process.exit(1); }

// v2 files (filled before 2026-12-03) keep working: old key -> v3 key
const OLD = { PHYSICAL_OR_DIGITAL: "DIGITAL", MATERIAL_AND_FINISH: "MATERIAL", DIMENSIONS_SIZE: "SIZE", SIZE_RANGE: "SIZE", SPEC_SHEET_PASTE: "SPEC_PASTE", VARIATION_AXES: "VARIATIONS", MUST_USE_KEYWORDS: "KEYWORDS", BRAND_OR_CHARACTER_IN_PRODUCT: "BRAND_OR_CHARACTER", AI_GENERATED_IMAGES: "AI_IMAGES", PERSONALIZATION_DETAILS: "PERSONALIZATION", COLORS_FINISHES: "COLORS", UNIQUE_SELLING_POINTS: "SELLING_POINTS", TARGET_BUYER: "BUYER_AND_OCCASION", EXTRA_NOTES: "NOTES" };
const legacy = fields.has("PHYSICAL_OR_DIGITAL") || fields.has("MATERIAL_AND_FINISH");
const val = (k) => {
  const own = (fields.get(k)?.value || "").trim();
  if (own && !(legacy && k === "PERSONALIZATION")) return own;
  for (const [o, n] of Object.entries(OLD)) if (n === k && (fields.get(o)?.value || "").trim()) return fields.get(o).value.trim();
  return own;
};
const has = (k) => val(k) !== "";
const lower = (k) => val(k).toLowerCase();
const category = (val("CATEGORY") + " " + val("PRODUCT_TYPE") + " " + val("PRODUCT_NAME")).toLowerCase();
const digital = /^(yes|y)\b|digital|download/.test(lower("DIGITAL"));

const missingRequired = [], missingBest = [], warnings = [], notes = [];
const REQUIRED = ["ACCOUNT", "SOURCE", "SELLING_PRICE", "MATERIAL", "SIZE", ...(legacy ? [] : ["PRODUCT_NAME", "KEYWORDS", "IMAGES", "AI_IMAGES"])];
for (const k of REQUIRED) if (!has(k) && !(digital && k === "SIZE")) missingRequired.push(k);
if (!legacy) missingBest.push(...order.filter((k) => !REQUIRED.includes(k) && !["PERSONALIZATION", "NOTES", "VARIANT_PHOTOS"].includes(k) && !has(k)));
if (has("VARIATIONS") && /colou?r|design|style/i.test(val("VARIATIONS")) && !has("VARIANT_PHOTOS")) warnings.push("Color/design variations without VARIANT_PHOTOS: say which image shows which option.");
const ids = [...val("SOURCE").matchAll(/aliexpress\.[a-z.]+\/(?:item|i)\/(\d{8,})/gi)].map((m) => m[1]);
if (ids.length) notes.push("AliExpress ID from the link: " + ids.join(", "));
if (legacy) notes.push("Old (v2) intake file: still checked; new folders get the shorter v3 form.");

// ---- media on disk
const imgDirs = [folder, path.join(folder, "images")].filter(isDir);
const files = imgDirs.flatMap((d) => listDir(d).filter((f) => !isDir(path.join(d, f))).map((f) => f));
const images = files.filter((f) => /\.(jpe?g|png|webp|gif)$/i.test(f)), videos = files.filter((f) => /\.(mp4|mov|m4v|webm)$/i.test(f));
if (/generate/.test(lower("IMAGES"))) notes.push(`New images to be generated (${images.length} source file(s) in the folder).`);
if (!images.length) missingRequired.push("image files (none in the folder or images/)");
else if (images.length < 5) warnings.push(`Only ${images.length} image(s): target is 8-10; under 5 is a conversion risk.`);
else notes.push(`${images.length} image(s) found${videos.length ? `, ${videos.length} video` : ""}.`);
if (images.length && !images.some((f) => /featured/i.test(f)) && lower("FEATURED_MARKED") !== "yes" /* v2 */) warnings.push('No image has "Featured" in its filename: say which one is the thumbnail (rename it, e.g. "Featured").');
if (images.some((f) => /chatgpt|dall[- ]?e|midjourney|gemini_generated|firefly/i.test(f))) warnings.push("Image filenames look AI-generated: the description needs an AI disclosure if the artwork is AI-made.");
if (/hoodie|shirt|sweat|apparel|clothing|dress|jacket|pants/.test(category) && !/^yes/.test(lower("SIZE_CHART")) && !images.some((f) => /size.?chart/i.test(f))) warnings.push("Clothing needs a size chart image (it is always rank 2 in the gallery).");

if (/^(yes|y)\b/.test(lower("AI_IMAGES"))) warnings.push("AI_IMAGES is yes: add an AI disclosure line to the description.");
if (!digital && !/^(yes|y)\b/.test(lower("REAL_PHOTO"))) warnings.push("No unedited real photo of the item is noted (REAL_PHOTO): optional, but Etsy's image policy asks for one for most items.");
if (!videos.length) notes.push("No video in the folder (optional).");

// ---- account
try {
  const accounts = tryJson(path.join(ROOT, "etsy-mcp-server", "accounts.json")).accounts || {};
  const a = val("ACCOUNT"); if (a) {
    const hit = Object.keys(accounts).find((n) => n.toLowerCase() === a.toLowerCase() || (accounts[n].shop_name || "").toLowerCase() === a.toLowerCase());
    if (!hit) warnings.push(`ACCOUNT "${a}" does not match a connected account (use the name from list_accounts: ${Object.keys(accounts).join(", ") || "none"}).`);
    else if (accounts[hit].status === "deactivated") warnings.push(`Account "${hit}" is deactivated: reactivate it (set_account_status) or choose another account.`);
  }
} catch { /* optional */ }

// ---- consistency
const ret = (val("RETURN_POLICY") + " " + val("NOTES")).toLowerCase();
if (/return/.test(ret) && /(\d+\s*day return|accept(s)? returns|returns? (ok|allowed|accepted))/.test(ret) && !/no return|not accept/.test(ret)) warnings.push("Returns are requested: use a return policy that accepts them, and build the footer with delivery-footer.mjs so the returns line matches.");
if (/925|sterling|solid gold|\b1[048]k\b/.test(lower("MATERIAL")) && !/925|sterling|solid gold|\b1[048]k\b/.test(lower("SPEC_PASTE")) /* v3: confirm on the supplier page */) warnings.push("MATERIAL claims 925/sterling/solid gold verify it on the supplier page before using the claim.");
if (has("SHIPPING_EXCEPTION") || /shipping/.test(lower("NOTES"))) notes.push("A shipping exception is written: it overrides the standard rule  for this product.");
if (/^(yes|y)$/.test(lower("PERSONALIZATION"))) warnings.push("PERSONALIZATION is yes but the buyer question is not written.");
if (has("SELLING_PRICE") && !/\d/.test(val("SELLING_PRICE"))) warnings.push("SELLING_PRICE has no number.");
const out = { file, product: val("PRODUCT_NAME") || null, ready: missingRequired.length === 0, missing_required: missingRequired, missing_recommended: missingBest, warnings, notes, filled: order.filter((k) => has(k)).length, total: order.length };
if (flag("--json")) { console.log(JSON.stringify(out, null, 2)); process.exit(out.ready ? 0 : 1); }
console.log(`${out.ready ? "✔ READY to create" : "✘ NOT READY"}: ${path.basename(folder)}  (${out.filled}/${out.total} fields filled, product: ${val("PRODUCT_NAME") || "not set"})`);
if (missingRequired.length) { console.log("\nREQUIRED, still missing:"); missingRequired.forEach((k) => console.log("  - " + k)); }
if (warnings.length) { console.log("\nFix or confirm:"); warnings.forEach((w) => console.log("  ! " + w)); }
if (missingBest.length) { console.log("\nNot required, but each one makes the listing better:"); console.log("  " + missingBest.join(", ")); }
if (notes.length) { console.log("\nNotes:"); notes.forEach((n) => console.log("  - " + n)); }
process.exit(out.ready ? 0 : 1);
