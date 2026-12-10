#!/usr/bin/env node
// Cross-platform setup & doctor for the Etsy Management System (macOS, Windows, Linux; Claude Code and/or Google Antigravity).
// Needs only Node >= 18. No dependencies. Idempotent: safe to re-run any time (also the way to repair a copied project).
//
//   node scripts/setup.mjs                         interactive: asks OS + AI tool, then does everything
//   node scripts/setup.mjs --os mac|windows|linux --tool claude|antigravity|codex|both|all --yes   non-interactive (both = claude+antigravity, all = + codex)
//   node scripts/setup.mjs --lean-mcp [--allow github,gmail]  block every non-Etsy MCP server for this project (Claude, machine-local), then exit
//   node scripts/setup.mjs --sync-skills           copy .claude/skills (source) into .agent/skills and .agents/skills, then exit
//   node scripts/setup.mjs --check                 doctor only: reports PASS/WARN/FAIL, changes nothing
//   flags: --force (regenerate MCP configs even if present) --skip-install (don't npm ci) --no-smoke --no-auto-install (don't install uv)
//
// Installs by itself what a command can install (npm packages, uv). Node.js, Git and Python are installed by the owner; setup lists them.
//
// Secrets: the MCP server reads etsy-mcp-server/.env itself, so no API key/secret is ever written into .mcp.json or the
// global Antigravity config. Nothing here is ever committed (.env, accounts.json, .mcp.json, sheets-*.json are gitignored).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline/promises";
import { spawn, spawnSync } from "node:child_process";
import { ROOT, flag, arg, exists, tryJson } from "./_lib.mjs";

const SRV = path.join(ROOT, "etsy-mcp-server");
const CHECK = flag("--check"), YES = flag("--yes") || flag("--sync-skills") || flag("--lean-mcp"), FORCE = flag("--force");
const results = [];
const say = (level, msg, fix) => { results.push({ level, msg, fix }); const tag = { PASS: "  ✔", WARN: "  !", FAIL: "  ✘", INFO: "   " }[level]; console.log(`${tag} ${msg}`); if (fix) console.log(`      → ${fix}`); };
const detectOs = () => ({ darwin: "mac", win32: "windows" }[process.platform] || "linux");
const OS_LABEL = { mac: "macOS", windows: "Windows", linux: "Linux" };
const run = (cmd, args, opts = {}) => spawnSync(cmd, args, { encoding: "utf8", shell: process.platform === "win32", ...opts });
const which = (bin) => { const r = spawnSync(process.platform === "win32" ? "where" : "which", [bin], { encoding: "utf8" }); return r.status === 0 ? r.stdout.split(/\r?\n/)[0].trim() : null; };

let rl;
async function ask(q, def) {
  if (YES || !process.stdin.isTTY) return def;
  rl ||= readline.createInterface({ input: process.stdin, output: process.stdout });
  const a = (await rl.question(`${q}${def ? ` [${def}]` : ""} `)).trim();
  return a || def;
}
async function choose(q, options, def) {
  if (YES || !process.stdin.isTTY) return def;
  console.log(`\n${q}`);
  options.forEach(([k, label], i) => console.log(`  ${i + 1}) ${label}`));
  const defIdx = Math.max(0, options.findIndex(([k]) => k === def));
  for (;;) {
    const a = await ask("Choose number:", String(defIdx + 1));
    const n = Number(a);
    if (n >= 1 && n <= options.length) return options[n - 1][0];
    console.log("  please enter one of the numbers above");
  }
}

// ---------- 1. what are we setting up for ----------
console.log(`\nEtsy Management System — ${CHECK ? "doctor" : "setup"}\nProject: ${ROOT}\n`);
let targetOs = arg("--os");
if (!targetOs) {
  const det = detectOs();
  targetOs = await choose(`Which operating system is this machine? (detected: ${OS_LABEL[det]})`, [["mac", "macOS"], ["windows", "Windows"], ["linux", "Linux"]], det);
}
if (!OS_LABEL[targetOs]) { console.error("--os must be mac, windows or linux"); process.exit(2); }
if (targetOs !== detectOs()) say("WARN", `You chose ${OS_LABEL[targetOs]} but this machine reports ${OS_LABEL[detectOs()]}. Paths are generated for the machine actually running this script.`);
const myOs = detectOs();

