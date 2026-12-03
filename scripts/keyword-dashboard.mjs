#!/usr/bin/env node
// One page for all saved keyword research: data/keyword-library/dashboard.html, rebuilt from the library .md files, same layout every time.
// Opens in any browser, offline. No API calls. Node >= 18, macOS, Windows, Linux.   node scripts/keyword-dashboard.mjs
import fs from "node:fs";
import path from "node:path";
import { ROOT, readJson, exists } from "./_lib.mjs";

export function buildDashboard() {
  const lib = path.join(ROOT, "data", "keyword-library"), indexFile = path.join(lib, "index.json");
  if (!exists(indexFile)) return null;
  const types = Object.entries(readJson(indexFile)).map(([type, e]) => {
    const md = fs.readFileSync(path.join(ROOT, e.file), "utf8").replace(/\r\n/g, "\n");
    const sections = md.split("\n## ").slice(1).map((block) => {
      const lines = block.split("\n");
      const rows = lines.filter((l) => l.startsWith("|") && !/^\|[-| ]+\|$/.test(l)).map((l) => l.slice(1, -1).split("|").map((c) => c.trim()));
      return { title: lines[0], head: rows[0] || [], rows: rows.slice(1), note: lines.find((l) => l.startsWith("Search terms used:")) || "" };
    });
    return { type, date: e.date, sections };
  }).sort((a, b) => b.date.localeCompare(a.date));
  const data = JSON.stringify(types).replace(/</g, "\\u003c");
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Keyword research</title><style>
:root{--bg:#f6f5f2;--card:#fff;--ink:#1d1d1b;--mute:#6b6a65;--line:#e3e1da;--accent:#c4561c}
@media (prefers-color-scheme:dark){:root{--bg:#17171a;--card:#202024;--ink:#ececea;--mute:#a3a29d;--line:#33333a;--accent:#f08a4b}}
body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.45 system-ui,sans-serif}main{max-width:1000px;margin:auto;padding:24px}
h1{margin:0 0 4px;font-size:22px}h2{font-size:15px;margin:28px 0 8px}p{color:var(--mute);margin:4px 0}
.bar{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0}select,input{background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:8px;padding:8px 10px;font:inherit}input{flex:1;min-width:180px}
.wrap{overflow-x:auto;background:var(--card);border:1px solid var(--line);border-radius:10px}table{border-collapse:collapse;width:100%}
th,td{padding:7px 10px;border-bottom:1px solid var(--line);text-align:left;white-space:nowrap}th{color:var(--mute);font-weight:600;cursor:pointer}td{font-variant-numeric:tabular-nums}tr:last-child td{border-bottom:0}th:hover{color:var(--accent)}
</style></head><body><main><h1>Keyword research</h1><p>Click a column to sort. Etsy gives no search volume; favorites are a proxy. "-" means not measured.</p>
<div class="bar"><select id="type"></select><input id="q" placeholder="Filter keywords"></div><div id="out"></div></main><script>
const D=${data};const $=(i)=>document.getElementById(i),el=(t,x)=>{const e=document.createElement(t);if(x!==undefined)e.textContent=x;return e};
D.forEach((d,i)=>{const o=el("option",d.type+" ("+d.date+")");o.value=i;$("type").append(o)});
const num=(s)=>{const n=parseFloat(String(s).replace(/,/g,""));return Number.isNaN(n)?null:n};
function draw(){const d=D[$("type").value],q=$("q").value.toLowerCase();$("out").replaceChildren();
for(const s of d.sections){const summary=s.title.startsWith("Research summary");$("out").append(el("h2",s.title));const w=el("div");w.className="wrap";const t=el("table"),h=el("tr"),b=el("tbody");
let rows=s.rows.filter(r=>summary||!q||r.join(" ").toLowerCase().includes(q));let dir=1;
const fill=()=>b.replaceChildren(...rows.map(r=>{const tr=el("tr");r.forEach(c=>tr.append(el("td",c)));return tr}));
s.head.forEach((c,i)=>{const th=el("th",c);th.onclick=()=>{dir=-dir;rows.sort((a,z)=>{const x=num(a[i]),y=num(z[i]);if(x===null&&y===null)return dir*a[i].localeCompare(z[i]);if(x===null)return 1;if(y===null)return -1;return dir*(x-y)});fill()};h.append(th)});
fill();const head=el("thead");head.append(h);t.append(head,b);w.append(t);$("out").append(w);if(s.note)$("out").append(el("p",s.note))}}
$("type").onchange=draw;$("q").oninput=draw;if(D.length)draw();
</script></body></html>`;
  const out = path.join(lib, "dashboard.html");
  fs.writeFileSync(out, html);
  return out;
}
if (process.argv[1] && path.basename(process.argv[1]) === "keyword-dashboard.mjs") console.log(buildDashboard() || "Nothing saved yet.");
