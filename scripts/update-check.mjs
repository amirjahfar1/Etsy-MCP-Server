#!/usr/bin/env node
// "Update my system" + the once-a-day update check. Repo and branch come from system-version.json, so any PC knows where to look.
//   node scripts/update-check.mjs            manual: check now and apply
//   node scripts/update-check.mjs --auto     session start: does nothing if checked in the last 24 hours; applies only a safe git fast-forward
//   node scripts/update-check.mjs --check    check now, never apply
// Applying is done by scripts/upgrade.mjs (local data and secrets are never touched; it stops on local edits). Node >= 18 + git, any OS.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const STAMP = path.join(ROOT, "data", "update-check.json");
const auto = process.argv.includes("--auto"), checkOnly = process.argv.includes("--check");
const read = (f) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return null; } };
const git = (cwd, ...a) => spawnSync("git", a, { cwd, encoding: "utf8", timeout: 60000, env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } });
const done = (msg, code = 0) => { console.log(msg); process.exit(code); };

const local = read(path.join(ROOT, "system-version.json"));
if (!local?.repo) done("Update check: no repo in system-version.json.", 1);
const branch = local.branch || "main";
const last = Date.parse(read(STAMP)?.checked_at || 0);
if (auto && Date.now() - last < 24 * 3600 * 1000 && Date.now() >= last) done("Update check: skipped (checked within 24 hours).");

const isClone = fs.existsSync(path.join(ROOT, ".git")) && git(ROOT, "remote", "get-url", "origin").status === 0;
let behind, remoteVersion, tmp;
if (isClone) {
  const f = git(ROOT, "fetch", "origin", branch);
  if (f.status !== 0) done("Update check failed (offline or no access): " + String(f.stderr || f.error).trim(), 1);
  behind = Number(git(ROOT, "rev-list", "--count", `HEAD..origin/${branch}`).stdout.trim());
  try { remoteVersion = JSON.parse(git(ROOT, "show", `origin/${branch}:system-version.json`).stdout).version; } catch { remoteVersion = "?"; }
} else {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "etsy-update-check-"));
  const c = git(tmp, "clone", "--depth", "1", "--branch", branch, local.repo, "repo");
  if (c.status !== 0) done("Update check failed (offline or no access): " + String(c.stderr || c.error).trim(), 1);
  remoteVersion = read(path.join(tmp, "repo", "system-version.json"))?.version;
  const num = (v) => String(v || "0").split(".").map(Number).reduce((a, n) => a * 1000 + n, 0);
  behind = num(remoteVersion) > num(local.version) ? 1 : 0;
  fs.rmSync(tmp, { recursive: true, force: true });
}
fs.mkdirSync(path.dirname(STAMP), { recursive: true });
fs.writeFileSync(STAMP, JSON.stringify({ checked_at: new Date().toISOString(), local: local.version, remote: remoteVersion }, null, 2) + "\n");

if (!behind) done(`Update check: up to date (${local.version}).`);
console.log(`Update available: ${local.version} -> ${remoteVersion}.`);
if (checkOnly) done("Not applied (--check).");
if (auto && !isClone) done("Not applied automatically: this folder is a copy, not a git clone. Say \"update my system\" to apply (replaced files are backed up).");
const args = [path.join(ROOT, "scripts", "upgrade.mjs"), "--project", ROOT, "--branch", branch];
if (!isClone) args.push("--repo", local.repo);
process.exit(spawnSync(process.execPath, args, { cwd: ROOT, stdio: "inherit" }).status ?? 1);