let tool = arg("--tool");
if (!tool) tool = await choose("Which AI tool will run this project?", [
  ["claude", "Claude (Claude Code CLI / Claude desktop app)"],
  ["antigravity", "Google Antigravity"],
  ["codex", "ChatGPT Codex (CLI / app, ChatGPT login)"],
  ["both", "Claude + Antigravity"],
  ["all", "Claude + Antigravity + Codex"],
  ["claude,codex", "Claude + Codex (one project folder)"],
], "claude");
const toolSet = new Set(tool.split(",").flatMap((t) => (t === "both" ? ["claude", "antigravity"] : t === "all" ? ["claude", "antigravity", "codex"] : [t])));
if (![...toolSet].length || [...toolSet].some((t) => !["claude", "antigravity", "codex"].includes(t))) { console.error("--tool must be claude, antigravity, codex, both, all or a comma list such as claude,codex"); process.exit(2); }
const wantClaude = toolSet.has("claude"), wantAnti = toolSet.has("antigravity"), wantCodex = toolSet.has("codex");
console.log(`\nTarget: ${OS_LABEL[myOs]} · ${[wantClaude && "Claude", wantAnti && "Antigravity", wantCodex && "Codex"].filter(Boolean).join(" + ")}${CHECK ? " · check only" : ""}\n`);

// ---------- 2. prerequisites ----------
const nodeMajor = Number(process.versions.node.split(".")[0]);
nodeMajor >= 18 ? say("PASS", `Node ${process.versions.node}`) : say("FAIL", `Node ${process.versions.node} is too old (need >= 18)`, "Install the LTS from https://nodejs.org and re-run");
const npmOk = run("npm", ["-v"]).status === 0;
npmOk ? say("PASS", "npm available") : say("FAIL", "npm not found", "Reinstall Node.js (npm ships with it)");
// Installed by the owner (need an installer / admin password): Node.js, Git, Python. Installed by this script: npm packages, uv.
const GET = {
  git: { mac: "xcode-select --install", windows: "https://git-scm.com/download/win", linux: "sudo apt install git (or your distro's package manager)" },
  python: { mac: "https://www.python.org/downloads/ (or: brew install python)", windows: "https://www.python.org/downloads/ (tick 'Add python.exe to PATH')", linux: "sudo apt install python3" },
};
const works = (cmd) => run(cmd, ["--version"]).status === 0; // `which` is not enough: Windows/macOS ship placeholder stubs
works("git") ? say("PASS", "git available") : say("WARN", "Git is not installed (needed for system updates and shop data sync)", `Install it yourself: ${GET.git[myOs]}`);
works("python3") || works("python") ? say("PASS", "Python available") : say("WARN", "Python is not installed (needed by the optional token-optimisation tools)", `Install it yourself: ${GET.python[myOs]}`);

// uv (provides uvx, used by the Google Sheets MCP) installs per user with one command, no admin password.
const findUvx = () => which("uvx") || [".local", ".cargo"].map((d) => path.join(os.homedir(), d, "bin", process.platform === "win32" ? "uvx.exe" : "uvx")).find(exists) || null;
const UV_INSTALL = myOs === "windows" ? 'powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"' : "curl -LsSf https://astral.sh/uv/install.sh | sh";
let uvx = findUvx();
if (!uvx && !CHECK && !flag("--sync-skills") && !flag("--lean-mcp") && !flag("--no-auto-install")) {
  console.log(`\nInstalling uv (${UV_INSTALL})…`);
  if (process.platform === "win32") spawnSync("powershell", ["-ExecutionPolicy", "ByPass", "-c", "irm https://astral.sh/uv/install.ps1 | iex"], { stdio: "inherit" });
  else spawnSync("sh", ["-c", UV_INSTALL], { stdio: "inherit" });
  uvx = findUvx();
}
uvx ? say("PASS", `uvx found (${uvx}) — needed for the Google Sheets MCP`) : say("WARN", "uvx (from the 'uv' tool) not found — the Google Sheets MCP will be skipped", CHECK ? "Run: node scripts/setup.mjs (installs it)" : `Automatic install did not run or failed. Command: ${UV_INSTALL}`);

