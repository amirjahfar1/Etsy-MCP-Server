#!/usr/bin/env node
// Image manifest for one listing: which images are raw, which were generated, which is approved, what gets uploaded in which order.
// <base> = a product staging folder (Add Product/...) or a live listing folder (data/listings/<account>/<id>) or just the staging folder name.
//   node scripts/image-plan.mjs init   <base> [--category clothing|jewelry|home-decor|print-on-demand|personalized|accessories|digital|other] [--style "<one sentence that opens EVERY prompt of this listing>"]
//   node scripts/image-plan.mjs show   <base>
//   node scripts/image-plan.mjs slot   <base> --n 2 --role detail [--from "a.jpg,b.jpg"] [--prompt "..."] [--alt "..."]   plan/update a slot to be GENERATED (refs = --from raw files)
//   node scripts/image-plan.mjs use    <base> --n 1 --file "Black Featured.png" [--role featured] [--alt "..."] [--real]            slot that uses an existing image (--real = unedited photo of the actual item) as it is (no generation)
//   node scripts/image-plan.mjs review <base> --n 2 --verdict ok|fix|reject --note "what I saw"                           Claude's own check of the latest version
//   node scripts/image-plan.mjs approve|reject <base> --n 2 [--file generated/x.png]                                       ONLY after the owner has looked at it and said so
//   node scripts/image-plan.mjs check  <base>                                                                              Etsy rules on the chosen files
//   node scripts/image-plan.mjs final  <base>                                                                              ordered upload list (refuses while anything is unapproved)
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ROOT, isDir, exists, arg, flag } from "./_lib.mjs";
import { readManifest, writeManifest, scanRaw, classifyRole, imageInfo, ETSY_TYPES } from "./_images.mjs";

const die = (m, c = 1) => { console.error("✘ " + m); process.exit(c); };
const [cmd, baseArg] = process.argv.slice(2);
if (!cmd || !baseArg) die("Usage: image-plan.mjs <init|show|slot|use|review|approve|reject|check|final> <folder> [options]. See the header of the script.", 2);

function resolveBase(p) {
  const x = path.resolve(p.replace(/^~(?=$|[\\/])/, os.homedir()));
  if (isDir(x)) return x;
  const want = p.replace(/\s*(\[(draft|active)\]| - created)$/i, "");
  const walk = (d, depth = 0) => { if (depth > 4 || !isDir(d)) return null; for (const n of fs.readdirSync(d)) { const f = path.join(d, n); if (!isDir(f) || n === "_template") continue; if (n.replace(/\s*(\[(draft|active)\]| - created)$/i, "") === want) return f; const r = walk(f, depth + 1); if (r) return r; } return null; };
  return walk(path.join(ROOT, "Add Product")) || die(`Folder not found: ${p}`, 2);
}
const base = resolveBase(baseArg);
const rel = (f) => path.relative(base, f).split(path.sep).join("/");
let m = readManifest(base);
if (cmd !== "init" && !m) die("No images-manifest.json here yet. Run: node scripts/image-plan.mjs init <folder>", 2);
const n = arg("--n") ? Number(arg("--n")) : null;
const slotOf = (num) => m.slots.find((s) => s.n === num) || die(`No slot ${num}. Use "slot" or "use" first.`, 2);
const chosenFile = (s) => (s.origin === "raw" ? s.file : s.approved_file || s.versions?.[s.versions.length - 1] || null);
const save = () => writeManifest(base, m);

if (cmd === "init") {
  m = m || { schema: 1, product: path.basename(base), category: null, created: new Date().toISOString(), raw: [], slots: [] };
  if (arg("--category")) m.category = arg("--category");
  if (arg("--style")) m.style_lock = arg("--style");
  const have = new Set(m.raw.map((r) => r.file));
  for (const f of scanRaw(base)) if (!have.has(f)) m.raw.push({ file: f, role: classifyRole(f), note: "" });
  m.raw = m.raw.filter((r) => exists(path.join(base, r.file)));
  save(); console.log(`✔ manifest: ${m.raw.length} raw image(s), ${m.slots.length} slot(s)\n  ${base}`);
}

