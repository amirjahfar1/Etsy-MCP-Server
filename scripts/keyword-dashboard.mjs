#!/usr/bin/env node
// One page for all saved keyword research: data/keyword-library/dashboard.html, rebuilt from the library .md files, same layout every time.
// Opens in any browser, offline. No API calls. Node >= 18, macOS, Windows, Linux.   node scripts/keyword-dashboard.mjs
import fs from "node:fs";
import path from "node:path";
import { ROOT, readJson, exists } from "./_lib.mjs";

// onlyType + outFile: one product type only, for the copy kept in the product folder.
export function buildDashboard(onlyType, outFile) {
  const lib = path.join(ROOT, "data", "keyword-library"), indexFile = path.join(lib, "index.json");
  if (!exists(indexFile)) return null;
  const types = Object.entries(readJson(indexFile)).filter(([t]) => !onlyType || t === onlyType.toLowerCase().replace(/'/g, "").split(/[^a-z0-9]+/).filter(Boolean).join(" ")).map(([type, e]) => {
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
body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.45 system-ui,sans-serif}main{max-width:1100px;margin:auto;padding:24px}
h1{margin:0 0 4px;font-size:22px}h2{font-size:15px;margin:26px 0 8px}p{color:var(--mute);margin:4px 0}
.bar{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0;align-items:center}
select,input,button{background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:8px;padding:7px 10px;font:inherit}button{cursor:pointer;white-space:nowrap}button:hover{border-color:var(--accent)}button.on{background:var(--accent);border-color:var(--accent);color:#fff}
input[type=number]{width:90px}input[type=checkbox]{padding:0}.text{flex:1;min-width:180px}
.ranges{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:8px}fieldset{border:1px solid var(--line);border-radius:10px;padding:8px 10px;margin:0;display:flex;gap:8px;flex-wrap:wrap;align-items:center}legend{color:var(--mute);font-size:12px}
.wrap{background:var(--card);border:1px solid var(--line);border-radius:10px}table{border-collapse:collapse;width:100%}
td{height:34px;white-space:nowrap}td button{width:26px;height:24px;padding:0;line-height:1}th,td{padding:4px 8px;border-bottom:1px solid var(--line);text-align:left}th{color:var(--mute);font-weight:600;cursor:pointer;position:sticky;top:0;background:var(--card)}td{font-variant-numeric:tabular-nums}
.grp table{table-layout:fixed}.grp th:nth-child(1){width:34px}.grp th:nth-child(2){width:24%}details summary{cursor:pointer;color:var(--mute);margin:12px 0}
</style></head><body><main><h1>Keyword research</h1><p>Etsy gives no search volume. Difficulty, demand (favorites per day on newer listings) and newcomers are heuristics. "-" means not measured. A range on a column hides rows not measured in it.</p>
<div class="bar"><select id="type"></select><input id="q" class="text" placeholder="Keyword contains (comma = any of these)"><input id="not" class="text" placeholder="Exclude words (comma separated)"></div>
<div class="ranges" id="ranges"></div>
<div class="bar"><fieldset id="groups"><legend>Group</legend></fieldset><fieldset id="comps"><legend>Competition</legend></fieldset><fieldset><legend>More</legend><label><input type="checkbox" id="measured"> only with favorites data</label><label><input type="checkbox" id="fits"> fits a tag (20 characters or less)</label></fieldset></div>
<div class="bar"><button id="reset">Reset filters</button><button id="addAll">Shortlist all shown</button><b id="count"></b></div>
<div id="main"></div>
<h2 id="slTitle">Shortlist</h2>
<div class="bar"><button id="cComma">Copy (comma separated)</button><button id="cLines">Copy (one per line)</button><button id="cTable">Copy table (for sheets)</button><button id="clear">Clear shortlist</button><span id="msg" role="status"></span></div>
<div class="wrap" id="short"></div>
<details><summary>Research summary and search terms</summary><div id="summary"></div></details></main><script>
const D=${data};
const $=(i)=>document.getElementById(i),el=(t,x)=>{const e=document.createElement(t);if(x!==undefined)e.textContent=x;return e};
const num=(s)=>{const n=parseFloat(String(s).replace(/,/g,""));return Number.isNaN(n)?null:n};
const COLS=[["k","Keyword"],["g","Group"],["len","Chars"],["use","Used as tag"],["listings","Etsy listings"],["comp","Competition"],["diff","Difficulty (heuristic)"],["demand","Demand fav/day (heuristic)"],["newc","Newcomers %"],["fav","Favorites, top 40"]];
const RANGES=[["use","Used as tag"],["listings","Etsy listings"],["demand","Demand fav/day"],["newc","Newcomers %"],["fav","Favorites, top 40"],["len","Characters"]];
let rows=[],shown=[],picked=[],sort=["use",-1];
const store={get(k){try{return JSON.parse(localStorage.getItem(k))||[]}catch{return[]}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const key=()=>"shortlist:"+D[$("type").value].type;
const words=(id)=>$(id).value.toLowerCase().split(",").map(s=>s.trim()).filter(Boolean);
function checks(box,values){box.querySelectorAll("label").forEach(l=>l.remove());for(const v of values){const l=el("label"),c=el("input");c.type="checkbox";c.value=v;c.checked=true;c.onchange=draw;l.append(c," "+v);box.append(l)}}
const checked=(id)=>[...$(id).querySelectorAll("input:checked")].map(c=>c.value);
for(const [id,label] of RANGES){const f=el("fieldset");f.append(el("legend",label));for(const side of ["min","max"]){const i=el("input");i.type="number";i.step="any";i.id=side+"_"+id;i.placeholder=side;i.setAttribute("aria-label",label+" "+side);i.oninput=draw;f.append(i)}$("ranges").append(f)}
function load(){const d=D[$("type").value];rows=[];$("summary").replaceChildren();
for(const s of d.sections){if(s.title.startsWith("Research summary")){$("summary").append(table(s.head,s.rows.map(r=>r.map(c=>el("td",c)))));if(s.note)$("summary").append(el("p",s.note));continue}
const g=s.title.startsWith("Specific")?"Specific":s.title.startsWith("Related")?"Style":s.title.startsWith("High")?"High competition":"General",at=(n)=>s.head.findIndex(h=>h.startsWith(n)),val=(r,n)=>r[at(n)]??"-";
for(const r of s.rows){const k=r[at("Keyword")];rows.push({k,g,title:s.title.replace(/ *\\(.*$/,""),len:k.length,use:r[at("Used")],listings:r[at("Etsy")],comp:r[at("Competition")],diff:val(r,"Difficulty"),demand:val(r,"Demand"),newc:val(r,"Newcomers"),fav:val(r,"Favorites")})}}
checks($("groups"),[...new Set(rows.map(r=>r.g))]);checks($("comps"),[...new Set(rows.map(r=>r.comp))]);
picked=store.get(key()).filter(k=>rows.some(r=>r.k===k));draw();drawShort()}
function table(head,body,onSort){const t=el("table"),h=el("tr"),th=el("thead"),tb=el("tbody");head.forEach((c,i)=>{const x=el("th",c);if(onSort)x.onclick=()=>onSort(i);h.append(x)});th.append(h);for(const cells of body){const tr=el("tr");tr.append(...cells);tb.append(tr)}t.append(th,tb);return t}
function cell(node){const td=el("td");td.append(node);return td}
function toggle(k){picked=picked.includes(k)?picked.filter(x=>x!==k):[...picked,k];store.set(key(),picked);draw();drawShort()}
function btn(text,on,fn,tip){const b=el("button",text);b.title=tip;b.setAttribute("aria-label",tip);if(on)b.className="on";b.onclick=fn;return b}
function draw(){const inc=words("q"),exc=words("not"),g=checked("groups"),c=checked("comps");
shown=rows.filter(r=>{const k=r.k.toLowerCase();if(inc.length&&!inc.some(w=>k.includes(w)))return false;if(exc.some(w=>k.includes(w)))return false;
if(!g.includes(r.g)||!c.includes(r.comp))return false;if($("measured").checked&&num(r.fav)===null)return false;if($("fits").checked&&r.len>20)return false;
return RANGES.every(([id])=>{const lo=num($("min_"+id).value),hi=num($("max_"+id).value);if(lo===null&&hi===null)return true;const v=num(r[id]);return v!==null&&(lo===null||v>=lo)&&(hi===null||v<=hi)})});
const [col,dir]=sort;shown.sort((a,z)=>{const x=num(a[col]),y=num(z[col]);if(x===null&&y===null)return dir*String(a[col]).localeCompare(String(z[col]));if(x===null)return 1;if(y===null)return -1;return dir*(x-y)});
const cols=COLS.filter(x=>x[0]!=="g"),sortBy=(i)=>{if(!i)return;const id=cols[i-1][0];sort=[id,sort[0]===id?-sort[1]:-1];draw()};
$("main").replaceChildren(...[...new Set(rows.map(r=>r.g))].flatMap(g=>{const list=shown.filter(r=>r.g===g);if(!list.length)return [];const w=el("div");w.className="wrap grp";
w.append(table(["★",...cols.map(x=>x[1])],list.map(r=>{const on=picked.includes(r.k);return [cell(btn(on?"✓":"+",on,()=>toggle(r.k),(on?"Remove from shortlist: ":"Add to shortlist: ")+r.k)),...cols.map(([id])=>el("td",r[id]))]}),sortBy));
return [el("h2",list[0].title+" ("+list.length+")"),w]}));
$("count").textContent=shown.length+" of "+rows.length+" keywords shown"}
function drawShort(){$("slTitle").textContent="Shortlist ("+picked.length+")";$("msg").textContent="";
const list=picked.map(k=>rows.find(r=>r.k===k));
$("short").replaceChildren(list.length?table(["",...COLS.map(x=>x[1])],list.map(r=>[cell(btn("✕",false,()=>toggle(r.k),"Remove from shortlist: "+r.k)),...COLS.map(([id])=>el("td",r[id]))])):el("p","Nothing shortlisted yet. Press + next to a keyword."))}
async function copy(text){if(!picked.length){$("msg").textContent="Shortlist is empty";return}let ok=true;
try{await navigator.clipboard.writeText(text)}catch{const a=el("textarea");a.value=text;document.body.append(a);a.select();ok=document.execCommand("copy");a.remove()}
$("msg").textContent=ok?"Copied "+picked.length+" keywords":"Copy failed"}
$("cComma").onclick=()=>copy(picked.join(", "));$("cLines").onclick=()=>copy(picked.join("\\n"));
$("cTable").onclick=()=>copy([COLS.map(x=>x[1]),...picked.map(k=>{const r=rows.find(x=>x.k===k);return COLS.map(([id])=>r[id])})].map(r=>r.join("\\t")).join("\\n"));
$("clear").onclick=()=>{if(picked.length&&confirm("Clear the whole shortlist?")){picked=[];store.set(key(),picked);draw();drawShort()}};
$("addAll").onclick=()=>{picked=[...new Set([...picked,...shown.map(r=>r.k)])];store.set(key(),picked);draw();drawShort()};
$("reset").onclick=()=>{document.querySelectorAll("#ranges input,#q,#not").forEach(i=>i.value="");document.querySelectorAll("#groups input,#comps input").forEach(i=>i.checked=true);$("measured").checked=false;$("fits").checked=false;draw()};
for(const id of ["q","not"])$(id).oninput=draw;$("measured").onchange=draw;$("fits").onchange=draw;
D.forEach((d,i)=>{const o=el("option",d.type+" ("+d.date+")");o.value=i;$("type").append(o)});
$("type").onchange=load;if(D.length)load();
</script></body></html>`;
  const out = outFile || path.join(lib, "dashboard.html");
  fs.writeFileSync(out, html);
  return out;
}
if (process.argv[1] && path.basename(process.argv[1]) === "keyword-dashboard.mjs") console.log(buildDashboard() || "Nothing saved yet.");