// ---------- 3. dependencies built for THIS OS ----------
const nm = path.join(SRV, "node_modules"), bin = path.join(nm, ".bin");
let foreignModules = false;
if (exists(bin)) {
  const hasCmd = fs.readdirSync(bin).some((f) => f.endsWith(".cmd"));
  foreignModules = myOs === "windows" ? !hasCmd : hasCmd;
}
if (foreignModules) say(CHECK ? "FAIL" : "WARN", `node_modules was installed on a different OS (copied project) — it must be reinstalled`, CHECK ? "Run: node scripts/setup.mjs" : undefined);
else if (exists(nm)) say("PASS", "node_modules matches this OS");
else say(CHECK ? "FAIL" : "INFO", "node_modules not installed yet");

// ---------- 4. credentials ----------
const envPath = path.join(SRV, ".env");
let envText = exists(envPath) ? fs.readFileSync(envPath, "utf8") : "";
const envGet = (k) => (envText.match(new RegExp(`^${k}=(.*)$`, "m")) || [])[1]?.trim().replace(/^["']|["']$/g, "");
const haveKeys = () => envGet("ETSY_API_KEY") && !/your_etsy/i.test(envGet("ETSY_API_KEY")) && envGet("ETSY_SHARED_SECRET") && !/your_etsy/i.test(envGet("ETSY_SHARED_SECRET"));
if (!haveKeys() && !CHECK) {
  console.log("\nThe Etsy Developer App keys are missing (etsy.com/developers → your app: 'Keystring' and 'Shared secret').");
  const k = await ask("ETSY_API_KEY (keystring), or press Enter to fill etsy-mcp-server/.env yourself later:", "");
  const s = k ? await ask("ETSY_SHARED_SECRET:", "") : "";
  if (k && s) { envText = `ETSY_API_KEY=${k}\nETSY_SHARED_SECRET=${s}\n`; fs.writeFileSync(envPath, envText); }
  else if (!exists(envPath)) fs.copyFileSync(path.join(SRV, ".env.example"), envPath);
}
haveKeys() ? say("PASS", "Etsy API keys present in etsy-mcp-server/.env") : say(CHECK ? "FAIL" : "WARN", "Etsy API keys are not filled in", "Edit etsy-mcp-server/.env (ETSY_API_KEY, ETSY_SHARED_SECRET)");

// ---------- 5. install + build ----------
if (!CHECK && npmOk && nodeMajor >= 18 && !flag("--skip-install")) {
  if (foreignModules) fs.rmSync(nm, { recursive: true, force: true });
  console.log("\nInstalling dependencies and building the MCP server (about a minute)…");
  let r = run("npm", ["ci", "--no-audit", "--no-fund"], { cwd: SRV, stdio: "inherit" });
  if (r.status !== 0) r = run("npm", ["install", "--no-audit", "--no-fund"], { cwd: SRV, stdio: "inherit" });
  r.status === 0 ? null : say("FAIL", "npm install failed", "Read the error above; check internet access");
  const b = run("npm", ["run", "build"], { cwd: SRV, stdio: "inherit" });
  b.status === 0 ? null : say("FAIL", "build failed", "Read the TypeScript error above");
  console.log();
}
const built = path.join(SRV, "build", "index.js");
exists(built) ? say("PASS", "MCP server is built (etsy-mcp-server/build/index.js)") : say("FAIL", "MCP server is not built", "Run: node scripts/setup.mjs");

// ---------- 6. accounts + sheets files ----------
const accounts = tryJson(path.join(SRV, "accounts.json")).accounts;
if (accounts && Object.keys(accounts).length) {
  const act = Object.entries(accounts).filter(([, v]) => (v.status || "active") === "active").map(([k]) => k);
  say("PASS", `${Object.keys(accounts).length} Etsy account(s) connected (${act.length} active)`);
} else say("WARN", "No Etsy account connected yet (etsy-mcp-server/accounts.json missing/empty)", "Connect one: cd etsy-mcp-server && node oauth-setup.js <account-name> --init  (full steps: SETUP.md → 'Connect a shop')");
const sheetsFiles = ["sheets-oauth.json", "sheets-token.json"].every((f) => exists(path.join(ROOT, f)));
sheetsFiles ? say("PASS", "Google Sheets credentials present") : say("INFO", "Google Sheets not set up (optional). Everything else works; to use sheets later see .claude/skills/_shared/google-sheets-optional.md");

// ---------- 7. MCP configs ----------
const entries = { etsy: { type: "stdio", command: "node", args: [built] }, "etsy-docs": { type: "http", url: "https://mcp.api.etsycloud.com/mcp" } };
if (uvx && sheetsFiles) entries["google-sheets"] = { type: "stdio", command: uvx, args: ["--with", "mcp<2", "mcp-google-sheets@latest"], env: { CREDENTIALS_PATH: path.join(ROOT, "sheets-oauth.json"), TOKEN_PATH: path.join(ROOT, "sheets-token.json") } };

// A config copied from another machine points at paths that don't exist here (e.g. C:\Users\... on a Mac).
function brokenPaths(cfg) {
  const bad = [];
  for (const [name, e] of Object.entries(cfg.mcpServers || {})) {
    const paths = [...(e.args || []).filter((a) => /[\\/]/.test(a) && !/^https?:/.test(a)), ...(e.command && /[\\/]/.test(e.command) ? [e.command] : []), ...Object.values(e.env || {}).filter((v) => /[\\/]/.test(v))];
    for (const p of paths) if (!exists(p)) bad.push(`${name}: ${p}`);
  }
  return bad;
}
function writeConfig(file, label) {
  const cfg = exists(file) ? tryJson(file) : {};
  const base = cfg.__error__ ? {} : cfg;
  const bad = exists(file) ? brokenPaths(base) : [];
  const missing = Object.keys(entries).filter((k) => !(base.mcpServers || {})[k]);
  if (exists(file) && !bad.length && !missing.length && !FORCE) { say("PASS", `${label}: MCP entries present and their paths exist`); return; }
  if (CHECK) { say("FAIL", `${label}: ${bad.length ? "points at paths that don't exist on this machine → " + bad.join("; ") : "missing entries: " + missing.join(", ")}`, "Run: node scripts/setup.mjs"); return; }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (exists(file)) fs.copyFileSync(file, `${file}.bak`);
  base.mcpServers = { ...(base.mcpServers || {}), ...entries };
  fs.writeFileSync(file, JSON.stringify(base, null, 2) + "\n");
  say("PASS", `${label}: wrote ${Object.keys(entries).join(", ")}${bad.length ? " (replaced entries with paths from another machine; backup .bak kept)" : ""}`);
}
if (wantClaude) writeConfig(path.join(ROOT, ".mcp.json"), "Claude Code (project .mcp.json)");
if (wantAnti) {
  writeConfig(path.join(os.homedir(), ".gemini", "antigravity", "mcp_config.json"), "Antigravity (global ~/.gemini/antigravity/mcp_config.json)");
  say("INFO", "Antigravity ignores project-local MCP config, so the global file above is the one that matters. Restart Antigravity after changes.");
}
// ---- Codex (ChatGPT login): everything stays inside the project. Config: <project>/.codex/config.toml (gitignored, generated per machine).
// Skills: <project>/.agents/skills. The only global item is Codex's own "trust this project" entry in ~/.codex/config.toml.
const TOML_BEGIN = "# BEGIN etsy-system (generated by scripts/setup.mjs)", TOML_END = "# END etsy-system";
const tomlStr = (v) => JSON.stringify(v);
function codexBlock() {
  const lines = [TOML_BEGIN];
  lines.push("[mcp_servers.etsy]", 'command = "node"', `args = [${tomlStr(built)}]`, "");
  lines.push('[mcp_servers."etsy-docs"]', 'url = "https://mcp.api.etsycloud.com/mcp"', "");
  if (entries["google-sheets"]) {
    const g = entries["google-sheets"];
    lines.push('[mcp_servers."google-sheets"]', "enabled = false  # disabled by default (no auth prompt each session); set true to use sheets", `command = ${tomlStr(g.command)}`, `args = [${g.args.map(tomlStr).join(", ")}]`, "", '[mcp_servers."google-sheets".env]', ...Object.entries(g.env).map(([k, v]) => `${k} = ${tomlStr(v)}`), "");
  }
  lines.push(TOML_END);
  return lines.join("\n");
}
const codexFile = path.join(ROOT, ".codex", "config.toml");
function writeCodex() {
  const want = codexBlock(), cur = exists(codexFile) ? fs.readFileSync(codexFile, "utf8").replace(/\r\n/g, "\n") : "";
  const m = cur.match(new RegExp(`${TOML_BEGIN.replace(/[()]/g, "\\$&")}[\\s\\S]*?${TOML_END}`));
  const sameBlock = m && m[0] === want;
  const bad = m ? brokenPaths({ mcpServers: { etsy: { args: [built] } } }) : [];
  if (sameBlock && !bad.length && !FORCE) { say("PASS", "Codex (project .codex/config.toml): MCP entries present and their paths exist"); return; }
  if (CHECK) { say("FAIL", `Codex (project .codex/config.toml): ${m ? "entries differ from this machine's paths" : "missing etsy entries"}`, "Run: node scripts/setup.mjs --tool codex"); return; }
  fs.mkdirSync(path.dirname(codexFile), { recursive: true });
  if (cur) fs.copyFileSync(codexFile, `${codexFile}.bak`);
  const next = m ? cur.replace(m[0], () => want) : (cur ? cur.replace(/\s*$/, "\n\n") : "") + want;
  fs.writeFileSync(codexFile, next.replace(/\s*$/, "\n"));
  say("PASS", `Codex (project .codex/config.toml): wrote etsy, etsy-docs${entries["google-sheets"] ? ", google-sheets" : ""}`);
}
function codexTrust() {
  const g = path.join(os.homedir(), ".codex", "config.toml");
  const txt = exists(g) ? fs.readFileSync(g, "utf8") : "";
  const hdr = `[projects.${tomlStr(ROOT)}]`;
  if (txt.includes(hdr)) { say("PASS", "Codex trusts this project folder (needed so it reads the project .codex/config.toml)"); return; }
  const fix = `Add to ~/.codex/config.toml:\n      ${hdr}\n      trust_level = "trusted"\n      (or open the folder once in Codex and choose "Trust")`;
  say(CHECK || YES ? "WARN" : "WARN", "Codex does not trust this project folder yet, so it will ignore .codex/config.toml", fix);
}
if (wantCodex) { writeCodex(); codexTrust(); say("INFO", "Codex loads project config and skills (.agents/skills) when started inside this folder. Restart Codex after changes."); }

// ---- lean context (Claude): only the Etsy MCP servers work in this project. Writes permission deny rules for every other MCP
// server into .claude/settings.local.json (machine-local, gitignored, merged, never removes your own entries). `--allow github,gmail`
// leaves those servers usable. App-internal ccd_* tools are never denied. The connector ids below are this owner's claude.ai connectors.
if (flag("--lean-mcp")) {
  const KNOWN = ["1a59c906-04da-521d-bda7-7f71b9f9e01c", "2ee45eaa-d603-4644-bc80-193ba483c135", "362266a3-a235-4fca-8c30-5899bdc4e689", "390baa21-67fc-432c-bdd9-b43adb0e9c05", "4d8cac2e-e85e-4286-98c9-8c88bb5a0cd5", "5fb3a45a-2971-49b3-b9e0-4fb3d9095f1b", "918bb101-b2fa-4aab-81bf-b49ec2bb7787", "a8b810e3-eb91-4903-8e53-bbaf83a7b911",
    "claude-in-chrome", "Claude_Browser", "Claude_Code_iOS_Simulator", "visualize", "easel", "scheduled-tasks", "mcp-registry", "github", "gmail", "google-sheets", "terminal", "handoff"];
  const allow = new Set((arg("--allow") || "").split(",").map((x) => x.trim()).filter(Boolean));
  const f = path.join(ROOT, ".claude", "settings.local.json");
  const cur = exists(f) ? tryJson(f) : {};
  const cfg = cur.__error__ ? {} : cur;
  cfg.permissions = cfg.permissions || {};
  const deny = new Set(cfg.permissions.deny || []);
  for (const n of KNOWN) if (!allow.has(n)) deny.add(`mcp__${n}`);
  for (const n of allow) deny.delete(`mcp__${n}`);
  cfg.permissions.deny = [...deny];
  if (exists(path.join(ROOT, ".mcp.json")) && Object.keys(tryJson(path.join(ROOT, ".mcp.json")).mcpServers || {}).includes("google-sheets") && !allow.has("google-sheets")) cfg.disabledMcpjsonServers = [...new Set([...(cfg.disabledMcpjsonServers || []), "google-sheets"])];
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(cfg, null, 2) + "\n");
  say("PASS", `lean MCP: ${cfg.permissions.deny.length} deny rule(s) in .claude/settings.local.json; allowed: etsy, etsy-docs${allow.size ? ", " + [...allow].join(", ") : ""}`);
  say("INFO", "Start a new Claude session in this folder for it to apply. Undo: delete the mcp__ entries from .claude/settings.local.json.");
  process.exit(0);
}

// ---- skills: .claude/skills is the source. .agent/skills (Antigravity) is a full mirror; .agents/skills (Codex) mirrors the Etsy
// skills and also holds the token-optimisation skills (real folders there, symlinks from .claude/skills) which are never touched.
const SK = { src: path.join(ROOT, ".claude", "skills"), anti: path.join(ROOT, ".agent", "skills"), codex: path.join(ROOT, ".agents", "skills") };
const walkSk = (d) => (exists(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isSymbolicLink() ? [] : e.isDirectory() ? walkSk(path.join(d, e.name)) : [path.join(d, e.name)])) : []);
const relSk = (base) => new Map(walkSk(base).map((f) => [path.relative(base, f).split(path.sep).join("/"), fs.readFileSync(f, "utf8").replace(/\r\n/g, "\n")]));
const topDirs = (m) => new Set([...m.keys()].map((k) => k.split("/")[0]));
function skillDiff() {
  const a = relSk(SK.src), b = relSk(SK.anti), c = relSk(SK.codex), tops = topDirs(a);
  const cm = new Map([...c].filter(([k]) => tops.has(k.split("/")[0])));
  const d = (x, y) => [...new Set([...x.keys(), ...y.keys()])].filter((k) => x.get(k) !== y.get(k));
  return { a, antiDiff: d(a, b), codexDiff: d(a, cm), tops };
}
function syncSkills() {
  const { a, tops } = skillDiff();
  const copyTree = (to, tops2, wipeAll) => {
    fs.mkdirSync(to, { recursive: true });
    if (wipeAll) for (const e of fs.readdirSync(to)) fs.rmSync(path.join(to, e), { recursive: true, force: true });
    else for (const t of tops2) fs.rmSync(path.join(to, t), { recursive: true, force: true });
    for (const t of tops2) fs.cpSync(path.join(SK.src, t), path.join(to, t), { recursive: true, filter: (s) => !fs.lstatSync(s).isSymbolicLink() });
  };
  copyTree(SK.anti, tops, true); copyTree(SK.codex, tops, false);
  say("PASS", `skills synced from .claude/skills into .agent/skills and .agents/skills (${a.size} files)`);
}
if (flag("--sync-skills")) { syncSkills(); process.exit(0); }
{
  const { a, antiDiff, codexDiff } = skillDiff();
  const rep = (name, df, fixFlag) => df.length === 0 ? say("PASS", `.claude/skills and ${name} are identical (${a.size} files)`) : say("FAIL", `.claude/skills and ${name} differ in ${df.length} file(s): ${df.slice(0, 4).join(", ")}${df.length > 4 ? "…" : ""}`, "Sync (any OS): node scripts/setup.mjs --sync-skills");
  rep(".agent/skills", antiDiff); rep(".agents/skills", codexDiff);
}

