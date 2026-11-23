// Shared helpers for listing-image work (manifest, raw scan, dimensions). Plain Node, no dependencies.
import fs from "node:fs";
import path from "node:path";
import { isDir, exists } from "./_lib.mjs";

export const ETSY_TYPES = [".jpg", ".jpeg", ".png", ".gif", ".svg", ".heic"]; // help.etsy.com, "Requirements and Best Practices for Images" (checked 2026-10-23)
export const IMG_EXT = [...ETSY_TYPES, ".webp", ".avif", ".bmp", ".tif", ".tiff"];
export const manifestPath = (base) => path.join(base, "images-manifest.json");
export const readManifest = (base) => (exists(manifestPath(base)) ? JSON.parse(fs.readFileSync(manifestPath(base), "utf8")) : null);
export const writeManifest = (base, m) => { m.updated = new Date().toISOString(); fs.writeFileSync(manifestPath(base), JSON.stringify(m, null, 2) + "\n"); };

export function classifyRole(file) {
  const f = path.basename(file).toLowerCase();
  if (/size[\s_-]*chart|sizing|measure/.test(f)) return "size-chart";
  if (/featured|thumbnail|\bmain\b|\bhero\b/.test(f)) return "featured";
  return "other";
}

// Where the raw (owner/supplier) images live: a staging product folder = every image outside generated/; a live listing folder = images/.
export function scanRaw(base) {
  const out = [];
  const isListing = exists(path.join(base, "record.json"));
  const root = isListing ? path.join(base, "images") : base;
  (function walk(d, depth) {
    if (!isDir(d)) return;
    for (const n of fs.readdirSync(d).sort()) {
      if (n.startsWith(".") || n === "generated" || n === "_template") continue;
      const f = path.join(d, n);
      if (isDir(f)) { if (depth < 2) walk(f, depth + 1); continue; }
      if (IMG_EXT.includes(path.extname(n).toLowerCase())) out.push(path.relative(base, f).split(path.sep).join("/"));
    }
  })(root, 0);
  return out;
}

// Width/height for PNG and JPEG (headers only). Other formats: null (reported as unknown).
export function imageInfo(file) {
  const size = fs.statSync(file).size, ext = path.extname(file).toLowerCase();
  let w = null, h = null;
  try {
    const fd = fs.openSync(file, "r"); const buf = Buffer.alloc(Math.min(size, 262144)); fs.readSync(fd, buf, 0, buf.length, 0); fs.closeSync(fd);
    if (buf.slice(0, 8).toString("hex") === "89504e470d0a1a0a") { w = buf.readUInt32BE(16); h = buf.readUInt32BE(20); }
    else if (buf[0] === 0xff && buf[1] === 0xd8) {
      let i = 2;
      while (i + 9 < buf.length) {
        if (buf[i] !== 0xff) { i++; continue; }
        const m = buf[i + 1];
        if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) { h = buf.readUInt16BE(i + 5); w = buf.readUInt16BE(i + 7); break; }
        i += 2 + buf.readUInt16BE(i + 2);
      }
    }
  } catch { /* unreadable: leave null */ }
  return { ext, bytes: size, w, h };
}
