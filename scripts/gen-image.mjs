#!/usr/bin/env node
// Generate one image through the sibling "Codex" project (ChatGPT login, no API key) and save it in the right Etsy folder.
// Usage:
//   node scripts/gen-image.mjs --account <name> --kind logo|banner|about|other  --name <slug> --prompt "<text>" [--ref <image> ...]
//   node scripts/gen-image.mjs --account <name> --kind listing --product "<Add Product folder or path>" --name <slug> --prompt "<text>" [--ref ...]
//   node scripts/gen-image.mjs --account <name> --kind listing --listing <listing_id> --name <slug> --prompt "<text>" [--ref ...]
//   SLOT MODE (listing images, driven by images-manifest.json, see scripts/image-plan.mjs):
//   node scripts/gen-image.mjs --account <name> --kind listing --product "<folder>" --slot 2 [--prompt "extra/fix instruction"] [--iterate]
//     refs = the raw images the slot was planned from (+ the latest generated version with --iterate = regenerate/fix it);
//     prompt = the slot's planned prompt, with --prompt appended as a correction; file name = NN-<role>-vN; the manifest is updated.
//   add --dry-run to only print where the file would go.
// Where files land (never overwritten, always -vN):
//   shop graphics  -> data/shops/<account>/brand/<kind>/<name>-vN.png
//   new listing    -> <product staging folder>/generated/<name>-vN.png      (copied into the listing folder on upload)
//   live listing   -> data/listings/<account>/<listing_id>/generated/<name>-vN.png
// Every file gets a line in generation-log.jsonl next to it (prompt, refs, time), which also backs the AI-disclosure decision.
// Codex project location: env ETSY_CODEX_DIR, default = the "Codex" folder next to this project's folder.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";
import { ROOT, exists, isDir, tryJson, arg, flag } from "./_lib.mjs";
import { readManifest, writeManifest } from "./_images.mjs";

const die = (m, code = 1) => { console.error("✘ " + m); process.exit(code); };
const all = (name) => process.argv.flatMap((a, i, v) => (a === name && v[i + 1] ? [v[i + 1]] : []));
const expand = (p) => path.resolve(p.replace(/^~(?=$|[\\/])/, os.homedir()));
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

const account = arg("--account");
const kind = arg("--kind");
const slotNo = arg("--slot") ? Number(arg("--slot")) : null;
let name = slug(arg("--name") || "");
let prompt = arg("--prompt");
let refs = all("--ref").map(expand);
if (slotNo && !name) name = "slot"; // real name is set below from the slot
if (!account || !kind || !name || (!prompt && !slotNo)) die('Need --account, --kind (logo|banner|about|other|listing), --name and --prompt. See the header of scripts/gen-image.mjs.', 2);
if (!["logo", "banner", "about", "other", "listing"].includes(kind)) die(`Unknown --kind "${kind}"`, 2);
for (const r of refs) if (!exists(r)) die(`Reference image not found: ${r}`, 2);

const acc = tryJson(path.join(ROOT, "etsy-mcp-server", "accounts.json"));
if (acc && !acc.__error__ && !acc.accounts?.[account]) die(`Account "${account}" is not in accounts.json (known: ${Object.keys(acc.accounts || {}).join(", ")})`, 2);

let dest;
if (kind === "listing") {
  const listing = arg("--listing"), product = arg("--product");
  if (listing) dest = path.join(ROOT, "data", "listings", account, String(listing), "generated");
  else if (product) {
    let dir = expand(product);
    if (!isDir(dir)) { // allow just the folder name under Add Product/
      const want = product.replace(/\s*(\[(draft|active)\]| - created)$/i, "");
      const walk = (d, depth = 0) => { if (depth > 4 || !isDir(d)) return null; for (const n of fs.readdirSync(d)) { const f = path.join(d, n); if (!isDir(f) || n === "_template") continue; if (n.replace(/\s*(\[(draft|active)\]| - created)$/i, "") === want) return f; const r = walk(f, depth + 1); if (r) return r; } return null; };
      dir = walk(path.join(ROOT, "Add Product")) || die(`Product folder not found: ${product}`, 2);
    }
    dest = path.join(dir, "generated");
  } else die("kind listing needs --product <folder> (not published yet) or --listing <id> (already live).", 2);
} else dest = path.join(ROOT, "data", "shops", account, "brand", kind);

