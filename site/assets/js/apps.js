/* REACH apps: the Apps tab and the apps that live under it. Offline; no AI. Data stays in this browser
   until Brian saves it to the outbox. app.js passes in its helpers, so both files share one reading of the vault. */

import { initYoutube, renderYoutube, clearYoutube, youtubeCount } from "./youtube.js";
import { toolPage } from "./guide.js";
import { glyph, TRACK } from "./glyphs.js";

let H;                       // helpers from app.js
const get = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? d : v; } catch (e) { return d; } };
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
const pad = n => String(n).padStart(2, "0");
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const plusDays = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };

export function initApps(helpers) { H = helpers; initYoutube({ ...helpers, get view() { return H.view; }, copyText: t => navigator.clipboard.writeText(t) }); return { toolbox: renderApps, apps: sub => location.replace("#/" + (sub === "grid" ? "workbench/grid" : "toolbox" + (sub ? "/" + sub : ""))) }; }

function renderApps(sub) {
  const [app, rest] = (sub || "").split("/");
  if (app === "youtube") return renderYoutube(rest);
  const fn = { study: renderStudy, prompt: renderPrompt, worldview: renderWorldview, narint: renderNarint, ingest: renderIngest }[app];
  if (app && !fn) { H.view().innerHTML = H.notFound("toolbox/" + app); return; }
  return fn ? fn() : renderLibrary();
}
function msg(t, bad) { const e = H.$("#appMsg"); if (e) { e.textContent = t; e.classList.toggle("bad", !!bad); } }
async function outbox(folder, files) {
  msg("Saving to the outbox…");
  try {
    const r = await fetch("/api/outbox", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ folder, files }) });
    const j = await r.json(); if (!r.ok) throw new Error(j.error || r.status);
    msg(`Saved to ${j.saved}.`);
  } catch (e) { msg("Could not save: " + e.message, true); }
}
function outputMd(title, format, uses, body) {
  const t = iso(new Date()), rels = ["is_a", "part_of", "example_of", "supports", "contradicts", "uses", "precedes", "defined_in", "contrasts_with", "applies_to"];
  return `---\ntype: output\ntitle: ${JSON.stringify(title)}\naliases: []\nstatus: draft\ncourses: []\nsources: []\ncreated: ${t}\nupdated: ${t}\nverified_on:\nquestion: ""\nasked_on: ${t}\noutput_format: ${JSON.stringify(format)}\nconfidence:\n${rels.map(r => r === "uses" && uses.length ? `uses:\n${uses.map(u => `  - "[[${u}]]"`).join("\n")}` : `${r}: []`).join("\n")}\n---\n# ${title}\n\n${body}\n`;
}

// ------------------------------------------------------------------ the library

async function renderLibrary() {
  const { $, view } = H;
  view().innerHTML = `<section class="band">${TRACK}<div class="band-row"><div><div class="eyebrow"><i class="hero-dot"></i>REACH field kit</div><h1>Toolbox</h1>
      <p class="lede">Tools for learning, collection and wiki work. The analysis instruments live in the Workbench.</p></div>
      <a class="act" href="#/workbench">Analysis instruments: Workbench →</a></div></section>
    <div id="apBody"></div><div id="appMsg" class="bb-msg"></div>
    <section class="panel tb-data"><div class="eyebrow">Data the tools keep</div><p class="dim small">Work in progress is kept in this browser, and YouTube videos in the outbox on this laptop. Clearing deletes it for good; save anything you want to the outbox first.</p><div id="apData"></div></section>`;
  drawData();
  await toolGallery($("#apBody"), "toolbox");
}

const KIND_NOTE = { "Learning": "Study what the wiki holds", "Worldview": "Brian's lens on every page", "Collection": "Bring new material in", "Prompts": "Prompts for any AI engine", "Wiki work": "Grow and check the wiki" };
const nOf = (k, one, many) => `${k} ${k === 1 ? one : many}`;
// a live line for each tool, from the wiki and this browser
async function toolTag(a) {
  const W = H.W, of = t => W.pages.filter(p => p.type === t).length;
  switch (a.key) {
    case "study": return [`${of("term")} terms · ${of("concept")} concepts`];
    case "worldview": return [nOf(of("worldview"), "page", "pages")];
    case "youtube": { let c = 0; try { c = await youtubeCount(); } catch (e) { /* no outbox */ } return c ? [nOf(c, "video", "videos")] : ["Ready", "st"]; }
    case "prompt": return [nOf(of("prompt"), "prompt", "prompts")];
    case "ingest": return [nOf(of("course-hub"), "course", "courses")];
    case "review": { const d = W.pages.filter(p => p.type !== "meta" && p.status === "draft").length; return d ? [`${d} drafts waiting`, "am"] : ["All verified"]; }
    case "map": return [`${W.pages.filter(p => p.type !== "meta" && p.type !== "source-note").length} pages`];
    default: return ["Ready", "st"];
  }
}

export async function toolGallery(box, place) {
  const { $$, esc } = H;
  box.innerHTML = `<p class="dim">Loading…</p>`;
  let apps;
  try { apps = await fetch("assets/apps.json").then(r => r.json()); } catch (e) { box.innerHTML = `<p>The tool list could not be read.</p>`; return; }
  if (!box.isConnected) return;
  apps = apps.filter(a => a.in === place);
  const tags = await Promise.all(apps.map(toolTag));
  const kinds = [...new Set(apps.map(a => a.kind))];
  box.innerHTML = `<div class="tb-secs">${kinds.map(k => { const list = apps.filter(a => a.kind === k); return `<section class="tb-sec" style="--n:${list.length}">
      <div class="tb-sech"><h2>${esc(k)}</h2><span class="tb-n">${list.length}</span><em>${esc(KIND_NOTE[k] || "")}</em></div>
      <div class="tb-grid">${list.map(a => {
        const pg = a.page && H.byTitle(a.page), ready = a.status === "ready" && (!a.method || !a.page || pg), [tag, cls] = tags[apps.indexOf(a)];
        return `<article class="tile ${ready ? "" : "off"}">
          <a class="tile-hit" ${ready ? `href="${esc(a.open)}"` : ""} ${a.method ? `data-m="${esc(a.method)}"` : ""}><span class="tile-top">${glyph(a.key)}<b>${esc(a.name)}</b></span><span class="tile-line">${esc(a.purpose)}</span></a>
          <div class="tile-ft"><span class="tag ${cls || ""}"><i></i>${esc(ready ? tag : "Waiting for its wiki page")}</span>${a.say ? `<button class="tag cc" type="button" data-copy="${esc(a.say)}" title="Copy what to say to Claude Code: ${esc(a.say)}">Claude Code</button>` : ""}${ready ? `<a class="tile-open" href="${esc(a.open)}">Open →</a>` : ""}</div>
        </article>`; }).join("")}</div></section>`; }).join("")}</div>`;
  $$("[data-copy]", box).forEach(b => b.addEventListener("click", () => copy(b.dataset.copy, b, "Claude Code")));
  $$("[data-m]", box).forEach(a => a.addEventListener("click", () => H.pickMethod(a.dataset.m)));
}
async function copy(t, b, label = "Copy") { try { await navigator.clipboard.writeText(t); msg("Copied: " + t); if (b) { b.textContent = "Copied"; setTimeout(() => { b.textContent = label; }, 1500); } } catch (e) { msg("Copying is blocked here; select the text instead.", true); } }