if (cmd === "slot") {
  if (!n) die("--n required", 2);
  const from = (arg("--from") || "").split(",").map((x) => x.trim()).filter(Boolean);
  for (const f of from) if (!exists(path.join(base, f))) die(`--from file not found in the folder: ${f}`, 2);
  let s = m.slots.find((x) => x.n === n);
  if (!s) { s = { n, role: arg("--role") || "other", origin: "generated", derived_from: [], prompt: "", alt_text: "", status: "planned", versions: [], approved_file: null, reviews: [] }; m.slots.push(s); m.slots.sort((a, b) => a.n - b.n); }
  s.origin = "generated"; if (arg("--role")) s.role = arg("--role"); if (from.length) s.derived_from = from; if (arg("--prompt")) { const p = arg("--prompt"); s.prompt = m.style_lock && !p.startsWith(m.style_lock) ? `${m.style_lock} ${p}` : p; } if (arg("--alt")) s.alt_text = arg("--alt");
  save(); console.log(`✔ slot ${n} (${s.role}) planned, refs: ${s.derived_from.join(", ") || "none"}`);
}

if (cmd === "use") {
  const f = arg("--file"); if (!n || !f) die("--n and --file required", 2);
  if (!exists(path.join(base, f))) die(`File not found in the folder: ${f}`, 2);
  let s = m.slots.find((x) => x.n === n);
  if (!s) { s = { n, versions: [], reviews: [] }; m.slots.push(s); m.slots.sort((a, b) => a.n - b.n); }
  Object.assign(s, { role: arg("--role") || classifyRole(f), origin: "raw", file: f, derived_from: [], prompt: "", alt_text: arg("--alt") ?? s.alt_text ?? "", status: "approved", ...(flag("--real") ? { real: true } : {}) });
  save(); console.log(`✔ slot ${n} uses raw image as it is: ${f}`);
}

if (cmd === "review") {
  const s = slotOf(n); const v = arg("--verdict"); if (!["ok", "fix", "reject"].includes(v)) die("--verdict ok|fix|reject", 2);
  s.reviews.push({ time: new Date().toISOString(), file: s.versions[s.versions.length - 1] || null, verdict: v, note: arg("--note") || "" });
  save(); console.log(`✔ slot ${n}: Claude's verdict "${v}" recorded for ${s.reviews.at(-1).file}`);
}

if (cmd === "approve" || cmd === "reject") {
  const s = slotOf(n);
  if (cmd === "approve") {
    if (s.origin === "generated") { const f = arg("--file") || s.versions.at(-1); if (!f || !s.versions.includes(f)) die(`Nothing generated yet for slot ${n}, or --file is not one of its versions (${s.versions.join(", ")})`, 2); s.approved_file = f; }
    s.status = "approved";
  } else { s.status = "rejected"; if (cmd === "reject") s.approved_file = null; }
  save(); console.log(`✔ slot ${n} ${s.status}${s.approved_file ? " → " + s.approved_file : ""}`);
}

const table = () => {
  console.log(`\nProduct: ${m.product}${m.category ? " | category: " + m.category : ""}${m.style_lock ? "\nStyle lock: " + m.style_lock : ""}\nRaw images (${m.raw.length}):`);
  for (const r of m.raw) console.log(`  - ${r.file}  [${r.role}]${r.note ? " " + r.note : ""}`);
  console.log("\nSlots (upload order):");
  if (!m.slots.length) console.log("  (none planned yet)");
  for (const s of m.slots) {
    const last = s.reviews.at(-1);
    console.log(`  ${s.n}. ${s.role} | ${s.origin} | ${s.status}${s.origin === "generated" ? ` | versions: ${s.versions.length}` : ""}${chosenFile(s) ? ` | file: ${chosenFile(s)}` : ""}${last ? ` | Claude: ${last.verdict}` : ""}${s.alt_text ? ` | alt: ${s.alt_text}` : ""}`);
  }
};
if (cmd === "show") table();