// ---------- 7b. Claude Code: ask before delete / shipment (emails the buyer) / shop-settings tools ----------
if (wantClaude) {
  const file = path.join(ROOT, ".claude", "settings.json");
  let cfg = null;
  try { cfg = exists(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {}; } catch { say("WARN", ".claude/settings.json is not valid JSON; confirm guard not installed"); }
  if (cfg) {
    const pre = ((cfg.hooks ??= {}).PreToolUse ??= []);
    if (JSON.stringify(pre).includes("confirm-guard.mjs")) say("PASS", "Confirm guard hook installed (.claude/settings.json)");
    else if (CHECK) say("WARN", "Confirm guard hook is not installed", "Run: node scripts/setup.mjs");
    else {
      pre.push({ matcher: "mcp__etsy__.*", hooks: [{ type: "command", command: 'node "${CLAUDE_PROJECT_DIR:-.}/scripts/hooks/confirm-guard.mjs"' }] });
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify(cfg, null, 2) + "\n");
      say("PASS", "Confirm guard hook added to .claude/settings.json");
    }
  }
}

// ---------- 8. smoke test: start the Etsy MCP server and ask for its tool list ----------
async function smoke() {
  return new Promise((resolve) => {
    const p = spawn("node", [built], { cwd: SRV, stdio: ["pipe", "pipe", "pipe"], shell: false });
    let buf = "", done = false;
    const finish = (r) => { if (!done) { done = true; try { p.kill(); } catch { /* gone */ } resolve(r); } };
    const t = setTimeout(() => finish({ ok: false, why: "no response within 20s" }), 20000);
    p.stderr.on("data", (d) => { if (/ETSY_API_KEY/.test(String(d))) { clearTimeout(t); finish({ ok: false, why: "server says ETSY_API_KEY is missing" }); } });
    p.on("error", (e) => { clearTimeout(t); finish({ ok: false, why: e.message }); });
    p.stdout.on("data", (d) => {
      buf += d;
      for (const line of buf.split("\n")) {
        try {
          const m = JSON.parse(line);
          if (m.id === 1) { p.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n"); p.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }) + "\n"); }
          if (m.id === 2) { clearTimeout(t); finish({ ok: true, tools: m.result.tools.length }); }
        } catch { /* partial line */ }
      }
    });
    p.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "setup-check", version: "1" } } }) + "\n");
  });
}
if (exists(built) && haveKeys() && !flag("--no-smoke")) {
  const r = await smoke();
  r.ok ? say("PASS", `Etsy MCP server starts and exposes ${r.tools} tools`) : say("FAIL", `Etsy MCP server did not start cleanly: ${r.why}`, "Run: node etsy-mcp-server/build/index.js   and read the error");
}

// ---------- summary ----------
const fails = results.filter((r) => r.level === "FAIL").length, warns = results.filter((r) => r.level === "WARN").length;
console.log(`\n${fails ? "✘" : "✔"} ${fails} problem(s), ${warns} warning(s).`);
if (!CHECK && !fails) {
  console.log("\nNext:");
  console.log(`  1. Restart ${[wantClaude && "Claude", wantAnti && "Antigravity", wantCodex && "Codex"].filter(Boolean).join(" / ")} so it reloads the MCP servers.`);
  console.log(`  2. Open this folder (${ROOT}) in it.`);
  if (accounts && Object.keys(accounts).length) console.log("  3. Accounts already connected: nothing else to set up. Shop DNA that exists is kept.");
  else {
    console.log("  3. Which account do you want to set up?");
    const name = await ask("     Account name (any short name, e.g. my-shop), or Enter to decide later:", "");
    console.log(`     Connect it: cd etsy-mcp-server && node oauth-setup.js ${name || "<account-name>"} --init   (SETUP.md → 'Connect a shop'), then say "onboard ${name || "<account-name>"}".`);
  }
}
rl?.close();
process.exit(fails ? 1 : 0);