// what each tool keeps in this browser (app.js keeps the briefing, workbench and map settings)
const STORES = [
  ["Workbench (methods, charts, products)", ["reach.wb"]],
  ["PMESII × ASCOPE grid", ["reach.grid"]],
  ["Briefing builder", ["reach.brief"]],
  ["Study cards: progress and settings", ["reach.study", "reach.study.set", "reach.study.log"]],
  ["Prompt builder and its library", ["reach.prompt", "reach.prompt.lib"]],
  ["Map and 3D graph display settings", ["reach.map.settings", "reach.g3"]],
];
const size = keys => keys.reduce((n, k) => { try { return n + (localStorage.getItem(k) || "").length; } catch (e) { return n; } }, 0);
const drop = keys => keys.forEach(k => { try { localStorage.removeItem(k); } catch (e) { /* storage blocked */ } });
async function drawData() {
  const { $, $$, esc } = H, box = $("#apData"); if (!box) return;
  const kb = n => n ? (n < 1024 ? "under 1 KB" : Math.round(n / 1024) + " KB") : "empty";
  const yt = await youtubeCount();
  if (!box.isConnected) return;
  const any = yt || STORES.some(([, k]) => size(k));
  box.innerHTML = `<div class="app-scroll"><table class="srctable data-table"><tbody>
    <tr><td>YouTube videos (transcripts, notes, packages)</td><td class="nowrap">${yt == null ? "REACH is not running" : yt ? `${yt} video${yt === 1 ? "" : "s"}` : "empty"}</td><td><button class="mini" type="button" data-yt ${yt ? "" : "disabled"}>Clear</button></td></tr>
    ${STORES.map(([name, keys], i) => `<tr><td>${esc(name)}</td><td class="nowrap">${kb(size(keys))}</td><td><button class="mini" type="button" data-i="${i}" ${size(keys) ? "" : "disabled"}>Clear</button></td></tr>`).join("")}
    </tbody></table></div><div class="bb-actions"><button class="act" type="button" id="apClearAll" ${any ? "" : "disabled"}>Clear all tool data</button></div>`;
  // the open pages hold their own copy, so the page reloads after browser data is cleared
  const fresh = t => { msg(t); setTimeout(() => location.reload(), 600); };
  $$("[data-i]", box).forEach(b => b.addEventListener("click", () => {
    const [name, keys] = STORES[+b.dataset.i];
    if (!confirm(`Clear ${name}? This cannot be undone.`)) return;
    drop(keys); fresh(`Cleared ${name}.`);
  }));
  $("[data-yt]", box).addEventListener("click", () => clearYoutube(n => { msg(n ? `Removed ${n} YouTube video${n === 1 ? "" : "s"}.` : "Nothing to clear."); drawData(); }, e => msg(e.message, true)));
  $("#apClearAll").addEventListener("click", async () => {
    if (!confirm("Clear the data of every tool: the workbench, grid, briefing, study cards, prompt builder, display settings and all YouTube videos? This cannot be undone.")) return;
    if (yt) { try { await fetch("/api/youtube/clear", { method: "POST", headers: { "Content-Type": "application/json", "X-REACH": "brian-click" }, body: JSON.stringify({ all: true }) }).then(async r => { if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "YouTube could not be cleared."); }); } catch (e) { msg(e.message, true); return; } }
    drop(STORES.flatMap(([, k]) => k)); fresh("All tool data cleared.");
  });
}

// the tools in one place ("toolbox" or "workbench"), as covers
// ------------------------------------------------------------------ PMESII × ASCOPE