function check() {
  const W = [], E = [];
  const files = m.slots.map((s) => ({ s, f: chosenFile(s) })).filter((x) => x.f);
  if (!files.length) E.push("no slot has a file yet");
  const infos = files.map(({ s, f }) => ({ s, f, i: imageInfo(path.join(base, f)) }));
  for (const { s, f, i } of infos) {
    if (!ETSY_TYPES.includes(i.ext)) E.push(`slot ${s.n} ${f}: ${i.ext} is not an Etsy file type (jpg, png, gif, svg, heic); convert before upload`);
    if (i.w) { if (Math.min(i.w, i.h) < 2000) (s.n === 1 && Math.min(i.w, i.h) < 635 ? E : W).push(`slot ${s.n} ${f}: ${i.w}x${i.h}px (Etsy recommends at least 2000 px width and height; the first photo must be at least 635)`); }
    else W.push(`slot ${s.n} ${f}: pixel size not readable here (${i.ext}); check it by hand`);
    if (i.bytes > 1048576) W.push(`slot ${s.n} ${f}: ${(i.bytes / 1048576).toFixed(1)} MB (Etsy warns uploads over 1 MB may not finish on slow connections)`);
  }
  const first = infos[0]?.i; if (first?.w && first.h > first.w) W.push("first photo is portrait; Etsy wants the first photo horizontal or square so the thumbnail crops well");
  if (first?.w) for (const { s, f, i } of infos.slice(1)) if (i.w && Math.abs(i.w / i.h - first.w / first.h) > 0.12) W.push(`slot ${s.n} ${f}: shape differs from the first photo (Etsy: same shape for all photos looks cohesive)`);
  if (m.slots.length > 20) E.push("more than 20 slots");
  for (const s of m.slots) {
    if (!s.alt_text) W.push(`slot ${s.n}: no alt_text yet`);
    if (s.origin === "generated" && s.status === "approved" && s.reviews.at(-1)?.verdict === "reject") W.push(`slot ${s.n}: approved by the owner although Claude's last verdict was "reject"`);
    if (s.origin === "generated" && s.status === "approved" && !s.reviews.length) W.push(`slot ${s.n}: approved without a recorded Claude review`);
  }
  if (!m.slots.some((s) => s.real && s.origin === "raw")) W.push('no unedited real photo of the actual item is marked (slot "use ... --real"); Etsy asks for one for most items');
  if (m.slots.some((s) => s.origin === "generated")) W.push("AI images are used: add the AI disclosure line to the description");
  if (m.slots.some((s) => s.alt_text && s.alt_text.length > 250)) W.push("an alt_text is over 250 characters");
  return { E, W };
}
if (cmd === "check") { table(); const { E, W } = check(); console.log(""); E.forEach((x) => console.log("✘ " + x)); W.forEach((x) => console.log("⚠ " + x)); if (!E.length && !W.length) console.log("✔ all Etsy image checks pass"); process.exit(E.length ? 1 : 0); }

if (cmd === "final") {
  const open = m.slots.filter((s) => s.status !== "approved");
  if (!m.slots.length) die("no slots planned", 1);
  if (open.length) die(`not ready: slot(s) ${open.map((s) => `${s.n} (${s.status})`).join(", ")} not approved by the owner yet`);
  const { E, W } = check(); if (E.length) { E.forEach((x) => console.log("✘ " + x)); process.exit(1); }
  console.log("Upload order (rank → file → alt_text → origin):");
  m.slots.forEach((s, i) => console.log(`${i + 1}\t${path.join(base, chosenFile(s))}\t${s.alt_text}\t${s.origin}`));
  W.forEach((x) => console.log("⚠ " + x));
}