let manifest = null, slot = null, baseDir = null;
if (slotNo) {
  if (kind !== "listing") die("--slot only works with --kind listing", 2);
  baseDir = path.dirname(dest); manifest = readManifest(baseDir);
  if (!manifest) die(`No images-manifest.json in ${baseDir}. Run: node scripts/image-plan.mjs init "<folder>"`, 2);
  slot = manifest.slots.find((x) => x.n === slotNo) || die(`Slot ${slotNo} is not planned. Use: node scripts/image-plan.mjs slot ...`, 2);
  if (slot.origin !== "generated") die(`Slot ${slotNo} uses a raw image as it is; nothing to generate`, 2);
  const planned = slot.prompt || "";
  prompt = planned && prompt ? `${planned} CORRECTION FOR THIS VERSION: ${prompt}` : (planned || prompt || "").trim();
  if (!prompt) die(`Slot ${slotNo} has no prompt: add one with image-plan.mjs slot --prompt or pass --prompt`, 2);
  const slotRefs = slot.derived_from.map((f) => path.join(baseDir, f));
  const prev = slot.versions.at(-1);
  if (flag("--iterate") && prev) slotRefs.push(path.join(baseDir, prev));
  refs = [...slotRefs, ...refs];
  for (const r of refs) if (!exists(r)) die(`Reference image not found: ${r}`, 2);
  if (!arg("--name")) name = `${String(slotNo).padStart(2, "0")}-${slug(slot.role)}`;
}
let n = 1;
while (["png", "jpg", "jpeg", "webp"].some((e) => exists(path.join(dest, `${name}-v${n}.${e}`)))) n++;
const outName = `${name}-v${n}`;
console.log(`Destination: ${path.relative(ROOT, dest) || dest}${path.sep}${outName}.<ext>`);
if (flag("--dry-run")) { console.log("(dry run, nothing generated)"); process.exit(0); }

const codexDir = process.env.ETSY_CODEX_DIR ? expand(process.env.ETSY_CODEX_DIR) : path.resolve(ROOT, "..", "Codex");
const script = path.join(codexDir, "generate-image.sh");
if (!exists(script)) die(`Codex project not found at ${codexDir}. Set ETSY_CODEX_DIR to its folder (it must contain generate-image.sh).`);
if (process.platform === "win32") die("The Codex image script is bash-only; on Windows run it from WSL/Git Bash, or hand the prompt to the owner to generate by hand. Prompt:\n" + prompt);

fs.mkdirSync(dest, { recursive: true });
console.log(`Generating via Codex (ChatGPT plan, ~1-2 min)${refs.length ? `, ${refs.length} reference image(s)` : ""} ...`);
const r = spawnSync("bash", [script, prompt, dest, outName, ...refs], { encoding: "utf8", timeout: 6 * 60 * 1000 });
if (r.status !== 0) die(`Codex failed (exit ${r.status}${r.error ? ", " + r.error.message : ""}):\n${(r.stderr || r.stdout || "").trim()}`);
const file = (r.stdout || "").trim().split("\n").pop();
if (!file || !exists(file)) die(`Codex reported success but no file was found. Output:\n${r.stdout}`);
fs.appendFileSync(path.join(dest, "generation-log.jsonl"), JSON.stringify({ time: new Date().toISOString(), account, kind, slot: slotNo, file: path.basename(file), prompt, refs: refs.map((x) => path.basename(x)) }) + "\n");
if (slot) { slot.versions.push(path.relative(baseDir, file).split(path.sep).join("/")); slot.status = "generated"; slot.approved_file = null; writeManifest(baseDir, manifest); console.log(`manifest: slot ${slotNo} now has ${slot.versions.length} version(s), status generated (needs review + owner approval)`); }
console.log(`✔ ${file}`);