const PM = ["Political", "Military", "Economic", "Social", "Information", "Infrastructure"], PT = ["Physical environment", "Time"];
const AS = ["Areas", "Structures", "Capabilities", "Organizations", "People", "Events"];
function gridState() { const s = get("reach.grid", null); return s && s.grids && s.grids.length ? s : { cur: 0, grids: [{ name: "New environment", pt: false, cells: {} }] }; }
const cellLinks = t => [...String(t || "").matchAll(/\[\[([^\]|]+)/g)].map(m => m[1].trim());

export function renderGrid() {
  const { $, $$, esc, view, W, byTitle, pageLink } = H;
  const S = gridState(), g = S.grids[S.cur] || S.grids[0], cols = g.pt ? [...PM, ...PT] : PM;
  const save = () => { if (!put("reach.grid", S)) msg("Browser storage is full: save to the outbox.", true); };
  const links = ["PMESII", "ASCOPE", "Intelligence Preparation of the Battlefield", "Joint Intelligence Preparation of the Operational Environment"].map(byTitle).filter(Boolean).map(p => pageLink(p)).join("<br>");
  const titles = W.pages.filter(p => p.type !== "meta").map(p => p.title).sort((a, b) => a.localeCompare(b));
  let cur = null;   // the cell a page link goes into
  view().innerHTML = toolPage("grid", `
    <section class="panel">
      <div class="tm-head"><div class="tm-bar"><select class="filter sel" id="gSel" aria-label="Saved grids">${S.grids.map((x, i) => `<option value="${i}" ${x === g ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select>
        <input class="filter" id="gName" value="${esc(g.name)}" aria-label="Grid name"><button class="act sm" id="gNew" type="button">New grid</button><button class="act sm" id="gDel" type="button">Delete</button></div>
        <div class="tm-bar"><label class="app-inline"><input type="checkbox" id="gPt" ${g.pt ? "checked" : ""}> PMESII-PT</label><button class="act primary" id="gOut" type="button">Save to outbox</button></div></div>
      <div class="g-sum" id="gSum"></div>
      <div class="tm-bar g-linkbar"><span class="small" id="gCellName">Click a cell, then link a page:</span><input class="filter" id="gPage" list="gPages" placeholder="Type a page name"><datalist id="gPages">${titles.map(t => `<option value="${esc(t)}">`).join("")}</datalist><button class="act sm" id="gPageAdd" type="button">Link a page</button></div>
      <div id="appMsg" class="bb-msg"></div>
      <div class="app-scroll"><table class="srctable gridtab"><thead><tr><th></th>${cols.map(c => `<th>${c}</th>`).join("")}<th class="g-tot">Filled</th></tr></thead><tbody>
      ${AS.map(r => `<tr><th>${r}</th>${cols.map(c => `<td class="g-cell" data-k="${r}|${c}"><textarea data-c="${r}|${c}" aria-label="${r}, ${c}">${esc(g.cells[r + "|" + c] || "")}</textarea><div class="g-links"></div></td>`).join("")}<td class="g-tot" data-rt="${r}"></td></tr>`).join("")}
      <tr class="g-foot"><th>Filled</th>${cols.map(c => `<td class="g-tot" data-ct="${c}"></td>`).join("")}<td></td></tr></tbody></table></div>
      <p class="small dim">Kept in this browser until you save it to the outbox.</p></section>`, { after: `<div class="tg-h">Related pages</div><p class="small">${links}</p>` });
  const state = k => { const t = (g.cells[k] || "").trim(); if (!t) return "empty"; const ls = cellLinks(t); return !ls.length ? "nocite" : ls.some(l => !byTitle(l)) ? "broken" : "ok"; };
  const linkRow = t => {
    const k = t.dataset.c, st = state(k), cell = t.closest("td");
    cell.className = "g-cell st-" + st;
    t.nextElementSibling.innerHTML = st === "nocite" ? `<span class="flag bad">needs a cited page</span>` : cellLinks(t.value).map(l => { const p = byTitle(l); return p ? pageLink(p) : `<span class="flag warn" title="No page with this name">${esc(l)}?</span>`; }).join(" · ");
  };
  const count = () => {
    const all = AS.flatMap(r => cols.map(c => r + "|" + c)), by = s => all.filter(k => state(k) === s).length;
    $("#gSum").innerHTML = `<span class="flag ok">${by("ok")} cited</span> <span class="flag bad">${by("nocite")} need a cited page</span> <span class="flag warn">${by("broken")} with a link to no page</span> <span class="flag dim">${by("empty")} empty of ${all.length}</span>`;
    AS.forEach(r => { const n = cols.filter(c => state(r + "|" + c) !== "empty").length; const e = $(`[data-rt="${r}"]`); e.textContent = `${n}/${cols.length}`; e.classList.toggle("thin", n <= cols.length / 3); });
    cols.forEach(c => { const n = AS.filter(r => state(r + "|" + c) !== "empty").length; const e = $(`[data-ct="${c}"]`); e.textContent = `${n}/${AS.length}`; e.classList.toggle("thin", n <= AS.length / 3); });
  };
  $$("textarea[data-c]", view()).forEach(t => {
    linkRow(t);
    t.addEventListener("input", () => { g.cells[t.dataset.c] = t.value; save(); linkRow(t); count(); });
    t.addEventListener("focus", () => { cur = t; $$(".g-cell.cur").forEach(x => x.classList.remove("cur")); t.closest("td").classList.add("cur"); $("#gCellName").textContent = t.getAttribute("aria-label") + ": link a page:"; });
  });
  count();
  $("#gPageAdd").addEventListener("click", () => {
    const p = byTitle($("#gPage").value); if (!p) return msg("Pick a page from the list.", true);
    if (!cur) return msg("Click a cell first.", true);
    cur.value = (cur.value.trim() ? cur.value.trimEnd() + " " : "") + `[[${p.title}]]`; g.cells[cur.dataset.c] = cur.value; save(); linkRow(cur); count(); $("#gPage").value = ""; msg(`Linked ${p.title}.`); cur.focus();
  });
  $("#gPage").addEventListener("keydown", e => { if (e.key === "Enter") $("#gPageAdd").click(); });
  $("#gSel").addEventListener("change", e => { S.cur = +e.target.value; save(); renderGrid(); });
  $("#gName").addEventListener("change", e => { g.name = e.target.value.trim() || "Untitled"; save(); renderGrid(); });
  $("#gNew").addEventListener("click", () => { S.grids.push({ name: "New environment", pt: false, cells: {} }); S.cur = S.grids.length - 1; save(); renderGrid(); });
  $("#gDel").addEventListener("click", () => { if (!confirm(`Delete the grid “${g.name}”?`)) return; S.grids.splice(S.grids.indexOf(g), 1); S.cur = 0; save(); renderGrid(); });
  $("#gPt").addEventListener("change", e => { g.pt = e.target.checked; save(); renderGrid(); });
  $("#gOut").addEventListener("click", () => {
    const cell = (r, c) => (g.cells[r + "|" + c] || "").trim();
    const need = AS.flatMap(r => cols.filter(c => state(r + "|" + c) === "nocite").map(c => `${r} × ${c}`));
    if (need.length) { msg(`Cite a wiki page in ${need.length === 1 ? "this cell" : "these cells"} before saving: ${need.join("; ")}.`, true); $$(".g-cell.st-nocite textarea")[0].focus(); return; }
    const md = `> Made in the REACH PMESII × ASCOPE grid on ${iso(new Date())}. Brian entered the notes; REACH adds no judgments.\n\n` + AS.map(r => `## ${r}\n\n` + (cols.filter(c => cell(r, c)).map(c => `- **${c}:** ${cell(r, c).replace(/\n+/g, "; ")}`).join("\n") || "No entries.")).join("\n\n")
      + `\n\n## Coverage\n\nEmpty cells (gaps): ${AS.flatMap(r => cols.filter(c => !cell(r, c)).map(c => `${r} × ${c}`)).join("; ") || "none"}.\n`;
    const q = v => `"${String(v).replace(/"/g, '""').replace(/^([=+\-@])/, "'$1")}"`;
    const csv = [["", ...cols], ...AS.map(r => [r, ...cols.map(c => cell(r, c))])].map(x => x.map(q).join(",")).join("\r\n");
    const uses = [...new Set(["PMESII", "ASCOPE", ...AS.flatMap(r => cols.flatMap(c => cellLinks(cell(r, c)).filter(byTitle)))])];
    outbox("PMESII-ASCOPE " + g.name, [{ name: g.name + ".md", text: outputMd(g.name, "PMESII × ASCOPE grid", uses, md) }, { name: g.name + ".csv", text: csv }, { name: g.name + ".json", text: JSON.stringify(g, null, 2) }]);
  });
}

// ------------------------------------------------------------------ study tool

const BOX = [0, 1, 2, 4, 8, 16];   // days until a card in box 1–5 comes back
const STUDY0 = { course: "", module: "", kind: "", verified: false, mode: "cards", size: 20 };
const MODES = [["cards", "Flashcards"], ["reverse", "Reverse: definition to term"], ["quiz", "Multiple choice"], ["cloze", "Fill in the blank"], ["source", "Which source defined it?"]];
const STOPW = new Set("about above after again against also among because been before being below between both could does doing during each either every from further have having here into itself just more most much must other over same should since some such than that their them then there these they this those through under until very were what when where which while whom with within would your which used uses using makes made".split(" "));
// the module or class a page comes from, read from the slide decks it cites
function modulesOf(p) {
  const out = new Set();
  (p.cites || []).forEach(n => { const m = String(n.title || "").match(/\b(SAIL|INT ?423|IRA)\s+(Module|Class|Week|Lesson)\s+(\d+)/i); if (m) out.add(`${m[1].replace(/\s/g, "").toUpperCase()} ${m[2][0].toUpperCase() + m[2].slice(1).toLowerCase()} ${m[3]}`); });
  return [...out];
}
function defsOf(p) {
  const sec = p.body.split(/^## /m).find(s => /^Definitions by source/.test(s)); if (!sec) return [];
  return [...sec.matchAll(/^- \*\*([^*]+?):?\*\*:?\s*(.+)$/gm)].map(m => ({ src: m[1].replace(/:$/, "").trim(), text: m[2].replace(/\[\^[^\]]+\]/g, "").replace(/\[\[([^\]|]+)(?:\\?\|([^\]]+))?\]\]/g, (x, a, b) => b || a).replace(/[*_]/g, "").trim() })).filter(d => d.text.length > 20 && !/^as above\.?$/i.test(d.text));
}
function cards() {
  const { W, renderMarkdown, byTitle } = H, out = [];
  for (const p of W.pages) {
    if (!["term", "concept"].includes(p.type) || !["draft", "verified"].includes(p.status)) continue;
    const r = renderMarkdown(p.body, p), d = document.createElement("div"); d.innerHTML = r.html;
    const first = [...d.querySelectorAll("p")].find(x => x.textContent.trim().length > 20);
    if (!first) continue;
    const ids = [...first.querySelectorAll("sup")].map(s => (s.textContent.match(/\d+/) || [])[0]).filter(Boolean);
    first.querySelectorAll("sup").forEach(s => s.remove());
    out.push({ id: p.path, kind: p.type === "term" ? "Terms" : "Concepts", courses: p.courses, modules: modulesOf(p), status: p.status, front: p.title, back: first.textContent.trim(), cites: ids.map(i => r.notes.get(i)).filter(Boolean), page: p, defs: defsOf(p) });
  }
  // a label counts as a source only when two or more pages use it (INT 423, Moore, JP 1-02); others are sub-terms
  const uses = new Map(); out.forEach(c => new Set(c.defs.map(d => d.src.toLowerCase())).forEach(l => uses.set(l, (uses.get(l) || 0) + 1)));
  out.forEach(c => { c.defs = c.defs.filter(d => uses.get(d.src.toLowerCase()) >= 2); });
  const gq = W.pages.find(p => p.path.endsWith("evaluation/gold-questions.md"));
  if (gq) for (const m of gq.body.matchAll(/^\| (G\d+) \| ([^|]+) \| ([^|]+) \|/gm)) {
    const ans = byTitle(`Gold Question ${m[1]} - End of Phase 2`) || byTitle(`Gold Question ${m[1]} - Baseline`);
    if (!out.some(c => c.id === "gold:" + m[1])) out.push({ id: "gold:" + m[1], kind: "Gold questions", courses: [], modules: [], status: ans ? ans.status : "draft", front: m[2].trim(), back: ans ? "Say your answer aloud, then compare it with the filed answer." : "No answer is filed yet.", cites: [], page: ans, defs: [] });
  }
  return out;
}
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const fold = s => String(s).toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
function lev(a, b) { const d = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return d[b.length]; }
// one blank in a definition: the longest uncommon word that is not part of the term
function cloze(c) {
  const term = new Set(fold(c.front).split(" "));
  const ws = (c.back.match(/[A-Za-z][A-Za-z-]{4,}/g) || []).filter(w => !STOPW.has(w.toLowerCase()) && !term.has(fold(w)) && ![...term].some(t => t.length > 3 && fold(w).startsWith(t.slice(0, 5))));
  if (!ws.length) return null;
  const w = ws.slice().sort((a, b) => b.length - a.length)[Math.floor(Math.random() * Math.min(3, ws.length))];
  return { word: w, text: c.back.replace(new RegExp(`\\b${reEsc(w)}\\b`), "_____").replace(new RegExp(reEsc(c.front), "gi"), "[the term]") };
}
function studyChart(log) {
  const days = [...Array(30)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 29 + i); return iso(d); });
  const mx = Math.max(5, ...days.map(d => (log[d] || {}).n || 0)), W2 = 600, H2 = 130, bw = W2 / 30;
  const bars = days.map((d, i) => { const x = log[d] || { n: 0, ok: 0 }, h = x.n / mx * (H2 - 30), ho = x.ok / mx * (H2 - 30); return x.n ? `<g><rect x="${(i * bw + 2).toFixed(1)}" y="${(H2 - 18 - h).toFixed(1)}" width="${(bw - 4).toFixed(1)}" height="${h.toFixed(1)}" rx="2" class="sc-miss"/><rect x="${(i * bw + 2).toFixed(1)}" y="${(H2 - 18 - ho).toFixed(1)}" width="${(bw - 4).toFixed(1)}" height="${ho.toFixed(1)}" rx="2" class="sc-ok"/><title>${d}: ${x.ok} of ${x.n} right</title></g>` : ""; }).join("");
  const labs = [0, 10, 20, 29].map(i => `<text x="${(i * bw + bw / 2).toFixed(1)}" y="${H2 - 4}" text-anchor="middle">${days[i].slice(5)}</text>`).join("");
  return `<svg class="study-chart" viewBox="0 0 ${W2} ${H2}" width="100%" role="img" aria-label="Cards studied per day, last 30 days"><line x1="0" x2="${W2}" y1="${H2 - 18}" y2="${H2 - 18}" class="sc-axis"/>${bars}${labs}</svg>`;
}
function renderStudy() {
  const { $, $$, esc, view } = H, all = cards(), st = { ...STUDY0, ...get("reach.study.set", {}) }, prog = get("reach.study", {}), log = get("reach.study.log", {}), today = iso(new Date());
  const due = c => !prog[c.id] || prog[c.id].due <= today;
  const weak = c => prog[c.id] && prog[c.id].n >= 1 && (prog[c.id].ok / prog[c.id].n < 0.6 || prog[c.id].box <= 1);
  const filt = () => all.filter(c => (!st.course || c.courses.includes(st.course)) && (!st.module || c.modules.includes(st.module)) && (!st.kind || c.kind === st.kind) && (!st.verified || c.status === "verified"));
  const opts = (xs, v, lab) => `<option value="">${lab}</option>` + xs.map(x => `<option ${x === v ? "selected" : ""}>${esc(x)}</option>`).join("");
  const mods = [...new Set(all.flatMap(c => c.modules))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const list = filt(), boxes = [0, 0, 0, 0, 0, 0]; list.forEach(c => boxes[prog[c.id] ? prog[c.id].box : 0]++);
  const seen = list.filter(c => prog[c.id]), right = seen.reduce((n, c) => n + prog[c.id].ok, 0), tries = seen.reduce((n, c) => n + prog[c.id].n, 0), nWeak = list.filter(weak).length;
  const modeOk = { cloze: c => c.kind !== "Gold questions" && !!cloze(c), source: c => c.defs.length >= 1, quiz: c => c.kind !== "Gold questions", reverse: c => c.kind !== "Gold questions", cards: () => true };
  view().innerHTML = toolPage("study", `
    <section class="panel"><div class="tm-sec">Deck</div>
      <div class="tm-bar"><select class="filter sel" id="sC" aria-label="Course">${opts([...new Set(all.flatMap(c => c.courses))].sort(), st.course, "All courses")}</select>
        <select class="filter sel" id="sMo" aria-label="Module or class">${opts(mods, st.module, "All modules and classes")}</select>
        <select class="filter sel" id="sK" aria-label="Card type">${opts([...new Set(all.map(c => c.kind))], st.kind, "All cards")}</select>
        <label class="app-inline"><input type="checkbox" id="sV" ${st.verified ? "checked" : ""}> Verified pages only</label></div>
      <div class="tm-sec">Mode</div>
      <div class="tm-tabs" id="sM">${MODES.map(([k, t]) => `<button class="chip ${st.mode === k ? "on" : ""}" data-m="${k}" type="button">${t} <b>${list.filter(modeOk[k]).length}</b></button>`).join("")}</div>
      <div class="tm-bar s-go"><label class="app-inline">Cards per round <select class="filter sel" id="sN">${[10, 20, 40, 80].map(n => `<option ${st.size === n ? "selected" : ""}>${n}</option>`).join("")}</select></label>
        <button class="act primary" id="sGo" type="button">Start: ${Math.min(st.size, list.filter(due).filter(modeOk[st.mode]).length)} due</button><button class="act" id="sWeak" type="button" ${nWeak ? "" : "disabled"}>Weak cards (${nWeak})</button></div>
      <div id="appMsg" class="bb-msg"></div></section>
    <div id="sRun"></div>
    <section class="panel"><div class="tm-sec">Progress</div>
      <div class="stats stats5"><div class="stat"><b>${list.length}</b><span>Cards</span></div><div class="stat"><b>${list.filter(due).length}</b><span>Due today</span></div><div class="stat"><b>${boxes[0]}</b><span>New</span></div><div class="stat"><b>${boxes[5]}</b><span>In the last box</span></div><div class="stat"><b>${tries ? Math.round(right / tries * 100) + "%" : "–"}</b><span>Right so far</span></div></div>
      ${studyChart(log)}<p class="small dim"><span class="sc-key ok"></span> right <span class="sc-key miss"></span> missed, per day for 30 days. Boxes: ${boxes.slice(1).map((n, i) => `${i + 1}: ${n}`).join(" · ")}. Kept in this browser.</p>
      <div class="tm-bar"><button class="act sm" id="sExp" type="button">Save progress to outbox</button><label class="act sm app-file">Load progress<input type="file" id="sImp" accept=".json" hidden></label><button class="act sm" id="sRes" type="button">Reset these cards</button></div></section>`);
  const keep = (k, v) => { st[k] = v; put("reach.study.set", st); renderStudy(); };
  $("#sC").addEventListener("change", e => keep("course", e.target.value));
  $("#sMo").addEventListener("change", e => keep("module", e.target.value));
  $("#sK").addEventListener("change", e => keep("kind", e.target.value));
  $$("#sM [data-m]").forEach(b => b.addEventListener("click", () => keep("mode", b.dataset.m)));
  $("#sN").addEventListener("change", e => keep("size", +e.target.value));
  $("#sV").addEventListener("change", e => keep("verified", e.target.checked));
  $("#sExp").addEventListener("click", () => outbox("Study progress", [{ name: "study-progress.json", text: JSON.stringify({ progress: prog, log }, null, 1) }]));
  $("#sImp").addEventListener("change", async e => {
    try {
      const raw = JSON.parse(await e.target.files[0].text()), d = raw.progress || raw, ok = {};
      for (const [k, v] of Object.entries(d)) if (v && [1, 2, 3, 4, 5].includes(v.box) && /^\d{4}-\d\d-\d\d$/.test(v.due) && Number.isInteger(v.n) && Number.isInteger(v.ok)) ok[k] = { box: v.box, due: v.due, n: v.n, ok: v.ok };
      if (!Object.keys(ok).length) throw new Error("no progress in this file");
      put("reach.study", { ...prog, ...ok });
      if (raw.log && typeof raw.log === "object") { const l = { ...log }; for (const [k, v] of Object.entries(raw.log)) if (/^\d{4}-\d\d-\d\d$/.test(k) && v && Number.isInteger(v.n) && Number.isInteger(v.ok)) l[k] = { n: v.n, ok: v.ok }; put("reach.study.log", l); }
      renderStudy(); msg(`Loaded ${Object.keys(ok).length} cards.`);
    } catch (x) { msg("Could not load: " + x.message, true); }
  });
  $("#sRes").addEventListener("click", () => { if (!confirm(`Reset progress on ${list.length} cards?`)) return; list.forEach(c => delete prog[c.id]); put("reach.study", prog); renderStudy(); });
  const shuffled = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const labels = [...new Set(all.flatMap(c => c.defs.map(d => d.src)))];
  $("#sGo").addEventListener("click", () => run(shuffled(list.filter(modeOk[st.mode]).filter(due)).slice(0, st.size), "Nothing is due with these settings. Try another mode, or Weak cards."));
  $("#sWeak").addEventListener("click", () => run(shuffled(list.filter(modeOk[st.mode]).filter(weak)).slice(0, st.size), "No weak cards in this mode."));
  function run(q, none) {
    if (!q.length) { msg(none); return; }
    const pool = list.filter(modeOk[st.mode]);
    let i = 0, ok = 0, onKey = null; const missed = [];
    const mark = (c, good) => {
      const x = prog[c.id] || { box: 0, n: 0, ok: 0 }; x.n++; if (good) { x.ok++; ok++; } else missed.push(c); x.box = good ? Math.min(5, x.box + 1) : 1; x.due = good ? plusDays(BOX[x.box]) : today; prog[c.id] = x; put("reach.study", prog);
      const l = get("reach.study.log", {}), t = l[today] || { n: 0, ok: 0 }; t.n++; if (good) t.ok++; l[today] = t; put("reach.study.log", l);
      i++; show();
    };
    const back = c => `<p>${esc(c.kind === "Gold questions" ? c.back : st.mode === "cards" ? c.back : c.front)}</p>${c.cites.length ? `<div class="small">${c.cites.map(t => `<div>${H.inlineMd(t)}</div>`).join("")}</div>` : ""}${c.page ? `<p class="small">${H.pageLink(c.page, "Open the page")}</p>` : ""}`;
    const hideTerm = t => t.replace(new RegExp(reEsc(q[i].front), "gi"), "____");
    const stop = () => { if (onKey) document.removeEventListener("keydown", onKey); onKey = null; };
    function show() {
      const runEl = $("#sRun"); if (!runEl) return stop();
      if (i >= q.length) { stop(); runEl.innerHTML = `<section class="panel"><div class="tm-sec">Round done</div><h2>${ok} of ${q.length} right</h2>${missed.length ? `<p>Missed: ${missed.map(c => c.page ? H.pageLink(c.page) : esc(c.front)).join(", ")}</p>` : ""}<button class="act primary" id="sAgain" type="button">Back to the deck</button></section>`; $("#sAgain").addEventListener("click", renderStudy); return; }
      const c = q[i], cz = st.mode === "cloze" ? cloze(c) : null, df = st.mode === "source" ? c.defs[Math.floor(Math.random() * c.defs.length)] : null;
      const front = st.mode === "cards" ? esc(c.front) : st.mode === "cloze" ? `<span class="dim small">${esc(c.front)}</span><br>${esc(cz.text)}` : st.mode === "source" ? `<span class="dim small">${esc(c.front)}: which source defines it this way?</span><br>“${esc(hideTerm(df.text))}”` : esc(hideTerm(c.back));
      runEl.innerHTML = `<section class="panel study-card"><div class="tm-head"><div class="eyebrow">${i + 1} of ${q.length} · ${esc(c.kind)} ${c.status === "draft" ? `<span class="app-st">draft</span>` : ""}</div><div class="s-prog"><i style="width:${i / q.length * 100}%"></i></div></div><div class="study-front">${front}</div>${st.mode === "cloze" ? `<div class="tm-bar"><input class="filter" id="sAns" placeholder="The missing word" autocomplete="off"><button class="act" id="sChk" type="button">Check</button></div>` : ""}<div id="sBack" aria-live="polite"></div><div class="tm-bar" id="sBtns"></div></section>`;
      const btns = $("#sBtns"), B = (t, fn, cls) => { const b = document.createElement("button"); b.className = "act " + (cls || ""); b.type = "button"; b.textContent = t; b.addEventListener("click", fn); btns.appendChild(b); return b; };
      const grade = () => { btns.innerHTML = ""; B("Missed it (1)", () => mark(c, false)); B("Knew it (2)", () => mark(c, true), "rv-ok").focus(); };
      const result = (good, answer) => { $("#sBack").innerHTML = `<p class="${good ? "study-ok" : "study-no"}">${good ? "Right." : "The answer is " + esc(answer) + "."}</p>` + back(c); btns.innerHTML = ""; B("Next", () => mark(c, good)).focus(); };
      if (st.mode === "quiz") shuffled([c, ...shuffled(pool.filter(x => x.id !== c.id && x.kind === c.kind)).slice(0, 3)]).forEach(o => B(o.front, () => result(o.id === c.id, c.front)));
      else if (st.mode === "source") { const opts = [...new Set([df.src, ...shuffled(c.defs.map(d => d.src).filter(s => s !== df.src)), ...shuffled(labels.filter(s => s !== df.src))])].slice(0, 4); shuffled(opts).forEach(o => B(o, () => result(o === df.src, df.src))); }
      else if (st.mode === "cloze") { const chk = () => { const a = fold($("#sAns").value), w = fold(cz.word); if (!a) return; result(a === w || (w.length > 5 && lev(a, w) <= 1), cz.word); }; $("#sChk").addEventListener("click", chk); $("#sAns").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); chk(); } }); $("#sAns").focus(); }
      else B("Show the answer (Space)", () => { $("#sBack").innerHTML = back(c); grade(); }).focus();
    }
    onKey = e => {
      if (!$("#sRun")) return stop();
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
      const bs = $$("#sBtns button"); if (!bs.length) return;
      if (e.key === " " && bs.length === 1) { e.preventDefault(); bs[0].click(); }
      else if (["cards", "reverse"].includes(st.mode) && (e.key === "1" || e.key === "2") && bs.length === 2) { e.preventDefault(); bs[+e.key - 1].click(); }
    };
    document.addEventListener("keydown", onKey);
    show(); $("#sRun").scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

// ------------------------------------------------------------------ prompt builder

const PB = [["TARGET MODEL", "Target model", "Claude, ChatGPT, Gemini, Copilot, Grok or another, with the version if known", 1], ["OBJECTIVE", "Objective", "What the prompt must accomplish", 3], ["AUDIENCE", "Audience", "Who reads the output", 1], ["INPUTS", "Inputs", "What you will give the model: files, links, notes", 2], ["OUTPUT", "Output", "Format, sections, length, file type", 2], ["CONSTRAINTS", "Constraints", "Sources allowed, things to avoid, deadlines, style", 2], ["EXAMPLES (optional)", "Examples", "A good output, or a prompt to improve (optional)", 3]];
const ENGINES = ["Claude", "ChatGPT", "Gemini", "Copilot", "Grok"];
function promptText(d) {
  const p = H.byTitle("Universal Prompt Framework"), m = p && p.body.match(/```text\n([\s\S]*?)```/);
  if (!m) return null;
  let t = m[1].trimEnd();
  const on = d.wv !== "OFF", lines = t.split("\n"), mark = lines.findIndex(l => l.includes("[WORLDVIEW SETTING"));
  if (mark >= 0) t = lines.filter((l, i) => i !== mark && !(new RegExp(`^\\s+${on ? "OFF" : "ON"}: `).test(l) && Math.abs(i - mark) <= 2)).map((l, i) => l.replace(new RegExp(`^(\\s+)${on ? "ON" : "OFF"}: `), "   - ")).join("\n");
  const b = t.lastIndexOf("\nBRIEF\n");
  if (b < 0) return null;
  return t.slice(0, b) + "\nBRIEF\n" + [...PB.slice(0, 6), ["WORLDVIEW SETTING"], PB[6]].map(([k]) => `- ${k}: ${k === "WORLDVIEW SETTING" ? (on ? "ON" : "OFF") : (d[k] || "").trim() || (k.startsWith("EXAMPLES") ? "none" : "[not given]")}`).join("\n");
}
function renderPrompt() {
  const { $, $$, esc, view } = H, d = { wv: "ON", engines: [], ret: {}, ...get("reach.prompt", {}) }, lib = get("reach.prompt.lib", []);
  const saveD = () => put("reach.prompt", d);
  view().innerHTML = toolPage("prompt", `
    <section class="panel"><div class="tm-head"><h2>${esc(d.name || "New prompt")}</h2><div class="tm-bar"><input class="filter" id="pName" value="${esc(d.name || "")}" placeholder="Name it to save it"><button class="act primary" id="pSave" type="button">Save to library</button><button class="act sm" id="pClr" type="button">New prompt</button></div></div>
      <div id="appMsg" class="bb-msg"></div>
      <div class="p-form">${PB.map(([k, l, ph, n]) => `<label class="app-f">${esc(l)}<textarea class="filter" rows="${n}" data-k="${esc(k)}" placeholder="${esc(ph)}">${esc(d[k] || "")}</textarea></label>`).join("")}
      <label class="app-f">Worldview setting<select class="filter sel" id="pW"><option ${d.wv !== "OFF" ? "selected" : ""}>ON</option><option ${d.wv === "OFF" ? "selected" : ""}>OFF</option></select></label></div>
      <div class="tm-bar p-chk" id="pChk"></div></section>
    <section class="panel"><div class="tm-head"><div class="tm-sec">The prompt</div><div class="tm-bar"><button class="act primary" id="pCopy" type="button">Copy</button><button class="act" id="pOut" type="button">Save to outbox</button></div></div><pre class="app-pre" id="pText"></pre></section>
    <section class="panel"><div class="tm-sec">Engines side by side</div>
      <p class="small dim">Tick the engines to compare. Give each its prompt (the target model is set to that engine), then paste what it returns beside the others.</p>
      <div class="tm-bar" id="pEng">${ENGINES.map(e => `<label class="app-inline"><input type="checkbox" value="${e}" ${d.engines.includes(e) ? "checked" : ""}> ${e}</label>`).join("")}</div>
      <div class="p-cols" id="pCols"></div></section>
    <section class="panel"><div class="tm-sec">Library · ${lib.length}</div><div id="pLib"></div></section>`);
  const draw = () => {
    const t = promptText(d); $("#pText").textContent = t || "The Universal Prompt Framework page was not found, or its prompt block has changed.";
    $("#pChk").innerHTML = PB.slice(0, 6).map(([k, l]) => `<span class="flag ${(d[k] || "").trim() ? "ok" : "dim"}">${(d[k] || "").trim() ? "✓" : "○"} ${esc(l)}</span>`).join("") + `<span class="flag ok">Worldview ${d.wv !== "OFF" ? "on" : "off"}</span>`;
  };
  const cols = () => {
    $("#pCols").innerHTML = d.engines.length ? d.engines.map(e => { const r = (d.ret || {})[e] || ""; return `<div class="p-col"><div class="tm-head"><b>${esc(e)}</b><button class="act sm" data-cp="${esc(e)}" type="button">Copy its prompt</button></div>
      <details class="small"><summary>The prompt for ${esc(e)}</summary><pre class="app-pre">${esc(promptText({ ...d, "TARGET MODEL": e }) || "")}</pre></details>
      <label class="app-f small">What ${esc(e)} returned<textarea class="filter" rows="10" data-ret="${esc(e)}" placeholder="Paste ${esc(e)}'s engine-tuned prompt here">${esc(r)}</textarea></label><span class="small dim" data-wc="${esc(e)}">${r.trim() ? r.trim().split(/\s+/).length + " words" : ""}</span></div>`; }).join("") : `<div class="empty-state">Tick one or more engines above.</div>`;
    $$("[data-cp]").forEach(b => b.addEventListener("click", () => copy(promptText({ ...d, "TARGET MODEL": b.dataset.cp }) || "", b)));
    $$("[data-ret]").forEach(t => t.addEventListener("input", () => { d.ret = d.ret || {}; d.ret[t.dataset.ret] = t.value; saveD(); $(`[data-wc="${t.dataset.ret}"]`).textContent = t.value.trim() ? t.value.trim().split(/\s+/).length + " words" : ""; }));
  };
  const libDraw = () => {
    const L = get("reach.prompt.lib", []);
    $("#pLib").innerHTML = L.length ? `<div class="app-scroll"><table class="srctable data-table"><thead><tr><th>Name</th><th>Objective</th><th>Engines</th><th>Saved</th><th></th></tr></thead><tbody>${L.map((x, i) => `<tr><td><b>${esc(x.name)}</b></td><td class="small">${esc((x.d.OBJECTIVE || "").slice(0, 120))}</td><td class="small">${esc(Object.keys(x.d.ret || {}).filter(k => (x.d.ret[k] || "").trim()).join(", ") || "–")}</td><td class="nowrap small">${esc(x.saved)}</td><td class="nowrap"><button class="mini" data-load="${i}" type="button">Open</button> <button class="mini" data-lcopy="${i}" type="button">Copy</button> <button class="mini" data-ldel="${i}" type="button" title="Delete">×</button></td></tr>`).join("")}</tbody></table></div>` : `<div class="empty-state">Nothing saved yet. Name a prompt and press Save to library.</div>`;
    $$("[data-load]").forEach(b => b.addEventListener("click", () => { put("reach.prompt", JSON.parse(JSON.stringify(L[+b.dataset.load].d))); renderPrompt(); msg("Opened."); }));
    $$("[data-lcopy]").forEach(b => b.addEventListener("click", () => copy(promptText(L[+b.dataset.lcopy].d) || "", b)));
    $$("[data-ldel]").forEach(b => b.addEventListener("click", () => { const x = L[+b.dataset.ldel]; if (!confirm(`Delete “${x.name}” from the library?`)) return; L.splice(+b.dataset.ldel, 1); put("reach.prompt.lib", L); libDraw(); }));
  };
  $$("textarea[data-k]", view()).forEach(t => t.addEventListener("input", () => { d[t.dataset.k] = t.value; saveD(); draw(); }));
  $("#pW").addEventListener("change", e => { d.wv = e.target.value; saveD(); draw(); cols(); });
  $("#pName").addEventListener("input", e => { d.name = e.target.value; saveD(); });
  $$("#pEng input").forEach(c => c.addEventListener("change", () => { d.engines = $$("#pEng input").filter(x => x.checked).map(x => x.value); saveD(); cols(); }));
  $("#pSave").addEventListener("click", () => {
    const name = (d.name || "").trim(); if (!name) { msg("Give the prompt a name first.", true); $("#pName").focus(); return; }
    const L = get("reach.prompt.lib", []), i = L.findIndex(x => x.name.toLowerCase() === name.toLowerCase());
    const entry = { name, d: JSON.parse(JSON.stringify(d)), saved: iso(new Date()) };
    if (i >= 0) { if (!confirm(`Replace “${L[i].name}” in the library?`)) return; L[i] = entry; } else L.unshift(entry);
    if (!put("reach.prompt.lib", L)) return msg("Browser storage is full: save to the outbox.", true);
    libDraw(); msg(`Saved “${name}” to the library.`);
  });
  $("#pClr").addEventListener("click", () => { if (Object.keys(d).some(k => PB.some(p => p[0] === k) && (d[k] || "").trim()) && !confirm("Start a new prompt? Save this one to the library first if you want to keep it.")) return; put("reach.prompt", { wv: "ON", engines: d.engines, ret: {} }); renderPrompt(); });
  $("#pCopy").addEventListener("click", e => copy($("#pText").textContent, e.target));
  $("#pOut").addEventListener("click", () => {
    const n = "Prompt " + ((d.name || d.OBJECTIVE || "").trim().slice(0, 50) || "draft");
    const vers = d.engines.map(e => `## ${e}\n\nPrompt given:\n\n\`\`\`text\n${promptText({ ...d, "TARGET MODEL": e })}\n\`\`\`\n\nWhat ${e} returned:\n\n${(d.ret || {})[e] ? "```text\n" + d.ret[e] + "\n```" : "Not pasted yet."}`).join("\n\n");
    outbox(n, [{ name: n + ".md", text: `# ${d.name || n}\n\n\`\`\`text\n${$("#pText").textContent}\n\`\`\`\n` + (vers ? `\n# Engine versions\n\n${vers}\n` : "") }]);
  });
  draw(); cols(); libDraw();
}

// ------------------------------------------------------------------ worldview

function lensOf(body) {
  const line = body.match(/^\s*[-*]?\s*\*\*Worldview lens:?\*\*:?\s*(.+)$/m); if (line) return line[1];
  const sec = body.match(/^## Worldview lens\s*\n([\s\S]*?)(?=^## |^\[\^|(?![\s\S]))/m); return sec ? sec[1].trim() : "";
}
// schema 15: which pages need a lens
const lensNeeded = p => ["draft", "verified", "disputed"].includes(p.status) && (["source-note", "framework", "technique", "perspective", "output"].includes(p.type) || (p.type === "entity" && /person/i.test(String(p.fm.entity_type || ""))));
function renderWorldview() {
  const { $, $$, esc, view, W, byTitle, pageLink, inlineMd, renderMarkdown } = H;
  const bcw = byTitle("Biblical Christian Worldview"), bf = byTitle("Bauer Framework");
  const ans = bcw ? (bcw.body.split(/^## /m).find(s => s.startsWith("Bauer's four questions")) || "") : "";
  const rows = [...ans.matchAll(/^\| ([^|\n]+) \| ([^|\n]+) \|$/gm)].filter(m => !/^(Question|---)/.test(m[1].trim()));
  const others = W.pages.filter(p => ["worldview", "religion"].includes(p.type)).map(p => ({ p, rows: [...p.body.matchAll(/^\| \*{0,2}((?:Who|What|Redemptive)[^|\n*]*)\*{0,2} \| ([^|\n]+) \|$/gm)] })).filter(x => x.p !== bcw && x.p !== bf && x.rows.length >= 4);
  const lens = W.pages.filter(p => p.type !== "meta").map(p => ({ p, t: lensOf(p.body) })).filter(x => x.t), types = [...new Set(lens.map(x => x.p.type))].sort();
  const missing = W.pages.filter(p => lensNeeded(p) && !lensOf(p.body)).sort((a, b) => a.type.localeCompare(b.type) || a.title.localeCompare(b.title));
  const mTypes = [...new Set(missing.map(p => p.type))];
  view().innerHTML = toolPage("worldview", `
    <section class="panel"><div class="tm-sec">Four questions ${bf ? "· " + pageLink(bf) : ""}</div><div class="app-scroll"><table class="srctable"><thead><tr><th>Question</th><th>Biblical Christian Worldview (Brian's)</th>${others.map(o => `<th>${pageLink(o.p)} (for information)</th>`).join("")}</tr></thead><tbody>
      ${rows.map((m, i) => `<tr><th>${inlineMd(m[1].trim())}</th><td>${inlineMd(m[2].trim())}</td>${others.map(o => `<td>${o.rows[i] ? inlineMd(o.rows[i][2].replace(/\[\^[^\]]+\]/g, "").trim()) : ""}</td>`).join("")}</tr>`).join("") || `<tr><td colspan="2">The table was not found on the page.</td></tr>`}</tbody></table></div>
      ${others.length ? "" : `<p class="small dim">No other worldview page is written yet.</p>`}</section>
    <section class="panel"><div class="tm-head"><div class="tm-sec">Missing a lens · ${missing.length}</div>${missing.length ? `<span class="small dim">${mTypes.map(t => `${esc(t)} ${missing.filter(p => p.type === t).length}`).join(" · ")}</span>` : ""}</div>
      ${missing.length ? `<p class="small dim">These pages need a Worldview lens (schema 15) and have none. Source notes need a lens line; the others a section before Related.</p><div class="wv-miss">${mTypes.map(t => `<div><div class="eyebrow">${esc(t)} · ${missing.filter(p => p.type === t).length}</div><ul class="plain">${missing.filter(p => p.type === t).map(p => `<li>${pageLink(p)} <span class="dim small">${esc(p.status)}</span></li>`).join("")}</ul></div>`).join("")}</div>` : `<div class="empty-state">Every page that needs a lens has one.</div>`}</section>
    <section class="panel"><div class="tm-sec">Every lens in the wiki · ${lens.length} pages</div><div class="tm-bar"><span class="chips" id="wT"><button class="chip on" data-t="">All</button>${types.map(t => `<button class="chip" data-t="${esc(t)}">${esc(t)}</button>`).join("")}</span> <input class="filter" id="wQ" type="search" placeholder="Filter the lenses" aria-label="Filter the lenses"></div><div id="wL"></div></section>`);
  let t = "", q = "";
  const draw = () => {
    const xs = lens.filter(x => (!t || x.p.type === t) && (!q || (x.p.title + " " + x.t).toLowerCase().includes(q))).sort((a, b) => a.p.title.localeCompare(b.p.title));
    $("#wL").innerHTML = xs.slice(0, 80).map(x => `<div class="lens-row"><div>${pageLink(x.p)} <span class="dim small">${esc(x.p.status)}</span></div><div class="md">${renderMarkdown(x.t.replace(/\[\^[^\]]+\]/g, ""), x.p).html}</div></div>`).join("") + (xs.length > 80 ? `<p class="dim">…and ${xs.length - 80} more; filter to see them.</p>` : "") || "<p>None match.</p>";
  };
  $$("#wT .chip").forEach(b => b.addEventListener("click", () => { $$("#wT .chip").forEach(x => x.classList.toggle("on", x === b)); t = b.dataset.t; draw(); }));
  $("#wQ").addEventListener("input", e => { q = e.target.value.trim().toLowerCase(); draw(); });
  draw();
}

// ------------------------------------------------------------------ NARINT (reads the outbox; the analysis is done in a conversation)

async function renderNarint() {
  const { $, $$, esc, view } = H;
  view().innerHTML = toolPage("narint", `<section class="panel" id="nBox"><p class="dim">Reading the NARINT workspace…</p></section><div id="appMsg" class="bb-msg"></div>`);
  let d; try { const r = await fetch("/api/narint"); d = await r.json(); if (!r.ok) throw new Error(d.error); } catch (e) { if ($("#nBox")) $("#nBox").textContent = "Could not read the workspace: " + e.message; return; }
  const box = $("#nBox"); if (!box) return;
  const ns = Array.isArray(d.narratives) ? d.narratives : (d.narratives && d.narratives.narratives) || [], items = d.items || [];
  if (!d.exists || !items.length && !ns.length) { box.innerHTML = `<div class="empty-state"><b>Nothing collected yet.</b><br>Say to Claude Code: <code>Run NARINT on these links: …</code> or add feeds to <code>~/REACH-outbox/narint/feeds.txt</code> and say <code>run the feeds</code>.</div>`; return; }
  const txt = v => v == null ? "" : typeof v === "object" ? Object.entries(v).map(([k, x]) => (Array.isArray(v) ? "" : k + ": ") + txt(x)).join("; ") : String(v);
  const safe = u => /^https?:\/\//i.test(String(u || "")) ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">open</a>` : "";
  const day = i => String(i.published || i.collected || "").slice(0, 10);
  const nid = n => n.id || n.title || n.name;
  const nTitle = id => { const n = ns.find(x => nid(x) === id); return n ? (n.title || n.name || id) : id; };
  const stance = i => { const w = i.worldview || {}; const c = String(w.conflict || "").trim(), a = String(w.agree || "").trim(), none = s => !s || /^not stated|^none/i.test(s); return !none(c) ? "conflict" : !none(a) ? "agree" : "none"; };
  const ids = [...new Set([...ns.map(nid), ...items.flatMap(i => (i.narratives || []).map(n => n.narrative_id))])].filter(Boolean);
  const days = items.map(day).filter(x => /^\d{4}-\d\d-\d\d$/.test(x)).sort();
  const F = { n: "", s: "", from: days[0] || "", to: days[days.length - 1] || "", q: "" };
  box.outerHTML = `<section class="panel"><div class="tm-sec">Filter</div><div class="tm-bar">
      <select class="filter sel" id="nN" aria-label="Narrative"><option value="">All narratives (${ids.length})</option>${ids.map(x => `<option value="${esc(x)}">${esc(nTitle(x))}</option>`).join("")}</select>
      <span class="chips" id="nS">${[["", "Any worldview stance"], ["conflict", "Conflicts with Brian's framework"], ["agree", "Agrees in part"], ["none", "Not stated"]].map(([k, l], i) => `<button class="chip ${i ? "" : "on"}" data-s="${k}" type="button">${l}</button>`).join("")}</span></div>
      <div class="tm-bar"><label class="app-inline">From <input class="filter" type="date" id="nFrom" value="${esc(F.from)}"></label><label class="app-inline">To <input class="filter" type="date" id="nTo" value="${esc(F.to)}"></label><input class="filter" id="nQ" type="search" placeholder="Words in titles, claims or readings"><span class="small dim" id="nCount"></span></div></section>
    <section class="panel"><div class="tm-sec">Narratives over time</div><div id="nTime"></div></section>
    <section class="panel"><div class="tm-sec">Narratives</div><div id="nNar"></div></section>
    <section class="panel"><div class="tm-sec">Items</div><div id="nItems"></div></section>`;
  const pick = () => items.filter(i => { const dd = day(i), nn = (i.narratives || []).map(n => n.narrative_id); return (!F.n || nn.includes(F.n)) && (!F.s || stance(i) === F.s) && (!F.from || !dd || dd >= F.from) && (!F.to || !dd || dd <= F.to) && (!F.q || JSON.stringify([i.title, i.narratives, i.worldview, i.perspective]).toLowerCase().includes(F.q)); });
  const draw = () => {
    const xs = pick(), show = F.n ? [F.n] : ids;
    $("#nCount").textContent = `${xs.length} of ${items.length} items`;
    // timeline: one row per narrative, a dot per day sized by items that day; momentum events from narratives.json
    const ds = xs.map(day).filter(x => /^\d{4}-\d\d-\d\d$/.test(x)), moms = ns.flatMap(n => (n.momentum || []).map(m => ({ id: nid(n), ...m }))).filter(m => /^\d{4}-\d\d-\d\d/.test(String(m.date || "")) && show.includes(m.id));
    const all = [...ds, ...moms.map(m => String(m.date).slice(0, 10))].filter(x => (!F.from || x >= F.from) && (!F.to || x <= F.to)).sort();
    if (!all.length) $("#nTime").innerHTML = `<div class="empty-state">No dated items in this view.</div>`;
    else {
      const t0 = Date.parse(all[0]), t1 = Date.parse(all[all.length - 1]), span = Math.max(864e5, t1 - t0), rows = show.filter(id => xs.some(i => (i.narratives || []).some(n => n.narrative_id === id)) || moms.some(m => m.id === id));
      const W2 = 900, L = 220, rh = 30, H2 = 34 + rows.length * rh, X = t => L + (Date.parse(t) - t0) / span * (W2 - L - 20);
      const svg = `<svg class="wb-svg n-time" viewBox="0 0 ${W2} ${H2}" width="100%" role="img" aria-label="Items per narrative over time">` + [0, .5, 1].map(f => { const t = new Date(t0 + span * f).toISOString().slice(0, 10); return `<text class="wb-tickl" x="${(L + f * (W2 - L - 20)).toFixed(1)}" y="14" text-anchor="middle">${t}</text>`; }).join("") +
        rows.map((id, r) => { const y = 34 + r * rh, per = {}; xs.filter(i => (i.narratives || []).some(n => n.narrative_id === id)).forEach(i => { const k = day(i); if (k) per[k] = (per[k] || 0) + 1; });
          return `<text class="wb-rowlab" x="${L - 10}" y="${y + 4}">${esc(nTitle(id).slice(0, 32))}</text><line class="wb-grid" x1="${L}" x2="${W2 - 20}" y1="${y}" y2="${y}"/>` + Object.entries(per).map(([k, n]) => `<circle cx="${X(k).toFixed(1)}" cy="${y}" r="${(3 + 3 * Math.sqrt(n)).toFixed(1)}" class="n-dot"><title>${k}: ${n} item${n === 1 ? "" : "s"}</title></circle>`).join("") +
            moms.filter(m => m.id === id).map(m => { const x = X(String(m.date).slice(0, 10)), up = m.direction !== "-"; return `<path d="M${x.toFixed(1)} ${y + (up ? -12 : 12)}l-5 ${up ? 7 : -7}h10z" class="${up ? "n-up" : "n-down"}"><title>${esc(String(m.date))}: ${esc(m.event || "")} (${up ? "growing" : "fading"})</title></path>`; }).join(""); }).join("") + `</svg>`;
      $("#nTime").innerHTML = svg + `<p class="small dim">Dots: items per day (bigger is more). Triangles: momentum events recorded for the narrative, up for growing, down for fading.</p>`;
    }
    $("#nNar").innerHTML = show.map(id => { const n = ns.find(x => nid(x) === id) || { id }, its = xs.filter(i => (i.narratives || []).some(k => k.narrative_id === id)); if (!its.length && F.n !== id && (F.s || F.q)) return ""; const ds2 = its.map(day).filter(Boolean).sort();
      return `<details class="lens-row"><summary><b>${esc(n.title || n.name || id)}</b> <span class="dim small">${its.length} item${its.length === 1 ? "" : "s"}${ds2.length ? ` · ${ds2[0]} to ${ds2[ds2.length - 1]}` : ""}${n.first_seen ? ` · first seen ${esc(n.first_seen)}` : ""}</span></summary>${n.summary ? `<p class="small">${esc(txt(n.summary))}</p>` : ""}${Object.entries(n).filter(([k]) => !["title", "name", "id", "summary", "momentum", "first_seen"].includes(k)).map(([k, v]) => `<p class="small"><b>${esc(k.replace(/_/g, " "))}:</b> ${esc(txt(v))}</p>`).join("")}${(n.momentum || []).length ? `<ul class="small">${n.momentum.map(m => `<li>${esc(String(m.date || ""))} ${m.direction === "-" ? "▼" : "▲"} ${esc(m.event || "")}</li>`).join("")}</ul>` : ""}</details>`; }).join("") || "<p>None match.</p>";
    $("#nItems").innerHTML = xs.length ? xs.sort((a, b) => day(b).localeCompare(day(a))).map(i => `<details class="lens-row n-item"><summary><b>${esc(txt(i.title))}</b> <span class="dim small">${esc(txt(i.outlet))} · ${esc(day(i))}</span> ${i.rating ? `<span class="rating">${esc((i.rating.reliability || "") + (i.rating.credibility || ""))}</span>` : ""} <span class="flag ${{ conflict: "bad", agree: "ok", none: "dim" }[stance(i)]}">${{ conflict: "conflicts", agree: "agrees in part", none: "stance not stated" }[stance(i)]}</span></summary>
      <div class="small">${(i.narratives || []).map(n => `<p><b>${esc(nTitle(n.narrative_id))}:</b> ${esc(n.claim || "")}${n.audience ? ` <span class="dim">· to ${esc(n.audience)}</span>` : ""}${n.channel ? ` <span class="dim">· via ${esc(n.channel)}</span>` : ""}</p>`).join("")}
        ${(i.quotes || []).length ? `<p><b>Quotes:</b> ${i.quotes.map(q => `“${esc(q.text)}”${q.where ? ` (${esc(q.where)})` : ""}`).join(" · ")}</p>` : ""}
        ${i.perspective ? `<p><b>Perspective (AI reading):</b> ${esc(txt(i.perspective))}</p>` : ""}
        ${i.worldview ? `<p><b>Worldview reading (AI):</b> ${esc(txt(i.worldview))}</p>` : ""}
        ${i.rating && i.rating.rationale ? `<p><b>Rating, proposed:</b> ${esc(i.rating.rationale)}</p>` : ""}
        <p>${safe(i.url || i.input)}</p></div></details>`).join("") : `<div class="empty-state">No items match.</div>`;
  };
  $("#nN").addEventListener("change", e => { F.n = e.target.value; draw(); });
  $$("#nS .chip").forEach(b => b.addEventListener("click", () => { $$("#nS .chip").forEach(x => x.classList.toggle("on", x === b)); F.s = b.dataset.s; draw(); }));
  $("#nFrom").addEventListener("change", e => { F.from = e.target.value; draw(); });
  $("#nTo").addEventListener("change", e => { F.to = e.target.value; draw(); });
  $("#nQ").addEventListener("input", e => { F.q = e.target.value.trim().toLowerCase(); draw(); });
  draw();
}

// ------------------------------------------------------------------ weekly deck ingest: which slides have pages

// "slide 12", "slides 12–14", "slides 3, 5 and 7"
function slidesIn(loc) {
  const out = new Set(), m = String(loc).match(/slides?\s+([\d\s,–—\-and&]+)/i); if (!m) return out;
  m[1].split(/\s*(?:,|and|&)\s*/).forEach(x => { const r = x.split(/[–—-]/).map(s => parseInt(s, 10)); if (r.length === 2 && r[0] && r[1] && r[1] >= r[0] && r[1] - r[0] < 80) for (let k = r[0]; k <= r[1]; k++) out.add(k); else if (r[0]) out.add(r[0]); });
  return out;
}
async function renderIngest() {
  const { $, $$, esc, view, W, pageLink } = H;
  const decks = W.pages.filter(p => p.type === "source-note" && /slides/i.test(String(p.fm.source_type || ""))).sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true }));
  const cur = get("reach.ingest", "") || (decks[0] && decks[0].path);
  view().innerHTML = toolPage("ingest", `<section class="panel"><div class="tm-head"><div class="tm-bar"><select class="filter sel" id="iDeck" aria-label="Deck">${decks.map(p => `<option value="${esc(p.path)}" ${p.path === cur ? "selected" : ""}>${esc(p.title.replace(/^Source - /, ""))}</option>`).join("")}</select></div><div class="tm-bar" id="iSay"></div></div>
    <div id="iSum" class="g-sum"></div><div id="iGrid" class="i-grid"><p class="dim">Counting slides…</p></div><div id="iPick"></div><div id="appMsg" class="bb-msg"></div></section>
    <section class="panel"><div class="tm-sec">All decks</div><div id="iAll"></div></section>`);
  $("#iDeck").addEventListener("change", e => { put("reach.ingest", e.target.value); renderIngest(); });
  // every slide cited, per deck, from every footnote in the wiki
  const cited = new Map();
  for (const p of W.pages) {
    if (p.type === "meta" || p.type === "source-note") continue;
    for (const line of p.body.match(/^\[\^[^\]]+\]:.*$/gm) || []) for (const m of line.matchAll(/\[\[([^\]|]+)(?:\\?\|[^\]]*)?\]\]([^\[;]*)/g)) {
      const deck = decks.find(dk => dk.title.toLowerCase() === m[1].trim().toLowerCase()); if (!deck) continue;
      if (!cited.has(deck.path)) cited.set(deck.path, new Map());
      slidesIn(m[2]).forEach(n => { const c = cited.get(deck.path); if (!c.has(n)) c.set(n, new Set()); c.get(n).add(p); });
    }
  }
  const deck = W.byPath ? W.byPath.get(cur) : decks.find(p => p.path === cur);
  $("#iAll").innerHTML = `<div class="app-scroll"><table class="srctable data-table"><thead><tr><th>Deck</th><th>Slides cited</th><th>Pages citing it</th></tr></thead><tbody>${decks.map(p => { const c = cited.get(p.path) || new Map(); return `<tr><td><a href="#" data-deck="${esc(p.path)}">${esc(p.title.replace(/^Source - /, ""))}</a></td><td>${c.size}</td><td>${new Set([...c.values()].flatMap(s => [...s])).size}</td></tr>`; }).join("")}</tbody></table></div>`;
  $$("[data-deck]").forEach(a => a.addEventListener("click", e => { e.preventDefault(); put("reach.ingest", a.dataset.deck); renderIngest(); }));
  if (!deck) { $("#iGrid").innerHTML = `<div class="empty-state">No slide decks in the wiki yet.</div>`; return; }
  const cls = (deck.title.match(/\b(Class|Module)\s+(\d+)/i) || []);
  $("#iSay").innerHTML = `${pageLink(deck, "Source note")}${cls[0] ? `<span class="app-say"><code>Ingest ${esc(cls[1].toLowerCase())} ${cls[2]}</code><button class="mini" type="button" id="iCopy">Copy</button></span>` : ""}`;
  if ($("#iCopy")) $("#iCopy").addEventListener("click", e => copy(`Ingest ${cls[1].toLowerCase()} ${cls[2]}`, e.target));
  let total = 0;
  try { total = deck.fm.original_file ? await H.pdfPages(String(deck.fm.original_file)) : 0; } catch (e) { total = 0; }
  if (!$("#iGrid")) return;
  const c = cited.get(deck.path) || new Map(); if (!total) total = Math.max(0, ...c.keys());
  const n = [...Array(total)].map((_, i) => i + 1), done = n.filter(k => c.has(k)).length;
  $("#iSum").innerHTML = `<span class="flag ok">${done} slides cited</span> <span class="flag dim">${total - done} not cited</span> <span class="flag dim">${total} slides${deck.fm.original_file ? "" : " (counted from citations: no original file)"}</span> <span class="small dim">${Math.round(done / Math.max(1, total) * 100)}% covered</span>`;
  $("#iGrid").innerHTML = n.map(k => `<button type="button" class="i-sl ${c.has(k) ? "on" : ""}" data-s="${k}" title="Slide ${k}: ${c.has(k) ? c.get(k).size + " page" + (c.get(k).size === 1 ? "" : "s") : "not cited"}">${k}${c.has(k) ? `<i>${c.get(k).size}</i>` : ""}</button>`).join("") || `<div class="empty-state">The slide count could not be read.</div>`;
  $$(".i-sl").forEach(b => b.addEventListener("click", () => { $$(".i-sl.sel").forEach(x => x.classList.remove("sel")); b.classList.add("sel"); const k = +b.dataset.s, ps = c.has(k) ? [...c.get(k)] : []; $("#iPick").innerHTML = `<div class="tm-sec">Slide ${k}</div>${ps.length ? `<ul class="plain">${ps.map(p => `<li>${pageLink(p)} <span class="dim small">${esc(p.status)}</span></li>`).join("")}</ul>` : `<p class="small dim">No wiki page cites this slide yet.</p>`}`; }));
}
