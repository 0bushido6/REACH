/* REACH site: reads the vault through the local server (site/server.py) and shows it.
   Everything shown comes from the vault files as they are right now. */
import { videoId } from "./youtube.js";
import { initApps, renderGrid, toolGallery } from "./apps.js";
import { initGuide, toolPage, GUIDES } from "./guide.js";
import { glyph, TRACK } from "./glyphs.js";
"use strict";

// ------------------------------------------------------------------ constants

const TYPES = {
  "term": ["Term", "#8fd3ff"],
  "concept": ["Concept", "#4f86c6"],
  "framework": ["Framework", "#ffb347"],
  "technique": ["Technique", "#f0c674"],
  "entity": ["Entity", "#e58a6f"],
  "source-note": ["Source note", "#9fb3c4"],
  "course-hub": ["Course", "#cfe3f2"],
  "prompt": ["Prompt", "#b99be8"],
  "workflow": ["Workflow", "#b99be8"],
  "guide": ["Guide", "#b99be8"],
  "output": ["Output", "#d6c27a"],
  "perspective": ["Perspective", "#e8a0c8"],
  "worldview": ["Worldview", "#9ad1a6"],
  "religion": ["Religion", "#9ad1a6"],
  "meta": ["Meta", "#5b7a99"]
};
const META_TYPES = ["schema", "ontology", "index", "log", "protocol", "handoff", "evaluation", "design"];
const RELS = [
  ["is_a", "is a", "#8fd3ff"],
  ["part_of", "part of", "#4f86c6"],
  ["example_of", "example of", "#e58a6f"],
  ["supports", "supports", "#7fc8a0"],
  ["contradicts", "contradicts", "#e0735b"],
  ["uses", "uses", "#ffb347"],
  ["precedes", "precedes", "#f0c674"],
  ["defined_in", "defined in", "#9fb3c4"],
  ["contrasts_with", "contrasts with", "#b99be8"],
  ["applies_to", "applies to", "#6fc3c9"],
  ["hub", "hub", "#cfe3f2"]
];
const REL = Object.fromEntries(RELS.map(r => [r[0], { label: r[1], color: r[2] }]));
const STOP = new Set("a an and are as at be been but by for from has have in into is it its of on or that the their this to was were which with not can may also than then they these those such".split(" "));

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const norm = s => String(s == null ? "" : s).trim().toLowerCase();
const enc = s => encodeURIComponent(s);
const vaultUrl = rel => "/vault/" + rel.split("/").map(encodeURIComponent).join("/");
const list = v => Array.isArray(v) ? v.filter(x => x != null && x !== "") : (v == null || v === "" ? [] : [v]);

// ------------------------------------------------------------------ wiki data

const W = { pages: [], byPath: new Map(), key: new Map(), files: [], fileKey: new Map(), version: null, inTyped: new Map(), inLinks: new Map(), loadedAt: null };

function typeOf(p) {
  const t = p.fm.type;
  if (!t || META_TYPES.includes(t)) return "meta";
  return t;
}

function linkTargets(s) {
  const out = [];
  String(s || "").replace(/\[\[([^\]]+?)\]\]/g, (m, inner) => { out.push(inner.replace(/\\\|/g, "|")); return m; });
  return out;
}

function splitLink(inner) {
  let [target, alias] = inner.split("|");
  let anchor = "";
  const h = target.indexOf("#");
  if (h >= 0) { anchor = target.slice(h + 1); target = target.slice(0, h); }
  return { target: target.trim(), anchor: anchor.trim(), alias: alias ? alias.trim() : "" };
}

function resolve(target) {
  const k = norm(target);
  if (!k) return null;
  // exact capitalization first, as Obsidian does ("schema" the rulebook vs "Schema" the term)
  const ex = W.exact.get(String(target).trim().split("/").pop().replace(/\.md$/, ""));
  if (ex) return { page: ex };
  const base = k.split("/").pop();
  const page = W.key.get(k) || W.key.get(base) || W.key.get(base.replace(/\.md$/, ""));
  if (page) return { page };
  const file = W.fileKey.get(k) || W.fileKey.get(base);
  if (file) return { file };
  return null;
}

function stripMd(s) {
  return String(s || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/^\[\^[^\]]+\]:.*$/gm, " ")
    .replace(/\[\^[^\]]+\]/g, "")
    .replace(/!?\[\[([^\]]+?)\]\]/g, (m, i) => { const l = splitLink(i.replace(/\\\|/g, "|")); return l.alias || l.target; })
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^>\s*\[![^\]]+\][^\n]*$/gm, " ")
    .replace(/[*_`#>|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function snippetOf(body) {
  const lines = String(body || "").split(/\r?\n/);
  for (const raw of lines) {
    const l = raw.trim();
    if (!l || /^(#|\||>|-{3,}|\[\^|!\[|```|<)/.test(l)) continue;
    const t = stripMd(l.replace(/^[-*]\s+|^\d+\.\s+/, ""));
    if (t.length > 20) return t.length > 240 ? t.slice(0, 237).replace(/\s\S*$/, "") + "…" : t;
  }
  return "";
}

function indexWiki(data) {
  W.version = data.version;
  W.vault = data.vault || "";
  W.files = data.files;
  W.fileKey = new Map();
  for (const f of data.files) {
    const base = f.split("/").pop();
    W.fileKey.set(norm(f), f);
    W.fileKey.set(norm(base), f);
    if (/\.md$/i.test(base)) W.fileKey.set(norm(base.replace(/\.md$/i, "")), f);
  }
  W.pages = data.pages.map(p => {
    const fm = p.fm || {};
    const page = {
      path: p.path, name: p.name, folder: p.folder, sha: p.sha || "", fm, body: p.body || "",
      title: fm.title || p.name, aliases: list(fm.aliases).map(String),
      status: fm.status || "unknown", courses: list(fm.courses).map(String)
    };
    page.type = typeOf(page);
    page.text = stripMd(page.body);
    page.snippet = snippetOf(page.body);
    page.rating = page.type === "source-note" && fm.reliability ? `${fm.reliability}${fm.credibility || ""}` : "";
    return page;
  });
  W.byPath = new Map(W.pages.map(p => [p.path, p]));
  W.key = new Map(); W.exact = new Map();
  for (const p of W.pages) W.exact.set(p.name, p);
  for (const p of W.pages) { if (!W.key.has(norm(p.name)) || p.type !== "meta") W.key.set(norm(p.name), p); }
  for (const p of W.pages) { if (!W.key.has(norm(p.title))) W.key.set(norm(p.title), p); }
  for (const p of W.pages) for (const a of p.aliases) if (!W.key.has(norm(a))) W.key.set(norm(a), p);

  // typed relationships and links
  W.inTyped = new Map(); W.inLinks = new Map();
  const push = (m, k, v) => { if (!m.has(k)) m.set(k, []); m.get(k).push(v); };
  for (const p of W.pages) {
    p.out = [];
    for (const [rel] of RELS) {
      for (const v of list(p.fm[rel])) {
        for (const inner of linkTargets(v)) {
          const r = resolve(splitLink(inner).target);
          if (r && r.page && r.page !== p) { p.out.push({ rel, page: r.page }); push(W.inTyped, r.page.path, { rel, page: p }); }
        }
      }
    }
    const cites = new Set(), mentions = new Set();
    const noteLines = (p.body.match(/^\[\^[^\]]+\]:.*$/gm) || []).join("\n");
    for (const inner of linkTargets(noteLines)) { const r = resolve(splitLink(inner).target); if (r && r.page && r.page !== p) cites.add(r.page); }
    for (const inner of linkTargets(p.body.replace(/^\[\^[^\]]+\]:.*$/gm, ""))) {
      const r = resolve(splitLink(inner).target);
      if (r && r.page && r.page !== p && !cites.has(r.page)) mentions.add(r.page);
    }
    p.cites = [...cites]; p.mentions = [...mentions].filter(x => x.type !== "meta");
    if (p.type !== "meta") for (const t of p.mentions) push(W.inLinks, t.path, p);
  }
  W.loadedAt = new Date();
}

async function loadWiki() {
  const r = await fetch("/api/wiki", { cache: "no-store" });
  if (!r.ok) throw new Error("The REACH server did not answer.");
  indexWiki(await r.json());
}

// ------------------------------------------------------------------ markdown

function linkHtml(inner, embed) {
  const l = splitLink(inner);
  const r = resolve(l.target);
  const label = esc(l.alias || (l.anchor && !l.target ? l.anchor : l.target.split("/").pop().replace(/\.md$/, "")));
  if (r && r.page) {
    const p = r.page;
    const href = `#/p/${enc(p.path)}${l.anchor ? "~" + enc(l.anchor) : ""}`;
    return `<a class="wl" href="${href}" style="--tc:${TYPES[p.type] ? TYPES[p.type][1] : "#8fd3ff"}" title="${esc(p.title)} · ${esc((TYPES[p.type] || ["Page"])[0])}">${label}</a>`;
  }
  if (r && r.file) {
    const pg = (l.anchor.match(/page=(\d+)/) || [])[1] || "";
    if (embed && /\.(png|jpe?g|gif|svg|webp)$/i.test(r.file)) return `<img class="embed" src="${vaultUrl(r.file)}" alt="${label}">`;
    return `<a class="wl file" href="#" data-file="${esc(r.file)}" data-page="${pg}" title="Open the original file">${label}${pg ? ` <span class="pgref">p.${pg}</span>` : ""}</a>`;
  }
  if (!l.target && l.anchor) return `<a class="wl" href="#" data-anchor="${esc(l.anchor)}">${label}</a>`;
  return `<span class="wl missing" title="No page with this name in the wiki yet">${label}</span>`;
}

function renderMarkdown(body, page) {
  let src = String(body || "").replace(/\r\n/g, "\n");
  if (page) src = src.replace(/^\s*#\s+(.+)\n/, (m, t) => norm(t) === norm(page.title) || norm(t) === norm(page.name) ? "" : m);
  const notes = new Map();
  src = src.replace(/^\[\^([^\]]+)\]:[ \t]*(.*)$/gm, (m, id, txt) => { notes.set(id, txt); return ""; });
  const stash = [];
  src = src.replace(/```[\s\S]*?```|`[^`\n]+`/g, m => { stash.push(m); return `\u0000${stash.length - 1}\u0000`; });
  src = src.replace(/(!?)\[\[([^\]]+?)\]\]/g, (m, bang, inner) => linkHtml(inner.replace(/\\\|/g, "|"), !!bang));
  src = src.replace(/\[\^([^\]]+)\]/g, (m, id) => `<sup class="fn"><a href="#" data-fn="${esc(id)}" data-note="${esc(notes.get(id) || "")}">${esc(id)}</a></sup>`);
  src = src.replace(/\u0000(\d+)\u0000/g, (m, i) => stash[+i]);
  const html = window.marked.parse(src, { gfm: true, breaks: false });
  return { html, notes };
}

function inlineMd(s) {
  let src = String(s || "");
  src = src.replace(/(!?)\[\[([^\]]+?)\]\]/g, (m, bang, inner) => linkHtml(inner.replace(/\\\|/g, "|"), false));
  src = src.replace(/\(([A-F][1-6])\)/g, '<span class="rating">$1</span>');
  return window.marked.parseInline(src);
}

function slug(s) { return norm(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }

function enhance(root) {
  // callouts: > [!judgment] Brian's judgment
  $$("blockquote", root).forEach(bq => {
    const first = bq.firstElementChild;
    if (!first || first.tagName !== "P") return;
    const m = first.innerHTML.match(/^\s*\[!([\w-]+)\][+-]?[ \t]*([^\n<]*)(\n|<br>)?/);
    if (!m) return;
    const kind = m[1].toLowerCase();
    const title = m[2].trim() || { judgment: "Judgment", assumption: "Assumption", note: "Note" }[kind] || kind;
    first.innerHTML = first.innerHTML.slice(m[0].length);
    if (!first.textContent.trim() && !first.querySelector("img")) first.remove();
    const div = document.createElement("div");
    div.className = `callout ${kind}`;
    div.innerHTML = `<div class="c-title">${esc(title)}</div>`;
    while (bq.firstChild) div.appendChild(bq.firstChild);
    bq.replaceWith(div);
  });
  $$("h1,h2,h3,h4", root).forEach(h => { if (!h.id) h.id = "h-" + slug(h.textContent); });
  $$("table", root).forEach(t => { if (!t.parentElement.classList.contains("tablewrap")) { const w = document.createElement("div"); w.className = "tablewrap"; t.replaceWith(w); w.appendChild(t); } });
}

// ------------------------------------------------------------------ badges

function statusBadge(s) {
  const cls = { draft: "b-draft", verified: "b-verified", disputed: "b-disputed", archived: "b-course" }[s] || "b-course";
  return `<span class="badge ${cls}" title="${esc(statusHelp(s))}">${esc(cap(s))}</span>`;
}
function statusHelp(s) {
  return { draft: "Written or changed by the AI; Brian has not verified it yet", verified: "Brian has checked this page", disputed: "Contains an unresolved contradiction; do not rely on the contested claim", archived: "Rejected draft" }[s] || "";
}
function dot(s) { return `<span class="sdot s-${esc(s)}" title="${esc(s)}: ${esc(statusHelp(s))}"></span>`; }
function typeBadge(t) { const [l] = TYPES[t] || ["Page"]; return `<span class="badge b-type">${esc(l)}</span>`; }
// one line-icon set (Lucide shapes), drawn in the current text color
const ICONS = {
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>', down: '<path d="m6 9 6 6 6-6"/>', up: '<path d="m18 15-6-6-6 6"/>',
  left: '<path d="m15 18-6-6 6-6"/>', right: '<path d="m9 18 6-6-6-6"/>', arrowR: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>', arrowD: '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>', help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
  play: '<path d="M6 4v16l14-8Z"/>', map: '<path d="M14.1 4.4 9.9 2.3a2 2 0 0 0-1.8 0L3.6 4.6A1 1 0 0 0 3 5.5v14a1 1 0 0 0 1.4.9l3.7-1.8a2 2 0 0 1 1.8 0l4.2 2.1a2 2 0 0 0 1.8 0l4.5-2.3a1 1 0 0 0 .6-.9v-14a1 1 0 0 0-1.4-.9l-3.7 1.8a2 2 0 0 1-1.8 0Z"/><path d="M15 5.8v15M9 3.2v15"/>',
  ext: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>', history: '<path d="M3 12a9 9 0 1 0 9-9 9.8 9.8 0 0 0-6.7 2.7L3 8"/><path d="M3 3v5h5M12 7v5l4 2"/>',
  expand: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>', shrink: '<path d="m14 10 7-7M20 10h-6V4M3 21l7-7M4 14h6v6"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>',
  check: '<path d="M20 6 9 17l-5-5"/>', alert: '<path d="m21.7 18-8-14a2 2 0 0 0-3.4 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3Z"/><path d="M12 9v4M12 17h.01"/>',
  xc: '<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6M9 9l6 6"/>', download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>', layers: '<path d="m12 2 10 5-10 5L2 7Z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>'
};
function icon(n, size = 16) { return `<svg class="ico" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${ICONS[n] || ""}</svg>`; }
// dates read as 30 Nov 2026 (the vault keeps 2026-11-30)
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function fmtDate(v) {
  const t = String(v == null ? "" : v).trim(); let m;
  if ((m = t.match(/^(\d{4})-(\d{2})-(\d{2})/)) && MONTHS[m[2] - 1]) return `${+m[3]} ${MONTHS[m[2] - 1]} ${m[1]}`;
  if ((m = t.match(/^(\d{4})-(\d{2})$/)) && MONTHS[m[2] - 1]) return `${MONTHS[m[2] - 1]} ${m[1]}`;
  if ((m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)) && MONTHS[m[1] - 1]) return `${+m[2]} ${MONTHS[m[1] - 1]} ${m[3]}`;
  return t;
}
const cap = t => t ? t[0].toUpperCase() + t.slice(1) : "";
function stat(s) { return `<span class="stx s-${esc(s)}" title="${esc(statusHelp(s))}"><i></i>${esc(cap(s))}</span>`; }
function courseBadges(cs) { return cs.map(c => `<span class="badge b-course">${esc(c)}</span>`).join(" "); }
function pageLink(p, label) { return `<a class="wl" href="#/p/${enc(p.path)}" style="--tc:${(TYPES[p.type] || [0, "#8fd3ff"])[1]}">${esc(label || p.title)}</a>`; }

// ------------------------------------------------------------------ router

const view = () => $("#view");
let APPS = {};
let currentRoute = "";

initGuide({ esc, byTitle: t => byTitle(t), pageLink: (p, l) => pageLink(p, l) });
APPS = initApps({ pdfPages: async rel => (await getPdf(rel)).doc.numPages, get W() { return W; }, $, $$, esc, view, notFound, pageLink, inlineMd, renderMarkdown, byTitle: t => byTitle(t), pickMethod: k => { WB.method = k; WB.step = "method"; wbSave(); }, addEvidence: list => { const rows = (Array.isArray(WB.data.evidence) ? WB.data.evidence : []).filter(r => r.some(c => String(c).trim())); list.forEach(x => rows.push(["E" + (rows.length + 1), x.fact, x.source, x.int || "", "", x.rating || ""])); WB.data.evidence = rows; wbSave(); return list.length; } });

function route() {
  const h = decodeURIComponent(location.hash.replace(/^#\/?/, "")) || "about";
  return h;
}

function setActive(tab) {
  $$(".nav a").forEach(a => a.classList.toggle("active", a.dataset.tab === tab));
}

function render(keepScroll) {
  const r = route();
  if (!r.startsWith("map")) { document.body.classList.remove("map-max", "map-3d", "route-map"); cancelAnimationFrame(MAP.cardRaf); if (M3) { M3.dispose(); M3 = null; } mapTourStop(); clearInterval(MAP.lapse); }
  const y = window.scrollY;
  currentRoute = r;
  closeSearch();
  if (r.startsWith("p/")) {
    const [path, anchor] = r.slice(2).split("~");
    const p = W.byPath.get(path);
    if (!p) { view().innerHTML = notFound(path); setActive(""); return; }
    setActive(tabFor(p));
    renderPage(p);
    if (keepScroll) window.scrollTo(0, y);
    else if (anchor) scrollToHeading(anchor); else window.scrollTo(0, 0);
    return;
  }
  const tab = r.split("/")[0], sub = r.slice(tab.length + 1);
  const fn = { about: renderAbout, usage: renderUsage, schema: renderSchema, terms: renderTerms, concepts: renderConcepts, library: renderLibrary, map: renderMap, brief: sub => location.replace("#/workbench/slides" + (sub ? "/" + enc(sub) : "")), workbench: renderWorkbench, verify: renderVerify, ...APPS }[tab];
  setActive(fn ? tab : "");
  if (fn) fn(sub); else view().innerHTML = notFound(r);
  if (keepScroll) window.scrollTo(0, y); else window.scrollTo(0, 0);
}

function tabFor(p) {
  if (p.type === "term") return "terms";
  if (["concept", "framework", "technique"].includes(p.type)) return "concepts";
  if (p.type === "entity" && norm(p.fm.entity_type) === "case") return "concepts";
  if (p.type === "meta") return "schema";
  return "library";
}

function scrollToHeading(anchor) {
  const el = document.getElementById("h-" + slug(anchor));
  if (el) { el.scrollIntoView({ block: "start" }); window.scrollBy(0, -84); el.classList.add("flash"); }
}

function notFound(what) {
  return `<section class="panel"><div class="eyebrow">Not found</div><h1>No page here</h1><p>There is no page at <code>${esc(what)}</code>. It may have been renamed or archived.</p><p><a href="#/about">Back to About</a></p></section>`;
}

// ------------------------------------------------------------------ tab: About

function byType(t) { return W.pages.filter(p => p.type === t); }
function sortTitle(a, b) { return a.title.localeCompare(b.title, undefined, { sensitivity: "base" }); }

function findGuide(title) { return W.pages.find(p => norm(p.title) === norm(title)); }

function renderAbout() {
  const content = W.pages.filter(p => p.type !== "meta");
  const count = s => content.filter(p => p.status === s).length;
  const ver = count("verified"), dr = count("draft"), dis = count("disputed");
  const cases = byType("entity").filter(p => norm(p.fm.entity_type) === "case").length;
  const stats = [
    ["Terms", byType("term").length, "#/terms"],
    ["Concepts", byType("concept").length, "#/concepts"],
    ["Frameworks", byType("framework").length, "#/concepts"],
    ["Techniques", byType("technique").length, "#/concepts"],
    ["Cases", cases, "#/concepts"],
    ["Sources", byType("source-note").length, "#/library/sources"],
    ["Prompts", byType("prompt").length, "#/library/prompts"],
    ["All pages", content.length, "#/library"]
  ];
  const courses = byType("course-hub").sort(sortTitle);
  const recent = content.slice().sort((a, b) => String(b.fm.updated || "").localeCompare(String(a.fm.updated || "")) || sortTitle(a, b)).slice(0, 10);
  const about = findGuide("About REACH");
  const aboutHtml = about ? renderMarkdown(about.body, about) : null;
  const pct = content.length ? Math.round(ver / content.length * 100) : 0;
  view().innerHTML = `
    <section class="hero">
      <div class="eyebrow"><i class="hero-dot"></i>Repository of Evidence, Analysis, Concepts and Human judgment</div>
      <h1>What is REACH?</h1>
      <p class="lede">A personal intelligence wiki. The AI drafts pages from Brian's sources, and Brian verifies each one before it counts.</p>
      <div class="hero-acts"><a class="act primary" href="#/map">${icon("map")} Open the map</a><a class="act" href="#/concepts">Browse concepts</a><a class="act ghost" href="#/verify">${icon("check")} Verify drafts</a></div>
    </section>
    <section class="statstrip">
      <div class="stats">${stats.map(([l, n, h]) => `<a class="stat" href="${h}"><b>${n}</b><span>${l}</span></a>`).join("")}</div>
      <div class="verify-bar" title="${ver} verified, ${dr} draft, ${dis} disputed">
        <span class="vb-v" style="width:${content.length ? ver / content.length * 100 : 0}%"></span><span class="vb-d" style="width:${content.length ? dr / content.length * 100 : 0}%"></span><span class="vb-x" style="width:${content.length ? dis / content.length * 100 : 0}%"></span>
      </div>
      <div class="vb-legend">${dot("verified")} ${ver} verified (${pct}%) &nbsp; ${dot("draft")} ${dr} draft &nbsp; ${dot("disputed")} ${dis} disputed <span class="live">Live from the vault · ${W.loadedAt.toLocaleTimeString()}</span></div>
    </section>
    <div class="grid2">
      <section class="panel md" id="aboutBody">${aboutHtml ? aboutHtml.html : `<p>The page <b>About REACH</b> is not in the vault yet.</p>`}
        ${about ? `<p class="pagefoot">From ${pageLink(about)} ${statusBadge(about.status)}</p>` : ""}</section>
      <div class="rail">
        <section class="panel"><div class="eyebrow">Courses</div>
          ${courses.length ? `<ul class="plain">${courses.map(c => `<li>${dot(c.status)} ${pageLink(c)} <span class="dim">${esc(c.fm.semester || "")}</span></li>`).join("")}</ul>` : `<p class="dim">No course hubs yet.</p>`}
        </section>
        <section class="panel"><div class="eyebrow">Recently updated</div>
          <ul class="plain">${recent.map(p => `<li>${dot(p.status)} ${pageLink(p)} <span class="dim">${esc(fmtDate(p.fm.updated))}</span></li>`).join("")}</ul>
        </section>
        <section class="panel"><div class="eyebrow">Reading the badges</div>
          <ul class="legend">
            <li>${statusBadge("verified")} Brian has checked the page</li>
            <li>${statusBadge("draft")} written by the AI, not yet verified</li>
            <li>${statusBadge("disputed")} an unresolved contradiction</li>
            <li><span class="rating">B2</span> a source's Admiralty rating</li>
            <li><sup class="fn"><a>1</a></sup> a citation: click it to see the source</li>
          </ul>
          <div class="callout judgment"><div class="c-title">Brian's judgment</div>A labeled judgment, Brian's own.</div>
          <div class="callout assumption"><div class="c-title">Assumption</div>Something taken as given, labeled.</div>
        </section>
      </div>
    </div>`;
  if (aboutHtml) { enhance($("#aboutBody")); wireCitations($("#aboutBody"), about, aboutHtml.notes); const h = $("#aboutBody h2"); if (h && /^what is reach\??$/i.test(h.textContent.trim())) h.classList.add("dup-title"); }
}

// ------------------------------------------------------------------ tab: Usage

function renderUsage() {
  const g = findGuide("Using REACH with an LLM");
  const r = g ? renderMarkdown(g.body, g) : null;
  const flows = byType("workflow").sort(sortTitle), guides = byType("guide").filter(p => p !== g && norm(p.title) !== "about reach").sort(sortTitle);
  view().innerHTML = `
    <div class="grid2">
      <section class="panel md" id="usageBody">
        <div class="eyebrow">Usage</div>
        ${g ? `<h1>${esc(g.title)}</h1><p class="meta">${statusBadge(g.status)} ${typeBadge(g.type)}</p>
          ${(() => { const parts = (g.body.match(/^# (Part [^\n]+)$/gm) || []).map(h => h.slice(2)); return parts.length ? `<div class="subtabs">${parts.map(t => `<a href="#" class="wl" data-anchor="${esc(t)}">${esc(t)}</a>`).join("")}</div>` : ""; })()}
          ${r.html}` : `<h1>Usage</h1><p>The page <b>Using REACH with an LLM</b> is not in the vault yet.</p>`}
      </section>
      <div class="rail">
        <section class="panel"><div class="eyebrow">Workflows</div>
          <ul class="plain">${flows.map(p => `<li>${dot(p.status)} ${pageLink(p)}<div class="dim small">${esc(p.fm.use_case || p.snippet)}</div></li>`).join("")}</ul></section>
        <section class="panel"><div class="eyebrow">Guides</div>
          <ul class="plain">${guides.map(p => `<li>${dot(p.status)} ${pageLink(p)}<div class="dim small">${esc(p.fm.use_case || p.snippet)}</div></li>`).join("")}</ul></section>
      </div>
    </div>`;
  if (r) { enhance($("#usageBody")); wireCitations($("#usageBody"), g, r.notes); }
}

// ------------------------------------------------------------------ tab: Schema

function renderSchema(sub) {
  const which = sub === "ontology" ? "ontology" : sub === "short" ? "schema-core" : "schema";
  const p = W.pages.find(x => x.path === `00-meta/${which}.md`);
  if (!p) { view().innerHTML = notFound(`00-meta/${which}.md`); return; }
  const r = renderMarkdown(p.body, p);
  view().innerHTML = `
    <div class="subtabs"><a href="#/schema" class="${which === "schema" ? "on" : ""}">Full version</a><a href="#/schema/short" class="${which === "schema-core" ? "on" : ""}">Short version</a><a href="#/schema/ontology" class="${which === "ontology" ? "on" : ""}">Ontology: the ten relationships</a></div>
    <div class="doc-layout">
      <nav class="panel toc" id="toc"></nav>
      <section class="panel md" id="schemaBody">
        <div class="eyebrow">${which === "schema" ? "The rulebook" : which === "schema-core" ? "What the AI reads every session" : "How pages connect"} · version ${esc(p.fm.version || "")}</div>
        <h1>${esc(p.title)}</h1>
        ${which === "ontology" ? `<div class="rel-legend">${RELS.slice(0, 10).map(([k, l, c]) => `<span><i style="background:${c}"></i>${esc(l)}</span>`).join("")}</div>` : ""}
        ${r.html}
        <p class="pagefoot">${esc(p.path)} · updated ${esc(fmtDate(p.fm.updated))}</p>
      </section>
    </div>`;
  const body = $("#schemaBody");
  enhance(body);
  $("#toc").innerHTML = `<div class="eyebrow">Sections</div>` + $$("h2", body).map(h => `<a href="#" data-h="${h.id}">${esc(h.textContent)}</a>`).join("");
  $$("#toc a").forEach(a => a.addEventListener("click", e => { e.preventDefault(); const el = document.getElementById(a.dataset.h); el.scrollIntoView({ block: "start" }); window.scrollBy(0, -84); }));
}

// ------------------------------------------------------------------ tab: Terms

function renderTerms() {
  const terms = byType("term").sort(sortTitle);
  const letterOf = p => { const c = p.title.trim()[0].toUpperCase(); return /[A-Z]/.test(c) ? c : "#"; };
  const groups = new Map();
  terms.forEach(p => { const L = letterOf(p); if (!groups.has(L)) groups.set(L, []); groups.get(L).push(p); });
  const letters = "#ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
  const courses = [...new Set(terms.flatMap(p => p.courses))].sort();
  view().innerHTML = `
    <section class="panel">
      <div class="eyebrow">Terms · ${terms.length}</div>
      <h1>Terms A–Z</h1>
      <div class="filters">
        <input class="filter" id="tf" placeholder="Filter terms" autocomplete="off">
        <span class="chips" id="tc"><button class="chip on" data-c="">All courses</button>${courses.map(c => `<button class="chip" data-c="${esc(c)}">${esc(c)}</button>`).join("")}</span>
      </div>
      <div class="az">${letters.map(L => groups.has(L) ? `<a href="#" data-l="${L}">${L}</a>` : `<span>${L}</span>`).join("")}</div>
    </section>
    <section class="panel terms" id="termList"><div class="card-key">${cardKey()}</div>
      ${letters.filter(L => groups.has(L)).map(L => `<div class="letter" id="L-${L}"><h2>${L}</h2>${groups.get(L).map(p => `
        <div class="term-row dict-row ${statusCls(p)}" data-c="${esc(p.courses.join(" "))}" data-s="${esc(norm(p.title + " " + p.aliases.join(" ") + " " + p.snippet))}">${(() => { const f = cardFacts(p), chips = f.defs.length ? f.defs.map(d => d.src) : list(p.fm.defined_in).map(x => (linkTargets(String(x))[0] || String(x)).replace(/^Source - /, "")); return `
          <div class="tr-head">${dot(p.status)} ${pageLink(p)}${changedMark(p)} ${p.aliases.length ? `<span class="dict-alias">${p.aliases.map(esc).join(" · ")}</span>` : ""} <span class="tr-c">${courseBadges(p.courses)}</span></div>
          <div class="tr-def">${esc(p.snippet)}</div>
          <div class="dict-foot">${chips.length ? `<span class="dict-src"><span class="dim small">Defined in</span> ${chips.slice(0, 6).map(c => `<span class="src-chip">${esc(c)}</span>`).join("")}${f.ways >= 2 ? `<span class="ways" title="The sources word it differently">defined ${f.ways} ways</span>` : ""}</span>` : ""}${evBar(p)}</div>`; })()}
        </div>`).join("")}</div>`).join("")}
    </section>`;
  let course = "";
  const apply = () => {
    const q = norm($("#tf").value);
    $$(".term-row").forEach(r => { r.hidden = (q && !r.dataset.s.includes(q)) || (course && !r.dataset.c.split(" ").includes(course)); });
    $$(".letter").forEach(l => { l.hidden = !$$(".term-row", l).some(r => !r.hidden); });
  };
  $("#tf").addEventListener("input", apply);
  $$("#tc .chip").forEach(b => b.addEventListener("click", () => { course = b.dataset.c; $$("#tc .chip").forEach(x => x.classList.toggle("on", x === b)); apply(); }));
  $$(".az a").forEach(a => a.addEventListener("click", e => { e.preventDefault(); const el = $("#L-" + CSS.escape(a.dataset.l)); if (el) { el.scrollIntoView({ block: "start" }); window.scrollBy(0, -84); } }));
}

// ------------------------------------------------------------------ cards

// ---- what a card can say about a page (Brian, 2026-11-30: dictionary terms, technique spec sheets, status frames,
// evidence bars, families and flip cards). Everything comes from the page itself.
const CARD = new Map();
function secText(p, name) { const m = p.body.match(new RegExp(`^## ${name}[^\\n]*\\n([\\s\\S]*?)(?=^## |^\\[\\^|(?![\\s\\S]))`, "m")); return m ? m[1].trim() : ""; }
const plainLine = t => stripMd(String(t || "").replace(/\[\^[^\]]+\]/g, "")).replace(/\s+/g, " ").trim();
function cardFacts(p) {
  const key = p.path + "|" + p.sha; if (CARD.has(key)) return CARD.get(key);
  const fns = p.body.match(/^\[\^[^\]]+\]:.*$/gm) || [], ev = { n: fns.length, strong: 0, medium: 0, weak: 0, unrated: 0 };
  fns.forEach(l => { const r = l.match(/\(([A-F])([1-6])\)/); if (!r) return ev.unrated++; const L = "ABCDEF".indexOf(r[1]), N = +r[2] - 1; if (L === 5 || N === 5) return ev.unrated++; const w = Math.max(L, N); if (w <= 1) ev.strong++; else if (w === 2) ev.medium++; else ev.weak++; });
  const defs = [...secText(p, "Definitions by source").matchAll(/^- \*\*([^*]+?):?\*\*:?\s*(.+)$/gm)].map(m => ({ src: m[1].replace(/:$/, "").trim(), text: plainLine(m[2]) }));
  const steps = (secText(p, "Steps").match(/^\s*(?:\d+\.|[-*])\s+/gm) || []).length;
  const first = t => plainLine(String(t).split(/\n/).map(x => x.replace(/^\s*(?:\d+\.|[-*])\s+/, "")).filter(x => x.trim())[0] || "");
  const lensLine = p.body.match(/^\s*[-*]?\s*\*\*Worldview lens:?\*\*:?\s*(.+)$/m), lensSec = secText(p, "Worldview lens");
  const hub = list(p.fm.hub).map(h => { const t = linkTargets(String(h))[0]; const r = t && resolve(splitLink(t).target); return r && r.page; }).find(Boolean);
  const f = { ev, defs, ways: new Set(defs.filter(d => !/^as above/i.test(d.text)).map(d => d.text.slice(0, 60))).size, steps, inputs: first(secText(p, "Inputs")), outputs: first(secText(p, "Outputs")),
    when: sentences(first(secText(p, "When to use")))[0] || "", lens: plainLine(lensLine ? lensLine[1] : lensSec).slice(0, 220), hub,
    parent: hub || ((p.out || []).find(o => o.rel === "is_a" || o.rel === "part_of") || {}).page || null };
  CARD.set(key, f); return f;
}
// the evidence bar: the strength of the ratings a page's citations carry
function evBar(p) {
  if (p.type === "source-note" || p.type === "meta") return "";
  const e = cardFacts(p).ev; if (!e.n) return `<div class="ev-bar none" title="No citations"><span class="ev-l">no citations</span></div>`;
  const w = k => (e[k] / e.n * 100).toFixed(1);
  return `<div class="ev-bar" title="${e.n} citation${e.n === 1 ? "" : "s"}: ${e.strong} strong (A–B, 1–2), ${e.medium} medium (C, 3), ${e.weak} weak (D–E, 4–5), ${e.unrated} unrated"><i class="s" style="width:${w("strong")}%"></i><i class="m" style="width:${w("medium")}%"></i><i class="w" style="width:${w("weak")}%"></i><i class="u" style="width:${w("unrated")}%"></i></div>`;
}
// the frame shows the status: solid for verified, dashed for draft, a notch for disputed; a clock when changed since verified
const statusCls = p => `st-${esc(p.status)}${p.fm.last_verified && p.status !== "verified" ? " changed" : ""}`;
const changedMark = p => p.fm.last_verified && p.status !== "verified" ? `<span class="chg" title="Changed since you verified it on ${esc(fmtDate(p.fm.last_verified))}">${icon("clock", 14)}</span>` : "";
// a page as one catalog row; its details (spec sheet, definitions, sources, relationships, lens) open in place
function rowDetail(p) {
  const f = cardFacts(p), srcs = (p.cites || []).slice(0, 6), rels = (p.out || []).slice(0, 8), t = p.type;
  const chips = t === "term" ? (f.defs.length ? f.defs.map(d => d.src) : list(p.fm.defined_in).map(x => (linkTargets(String(x))[0] || String(x)).replace(/^Source - /, ""))) : [];
  return `<div class="crow-detail" hidden>
    ${t === "technique" ? `<dl class="spec">${p.fm.category ? `<dt>Category</dt><dd>${esc(p.fm.category)}</dd>` : ""}${f.hub ? `<dt>Family</dt><dd>${pageLink(f.hub)}</dd>` : ""}${f.steps ? `<dt>Steps</dt><dd>${f.steps}</dd>` : ""}${f.inputs ? `<dt>Inputs</dt><dd>${esc(clip(f.inputs, 160))}</dd>` : ""}${f.outputs ? `<dt>Outputs</dt><dd>${esc(clip(f.outputs, 160))}</dd>` : ""}${f.when ? `<dt>Use when</dt><dd>${esc(clip(f.when, 200))}</dd>` : ""}</dl>` : ""}
    ${chips.length ? `<div class="dict-src"><span class="dim small">Defined in</span> ${chips.map(c => `<span class="src-chip">${esc(c)}</span>`).join("")}${f.ways >= 2 ? `<span class="ways" title="The sources word it differently">defined ${f.ways} ways</span>` : ""}</div>` : ""}
    <div class="crow-cols">
      ${srcs.length ? `<div><div class="cb-h">Sources</div><div class="cb-list">${srcs.map(n => pageLink(n, n.title.replace(/^Source - /, ""))).join("")}${(p.cites || []).length > 6 ? `<span class="dim small">+${p.cites.length - 6} more</span>` : ""}</div></div>` : ""}
      ${rels.length ? `<div><div class="cb-h">Relationships</div><div class="cb-list">${rels.map(o => `<span><span class="cb-rel" style="color:${(REL[o.rel] || {}).color || "var(--mist)"}">${esc((REL[o.rel] || { label: o.rel }).label)}</span> ${pageLink(o.page)}</span>`).join("")}</div></div>` : ""}
      ${f.lens ? `<div><div class="cb-h">Worldview lens</div><p class="cb-lens">${esc(f.lens)}</p></div>` : ""}
    </div>
    <a class="act sm" href="#/p/${enc(p.path)}">Open page ${icon("arrowR", 14)}</a></div>`;
}
function card(p, extra) {
  const f = cardFacts(p), t = p.type, label = esc(extra || (TYPES[t] || ["Page"])[0]);
  const sum = t === "technique" ? [p.fm.category, f.steps ? `${f.steps} steps` : "", f.when ? "use when " + f.when.replace(/^(use it |use )?when\s+/i, "").replace(/^[A-Z]/, c => c.toLowerCase()) : ""].filter(Boolean).join(" · ") : (p.fm.use_case || p.fm.question || p.snippet);
  return `<article class="crow ${statusCls(p)}" data-path="${esc(p.path)}" data-s="${esc(norm(p.title + " " + p.aliases.join(" ") + " " + (p.snippet || "")))}">
    <div class="crow-line" role="button" tabindex="0" aria-expanded="false" title="Show details">
      <span class="crow-body"><a class="crow-title" href="#/p/${enc(p.path)}">${esc(p.title)}</a>${changedMark(p)}${t === "term" && p.aliases.length ? ` <span class="crow-alias">${p.aliases.slice(0, 3).map(esc).join(" · ")}</span>` : ""}<span class="crow-sum">${esc(sum)}</span></span>
      <span class="crow-type">${label}</span>
      <span class="crow-st">${stat(p.status)}</span>
      <span class="crow-ev">${p.rating ? `<span class="rating">${esc(p.rating)}</span>` : evBar(p)}</span>
      <span class="crow-c">${p.courses.length ? courseBadges(p.courses) : ""}</span>
      <span class="crow-more" aria-hidden="true">${icon("down")}</span>
    </div>${rowDetail(p)}</article>`;
}
const cardKey = () => `<details class="key-help"><summary>${icon("help", 14)} How to read this page</summary><div class="key-body">
  <p>${stat("verified")} checked by Brian</p><p>${stat("draft")} written by the AI, not yet checked</p><p>${stat("disputed")} holds an unresolved contradiction</p>
  <p><span class="chg">${icon("clock", 14)}</span> changed since Brian verified it</p>
  <p class="card-key">Citations: <i class="s"></i>strong (A–B, 1–2) <i class="m"></i>medium (C, 3) <i class="w"></i>weak (D–E, 4–5) <i class="u"></i>unrated</p>
  <p>Click a row for its sources and relationships; click its name to open the page.</p></div></details>`;
// The key opens beside its button but never past the edge of the window.
const placeKey = d => {
  const b = d.querySelector(".key-body"); if (!b || !d.open) return;
  b.style.left = ""; b.style.right = "0px";
  const box = d.getBoundingClientRect(), r = b.getBoundingClientRect(), pad = 12;
  const left = Math.max(pad, Math.min(r.left, window.innerWidth - pad - r.width));
  if (left !== r.left) { b.style.right = "auto"; b.style.left = `${left - box.left}px`; }
};
document.addEventListener("toggle", e => { if (e.target.classList && e.target.classList.contains("key-help")) placeKey(e.target); }, true);
window.addEventListener("resize", () => document.querySelectorAll(".key-help[open]").forEach(placeKey));
const clistHead = () => `<div class="clist-head" aria-hidden="true"><span>Name</span><span>Type</span><span>Status</span><span>Citations</span><span>Course</span><span></span></div>`;
const exportBtn = name => `<button class="act ghost" type="button" data-export="${esc(name)}" title="Save the rows shown to the outbox as a spreadsheet (CSV)">${icon("download", 14)} Export</button>`;
// Export: the rows on screen go to the outbox as a CSV file
document.addEventListener("click", async e => {
  const b = e.target.closest && e.target.closest("[data-export]"); if (!b) return;
  const q = c => `"${String(c == null ? "" : c).replace(/"/g, '""')}"`, name = b.dataset.export;
  let rows;
  if ($("#srct")) rows = [["Source", "Type", "Author", "Published", "Rating", "Bias check", "Courses", "Status", "Path"], ...$$("#srct tbody tr").filter(r => !r.hidden).map(r => W.byPath.get(r.dataset.path)).filter(Boolean)
    .map(p => [p.title.replace(/^Source - /, ""), p.fm.source_type, p.fm.author || p.fm.originator, p.fm.date_published, p.rating, p.fm.bias_check || "", p.courses.join("; "), p.status, p.path])];
  else rows = [["Name", "Type", "Status", "Courses", "Citations", "Path"], ...$$(".crow").filter(r => !r.hidden && r.offsetParent !== null).map(r => W.byPath.get(r.dataset.path)).filter(Boolean)
    .map(p => [p.title, (TYPES[p.type] || ["Page"])[0], p.status, p.courses.join("; "), cardFacts(p).ev.n, p.path])];
  const csv = rows.map(r => r.map(q).join(",")).join("\r\n");
  try {
    const r = await fetch("/api/outbox", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ folder: "Export " + name, files: [{ name: name + ".csv", text: csv }] }) });
    const j = await r.json(); if (!r.ok) throw new Error(j.error || r.status);
    toast(`Saved ${rows.length - 1} rows to ${j.saved}`);
  } catch (x) { toast("Could not save: " + x.message); }
});
// families: each page sits under its hub, or else its "is a" or "part of" parent; shown as two panes
const cardView = () => { try { return localStorage.getItem("reach.cards.view") === "family" ? "family" : "grid"; } catch (e) { return "grid"; } };
const cardViewSwitch = () => `<span class="seg view-sw" role="group" aria-label="Layout"><button class="${cardView() === "grid" ? "on" : ""}" data-cv="grid" type="button">${icon("list", 14)} List</button><button class="${cardView() === "family" ? "on" : ""}" data-cv="family" type="button">${icon("layers", 14)} By family</button></span>`;
function wireCardView(again) { $$("[data-cv]").forEach(b => b.addEventListener("click", () => { try { localStorage.setItem("reach.cards.view", b.dataset.cv); } catch (e) { /* not kept */ } again(); })); }
let FAMS = [];
function familyPanes(items, labelOf) {
  const groups = new Map(), alone = [];
  items.forEach(p => { const par = cardFacts(p).parent; if (par && par !== p) { if (!groups.has(par.path)) groups.set(par.path, { head: par, kids: [] }); groups.get(par.path).kids.push(p); } else alone.push(p); });
  const fams = [...groups.values()].filter(g => g.kids.length >= 2).sort((a, b) => b.kids.length - a.kids.length || sortTitle(a.head, b.head));
  [...groups.values()].filter(g => g.kids.length < 2).forEach(g => alone.push(...g.kids));
  const heads = new Set(fams.map(g => g.head.path)), rest = alone.filter(p => !heads.has(p.path)).sort(sortTitle);
  FAMS = fams.map(g => ({ head: g.head, kids: g.kids.sort(sortTitle), labelOf }));
  if (rest.length) FAMS.push({ head: null, kids: rest, labelOf });
  let cur = 0; try { const k = sessionStorage.getItem("reach.family"); const i = FAMS.findIndex(f => (f.head ? f.head.path : "") === k); if (i >= 0) cur = i; } catch (e) { /* not kept */ }
  const list = FAMS.map((f, i) => { const n = f.kids.length, pv = Math.round(f.kids.filter(k => k.status === "verified").length / n * 100), col = f.head ? (TYPES[f.head.type] || [0, "#8fd3ff"])[1] : "#5b7a99", title = f.head ? f.head.title : "On their own";
    return `<button type="button" class="fam-i" data-fam="${i}" aria-selected="${i === cur}" data-s="${esc(norm(title + " " + f.kids.map(k => k.title + " " + k.aliases.join(" ")).join(" ")))}" title="${pv}% verified"><span class="fam-a"><span>${esc(title)}</span><b>${n}</b><span class="vbar"><i style="width:${pv}%"></i></span></span></button>`; }).join("");
  return `<div class="fam-panes"><nav class="fam-list" aria-label="Families"><div class="fam-lh">Families · ${FAMS.length}</div>${list}</nav><div class="fam-det" id="famDet">${familyDetail(cur)}</div></div>`;
}
function familyDetail(i) {
  const f = FAMS[i]; if (!f) return "";
  const hp = f.head, n = f.kids.length, pv = Math.round(f.kids.filter(k => k.status === "verified").length / n * 100), cites = f.kids.reduce((a, k) => a + cardFacts(k).ev.n, 0);
  const left = hp ? `<div class="eyebrow">${esc((TYPES[hp.type] || ["Page"])[0])} · family of ${n}</div><h2><a href="#/p/${enc(hp.path)}">${esc(hp.title)}</a>${changedMark(hp)}</h2><p>${esc(hp.snippet || "")}</p>`
    : `<div class="eyebrow">No family</div><h2>On their own</h2><p>Pages with no hub or parent among these pages.</p>`;
  return `<div class="fam-dh"><div>${left}</div><div class="fam-stats"><div><b>${n}</b><span>pages</span></div><div><b>${pv}%</b><span>verified</span></div><div><b>${cites}</b><span>citations</span></div></div></div>
    <div class="clist">${clistHead()}${f.kids.map(p => card(p, f.labelOf && f.labelOf(p))).join("")}</div>`;
}
// one listener opens a row's details in place; another picks a family
document.addEventListener("click", e => {
  const fi = e.target.closest && e.target.closest(".fam-i");
  if (fi) { const i = +fi.dataset.fam; $$(".fam-i").forEach(x => x.setAttribute("aria-selected", String(x === fi))); try { sessionStorage.setItem("reach.family", FAMS[i].head ? FAMS[i].head.path : ""); } catch (x) { /* not kept */ } const d = $("#famDet"); if (d) { d.innerHTML = familyDetail(i); const q = $("#cf") ? norm($("#cf").value) : ""; if (q) $$(".crow", d).forEach(c => { c.hidden = !norm(c.textContent).includes(q); }); } return; }
  const line = e.target.closest && e.target.closest(".crow-line"); if (!line || e.target.closest("a")) return;
  const r = line.closest(".crow"), d = $(".crow-detail", r), on = d.hidden; d.hidden = !on; r.classList.toggle("open", on); line.setAttribute("aria-expanded", String(on));
});
document.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.classList && e.target.classList.contains("crow-line")) { e.preventDefault(); e.target.click(); } });

// ------------------------------------------------------------------ tab: Concepts

function renderConcepts() {
  const concepts = byType("concept").sort(sortTitle);
  const frameworks = byType("framework").sort(sortTitle);
  const techniques = byType("technique").sort(sortTitle);
  const graphs = [...concepts, ...frameworks, ...techniques].filter(p => /\b(graph|diagram|chart|matrix|map)\b/i.test(p.title)).sort(sortTitle);
  const cases = byType("entity").filter(p => norm(p.fm.entity_type) === "case").sort(sortTitle);
  const sections = [
    ["concepts", "Concepts", concepts, "Ideas explained in plain words, with examples"],
    ["frameworks", "Frameworks", frameworks, "Models, processes and standards"],
    ["techniques", "Techniques", techniques, "Structured methods for doing analysis"],
    ["graphs", "Graph types", graphs, "Graphs, diagrams and matrices used in analysis"],
    ["cases", "Cases", cases, "Real events that illustrate the ideas"]
  ].filter(s => s[2].length);
  view().innerHTML = `
    <section class="panel">
      <div class="ph"><h1>Concepts</h1><span class="dim">Concepts, frameworks, techniques and cases · ${concepts.length + frameworks.length + techniques.length + cases.length} pages</span></div>
      ${cardView() === "grid" ? `<div class="subtabs">${sections.map((s, i) => `<a class="${i ? "" : "on"}" href="#" data-s="${s[0]}">${s[1]} <b>${s[2].length}</b></a>`).join("")}</div>` : ""}
      <div class="filters"><span class="filter-ico">${icon("search", 14)}<input class="filter" id="cf" placeholder="Filter concepts" autocomplete="off"></span>${cardViewSwitch()}<span class="sp"></span>${exportBtn("Concepts")}${cardKey()}</div>
    </section>
    ${cardView() === "family" ? `<section class="panel">${familyPanes([...new Set([...concepts, ...frameworks, ...techniques, ...cases])], p => p.fm.category ? `${(TYPES[p.type] || ["Page"])[0]} · ${p.fm.category}` : "")}</section>` : sections.map(([id, label, items, help]) => `
      <section class="panel cardsec" id="sec-${id}">
        <h2>${label} <span class="dim small">${esc(help)}</span></h2>
        <div class="clist">${clistHead()}${items.map(p => card(p, p.fm.category ? `${(TYPES[p.type] || ["Page"])[0]} · ${p.fm.category}` : "")).join("")}</div>
      </section>`).join("")}`;
  wireCardView(renderConcepts);
  $("#cf").addEventListener("input", e => {
    const q = norm(e.target.value);
    $$(".fam-i").forEach(b => { b.hidden = !!q && !b.dataset.s.includes(q); });
    $$("#famDet .crow").forEach(c => { c.hidden = !!q && !norm(c.textContent).includes(q); });
    $$(".cardsec").forEach(sec => { let any = false; $$(".crow", sec).forEach(c => { const hit = !q || norm(c.textContent).includes(q); c.hidden = !hit; any = any || hit; }); sec.hidden = !any; });
  });
  $$(".subtabs a[data-s]").forEach(a => a.addEventListener("click", e => { e.preventDefault(); $$(".subtabs a[data-s]").forEach(x => x.classList.toggle("on", x === a)); const el = $("#sec-" + a.dataset.s); el.scrollIntoView({ block: "start" }); window.scrollBy(0, -72); }));
}

// ------------------------------------------------------------------ tab: Library

function librarySections() {
  return [
    ["sources", "Sources", byType("source-note")],
    ["matrix", "Source matrix", byType("source-note")],
    ["prompts", "Prompts", byType("prompt")],
    ["workflows", "Workflows", byType("workflow")],
    ["guides", "Guides", byType("guide")],
    ["outputs", "Outputs", byType("output")],
    ["perspectives", "Perspectives", byType("perspective")],
    ["courses", "Courses", byType("course-hub")],
    ["worldview", "Worldview", [...byType("worldview"), ...byType("religion")]],
    ["entities", "People and organizations", byType("entity").filter(p => norm(p.fm.entity_type) !== "case")]
  ].filter(s => s[2].length);
}

function renderLibrary(sub) {
  const secs = librarySections();
  const cur = secs.find(s => s[0] === sub) || secs[0];
  let inner;
  if (cur[0] === "sources") {
    const courses = [...new Set(cur[2].flatMap(p => p.courses))].sort();
    inner = `<div class="filters"><span class="filter-ico">${icon("search", 14)}<input class="filter" id="lf" placeholder="Filter sources" autocomplete="off"></span>
        <select class="filter sel" id="lfR" aria-label="Rating"><option value="">Rating: any</option>${"ABCDEF".split("").map(l => `<option value="${l}">Reliability ${l}</option>`).join("")}</select>
        <select class="filter sel" id="lfB" aria-label="Bias check"><option value="">Bias check: any</option><option value="y">Bias check done</option><option value="n">No bias check yet</option></select>
        <select class="filter sel" id="lfC" aria-label="Course"><option value="">Course: any</option>${courses.map(c => `<option>${esc(c)}</option>`).join("")}</select>
        <span class="sp"></span>${exportBtn("Sources")}<a class="act primary" href="#/toolbox/ingest" title="Bring a new source into REACH with the ingest tool">${icon("plus", 14)} Add source</a></div>
      <div class="tablewrap sticky"><table class="srctable" id="srct"><thead><tr>
        <th data-k="title">Source</th><th data-k="kind">Type</th><th data-k="author">Author</th><th data-k="date" class="r">Published</th><th data-k="rating" class="r">Rating</th><th data-k="bias" class="c" title="Bias check written (schema section 9)">Bias</th><th data-k="courses">Course</th><th data-k="status">Status</th></tr></thead>
      <tbody>${cur[2].sort(sortTitle).map(p => `<tr data-path="${esc(p.path)}" data-b="${p.fm.bias_check ? "y" : "n"}" data-r="${esc(String(p.rating || "").charAt(0))}" data-c="${esc(p.courses.join("|"))}" data-s="${esc(norm(p.title + " " + p.aliases.join(" ") + " " + (p.fm.author || "") + " " + (p.fm.source_type || "")))}">
        <td>${pageLink(p, p.title.replace(/^Source - /, ""))}</td><td class="dim">${esc(String(p.fm.source_type || "").replace(/\s*\(.*\)\s*$/, ""))}</td><td class="dim">${esc(p.fm.author || p.fm.originator || "")}</td>
        <td class="num r${String(fmtDate(p.fm.date_published)).length > 12 ? " long" : ""}" data-v="${esc(/^\d{4}/.test(String(p.fm.date_published || "")) ? p.fm.date_published : "")}">${esc(fmtDate(p.fm.date_published))}</td><td class="num r">${p.rating ? `<span class="rating" title="${esc(p.fm.rating_rationale || "")}">${esc(p.rating)}</span>` : ""}</td>
        <td class="c" data-v="${esc(p.fm.bias_check || "")}">${biasMark(p)}</td><td>${courseBadges(p.courses)}</td><td>${stat(p.status)}</td></tr>`).join("")}</tbody></table></div>
      <p class="dim small" id="lfN"></p>`;
  } else if (cur[0] === "matrix") {
    inner = matrixHtml(cur[2]);
  } else {
    inner = `<div class="filters">${cardViewSwitch()}<span class="sp"></span>${exportBtn(cur[1])}${cardKey()}</div>` + (cardView() === "family" ? familyPanes(cur[2]) : `<div class="clist">${clistHead()}${cur[2].sort(sortTitle).map(p => card(p)).join("")}</div>`);
  }
  view().innerHTML = `
    <section class="panel">
      <div class="ph"><h1>Library</h1><span class="dim">${esc(cur[1])} · ${cur[2].length}</span></div>
      <div class="subtabs">${secs.map(s => `<a href="#/library/${s[0]}" class="${s === cur ? "on" : ""}">${esc(s[1])} <b>${s[2].length}</b></a>`).join("")}</div>
      ${inner}
    </section>`;
  if (cur[0] === "matrix") wireMatrix(cur[2]);
  wireCardView(() => renderLibrary(sub));
  const lf = $("#lf");
  if (lf) {
    const run = () => { const q = norm(lf.value), rr = $("#lfR").value, cc = $("#lfC").value, bb = $("#lfB").value; let n = 0;
      $$("#srct tbody tr").forEach(r => { r.hidden = !!(q && !r.dataset.s.includes(q)) || !!(rr && r.dataset.r !== rr) || !!(cc && !r.dataset.c.split("|").includes(cc)) || !!(bb && r.dataset.b !== bb); if (!r.hidden) n++; });
      const all = $$("#srct tbody tr"), done = all.filter(r => r.dataset.b === "y").length;
      $("#lfN").textContent = `Showing ${n} of ${all.length} · bias checks done: ${done} of ${all.length}`; };
    [lf, $("#lfR"), $("#lfC"), $("#lfB")].forEach(x => x.addEventListener("input", run)); run();
    $$("#srct th").forEach((th, i) => th.addEventListener("click", () => {
      const tb = $("#srct tbody"), rows = $$("tr", tb), dir = th.dataset.dir === "asc" ? -1 : 1;
      $$("#srct th").forEach(x => delete x.dataset.dir); th.dataset.dir = dir === 1 ? "asc" : "desc";
      const v = c => (c.dataset.v != null ? c.dataset.v : c.textContent).trim();
      rows.sort((a, b) => { const x = v(a.children[i]), y = v(b.children[i]); return (!x) - (!y) || x.localeCompare(y, undefined, { numeric: true }) * dir; }).forEach(r => tb.appendChild(r));
    }));
  }
}

// ------------------------------------------------------------------ source matrix

// The Admiralty scale (schema section 9): reliability of the source (A–F) by credibility of the information (1–6).
const RELIAB = [["A", "Completely reliable"], ["B", "Usually reliable"], ["C", "Fairly reliable"], ["D", "Not usually reliable"], ["E", "Unreliable"], ["F", "Reliability cannot be judged"]];
const CRED = [["1", "Confirmed by other sources"], ["2", "Probably true"], ["3", "Possibly true"], ["4", "Doubtful"], ["5", "Improbable"], ["6", "Truth cannot be judged"]];

function citedBy(note) { return W.pages.filter(p => p.type !== "meta" && p.type !== "source-note" && p.cites.includes(note)); }
function cellOf(n) { return [String(n.fm.reliability || "").trim().toUpperCase(), String(n.fm.credibility || "").trim()]; }

function matrixHtml(notes) {
  const cells = new Map();
  let unrated = 0;
  notes.forEach(n => { const [r, c] = cellOf(n); if (!r || !c) { unrated++; return; } const k = r + c; cells.set(k, (cells.get(k) || 0) + 1); });
  const max = Math.max(1, ...cells.values());
  const pagesOn = k => new Set(notes.filter(n => cellOf(n).join("") === k).flatMap(citedBy)).size;
  return `
    <p class="lede">Every source note placed by its Admiralty rating: how reliable the source is (rows) against how credible its information is (columns). Darker cells hold more sources. Click a cell to see its sources and the pages that rest on them.</p>
    <div class="mx-wrap"><table class="mx" id="mx">
      <thead><tr><th class="mx-corner">Reliability ↓ · Credibility →</th>${CRED.map(([k, l]) => `<th title="${esc(l)}"><b>${k}</b><span>${esc(l)}</span></th>`).join("")}</tr></thead>
      <tbody>${RELIAB.map(([r, rl]) => `<tr><th title="${esc(rl)}"><b>${r}</b><span>${esc(rl)}</span></th>${CRED.map(([c]) => {
        const n = cells.get(r + c) || 0;
        return `<td><button type="button" class="mx-cell ${n ? "" : "empty"}" data-k="${r + c}" ${n ? "" : "disabled"} style="--a:${n ? 0.14 + 0.66 * n / max : 0}" title="${r}${c}: ${n} source${n === 1 ? "" : "s"}${n ? `, cited by ${pagesOn(r + c)} pages` : ""}">${n ? `<b>${n}</b><span>${r}${c}</span>` : `<span>${r}${c}</span>`}</button></td>`;
      }).join("")}</tr>`).join("")}</tbody></table></div>
    <p class="dim small">${notes.length} source notes${unrated ? `, ${unrated} not yet rated` : ""}. Ratings are proposed by the AI with a one-line rationale and confirmed by Brian (schema section 9).</p>
    <div id="mxOut"></div>`;
}

function wireMatrix(notes) {
  const out = $("#mxOut");
  const show = k => {
    $$("#mx .mx-cell").forEach(b => b.classList.toggle("on", b.dataset.k === k));
    const ns = notes.filter(n => cellOf(n).join("") === k).sort(sortTitle);
    const pages = [...new Set(ns.flatMap(citedBy))].sort(sortTitle);
    const [r, c] = [k[0], k.slice(1)];
    out.innerHTML = `<div class="grid2 mx-detail">
      <section class="panel"><div class="eyebrow">${esc(k)} · ${esc((RELIAB.find(x => x[0] === r) || [])[1] || "")} source, ${esc(((CRED.find(x => x[0] === c) || [])[1] || "").toLowerCase())}</div>
        <h2>${ns.length} source${ns.length === 1 ? "" : "s"}</h2>
        <ul class="plain">${ns.map(n => `<li>${dot(n.status)} ${pageLink(n, n.title.replace(/^Source - /, ""))} <span class="rating">${esc(n.rating)}</span>
          <div class="dim small">${esc(n.fm.rating_rationale || "")}</div><div class="small">Cited by ${citedBy(n).length} page${citedBy(n).length === 1 ? "" : "s"}</div></li>`).join("")}</ul></section>
      <section class="panel"><div class="eyebrow">Pages that rest on them</div><h2>${pages.length} page${pages.length === 1 ? "" : "s"}</h2>
        <ul class="plain cols">${pages.map(p => `<li>${dot(p.status)} ${pageLink(p)}</li>`).join("")}</ul></section></div>`;
  };
  $$("#mx .mx-cell:not(.empty)").forEach(b => b.addEventListener("click", () => show(b.dataset.k)));
  // open on the fullest cell, so the view is never empty
  const best = $$("#mx .mx-cell:not(.empty)").sort((a, b) => +b.querySelector("b").textContent - +a.querySelector("b").textContent)[0];
  if (best) show(best.dataset.k);
}

// ------------------------------------------------------------------ page view

// the bias checkmark (schema section 9): a dated bias check on a source note
const biasMark = p => p.fm.bias_check
  ? `<span class="bias-ok" title="Bias check written ${esc(fmtDate(p.fm.bias_check))}">${icon("check", 13)}</span>`
  : `<span class="bias-no" title="No bias check yet">—</span>`;

function infoRows(p) {
  const fm = p.fm, rows = [];
  const add = (k, v) => { if (v != null && v !== "" && !(Array.isArray(v) && !v.length)) rows.push([k, v]); };
  if (p.type === "source-note") {
    add("Source type", fm.source_type); add("Author", fm.author); add("Originator", fm.originator);
    add("Published", fmtDate(fm.date_published)); add("Accessed", fmtDate(fm.date_accessed));
    if (fm.reliability) add("Rating", `<span class="rating">${esc(p.rating)}</span> ${esc(fm.rating_rationale || "")}`);
    add("Bias check", fm.bias_check ? `${biasMark(p)} Written ${esc(fmtDate(fm.bias_check))}, by <a class="wl" href="#/p/${enc("02-wiki/techniques/Bias Check.md")}">Bias Check</a>` : `${biasMark(p)} Not yet: see <a class="wl" href="#/p/${enc("02-wiki/techniques/Bias Check.md")}">Bias Check</a>`);
    if (fm.original_file) add("Original", `<a class="wl file" href="#" data-file="${esc(fm.original_file)}" data-page="">${esc(String(fm.original_file).split("/").pop())}</a>`);
  }
  if (["prompt", "workflow", "guide"].includes(p.type)) add("Use case", fm.use_case);
  if (p.type === "output") { add("Question", fm.question); add("Asked on", fmtDate(fm.asked_on)); add("Format", fm.output_format); add("Confidence", fm.confidence); }
  if (p.type === "perspective") { add("Confidence", fm.confidence); add("Written by", fm.written_by); }
  if (p.type === "entity") add("Entity type", fm.entity_type);
  if (["framework", "technique"].includes(p.type)) add("Category", fm.category);
  if (p.type === "course-hub") { add("Course code", fm.course_code); add("Semester", fm.semester); }
  return rows.map(([k, v]) => `<div class="ir"><span>${esc(k)}</span><div>${typeof v === "string" && v.includes("<") ? v : esc(Array.isArray(v) ? v.join(", ") : v)}</div></div>`).join("");
}

function renderPage(p) {
  const r = renderMarkdown(p.body, p);
  const ids = [...r.notes.keys()];
  const notesHtml = ids.length ? `<section class="footnotes"><h2>Citations</h2><ol>${ids.map(id => `
      <li id="fn-${esc(id)}"><span class="fnum">${esc(id)}</span><div>${inlineMd(r.notes.get(id))}</div>
      <button class="fn-open" data-fn="${esc(id)}" type="button">View in source</button></li>`).join("")}</ol></section>` : "";
  const info = infoRows(p);
  const hub = linkTargets(list(p.fm.hub).join(" ")).map(i => resolve(splitLink(i).target)).filter(x => x && x.page);
  view().innerHTML = `
    <div class="page-layout">
      <article class="panel page" id="pageBody">
        <div class="eyebrow">${esc((TYPES[p.type] || ["Page"])[0])}${p.fm.category ? " · " + esc(p.fm.category) : ""}${hub.length ? ` · in ${hub.map(h => pageLink(h.page)).join(", ")}` : ""}</div>
        <h1>${esc(p.title)}</h1>
        <div class="meta">${statusBadge(p.status)} ${typeBadge(p.type)} ${courseBadges(p.courses)} ${p.rating ? `<span class="rating" title="Admiralty rating">${esc(p.rating)}</span>` : ""}
          ${p.aliases.length ? `<span class="dim small">also ${esc(p.aliases.join(" · "))}</span>` : ""}</div>
        <div class="page-actions"><button class="act" type="button" id="briefBtn" title="Present this page as a slide-style brief (B)">${icon("play", 14)} Brief</button>
          <a class="act" href="#/map/${enc(p.path)}" title="Show this page on the knowledge map">${icon("map", 14)} Show on map</a>
          ${W.vault ? `<a class="act" href="${esc(obsidianUrl(p))}" title="Open this file in Obsidian to edit or verify it">${icon("ext", 14)} Open in Obsidian</a>` : ""}</div>
        ${reviewTopHtml(p)}
        ${p.status === "draft" ? `<div class="note-draft">Draft: written or changed by the AI and not yet verified by Brian.</div>` : ""}
        ${p.status === "disputed" ? `<div class="note-disputed">Disputed: this page contains an unresolved contradiction. Do not rely on the contested claim until Brian resolves it.</div>` : ""}
        ${info ? `<div class="info">${info}</div>` : ""}
        ${diagramFile(p) ? `<figure class="diagram" id="diagram"><div class="dg-host" id="dgHost"></div>
          <figcaption><span>Diagram drawn for REACH from what this page says, in the REACH colors. It adds nothing the page does not state.</span><button class="mini" type="button" id="dgBig">Enlarge</button></figcaption></figure>` : ""}
        <div class="md">${r.html}</div>
        ${notesHtml}
        ${reviewHtml(p)}
        <p class="pagefoot">${esc(p.path)} · created ${esc(fmtDate(p.fm.created))} · updated ${esc(fmtDate(p.fm.updated))}${p.fm.verified_on ? " · verified " + esc(fmtDate(p.fm.verified_on)) : ""}${p.fm.last_verified ? " · last verified " + esc(fmtDate(p.fm.last_verified)) : ""}</p>
        <section class="made" id="made"><button class="act" type="button" id="madeBtn" aria-expanded="false" title="Every log entry and commit that touched this page">${icon("history", 14)} How this page was made</button><div id="madeBody" hidden></div></section>
      </article>
      <aside class="rail">
        <section class="panel graphbox"><div class="eyebrow">Connections <button class="mini" id="gBig" type="button">Enlarge</button></div><div id="graph"></div><div class="g-legend" id="gLegend"></div></section>
        ${relListHtml(p)}
      </aside>
    </div>`;
  const body = $("#pageBody");
  enhance(body);
  wireCitations(body, p, r.notes);
  drawGraph($("#graph"), p, { w: 340, h: 330 });
  $("#briefBtn").addEventListener("click", () => openBrief(p));
  $("#gBig").addEventListener("click", () => openGraphModal(p));
  if (diagramFile(p)) loadDiagram(p);
  $("#madeBtn").addEventListener("click", () => toggleMade(p));
  wireReview(p);
}

// ------------------------------------------------------------------ diagrams

// A diagram is 99-attachments/diagrams/<page name>.svg (schema section 2). It is drawn inline,
// so it uses the site's own fonts.
function diagramFile(p) { const f = `99-attachments/diagrams/${p.name}.svg`; return W.files.includes(f) ? f : null; }
const svgCache = new Map();
async function diagramSvg(f) {
  if (!svgCache.has(f)) svgCache.set(f, fetch(vaultUrl(f)).then(r => r.ok ? r.text() : "").then(t => t.replace(/<\?xml[\s\S]*?\?>/, "").replace(/<script[\s\S]*?<\/script>/gi, "")));
  return svgCache.get(f);
}
async function loadDiagram(p) {
  const f = diagramFile(p), host = $("#dgHost");
  const svg = await diagramSvg(f);
  if (!host || !document.body.contains(host)) return;
  if (!svg) { $("#diagram").remove(); return; }
  host.innerHTML = svg;
  $("#dgBig").addEventListener("click", () => {
    closeGraphModal();
    const m = document.createElement("div");
    m.className = "modal"; m.id = "gModal";
    m.innerHTML = `<div class="modal-box panel dg-modal"><div class="eyebrow">Diagram · ${esc(p.title)} <button class="mini" type="button" id="gClose">Close</button></div><div class="dg-host big">${svg}</div></div>`;
    document.body.appendChild(m);
    $("#gClose").addEventListener("click", closeGraphModal);
    m.addEventListener("click", e => { if (e.target === m) closeGraphModal(); });
  });
}

// ------------------------------------------------------------------ how this page was made

function logEntries() {
  const parts = W.pages.filter(x => x.path === "00-meta/log.md" || /^00-meta\/log\/log-/.test(x.path)).sort((a, b) => a.path === "00-meta/log.md" ? -1 : b.path === "00-meta/log.md" ? 1 : b.path.localeCompare(a.path));
  if (!parts.length) return [];
  const log = { body: parts.map(x => x.body).join("\n\n") };
  if (W.logCache && W.logCache.src === log.body) return W.logCache.entries;
  const entries = [];
  const re = /^## (\d{4}-\d{2}-\d{2}) \| ([^|\n]+?) \| (.+)$/gm;
  const heads = [...log.body.matchAll(re)];
  heads.forEach((m, i) => {
    const end = i + 1 < heads.length ? heads[i + 1].index : log.body.length;
    const text = log.body.slice(m.index + m[0].length, end).replace(/\n---\s*$/, "").trim();
    const lines = []; // [label, text]
    text.split("\n").forEach(l => {
      const k = l.match(/^- (Think|Calculate|Verify|Commit):\s*(.*)$/);
      if (k) lines.push([k[1], k[2]]);
      else if (lines.length && l.trim()) lines[lines.length - 1][1] += " " + l.trim().replace(/^- /, "· ");
    });
    entries.push({ date: m[1], op: m[2].trim(), subject: m[3].trim(), text, lines });
  });
  W.logCache = { src: log.body, entries };
  return entries;
}

function mentionsPage(text, p) {
  const names = [...new Set([p.name, p.title, ...p.aliases].filter(Boolean))];
  const lt = text.toLowerCase();
  if (lt.includes(p.path.toLowerCase()) || lt.includes((p.name + ".md").toLowerCase())) return true;
  return names.some(n => {
    const k = "[[" + n.toLowerCase();
    let i = lt.indexOf(k);
    while (i >= 0) { const c = lt[i + k.length]; if (c === "]" || c === "|" || c === "#" || c === "\\") return true; i = lt.indexOf(k, i + 1); }
    return false;
  });
}

async function toggleMade(p) {
  const btn = $("#madeBtn"), body = $("#madeBody");
  const open = body.hidden;
  body.hidden = !open; btn.setAttribute("aria-expanded", String(open));
  if (!open || body.dataset.done) return;
  body.dataset.done = "1";
  const entries = logEntries().filter(e => mentionsPage(e.subject + "\n" + e.text, p)).sort((a, b) => a.date.localeCompare(b.date));
  const step = (k, who, d) => `<div class="mk-step"><b>${k}</b><span>${who}</span><em>${d}</em></div>`;
  body.innerHTML = `
    <div class="mk-loop">${step("Think", "Brian", "frames the task")}<i>→</i>${step("Calculate", "AI", "drafts the page")}<i>→</i>${step("Verify", "Brian", p.status === "verified" ? `verified ${esc(fmtDate(p.fm.verified_on))}` : `not yet: ${esc(p.status)}`)}</div>
    <div class="mk-facts">Created ${esc(fmtDate(p.fm.created) || "?")} · last changed ${esc(fmtDate(p.fm.updated) || "?")} · status ${statusBadge(p.status)}</div>
    <h3>In the log <span class="dim">${entries.length}</span></h3>
    ${entries.length ? `<ol class="mk-log">${entries.map(e => `<li><div class="mk-h"><span class="nowrap">${esc(e.date)}</span> <span class="badge b-course">${esc(e.op)}</span> ${inlineMd(e.subject)}</div>
      ${e.lines.length ? `<dl>${e.lines.map(([k, t]) => `<dt>${esc(k)}</dt><dd>${inlineMd(t.length > 700 ? t.slice(0, 697) + "…" : t)}</dd>`).join("")}</dl>` : ""}</li>`).join("")}</ol>`
      : `<p class="dim">No log entry names this page by link. It may have been made as part of a larger ingest or setup entry.</p>`}
    <h3>In Git <span class="dim" id="mkN"></span></h3><div id="mkGit"><p class="dim">Reading the history…</p></div>`;
  try {
    const r = await fetch(`/api/history?path=${enc(p.path)}`);
    const data = r.ok ? await r.json() : { commits: [] };
    const cs = data.commits || [];
    $("#mkN").textContent = cs.length;
    $("#mkGit").innerHTML = cs.length ? `<ol class="mk-git">${cs.map(c => `<li><code>${esc(c.hash)}</code> <span class="nowrap dim">${esc(c.date)}</span> ${esc(c.subject)}</li>`).join("")}</ol>`
      : `<p class="dim">Not committed yet: the page has changes that are only in the vault so far.</p>`;
  } catch (e) { $("#mkGit").innerHTML = `<p class="dim">Could not read the Git history.</p>`; }
}

function relListHtml(p) {
  const out = new Map();
  p.out.forEach(o => { if (!out.has(o.rel)) out.set(o.rel, []); out.get(o.rel).push(o.page); });
  const inc = new Map();
  (W.inTyped.get(p.path) || []).forEach(o => { if (!inc.has(o.rel)) inc.set(o.rel, []); inc.get(o.rel).push(o.page); });
  const backs = (W.inLinks.get(p.path) || []).filter(x => !(W.inTyped.get(p.path) || []).some(o => o.page === x));
  const row = (rel, pages, incoming) => `<div class="rl"><span class="rl-k" style="color:${REL[rel].color}">${incoming ? "← " : ""}${esc(REL[rel].label)}</span><div>${pages.sort(sortTitle).map(x => pageLink(x)).join(", ")}</div></div>`;
  const parts = [];
  if (out.size) parts.push(`<div class="eyebrow">Relationships</div>` + [...out].map(([k, v]) => row(k, v, false)).join(""));
  if (inc.size) parts.push(`<div class="eyebrow">Pointing here</div>` + [...inc].map(([k, v]) => row(k, v, true)).join(""));
  if (p.cites.length) parts.push(`<div class="eyebrow">Sources cited</div><ul class="plain">${p.cites.sort(sortTitle).map(s => `<li>${pageLink(s, s.title.replace(/^Source - /, ""))} ${s.rating ? `<span class="rating">${esc(s.rating)}</span>` : ""}</li>`).join("")}</ul>`);
  if (backs.length) parts.push(`<div class="eyebrow">Mentioned on</div><div class="small">${backs.sort(sortTitle).map(x => pageLink(x)).join(", ")}</div>`);
  return parts.length ? `<section class="panel rels">${parts.join("")}</section>` : "";
}

// ------------------------------------------------------------------ relation graph

function labelSvg(d, r, text) {
  if (!text) return "";
  if (d.kind === "center") return `<text y="${r + 15}" text-anchor="middle">${esc(text)}</text>`;
  const c = Math.cos(d.a), sn = Math.sin(d.a);
  if (c > 0.35) return `<text x="${r + 5}" y="4" text-anchor="start">${esc(text)}</text>`;
  if (c < -0.35) return `<text x="${-r - 5}" y="4" text-anchor="end">${esc(text)}</text>`;
  return sn < 0 ? `<text y="${-r - 6}" text-anchor="middle">${esc(text)}</text>` : `<text y="${r + 13}" text-anchor="middle">${esc(text)}</text>`;
}

function graphData(p, cap) {
  const nodes = new Map(), edges = [];
  const add = (q, kind) => { if (!nodes.has(q.path)) nodes.set(q.path, { p: q, kind }); return nodes.get(q.path); };
  add(p, "center");
  const room = () => nodes.size < cap;
  p.out.forEach(o => { if (room() || nodes.has(o.page.path)) { add(o.page, "typed"); edges.push({ s: p.path, t: o.page.path, rel: o.rel }); } });
  (W.inTyped.get(p.path) || []).forEach(o => { if (room() || nodes.has(o.page.path)) { add(o.page, "typed"); edges.push({ s: o.page.path, t: p.path, rel: o.rel }); } });
  p.cites.forEach(c => { if (room() || nodes.has(c.path)) { add(c, "cite"); if (!edges.some(e => e.s === p.path && e.t === c.path)) edges.push({ s: p.path, t: c.path, rel: "cites" }); } });
  p.mentions.forEach(m => { if (room()) { add(m, "link"); if (!edges.some(e => (e.s === p.path && e.t === m.path) || (e.t === p.path && e.s === m.path))) edges.push({ s: p.path, t: m.path, rel: "links" }); } });
  (W.inLinks.get(p.path) || []).forEach(m => { if (room()) { add(m, "link"); if (!edges.some(e => (e.s === p.path && e.t === m.path) || (e.t === p.path && e.s === m.path))) edges.push({ s: m.path, t: p.path, rel: "links" }); } });
  return { nodes: [...nodes.values()], edges };
}

// Radial layout: typed relationships and citations on an inner ring (grouped by relationship),
// plain links on an outer ring. Predictable and readable at a small size.
function layout(nodes, edges, w, h, big) {
  const relOf = new Map();
  edges.forEach(e => { const o = e.s === nodes[0].p.path ? e.t : e.s; if (!relOf.has(o)) relOf.set(o, e.rel); });
  const order = [...RELS.map(r => r[0]), "cites", "links"];
  const key = d => order.indexOf(relOf.get(d.p.path) || "links");
  const inner = nodes.filter(d => d.kind === "typed" || d.kind === "cite").sort((x, y) => key(x) - key(y) || sortTitle(x.p, y.p));
  const outer = nodes.filter(d => d.kind === "link").sort((x, y) => sortTitle(x.p, y.p));
  nodes[0].x = w / 2; nodes[0].y = h / 2; nodes[0].a = Math.PI / 2;
  const ring = (arr, rx, ry, off) => arr.forEach((d, i) => {
    const a = off + (i / arr.length) * Math.PI * 2;
    d.a = a; d.x = w / 2 + Math.cos(a) * rx; d.y = h / 2 + Math.sin(a) * ry;
  });
  const both = inner.length && outer.length;
  const rIn = both ? 0.27 : 0.36, rOut = 0.42;
  const inOff = -Math.PI / 2 + Math.PI / Math.max(inner.length, 1) / 2;
  ring(inner, w * (big ? rIn * 0.7 : rIn * 0.6), h * (both ? 0.24 : 0.36), inOff);
  // turn the outer ring so its nodes sit between the inner ones, not behind them
  let outOff = 0, bestGap = -1;
  for (let k = 0; k < 36; k++) {
    const off = (k / 36) * (Math.PI * 2 / Math.max(outer.length, 1));
    let gap = Math.PI;
    outer.forEach((_, i) => inner.forEach(d => {
      const a = off + (i / outer.length) * Math.PI * 2;
      const diff = Math.abs(Math.atan2(Math.sin(a - d.a), Math.cos(a - d.a)));
      gap = Math.min(gap, diff);
    }));
    if (gap > bestGap + 1e-6) { bestGap = gap; outOff = off; }
  }
  ring(outer, w * (big ? rOut * 0.72 : 0.3), h * rOut, outOff);
}

function drawGraph(host, p, { w, h, labels }) {
  const { nodes, edges } = graphData(p, labels ? 70 : 28);
  w = host.clientWidth || w;
  layout(nodes, edges, w, h, !!labels);
  // keep every label inside the box: labels point outward, so pull side nodes in by their label's width
  const lw = d => Math.min(d.p.title.replace(/^Source - /, "").length, labels ? 30 : 15) * (labels ? 6.2 : 6) + 14;
  nodes.forEach(d => {
    if (d.kind === "center") return;
    const c = Math.cos(d.a);
    if (c < -0.35) d.x = Math.max(d.x, lw(d) + 4);
    else if (c > 0.35) d.x = Math.min(d.x, w - lw(d) - 4);
    else d.x = Math.min(Math.max(d.x, lw(d) / 2), w - lw(d) / 2);
    d.y = Math.min(Math.max(d.y, 22), h - 22);
  });
  // push overlapping labels apart vertically
  const box = d => { const c = Math.cos(d.a), L = lw(d); return c < -0.35 ? [d.x - L, d.x + 8] : c > 0.35 ? [d.x - 8, d.x + L] : [d.x - L / 2, d.x + L / 2]; };
  const others = nodes.filter(d => d.kind !== "center");
  for (let it = 0; it < 40; it++) {
    let moved = false;
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i], b = nodes[j];
      const A = a.kind === "center" ? [a.x - 60, a.x + 60] : box(a), B = b.kind === "center" ? [b.x - 60, b.x + 60] : box(b);
      if (A[1] < B[0] || B[1] < A[0]) continue;
      const dy = b.y - a.y, need = 24;
      if (Math.abs(dy) >= need) continue;
      const push = (need - Math.abs(dy)) / 2 + 0.5, sgn = dy >= 0 ? 1 : -1;
      if (a.kind !== "center") a.y -= push * sgn; else b.y += push * sgn;
      if (b.kind !== "center") b.y += push * sgn; else a.y -= push * sgn;
      moved = true;
    }
    others.forEach(d => { d.y = Math.min(Math.max(d.y, 16), h - 22); });
    if (!moved) break;
  }
  const vb = [0, 0, w, h];
  const showOuter = labels || nodes.filter(d => d.kind === "link").length <= 8;
  const byPath = new Map(nodes.map(d => [d.p.path, d]));
  const relColor = r => r === "cites" ? "#5b7a99" : r === "links" ? "#3a4d63" : REL[r].color;
  const short = s => { const n = labels ? 30 : 15; return s.length > n ? s.slice(0, n - 1) + "…" : s; };
  const usedRels = [...new Set(edges.map(e => e.rel))];
  host.innerHTML = `<svg class="graph" viewBox="${vb.join(" ")}" preserveAspectRatio="xMidYMid meet" style="height:${h}px">
    <defs>${usedRels.map(r => `<marker id="ar-${r}" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="${relColor(r)}"/></marker>`).join("")}</defs>
    <g class="edges">${edges.map((e, i) => {
      const a = byPath.get(e.s), b = byPath.get(e.t);
      return `<line data-i="${i}" data-s="${esc(e.s)}" data-t="${esc(e.t)}" stroke="${relColor(e.rel)}" class="e-${e.rel === "links" ? "link" : e.rel === "cites" ? "cite" : "typed"}" marker-end="url(#ar-${e.rel})"><title>${esc(a.p.title)} — ${esc(e.rel === "links" ? "links to" : e.rel === "cites" ? "cites" : REL[e.rel].label)} → ${esc(b.p.title)}</title></line>`;
    }).join("")}</g>
    <g class="nodes">${nodes.map(d => {
      const c = (TYPES[d.p.type] || [0, "#8fd3ff"])[1], r = d.kind === "center" ? 9 : d.kind === "typed" ? 6.5 : 5;
      return `<g class="node ${d.kind}" data-path="${esc(d.p.path)}" transform="translate(${d.x},${d.y})"><circle r="${r}" fill="${c}" stroke="${c}"/>
        ${labelSvg(d, r, showOuter || d.kind !== "link" ? short(d.p.title.replace(/^Source - /, "")) : "")}<title>${esc(d.p.title)} · ${esc((TYPES[d.p.type] || ["Page"])[0])} · ${esc(d.p.status)}</title></g>`;
    }).join("")}</g></svg>`;
  const svg = $("svg", host);
  const place = () => $$("line", svg).forEach(l => {
    const a = byPath.get(l.dataset.s), b = byPath.get(l.dataset.t);
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
    const rb = b.kind === "center" ? 11 : b.kind === "typed" ? 8.5 : 7, ra = a.kind === "center" ? 9 : 5;
    l.setAttribute("x1", a.x + dx / d * ra); l.setAttribute("y1", a.y + dy / d * ra);
    l.setAttribute("x2", b.x - dx / d * rb); l.setAttribute("y2", b.y - dy / d * rb);
  });
  place();
  // hover highlight, drag, click to open
  let drag = null, moved = false;
  $$(".node", svg).forEach(g => {
    g.addEventListener("mouseenter", () => { svg.classList.add("hov"); $$("line", svg).forEach(l => l.classList.toggle("on", l.dataset.s === g.dataset.path || l.dataset.t === g.dataset.path)); g.classList.add("on"); });
    g.addEventListener("mouseleave", () => { svg.classList.remove("hov"); $$(".on", svg).forEach(x => x.classList.remove("on")); });
    g.addEventListener("pointerdown", e => { drag = g; moved = false; g.setPointerCapture(e.pointerId); });
    g.addEventListener("pointermove", e => {
      if (drag !== g) return;
      const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
      const q = pt.matrixTransform(svg.getScreenCTM().inverse());
      const d = byPath.get(g.dataset.path); if (Math.hypot(q.x - d.x, q.y - d.y) > 2) moved = true;
      d.x = q.x; d.y = q.y; g.setAttribute("transform", `translate(${d.x},${d.y})`); place();
    });
    g.addEventListener("pointerup", () => {
      drag = null;
      if (!moved && g.dataset.path !== p.path) { closeGraphModal(); location.hash = `#/p/${enc(g.dataset.path)}`; }
    });
  });
  const leg = host.parentElement.querySelector(".g-legend");
  if (leg) leg.innerHTML = usedRels.map(r => `<span><i style="background:${relColor(r)}"></i>${esc(r === "links" ? "links" : r === "cites" ? "cites" : REL[r].label)}</span>`).join("") || `<span class="dim">No connections yet</span>`;
}

function openGraphModal(p) {
  closeGraphModal();
  const m = document.createElement("div");
  m.className = "modal"; m.id = "gModal";
  m.innerHTML = `<div class="modal-box panel"><div class="eyebrow">Connections · ${esc(p.title)} <button class="mini" type="button" id="gClose">Close</button></div><div id="graphBig"></div><div class="g-legend"></div></div>`;
  document.body.appendChild(m);
  drawGraph($("#graphBig"), p, { w: 1000, h: Math.min(640, window.innerHeight - 180), labels: true });
  $("#gClose").addEventListener("click", closeGraphModal);
  m.addEventListener("click", e => { if (e.target === m) closeGraphModal(); });
}
function closeGraphModal() { const m = $("#gModal"); if (m) m.remove(); }

// ------------------------------------------------------------------ citations

function wireCitations(root, page, notes) {
  root.addEventListener("click", e => {
    const a = e.target.closest("sup.fn a, .fn-open");
    if (!a) return;
    e.preventDefault();
    const id = a.dataset.fn;
    const sup = a.closest("sup.fn") || $(`sup.fn a[data-fn="${CSS.escape(id)}"]`, root)?.closest("sup.fn");
    openCitation(page, id, notes.get(id) || "", sup);
  });
}

function contextFor(sup) {
  if (!sup) return "";
  const block = sup.closest("p, li, td, th, h1, h2, h3, h4, .callout") || sup.parentElement;
  const range = document.createRange();
  range.setStart(block, 0);
  const prev = $$("sup.fn", block).filter(s => s !== sup && (s.compareDocumentPosition(sup) & Node.DOCUMENT_POSITION_FOLLOWING));
  const last = prev[prev.length - 1];
  if (last && last.textContent !== sup.textContent) range.setStartAfter(last);
  range.setEndBefore(sup);
  let text = range.toString();
  // a nested list item: drop the text of sub-lists
  return text.replace(/\s+/g, " ").trim();
}

function quotesIn(text) {
  const out = [];
  text.replace(/[“"]([^”"]{6,}?)[”"]/g, (m, q) => { out.push(q); return m; });
  const frags = [];
  out.forEach(q => q.split(/\s*(?:\.\.\.|…|\[[^\]]*\])\s*/).forEach(f => { if (normText(f).length >= 12) frags.push(f); }));
  return frags;
}

function parseCitation(text) {
  // one footnote may cite several sources: [[A]], p. 3 (B2); [[B]], slide 4 (B2).
  const segs = [];
  const re = /\[\[([^\]]+?)\]\]/g;
  let m; const hits = [];
  while ((m = re.exec(text))) hits.push({ inner: m[1].replace(/\\\|/g, "|"), start: m.index, end: re.lastIndex });
  hits.forEach((h, i) => {
    const rest = text.slice(h.end, i + 1 < hits.length ? hits[i + 1].start : text.length);
    const rating = (rest.match(/\(([A-F][1-6])\)/) || [])[1] || "";
    const locator = rest.replace(/\([A-F][1-6]\)/, "").replace(/^[\s,;:]+/, "").replace(/[\s.;,]+$/, "").trim();
    const r = resolve(splitLink(h.inner).target);
    segs.push({ inner: h.inner, note: r && r.page, file: r && r.file, anchor: splitLink(h.inner).anchor, rating, locator });
  });
  return segs;
}

function pageOffset(note) {
  if (!note) return null;
  const fm = note.fm;
  if (fm.page_offset != null && fm.page_offset !== "" && !isNaN(+fm.page_offset)) return +fm.page_offset;
  const t = note.body; let m;
  if ((m = t.match(/printed page\s*=\s*PDF page\s*[−–-]\s*(\d+)/i))) return +m[1];
  if ((m = t.match(/PDF page minus\s*(\d+)/i))) return +m[1];
  if ((m = t.match(/run\s+(\d+)\s+behind PDF/i))) return +m[1];
  if ((m = t.match(/printed page\s+(\d+)\s+is\s+PDF page\s+(\d+)/i))) return +m[2] - +m[1];
  if (/printed page numbers? (?:numbers )?match PDF pages?/i.test(t)) return 0;
  return null;
}

function locatorTarget(loc, offset) {
  // returns { pdfPage, label, chapterPage }
  let m;
  if ((m = loc.match(/PDF\s*(?:page|pp?\.)\s*(\d+)/i))) return { pdfPage: +m[1] };
  if ((m = loc.match(/\bslides?\s*(\d+)/i))) return { pdfPage: +m[1] };
  if ((m = loc.match(/\bp\.\s*([A-Z]{1,3}|[IVX]+|\d+)-(\d+)\b/))) return { chapterPage: `${m[1]}-${m[2]}` };
  // front-matter pages printed in Roman numerals (e.g. "p. vii"): found through the PDF's page labels or footers
  if ((m = loc.match(/\bpp?\.\s*([ivxlc]+)\b/i))) return { romanPage: m[1].toLowerCase(), printed: m[1] };
  if ((m = loc.match(/\bpp?\.\s*(\d+)/))) return { printed: +m[1], pdfPage: +m[1] + (offset || 0), guessed: offset == null };
  if ((m = loc.match(/\bpage\s*(\d+)/i))) return { printed: +m[1], pdfPage: +m[1] + (offset || 0), guessed: offset == null };
  return {};
}

// ------------------------------------------------------------------ text matching

function normText(s) {
  return String(s || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");
}
function words(s) { return (String(s || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").match(/[a-z0-9]+/g) || []); }

// Build a searchable index over a list of text chunks (PDF items or DOM text nodes).
function buildIndex(chunks) {
  let s = ""; const map = []; const wl = [];
  chunks.forEach((str, ci) => {
    const low = str.toLowerCase().normalize("NFKD");
    let wStart = -1, wText = "";
    for (let k = 0; k < str.length; k++) {
      const ch = (str[k].toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "")).replace(/[^a-z0-9]/g, "");
      if (ch) {
        for (const c of ch) { s += c; map.push([ci, k]); }
        if (wStart < 0) wStart = k; wText += ch;
      } else if (wStart >= 0) { wl.push({ w: wText, ci, a: wStart, b: k }); wStart = -1; wText = ""; }
    }
    if (wStart >= 0) wl.push({ w: wText, ci, a: wStart, b: str.length });
    void low;
  });
  return { s, map, words: wl };
}

function findExact(idx, frags) {
  const ranges = [];
  for (const f of frags) {
    const n = normText(f);
    if (n.length < 12) continue;
    const at = idx.s.indexOf(n);
    if (at >= 0) ranges.push([at, at + n.length]);
  }
  return ranges;
}

function bestMatch(idx, context) {
  const ctx = words(context).filter(w => w.length > 2 && !STOP.has(w));
  const set = new Set(ctx);
  if (set.size < 3 || !idx.words.length) return null;
  const n = Math.min(Math.max(ctx.length + 4, 8), 60);
  const W2 = idx.words;
  let best = null;
  const cnt = new Map(); let distinct = 0;
  const addW = (w, d) => { if (!set.has(w)) return; const v = (cnt.get(w) || 0) + d; cnt.set(w, v); if (d > 0 && v === 1) distinct++; if (d < 0 && v === 0) distinct--; };
  for (let i = 0; i < W2.length; i++) {
    addW(W2[i].w, 1);
    if (i >= n) addW(W2[i - n].w, -1);
    if (!best || distinct > best.score) best = { score: distinct, end: i, start: Math.max(0, i - n + 1) };
  }
  if (!best || best.score < Math.max(3, set.size * 0.3)) return null;
  // trim to the first and last matching word
  let a = best.start, b = best.end;
  while (a < b && !set.has(W2[a].w)) a++;
  while (b > a && !set.has(W2[b].w)) b--;
  return { words: [a, b], score: best.score / set.size };
}

// ------------------------------------------------------------------ side panel

const side = () => $("#side");
let spToken = 0;
let spState = null;

let spPdf = null; // the PDF page now shown, so it can be redrawn at a new width
function closeSide() { side().classList.remove("open", "wide"); spState = null; spPdf = null; wideLabel(); }
function wideLabel() { const b = $("#spWide"); if (b) b.textContent = side().classList.contains("wide") ? "Narrow" : "Expand"; }
function toggleWide() {
  side().classList.toggle("wide");
  wideLabel();
  // redraw a PDF page at the new width once the panel has finished resizing
  setTimeout(() => { if (spPdf && spPdf.token === spToken) renderPdfPage(spPdf.token, spPdf.pdf, spPdf.n, spPdf.found, spPdf.mode); }, 320);
}

function openCitation(page, id, noteText, sup) {
  const segs = parseCitation(noteText);
  if (!segs.length) { showSide({ head: `<div class="eyebrow">Citation ${esc(id)}</div><p>${inlineMd(noteText)}</p>`, body: "" }); return; }
  const context = contextFor(sup);
  spState = { page, id, segs, context, seg: 0 };
  showSegment(0);
}

// "at 12:34" on a source note with a YouTube video_url: open it in the YouTube tool at that time (nothing loads until Brian presses Load)
function watchLink(note, loc) {
  const id = note && videoId(note.fm.video_url || ""), m = String(loc || "").match(/\bat ((?:\d{1,2}:)?\d{1,2}:\d{2})\b/);
  return id ? `<a class="chip" href="#/toolbox/youtube/${id}${m ? "@" + m[1].split(":").reduce((a, x) => a * 60 + +x, 0) : ""}">Watch${m ? " at " + m[1] : ""}</a>` : "";
}

function showSegment(i) {
  const st = spState; st.seg = i;
  const s = st.segs[i];
  const note = s.note;
  const isNote = note && note.type === "source-note";
  const original = note ? (isNote ? note.fm.original_file : null) : s.file;
  const tabs = st.segs.length > 1 ? `<div class="sp-segs">${st.segs.map((x, k) => `<button class="chip ${k === i ? "on" : ""}" data-seg="${k}">${esc((x.note ? x.note.title : x.inner).replace(/^Source - /, ""))}</button>`).join("")}</div>` : "";
  const head = `
    <div class="eyebrow">Citation ${esc(st.id)}${s.locator ? " · " + esc(s.locator) : ""}</div>
    <h3>${note ? pageLink(note, note.title) : esc(s.inner)} ${s.rating ? `<span class="rating">${esc(s.rating)}</span>` : note && note.rating ? `<span class="rating">${esc(note.rating)}</span>` : ""}</h3>
    ${note ? `<div class="sp-sub">${esc([note.fm.author, fmtDate(note.fm.date_published)].filter(Boolean).join(" · "))}</div>` : ""}
    ${tabs}
    <div class="sp-tabs"><button class="chip on" data-v="orig">${note && !isNote ? "Cited wiki page" : "Original"}</button>${isNote ? `<button class="chip" data-v="note">Source note</button>` : ""}
      ${original ? `<a class="chip" target="_blank" rel="noopener" id="spExt" href="${vaultUrl(original)}">Open file ↗</a>` : ""}${watchLink(note, s.locator)}</div>
    ${st.context ? `<div class="sp-ctx" title="The sentence on the page that cites this source">Cited for: “${esc(st.context.length > 220 ? st.context.slice(0, 217) + "…" : st.context)}”</div>` : ""}
    <div class="sp-status" id="spStatus"></div>`;
  showSide({ head, body: "" });
  $$(".sp-segs .chip").forEach(b => b.addEventListener("click", () => showSegment(+b.dataset.seg)));
  $$(".sp-tabs .chip[data-v]").forEach(b => b.addEventListener("click", () => {
    $$(".sp-tabs .chip[data-v]").forEach(x => x.classList.toggle("on", x === b));
    if (b.dataset.v === "note") showNote(note); else showOriginal(note, s, original, st.context);
  }));
  showOriginal(note, s, original, st.context);
}

function showSide({ head, body }) {
  $("#spHead").innerHTML = head;
  $("#spBody").innerHTML = body;
  side().classList.add("open");
}

function setStatus(html, kind) { const el = $("#spStatus"); if (el) { el.innerHTML = html; el.className = "sp-status " + (kind || ""); } }

function showNote(note) {
  const r = renderMarkdown(note.body, note);
  $("#spBody").innerHTML = `<div class="md sp-note"><h2>${esc(note.title)}</h2>${r.html}</div>`;
  enhance($("#spBody"));
  setStatus("");
}

async function showOriginal(note, seg, original, context) {
  const token = ++spToken;
  const body = $("#spBody");
  if (note && note.type !== "source-note") {
    // the citation points to a wiki page (e.g. an output citing the wiki): show that page
    const r = renderMarkdown(note.body, note);
    body.innerHTML = `<div class="doc-dark md"><h2>${esc(note.title)}</h2>${r.html}</div>`;
    enhance(body);
    highlightDoc(body, quotesIn(context), context, seg.locator);
    return;
  }
  if (!original) { body.innerHTML = `<p class="dim">This source note does not name an original file.</p>`; return; }
  if (!W.files.includes(original)) {
    const alt = W.fileKey.get(norm(String(original).split("/").pop()));
    if (alt) original = alt; else { body.innerHTML = `<p class="dim">The original file <code>${esc(original)}</code> is not in the vault.</p>`; return; }
  }
  let frags = quotesIn(context);
  const ext = original.split(".").pop().toLowerCase();
  const anchorPage = +((seg.anchor || "").match(/page=(\d+)/) || [])[1] || null;
  try {
    if (ext === "pdf") {
      const off = pageOffset(note);
      const tgt = anchorPage ? { pdfPage: anchorPage } : locatorTarget(seg.locator || "", off);
      await showPdf(token, original, tgt, frags, context);
    } else if (ext === "md" || ext === "txt") {
      const t = await (await fetch(vaultUrl(original))).text();
      if (token !== spToken) return;
      const r = renderMarkdown(t.replace(/^---[\s\S]*?\n---\n/, ""), null);
      body.innerHTML = `<div class="doc md">${r.html}</div>`;
      enhance(body);
      highlightDoc(body, frags, context, seg.locator, noPageNote(seg));
    } else if (ext === "docx") {
      setStatus("Opening the Word file…");
      const buf = await (await fetch(vaultUrl(original))).arrayBuffer();
      const res = await window.mammoth.convertToHtml({ arrayBuffer: buf });
      if (token !== spToken) return;
      body.innerHTML = `<div class="doc md">${res.value}</div>`;
      highlightDoc(body, frags, context, seg.locator, noPageNote(seg));
    } else if (/^(png|jpe?g|gif|svg|webp)$/.test(ext)) {
      body.innerHTML = `<img class="doc-img" src="${vaultUrl(original)}" alt="">`;
      setStatus("Image source: shown in full.");
    } else {
      body.innerHTML = `<p class="dim">This file type can't be shown here. Use “Open file”.</p>`;
    }
  } catch (err) {
    if (token === spToken) body.innerHTML = `<p class="dim">Could not open the original: ${esc(err.message || err)}</p>`;
  }
}

function openFile(rel, page) {
  spState = null;
  const name = rel.split("/").pop();
  const note = W.pages.find(p => p.type === "source-note" && p.fm.original_file === rel);
  showSide({
    head: `<div class="eyebrow">Original file${page ? " · PDF page " + esc(page) : ""}</div><h3>${esc(name)}</h3>
      ${note ? `<div class="sp-sub">${pageLink(note)} ${note.rating ? `<span class="rating">${esc(note.rating)}</span>` : ""}</div>` : ""}
      <div class="sp-tabs"><a class="chip" target="_blank" rel="noopener" href="${vaultUrl(rel)}">Open file ↗</a></div><div class="sp-status" id="spStatus"></div>`,
    body: ""
  });
  showOriginal(note, { anchor: page ? `page=${page}` : "", locator: "" }, rel, "");
}

// ---------- PDF

let pdfjs = null;
const pdfCache = new Map();
async function getPdf(rel) {
  if (!pdfjs) {
    pdfjs = await import("../vendor/pdfjs/pdf.min.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc = "/assets/vendor/pdfjs/pdf.worker.min.mjs";
  }
  if (!pdfCache.has(rel)) {
    const task = pdfjs.getDocument({ url: vaultUrl(rel), cMapUrl: "/assets/vendor/pdfjs/cmaps/", cMapPacked: true, standardFontDataUrl: "/assets/vendor/pdfjs/standard_fonts/" });
    pdfCache.set(rel, { doc: task.promise, text: new Map() });
  }
  const c = pdfCache.get(rel);
  return { doc: await c.doc, text: c.text };
}

async function pageText(pdf, n) {
  if (!pdf.text.has(n)) {
    pdf.text.set(n, (async () => {
      const pg = await pdf.doc.getPage(n);
      const tc = await pg.getTextContent();
      const items = tc.items.filter(it => typeof it.str === "string");
      // join line-end hyphenation: "intel-" + "ligence"
      const chunks = items.map((it, i) => (it.hasEOL && /[a-z]-$/i.test(it.str) && items[i + 1]) ? it.str.slice(0, -1) : it.str + (it.hasEOL ? " " : ""));
      return { items, idx: buildIndex(chunks) };
    })());
  }
  return pdf.text.get(n);
}

async function showPdf(token, rel, tgt, frags, context) {
  setStatus("Opening the PDF…");
  const pdf = await getPdf(rel);
  if (token !== spToken) return;
  const N = pdf.doc.numPages;
  let want = tgt.pdfPage ? Math.min(Math.max(1, tgt.pdfPage), N) : null;

  // chapter-style page numbers (e.g. "p. 1-12"): find the page whose footer prints that number
  if (!want && tgt.chapterPage) {
    for (let n = 1; n <= N && !want; n++) {
      const t = await pageText(pdf, n);
      if (token !== spToken) return;
      if (t.items.some(it => it.str.trim() === tgt.chapterPage)) want = n;
    }
  }

  if (!want && tgt.romanPage) {
    try {
      const labels = await pdf.doc.getPageLabels();
      if (labels) { const i = labels.findIndex(l => String(l).trim().toLowerCase() === tgt.romanPage); if (i >= 0) want = i + 1; }
    } catch (e) { /* no page labels */ }
    for (let n = 1; n <= Math.min(N, 40) && !want; n++) {
      const t = await pageText(pdf, n);
      if (token !== spToken) return;
      if (t.items.some(it => it.str.trim().toLowerCase() === tgt.romanPage)) want = n;
    }
    // not found: search the whole file for the quote instead of claiming no page was cited
    if (!want && frags.length) {
      for (let n = 1; n <= N && !want; n++) {
        const t = await pageText(pdf, n); if (token !== spToken) return;
        if (findExact(t.idx, frags).length) want = n;
      }
    }
    if (!want) { want = 1; tgt.guessed = true; }
  }

  // no page or slide cited: open the whole file at page 1, without searching (fast for any size)
  if (!want) {
    setStatus(`This citation does not cite a specific page or slide, so the whole file is shown from page 1. Use Next to read on.`, "none");
    await renderPdfPage(token, pdf, 1, null, "");
    return;
  }

  let found = null, mode = "";
  const near = [];
  if (want) { near.push(want); for (let d = 1; d <= 4; d++) { if (want + d <= N) near.push(want + d); if (want - d >= 1) near.push(want - d); } }

  if (frags.length) {
    for (const n of near) {
      const t = await pageText(pdf, n); if (token !== spToken) return;
      const rs = findExact(t.idx, frags);
      if (rs.length) { found = { n, ranges: rs }; mode = "exact"; break; }
    }
    // away from the cited page, only a long quote counts: a short quoted phrase matches too many pages
    const longFrags = want ? frags.filter(f => normText(f).length >= 30) : frags;
    if (!found && longFrags.length) {
      // search the whole file; if the quote appears on several pages, take the one nearest the cited page
      frags = longFrags;
      const hits = [];
      for (let n = 1; n <= N; n++) {
        if (near.includes(n)) continue;
        if (n % 20 === 0) setStatus(`Searching the PDF for the quoted text… page ${n} of ${N}`);
        const t = await pageText(pdf, n); if (token !== spToken) return;
        const rs = findExact(t.idx, frags);
        if (rs.length) { hits.push({ n, ranges: rs }); if (!want) break; }
      }
      if (hits.length) {
        hits.sort((a, b) => b.ranges.length - a.ranges.length || Math.abs(a.n - (want || 0)) - Math.abs(b.n - (want || 0)));
        found = hits[0]; mode = "exact";
      }
    }
  }
  if (!found && context) {
    // no exact quote: find the closest passage on or next to the cited page
    let best = null;
    for (const n of near.slice(0, 3)) {
      const t = await pageText(pdf, n); if (token !== spToken) return;
      const bm = bestMatch(t.idx, context);
      if (bm && (!best || bm.score > best.bm.score)) best = { n, bm };
    }
    if (best) { found = { n: best.n, words: best.bm.words }; mode = "best"; }
  }
  const pageNo = found ? found.n : (want || 1);
  const msg = mode === "exact" ? `<b>Exact text highlighted</b> on PDF page ${pageNo}${tgt.printed ? ` (cited as p. ${tgt.printed})` : ""}.`
    : mode === "best" ? `<b>Best match highlighted</b> on PDF page ${pageNo}: the page paraphrases this source, so the highlight shows the closest passage.`
    : want ? `Showing the cited page (PDF page ${pageNo}). No matching text was found to highlight.${tgt.guessed ? " The page offset is not recorded in the source note, so this page may be off by a few." : ""}`
    : `The citation gives no page; showing the first page.${frags.length ? " The quoted text was not found in the PDF." : ""}`;
  setStatus(msg, mode || "none");
  await renderPdfPage(token, pdf, pageNo, found, mode);
}

async function renderPdfPage(token, pdf, n, found, mode) {
  const body = $("#spBody");
  const N = pdf.doc.numPages;
  spPdf = { token, pdf, n, found, mode };
  body.innerHTML = `<div class="pdfbar"><button class="mini" id="pPrev" ${n <= 1 ? "disabled" : ""}>${icon("left", 14)} Prev</button><span>PDF page ${n} of ${N}</span><button class="mini" id="pNext" ${n >= N ? "disabled" : ""}>Next ${icon("right", 14)}</button></div><div class="pdfpage" id="pdfPage"><canvas></canvas></div>`;
  $("#pPrev").addEventListener("click", () => renderPdfPage(token, pdf, n - 1, found, mode));
  $("#pNext").addEventListener("click", () => renderPdfPage(token, pdf, n + 1, found, mode));
  const pg = await pdf.doc.getPage(n);
  if (token !== spToken) return;
  const holder = $("#pdfPage");
  const cssW = holder.clientWidth || 520;
  const base = pg.getViewport({ scale: 1 });
  const vp = pg.getViewport({ scale: cssW / base.width });
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const canvas = $("canvas", holder);
  canvas.width = Math.floor(vp.width * dpr); canvas.height = Math.floor(vp.height * dpr);
  canvas.style.width = vp.width + "px"; canvas.style.height = vp.height + "px";
  holder.style.height = vp.height + "px";
  await pg.render({ canvasContext: canvas.getContext("2d"), viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null }).promise;
  if (token !== spToken) return;
  if (!found || found.n !== n) return;
  const t = await pageText(pdf, n);
  const spans = []; // [itemIndex, charFrom, charTo]
  if (mode === "exact") {
    found.ranges.forEach(([a, b]) => {
      const per = new Map();
      for (let k = a; k < b; k++) { const [ci, ch] = t.idx.map[k]; const v = per.get(ci) || [ch, ch]; per.set(ci, [Math.min(v[0], ch), Math.max(v[1], ch)]); }
      per.forEach((v, ci) => spans.push([ci, v[0], v[1] + 1]));
    });
  } else if (mode === "best") {
    const ws = t.idx.words.slice(found.words[0], found.words[1] + 1);
    const per = new Map();
    ws.forEach(w => { const v = per.get(w.ci) || [w.a, w.b]; per.set(w.ci, [Math.min(v[0], w.a), Math.max(v[1], w.b)]); });
    per.forEach((v, ci) => spans.push([ci, v[0], v[1]]));
  }
  let first = null;
  spans.forEach(([ci, a, b]) => {
    const it = t.items[ci]; if (!it || !it.str.length) return;
    const tx = pdfjs.Util.transform(vp.transform, it.transform);
    const fh = Math.hypot(tx[2], tx[3]);
    const wTot = it.width * vp.scale;
    const f0 = a / it.str.length, f1 = Math.min(1, b / it.str.length);
    const d = document.createElement("div");
    d.className = "hlbox " + (mode === "best" ? "best" : "");
    d.style.left = (tx[4] + wTot * f0 - 1) + "px";
    d.style.top = (tx[5] - fh * 0.92) + "px";
    d.style.width = (wTot * (f1 - f0) + 2) + "px";
    d.style.height = (fh * 1.18) + "px";
    holder.appendChild(d);
    if (!first || parseFloat(d.style.top) < parseFloat(first.style.top)) first = d;
  });
  if (first) body.scrollTop = Math.max(0, first.offsetTop + holder.offsetTop - 120);
}

// ---------- Markdown and Word sources

function noPageNote(seg) {
  const t = locatorTarget(seg.locator || "", 0);
  return t.pdfPage || t.chapterPage ? "" : "This citation does not cite a specific page, so the whole file is shown. ";
}

function highlightDoc(root, frags, context, locator, prefix) {
  const doc = $(".doc, .doc-dark", root) || root;
  const walker = document.createTreeWalker(doc, NodeFilter.SHOW_TEXT);
  const nodes = []; let nd;
  while ((nd = walker.nextNode())) if (nd.nodeValue.trim()) nodes.push(nd);
  const idx = buildIndex(nodes.map(x => x.nodeValue));
  const marks = [];
  const wrap = (ni, a, b, best) => {
    const node = nodes[ni];
    const r = document.createRange(); r.setStart(node, a); r.setEnd(node, b);
    const m = document.createElement("mark"); m.className = "hl" + (best ? " best" : "");
    try { r.surroundContents(m); marks.push(m); } catch (e) { /* crosses an element */ }
  };
  let mode = "";
  const ranges = findExact(idx, frags);
  const pieces = [];
  if (ranges.length) {
    mode = "exact";
    ranges.forEach(([a, b]) => {
      const per = new Map();
      for (let k = a; k < b; k++) { const [ci, ch] = idx.map[k]; const v = per.get(ci) || [ch, ch]; per.set(ci, [Math.min(v[0], ch), Math.max(v[1], ch)]); }
      per.forEach((v, ci) => pieces.push([ci, v[0], v[1] + 1]));
    });
  } else if (context) {
    const bm = bestMatch(idx, context);
    if (bm) {
      mode = "best";
      const per = new Map();
      idx.words.slice(bm.words[0], bm.words[1] + 1).forEach(w => { const v = per.get(w.ci) || [w.a, w.b]; per.set(w.ci, [Math.min(v[0], w.a), Math.max(v[1], w.b)]); });
      per.forEach((v, ci) => pieces.push([ci, v[0], v[1]]));
    }
  }
  // wrap from the end so earlier offsets stay valid
  pieces.sort((x, y) => y[0] - x[0] || y[1] - x[1]).forEach(([ci, a, b]) => wrap(ci, a, b, mode === "best"));
  let target = marks.sort((a, b) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)[0];
  if (!target && locator) {
    const sec = (locator.match(/section\s+(.+)$/i) || [])[1];
    if (sec) target = $$("h1,h2,h3,h4,h5,h6", doc).find(h => norm(h.textContent).includes(norm(sec)));
    if (target) target.classList.add("flash");
  }
  if (target) setTimeout(() => target.scrollIntoView({ block: "center" }), 30);
  setStatus((prefix || "") + (mode === "exact" ? "<b>Exact text highlighted.</b>" : mode === "best" ? "<b>Best match highlighted</b>: the page paraphrases this source, so the highlight shows the closest passage." : target ? "Showing the cited section. No matching text was found to highlight." : "No matching text was found to highlight."), mode || "none");
}

// ------------------------------------------------------------------ search

let sel = -1;
function closeSearch() { const r = $("#results"); if (r) r.classList.remove("open"); sel = -1; }

function doSearch(q) {
  const box = $("#results");
  const terms = words(q);
  if (!terms.length) { closeSearch(); return; }
  const nq = norm(q);
  const hits = [];
  for (const p of W.pages) {
    if (p.type === "meta" && !["schema.md", "ontology.md"].includes(p.path.split("/").pop())) continue;
    const t = norm(p.title), al = norm(p.aliases.join(" | ")), body = norm(p.text);
    const all = t + " " + al + " " + body;
    if (!terms.every(w => all.includes(w))) continue;
    let score = 0;
    if (t === nq || p.aliases.some(a => norm(a) === nq)) score += 200;
    if (t.startsWith(nq)) score += 100; else if (t.includes(nq)) score += 60;
    if (al.includes(nq)) score += 50;
    terms.forEach(w => { if (t.includes(w)) score += 15; if (al.includes(w)) score += 8; });
    if (body.includes(nq)) score += 10;
    if (p.type === "source-note") score -= 5;
    let snip = "";
    if (!t.includes(nq)) {
      const at = body.indexOf(terms[0]);
      if (at >= 0) snip = p.text.slice(Math.max(0, at - 50), at + 110);
    }
    hits.push({ p, score, snip });
  }
  hits.sort((a, b) => b.score - a.score || sortTitle(a.p, b.p));
  const mark = s => { let h = esc(s); terms.forEach(w => { h = h.replace(new RegExp(`(${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi"), "<mark>$1</mark>"); }); return h; };
  box.innerHTML = hits.length ? hits.slice(0, 14).map((h, i) => `<a href="#/p/${enc(h.p.path)}" data-i="${i}">
      <div class="r-title">${dot(h.p.status)} ${mark(h.p.title)}</div>
      <div class="r-meta" style="color:${(TYPES[h.p.type] || [0, "#8fa3b5"])[1]}">${esc((TYPES[h.p.type] || ["Page"])[0])}${h.p.courses.length ? " · " + esc(h.p.courses.join(", ")) : ""}${h.p.aliases.length ? ` · <span class="dim">${mark(h.p.aliases.join(", "))}</span>` : ""}</div>
      ${h.snip ? `<div class="r-snip">…${mark(h.snip)}…</div>` : ""}</a>`).join("") + (hits.length > 14 ? `<div class="r-more">${hits.length - 14} more matches. Keep typing to narrow them down.</div>` : "")
    : `<div class="r-more">No pages match “${esc(q)}”. The wiki may not cover this yet.</div>`;
  box.classList.add("open");
  sel = -1;
}

function moveSel(d) {
  const items = $$("#results a");
  if (!items.length) return;
  sel = (sel + d + items.length) % items.length;
  items.forEach((a, i) => a.classList.toggle("sel", i === sel));
  items[sel].scrollIntoView({ block: "nearest" });
}

// ------------------------------------------------------------------ Obsidian

function obsidianUrl(p) {
  if (!W.vault) return "";
  const full = (W.vault.replace(/[\\/]+$/, "") + "/" + p.path).replace(/\//g, "\\");
  return "obsidian://open?path=" + encodeURIComponent(full);
}

function pageFromHref(href) {
  const m = String(href || "").match(/^#\/p\/([^~]+)/);
  return m ? W.byPath.get(decodeURIComponent(m[1])) : null;
}

// ------------------------------------------------------------------ hover previews

function wirePreviews() {
  const card = document.createElement("div");
  card.className = "preview"; card.setAttribute("role", "tooltip");
  document.body.appendChild(card);
  let timer = null, cur = null;
  const hide = () => { clearTimeout(timer); card.classList.remove("show"); cur = null; };
  document.addEventListener("mouseover", e => {
    const a = e.target.closest("a.wl[href^='#/p/'], sup.fn a[data-note]");
    if (!a || a === cur) return;
    if (a.closest(".results, .brief-nav")) return;
    cur = a; clearTimeout(timer);
    timer = setTimeout(() => {
      const html = previewFor(a);
      if (!html || cur !== a) return;
      card.innerHTML = html;
      card.classList.add("show");
      const r = a.getBoundingClientRect(), cw = card.offsetWidth, ch = card.offsetHeight;
      let x = Math.min(Math.max(8, r.left), window.innerWidth - cw - 12);
      let y = r.bottom + 8;
      if (y + ch > window.innerHeight - 8) y = Math.max(8, r.top - ch - 8);
      card.style.left = x + "px"; card.style.top = y + "px";
    }, 280);
  });
  document.addEventListener("mouseout", e => {
    const a = e.target.closest("a.wl, sup.fn a");
    if (a && a === cur && !a.contains(e.relatedTarget)) hide();
  });
  window.addEventListener("scroll", hide, true);
  document.addEventListener("pointerdown", hide);
  window.addEventListener("hashchange", hide);
}

function previewFor(a) {
  if (a.matches("sup.fn a")) {
    const note = a.dataset.note || "";
    const segs = parseCitation(note);
    const extra = segs.filter(s => s.note && s.note.type === "source-note").map(s => {
      const n = s.note;
      return `<div class="pv-src"><b>${esc(n.title.replace(/^Source - /, ""))}</b> ${n.rating ? `<span class="rating">${esc(n.rating)}</span>` : ""}<div class="dim">${esc([n.fm.author, fmtDate(n.fm.date_published)].filter(Boolean).join(" · "))}</div></div>`;
    }).join("");
    return `<div class="pv-eyebrow">Citation ${esc(a.dataset.fn)}</div><div class="pv-note">${inlineMd(note)}</div>${extra}<div class="pv-hint">Click to open the source at the cited text</div>`;
  }
  const p = pageFromHref(a.getAttribute("href"));
  if (!p) return "";
  const [label, color] = TYPES[p.type] || ["Page", "#8fd3ff"];
  const rels = p.out.length + (W.inTyped.get(p.path) || []).length;
  return `<div class="pv-eyebrow" style="color:${color}">${esc(label)}${p.fm.category ? " · " + esc(p.fm.category) : ""}</div>
    <div class="pv-title">${esc(p.title)}</div>
    <div class="pv-meta">${statusBadge(p.status)} ${p.rating ? `<span class="rating">${esc(p.rating)}</span>` : ""} ${courseBadges(p.courses)}</div>
    ${p.aliases.length ? `<div class="pv-alias">also ${esc(p.aliases.slice(0, 4).join(" · "))}</div>` : ""}
    <div class="pv-snip">${esc(p.fm.use_case || p.fm.question || p.snippet || "")}</div>
    <div class="pv-hint">${rels} typed relationship${rels === 1 ? "" : "s"} · ${p.cites.length} source${p.cites.length === 1 ? "" : "s"} cited</div>`;
}

// ------------------------------------------------------------------ verification desk

function daysSince(d) {
  const t = Date.parse(String(d || ""));
  return isNaN(t) ? null : Math.floor((Date.now() - t) / 86400000);
}

function healthChecks() {
  const content = W.pages.filter(p => p.type !== "meta");
  const index = { body: W.pages.filter(p => p.path.startsWith("00-meta/index")).map(p => p.body).join("\n") };
  const R = {
    broken: { label: "Broken links", help: "Links to a page or file that does not exist", items: [] },
    fnMissing: { label: "Citations with no footnote", help: "A [^n] in the text with no matching footnote", items: [] },
    fnUnused: { label: "Unused footnotes", help: "A footnote that nothing in the text cites", items: [] },
    fnRating: { label: "Footnotes without a rating", help: "A footnote that cites a source but gives no Admiralty rating", items: [] },
    alias: { label: "Alias collisions", help: "One name used by two pages", items: [] },
    noIndex: { label: "Pages missing from the index", help: "Pages not listed in 00-meta/index.md", items: [] },
    indexStatus: { label: "Index status out of sync", help: "The index shows a different status than the page", items: [] },
    stale: { label: "Stale drafts", help: "Drafts not updated in over 30 days", items: [] },
    props: { label: "Missing properties", help: "Pages missing type, title, status, created or updated", items: [] },
    orphans: { label: "Orphan pages", help: "Pages no other page links to (the index aside)", items: [] },
    bias: { label: "Sources without a bias check", help: "Source notes with no bias_check date (schema section 9)", items: [], noRisk: true }
  };
  const inbound = new Map();
  for (const p of content) {
    const body = p.body.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
    const rel = RELS.map(r => list(p.fm[r[0]]).join(" ")).join(" ") + " " + list(p.fm.sources).join(" ");
    for (const inner of [...linkTargets(body), ...linkTargets(rel)]) {
      const l = splitLink(inner);
      if (!l.target) continue;
      const r = resolve(l.target);
      if (!r) R.broken.items.push({ p, note: `[[${l.target}]]` });
      else if (r.page && r.page !== p) { if (!inbound.has(r.page.path)) inbound.set(r.page.path, new Set()); inbound.get(r.page.path).add(p.path); }
    }
    const refs = new Set((body.replace(/^\[\^[^\]]+\]:.*$/gm, "").match(/\[\^([^\]]+)\]/g) || []).map(x => x.slice(2, -1)));
    const defs = new Map();
    (body.match(/^\[\^([^\]]+)\]:.*$/gm) || []).forEach(l => { const m = l.match(/^\[\^([^\]]+)\]:\s*(.*)$/); defs.set(m[1], m[2]); });
    refs.forEach(id => { if (!defs.has(id)) R.fnMissing.items.push({ p, note: `[^${id}]` }); });
    defs.forEach((txt, id) => {
      if (!refs.has(id)) R.fnUnused.items.push({ p, note: `[^${id}]` });
      if (/\[\[/.test(txt) && !/\b[A-F][1-6]\b/.test(txt)) R.fnRating.items.push({ p, note: `[^${id}]` });
    });
    for (const k of ["type", "title", "status", "created", "updated"]) if (p.fm[k] == null || p.fm[k] === "") { R.props.items.push({ p, note: k }); }
    if (p.type === "source-note" && !p.fm.bias_check) R.bias.items.push({ p, note: "" });
    const age = daysSince(p.fm.updated);
    if (p.status === "draft" && age != null && age > 30) R.stale.items.push({ p, note: `${age} days` });
  }
  const names = new Map();
  for (const p of content) for (const n of new Set([norm(p.title), ...p.aliases.map(norm)])) { if (!names.has(n)) names.set(n, new Set()); names.get(n).add(p); }
  names.forEach((ps, n) => { if (ps.size > 1) R.alias.items.push({ p: [...ps][0], note: `“${n}” is also on ${[...ps].slice(1).map(x => x.title).join(", ")}` }); });
  if (index) {
    const listed = new Map();
    index.body.split(/\r?\n/).forEach(line => {
      const m = line.match(/^\s*-\s*\[\[([^\]]+?)\]\].*—\s*(verified|draft|disputed|archived)\s*$/);
      if (!m) return;
      const r = resolve(splitLink(m[1].replace(/\\\|/g, "|")).target);
      if (r && r.page) listed.set(r.page.path, m[2]);
    });
    for (const p of content) {
      if (!listed.has(p.path)) R.noIndex.items.push({ p, note: "" });
      else if (listed.get(p.path) !== p.status) R.indexStatus.items.push({ p, note: `index says ${listed.get(p.path)}, page is ${p.status}` });
    }
  }
  // links from meta files count too (e.g. the gold questions are reached from the evaluation file), except the index, log and handoff
  for (const m of W.pages.filter(x => x.type === "meta" && !/(^00-meta\/(index|log)|session-handoff\.md$)/.test(x.path)))
    for (const inner of linkTargets(m.body)) { const r = resolve(splitLink(inner).target); if (r && r.page) { if (!inbound.has(r.page.path)) inbound.set(r.page.path, new Set()); inbound.get(r.page.path).add(m.path); } }
  const tabPages = new Set(["about reach", "using reach with an llm"]); // shown on the About and Usage tabs
  for (const p of content) if (!inbound.has(p.path) && p.type !== "course-hub" && !tabPages.has(norm(p.title))) R.orphans.items.push({ p, note: "" });
  return R;
}

// ------------------------------------------------------------------ reviewing one page (Brian's click, one page at a time)

let RISK = { at: null, map: new Map() };
// why a draft is risky to leave unchecked, and how much (Brian's review desk orders by this)
function reviewRisk(p) {
  if (RISK.at !== W.loadedAt) {
    RISK = { at: W.loadedAt, map: new Map() };
    const flags = new Map(); Object.values(healthChecks()).filter(c => !c.noRisk).forEach(c => c.items.forEach(i => { if (!flags.has(i.p.path)) flags.set(i.p.path, []); flags.get(i.p.path).push(c.label); }));
    for (const q of W.pages) {
      if (q.type === "meta" || !["draft", "disputed"].includes(q.status)) continue;
      const why = []; let n = 0;
      const add = (pts, t) => { n += pts; why.push(t); };
      if (q.status === "disputed") add(50, "disputed");
      if (q.fm.last_verified) add(12, "changed since verified");
      const f = flags.get(q.path) || []; if (f.length) add(6 * f.length, `${f.length} health flag${f.length === 1 ? "" : "s"}`);
      const fns = q.body.match(/^\[\^[^\]]+\]:.*$/gm) || [], low = fns.filter(l => /\(([D-F][1-6]|[A-F][4-6])\)/.test(l)).length;
      if (low) add(4 * low, `${low} low-rated citation${low === 1 ? "" : "s"}`);
      const ai = (q.body.match(/AI-proposed judgment/g) || []).length; if (ai) add(3 * ai, `${ai} AI-proposed judgment${ai === 1 ? "" : "s"}`);
      const deps = new Set([...(W.inTyped.get(q.path) || []).map(o => o.page || o), ...(W.inLinks.get(q.path) || [])].filter(x => x && x.status === "verified").map(x => x.path)).size;
      if (deps) add(Math.min(20, 2 * deps), `${deps} verified page${deps === 1 ? "" : "s"} link${deps === 1 ? "s" : ""} to it`);
      if (fns.length) n += Math.min(10, fns.length / 2);
      const age = daysSince(q.fm.updated); if (age > 30) add(5, `waiting ${age} days`);
      RISK.map.set(q.path, { n: Math.round(n), why, cites: fns.length });
    }
  }
  return RISK.map.get(p.path) || { n: 0, why: [], cites: 0 };
}
const reviewOrder = () => { try { return sessionStorage.getItem("reach.queue.order") || "risk"; } catch (e) { return "risk"; } };
function reviewSort(a, b) {
  if (reviewOrder() === "risk") return reviewRisk(b).n - reviewRisk(a).n || String(a.fm.updated || "").localeCompare(String(b.fm.updated || "")) || sortTitle(a, b);
  return (a.status === "disputed" ? -1 : 0) - (b.status === "disputed" ? -1 : 0) || String(a.fm.updated || "").localeCompare(String(b.fm.updated || "")) || sortTitle(a, b);
}
function reviewQueue() {
  let t = ""; try { t = sessionStorage.getItem("reach.queue") || ""; } catch (e) { /* storage unavailable */ }
  return W.pages.filter(p => p.type !== "meta" && (p.status === "draft" || p.status === "disputed") && (!t || p.type === t)).sort(reviewSort);
}
function reviewNext(p, step) {
  const q = reviewQueue(), i = q.findIndex(x => x.path === p.path);
  if (i < 0) return q[0] || null;
  return q.length > 1 ? q[(i + step + q.length) % q.length] : null;
}
function reviewNav(p) {
  const n = reviewNext(p, 1), b = reviewNext(p, -1), q = reviewQueue(), i = q.findIndex(x => x.path === p.path);
  return `<span class="rv-nav"><a class="act sm" href="#/verify">Review desk</a>${b ? `<a class="act sm" href="#/p/${enc(b.path)}">${icon("left", 14)} Previous</a>` : ""}${n ? `<a class="act sm" href="#/p/${enc(n.path)}" id="rvNext">Next ${icon("right", 14)}</a>` : ""}<span class="dim small">${i >= 0 ? `${i + 1} of ${q.length} waiting` : `${q.length} waiting`}</span></span>`;
}
function reviewTopHtml(p) {
  if (p.type === "meta" || p.status !== "draft" && p.status !== "disputed") return "";
  return `<div class="rv-top">${reviewNav(p)}<a class="rv-jump" href="#" id="rvJump">Go to the checks ${icon("arrowD", 14)}</a></div>${p.fm.last_verified ? `<details class="rv-changes" id="rvChanges" open><summary><b>What changed since you verified it</b> <span class="dim small">on ${esc(fmtDate(p.fm.last_verified))}</span></summary><div class="rv-diff"><p class="dim small">Reading the history…</p></div></details>` : ""}`;
}
async function reviewChanges(p) {
  const box = $("#rvChanges .rv-diff"); if (!box) return;
  let d; try { const r = await fetch("/api/changes?path=" + encodeURIComponent(p.path), { cache: "no-store" }); d = await r.json(); } catch (e) { d = { found: false, why: "REACH needs a restart to show this." }; }
  if (!$("#rvChanges")) return;
  if (!d.found) { box.innerHTML = `<p class="small dim">${esc(d.why || "Not found.")} Review the whole page.</p>`; return; }
  const lines = d.diff.filter(l => !/^(\+\+\+|---)/.test(l));
  const body = lines.filter(l => /^[+-]/.test(l) && !/^[+-](status|updated|verified_on|last_verified):/.test(l));
  box.innerHTML = `<p class="small dim">Compared with the version you verified (commit ${esc(d.commit)}, ${esc(d.date)}). Removed lines are struck through; added lines are green. Status and date lines are left out.</p>${body.length ? `<pre class="rv-pre">${lines.filter(l => !/^[+-](status|updated|verified_on|last_verified):/.test(l)).map(l => l.startsWith("@@") ? `<span class="d-at">…</span>` : l.startsWith("+") ? `<ins>${esc(l.slice(1)) || " "}</ins>` : l.startsWith("-") ? `<del>${esc(l.slice(1)) || " "}</del>` : `<span class="d-ctx">${esc(l.slice(1)) || " "}</span>`).join("")}</pre>${d.cut ? `<p class="small dim">Long change: the rest is not shown.</p>` : ""}` : `<p class="small">Only the status and dates changed.</p>`}`;
}
function reviewHtml(p) {
  if (p.type === "meta" || !["draft", "verified", "disputed"].includes(p.status)) return "";
  const flags = Object.values(healthChecks()).flatMap(c => c.items.filter(i => i.p.path === p.path).map(i => `${c.label}${i.note ? ": " + i.note : ""}`));
  const flagHtml = flags.length ? `<p class="rv-flags"><b>Health flags on this page:</b> ${flags.map(esc).join(" · ")}</p>` : `<p class="dim small">No health flags on this page.</p>`;
  if (p.status === "disputed") return `<section class="review" id="review"><div class="eyebrow">Review</div>${flagHtml}<p>This page is disputed. Its contradiction has to be resolved first (schema section 4), so it cannot be verified here.</p>${reviewNav(p)}</section>`;
  if (p.status === "verified") return `<section class="review" id="review"><div class="eyebrow">Review</div>${flagHtml}<p>Verified by Brian${p.fm.verified_on ? " on " + esc(fmtDate(p.fm.verified_on)) : ""}.</p><div class="rv-act"><button class="act sm" type="button" id="rvDraft">Return to draft</button>${reviewNav(p)}</div><p class="rv-msg" id="rvMsg" role="status"></p></section>`;
  return `<section class="review" id="review"><div class="eyebrow">Review this page</div>${flagHtml}
    ${p.fm.last_verified ? `<p class="small dim">Last verified ${esc(fmtDate(p.fm.last_verified))}; changed since.</p>` : ""}
    <label><input type="checkbox" class="rv-c"> <span><b>Claims</b> match the source at the cited locator.</span></label>
    <label><input type="checkbox" class="rv-c"> <span><b>Links and relationships</b> are correct.</span></label>
    <label><input type="checkbox" class="rv-c"> <span><b>Content</b> is accurate, complete for its scope, and in plain language.</span></label>
    <div class="rv-act"><button class="act rv-ok" type="button" id="rvVerify" disabled>${icon("check", 14)} Verify this page</button>${reviewNav(p)}</div>
    <p class="rv-msg" id="rvMsg" role="status"></p></section>`;
}
async function sendStatus(p, action, checks) {
  const msg = $("#rvMsg");
  $$("#review button").forEach(b => b.disabled = true);
  const next = reviewNext(p, 1);
  try {
    const r = await fetch("/api/status", { method: "POST", headers: { "Content-Type": "application/json", "X-REACH": "brian-click" }, body: JSON.stringify({ path: p.path, action, checks, sha: p.sha }) });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || "not saved");
    await loadWiki();
    render(true);
    const m = $("#rvMsg"), n = action === "verify" && next && W.byPath.get(next.path);
    if (m) m.innerHTML = action === "verify" ? `Verified.${n ? ` <a href="#/p/${enc(n.path)}">Next draft: ${esc(n.title)} ${icon("right", 14)}</a>` : " Nothing else is waiting."}` : "Returned to draft.";
  } catch (e) {
    const text = "Not changed: " + e.message;
    await loadWiki().catch(() => {});
    render(true);
    const m = $("#rvMsg") || msg; if (m) { m.textContent = text; m.classList.add("bad"); }
  }
}
function wireReview(p) {
  if (p.fm.last_verified && p.status !== "verified") reviewChanges(p);
  const j = $("#rvJump"); if (j) j.addEventListener("click", e => { e.preventDefault(); $("#review").scrollIntoView({ behavior: "smooth", block: "center" }); });
  const v = $("#rvVerify"), cs = $$(".rv-c");
  cs.forEach(c => c.addEventListener("change", () => { v.disabled = !cs.every(x => x.checked); }));
  if (v) v.addEventListener("click", () => sendStatus(p, "verify", cs.map(x => x.checked)));
  const d = $("#rvDraft"); if (d) d.addEventListener("click", () => sendStatus(p, "draft"));
}

function renderVerify() {
  const content = W.pages.filter(p => p.type !== "meta");
  const count = s => content.filter(p => p.status === s).length;
  const ver = count("verified"), dr = count("draft"), dis = count("disputed");
  const queue = content.filter(p => p.status === "draft" || p.status === "disputed").sort(reviewSort);
  const Hc = healthChecks();
  const issues = Object.values(Hc).filter(c => !c.noRisk).reduce((n, c) => n + c.items.length, 0);
  const types = [...new Set(queue.map(p => p.type))].sort();
  const pct = content.length ? Math.round(ver / content.length * 100) : 0, ord = reviewOrder();
  const back = queue.filter(p => p.fm.last_verified).length;
  view().innerHTML = toolPage("verify", `
    <section class="panel">
      <div class="stats stats5">
        <div class="stat"><b>${pct}%</b><span>Verified (${ver} of ${content.length})</span></div>
        <div class="stat"><b>${dr}</b><span>Drafts to review</span></div>
        <div class="stat"><b>${back}</b><span>Returning, changed</span></div>
        <div class="stat"><b>${dis}</b><span>Disputed</span></div>
        <div class="stat"><b>${issues}</b><span>Health flags</span></div>
      </div>
      <div class="verify-bar"><span class="vb-v" style="width:${ver / Math.max(1, content.length) * 100}%"></span><span class="vb-d" style="width:${dr / Math.max(1, content.length) * 100}%"></span><span class="vb-x" style="width:${dis / Math.max(1, content.length) * 100}%"></span></div>
      <div class="tm-sec">Your verifications</div><div id="vCount"><p class="dim small">Reading the log…</p></div>
    </section>
    <section class="panel">
      <div class="tm-head"><div class="tm-sec">Review queue · ${ord === "risk" ? "riskiest first" : "oldest first"}</div>
        <div class="chips" id="vo"><button class="chip ${ord === "risk" ? "on" : ""}" data-o="risk">Riskiest first</button><button class="chip ${ord === "old" ? "on" : ""}" data-o="old">Oldest first</button></div></div>
      <div class="filters"><span class="chips" id="vq"><button class="chip on" data-t="">All ${queue.length}</button>${types.map(t => `<button class="chip" data-t="${t}">${esc((TYPES[t] || ["Page"])[0])} ${queue.filter(p => p.type === t).length}</button>`).join("")}</span></div>
      ${queue.length ? `<div class="tablewrap"><table class="srctable queue"><thead><tr><th>Page</th><th>Risk</th><th>Why</th><th>Waiting</th><th></th></tr></thead><tbody>
      ${queue.map(p => { const d = daysSince(p.fm.updated), r = reviewRisk(p); return `<tr data-t="${p.type}">
        <td>${dot(p.status)} ${pageLink(p)} ${courseBadges(p.courses)}<div class="dim small">${esc((TYPES[p.type] || ["Page"])[0])} · ${r.cites} citation${r.cites === 1 ? "" : "s"}</div></td>
        <td class="nowrap"><span class="risk ${r.n >= 30 ? "hi" : r.n >= 12 ? "mid" : "lo"}">${r.n}</span></td><td class="small">${esc(r.why.join(" · ") || "–")}</td>
        <td class="nowrap ${d > 30 ? "stale" : d > 14 ? "aging" : ""}">${d == null ? "" : d + " d"}</td>
        <td class="nowrap"><a class="act sm primary" href="#/p/${enc(p.path)}" title="Read and verify this page here">Review</a> <a class="act sm" href="${esc(obsidianUrl(p))}" title="Open in Obsidian to verify">Obsidian</a> <button class="act sm" data-brief="${esc(p.path)}" title="Review as a brief">Brief</button></td></tr>`; }).join("")}
      </tbody></table></div>` : `<div class="empty-state">Nothing is waiting. Every page is verified.</div>`}
    </section>
    <section class="panel"><div class="tm-sec">Wiki health · live lint</div>
      ${Object.values(Hc).map(c => `<details class="hc ${c.items.length ? "warn" : "ok"}"><summary><span class="hc-n">${c.items.length || icon("check", 13)}</span><span>${esc(c.label)}<span class="hc-help">${esc(c.help)}</span></span></summary>
        ${c.items.length ? `<ul class="plain">${c.items.slice(0, 60).map(i => `<li>${pageLink(i.p)} <span class="dim small">${esc(i.note)}</span></li>`).join("")}${c.items.length > 60 ? `<li class="dim">…and ${c.items.length - 60} more</li>` : ""}</ul>` : ""}</details>`).join("")}
    </section>`, { after: `<div class="tg-h">Your three checks</div><ol class="tg-tips"><li><b>Claims</b> match the source at the cited locator.</li><li><b>Links and relationships</b> are correct.</li><li><b>Content</b> is accurate, complete for its scope, and plain.</li></ol>` });
  $$("#vo .chip").forEach(b => b.addEventListener("click", () => { try { sessionStorage.setItem("reach.queue.order", b.dataset.o); } catch (e) { /* storage unavailable */ } renderVerify(); }));
  $$("#vq .chip").forEach(b => b.addEventListener("click", () => {
    $$("#vq .chip").forEach(x => x.classList.toggle("on", x === b));
    try { sessionStorage.setItem("reach.queue", b.dataset.t); } catch (e) { /* storage unavailable */ }
    $$(".queue tbody tr").forEach(r => r.hidden = b.dataset.t && r.dataset.t !== b.dataset.t);
  }));
  $$("[data-brief]").forEach(b => b.addEventListener("click", () => openBrief(W.byPath.get(b.dataset.brief))));
  let kept = ""; try { kept = sessionStorage.getItem("reach.queue") || ""; } catch (e) { /* storage unavailable */ }
  const keptChip = kept && $$("#vq .chip").find(b => b.dataset.t === kept);
  if (keptChip) keptChip.click(); else if (kept) { try { sessionStorage.removeItem("reach.queue"); } catch (e) { /* storage unavailable */ } }
  verifyCount();
}
// how much Brian has verified, by week, from the outbox log of his clicks
async function verifyCount() {
  let rows = []; try { const r = await fetch("/api/verifications", { cache: "no-store" }); if (r.ok) rows = (await r.json()).rows || []; } catch (e) { /* older server */ }
  const box = $("#vCount"); if (!box) return;
  const v = rows.filter(r => r.to === "verified"), back = rows.filter(r => r.to === "draft");
  const wk = t => { const d = new Date(t.slice(0, 10) + "T12:00:00"); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toLocaleDateString("en-CA"); };
  const weeks = [...Array(12)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - 7 * (11 - i)); return d.toLocaleDateString("en-CA"); });
  const per = weeks.map(w => v.filter(r => wk(r.at) === w).length), mx = Math.max(4, ...per), W2 = 600, H2 = 120, bw = W2 / 12;
  const today = localDate(), thisWeek = per[11], days = new Set(v.map(r => r.at.slice(0, 10))).size;
  box.innerHTML = `<div class="tm-bar"><span class="flag ok">${v.length} verified in all</span><span class="flag ok">${v.filter(r => r.at.startsWith(today)).length} today</span><span class="flag ok">${thisWeek} this week</span><span class="flag dim">${back.length} returned to draft</span><span class="small dim">${days ? `on ${days} day${days === 1 ? "" : "s"}` : ""}</span></div>
    <svg class="study-chart" viewBox="0 0 ${W2} ${H2}" width="100%" role="img" aria-label="Pages verified per week, last 12 weeks"><line x1="0" x2="${W2}" y1="${H2 - 18}" y2="${H2 - 18}" class="sc-axis"/>${per.map((n, i) => n ? `<g><rect x="${(i * bw + 4).toFixed(1)}" y="${(H2 - 18 - n / mx * (H2 - 30)).toFixed(1)}" width="${(bw - 8).toFixed(1)}" height="${(n / mx * (H2 - 30)).toFixed(1)}" rx="2" class="sc-ok"/><text x="${(i * bw + bw / 2).toFixed(1)}" y="${(H2 - 22 - n / mx * (H2 - 30)).toFixed(1)}" text-anchor="middle">${n}</text><title>Week of ${weeks[i]}: ${n}</title></g>` : "").join("")}${[0, 4, 8, 11].map(i => `<text x="${(i * bw + bw / 2).toFixed(1)}" y="${H2 - 4}" text-anchor="middle">${weeks[i].slice(5)}</text>`).join("")}</svg>
    <p class="small dim">Pages verified per week, from ~/REACH-outbox/verifications.csv (your clicks in the site and the Obsidian plugin).</p>`;
}

// ------------------------------------------------------------------ knowledge map
// Design record 2026-11-18, section 5: dragged nodes stay put (or spring back, a setting), click again or Esc to
// deselect, shift-click for several, focus lock, path ends picked on the map, alternative paths, a path finder
// that works across filters, and a grid-based layout so the map stays fast with thousands of pages.

const MAP = {
  pos: new Map(), raf: 0, k: 1, tx: 0, ty: 0, sel: [], pathSet: null, paths: [], touched: false,
  opts: null, extra: new Set(), lock: false, alpha: 0, pickNext: "a", set: null
};
const MAP_SET_DEFAULT = { three: false, glow: true, flow: true, hover: true, still: false, arrange: "free", spring: false, labels: "auto", arrows: true, animate: true };
MAP.set = (() => { try { return { ...MAP_SET_DEFAULT, ...JSON.parse(localStorage.getItem("reach.map.settings") || "{}") }; } catch (e) { return { ...MAP_SET_DEFAULT }; } })();
function mapSaveSettings() { try { localStorage.setItem("reach.map.settings", JSON.stringify(MAP.set)); } catch (e) { /* storage unavailable */ } }

// the map's opening view: every page type on, all courses, any status, sources and plain links off
function mapDefaults() {
  return { types: new Set(["term", "concept", "framework", "technique", "entity", "course-hub", "prompt", "workflow", "guide", "output", "perspective", "worldview", "religion"]), sources: false, links: false, course: "", status: "", via: "any" };
}
MAP.opts = mapDefaults();

// Reset: back to the opening view, with the path, search and selection cleared and a fresh layout
function mapReset() {
  MAP.opts = mapDefaults(); MAP.sel = []; MAP.pathSet = null; MAP.paths = []; MAP.focus = null; MAP.pos.clear(); MAP.touched = false; MAP.extra.clear(); MAP.lock = false;
  if (location.hash !== "#/map") location.hash = "#/map"; else renderMap("");
}

function mapKeep(p, o) {
  if (p.type === "meta") return false;
  if (MAP.extra.has(p.path)) return true;
  return (p.type === "source-note" ? o.sources : o.types.has(p.type)) && (!o.course || p.courses.includes(o.course)) && (!o.status || p.status === o.status);
}

// edges among a set of pages; kinds: typed relationships always, citations and plain links when asked
function mapEdges(set, cites, links) {
  const edges = [], seen = new Set();
  const add = (a, b, rel) => {
    if (!set.has(a.path) || !set.has(b.path) || a === b) return;
    const k = a.path + "|" + b.path + "|" + rel; if (seen.has(k)) return; seen.add(k);
    edges.push({ s: a.path, t: b.path, rel });
  };
  W.pages.forEach(p => {
    if (!set.has(p.path)) return;
    p.out.forEach(x => add(p, x.page, x.rel));
    if (cites) p.cites.forEach(c => add(p, c, "cites"));
    if (links) p.mentions.forEach(m => add(p, m, "links"));
  });
  return edges;
}

function mapGraph() {
  const o = MAP.opts;
  const nodes = W.pages.filter(p => mapKeep(p, o));
  const set = new Set(nodes.map(p => p.path));
  return { nodes, edges: mapEdges(set, o.sources, o.links) };
}

function renderMap(sub) {
  const content = W.pages.filter(p => p.type !== "meta");
  const types = Object.keys(TYPES).filter(t => t !== "meta" && t !== "source-note" && content.some(p => p.type === t));
  const courses = [...new Set(content.flatMap(p => p.courses))].sort();
  const S = MAP.set;
  const cnt = t => content.filter(p => p.type === t).length;
  const secs = mapSecs(), G = GUIDES.map;
  const sec = (k, title, body, extra = "") => `<details class="mx-sec" data-sec="${k}" ${secs[k] !== false ? "open" : ""}><summary><span>${title}</span>${extra}${icon("down", 14)}</summary><div class="mx-body">${body}</div></details>`;
  view().innerHTML = `<div class="mapx ${mapSideOff() ? "side-off" : ""}">
    <aside class="mx-side" aria-label="Map controls">
      <div class="mx-head"><div><div class="eyebrow"><a href="#/toolbox">Toolbox</a></div><h1>Knowledge map</h1><div class="mx-count" id="mCount"></div></div>
        <button class="mini" id="mSideX" type="button" title="Hide this panel" aria-label="Hide this panel">${icon("left", 14)}</button></div>
      <div class="mx-scroll">
        ${sec("find", "Find a page", `<div class="filter-ico">${icon("search", 14)}<input id="mFind" class="filter" list="mList" placeholder="Type a page name"></div>`)}
        ${sec("path", "Connect two ideas", `<div class="mx-path"><input id="mA" class="filter" list="mList" placeholder="From, e.g. Money Laundering"><button class="mini" id="mSwap" type="button" title="Swap start and end" aria-label="Swap start and end">⇅</button><input id="mB" class="filter" list="mList" placeholder="To, e.g. Critical Thinking"></div>
          <div class="mx-row"><select id="mVia" class="filter sel" title="Which connections a path may use"><option value="any">Any connection</option><option value="typed" ${MAP.opts.via === "typed" ? "selected" : ""}>Typed relationships only</option></select><button class="act primary" id="mGo" type="button">Find path</button></div>
          <div id="mPath" class="map-result"></div>`)}
        ${sec("layers", "Layers", `<div class="mx-layers" id="mTypes">${types.map(t => `<label class="mx-lay"><input type="checkbox" data-t="${t}" ${MAP.opts.types.has(t) ? "checked" : ""}><i style="background:${TYPES[t][1]}"></i><span>${esc(TYPES[t][0])}</span><b>${cnt(t)}</b></label>`).join("")}
            <label class="mx-lay"><input type="checkbox" data-x="sources" ${MAP.opts.sources ? "checked" : ""}><i style="background:${TYPES["source-note"][1]}"></i><span>Sources</span><b>${cnt("source-note")}</b></label>
            <label class="mx-lay"><input type="checkbox" data-x="links" ${MAP.opts.links ? "checked" : ""}><i class="dash"></i><span>Plain links</span><b></b></label></div>
          <div class="mx-row"><button class="mini" id="mLayAll" type="button">All page types</button><button class="mini" id="mLayNone" type="button">None</button></div>`)}
        ${sec("filters", "Filters", `<label class="mx-f"><span>Course</span><select id="mCourse" class="filter sel"><option value="">All courses</option>${courses.map(c => `<option ${MAP.opts.course === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></label>
          <label class="mx-f"><span>Status</span><select id="mStatus" class="filter sel"><option value="">Any status</option>${["verified", "draft", "disputed"].map(x => `<option value="${x}" ${MAP.opts.status === x ? "selected" : ""}>${cap(x)}</option>`).join("")}</select></label>
          <button class="act" id="mReset" type="button" title="Back to the opening view: all page types, all courses, any status, no path">Reset the map</button>`)}
        ${sec("guide", "How to use the map", `<p class="small">${G.purpose}</p><ol class="tg-steps">${G.steps.map(x => `<li>${x}</li>`).join("")}</ol>
          <div class="tg-h">Mouse and keys</div><p class="small map-help"></p>${G.tips.map(t => `<p class="small dim">${t}</p>`).join("")}`)}
      </div>
    </aside>
    <section class="mapbox mx-stage">
      <svg id="mapSvg" class="${S.arrows ? "" : "noarrows"} lab-${S.labels}"><defs>${[...RELS.map(r => r[0]), "cites", "links"].map(r => `<marker id="mar-${r}" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="${mapRelColor(r)}"/></marker>`).join("")}</defs><g id="mapG"><g class="m-globe"></g><g class="m-bands"></g><g class="m-edges"></g><g class="m-flow"></g><g class="m-nodes"></g></g></svg>
      <div id="map3d" hidden></div>
      <div class="map-lapse" id="mLapse" hidden><input type="range" id="mDate" min="0" aria-label="Date"><span id="mDateL"></span><button class="mini" id="mLapseX" type="button" title="End the time-lapse" aria-label="End the time-lapse">${icon("x", 14)}</button></div>
      <div class="map-card" id="mapCard" hidden></div>
      <button class="act mx-open" id="mSideO" type="button" title="Show the panel">${icon("right", 14)} Panel</button>
      <div class="map-tools mx-tools">
        <div class="seg" role="group" aria-label="View"><button type="button" data-dim="2" class="${S.three ? "" : "on"}">2D</button><button type="button" data-dim="3" class="${S.three ? "on" : ""}">3D</button></div>
        <button class="act" id="mFit" type="button" title="Fit the whole map in view">Fit</button>
        <button class="act ${MAP.lock ? "on" : ""}" id="mLock" type="button" title="Show only the selection (or the path) and its neighbors">Focus lock</button>
        <button class="act" id="mExpand" type="button" title="Fill the window with the map (Esc to return)">${icon("expand", 14)}</button>
        <button class="act" id="mFull" type="button" title="Full screen">⛶</button>
        <button class="act" id="mMenu" type="button" title="Map settings" aria-haspopup="true" aria-expanded="false">Settings ${icon("down", 14)}</button>
        <div class="map-menu" id="mMenuBox" hidden>
          <div class="mm-g"><div class="mm-h">Layout</div>
            <label>Arrange <select id="mArr" class="filter sel">${[["free", "freely"], ["type", "by type"], ["course", "by course"], ["status", "by status"]].map(x => `<option value="${x[0]}" ${S.arrange === x[0] ? "selected" : ""}>${x[1]}</option>`).join("")}</select></label>
            <label><input type="radio" name="mDrag" value="stay" ${S.spring ? "" : "checked"}> Dragged nodes stay put</label>
            <label><input type="radio" name="mDrag" value="spring" ${S.spring ? "checked" : ""}> Dragged nodes spring back</label>
            <div class="map-menu-row"><button class="act sm" id="mUnpin" type="button">Unpin all</button><button class="act sm" id="mRelayout" type="button">New layout</button></div></div>
          <div class="mm-g"><div class="mm-h">Labels</div>
            <label>Show <select id="mLabels" class="filter sel"><option value="auto" ${S.labels === "auto" ? "selected" : ""}>hubs, and all when zoomed</option><option value="all" ${S.labels === "all" ? "selected" : ""}>always all</option><option value="none" ${S.labels === "none" ? "selected" : ""}>only on hover and selection</option></select></label>
            <label><input type="checkbox" id="mArrows" ${S.arrows ? "checked" : ""}> Arrowheads</label></div>
          <div class="mm-g"><div class="mm-h">Motion</div>
            <label><input type="checkbox" id="mAnim" ${S.animate ? "checked" : ""}> Animate the layout</label>
            <label><input type="checkbox" data-mv="flow" ${S.flow ? "checked" : ""}> Particles along relationships</label>
            <label><input type="checkbox" data-mv="hover" ${S.hover ? "checked" : ""}> Light up neighbors</label>
            <label><input type="checkbox" data-mv="glow" ${S.glow ? "checked" : ""}> Status rings (disputed pulses)</label>
            <label><input type="checkbox" data-mv="still" ${S.still ? "checked" : ""}> Reduce motion</label></div>
          <div class="mm-g"><div class="mm-h">Play</div>
            <div class="map-menu-row"><button class="act sm" id="mLapseGo" type="button">${icon("clock", 14)} Time-lapse</button><button class="act sm" id="mTour" type="button">${icon("play", 14)} Tour</button></div></div>
        </div>
      </div>
      <div class="g-legend map-legend" id="mLegend"></div>
    </section></div>
    <datalist id="mList">${content.slice().sort(sortTitle).map(p => `<option value="${esc(p.title)}">`).join("")}</datalist>`;
  document.body.classList.add("route-map");
  $$("#mTypes input").forEach(c => c.addEventListener("change", () => {
    if (c.dataset.t) { c.checked ? MAP.opts.types.add(c.dataset.t) : MAP.opts.types.delete(c.dataset.t); }
    else MAP.opts[c.dataset.x] = c.checked;
    MAP.extra.clear(); mapBuild();
  }));
  $("#mLayAll").addEventListener("click", () => { types.forEach(t => MAP.opts.types.add(t)); $$("#mTypes input[data-t]").forEach(c => { c.checked = true; }); MAP.extra.clear(); mapBuild(); });
  $("#mLayNone").addEventListener("click", () => { MAP.opts.types.clear(); $$("#mTypes input[data-t]").forEach(c => { c.checked = false; }); MAP.extra.clear(); mapBuild(); });
  $$(".mx-sec").forEach(d => d.addEventListener("toggle", () => { const v = mapSecs(); v[d.dataset.sec] = d.open; try { localStorage.setItem("reach.map.secs", JSON.stringify(v)); } catch (e) { /* not kept */ } }));
  const side = on => { $(".mapx").classList.toggle("side-off", !on); try { localStorage.setItem("reach.map.side", on ? "" : "off"); } catch (e) { /* not kept */ } requestAnimationFrame(() => { window.dispatchEvent(new Event("resize")); if (!MAP.touched) mapFit(true); }); };
  $("#mSideX").addEventListener("click", () => side(false));
  $("#mSideO").addEventListener("click", () => side(true));
  $("#mCourse").addEventListener("change", e => { MAP.opts.course = e.target.value; MAP.extra.clear(); mapBuild(); });
  $("#mStatus").addEventListener("change", e => { MAP.opts.status = e.target.value; MAP.extra.clear(); mapBuild(); });
  $("#mVia").addEventListener("change", e => { MAP.opts.via = e.target.value; if (MAP.pathSet) mapGoPath(); });
  $("#mFind").addEventListener("change", e => {
    const p = byTitle(e.target.value);
    if (!p) { $("#mPath").innerHTML = mapNoMatch(e.target.value); return; }
    if (!MAP.idx.has(p.path)) { MAP.extra.add(p.path); mapBuild(); }
    mapSelect([p.path]); mapCenter(p.path);
  });
  $("#mGo").addEventListener("click", mapGoPath);
  $("#mSwap").addEventListener("click", () => { const a = $("#mA").value; $("#mA").value = $("#mB").value; $("#mB").value = a; if ($("#mA").value && $("#mB").value) mapGoPath(); });
  [$("#mA"), $("#mB")].forEach(i => i.addEventListener("keydown", e => { if (e.key === "Enter") mapGoPath(); }));
  $("#mFit").addEventListener("click", () => mapFit(true));
  $("#mExpand").addEventListener("click", () => mapExpand());
  $("#mFull").addEventListener("click", mapFullscreen);
  if (document.body.classList.contains("map-max")) mapExpand(true);
  $("#mLock").addEventListener("click", () => { MAP.lock = !MAP.lock; $("#mLock").classList.toggle("on", MAP.lock); mapHighlight(); });
  $("#mReset").addEventListener("click", mapReset);
  const menu = $("#mMenuBox");
  $("#mMenu").addEventListener("click", e => { e.stopPropagation(); menu.hidden = !menu.hidden; $("#mMenu").setAttribute("aria-expanded", String(!menu.hidden)); });
  if (!MAP.docWired) { MAP.docWired = true; document.addEventListener("click", e => { if (!e.target.closest(".map-tools") && $("#mMenuBox")) $("#mMenuBox").hidden = true; }); }
  $$('input[name="mDrag"]').forEach(r => r.addEventListener("change", () => { MAP.set.spring = r.value === "spring" && r.checked; if (MAP.set.spring) mapUnpinAll(); mapSaveSettings(); }));
  $("#mLabels").addEventListener("change", e => { MAP.set.labels = e.target.value; const s = $("#mapSvg"); s.classList.remove("lab-auto", "lab-all", "lab-none"); s.classList.add("lab-" + MAP.set.labels); mapSaveSettings(); });
  $("#mArrows").addEventListener("change", e => { MAP.set.arrows = e.target.checked; $("#mapSvg").classList.toggle("noarrows", !MAP.set.arrows); mapSaveSettings(); });
  $("#mAnim").addEventListener("change", e => { MAP.set.animate = e.target.checked; mapSaveSettings(); });
  $("#mUnpin").addEventListener("click", () => { mapUnpinAll(); mapHeat(0.3); });
  $("#mRelayout").addEventListener("click", () => { if (M3) { M3.relayout(); return; } MAP.pos.clear(); MAP.touched = false; mapBuild(); });
  mapWire(); mapVisWire();
  MAP.focus = sub ? decodeURIComponent(sub) : null;
  if (MAP.focus) { const p = W.byPath.get(MAP.focus); if (p && !mapKeep(p, MAP.opts)) MAP.extra.add(p.path); }
  MAP.touched = false;
  mapBuild();
}

function mapSecs() { try { return JSON.parse(localStorage.getItem("reach.map.secs") || "{}"); } catch (e) { return {}; } }
function mapSideOff() { try { return localStorage.getItem("reach.map.side") === "off"; } catch (e) { return false; } }

// ---- 2D visuals, and the switch to 3D (graph3d.js, loaded only when first used)
let M3 = null, m3Loading = null;
const MAP2_HELP = "Scroll to zoom · drag the background to pan · drag a node to move it · click to select, click again or Esc to clear · shift-click for several · alt-click to set a path end · double-click to open";
function mapVisClass() { const v = $("#mapSvg"), S = MAP.set; if (v) { v.classList.toggle("v-glow", S.glow); v.classList.toggle("v-flow", S.flow && !S.still); v.classList.toggle("v-still", S.still); } }
function mapTourStop() { clearInterval(MAP.tour); MAP.tour = null; }
function mapLapseStop() { clearInterval(MAP.lapse); MAP.lapse = null; MAP.until = null; if ($("#mLapse")) { $("#mLapse").hidden = true; mapUntil(); } }
function mapUntil() { if (MAP.N) { MAP.N.forEach(d => { d.fut = !!(MAP.until && d.p.fm.created && String(d.p.fm.created).slice(0, 10) > MAP.until); d.g.classList.toggle("fut", d.fut); }); MAP.E.forEach(e => e.el.classList.toggle("fut", MAP.N[e.a].fut || MAP.N[e.b].fut)); } }
function mapVisWire() {
  const S = MAP.set, svg = $("#mapSvg"), box = $("#mapSvg").parentElement;
  if (M3) { M3.dispose(); M3 = null; } mapTourStop(); clearInterval(MAP.lapse); MAP.until = null;
  mapVisClass();
  $$("[data-mv]").forEach(c => c.addEventListener("change", () => { S[c.dataset.mv] = c.checked; mapSaveSettings(); mapVisClass(); }));
  $("#mArr").addEventListener("change", e => { S.arrange = e.target.value; mapSaveSettings(); MAP.touched = false; mapBands(); mapHeat(1); });
  svg.addEventListener("pointerover", e => { const g = e.target.closest(".mn"); if (!g || !S.hover || MAP.dragging) return; const d = MAP.N[+g.dataset.i]; svg.classList.add("hov"); d.g.classList.add("hv"); (MAP.adj.get(d.p.path) || []).forEach(({ to, e: x }) => { MAP.N[MAP.idx.get(to)].g.classList.add("hv"); x.el.classList.add("hv"); }); });
  svg.addEventListener("pointerout", e => { if (!e.target.closest(".mn")) return; svg.classList.remove("hov"); $$(".hv", svg).forEach(x => x.classList.remove("hv")); });
  const stop = () => mapTourStop(); svg.addEventListener("pointerdown", stop); svg.addEventListener("wheel", stop);
  $("#mTour").addEventListener("click", () => {
    if (MAP.tour) return mapTourStop(); mapLapseStop(); $("#mMenuBox").hidden = true;
    const top = MAP.N.slice().sort((a, b) => b.deg - a.deg).slice(0, 10); let k = 0;
    const go = () => { if (!$("#mapSvg") || k >= top.length) { mapTourStop(); if ($("#mapSvg")) { mapSelect([]); mapFit(true); } return; } const d = top[k++]; mapSelect([d.p.path]); mapCenter(d.p.path); };
    MAP.tour = setInterval(go, 3500); go();
  });
  $("#mLapseX").addEventListener("click", mapLapseStop);
  $("#mLapseGo").addEventListener("click", () => {
    mapTourStop(); $("#mMenuBox").hidden = true;
    const ds = [...new Set(MAP.N.map(d => String(d.p.fm.created || "").slice(0, 10)).filter(Boolean))].sort(); if (ds.length < 2) return; mapSelect([]); mapFit(true);
    const sl = $("#mDate"), at = k => { if (!$("#mDate")) { clearInterval(MAP.lapse); return; } MAP.until = ds[k]; sl.value = k; mapUntil(); $("#mDateL").textContent = `${ds[k]} · ${MAP.N.filter(d => !d.fut).length} pages`; };
    sl.max = ds.length - 1; $("#mLapse").hidden = false; let k = 0; at(0);
    clearInterval(MAP.lapse); MAP.lapse = setInterval(() => { if (++k >= ds.length) { clearInterval(MAP.lapse); return; } at(k); }, Math.max(150, Math.min(900, 18000 / ds.length)));
    sl.oninput = () => { clearInterval(MAP.lapse); at(+sl.value); };
  });
  $$(".mx-tools [data-dim]").forEach(b => b.addEventListener("click", () => { const on = b.dataset.dim === "3"; if (on === S.three) return; S.three = on; mapSaveSettings(); mapMode(); }));
  mapMode(box);
}
async function mapMode() {
  const on = MAP.set.three, svg = $("#mapSvg"), host = $("#map3d"); if (!svg) return;
  $$(".mx-tools [data-dim]").forEach(b => b.classList.toggle("on", (b.dataset.dim === "3") === on)); $(".map-help").textContent = on ? "Drag to turn · scroll to zoom · right-drag to pan · click to select · shift-click for several · alt-click to set a path end · double-click to open · arrow keys, + and −" : MAP2_HELP; document.body.classList.toggle("map-3d", on);
  // a short cross-fade, so the switch does not jump
  const stage = $(".mx-stage"); if (stage) { stage.classList.add("switching"); setTimeout(() => stage.classList.remove("switching"), 260); }
  if (!on) { if (M3) { M3.dispose(); M3 = null; } host.hidden = true; svg.style.display = ""; if (MAP.N) { mapHighlight(); mapHeat(.3); mapFit(true); } mapCardPlace(); return; }
  mapTourStop(); mapLapseStop(); svg.style.display = "none"; host.hidden = false;
  try {
    const load = src => new Promise((ok, no) => { const t = document.createElement("script"); t.src = src; t.onload = ok; t.onerror = () => no(new Error("could not read " + src)); document.head.append(t); });
    if (!window.createGraph3D) { host.innerHTML = `<p class="dim" style="padding:20px">Loading the 3D map…</p>`; m3Loading = m3Loading || load("assets/vendor/three/three.iife.js").then(() => load("assets/js/graph3d.js")); await m3Loading; }
    if (!host.isConnected || !MAP.set.three || M3) return;
    host.replaceChildren();
    M3 = createGraph3D(REACH_THREE, host, { onPick: (id, e) => id ? mapClickNode(id, e) : mapSelect([]), onOpen: id => { location.hash = `#/p/${enc(id)}`; } });
    map3Data(); mapCardPlace();
  } catch (e) {
    m3Loading = null; MAP.set.three = false; host.hidden = true; svg.style.display = ""; $$(".mx-tools [data-dim]").forEach(b => b.classList.toggle("on", b.dataset.dim === "2")); document.body.classList.remove("map-3d"); mapFit(true);
    $("#mPath").innerHTML = `<span class="dim">The 3D map could not start (${esc(e.message)}). It needs a browser with WebGL.</span>`;
  }
}
function map3Data() {
  if (!M3 || !MAP.N) return;
  M3.data(MAP.N.map(d => ({ id: d.p.path, title: d.p.title, color: (TYPES[d.p.type] || [0, "#8fd3ff"])[1], type: d.p.type, typeName: (TYPES[d.p.type] || ["Page"])[0], status: d.p.status, courses: d.p.courses, date: String(d.p.fm.created || "").slice(0, 10) })),
    MAP.E.map(e => ({ s: e.s, t: e.t, color: mapRelColor(e.rel), typed: e.rel !== "cites" && e.rel !== "links" })));
  mapHighlight();
}
// bands for "Arrange" in 2D
function mapBands() {
  const a = MAP.set.arrange, g = $("#mapSvg .m-bands"); if (!MAP.N || !g) return;
  if (!a || a === "free") { MAP.N.forEach(d => { d.by = null; }); g.innerHTML = ""; return; }
  const of = p => a === "course" ? p.courses[0] || "No course" : a === "status" ? p.status || "none" : (TYPES[p.type] || ["Page"])[0];
  const names = [...new Set(MAP.N.map(d => of(d.p)))].sort(), gap = 190, y = new Map(names.map((n, i) => [n, (i - (names.length - 1) / 2) * gap]));
  MAP.N.forEach(d => { d.by = y.get(of(d.p)); });
  g.innerHTML = names.map(n => `<line x1="-4000" x2="4000" y1="${y.get(n) + gap / 2}" y2="${y.get(n) + gap / 2}"/><text x="-760" y="${y.get(n)}" text-anchor="end">${esc(n)}</text>`).join("");
}

function byTitle(t) { const k = norm(t || ""); if (!k) return null; return W.pages.find(p => norm(p.title) === k) || W.key.get(k) || null; }
function mapSuggest(t) {
  const k = norm(t || ""); if (!k) return [];
  const words = k.split(/\s+/).filter(Boolean);
  return W.pages.filter(p => p.type !== "meta").map(p => {
    const n = norm(p.title), al = (p.aliases || []).map(norm);
    let sc = 0;
    if (n.startsWith(k) || al.some(a => a.startsWith(k))) sc += 3;
    if (n.includes(k) || al.some(a => a.includes(k))) sc += 2;
    sc += words.filter(w => n.includes(w)).length / words.length;
    const dist = Math.min(mapLev(k, n), ...al.map(a => mapLev(k, a)));
    if (dist <= Math.max(1, Math.floor(k.length / 5))) sc += 3 - dist * 0.5;
    return { p, sc };
  }).filter(x => x.sc > 0.5).sort((a, b) => b.sc - a.sc).slice(0, 4).map(x => x.p);
}
// edit distance, for suggesting a page when a name is misspelled
function mapLev(a, b) {
  if (Math.abs(a.length - b.length) > 3) return 99;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
function mapNoMatch(t) {
  const s = mapSuggest(t);
  return `<span class="dim">No page is called “${esc(t)}”.</span>` + (s.length ? ` Did you mean ${s.map(p => `<a href="#" class="m-sugg" data-t="${esc(p.title)}">${esc(p.title)}</a>`).join(", ")}?` : "");
}
// the 3D map's palette: typed connections keep their color, blended toward ice; others toward steel (graph3d.js)
const mapMix = (a, b, t) => { const h = x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16)), A = h(a), B = h(b); return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join(""); };
function mapRelColor(r) { return r === "cites" ? mapMix("#5b7a99", "#4f86c6", .6) : r === "links" ? mapMix("#3a4d63", "#4f86c6", .6) : mapMix(REL[r].color, "#8fd3ff", .35); }
const mapRadius = d => 3.5 + Math.sqrt(d.deg) * 1.7;

function mapBuild() {
  cancelAnimationFrame(MAP.raf); MAP.raf = 0;
  const svg = $("#mapSvg"); if (!svg) return;
  const { nodes, edges } = mapGraph();
  const order = Object.keys(TYPES);
  const N = nodes.map(p => {
    let q = MAP.pos.get(p.path);
    if (!q) {
      const a = order.indexOf(p.type) / order.length * Math.PI * 2 + (Math.random() - 0.5) * 0.7;
      const r = 120 + Math.random() * (160 + Math.sqrt(nodes.length) * 6);
      q = { x: Math.cos(a) * r, y: Math.sin(a) * r, vx: 0, vy: 0, pin: false };
      MAP.pos.set(p.path, q);
    }
    return { p, q, deg: 0 };
  });
  const idx = new Map(N.map((d, i) => [d.p.path, i]));
  const E = edges.map(e => ({ ...e, a: idx.get(e.s), b: idx.get(e.t) }));
  E.forEach(e => { N[e.a].deg++; N[e.b].deg++; });
  MAP.N = N; MAP.E = E; MAP.idx = idx;
  MAP.adj = new Map(N.map(d => [d.p.path, []]));
  E.forEach(e => { MAP.adj.get(e.s).push({ to: e.t, e }); MAP.adj.get(e.t).push({ to: e.s, e }); });
  $(".m-edges", svg).innerHTML = E.map((e, i) => `<line data-i="${i}" class="me ${e.rel === "links" ? "e-link" : e.rel === "cites" ? "e-cite" : ""}" stroke="${mapRelColor(e.rel)}" marker-end="url(#mar-${e.rel})"/>`).join("");
  $(".m-nodes", svg).innerHTML = N.map((d, i) => {
    const c = (TYPES[d.p.type] || [0, "#8fd3ff"])[1], r = mapRadius(d);
    return `<g class="mn ${d.deg >= 7 ? "hub" : ""} ${d.q.pin && !MAP.set.spring ? "pinned" : ""} ${MAP.extra.has(d.p.path) ? "extra" : ""}" data-i="${i}"><circle class="halo" r="${(r * 2.6).toFixed(1)}" fill="${c}"/><circle class="core" r="${r}" fill="${c}" stroke="${c}"/><text y="${r + 11}" text-anchor="middle">${esc(d.p.title.length > 28 ? d.p.title.slice(0, 27) + "…" : d.p.title)}</text><title>${esc(d.p.title)} · ${esc((TYPES[d.p.type] || ["Page"])[0])} · ${d.deg} connection${d.deg === 1 ? "" : "s"}</title></g>`;
  }).join("");
  $(".m-flow", svg).innerHTML = E.map((e, i) => e.rel === "links" || e.rel === "cites" ? "" : `<line data-f="${i}" class="mf" stroke="${mapRelColor(e.rel)}" style="animation-delay:-${(i * 0.37 % 2.4).toFixed(2)}s"/>`).join("");
  N.forEach((d, i) => { d.r = mapRadius(d); d.g = $(`.mn[data-i="${i}"]`, svg); });
  E.forEach((e, i) => { e.el = $(`.me[data-i="${i}"]`, svg); e.fl = $(`.mf[data-f="${i}"]`, svg); });
  N.forEach(d => d.g.classList.add("st-" + (d.p.status || "none"))); mapBands(); mapUntil(); map3Data();
  $("#mCount").textContent = `${N.length} pages · ${E.length} connections`;
  const used = [...new Set(E.map(e => e.rel))];
  $("#mLegend").innerHTML = used.map(r => `<span><i style="background:${mapRelColor(r)}"></i>${esc(r === "cites" ? "cites" : r === "links" ? "links" : REL[r].label)}</span>`).join("") || `<span class="dim">No connections with these filters</span>`;
  if (!MAP.touched) { const b = svg.getBoundingClientRect(); MAP.k = 1; MAP.tx = b.width / 2; MAP.ty = b.height / 2; }
  mapTransform();
  MAP.sel = MAP.sel.filter(x => idx.has(x));
  if (MAP.pathSet && !MAP.pathSet.nodes.every(x => idx.has(x))) { MAP.pathSet = null; MAP.paths = []; }
  mapHighlight();
  const fresh = N.filter(d => !d.q.settled).length;
  if (!MAP.set.animate) {
    // settle off-screen, then draw once
    let a = 1; for (let s = 0; s < 300 && a > 0.015; s++) { mapStep(a); a *= 0.982; }
    mapDraw(); if (!MAP.touched) mapFit(false); mapAfterSettle(); return;
  }
  MAP.alpha = fresh ? 1 : 0.3; MAP.frames = 0;
  mapRun();
}

// the layout loop runs only while the layout is moving, then stops until something wakes it
function mapRun() {
  if (MAP.raf) return;
  const tick = () => {
    MAP.raf = 0;
    if (!$("#mapSvg")) return;
    // as many layout steps as fit in about 12 ms (three on a small wiki, one on a very large one)
    const t0 = performance.now();
    for (let s = 0; s < 3; s++) { mapStep(MAP.alpha); MAP.alpha *= 0.982; if (performance.now() - t0 > 12) break; }
    mapDraw(); MAP.frames++;
    if (MAP.frames === 12 || (MAP.frames % 30 === 0 && !MAP.touched)) mapFit(false);
    if (MAP.alpha > 0.015 || MAP.dragging) MAP.raf = requestAnimationFrame(tick);
    else { if (!MAP.touched) mapFit(false); mapAfterSettle(); }
  };
  MAP.raf = requestAnimationFrame(tick);
}
function mapHeat(a) { MAP.alpha = Math.max(MAP.alpha, a); mapRun(); }
function mapAfterSettle() {
  MAP.N.forEach(d => d.q.settled = true);
  if (MAP.focus && MAP.idx.has(MAP.focus)) { mapSelect([MAP.focus]); mapCenter(MAP.focus); MAP.focus = null; }
}
function mapUnpinAll() { MAP.pos.forEach(q => q.pin = false); $$("#mapSvg .mn.pinned").forEach(g => g.classList.remove("pinned")); }

// one layout step: grid-bucketed repulsion (only nearby nodes push each other), springs on edges, gentle gravity
function mapStep(alpha) {
  const N = MAP.N, E = MAP.E, n = N.length;
  const fx = new Float64Array(n), fy = new Float64Array(n);
  const CELL = 260, grid = new Map();
  for (let i = 0; i < n; i++) {
    const q = N[i].q, key = (Math.floor(q.x / CELL) + 32768) * 65536 + (Math.floor(q.y / CELL) + 32768);
    let b = grid.get(key); if (!b) grid.set(key, b = []); b.push(i);
  }
  for (let i = 0; i < n; i++) {
    const a = N[i].q, cx = Math.floor(a.x / CELL), cy = Math.floor(a.y / CELL);
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
      const b = grid.get((cx + ox + 32768) * 65536 + (cy + oy + 32768)); if (!b) continue;
      for (const j of b) {
        if (j <= i) continue;
        const c = N[j].q;
        let dx = a.x - c.x, dy = a.y - c.y, d2 = dx * dx + dy * dy;
        if (d2 > 67600) continue;
        if (d2 < 1) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; d2 = 1; }
        const d = Math.sqrt(d2), f = 1300 / d2;
        fx[i] += dx / d * f; fy[i] += dy / d * f; fx[j] -= dx / d * f; fy[j] -= dy / d * f;
      }
    }
  }
  for (const e of E) {
    const a = N[e.a].q, b = N[e.b].q;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
    const rest = e.rel === "links" || e.rel === "cites" ? 90 : 55, k = e.rel === "links" ? 0.02 : 0.05;
    const f = (d - rest) * k;
    fx[e.a] += dx / d * f; fy[e.a] += dy / d * f; fx[e.b] -= dx / d * f; fy[e.b] -= dy / d * f;
  }
  for (let i = 0; i < n; i++) {
    const q = N[i].q;
    if (q.pin || N[i] === MAP.dragging) { q.vx = q.vy = 0; continue; }
    fx[i] -= q.x * 0.006; fy[i] -= N[i].by == null ? q.y * 0.009 : (q.y - N[i].by) * 0.25;
    q.vx = (q.vx + fx[i] * alpha) * 0.6; q.vy = (q.vy + fy[i] * alpha) * 0.6;
    const v = Math.hypot(q.vx, q.vy); if (v > 20) { q.vx *= 20 / v; q.vy *= 20 / v; }
    q.x += q.vx; q.y += q.vy;
  }
}

function mapDraw() {
  for (const d of MAP.N) d.g.setAttribute("transform", `translate(${d.q.x.toFixed(1)},${d.q.y.toFixed(1)})`);
  for (const e of MAP.E) {
    const a = MAP.N[e.a], b = MAP.N[e.b];
    const dx = b.q.x - a.q.x, dy = b.q.y - a.q.y, d = Math.hypot(dx, dy) || 1;
    e.el.setAttribute("x1", (a.q.x + dx / d * a.r).toFixed(1)); e.el.setAttribute("y1", (a.q.y + dy / d * a.r).toFixed(1));
    e.el.setAttribute("x2", (b.q.x - dx / d * (b.r + 2)).toFixed(1)); e.el.setAttribute("y2", (b.q.y - dy / d * (b.r + 2)).toFixed(1));
    if (e.fl) { e.fl.setAttribute("x1", e.el.getAttribute("x1")); e.fl.setAttribute("y1", e.el.getAttribute("y1")); e.fl.setAttribute("x2", e.el.getAttribute("x2")); e.fl.setAttribute("y2", e.el.getAttribute("y2")); }
  }
  mapCardPlace();
}

function mapTransform() {
  const g = $("#mapG"); if (!g) return;
  g.setAttribute("transform", `translate(${MAP.tx},${MAP.ty}) scale(${MAP.k})`);
  $("#mapSvg").classList.toggle("zoomed", MAP.k >= 1.5);
  mapCardPlace();
}

function mapFit(force) {
  if (M3) { if (force) M3.fit(); return; }
  if (!MAP.N || !MAP.N.length) return;
  if (MAP.touched && !force) return;
  const svg = $("#mapSvg"), b = svg.getBoundingClientRect();
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const d of MAP.N) { minX = Math.min(minX, d.q.x); maxX = Math.max(maxX, d.q.x); minY = Math.min(minY, d.q.y); maxY = Math.max(maxY, d.q.y); }
  minX -= 30; maxX += 30; minY -= 30; maxY += 40;
  MAP.k = Math.min(b.width / (maxX - minX), b.height / (maxY - minY), 2.2);
  MAP.tx = b.width / 2 - (minX + maxX) / 2 * MAP.k; MAP.ty = b.height / 2 - (minY + maxY) / 2 * MAP.k;
  if (force) MAP.touched = false;
  mapGlobe((minX + maxX) / 2, (minY + maxY) / 2, Math.max(maxX - minX, maxY - minY) * .56);
  mapTransform();
}
// the 3D map's frame, flattened: a wireframe globe and three orbits (ice, steel, amber), very faint
function mapGlobe(cx, cy, R) {
  const g = $("#mapSvg .m-globe"); if (!g || !isFinite(R) || R <= 0) return;
  const tilt = .38, el = (rx, ry, y, c, o, rot = 0) => `<ellipse cx="${cx.toFixed(1)}" cy="${(cy + y).toFixed(1)}" rx="${rx.toFixed(1)}" ry="${Math.abs(ry).toFixed(1)}" stroke="${c}" stroke-opacity="${o}" ${rot ? `transform="rotate(${rot} ${cx.toFixed(1)} ${cy.toFixed(1)})"` : ""}/>`;
  let h = `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${R.toFixed(1)}" stroke="#8fd3ff" stroke-opacity=".16"/>`;
  for (let la = -60; la <= 60; la += 30) { const a = la * Math.PI / 180, rx = R * Math.cos(a); h += el(rx, rx * Math.sin(tilt), -R * Math.sin(a) * Math.cos(tilt), "#8fd3ff", .07); }
  for (let lo = 30; lo < 180; lo += 30) { const a = lo * Math.PI / 180; h += el(R * Math.abs(Math.cos(a)), R, 0, "#4f86c6", .07); }
  h += el(R * 1.22, R * .26, 0, "#ffb347", .16, -18) + el(R * 1.34, R * .34, 0, "#4f86c6", .14, 14) + el(R * 1.14, R * .2, 0, "#8fd3ff", .12, -4);
  g.innerHTML = h;
}
// the selected page's card floats beside its node (2D and 3D), or top right for several
function mapCardPlace() {
  const card = $("#mapCard"), st = $(".mx-stage"); if (!card || card.hidden || !st) return;
  let pt = null;
  if (MAP.sel.length === 1) {
    const id = MAP.sel[0];
    if (M3 && M3.screen) { const q = M3.screen(id); if (q) pt = { x: q.x, y: q.y, r: q.r || 6 }; }
    else if (!M3 && MAP.idx) { const i = MAP.idx.get(id); if (i != null) { const d = MAP.N[i]; pt = { x: d.q.x * MAP.k + MAP.tx, y: d.q.y * MAP.k + MAP.ty, r: d.r * MAP.k }; } }
  }
  const W = st.clientWidth, H = st.clientHeight, cw = card.offsetWidth, ch = card.offsetHeight;
  let x = W - cw - 16, y = 16;
  if (pt) {
    x = pt.x + pt.r + 22; if (x + cw > W - 12) x = pt.x - pt.r - 22 - cw;
    if (x < 12) x = W - cw - 16;
    y = Math.min(Math.max(12, pt.y - 48), H - ch - 64);
  }
  card.style.transform = `translate(${Math.round(x)}px, ${Math.round(Math.max(12, y))}px)`;
}
function mapCardFollow() {
  cancelAnimationFrame(MAP.cardRaf);
  const tick = () => { if (!M3 || !$("#mapCard") || $("#mapCard").hidden) return; mapCardPlace(); MAP.cardRaf = requestAnimationFrame(tick); };
  if (M3) MAP.cardRaf = requestAnimationFrame(tick);
}

function mapCenter(path) {
  if (M3) { M3.fly(path); return; }
  const i = MAP.idx.get(path); if (i == null) return;
  const b = $("#mapSvg").getBoundingClientRect(), q = MAP.N[i].q;
  MAP.k = Math.max(MAP.k, 1.6); MAP.tx = b.width / 2 - q.x * MAP.k; MAP.ty = b.height / 2 - q.y * MAP.k; MAP.touched = true;
  mapTransform();
}

function mapWire() {
  const svg = $("#mapSvg");
  let pan = null, drag = null, moved = false, down = null;
  const pt = e => { const b = svg.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
  svg.addEventListener("wheel", e => {
    e.preventDefault();
    const p = pt(e), k2 = Math.min(6, Math.max(0.08, MAP.k * Math.exp(-e.deltaY * 0.0015)));
    MAP.tx = p.x - (p.x - MAP.tx) * (k2 / MAP.k); MAP.ty = p.y - (p.y - MAP.ty) * (k2 / MAP.k); MAP.k = k2; MAP.touched = true;
    mapTransform();
  }, { passive: false });
  svg.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    const g = e.target.closest(".mn"); moved = false; down = pt(e);
    if (g) { drag = MAP.N[+g.dataset.i]; }
    else pan = { ...down, tx: MAP.tx, ty: MAP.ty };
    svg.setPointerCapture(e.pointerId);
  });
  svg.addEventListener("pointermove", e => {
    if (!drag && !pan) return;
    const p = pt(e);
    if (!moved && Math.abs(p.x - down.x) + Math.abs(p.y - down.y) <= 3) return;  // a click, not a drag
    moved = true; MAP.touched = true;
    if (drag) {
      if (!MAP.dragging) { MAP.dragging = drag; svg.classList.add("dragging"); }
      drag.q.x = (p.x - MAP.tx) / MAP.k; drag.q.y = (p.y - MAP.ty) / MAP.k; drag.q.vx = drag.q.vy = 0;
      mapHeat(0.12); mapDraw();
    } else {
      MAP.tx = pan.tx + p.x - pan.x; MAP.ty = pan.ty + p.y - pan.y; mapTransform();
    }
  });
  const end = e => {
    if (drag) {
      if (moved) {
        if (MAP.set.spring) { drag.q.pin = false; mapHeat(0.3); }
        else { drag.q.pin = true; drag.g.classList.add("pinned"); }
      } else mapClickNode(drag.p.path, e);
    } else if (pan && !moved) { mapSelect([]); }
    MAP.dragging = null; svg.classList.remove("dragging");
    drag = null; pan = null;
  };
  svg.addEventListener("pointerup", end);
  svg.addEventListener("pointercancel", () => { MAP.dragging = null; drag = null; pan = null; svg.classList.remove("dragging"); });
  svg.addEventListener("dblclick", e => {
    const g = e.target.closest(".mn"); if (!g) return;
    const d = MAP.N[+g.dataset.i];
    if (d.q.pin && e.shiftKey) { d.q.pin = false; g.classList.remove("pinned"); mapHeat(0.2); return; }
    location.hash = `#/p/${enc(d.p.path)}`;
  });
  $("#mPath").addEventListener("click", e => {
    const a = e.target.closest(".m-sugg"); if (a) { e.preventDefault(); const inp = MAP.suggFor ? $(MAP.suggFor) : $("#mFind"); inp.value = a.dataset.t; if (MAP.suggFor) mapGoPath(); else inp.dispatchEvent(new Event("change")); return; }
    const alt = e.target.closest("[data-alt]"); if (alt) { e.preventDefault(); mapShowPath(+alt.dataset.alt); }
  });
}

// click: select one; click the same again to clear; shift-click adds or removes; alt-click sets a path end
function mapClickNode(path, e) {
  if (e && e.altKey) { mapSetEnd(path, MAP.pickNext); return; }
  if (e && e.shiftKey) {
    const s = new Set(MAP.sel); s.has(path) ? s.delete(path) : s.add(path);
    mapSelect([...s]); return;
  }
  if (MAP.sel.length === 1 && MAP.sel[0] === path) mapSelect([]);
  else mapSelect([path]);
}

function mapSetEnd(path, which) {
  const p = W.byPath.get(path); if (!p) return;
  $(which === "a" ? "#mA" : "#mB").value = p.title;
  MAP.pickNext = which === "a" ? "b" : "a";
  if ($("#mA").value && $("#mB").value) mapGoPath();
  else $("#mPath").innerHTML = `<span class="dim">Start: ${esc(p.title)}. Alt-click another page, or use “End here” on its card.</span>`;
}

function mapSelect(paths) {
  MAP.sel = paths || []; MAP.pathSet = null; MAP.paths = [];
  mapHighlight();
  const card = $("#mapCard");
  if (!MAP.sel.length) { card.hidden = true; if (!$("#mPath .dim")) $("#mPath").innerHTML = ""; return; }
  $("#mPath").innerHTML = "";
  if (MAP.sel.length > 1) {
    card.innerHTML = `<button class="mini" id="mcClose" type="button" title="Clear the selection (Esc)" aria-label="Clear the selection">${icon("x", 14)}</button>
      <div class="eyebrow">Selection</div><h3>${MAP.sel.length} pages</h3>
      <p class="small dim">Shift-click a page to add or remove it. Their neighbors are highlighted; Focus lock hides the rest.</p>
      <div class="small">${MAP.sel.map(x => { const p = W.byPath.get(x); return `<div><a href="#" data-sel="${esc(x)}">${esc(p.title)}</a> <button class="mini" data-unsel="${esc(x)}" title="Remove from the selection">−</button></div>`; }).join("")}</div>`;
    card.hidden = false; mapCardPlace();
    $("#mcClose").addEventListener("click", () => mapSelect([]));
    $$("[data-sel]", card).forEach(a => a.addEventListener("click", e => { e.preventDefault(); mapSelect([a.dataset.sel]); mapCenter(a.dataset.sel); }));
    $$("[data-unsel]", card).forEach(b => b.addEventListener("click", () => mapSelect(MAP.sel.filter(x => x !== b.dataset.unsel))));
    return;
  }
  const path = MAP.sel[0], p = W.byPath.get(path), q = MAP.pos.get(path);
  const groups = new Map();
  (MAP.adj.get(path) || []).forEach(({ to, e }) => {
    const lab = e.rel === "cites" ? "cites" : e.rel === "links" ? "links" : REL[e.rel].label;
    const k = (e.s === path ? "" : "← ") + lab;
    if (!groups.has(k)) groups.set(k, []); groups.get(k).push(W.byPath.get(to));
  });
  card.innerHTML = `<button class="mini" id="mcClose" type="button" title="Clear the selection (Esc)" aria-label="Clear the selection">${icon("x", 14)}</button>
    <div class="eyebrow" style="color:${(TYPES[p.type] || [0, "#8fd3ff"])[1]}">${esc((TYPES[p.type] || ["Page"])[0])}</div>
    <h3>${esc(p.title)}</h3><div class="meta">${statusBadge(p.status)} ${courseBadges(p.courses)} ${p.rating ? `<span class="rating">${esc(p.rating)}</span>` : ""}</div>
    <p class="small">${esc(p.fm.use_case || p.snippet || "")}</p>
    ${[...groups].map(([k, ps]) => `<div class="rl"><span class="rl-k">${esc(k)}</span><div class="small">${ps.map(x => `<a href="#" data-sel="${esc(x.path)}">${esc(x.title)}</a>`).join(", ")}</div></div>`).join("")}
    <div class="page-actions"><a class="act" href="#/p/${enc(p.path)}">Open page</a><button class="act" type="button" id="mcBrief">${icon("play", 14)} Brief</button></div>
    <div class="page-actions"><button class="act sm" type="button" id="mcA" title="Use this page as the path's start">Start here</button><button class="act sm" type="button" id="mcB" title="Use this page as the path's end">End here</button>${q && q.pin ? `<button class="act sm" type="button" id="mcUnpin" title="Let the layout move this page again">Unpin</button>` : ""}</div>`;
  card.hidden = false; mapCardPlace(); mapCardFollow();
  $("#mcClose").addEventListener("click", () => mapSelect([]));
  $("#mcBrief").addEventListener("click", () => openBrief(p));
  $("#mcA").addEventListener("click", () => mapSetEnd(path, "a"));
  $("#mcB").addEventListener("click", () => mapSetEnd(path, "b"));
  if ($("#mcUnpin")) $("#mcUnpin").addEventListener("click", () => { q.pin = false; const i = MAP.idx.get(path); if (i != null) MAP.N[i].g.classList.remove("pinned"); mapHeat(0.2); mapSelect([path]); });
  $$("[data-sel]", card).forEach(a => a.addEventListener("click", e => { e.preventDefault(); mapSelect([a.dataset.sel]); mapCenter(a.dataset.sel); }));
}

function mapHighlight() {
  const svg = $("#mapSvg"); if (!svg || !MAP.N) return;
  const on = new Set(), onE = new Set();
  if (MAP.pathSet) { MAP.pathSet.nodes.forEach(x => on.add(x)); MAP.pathSet.edges.forEach(e => onE.add(e)); }
  else MAP.sel.forEach(s => { on.add(s); (MAP.adj.get(s) || []).forEach(({ to, e }) => { on.add(to); onE.add(e); }); });
  const focus = on.size > 0;
  svg.classList.toggle("focus", focus);
  svg.classList.toggle("locked", focus && MAP.lock);
  const ends = MAP.pathSet ? [MAP.pathSet.nodes[0], MAP.pathSet.nodes[MAP.pathSet.nodes.length - 1]] : [];
  MAP.N.forEach(d => { d.g.classList.toggle("on", on.has(d.p.path)); d.g.classList.toggle("sel", MAP.sel.includes(d.p.path) || ends.includes(d.p.path)); });
  MAP.E.forEach(e => e.el.classList.toggle("on", onE.has(e)));
  if (M3) { const at = new Set(); MAP.E.forEach((e, i) => { if (onE.has(e)) at.add(i); }); if (MAP.pathSet) M3.path(MAP.pathSet.nodes, at, MAP.lock); else M3.focus(on, at, MAP.sel, MAP.lock); }
}

// ---- finding a connection
// The search first uses what is on the map. If an end is hidden by the filters, or no chain exists on the map, it
// searches the whole wiki and shows the pages the path needs, saying which filters had hidden them.

function mapAdjacency(set, cites, links, typedOnly) {
  const adj = new Map([...set].map(x => [x, []]));
  mapEdges(set, cites && !typedOnly, links && !typedOnly).forEach(e => { adj.get(e.s).push({ to: e.t, e }); adj.get(e.t).push({ to: e.s, e }); });
  return adj;
}
function mapBfs(adj, a, b, banned) {
  const prev = new Map([[a, null]]), q = [a];
  for (let h = 0; h < q.length && !prev.has(b); h++) {
    const cur = q[h];
    for (const { to, e } of adj.get(cur) || []) {
      if (banned && banned.has(e)) continue;
      if (!prev.has(to)) { prev.set(to, { from: cur, e }); q.push(to); }
    }
  }
  if (!prev.has(b)) return null;
  const nodes = [b], edges = []; let cur = b;
  while (prev.get(cur)) { const s = prev.get(cur); edges.unshift(s.e); nodes.unshift(s.from); cur = s.from; }
  return { nodes, edges };
}
// up to three short paths: the shortest, then the shortest that avoids each step of it in turn
function mapPaths(adj, a, b) {
  const first = mapBfs(adj, a, b); if (!first) return [];
  const out = [first], seen = new Set([first.nodes.join(">")]);
  for (const e of first.edges) {
    const alt = mapBfs(adj, a, b, new Set([e]));
    if (alt && !seen.has(alt.nodes.join(">"))) { seen.add(alt.nodes.join(">")); out.push(alt); }
  }
  return out.sort((x, y) => x.edges.length - y.edges.length).slice(0, 3);
}

function mapGoPath() {
  const ta = $("#mA").value.trim(), tb = $("#mB").value.trim(), out = $("#mPath");
  const a = byTitle(ta), b = byTitle(tb);
  MAP.suggFor = null;
  if (!ta || !tb) { out.innerHTML = `<span class="dim">Type or pick two pages, or alt-click two pages on the map.</span>`; return; }
  if (!a) { MAP.suggFor = "#mA"; out.innerHTML = mapNoMatch(ta); return; }
  if (!b) { MAP.suggFor = "#mB"; out.innerHTML = mapNoMatch(tb); return; }
  if (a === b) { out.innerHTML = `<span class="dim">Start and end are the same page.</span>`; return; }
  const typedOnly = MAP.opts.via === "typed";
  // 1) on the map as it is
  let paths = [], widened = "";
  const onMap = new Set(MAP.N.map(d => d.p.path));
  if (onMap.has(a.path) && onMap.has(b.path)) paths = mapPathsTyped(a.path, b.path, typedOnly);
  // 2) across the whole wiki, typed relationships first, then citations and plain links
  if (!paths.length) {
    const all = new Set(W.pages.filter(p => p.type !== "meta").map(p => p.path));
    paths = mapPaths(mapAdjacency(all, false, false, true), a.path, b.path);
    if (!paths.length && !typedOnly) { paths = mapPaths(mapAdjacency(all, true, true, false), a.path, b.path); if (paths.length) widened = " using citations and plain links"; }
    if (paths.length) {
      const hidden = new Set(); paths.forEach(pp => pp.nodes.forEach(x => { if (!onMap.has(x)) hidden.add(x); }));
      if (hidden.size) {
        hidden.forEach(x => MAP.extra.add(x));
        const types = [...new Set([...hidden].map(x => (TYPES[W.byPath.get(x).type] || ["Page"])[0]))];
        widened += `. ${hidden.size} page${hidden.size === 1 ? " was" : "s were"} hidden by the filters (${esc(types.join(", "))}) and ${hidden.size === 1 ? "is" : "are"} now shown, outlined`;
      }
      const needCites = paths.some(pp => pp.edges.some(e => e.rel === "cites")), needLinks = paths.some(pp => pp.edges.some(e => e.rel === "links"));
      if (needCites && !MAP.opts.sources) { MAP.opts.sources = true; $(`#mTypes [data-x="sources"]`).checked = true; }
      if (needLinks && !MAP.opts.links) { MAP.opts.links = true; $(`#mTypes [data-x="links"]`).checked = true; }
      mapBuild();
      // re-find on the rebuilt map so the highlighted edges are the map's own
      paths = mapPathsTyped(a.path, b.path, typedOnly);
    }
  }
  if (!paths.length) {
    out.innerHTML = `<span class="dim">No chain of connections links ${esc(a.title)} to ${esc(b.title)} anywhere in the wiki${typedOnly ? " through typed relationships; try “any connection”" : ""}.</span>`;
    MAP.pathSet = null; MAP.paths = []; mapHighlight(); return;
  }
  MAP.paths = paths; MAP.pathNote = widened;
  mapShowPath(0);
}
function mapPathsTyped(a, b, typedOnly) {
  if (!typedOnly) return mapPaths(MAP.adj, a, b);
  const adj = new Map([...MAP.adj].map(([k, v]) => [k, v.filter(x => x.e.rel !== "cites" && x.e.rel !== "links")]));
  return mapPaths(adj, a, b);
}

function mapShowPath(i) {
  const pp = MAP.paths[i]; if (!pp) return;
  const { nodes, edges } = pp;
  MAP.sel = []; MAP.pathSet = { nodes, edges }; mapHighlight(); $("#mapCard").hidden = true;
  const step = k => {
    const e = edges[k], x = W.byPath.get(nodes[k]);
    const lab = e.rel === "cites" ? "cites" : e.rel === "links" ? "links to" : REL[e.rel].label;
    const col = mapRelColor(e.rel);
    return e.s === x.path ? `<span class="pr" style="color:${col}">— ${esc(lab)} →</span>` : `<span class="pr" style="color:${col}">← ${esc(lab)} —</span>`;
  };
  const alts = MAP.paths.length > 1 ? ` <span class="m-alts">${MAP.paths.map((p, k) => `<a href="#" data-alt="${k}" class="chip ${k === i ? "on" : ""}">Path ${k + 1} · ${p.edges.length} step${p.edges.length === 1 ? "" : "s"}</a>`).join(" ")}</span>` : "";
  $("#mPath").innerHTML = `<span class="eyebrow">${edges.length} step${edges.length === 1 ? "" : "s"}${MAP.pathNote || ""}</span>${alts}<br>` + nodes.map((n, k) => `${pageLink(W.byPath.get(n))}${k < edges.length ? " " + step(k) + " " : ""}`).join("");
  mapFitTo(nodes);
}

function mapFitTo(paths) {
  if (M3) return;
  const svg = $("#mapSvg"), b = svg.getBoundingClientRect();
  const qs = paths.map(x => MAP.N[MAP.idx.get(x)].q);
  const xs = qs.map(q => q.x), ys = qs.map(q => q.y);
  const minX = Math.min(...xs) - 120, maxX = Math.max(...xs) + 120, minY = Math.min(...ys) - 60, maxY = Math.max(...ys) + 60;
  MAP.k = Math.min(b.width / (maxX - minX), b.height / (maxY - minY), 3);
  MAP.tx = b.width / 2 - (minX + maxX) / 2 * MAP.k; MAP.ty = b.height / 2 - (minY + maxY) / 2 * MAP.k;
  MAP.touched = true; mapTransform();
}

// Esc on the map clears the selection or the path
function mapEscape() {
  if (!$("#mapSvg")) return false;
  if ($("#mMenuBox") && !$("#mMenuBox").hidden) { $("#mMenuBox").hidden = true; return true; }
  if (MAP.sel.length || MAP.pathSet) { MAP.pathSet = null; MAP.paths = []; mapSelect([]); $("#mPath").innerHTML = ""; return true; }
  if (document.body.classList.contains("map-max")) { mapExpand(false); return true; }
  return false;
}

// Expand: the map fills the browser window (header and filters hidden; Esc or the button returns).
// Full screen goes one step further with the browser's own full-screen mode.
function mapExpand(on) {
  const was = document.body.classList.contains("map-max");
  on = on == null ? !was : on;
  document.body.classList.toggle("map-max", on);
  const b = $("#mExpand"); if (b) { b.innerHTML = on ? `${icon("shrink", 14)} Restore` : `${icon("expand", 14)} Expand`; b.classList.toggle("on", on); }
  if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {});
  requestAnimationFrame(() => { if (!MAP.touched) mapFit(true); });
}
function mapFullscreen() {
  if (document.fullscreenElement) { document.exitFullscreen().catch(() => {}); return; }
  mapExpand(true);
  const box = $(".mapbox"); if (box && box.requestFullscreen) box.requestFullscreen().catch(() => {});
}

// ------------------------------------------------------------------ briefing
// The Brief tab (design record 2026-11-18, section 3): pick wiki pages, choose a length, and REACH builds a deck
// sized to the time, a presenter outline with a time for each slide, and exports (PDF, PowerPoint, outbox).
// No AI: every word on a slide comes from the chosen pages, with their citations renumbered across the deck.

let BRIEF = null;          // the presenter overlay, when open
const BRIEF_LENGTHS = [5, 10, 15, 30];
const BRIEF_BANNERS = ["UNCLASSIFIED", "UNCLASSIFIED // FOR TRAINING", "None"];
const BRIEF_DEFAULT = { paths: [], minutes: 10, custom: "", style: "reach", banner: "UNCLASSIFIED", bannerCustom: "", outline: "2", title: "", presenter: "", question: "", bluf: "", blufEdited: false };
let BS = (() => { try { return { ...BRIEF_DEFAULT, ...JSON.parse(localStorage.getItem("reach.brief") || "{}") }; } catch (e) { return { ...BRIEF_DEFAULT }; } })();
function briefSave() { try { localStorage.setItem("reach.brief", JSON.stringify(BS)); } catch (e) { /* storage unavailable */ } }

// "▶ Brief" anywhere in the site opens the Brief tab with that page chosen
function openBrief(p) { if (p) location.hash = `#/workbench/slides/${enc(p.path)}`; }

const briefMinutes = () => { const c = parseFloat(BS.custom); return c > 0 ? Math.min(120, c) : BS.minutes; };
const briefBudget = m => Math.max(2, Math.round(1.2 * Math.pow(m, 0.65)));   // content slides: 5 min → 3, 10 → 5, 15 → 7, 30 → 11; time per slide grows too
const briefBanner = () => BS.banner === "custom" ? BS.bannerCustom.trim() : (BS.banner === "None" ? "" : BS.banner);
// split text into sentences; a citation marker such as [3] stays with the sentence before it
const sentences = t => String(t).replace(/\s+/g, " ").trim().split(/(?<=[.!?]["”’)]*(?:\s?\[\d+\])*)\s+(?=["“(]?[A-Z])(?<!\b(?:[A-Z]|[Pp]p?|para|[Nn]o|[Vv]ol|e\.g|i\.e)\.\s)/).map(s => s.trim()).filter(Boolean);

// Text of a node with citation markers kept as [n]
function briefText(node) {
  const c = node.cloneNode(true);
  $$("sup.fn", c).forEach(s => s.replaceWith(document.createTextNode(`[${s.textContent.trim()}]`)));
  $$(".c-title", c).forEach(x => x.remove());
  return c.textContent.replace(/\s+/g, " ").trim();
}
// key points of a slide body: list items first, else the first sentences of its paragraphs
function briefPoints(body) {
  const lis = $$(":scope > ul > li, :scope > ol > li, .b-card", body).map(briefText).filter(Boolean);
  if (lis.length) return lis;
  const pts = [];
  $$("p, td:first-child", body).forEach(p => sentences(briefText(p)).slice(0, 2).forEach(s => pts.push(s)));
  return pts;
}

// ---- deck builder
function briefPageParts(p, k) {
  const r = renderMarkdown(p.body, p);
  const tmp = document.createElement("div");
  tmp.innerHTML = r.html; enhance(tmp);
  $$("sup.fn a", tmp).forEach(a => { a.dataset.k = k; });
  const sections = []; let cur = { title: "", nodes: [] };
  Array.from(tmp.children).forEach(n => { if (n.tagName === "H2") { sections.push(cur); cur = { title: n.textContent.trim(), nodes: [] }; } else cur.nodes.push(n); });
  sections.push(cur);
  const leadRe = /^(bottom line|bluf|in plain words|summary|definition|purpose|what it is)$/i;
  const lead = sections.find(s => leadRe.test(s.title)) || sections.find(s => s.nodes.some(n => n.tagName === "P")) || { title: "", nodes: [] };
  return { p, k, notes: r.notes, sections, lead, judg: $$(".callout.judgment", tmp), assum: $$(".callout.assumption", tmp) };
}

function buildDeck() {
  const pages = BS.paths.map(x => W.byPath.get(x)).filter(Boolean);
  const minutes = briefMinutes(), budget = briefBudget(minutes);
  const parts = pages.map(briefPageParts);
  const html = ns => ns.map(n => n.outerHTML).join("");
  const cands = [];   // { tier, k, order, slide }
  parts.forEach(pt => {
    const { p, k } = pt, draft = p.status !== "verified";
    let order = 0;
    const add = (tier, slide) => cands.push({ tier, k, order: order++, slide: { draft, page: p, ...slide } });
    if (pt.lead.nodes.length) add(0, { cls: "sec", kind: "Summary", title: p.title, eyebrow: pt.lead.title || "In brief", body: html(pt.lead.nodes.filter(n => !n.classList.contains("judgment") && !n.classList.contains("assumption"))) });
    if (pt.judg.length || pt.assum.length) add(1, { cls: "judg", kind: "Judgments", title: "What we assess", eyebrow: p.title, body: `<div class="b-cards">${pt.judg.map(c => { const t = c.textContent; const conf = (t.match(/\b(high|medium|moderate|low)\s+confidence/i) || [])[1]; return `<div class="b-card j">${conf ? `<span class="conf conf-${norm(conf) === "moderate" ? "medium" : norm(conf)}">${esc(conf)} confidence</span>` : ""}${c.innerHTML}</div>`; }).join("")}${pt.assum.map(c => `<div class="b-card a">${c.innerHTML}</div>`).join("")}</div>` });
    if (diagramFile(p)) add(2, { cls: "diagram", kind: "Diagram", title: p.title, eyebrow: "Diagram", body: "", diagram: diagramFile(p) });
    let primary = 0;
    pt.sections.forEach(s => {
      if (!s.title || s === pt.lead || /^(related|see also|citations|original)$/i.test(s.title)) return;
      const ns = s.nodes.filter(n => !n.classList.contains("judgment") && !n.classList.contains("assumption"));
      if (!ns.some(n => n.textContent.trim())) return;
      if (/^more on this term$/i.test(s.title)) {
        // one candidate per subsection, lowest priority
        let sub = { t: "More on this term", nodes: [] }; const subs = [];
        ns.forEach(n => { if (n.tagName === "H3") { if (sub.nodes.length) subs.push(sub); sub = { t: n.textContent.trim(), nodes: [] }; } else sub.nodes.push(n); });
        if (sub.nodes.length) subs.push(sub);
        subs.forEach(x => add(4, { cls: "sec", kind: "More", title: x.t, eyebrow: p.title, body: html(x.nodes) }));
        return;
      }
      add(primary++ < 2 ? 2 : 3, { cls: "sec", kind: "Key point", title: s.title, eyebrow: p.title, body: html(ns) });
    });
    if (p.out.length || (W.inTyped.get(p.path) || []).length) add(5, { cls: "graph", kind: "Connections", title: "How it connects", eyebrow: p.title, body: "", graphOf: p });
  });
  const chosen = cands.slice().sort((a, b) => a.tier - b.tier || a.k - b.k || a.order - b.order).slice(0, budget)
    .sort((a, b) => a.k - b.k || a.order - b.order).map(c => c.slide);
  const left = cands.length - chosen.length;

  // renumber citations across the deck, in slide order
  const cites = new Map(), gmap = new Map();
  const renumber = h => {
    const d = document.createElement("div"); d.innerHTML = h;
    $$("sup.fn a", d).forEach(a => {
      const key = a.dataset.k + "|" + a.dataset.fn;
      if (!gmap.has(key)) { const g = gmap.size + 1; gmap.set(key, g); cites.set(g, { txt: parts[+a.dataset.k].notes.get(a.dataset.fn) || "", page: parts[+a.dataset.k].p }); }
      a.textContent = gmap.get(key); a.removeAttribute("href");
    });
    return d.innerHTML;
  };
  // BLUF: each page's opening sentences and its judgments, in the pages' own words
  const leadBits = parts.map(pt => {
    const d = document.createElement("div"); d.innerHTML = renumber(html(pt.lead.nodes.filter(n => n.tagName === "P").slice(0, 1)));
    const s = sentences(briefText(d)).slice(0, pages.length > 2 ? 1 : 2).join(" ");
    const j = pt.judg.map(c => { const e = document.createElement("div"); e.innerHTML = renumber(c.innerHTML); return briefText(e); });
    return [s, ...j].filter(Boolean).join(" ");
  }).filter(Boolean);
  const autoBluf = leadBits.join("\n\n");
  if (!BS.blufEdited) BS.bluf = autoBluf;
  chosen.forEach(s => { s.body = renumber(s.body); });

  // gaps: drafts, and what Sources to Find says the chosen pages still need
  const drafts = pages.filter(p => p.status !== "verified");
  const stf = W.pages.find(x => x.title === "Sources to Find");
  const wants = [];
  if (stf) stf.body.split("\n").forEach(l => { if (/^\s*- \[ \]/.test(l) && pages.some(p => l.includes(`[[${p.title}]]`) || l.includes(`[[${p.title}|`))) wants.push(l.replace(/^\s*- \[ \]\s*/, "").replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (m, a, b) => b || a).replace(/\*\*/g, "")); });
  pages.forEach(p => sentences(p.body.replace(/\[\^[^\]]+\]/g, "")).forEach(s => { if (/no (vault )?source|not yet sourced|sources to find|rests on the slides|slides alone/i.test(s) && !/^\s*[-|>]/.test(s)) wants.push(`${p.title}: ${s.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (m, a, b) => b || a)}`); }));
  const gaps = [...new Set(wants)].slice(0, 8);

  // likely questions, from the pages' own limits and differences
  const qs = [];
  parts.forEach(pt => pt.sections.forEach(s => {
    const t = s.title;
    const first = () => { const d = document.createElement("div"); d.innerHTML = renumber(html(s.nodes)); return sentences(briefText(d)).slice(0, 2).join(" "); };
    if (/limit|caution/i.test(t)) qs.push({ q: `What are the limits of ${pt.p.title}?`, a: first() });
    else if (/where sources differ|disagree/i.test(t)) qs.push({ q: `Do the sources agree on ${pt.p.title}?`, a: first() });
    else if (/^when to use$/i.test(t)) qs.push({ q: `When would we use ${pt.p.title}?`, a: first() });
  }));
  if (drafts.length) qs.push({ q: "Has this been verified?", a: `${drafts.length} of ${pages.length} page${pages.length === 1 ? " is" : "s are"} still drafts, not yet verified by Brian: ${drafts.map(p => p.title).join(", ")}.` });
  if (gaps.length) qs.push({ q: "What don't we know?", a: gaps.slice(0, 3).join(" ") });

  // fixed slides around the content
  const title = BS.title.trim() || (pages.length ? pages[0].title + (pages.length > 1 ? ` and ${pages.length - 1} more` : "") : "Brief");
  const courses = [...new Set(pages.flatMap(p => p.courses))];
  const slides = [];
  slides.push({ cls: "title", kind: "Title", title, eyebrow: "REACH brief", draft: false, body: "" });
  slides.push({ cls: "bluf", kind: "BLUF", title: "Bottom line up front", eyebrow: title, draft: drafts.length > 0, body: BS.bluf.split(/\n\s*\n/).map(x => `<p>${esc(x.trim())}</p>`).join("") });
  slides.push(...chosen);
  if (gaps.length || drafts.length) slides.push({ cls: "sec", kind: "Gaps", title: "What the wiki does not yet contain", eyebrow: title, draft: false, body: `<ul>${drafts.length ? `<li>Not yet verified: ${esc(drafts.map(p => p.title).join(", "))}</li>` : ""}${gaps.map(g => `<li>${esc(g)}</li>`).join("")}</ul>` });
  if (cites.size) {
    const bySrc = new Map();
    cites.forEach((c, g) => parseCitation(c.txt).forEach(sg => {
      const key = sg.note ? sg.note.path : sg.inner;
      if (!bySrc.has(key)) bySrc.set(key, { note: sg.note, name: sg.note ? sg.note.title.replace(/^Source - /, "") : sg.inner, rating: sg.rating || (sg.note && sg.note.rating) || "", locs: [] });
      bySrc.get(key).locs.push(`[${g}] ${sg.locator}`);
    }));
    slides.push({ cls: "src", kind: "Sources", title: "Sources", eyebrow: "Sourcing · ICD 206", draft: false, srcRows: [...bySrc.values()], body: `<table class="b-src"><thead><tr><th>Source</th><th>Rating</th><th>Cited at</th></tr></thead><tbody>${[...bySrc.values()].map(s => `<tr><td>${esc(s.name)}</td><td>${s.rating ? `<span class="rating">${esc(s.rating)}</span>` : ""}</td><td class="small">${esc(s.locs.join(" · "))}</td></tr>`).join("")}</tbody></table><p class="small dim">Admiralty ratings: reliability of the source (A–F), credibility of the information (1–6).</p>` });
  }
  slides.push({ cls: "sec", kind: "Questions", title: "Questions", eyebrow: title, draft: false, body: qs.length ? `<ul>${qs.slice(0, 4).map(x => `<li>${esc(x.q)}</li>`).join("")}</ul>` : `<p>Questions?</p>` });

  // time per slide, weighted by how much each slide carries
  slides.forEach(s => {
    const d = document.createElement("div"); d.innerHTML = s.body; s.points = s.cls === "bluf" ? sentences(BS.bluf) : briefPoints(d);
    const len = d.textContent.length;
    s.weight = { title: .4, bluf: 1.3, src: .4, graph: .8, diagram: 1.2 }[s.cls] ?? (s.kind === "Questions" ? 1.4 : s.kind === "Gaps" ? .6 : Math.min(2.2, Math.max(.8, len / 450)));
  });
  const total = minutes * 60, sum = slides.reduce((a, s) => a + s.weight, 0);
  slides.forEach(s => s.secs = Math.max(10, Math.round(total * s.weight / sum / 5) * 5));
  // put the rounding remainder on the longest slide so the plan adds up to the time exactly
  const rem = total - slides.reduce((x, s) => x + s.secs, 0), big = slides.reduce((x, s) => s.secs > x.secs ? s : x, slides[0]);
  if (big && big.secs + rem >= 10) big.secs += rem;
  const deck = { title, pages, slides, cites, qs, gaps, drafts, minutes, budget, left, courses, autoBluf };
  briefSelect(deck);
  return deck;
}

// ---- speaking outline (Brian, 2026-11-19): a guide to what the speaker says, not a copy of the slides.
// Each slide is a segment. Its points come from the page's full text; REACH marks each one "must", "if time" or
// "skip" to fit the segment's speaking budget (about 130 words a minute), and Brian adjusts. More time means
// more points per segment (depth) and more segments (breadth). The slides show only the top "must" points.
const WPM = 130;
const hashText = t => { let h = 0; for (const c of String(t)) h = (h * 31 + c.charCodeAt(0)) | 0; return (h >>> 0).toString(36); };
const stripCites = t => String(t).replace(/\s?\[\d+(?:\]\[\d+)*\]/g, "").replace(/\s+([.,;:])/g, "$1").trim();
const wordsOf = t => (stripCites(t).match(/\S+/g) || []).length;
const slideBullets = m => m <= 5 ? 2 : m <= 15 ? 3 : 4;

// candidate points from a slide body: list items, table rows and the sentences of paragraphs and callouts
function briefCands(html) {
  const d = document.createElement("div"); d.innerHTML = html;
  const out = [];
  const walk = el => Array.from(el.children).forEach(n => {
    const tag = n.tagName;
    if (tag === "UL" || tag === "OL") Array.from(n.children).forEach(li => { const t = briefText(li); if (t) out.push(t); });
    else if (tag === "TABLE") $$("tbody tr", n).forEach(tr => { const c = Array.from(tr.children).map(td => briefText(td)).filter(Boolean); if (c.length) out.push(c.length > 1 ? `${c[0]}: ${c.slice(1).join("; ")}` : c[0]); });
    else if (/^H\d$/.test(tag)) { /* headings are not points */ }
    else if (n.classList && (n.classList.contains("b-cards") || n.classList.contains("callout"))) { if (n.classList.contains("b-cards")) $$(".b-card", n).forEach(c => out.push(briefText(c))); else out.push(briefText(n)); }
    else if (tag === "DIV") walk(n);
    else sentences(briefText(n)).forEach(s => out.push(s));
  });
  walk(d);
  return out.filter(t => t && wordsOf(t) >= 3);
}

function briefSegKey(s) { return (s.page ? s.page.path : "") + "|" + s.kind + "|" + s.title; }

// mark points for every segment, apply Brian's choices, rebuild the content slides from the "must" points
function briefSelect(d) {
  const ov = BS.ov || {}, own = BS.own || {}, ord = BS.ord || {};
  const K = slideBullets(d.minutes);
  d.slides.forEach((s, i) => {
    s.key = briefSegKey(s);
    const budget = s.secs / 60 * WPM * .9;
    let cands = [];
    if (["Summary", "Key point", "More", "Judgments"].includes(s.kind)) cands = briefCands(s.body);
    else if (s.kind === "BLUF") cands = sentences(BS.bluf);
    else if (s.kind === "Gaps") cands = d.gaps.slice();
    let used = 0;
    let pts = cands.map((t, j) => { const w = wordsOf(t); const st = (j === 0 || used + w <= budget) ? "must" : (used + w <= budget * 1.8 ? "optional" : "skip"); if (st === "must") used += w; return { id: hashText(t), text: t, state: st, auto: st }; });
    (own[s.key] || []).forEach(o => pts.push({ id: o.id, text: o.text, state: "must", own: true }));
    pts.forEach(p => { const o = ov[s.key + "|" + p.id]; if (o) p.state = o; });
    if (ord[s.key]) { const pos = new Map(ord[s.key].map((id, k) => [id, k])); pts.sort((a, b) => (pos.has(a.id) ? pos.get(a.id) : 1e3) - (pos.has(b.id) ? pos.get(b.id) : 1e3)); }
    s.outline = pts;
    s.points = pts.filter(p => p.state === "must").map(p => p.text);
    if (["Summary", "Key point", "More"].includes(s.kind)) s.body = `<ul class="b-pts">${s.points.slice(0, K).map(t => `<li>${briefCiteHtml(clip(t, 170))}</li>`).join("")}</ul>`;
    s.words = pts.filter(p => p.state === "must").reduce((a, p) => a + wordsOf(p.text), 0);
  });
  d.slides.forEach((s, i) => { s.say = (BS.say || {})[s.key] ?? briefAutoSay(d, s, i); s.do = (BS.do || {})[s.key] || ""; });
}
const briefCiteHtml = t => esc(t).replace(/\[(\d+)\]/g, `<sup class="fn"><a>$1</a></sup>`);

// a word-for-word script built from the "must" points, with plain transitions (no AI: the words are the pages')
function briefAutoSay(d, s, i) {
  const next = d.slides[i + 1], end = next ? ` Next: ${next.kind === "BLUF" ? "the bottom line" : next.title.toLowerCase() === "questions" ? "your questions" : next.title}.` : "";
  const join = arr => arr.map(t => { t = stripCites(t); return /[.!?”"]$/.test(t) ? t : t + "."; }).join(" ");
  const must = (s.outline || []).filter(p => p.state === "must").map(p => p.text);
  switch (s.kind) {
    case "Title": return `Today's brief: ${d.title}.${BS.question ? ` It answers one question: ${BS.question}` : ""} It runs about ${d.minutes} minutes and draws on ${d.pages.length} wiki page${d.pages.length === 1 ? "" : "s"}.${end}`;
    case "BLUF": return `Bottom line up front. ${join(must)}${end}`;
    case "Gaps": return `What we don't yet know. ${join(must)}${d.drafts.length ? ` ${d.drafts.length} of the pages behind this brief are still drafts I have not verified.` : ""}${end}`;
    case "Sources": { const top = (s.srcRows || []).slice(0, 3).map(r => `${r.name}${r.rating ? `, rated ${r.rating}` : ""}`); return `These points rest on ${(s.srcRows || []).length} sources${top.length ? `; the main ones are ${top.join("; ")}` : ""}.${end}`; }
    case "Questions": return "That concludes the brief. I'll take your questions.";
    case "Connections": return `Here is how ${s.eyebrow} connects to the rest of the wiki.${end}`;
    case "Diagram": return `This diagram shows ${s.title} as the wiki describes it.${end}`;
    default: return `${i <= 2 ? "First" : "Now"}, ${s.kind === "Summary" || s.title.toLowerCase() === s.eyebrow.toLowerCase() ? s.title : `${s.eyebrow}: ${s.title}`}. ${join(must)}${end}`;
  }
}

// ---- the outline panel (next to the deck plan)
function briefOutlineView(d) {
  const host = $("#bbPlan");
  const mode = BS.omode || "bullets";
  let clock = 0;
  const windows = d.slides.map(s => { const a = clock; clock += s.secs; return [a, clock]; });
  const total = clock, spare = d.minutes * 60 - total;
  const qa = BS.qa || d.qs.map(x => ({ q: x.q, a: stripCites(x.a) }));
  host.innerHTML = `
    <div class="bb-row"><div class="chips"><button class="chip ${mode === "bullets" ? "on" : ""}" data-om="bullets">Bullet points</button><button class="chip ${mode === "words" ? "on" : ""}" data-om="words">Word for word</button></div>
      <button class="act sm" id="boReset" type="button" title="Forget your choices and let REACH pick again">Reset choices</button></div>
    <p class="small dim">REACH marked each point <b>must</b> (say it), <b>if time</b> or <b>skip</b> to fit about ${WPM} words a minute. Change any mark, reorder points, or add your own; the slides show the top “must” points. ${mode === "words" ? "Each Say box starts as a script made from the “must” points; edit it freely (your edits are kept)." : "Switch to Word for word for a full script."}</p>
    <div class="eyebrow">Timing at a glance</div>
    <table class="bb-plan"><thead><tr><th>#</th><th>Segment</th><th>Time</th><th>Clock</th></tr></thead><tbody>
      ${d.slides.map((s, i) => `<tr><td>${i + 1}</td><td>${esc(s.title)}</td><td class="nowrap">${mmss(s.secs)}</td><td class="nowrap">${mmss(windows[i][0])}–${mmss(windows[i][1])}</td></tr>`).join("")}
      <tr><td></td><td><b>Total</b></td><td class="nowrap"><b>${mmss(total)}</b></td><td class="small dim">${spare >= 0 ? `${mmss(spare)} spare` : `${mmss(-spare)} over`}</td></tr></tbody></table>
    ${d.slides.map((s, i) => {
      const say = s.words, need = Math.round(say / WPM * 60), over = need > s.secs * 1.15;
      return `<div class="bo-seg" data-seg="${i}">
        <div class="bo-h"><b>${i + 1}. ${esc(s.title)}</b> <span class="dim small">${mmss(s.secs)} · ${mmss(windows[i][0])}–${mmss(windows[i][1])}</span>${s.draft ? ` <span class="badge b-draft">draft</span>` : ""}
          ${s.outline.length ? `<span class="small ${over ? "bo-over" : "dim"}">must points ≈ ${say} words, about ${mmss(need)} to say${over ? " (over its time: mark some “if time”)" : ""}</span>` : ""}</div>
        ${s.outline.length ? `<ol class="bo-pts">${s.outline.map((p, k) => `<li class="st-${p.state}"><select class="filter sel bo-st" data-k="${k}"><option value="must" ${p.state === "must" ? "selected" : ""}>must</option><option value="optional" ${p.state === "optional" ? "selected" : ""}>if time</option><option value="skip" ${p.state === "skip" ? "selected" : ""}>skip</option></select>
          <span class="bo-t">${p.own ? `<input class="filter bo-own" data-k="${k}" value="${esc(p.text)}">` : briefCiteHtml(p.text)}</span>
          <span class="bb-ctl"><button class="mini" data-mv="-1" data-k="${k}" title="Move up">↑</button><button class="mini" data-mv="1" data-k="${k}" title="Move down">↓</button>${p.own ? `<button class="mini" data-rmown="${k}" title="Remove">×</button>` : ""}</span></li>`).join("")}</ol>` : ""}
        <div class="bo-add"><input class="filter bo-new" placeholder="Add your own point"><button class="act sm bo-addb" type="button">Add</button></div>
        <label class="bb-f">Do <input class="filter bo-do" value="${esc(s.do)}" placeholder="optional: what to show or click"></label>
        ${mode === "words" ? `<label class="bb-f">Say <textarea class="filter bo-say" rows="${Math.min(10, Math.max(3, Math.ceil(s.say.length / 90)))}">${esc(s.say)}</textarea></label>${(BS.say || {})[s.key] != null ? `<button class="act sm bo-sayreset" type="button">Rebuild Say from the points</button>` : ""}` : ""}
      </div>`; }).join("")}
    <div class="eyebrow">Before you brief: setup checklist</div>
    <textarea class="filter bo-wide" id="boSetup" rows="4" placeholder="One item per line, e.g. open the slides; test the projector; have the fallback ready">${esc(BS.setup || "")}</textarea>
    <div class="eyebrow">If something goes wrong</div>
    <textarea class="filter bo-wide" id="boWrong" rows="3" placeholder="One item per line, e.g. running long: skip slide 6">${esc(BS.wrong || "")}</textarea>
    <div class="eyebrow">Likely questions and short answers</div>
    <div id="boQa">${qa.map((x, k) => `<div class="bo-qa"><input class="filter" data-qq="${k}" value="${esc(x.q)}"><textarea class="filter" data-qa="${k}" rows="2">${esc(x.a)}</textarea><button class="mini" data-qd="${k}" title="Remove">×</button></div>`).join("")}</div>
    <button class="act sm" id="boQaAdd" type="button">Add a question</button>`;
  const save = () => { briefSave(); };
  const seg = el => d.slides[+el.closest(".bo-seg").dataset.seg];
  $$("[data-om]", host).forEach(b => b.addEventListener("click", () => { BS.omode = b.dataset.om; save(); briefPlan(); }));
  $("#boReset").addEventListener("click", () => { if (!confirm("Forget your outline choices (marks, order, added points, edited scripts)?")) return; BS.ov = {}; BS.own = {}; BS.ord = {}; BS.say = {}; save(); briefPlan(); });
  $$(".bo-st", host).forEach(sel => sel.addEventListener("change", () => { const s = seg(sel), p = s.outline[+sel.dataset.k]; BS.ov = BS.ov || {}; BS.ov[s.key + "|" + p.id] = sel.value; save(); briefPlan(); }));
  $$("[data-mv]", host).forEach(b => b.addEventListener("click", () => { const s = seg(b), k = +b.dataset.k, j = k + +b.dataset.mv; if (j < 0 || j >= s.outline.length) return; const ids = s.outline.map(p => p.id); [ids[k], ids[j]] = [ids[j], ids[k]]; BS.ord = BS.ord || {}; BS.ord[s.key] = ids; save(); briefPlan(); }));
  $$(".bo-addb", host).forEach(b => b.addEventListener("click", () => { const s = seg(b), inp = b.previousElementSibling, t = inp.value.trim(); if (!t) return; BS.own = BS.own || {}; (BS.own[s.key] = BS.own[s.key] || []).push({ id: "own" + Date.now().toString(36), text: t }); save(); briefPlan(); }));
  $$(".bo-new", host).forEach(i => i.addEventListener("keydown", e => { if (e.key === "Enter") i.nextElementSibling.click(); }));
  $$(".bo-own", host).forEach(i => i.addEventListener("change", () => { const s = seg(i), p = s.outline[+i.dataset.k]; const o = (BS.own[s.key] || []).find(x => x.id === p.id); if (o) { o.text = i.value; save(); briefPlan(); } }));
  $$("[data-rmown]", host).forEach(b => b.addEventListener("click", () => { const s = seg(b), p = s.outline[+b.dataset.rmown]; BS.own[s.key] = (BS.own[s.key] || []).filter(x => x.id !== p.id); save(); briefPlan(); }));
  $$(".bo-do", host).forEach(i => i.addEventListener("input", () => { BS.do = BS.do || {}; BS.do[seg(i).key] = i.value; save(); }));
  $$(".bo-say", host).forEach(t => t.addEventListener("input", () => { BS.say = BS.say || {}; BS.say[seg(t).key] = t.value; save(); }));
  $$(".bo-sayreset", host).forEach(b => b.addEventListener("click", () => { delete BS.say[seg(b).key]; save(); briefPlan(); }));
  $("#boSetup").addEventListener("input", e => { BS.setup = e.target.value; save(); });
  $("#boWrong").addEventListener("input", e => { BS.wrong = e.target.value; save(); });
  const qaSave = () => { BS.qa = $$(".bo-qa", host).map(r => ({ q: $("input", r).value, a: $("textarea", r).value })); save(); };
  $$("[data-qq],[data-qa]", host).forEach(e => e.addEventListener("input", qaSave));
  $$("[data-qd]", host).forEach(b => b.addEventListener("click", () => { b.closest(".bo-qa").remove(); qaSave(); }));
  $("#boQaAdd").addEventListener("click", () => { qaSave(); BS.qa.push({ q: "", a: "" }); save(); briefPlan(); });
}

// ---- the outline as a document (print, Word, outbox), in the shape of Brian's sample outline
function outlineDoc(d, lv) {
  const words = (BS.omode || "bullets") === "words";
  lv = lv || { pts: 99, cap: 0, opt: true };
  let clock = 0;
  const segs = d.slides.map((s, i) => { const a = clock; clock += s.secs; return { s, i, a, b: clock }; });
  const qa = (BS.qa || d.qs.map(x => ({ q: x.q, a: stripCites(x.a) }))).filter(x => x.q.trim());
  const blocks = [];
  blocks.push({ t: "title", text: d.title + ": speaking outline" });
  blocks.push({ t: "meta", text: [BS.presenter, d.courses.join(", "), `${d.minutes} minutes`, `prepared ${localDate()}`, words ? "word for word" : "bullet points"].filter(Boolean).join(" · ") });
  if (briefBanner()) blocks.unshift({ t: "banner", text: briefBanner() });
  if (BS.question) blocks.push({ t: "p", text: "Question: " + BS.question });
  blocks.push({ t: "h1", text: "Timing at a glance" });
  blocks.push({ t: "table", head: ["#", "Segment", "Time", "Clock"], rows: [...segs.map(x => [String(x.i + 1), x.s.title, mmss(x.s.secs), `${mmss(x.a)}–${mmss(x.b)}`]), ["", "Total", mmss(clock), clock <= d.minutes * 60 ? `${mmss(d.minutes * 60 - clock)} spare` : `${mmss(clock - d.minutes * 60)} over`]] });
  blocks.push({ t: "h1", text: "Talk outline" });
  segs.forEach(({ s, i, a, b }) => {
    blocks.push({ t: "h2", text: `${i + 1}. ${s.title} (${mmss(s.secs)} · ${mmss(a)}–${mmss(b)})` });
    const must = s.outline.filter(p => p.state === "must"), opt = lv.opt ? s.outline.filter(p => p.state === "optional") : [];
    if (!words || !s.say) {
      must.slice(0, lv.pts).forEach(p => blocks.push({ t: "bullet", text: clip(stripCites(p.text), lv.cap) + (p.text.match(/\[\d+\]/) ? ` [${[...p.text.matchAll(/\[(\d+)\]/g)].map(m => m[1]).join(", ")}]` : "") }));
      opt.slice(0, lv.pts).forEach(p => blocks.push({ t: "bullet", text: "If time: " + clip(stripCites(p.text), lv.cap), dim: true }));
    }
    if (s.do) blocks.push({ t: "do", text: s.do });
    if (words && s.say) blocks.push({ t: "say", text: s.say });
  });
  const lines = t => String(t || "").split(/\n/).map(x => x.trim()).filter(Boolean);
  if (lines(BS.setup).length) { blocks.push({ t: "h1", text: "Before you brief: setup checklist" }); lines(BS.setup).forEach(x => blocks.push({ t: "bullet", text: x })); }
  if (lines(BS.wrong).length) { blocks.push({ t: "h1", text: "If something goes wrong" }); lines(BS.wrong).forEach(x => blocks.push({ t: "bullet", text: x })); }
  if (qa.length) { blocks.push({ t: "h1", text: "Likely questions (short answers)" }); blocks.push({ t: "table", head: ["Question", "Short answer"], rows: qa.map(x => [x.q, clip(x.a, lv.cap ? lv.cap * 2 : 0)]) }); }
  if (lv.opt && d.cites.size) { blocks.push({ t: "h1", text: "Sources cited" }); [...d.cites].forEach(([g, c]) => blocks.push({ t: "bullet", text: `[${g}] ${c.txt.replace(/\[\[([^\]|]+)(?:\\?\|([^\]]+))?\]\]/g, (m, a, b) => b || a)}` })); }
  if (briefBanner()) blocks.push({ t: "banner", text: briefBanner() });
  return blocks;
}
function blocksHtml(blocks) {
  return blocks.map(b => {
    switch (b.t) {
      case "banner": return `<div class="o-banner">${esc(b.text)}</div>`;
      case "title": return `<h1>${esc(b.text)}</h1>`;
      case "meta": return `<p class="o-meta">${esc(b.text)}</p>`;
      case "h1": return `<h2>${esc(b.text)}</h2>`;
      case "h2": return `<h3>${esc(b.text)}</h3>`;
      case "bullet": return `<ul class="o-b"><li class="${b.dim ? "o-dim" : ""}">${esc(b.text)}</li></ul>`;
      case "do": return `<p class="o-do"><b>Do:</b> ${esc(b.text)}</p>`;
      case "say": return `<p class="o-say"><b>Say:</b> ${esc(b.text)}</p>`;
      case "table": return `<table class="o-tab"><thead><tr>${b.head.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${b.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
      default: return `<p>${esc(b.text)}</p>`;
    }
  }).join("").replace(/<\/ul><ul class="o-b">/g, "");
}
// The size limit applies to bullet-point outlines; a word-for-word script is kept whole.
const OUTLINE_LEVELS = {
  "1": [{ pts: 3, cap: 160, opt: false }, { pts: 2, cap: 130, opt: false }, { pts: 1, cap: 110, opt: false }, { pts: 1, cap: 70, opt: false }],
  "2": [{ pts: 99, cap: 0, opt: true }, { pts: 5, cap: 200, opt: false }, { pts: 3, cap: 160, opt: false }, { pts: 2, cap: 120, opt: false }],
  "full": [{ pts: 99, cap: 0, opt: true }],
};
function outlineFit(d) {
  const levels = (BS.omode || "bullets") === "words" ? OUTLINE_LEVELS.full : (OUTLINE_LEVELS[BS.outline] || OUTLINE_LEVELS.full);
  if (levels.length === 1) return levels[0];
  const maxH = (BS.outline === "1" ? 1 : 2) * 9.8 * 96 * 0.86;
  const probe = document.createElement("div");
  probe.className = "print-outline outline-probe"; probe.style.cssText = "position:absolute;left:-10000px;top:0;width:7.3in;visibility:hidden;";
  document.body.appendChild(probe);
  try { for (const lv of levels) { probe.innerHTML = blocksHtml(outlineDoc(d, lv)); if (probe.scrollHeight <= maxH) return lv; } return levels[levels.length - 1]; }
  finally { probe.remove(); }
}
function outlineHtml(d, lv) { return blocksHtml(outlineDoc(d, lv)); }
function printOutline(d) { printWith("print-outline", "size: letter; margin: 0.6in;", outlineHtml(d, outlineFit(d))); }

function blocksMd(blocks) {
  return blocks.map(b => ({ banner: `**${b.text}**`, title: `# ${b.text}`, meta: `*${b.text}*`, h1: `## ${b.text}`, h2: `### ${b.text}`, bullet: `- ${b.dim ? "*" + b.text + "*" : b.text}`, do: `**Do:** ${b.text}`, say: `**Say:** ${b.text}`,
    table: b.head ? `| ${b.head.join(" | ")} |\n| ${b.head.map(() => "---").join(" | ")} |\n` + (b.rows || []).map(r => `| ${r.map(c => String(c).replace(/\|/g, "\\|")).join(" | ")} |`).join("\n") : "" }[b.t] ?? b.text)).join("\n\n").replace(/\n\n- /g, "\n- ") + "\n";
}
const blobB64 = blob => new Promise((ok, bad) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = bad; r.readAsDataURL(blob); });

// ---- a small Word (.docx) writer: headings, paragraphs, bullets and tables (JSZip comes with the PowerPoint library)
async function makeDocx(blocks) {
  await loadPptx();
  const x = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const run = (t, o = {}) => `<w:r><w:rPr>${o.b ? "<w:b/>" : ""}${o.i ? "<w:i/>" : ""}${o.color ? `<w:color w:val="${o.color}"/>` : ""}${o.sz ? `<w:sz w:val="${o.sz}"/>` : ""}</w:rPr><w:t xml:space="preserve">${x(t)}</w:t></w:r>`;
  const para = (inner, style, extra = "") => `<w:p><w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ""}${extra}</w:pPr>${inner}</w:p>`;
  const body = blocks.map(b => {
    switch (b.t) {
      case "banner": return para(run(b.text, { b: true, color: "007A33" }), null, `<w:jc w:val="center"/>`);
      case "title": return para(run(b.text), "Title");
      case "meta": return para(run(b.text, { i: true, color: "555555" }));
      case "h1": return para(run(b.text), "Heading1");
      case "h2": return para(run(b.text), "Heading2");
      case "bullet": return para(run("•  ") + run(b.text, b.dim ? { color: "666666", i: true } : {}), null, `<w:ind w:left="360" w:hanging="240"/>`);
      case "do": return para(run("Do: ", { b: true }) + run(b.text));
      case "say": return para(run("Say: ", { b: true }) + run(b.text));
      case "table": {
        const cell = (t, h) => `<w:tc><w:tcPr><w:tcW w:w="0" w:type="auto"/>${h ? `<w:shd w:val="clear" w:color="auto" w:fill="E8EDF3"/>` : ""}</w:tcPr>${para(run(t, h ? { b: true } : {}))}</w:tc>`;
        return `<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map(k => `<w:${k} w:val="single" w:sz="4" w:space="0" w:color="AAAAAA"/>`).join("")}</w:tblBorders></w:tblPr>` +
          `<w:tr>${b.head.map(h => cell(h, true)).join("")}</w:tr>` + b.rows.map(r => `<w:tr>${r.map(c => cell(c)).join("")}</w:tr>`).join("") + `</w:tbl>` + para("");
      }
      default: return para(run(b.text));
    }
  }).join("");
  const W_NS = `xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${W_NS}>
    <w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="80" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
    <w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
    <w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="60"/></w:pPr><w:rPr><w:b/><w:color w:val="10253F"/><w:sz w:val="40"/></w:rPr></w:style>
    <w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:color w:val="10253F"/><w:sz w:val="30"/></w:rPr></w:style>
    <w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="180" w:after="60"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:color w:val="1F3A5F"/><w:sz w:val="25"/></w:rPr></w:style>
    <w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:tblPr><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style></w:styles>`;
  const zip = new JSZip();
  zip.file("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`);
  zip.file("_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
  zip.file("word/_rels/document.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  zip.file("word/styles.xml", styles);
  zip.file("word/document.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${W_NS}><w:body>${body}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1008" w:right="1080" w:bottom="1008" w:left="1080" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>`);
  return zip.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
}

// ---- the tab
function renderBrief(sub) {
  if (sub) { const p = W.byPath.get(decodeURIComponent(sub)); if (p && !BS.paths.includes(p.path)) { BS.paths = [p.path, ...BS.paths.filter(x => x !== p.path)].slice(0, 12); BS.blufEdited = false; briefSave(); } }
  view().innerHTML = toolPage("brief", `
    <div class="brief-grid">
      <section class="panel bb-left">
        <div class="eyebrow">1 · Material</div>
        <input id="bbQ" class="filter" placeholder="Search the wiki to add a page" autocomplete="off"><div id="bbHits" class="bb-hits"></div>
        <ol id="bbSel" class="bb-sel"></ol>
        <div class="eyebrow">2 · Length</div>
        <div class="chips" id="bbLen">${BRIEF_LENGTHS.map(m => `<button class="chip ${!BS.custom && BS.minutes === m ? "on" : ""}" data-m="${m}">${m} min</button>`).join("")}<input id="bbCustom" class="filter bb-num" type="number" min="1" max="120" placeholder="other" value="${esc(BS.custom)}"></div>
        <div class="eyebrow">3 · Details</div>
        <label class="bb-f">Title <input id="bbTitle" class="filter" value="${esc(BS.title)}" placeholder="defaults to the first page's title"></label>
        <label class="bb-f">Presenter <input id="bbPresenter" class="filter" value="${esc(BS.presenter)}"></label>
        <label class="bb-f">Question it answers <input id="bbQuestion" class="filter" value="${esc(BS.question)}" placeholder="optional"></label>
        <label class="bb-f">Style <select id="bbStyle" class="filter sel"><option value="reach" ${BS.style === "reach" ? "selected" : ""}>REACH</option><option value="plain" ${BS.style === "plain" ? "selected" : ""}>Plain briefing</option></select></label>
        <label class="bb-f">Banner <select id="bbBanner" class="filter sel">${BRIEF_BANNERS.map(b => `<option ${BS.banner === b ? "selected" : ""}>${b}</option>`).join("")}<option value="custom" ${BS.banner === "custom" ? "selected" : ""}>Custom…</option></select></label>
        <input id="bbBannerCustom" class="filter" placeholder="Banner text" value="${esc(BS.bannerCustom)}" ${BS.banner === "custom" ? "" : "hidden"}>
        <label class="bb-f">Outline size <select id="bbOutline" class="filter sel"><option value="1" ${BS.outline === "1" ? "selected" : ""}>One page</option><option value="2" ${BS.outline === "2" ? "selected" : ""}>Two pages</option><option value="full" ${BS.outline === "full" ? "selected" : ""}>Full</option></select></label>
        <div class="eyebrow">4 · BLUF</div>
        <textarea id="bbBluf" class="filter bb-bluf" rows="6" placeholder="Built from the chosen pages' own opening sentences and judgments"></textarea>
        <div class="bb-row"><span class="dim small" id="bbBlufNote"></span><button class="act sm" id="bbBlufReset" type="button">Rebuild from pages</button></div>
      </section>
      <section class="panel bb-right">
        <div class="bb-actions">
          <button class="act primary" id="bbPresent" type="button">${icon("play", 14)} Present</button>
          <button class="act" id="bbRehearse" type="button" title="Present with a timer for each slide and your speaker notes; reports planned against actual">⏱ Rehearse</button>
          <button class="act" id="bbPdf" type="button">Deck PDF</button>
          <button class="act" id="bbNotesPdf" type="button" title="Each slide with its speaker notes under it, one per page">Notes pages PDF</button>
          <button class="act" id="bbPptx" type="button">PowerPoint</button>
          <button class="act" id="bbOutlinePrint" type="button">Outline PDF</button>
          <button class="act" id="bbOutlineDocx" type="button">Outline Word</button>
          <button class="act" id="bbOutbox" type="button" title="Save the brief's record, deck and outline to the outbox (outside the vault); the AI files it into 04-outputs as a draft">Save to outbox</button>
        </div>
        <div id="bbMsg" class="bb-msg"></div>
        <div class="chips" id="bbViews"><button class="chip" data-v="deck">Deck plan</button><button class="chip" data-v="outline">Speaking outline</button></div>
        <div id="bbPlan"></div>
      </section>
    </div>`);
  const refresh = () => { briefSave(); briefPlan(); };
  const q = $("#bbQ");
  q.addEventListener("input", () => briefHits(q.value));
  q.addEventListener("keydown", e => { if (e.key === "Enter") { const a = $("#bbHits [data-add]"); if (a) a.click(); } });
  $("#bbHits").addEventListener("click", e => { const a = e.target.closest("[data-add]"); if (!a) return; e.preventDefault(); if (!BS.paths.includes(a.dataset.add)) BS.paths.push(a.dataset.add); BS.blufEdited = false; q.value = ""; $("#bbHits").innerHTML = ""; briefSelList(); refresh(); q.focus(); });
  $("#bbSel").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    const i = +b.dataset.i;
    if (b.dataset.act === "rm") BS.paths.splice(i, 1);
    if (b.dataset.act === "up" && i > 0) [BS.paths[i - 1], BS.paths[i]] = [BS.paths[i], BS.paths[i - 1]];
    if (b.dataset.act === "dn" && i < BS.paths.length - 1) [BS.paths[i + 1], BS.paths[i]] = [BS.paths[i], BS.paths[i + 1]];
    BS.blufEdited = false; briefSelList(); refresh();
  });
  $$("#bbLen .chip").forEach(c => c.addEventListener("click", () => { BS.minutes = +c.dataset.m; BS.custom = ""; $("#bbCustom").value = ""; $$("#bbLen .chip").forEach(x => x.classList.toggle("on", x === c)); refresh(); }));
  $("#bbCustom").addEventListener("input", e => { BS.custom = e.target.value; $$("#bbLen .chip").forEach(x => x.classList.toggle("on", !BS.custom && +x.dataset.m === BS.minutes)); refresh(); });
  [["#bbTitle", "title"], ["#bbPresenter", "presenter"], ["#bbQuestion", "question"], ["#bbBannerCustom", "bannerCustom"]].forEach(([s, k]) => $(s).addEventListener("input", e => { BS[k] = e.target.value; refresh(); }));
  [["#bbStyle", "style"], ["#bbOutline", "outline"]].forEach(([s, k]) => $(s).addEventListener("change", e => { BS[k] = e.target.value; refresh(); }));
  $("#bbBanner").addEventListener("change", e => { BS.banner = e.target.value; $("#bbBannerCustom").hidden = BS.banner !== "custom"; refresh(); });
  $("#bbBluf").addEventListener("input", e => { BS.bluf = e.target.value; BS.blufEdited = true; briefSave(); $("#bbBlufNote").textContent = "Edited by you."; clearTimeout(BS._t); BS._t = setTimeout(briefPlan, 400); });
  $("#bbBlufReset").addEventListener("click", () => { BS.blufEdited = false; refresh(); });
  $("#bbPresent").addEventListener("click", () => { const d = buildDeck(); if (d.pages.length) presentDeck(d, 0); });
  $("#bbRehearse").addEventListener("click", () => { const d = buildDeck(); if (d.pages.length) presentDeck(d, 0, { rehearse: true }); });
  $("#bbNotesPdf").addEventListener("click", () => { const d = buildDeck(); if (d.pages.length) printNotes(d); });
  $("#bbPdf").addEventListener("click", () => { const d = buildDeck(); if (d.pages.length) printDeck(d); });
  $("#bbOutlinePrint").addEventListener("click", () => { const d = buildDeck(); if (d.pages.length) printOutline(d); });
  $("#bbPptx").addEventListener("click", async () => { const d = buildDeck(); if (!d.pages.length) return; briefMsg("Building the PowerPoint…"); try { const pptx = await makePptx(d); await pptx.writeFile({ fileName: briefFileBase(d) + ".pptx" }); briefMsg("PowerPoint downloaded."); } catch (err) { briefMsg("Could not build the PowerPoint: " + err.message, true); } });
  $("#bbOutbox").addEventListener("click", () => briefOutbox());
  $("#bbOutlineDocx").addEventListener("click", async () => { const d = buildDeck(); if (!d.pages.length) return; try { wbDownload(briefFileBase(d) + " - outline.docx", await makeDocx(outlineDoc(d, outlineFit(d)))); briefMsg("Outline downloaded as Word."); } catch (err) { briefMsg("Could not build the Word file: " + err.message, true); } });
  $$("#bbViews .chip").forEach(c => c.addEventListener("click", () => { BS.view = c.dataset.v; briefSave(); briefPlan(); }));
  briefSelList(); briefPlan();
}

function briefMsg(t, bad) { const m = $("#bbMsg"); if (m) { m.textContent = t; m.classList.toggle("bad", !!bad); } }

function briefHits(qv) {
  const k = norm(qv), box = $("#bbHits");
  if (!k) { box.innerHTML = ""; return; }
  const hits = W.pages.filter(p => p.type !== "meta" && !BS.paths.includes(p.path)).map(p => {
    const t = norm(p.title), al = norm(p.aliases.join(" | ")), body = norm(p.snippet || "");
    const sc = (t.startsWith(k) ? 6 : 0) + (t.includes(k) ? 4 : 0) + (al.includes(k) ? 3 : 0) + (body.includes(k) ? 1 : 0);
    return { p, sc };
  }).filter(x => x.sc).sort((a, b) => b.sc - a.sc || sortTitle(a.p, b.p)).slice(0, 10);
  box.innerHTML = hits.length ? hits.map(h => `<a href="#" data-add="${esc(h.p.path)}"><span class="dot" style="background:${(TYPES[h.p.type] || [0, "#8fd3ff"])[1]}"></span>${esc(h.p.title)} <span class="dim small">${esc((TYPES[h.p.type] || ["Page"])[0])} · ${esc(h.p.status)}</span></a>`).join("") : `<span class="dim small">No pages match.</span>`;
}

function briefSelList() {
  const ol = $("#bbSel");
  ol.innerHTML = BS.paths.map(x => W.byPath.get(x)).map((p, i) => p ? `<li>${pageLink(p)} ${p.status !== "verified" ? `<span class="badge b-draft">draft</span>` : ""}<span class="bb-ctl"><button class="mini" data-act="up" data-i="${i}" title="Move up">↑</button><button class="mini" data-act="dn" data-i="${i}" title="Move down">↓</button><button class="mini" data-act="rm" data-i="${i}" title="Remove">×</button></span></li>` : "").join("") || `<li class="dim small">No pages yet. Search above, or use “▶ Brief” on any page.</li>`;
}

const localDate = () => new Date().toLocaleDateString("en-CA");   // YYYY-MM-DD, local time
const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
function briefPlan() {
  const host = $("#bbPlan"); if (!host) return;
  if (!BS.paths.length) { host.innerHTML = `<p class="dim">Add one or more pages to see the deck.</p>`; $("#bbBluf").value = ""; return; }
  const d = buildDeck();
  if (!BS.blufEdited) { $("#bbBluf").value = BS.bluf; $("#bbBlufNote").textContent = "Built from the pages."; }
  $$("#bbViews .chip").forEach(c => c.classList.toggle("on", c.dataset.v === (BS.view || "deck")));
  if ((BS.view || "deck") === "outline") { briefOutlineView(d); return; }
  const used = d.slides.reduce((a, s) => a + s.secs, 0);
  host.innerHTML = `<div class="eyebrow">${d.slides.length} slides · ${d.minutes} minutes (${mmss(used)} planned)${d.left ? ` · ${d.left} more slide${d.left === 1 ? "" : "s"} of material left out at this length` : ""}</div>
    <table class="bb-plan"><thead><tr><th>#</th><th>Slide</th><th>Time</th><th>Key points</th></tr></thead><tbody>
    ${d.slides.map((s, i) => `<tr><td>${i + 1}</td><td><a href="#" data-show="${i}">${esc(s.title)}</a><div class="dim small">${esc(s.kind)}${s.eyebrow && s.kind !== "Title" ? " · " + esc(s.eyebrow) : ""}${s.draft ? ` <span class="badge b-draft">draft</span>` : ""}</div></td><td class="nowrap">${mmss(s.secs)}</td><td class="small">${esc(s.points.slice(0, 2).join(" · ")).slice(0, 260)}</td></tr>`).join("")}
    </tbody></table>
    ${d.qs.length ? `<div class="eyebrow">Likely questions</div><ul class="small">${d.qs.map(x => `<li><b>${esc(x.q)}</b> ${esc(x.a)}</li>`).join("")}</ul>` : ""}
    ${briefRehearsalHtml()}`;
  $$("[data-show]", host).forEach(a => a.addEventListener("click", e => { e.preventDefault(); presentDeck(buildDeck(), +a.dataset.show); }));
}

// ---- presenting
function slideHtml(s, d, i) {
  const banner = briefBanner();
  const ban = banner ? `<div class="b-banner">${esc(banner)}</div>` : "";
  const tag = s.draft ? `<span class="b-draft">DRAFT · not yet verified</span>` : "";
  if (s.cls === "title") return `${ban}<div class="b-eyebrow">REACH brief${d.courses.length ? " · " + esc(d.courses.join(", ")) : ""}</div>
    <h1>${esc(s.title)}</h1><div class="b-stripes"><i></i><i></i><i></i></div>
    <div class="b-meta">${BS.presenter ? `<span>${esc(BS.presenter)}</span> · ` : ""}<span class="dim">${esc(localDate())} · ${d.minutes} minutes · ${d.pages.length} wiki page${d.pages.length === 1 ? "" : "s"}</span></div>
    ${BS.question ? `<div class="b-q"><span>Question</span>${esc(BS.question)}</div>` : ""}
    ${ban ? `<div class="b-banner bot">${esc(banner)}</div>` : ""}`;
  return `${ban}<div class="b-eyebrow">${esc(s.eyebrow || "")}${tag}</div><h2>${esc(s.title)}</h2><div class="b-body ${s.cls === "graph" ? "b-graph" : ""} ${s.cls === "diagram" ? "b-diagram" : ""}" ${s.cls === "graph" ? `data-graph="${esc(s.graphOf.path)}"` : ""} ${s.diagram ? `data-diagram="${esc(s.diagram)}"` : ""}>${s.body}</div>${ban ? `<div class="b-banner bot">${esc(banner)}</div>` : ""}<div class="b-foot">${i + 1}</div>`;
}

function presentDeck(d, start, opts = {}) {
  closeBrief();
  const el = document.createElement("div");
  el.className = "brief" + (BS.style === "plain" ? " plain" : ""); el.id = "brief";
  el.innerHTML = `<div class="brief-stage">${d.slides.map((s, i) => `<section class="slide ${s.cls}" data-i="${i}">${slideHtml(s, d, i)}</section>`).join("")}</div>
    <aside class="b-notes" id="bNotes" hidden></aside>
    <div class="brief-nav"><span class="b-brand">REACH</span><span id="bCount"></span><span id="bTime" class="b-time"></span><span id="bClock" class="b-clock" hidden></span><span class="b-keys">← → move · N notes · T timer · F full screen · Esc close</span>
      <button class="mini" id="bPrev" type="button">‹</button><button class="mini" id="bNext" type="button">›</button><button class="mini" id="bNotesB" type="button">Notes</button><button class="mini" id="bTimer" type="button">Timer</button><button class="mini" id="bFull" type="button">Full screen</button><button class="mini" id="bClose" type="button">Close</button></div>
    <div class="brief-progress"><span id="bProg"></span></div>`;
  document.body.appendChild(el);
  document.body.classList.add("briefing");
  BRIEF = { i: 0, n: d.slides.length, d, done: new Set(), notes: false, timer: null, spent: d.slides.map(() => 0) };
  $("#bPrev").addEventListener("click", () => briefGo(BRIEF.i - 1));
  $("#bNotesB").addEventListener("click", briefNotes);
  $("#bTimer").addEventListener("click", briefTimer);
  $("#bNext").addEventListener("click", () => briefGo(BRIEF.i + 1));
  $("#bClose").addEventListener("click", closeBrief);
  $("#bFull").addEventListener("click", briefFull);
  briefGo(start || 0);
  if (opts.rehearse) { briefNotes(true); briefTimer(); }
}
// speaker notes: what to say and do for the slide, from the speaking outline
function briefNotes(on) {
  if (!BRIEF) return; BRIEF.notes = typeof on === "boolean" ? on : !BRIEF.notes;
  $("#bNotes").hidden = !BRIEF.notes; $("#brief").classList.toggle("with-notes", BRIEF.notes); $("#bNotesB").classList.toggle("on", BRIEF.notes);
  briefNotesFill(); const s = $(`#brief .slide[data-i="${BRIEF.i}"]`); if (s) fitSlide(s);
}
function briefNotesFill() {
  if (!BRIEF || !BRIEF.notes) return;
  const s = BRIEF.d.slides[BRIEF.i], next = BRIEF.d.slides[BRIEF.i + 1];
  $("#bNotes").innerHTML = `<div class="eyebrow">Speaker notes · ${BRIEF.i + 1}. ${esc(s.title)}</div>${s.do ? `<p class="b-do"><b>Do:</b> ${esc(s.do)}</p>` : ""}<p class="b-say">${esc(stripCites(s.say || ""))}</p>${(s.outline || []).filter(p => p.state === "optional").length ? `<p class="small dim"><b>If time:</b> ${(s.outline || []).filter(p => p.state === "optional").map(p => esc(stripCites(p.text))).join(" · ")}</p>` : ""}${next ? `<p class="small dim">Next: ${esc(next.title)}</p>` : ""}`;
}
// the rehearsal timer: time spent on each slide, against its plan
function briefTimer() {
  if (!BRIEF) return; const T = BRIEF;
  if (T.timer) { clearInterval(T.timer.id); T.spent[T.i] += (Date.now() - T.timer.at) / 1000; T.timer = null; }
  else { T.timer = { at: Date.now(), id: setInterval(briefClock, 250) }; T.rehearsed = true; }
  $("#bTimer").classList.toggle("on", !!T.timer); $("#bTimer").textContent = T.timer ? "Pause" : "Timer"; $("#bClock").hidden = false; briefClock();
}
function briefSpend() { const T = BRIEF; if (T && T.timer) { const now = Date.now(); T.spent[T.i] += (now - T.timer.at) / 1000; T.timer.at = now; } }
function briefClock() {
  const T = BRIEF; if (!T || !$("#bClock")) return;
  const live = T.timer ? (Date.now() - T.timer.at) / 1000 : 0, here = T.spent[T.i] + live, plan = T.d.slides[T.i].secs, total = T.spent.reduce((a, b) => a + b, 0) + live;
  const c = $("#bClock"); c.textContent = `⏱ ${mmss(Math.round(here))} of ${mmss(plan)} · total ${mmss(Math.round(total))} of ${mmss(T.d.minutes * 60)}`;
  c.classList.toggle("over", here > plan * 1.1); c.classList.toggle("near", here > plan * .85 && here <= plan * 1.1);
}
function briefRehearsalHtml() {
  const R = BS.rehearsal; if (!R || !R.rows || !R.rows.length) return "";
  const tot = R.rows.reduce((a, r) => a + r.actual, 0), plan = R.rows.reduce((a, r) => a + r.planned, 0);
  return `<div class="eyebrow">Last rehearsal · ${esc(R.date)}</div><table class="bb-plan"><thead><tr><th>#</th><th>Slide</th><th>Planned</th><th>Actual</th><th></th></tr></thead><tbody>
    ${R.rows.map((r, i) => { const d = r.actual - r.planned; return `<tr><td>${i + 1}</td><td>${esc(r.title)}</td><td class="nowrap">${mmss(r.planned)}</td><td class="nowrap">${mmss(r.actual)}</td><td class="nowrap small ${d > r.planned * .15 ? "bo-over" : "dim"}">${r.actual ? (d >= 0 ? "+" : "−") + mmss(Math.abs(d)) : "skipped"}</td></tr>`; }).join("")}
    <tr><td></td><td><b>Total</b></td><td class="nowrap"><b>${mmss(plan)}</b></td><td class="nowrap"><b>${mmss(tot)}</b></td><td class="nowrap small ${tot > plan ? "bo-over" : "dim"}">${tot >= plan ? "+" : "−"}${mmss(Math.abs(tot - plan))}</td></tr></tbody></table>
    <p class="small dim">Slides well over their time are marked. In the speaking outline, mark points “if time” to shorten them.</p>`;
}

function briefFull() {
  const el = $("#brief"); if (!el) return;
  if (document.fullscreenElement) document.exitFullscreen(); else el.requestFullscreen && el.requestFullscreen().catch(() => {});
}

async function fillSlideMedia(s, opts) {
  const g = $("[data-graph]", s);
  if (g && !g.dataset.done) { g.dataset.done = 1; const p = W.byPath.get(g.dataset.graph); drawGraph(g, p, { w: g.clientWidth || 1000, h: Math.max(320, g.clientHeight || 480), labels: true }); }
  const dg = $("[data-diagram]", s);
  if (dg && !dg.dataset.done) { dg.dataset.done = 1; dg.innerHTML = await diagramSvg(dg.dataset.diagram); }
}

function briefGo(i) {
  if (!BRIEF) return;
  briefSpend();
  BRIEF.i = Math.max(0, Math.min(BRIEF.n - 1, i));
  briefNotesFill(); briefClock();
  $$("#brief .slide").forEach((s, k) => s.classList.toggle("on", k === BRIEF.i));
  $("#bCount").textContent = `${BRIEF.i + 1} / ${BRIEF.n}`;
  const sl = BRIEF.d.slides[BRIEF.i];
  $("#bTime").textContent = sl ? `· ${mmss(sl.secs)} for this slide` : "";
  $("#bProg").style.width = ((BRIEF.i + 1) / BRIEF.n * 100) + "%";
  const s = $(`#brief .slide[data-i="${BRIEF.i}"]`);
  fillSlideMedia(s).then(() => fitSlide(s));
  fitSlide(s);
}

function fitSlide(s) {
  const body = $(".b-body", s); if (!body || body.classList.contains("b-graph") || body.classList.contains("b-diagram")) return;
  let size = s.classList.contains("title") ? 26 : 24;
  body.style.fontSize = size + "px";
  while (body.scrollHeight > body.clientHeight + 2 && size > 14) { size -= 1; body.style.fontSize = size + "px"; }
}

function closeBrief() {
  if (BRIEF && BRIEF.rehearsed) {
    briefSpend(); if (BRIEF.timer) clearInterval(BRIEF.timer.id);
    BS.rehearsal = { date: new Date().toLocaleString(), rows: BRIEF.d.slides.map((s, k) => ({ title: s.title, planned: s.secs, actual: Math.round(BRIEF.spent[k]) })) };
    briefSave(); setTimeout(() => { if (currentRoute.startsWith("workbench/slides")) briefPlan(); }, 0);
  } else if (BRIEF && BRIEF.timer) clearInterval(BRIEF.timer.id);
  const el = $("#brief"); if (el) el.remove();
  document.body.classList.remove("briefing");
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  BRIEF = null;
}

// ---- print (PDF) : the browser's own "Save as PDF"
function printWith(cls, pageCss, html, after) {
  $$(".print-root").forEach(x => x.remove()); $("#printPage") && $("#printPage").remove();
  const st = document.createElement("style"); st.id = "printPage"; st.textContent = `@page { ${pageCss} }`;
  document.head.appendChild(st);
  const root = document.createElement("div"); root.className = "print-root " + cls; root.innerHTML = html;
  document.body.appendChild(root); document.body.classList.add("printing");
  const done = () => { root.remove(); st.remove(); document.body.classList.remove("printing"); window.removeEventListener("afterprint", done); };
  window.addEventListener("afterprint", done);
  Promise.resolve(after && after(root)).then(() => setTimeout(() => window.print(), 300));
}

function printDeck(d) {
  printWith("print-deck" + (BS.style === "plain" ? " plain" : ""), "size: 13.333in 7.5in; margin: 0;",
    d.slides.map((s, i) => `<section class="slide on ${s.cls}">${slideHtml(s, d, i)}</section>`).join(""),
    async root => { for (const s of $$(".slide", root)) { await fillSlideMedia(s); fitSlide(s); } });
}

function printNotes(d) {
  printWith("print-deck print-notes" + (BS.style === "plain" ? " plain" : ""), "size: letter; margin: 0.5in;",
    d.slides.map((s, i) => `<div class="n-page"><div class="n-slide"><section class="slide on ${s.cls}">${slideHtml(s, d, i)}</section></div>
      <div class="n-notes"><div class="n-h">${i + 1}. ${esc(s.title)} <span>${mmss(s.secs)}</span></div>${s.do ? `<p><b>Do:</b> ${esc(s.do)}</p>` : ""}<p>${esc(stripCites(s.say || ""))}</p>
      ${(s.outline || []).filter(p => p.state === "must").length ? `<ul>${s.outline.filter(p => p.state === "must").map(p => `<li>${esc(stripCites(p.text))}</li>`).join("")}</ul>` : ""}</div></div>`).join(""),
    async root => { for (const s of $$(".slide", root)) { await fillSlideMedia(s); fitSlide(s); } });
}

const clip = (t, n) => !n || t.length <= n ? t : t.slice(0, t.lastIndexOf(" ", n - 1) > n * 0.6 ? t.lastIndexOf(" ", n - 1) : n - 1) + "…";

// ---- PowerPoint (PptxGenJS, vendored, loaded only when needed)
let pptxLoading = null;
function loadPptx() {
  if (window.PptxGenJS) return Promise.resolve();
  return pptxLoading || (pptxLoading = new Promise((ok, bad) => { const s = document.createElement("script"); s.src = "assets/vendor/pptxgenjs/pptxgen.bundle.js"; s.onload = ok; s.onerror = () => bad(new Error("PowerPoint library missing")); document.head.appendChild(s); }));
}
async function svgToPng(svgText, w, h) {
  const url = URL.createObjectURL(new Blob([svgText], { type: "image/svg+xml" }));
  try {
    const img = new Image(); img.src = url; await img.decode();
    const k = Math.min(w / (img.naturalWidth || w), h / (img.naturalHeight || h));
    const c = document.createElement("canvas"); c.width = Math.round((img.naturalWidth || w) * k * 2); c.height = Math.round((img.naturalHeight || h) * k * 2);
    const g = c.getContext("2d"); if (BS.style === "plain") { g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); }
    g.drawImage(img, 0, 0, c.width, c.height);
    return { data: c.toDataURL("image/png"), w: c.width / 2, h: c.height / 2 };
  } finally { URL.revokeObjectURL(url); }
}
async function makePptx(d) {
  await loadPptx();
  const plain = BS.style === "plain";
  const C = plain ? { bg: "FFFFFF", text: "1A1F27", dim: "5A6472", accent: "1F3A5F", warn: "B26B00" } : { bg: "070A0E", text: "E6EDF5", dim: "8A97A8", accent: "FFB347", warn: "FFB347" };
  const pptx = new PptxGenJS(); pptx.layout = "LAYOUT_WIDE"; pptx.title = d.title; pptx.company = "REACH";
  const banner = briefBanner();
  for (const [i, s] of d.slides.entries()) {
    const sl = pptx.addSlide(); sl.background = { color: C.bg };
    if (banner) { sl.addText(banner, { x: 0, y: 0.05, w: 13.33, h: 0.3, align: "center", fontSize: 11, bold: true, color: plain ? "007A33" : "6FD08C", fontFace: "Arial" }); sl.addText(banner, { x: 0, y: 7.15, w: 13.33, h: 0.3, align: "center", fontSize: 11, bold: true, color: plain ? "007A33" : "6FD08C", fontFace: "Arial" }); }
    sl.addText((s.cls === "title" ? "REACH BRIEF" : (s.eyebrow || "").toUpperCase()) + (s.draft ? "   ·   DRAFT, NOT YET VERIFIED" : ""), { x: 0.6, y: 0.45, w: 12, h: 0.35, fontSize: 12, bold: true, color: s.draft ? C.warn : C.accent, fontFace: "Arial", charSpacing: 2 });
    sl.addText(s.title, { x: 0.6, y: 0.8, w: 12.1, h: s.cls === "title" ? 1.4 : 0.9, fontSize: s.cls === "title" ? 40 : 30, bold: true, color: C.text, fontFace: "Arial" });
    const top = s.cls === "title" ? 2.4 : 1.85;
    if (s.cls === "title") {
      sl.addText([BS.presenter, localDate(), `${d.minutes} minutes`].filter(Boolean).join("  ·  "), { x: 0.6, y: 2.1, w: 12, h: 0.4, fontSize: 14, color: C.dim, fontFace: "Arial" });
      if (BS.question) sl.addText([{ text: "QUESTION\n", options: { fontSize: 12, bold: true, color: C.accent } }, { text: BS.question, options: { fontSize: 18, color: C.text } }], { x: 0.6, y: 2.8, w: 12.1, h: 1.6, valign: "top", fontFace: "Arial" });
    } else if (s.cls === "diagram") {
      try { const png = await svgToPng(await diagramSvg(s.diagram), 1200, 500); const k = Math.min(12.1 / (png.w / 100), 5 / (png.h / 100)); sl.addImage({ data: png.data, x: 0.6, y: top, w: png.w / 100 * k, h: png.h / 100 * k }); }
      catch (e) { sl.addText("Diagram: see the page in REACH.", { x: 0.6, y: top, w: 12, h: 0.5, fontSize: 16, color: C.dim }); }
    } else if (s.cls === "src" && s.srcRows) {
      const rows = [[{ text: "Source", options: { bold: true } }, { text: "Rating", options: { bold: true } }, { text: "Cited at", options: { bold: true } }], ...s.srcRows.map(r => [r.name, r.rating, r.locs.join("; ")])];
      sl.addTable(rows, { x: 0.6, y: top, w: 12.1, colW: [4.6, 1, 6.5], fontSize: 10, color: C.text, border: { type: "solid", pt: 0.5, color: C.dim }, fontFace: "Arial", autoPage: true, autoPageRepeatHeader: true });
    } else if (s.cls === "graph") {
      const p = s.graphOf; const lines = p.out.map(x => `${REL[x.rel] ? REL[x.rel].label : x.rel}: ${x.page.title}`);
      sl.addText(lines.map(t => ({ text: t, options: { bullet: true } })), { x: 0.6, y: top, w: 12.1, h: 5, fontSize: 16, color: C.text, fontFace: "Arial", valign: "top" });
    } else {
      const pts = s.points.length ? s.points : [""];
      sl.addText(pts.map(t => ({ text: t, options: { bullet: true, paraSpaceAfter: 6 } })), { x: 0.6, y: top, w: 12.1, h: 5.1, fontSize: pts.join(" ").length > 900 ? 13 : pts.join(" ").length > 500 ? 15 : 18, color: C.text, fontFace: "Arial", valign: "top", fit: "shrink" });
    }
    sl.addText(String(i + 1), { x: 12.4, y: 6.85, w: 0.6, h: 0.3, fontSize: 10, color: C.dim, align: "right" });
    sl.addNotes(`Time: ${mmss(s.secs)}\n` + (s.do ? `Do: ${s.do}\n` : "") + ((BS.omode || "bullets") === "words" && s.say ? s.say : s.points.map(x => "• " + stripCites(x)).join("\n")));
  }
  return pptx;
}

// ---- outbox: the brief's record (an output page, draft), its settings, the deck and the outline
function briefFileBase(d) { return ("Brief - " + d.title).replace(/[^A-Za-z0-9 ._()-]+/g, "").slice(0, 100); }
function briefRecord(d) {
  const today = localDate();
  const srcNotes = new Set(); d.cites.forEach(c => parseCitation(c.txt).forEach(sg => { if (sg.note) srcNotes.add(sg.note.title); }));
  const md = t => t.replace(/\[(\d+)\]/g, "[^$1]");
  const rels = ["is_a", "part_of", "example_of", "supports", "contradicts", "uses", "precedes", "defined_in", "contrasts_with", "applies_to"];
  const y = s => JSON.stringify(s);
  return `---
type: output
title: ${y(briefFileBase(d))}
aliases: []
status: draft
courses:${d.courses.length ? "\n" + d.courses.map(c => `  - ${c}`).join("\n") : " []"}
sources:${srcNotes.size ? "\n" + [...srcNotes].map(s => `  - "[[${s}]]"`).join("\n") : " []"}
created: ${today}
updated: ${today}
verified_on:
question: ${y(BS.question || "")}
asked_on: ${today}
output_format: ${y(`brief (${d.minutes}-minute deck, ${d.slides.length} slides)`)}
confidence:
${rels.map(r => `${r}: []`).join("\n")}
---
# ${briefFileBase(d)}

> Built in the REACH site on ${today} from ${d.pages.map(p => `[[${p.title}]]`).join(", ")}. Length ${d.minutes} minutes; style ${BS.style === "plain" ? "plain briefing" : "REACH"}${briefBanner() ? `; banner "${briefBanner()}"` : ""}. Every statement comes from those pages and keeps their citations. ${d.drafts.length ? `Pages still draft: ${d.drafts.map(p => `[[${p.title}]]`).join(", ")}.` : "All pages verified."}

## BLUF

${md(BS.bluf)}

## Slides

${d.slides.map((s, i) => `### ${i + 1}. ${s.title} (${mmss(s.secs)})\n\n${s.kind === "BLUF" ? "The BLUF above." : s.points.map(p => `- ${md(p)}`).join("\n") || "-"}`).join("\n\n")}
${d.qs.length ? `\n## Likely questions\n\n${d.qs.map(x => `- **${x.q}** ${md(x.a)}`).join("\n")}\n` : ""}${d.gaps.length ? `\n## Gaps\n\n${d.gaps.map(g => `- ${g}`).join("\n")}\n` : ""}
${[...d.cites].map(([g, c]) => `[^${g}]: ${c.txt}`).join("\n")}
`;
}
async function briefOutbox() {
  const d = buildDeck(); if (!d.pages.length) return;
  briefMsg("Saving to the outbox…");
  try {
    const base = briefFileBase(d);
    const files = [
      { name: base + ".md", text: briefRecord(d) },
      { name: base + " - settings.json", text: JSON.stringify({ ...BS, _t: undefined, built: new Date().toISOString() }, null, 2) },
      { name: base + " - outline.md", text: blocksMd(outlineDoc(d, outlineFit(d))) },
    ];
    try { const docx = await makeDocx(outlineDoc(d, outlineFit(d))); files.push({ name: base + " - outline.docx", base64: await blobB64(docx) }); } catch (e) { /* the markdown outline is still saved */ }
    try { const pptx = await makePptx(d); files.push({ name: base + ".pptx", base64: await pptx.write({ outputType: "base64" }) }); } catch (e) { /* the record is still saved */ }
    const r = await fetch("/api/outbox", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ folder: base, files }) });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || r.status);
    briefMsg(`Saved to ${j.saved}. In the next session, ask the AI to file it into 04-outputs as a draft.`);
  } catch (err) { briefMsg("Could not save: " + err.message, true); }
}

// ------------------------------------------------------------------ analysis workbench
// Design record 2026-11-18, section 4. Step 1: pick a method that has a wiki page, enter data (typed, pasted,
// CSV or Excel, or from the wiki), and get a product. Step 2: combine products into an analytic brief in the
// INT 423 format (Brian's checklist from his midterm) or the ICD 203/206 format. It calculates and draws only.

const WB_PAL = { dark: ["#c47d12", "#4a90d9", "#2fa36f", "#9b6fe0", "#de5a64"], light: ["#c26a0c", "#1f6fc0", "#1c8a58", "#7d4fc4", "#c23b48"] }; // validated (dataviz validator, 2026-11-18)
const WB_METHODS = [
  { key: "evidence", name: "Evidence table", page: "Data Extraction", cols: ["ID", "Fact", "Source", "INT", "KIQ", "Rating"], blurb: "Break reports into single numbered facts, each with its source, INT type, KIQ and rating." },
  { key: "sna", name: "Social network analysis", page: "Social Network Analysis", cols: ["From", "To", "Weight"], blurb: "Ties between actors; REACH computes degree, closeness, betweenness and eigenvector centrality and density." },
  { key: "link", name: "Link chart", page: "Link Analysis", cols: ["Entity A", "Relationship", "Entity B"], blurb: "Entity–relationship–entity rows drawn as a labeled link chart." },
  { key: "timeline", name: "Timeline", page: "Timeline", cols: ["Date", "Event", "Source"], blurb: "Dated events on one axis, with the longest gap marked." },
  { key: "source", name: "Source scoring", page: "Schum-Morris Method", cols: ["Source", "Competence +", "Competence −", "Veracity +", "Veracity −", "Objectivity +", "Objectivity −", "Sensitivity +", "Sensitivity −"], blurb: "For each human source, how many of the Schum-Morris questions favor (+) or disfavor (−) each attribute; the rest count as unanswered." },
  { key: "toulmin", name: "Toulmin argument", page: "Toulmin Argument", fields: ["Claim", "Data", "Warrant", "Backing", "Qualifier", "Rebuttal", "Hypothesis"], blurb: "Claim, data, warrant, backing, qualifier and rebuttal, drawn as an argument diagram." },
  { key: "ach", name: "Analysis of Competing Hypotheses", page: "Analysis of Competing Hypotheses", cols: ["Evidence", "Credibility", "D&D potential", "H1", "H2", "H3", "H4", "H5"], blurb: "Heuer's matrix: hypotheses across the top, evidence down the side. Mark each cell ++, +, N, − or −− (strongly consistent to strongly inconsistent; INT 423 slide 66's legend). REACH ranks hypotheses by inconsistency (Heuer: try to disprove), flags evidence with no diagnostic value, and lists the items the leading result turns on." },
  { key: "dmatrix", name: "Deception matrix", page: "Deception Matrix", cols: ["Element", "Reveal or conceal", "True or false", "Channel", "Hypothesis"], blurb: "Lay out a deception on the reveal/conceal × true/false grid, one element per row. Turn on the counterdeception overlay to add Whaley and Busby's incongruity questions to each column." },
  { key: "kac", name: "Key Assumptions Check", page: "Key Assumptions Check", cols: ["Assumption", "Rating", "Why it must be true", "What would prove it wrong", "Effect on the judgment"], blurb: "One assumption per row. Rate each solid, caveated or unsupported. Put the analytic line in the product title. REACH counts and orders them, weakest first; the ratings are yours." },
  { key: "chart", name: "Chart", page: null, cols: ["Label", "Value", "Series"], blurb: "Bar, line or scatter chart from a table (ICD 203's ninth standard: effective visual information)." },
];
const SM_TOTALS = { Competence: 5, Veracity: 10, Objectivity: 5, Sensitivity: 5 };   // questions per attribute (Schum-Morris Method page)
const WB_DEFAULT = { achWeight: false, chartSource: "", linkDepth: 2, method: "evidence", step: "method", data: {}, achHyp: ["", "", "", "", ""], dmOverlay: false, chartType: "bar", snaMeasure: "betweenness", title: {}, notes: {}, products: [], brief: null };
let WB = (() => { try { return { ...WB_DEFAULT, ...JSON.parse(localStorage.getItem("reach.wb") || "{}") }; } catch (e) { return { ...WB_DEFAULT }; } })();
function wbSave() { try { localStorage.setItem("reach.wb", JSON.stringify(WB)); } catch (e) { wbMsg("Browser storage is full or blocked: save products to the outbox.", true); } }
const wbPage = m => m.page ? W.pages.find(p => p.title === m.page) : null;
const wbOn = m => !m.page || !!wbPage(m);
const wbM = () => WB_METHODS.find(m => m.key === WB.method) || WB_METHODS[0];
function wbMsg(t, bad) { const e = $("#wbMsg"); if (e) { e.textContent = t; e.classList.toggle("bad", !!bad); } }
const wbPal = () => WB_PAL.dark;

function renderWorkbench(sub) {
  if (sub === "grid") return renderGrid();
  if (/^slides(\/|$)/.test(sub || "")) return renderBrief(sub.slice(7));
  if (!["", "brief", "method"].includes(sub || "")) { view().innerHTML = notFound("workbench/" + sub); return; }
  WB.step = sub === "brief" ? "brief" : sub === "method" ? "method" : "bench";
  if (WB.step === "brief") return wbBrief();
  if (WB.step === "method") return wbMethodView();
  wbPipeline();
}

// ---- the opening view: the four stages side by side, a mission pipeline (task, process, test, deliver)
const WB_STAGES = [
  ["Collect and marshal", "Task", "Break reports into facts, put them in order, see who is connected.", ["evidence", "timeline", "link", "grid"]],
  ["Analyze", "Process", "Measure the network, score the sources, chart the numbers.", ["sna", "source", "chart"]],
  ["Test and challenge", "Test", "Weigh hypotheses, check assumptions, lay out the argument, look for deception.", ["ach", "kac", "toulmin", "dmatrix"]],
  ["Produce", "Deliver", "Turn products into an analytic brief, or wiki pages into a slide brief.", ["abrief", "brief"]],
];
// what each instrument holds in this browser: products made, or work in progress
function wbTag(key) {
  const made = WB.products.filter(p => p.method === key).length;
  if (made) return [`${made} product${made === 1 ? "" : "s"}`, ""];
  if (key === "abrief") return WB.products.length ? [`${WB.products.length} product${WB.products.length === 1 ? "" : "s"} to combine`, ""] : ["Ready", "st"];
  if (key === "grid") { try { const g = JSON.parse(localStorage.getItem("reach.grid") || "null"); const n = g && g.grids ? g.grids.filter(x => Object.values(x.cells || {}).some(v => String(v || "").trim())).length : 0; if (n) return [`${n} grid${n === 1 ? "" : "s"} in progress`, "am"]; } catch (e) { /* not kept */ } return ["Ready", "st"]; }
  const d = WB.data[key];
  if (Array.isArray(d)) { const n = d.filter(r => Array.isArray(r) && r.some(c => String(c).trim())).length; if (n) return [`${n} row${n === 1 ? "" : "s"} in progress`, "am"]; }
  else if (d && typeof d === "object") { const n = Object.values(d).filter(v => String(v || "").trim()).length; if (n) return [`${n} field${n === 1 ? "" : "s"} filled`, "am"]; }
  return ["Ready", "st"];
}
async function wbPipeline() {
  let apps; try { apps = await fetch("assets/apps.json").then(r => r.json()); } catch (e) { view().innerHTML = `<section class="panel"><p>The instrument list could not be read.</p></section>`; return; }
  const by = new Map(apps.filter(a => a.in === "workbench").map(a => [a.key, a]));
  const n = WB.products.length;
  const tile = a => {
    const pg = a.page && byTitle(a.page), ok = !a.method || !a.page || pg, [tag, cls] = ok ? wbTag(a.key) : ["Waiting for its wiki page", "st"];
    return `<article class="tile ${ok ? "" : "off"}"><a class="tile-hit" ${ok ? `href="${esc(a.open)}"` : ""} ${a.method && ok ? `data-m="${esc(a.method)}"` : ""}>${glyph(a.key)}<span class="tile-tx"><b>${esc(a.name.replace("Analysis of Competing Hypotheses", "Competing hypotheses"))}</b><span class="tile-line">${esc(a.purpose)}</span></span></a>
      <div class="tile-ft"><span class="tag ${cls}"><i></i>${esc(tag)}</span>${ok ? `<a class="tile-open" href="${esc(a.open)}" ${a.method ? `data-m="${esc(a.method)}"` : ""}>Open →</a>` : ""}</div></article>`;
  };
  view().innerHTML = `<section class="band">${TRACK}<div class="band-row"><div><div class="eyebrow"><i class="hero-dot"></i>Analysis Workbench</div><h1>Workbench</h1>
      <p class="lede">Four stages of an analysis, left to right. Each instrument opens with its own guide; the judgments are yours.</p></div>
      <a class="act" href="#/workbench/brief">Analytic brief <b class="act-n">${n}</b></a></div></section>
    <div class="pipe"><div class="pipe-rail" aria-hidden="true"></div>${WB_STAGES.map(([name, word, what, keys], i) => `<section class="pipe-stage">
      <div class="pipe-node"><b>0${i + 1}</b><span>${word}</span></div><h2>${esc(name)}</h2><p class="pipe-what">${esc(what)}</p>
      ${keys.map(k => by.get(k)).filter(Boolean).map(tile).join("")}</section>`).join("")}</div>
    <section class="pipe-foot"><b>Products</b><span>${n ? `${n} product${n === 1 ? "" : "s"} kept for the analytic brief: ${esc(WB.products.slice(-3).map(p => p.title).join(", "))}${n > 3 ? " and more" : ""}` : "None yet. Keep a product from any instrument to combine it into an analytic brief."}</span><a class="act" href="#/workbench/brief">Open the analytic brief →</a></section>`;
  $$(".pipe [data-m]").forEach(a => a.addEventListener("click", () => { WB.method = a.dataset.m; WB.step = "method"; wbSave(); }));
}

// ---- step 1
function wbMethodView() {
  const m = wbM();
  const picker = `<label class="tg-pick"><span class="tg-h">Instrument</span><select class="filter sel" id="wbPick">${WB_METHODS.map(x => `<option value="${x.key}" ${x.key === m.key ? "selected" : ""} ${wbOn(x) ? "" : "disabled"}>${esc(x.name)}${wbOn(x) ? "" : " (waiting for its page)"}</option>`).join("")}</select></label>`;
  view().innerHTML = toolPage(m.key, `
    <section class="panel">
      <div class="tm-head"><div class="tm-tabs">${WB_METHODS.filter(wbOn).map(x => `<button class="chip ${x.key === m.key ? "on" : ""}" data-m="${x.key}" type="button">${esc(x.name.replace("Analysis of Competing Hypotheses", "ACH"))}</button>`).join("")}</div>
        <a class="act sm" href="#/workbench/brief">Analytic brief <b>${WB.products.length}</b></a></div>
      <label class="bb-f wb-title">Product title <input id="wbTitle" class="filter" value="${esc(WB.title[m.key] || "")}" placeholder="${esc(m.name)}"></label>
      ${wbPurpose(m)}
      <div id="wbInput"></div>
      <div class="tm-bar wb-actions">
        <button class="act primary" id="wbRun" type="button">Calculate and draw</button>
        <button class="act" id="wbKeep" type="button" title="Keep it for the analytic brief (in this browser)">Add to products</button>
        <button class="act" id="wbOut" type="button" title="Save to the outbox, outside the vault">Save to outbox</button>
        <button class="act sm" id="wbSvg" type="button">SVG</button><button class="act sm" id="wbPng" type="button">PNG</button>
      </div>
      <div id="wbMsg" class="bb-msg"></div></section>
    <section class="panel"><div class="tm-sec">Result</div><div id="wbOutArea" class="wb-out"><div class="empty-state">Press Calculate and draw.</div></div>
      <label class="bb-f wb-notes">Notes <textarea id="wbNotes" class="filter" rows="3" placeholder="Your notes on this product: what it shows, its limits">${esc(WB.notes[m.key] || "")}</textarea></label></section>
    <section class="panel"><div class="tm-head"><div class="tm-sec">Products for the analytic brief · ${WB.products.length}</div><a class="act sm" href="#/workbench/brief">Open the analytic brief</a></div>
      <div class="wb-prods">${WB.products.map((p, i) => `<div class="wb-prod"><span>${esc(p.title)}</span><span class="dim small">${esc(p.methodName)} · ${esc(p.created)}</span><button class="mini" data-open="${i}" title="Show">↗</button><button class="mini" data-del="${i}" title="Delete">×</button></div>`).join("") || `<span class="dim small">None yet. Press Add to products.</span>`}</div></section>`, { before: picker });
  const go = k => { WB.method = k; wbSave(); wbMethodView(); };
  $$("[data-m]").forEach(b => b.addEventListener("click", () => go(b.dataset.m)));
  $("#wbPick").addEventListener("change", e => go(e.target.value));
  $$("[data-del]").forEach(b => b.addEventListener("click", () => { if (!confirm(`Delete the product “${WB.products[+b.dataset.del].title}”?`)) return; WB.products.splice(+b.dataset.del, 1); wbSave(); wbMethodView(); }));
  $$("[data-open]").forEach(b => b.addEventListener("click", () => { wbShowProduct(WB.products[+b.dataset.open]); $("#wbOutArea").scrollIntoView({ behavior: "smooth", block: "start" }); }));
  $("#wbTitle").addEventListener("input", e => { WB.title[m.key] = e.target.value; wbSave(); });
  $("#wbNotes").addEventListener("input", e => { WB.notes[m.key] = e.target.value; wbSave(); });
  $("#wbRun").addEventListener("click", () => wbRun());
  $("#wbKeep").addEventListener("click", () => { const p = wbRun(); if (!p) return; if (p.block) return wbMsg(p.block, true); WB.products.push(p); wbSave(); wbMethodView(); wbRun(true); wbMsg(`Added “${p.title}” to products (${WB.products.length}). Use it in the analytic brief.`); });
  $("#wbOut").addEventListener("click", async () => { const p = wbRun(); if (!p) return; if (p.block) return wbMsg(p.block, true); await wbOutbox(p); });
  $("#wbSvg").addEventListener("click", () => { const s = $("#wbOutArea svg"); if (s) wbDownload(wbFileBase() + ".svg", new Blob([wbStandaloneSvg(s)], { type: "image/svg+xml" })); else wbMsg("Calculate and draw first.", true); });
  $("#wbPng").addEventListener("click", async () => { const s = $("#wbOutArea svg"); if (!s) return wbMsg("Calculate and draw first.", true); const png = await svgToPng(wbStandaloneSvg(s), 1600, 1000); wbDownload(wbFileBase() + ".png", await (await fetch(png.data)).blob()); });
  wbInputView(m);
  if (wbRows(m).some(r => r.some(c => String(c).trim())) || (m.fields && Object.values(WB.data[m.key] || {}).some(v => String(v).trim()))) wbRun(true);
}

function wbPurpose(m) {
  const p = wbPage(m); if (!p) return "";
  const sec = p.body.split(/\n## /).find(s => /^(Purpose|In plain words|Definition)\b/.test(s));
  if (!sec) return "";
  const first = sec.split("\n").slice(1).join(" ").replace(/\[\^[^\]]+\]/g, "").replace(/\[\[([^\]|]+)(?:\\?\|([^\]]+))?\]\]/g, (x, a, b) => b || a).replace(/[*_`]/g, "").trim();
  return `<p class="small wb-purpose">${esc(sentences(first).slice(0, 2).join(" "))}</p>`;
}

const wbRows = m => (WB.data[m.key] && Array.isArray(WB.data[m.key]) ? WB.data[m.key] : []);
function wbInputView(m) {
  const host = $("#wbInput");
  const hypOpts = () => (WB.achHyp || []).map((h, i) => String(h || "").trim() ? `<option value="H${i + 1}">H${i + 1}: ${esc(h)}</option>` : "").join("");
  if (m.fields) {
    const d = WB.data[m.key] || {};
    host.innerHTML = `<div class="tm-head"><div class="tm-sec">Input</div><span class="tm-bar"><button class="act sm" id="wbImpF" type="button" title="Excel, CSV, Word, Markdown, plain text or JSON; or paste">Import (file or paste)</button></span></div>${m.fields.map(f => f === "Hypothesis"
      ? `<label class="bb-f">ACH hypothesis the rebuttal affects <select class="filter sel" data-f="Hypothesis"><option value="">None</option>${hypOpts()}</select></label>${hypOpts() ? "" : `<p class="small dim">Name the hypotheses in ACH first; they appear here.</p>`}`
      : `<label class="bb-f">${esc(f)} <textarea class="filter" data-f="${f}" rows="${f === "Data" ? 3 : 2}" placeholder="${f === "Data" ? "one item per line" : ""}">${esc(d[f] || "")}</textarea></label>`).join("")}`;
    const hs = $('[data-f="Hypothesis"]', host); if (hs) hs.value = d.Hypothesis || "";
    $$("[data-f]", host).forEach(t => t.addEventListener(t.tagName === "SELECT" ? "change" : "input", () => { (WB.data[m.key] = WB.data[m.key] || {})[t.dataset.f] = t.value; wbSave(); }));
    $("#wbImpF").addEventListener("click", () => impOpen({ title: `${m.name}: import`, names: m.fields.filter(f => f !== "Hypothesis"), onApply: vals => { const dd = WB.data[m.key] = WB.data[m.key] || {}; m.fields.filter(f => f !== "Hypothesis").forEach((fl, i) => { if (String(vals[i] || "").trim()) dd[fl] = vals[i]; }); wbSave(); wbInputView(m); wbRun(true); wbMsg("Fields filled from the file."); } }));
    return;
  }
  if (!Array.isArray(WB.data[m.key])) WB.data[m.key] = [m.cols.map(() => ""), m.cols.map(() => "")];
  const rows = WB.data[m.key];
  rows.forEach(r => { while (r.length < m.cols.length) r.push(""); });
  const extra = {
    evidence: `<button class="act sm" id="wbFill" type="button" title="Look each fact up in the wiki and fill in its source note, locator and rating">Fill sources</button><button class="act sm" id="wbWiki" type="button">From the wiki</button>`,
    sna: `<button class="act sm" id="wbFromLink" type="button">From the link chart</button><button class="act sm" id="wbWiki" type="button">From the wiki</button>`,
    link: `<button class="act sm" id="wbWiki" type="button">From the wiki</button><button class="act sm" id="wbToSna" type="button">Send to network analysis</button>`,
    timeline: `<button class="act sm" id="wbFromEv" type="button">From the evidence table</button>`,
  }[m.key] || "";
  host.innerHTML = `<div class="tm-head"><div class="tm-sec">Input · ${rows.length} rows</div>
      <span class="tm-bar"><button class="act sm" id="wbAdd" type="button">Add row</button><button class="act sm" id="wbImp" type="button" title="Excel, CSV, Word, Markdown, plain text or JSON; or paste">Import</button>${extra}<button class="act sm" id="wbClear" type="button">Clear</button></span></div>
    ${m.key === "ach" ? `<div class="wb-hyps"><span class="small dim">Hypotheses (H1–H5; include a deception hypothesis if deception is possible)</span>${[0, 1, 2, 3, 4].map(i => `<label class="bb-f">H${i + 1} <input class="filter wb-hyp" data-h="${i}" value="${esc((WB.achHyp || [])[i] || "")}" placeholder="${i === 0 ? "e.g. The site is a soap factory" : i === 1 ? "e.g. The site is a military garrison" : ""}"></label>`).join("")}
      <label class="app-inline"><input type="checkbox" id="wbAchW" ${WB.achWeight ? "checked" : ""}> Weight by credibility: weaker evidence counts less</label></div>` : ""}
    ${m.key === "dmatrix" ? `<label class="app-inline"><input type="checkbox" id="wbDmO" ${WB.dmOverlay ? "checked" : ""}> Show the counterdeception overlay (Whaley and Busby)</label>` : ""}
    ${m.key === "chart" ? `<div class="wb-paste"><label class="bb-f">Paste a table <textarea id="wbPasteT" class="filter" rows="3" placeholder="Copy cells in Excel or Google Sheets (headings in the first row) and paste here"></textarea></label><div class="tm-bar"><button class="act sm" id="wbPasteGo" type="button">Use the pasted table</button><span class="small dim">Several number columns become several series.</span></div></div>
      <label class="bb-f">Source line <input id="wbChartSrc" class="filter" value="${esc(WB.chartSource || "")}" placeholder="Where the numbers come from, e.g. Source - X, table 2 (B2)"></label>
      <label class="bb-f">Chart type <select id="wbChartType" class="filter sel">${["bar", "line", "scatter"].map(t => `<option ${WB.chartType === t ? "selected" : ""}>${t}</option>`).join("")}</select></label>` : ""}
    ${m.key === "sna" ? `<label class="bb-f">Size nodes by <select id="wbSnaM" class="filter sel">${["degree", "closeness", "betweenness", "eigenvector"].map(t => `<option ${WB.snaMeasure === t ? "selected" : ""}>${t}</option>`).join("")}</select></label>` : ""}
    <div id="wbWikiBox" class="wb-wikibox" hidden><input id="wbWikiQ" class="filter" list="wbWikiList" placeholder="A wiki page to start from"><datalist id="wbWikiList">${W.pages.filter(p => p.type !== "meta").sort(sortTitle).map(p => `<option value="${esc(p.title)}">`).join("")}</datalist>
      ${m.key === "link" || m.key === "sna" ? `<select id="wbDepth" class="filter sel" aria-label="How far to reach"><option value="1" ${WB.linkDepth === 1 ? "selected" : ""}>its own relationships</option><option value="2" ${WB.linkDepth !== 1 ? "selected" : ""}>and its neighbors' (two steps)</option></select>` : ""}
      <span class="dim small">${m.key === "evidence" ? "Adds one row per citation on that page." : "Adds the wiki's typed relationships."}</span><button class="act sm" id="wbWikiGo" type="button">Add from this page</button></div>
    ${m.key === "dmatrix" ? `<datalist id="wbHypList">${hypOpts().replace(/<option value="(H\d)">([^<]*)<\/option>/g, '<option value="$1">$2</option>')}</datalist>` : ""}
    <div class="wb-tablewrap"><table class="wb-table"><thead><tr><th></th>${m.cols.map(c => `<th>${esc(c)}</th>`).join("")}<th></th></tr></thead><tbody>
    ${rows.map((r, i) => `<tr data-i="${i}"><td class="dim small">${i + 1}</td>${m.cols.map((c, j) => `<td><input class="wb-cell" data-r="${i}" data-c="${j}" value="${esc(r[j] ?? "")}" ${m.key === "dmatrix" && c === "Hypothesis" ? `list="wbHypList" placeholder="H1–H5"` : ""}${m.key === "ach" && c === "Credibility" ? `placeholder="high, B2 or a source"` : ""}></td>`).join("")}<td><button class="mini" data-rm="${i}" title="Delete row">×</button></td></tr>`).join("")}
    </tbody></table></div>`;
  $$(".wb-cell", host).forEach(inp => inp.addEventListener("input", () => { rows[+inp.dataset.r][+inp.dataset.c] = inp.value; wbSave(); }));
  $$("[data-rm]", host).forEach(b => b.addEventListener("click", () => { rows.splice(+b.dataset.rm, 1); wbSave(); wbInputView(m); }));
  $("#wbAdd").addEventListener("click", () => { rows.push(m.cols.map(() => "")); wbSave(); wbInputView(m); });
  $("#wbClear").addEventListener("click", () => { if (!confirm("Clear all rows for this instrument?")) return; WB.data[m.key] = [m.cols.map(() => "")]; wbSave(); wbInputView(m); $("#wbOutArea").innerHTML = ""; });
  $("#wbImp").addEventListener("click", () => wbImport(m));
  if ($("#wbWiki")) { $("#wbWiki").addEventListener("click", () => { $("#wbWikiBox").hidden = !$("#wbWikiBox").hidden; }); $("#wbWikiGo").addEventListener("click", () => wbFromWiki(m, byTitle($("#wbWikiQ").value))); }
  if ($("#wbDepth")) $("#wbDepth").addEventListener("change", e => { WB.linkDepth = +e.target.value; wbSave(); });
  if ($("#wbFill")) $("#wbFill").addEventListener("click", () => wbFillSources(m));
  if ($("#wbFromLink")) $("#wbFromLink").addEventListener("click", () => { const L = (Array.isArray(WB.data.link) ? WB.data.link : []).filter(r => String(r[0] || "").trim() && String(r[2] || "").trim()); if (!L.length) return wbMsg("The link chart has no rows yet.", true); wbAddRows(m, L.map(r => [r[0].trim(), r[2].trim(), "1"])); });
  if ($("#wbToSna")) $("#wbToSna").addEventListener("click", () => { const L = wbClean(m).filter(r => String(r[0]).trim() && String(r[2]).trim()); if (!L.length) return wbMsg("Add rows first.", true); WB.data.sna = L.map(r => [r[0].trim(), r[2].trim(), "1"]); WB.method = "sna"; wbSave(); wbMethodView(); wbMsg(`${L.length} ties copied from the link chart.`); });
  if ($("#wbFromEv")) $("#wbFromEv").addEventListener("click", () => wbDatesFromEvidence(m));
  if ($("#wbChartType")) $("#wbChartType").addEventListener("change", e => { WB.chartType = e.target.value; wbSave(); wbRun(true); });
  if ($("#wbChartSrc")) $("#wbChartSrc").addEventListener("input", e => { WB.chartSource = e.target.value; wbSave(); });
  if ($("#wbPasteGo")) $("#wbPasteGo").addEventListener("click", () => wbChartPaste(m));
  if ($("#wbSnaM")) $("#wbSnaM").addEventListener("change", e => { WB.snaMeasure = e.target.value; wbSave(); wbRun(true); });
  $$(".wb-hyp", host).forEach(inp => inp.addEventListener("input", () => { (WB.achHyp = WB.achHyp || ["", "", "", "", ""])[+inp.dataset.h] = inp.value; wbSave(); }));
  if ($("#wbAchW")) $("#wbAchW").addEventListener("change", e => { WB.achWeight = e.target.checked; wbSave(); wbRun(true); });
  if ($("#wbDmO")) $("#wbDmO").addEventListener("change", e => { WB.dmOverlay = e.target.checked; wbSave(); wbRun(true); });
}
// rows of the input table, with their place in it, so flags can mark the right row
const wbCleanIdx = m => wbRows(m).map((r, i) => ({ r, i })).filter(x => x.r.some(c => String(c).trim()));
function wbFlagRows(flags) { $$(".wb-table tbody tr").forEach(tr => { const f = flags && flags[tr.dataset.i]; tr.classList.remove("f-dup", "f-nondiag", "f-bad"); tr.title = ""; if (f) { tr.classList.add("f-" + f[0]); tr.title = f[1]; } }); }

function wbParseText(t) {
  const lines = String(t || "").split(/\r?\n/).filter(l => l.trim());
  if (!lines.length) return [];
  const sep = lines.some(l => l.includes("\t")) ? "\t" : (lines.every(l => l.includes(",")) ? "," : null);
  const splitCsv = l => { const out = []; let cur = "", q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (q) { if (ch === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; } else if (ch === '"') q = true; else if (ch === sep) { out.push(cur); cur = ""; } else cur += ch; } out.push(cur); return out.map(s => s.trim()); };
  return lines.map(l => sep ? splitCsv(l) : [l.trim()]);
}
// open the importer for a table method; "Also use for" reopens the same file for another method
function wbImport(m, tables, fileName) {
  const others = WB_METHODS.filter(x => x.cols && x.key !== m.key && wbOn(x));
  impOpen({ title: `${m.name}: import`, method: m.key, fields: IMP_FIELDS[m.key], tables,
    onApply: (rows, replace) => wbImportRows(m, rows, replace),
    also: others.map(x => ({ label: x.name, method: x.key, fields: IMP_FIELDS[x.key], open: (t, n) => { WB.method = x.key; wbSave(); wbMethodView(); wbImport(x, t, n); } })) });
  if (fileName && IMP) { IMP.fileName = fileName; impRender(); }
}
function wbImportRows(m, rows, replace) {
  const cur = replace ? [] : wbRows(m).filter(r => r.some(c => String(c).trim()));
  WB.data[m.key] = cur.concat(rows.map(r => m.cols.map((c, j) => r[j] ?? "")));
  wbSave(); wbInputView(m); wbMsg(`${replace ? "Replaced the rows with" : "Added"} ${rows.length} row${rows.length === 1 ? "" : "s"} from the file. It is used for this product only and is not a vault source.`); wbRun(true);
}
function wbAddRows(m, rows) {
  if (!rows.length) { wbMsg("Nothing to add.", true); return; }
  if (rows[0].map(norm).join("|") === m.cols.map(norm).join("|")) rows = rows.slice(1);
  const cur = wbRows(m).filter(r => r.some(c => String(c).trim()));
  WB.data[m.key] = cur.concat(rows.map(r => m.cols.map((c, j) => r[j] ?? "")));
  wbSave(); wbInputView(m); wbMsg(`Added ${rows.length} row${rows.length === 1 ? "" : "s"}.`); wbRun(true);
}
let sheetLoading = null;
function loadSheet() { if (window.XLSX) return Promise.resolve(); return sheetLoading || (sheetLoading = new Promise((ok, bad) => { const s = document.createElement("script"); s.src = "assets/vendor/sheetjs/xlsx.full.min.js"; s.onload = ok; s.onerror = () => bad(new Error("Excel reader missing")); document.head.appendChild(s); })); }
async function wbUpload(m, file) {
  if (!file) return;
  try {
    if (/\.xlsx?$/i.test(file.name)) {
      await loadSheet();
      const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: "" });
      wbAddRows(m, rows.filter(r => r.some(c => String(c).trim())).map(r => r.map(String)));
    } else wbAddRows(m, wbParseText(await file.text()));
    wbMsg(`Read ${file.name}. It is used for this product only and is not a vault source.`);
  } catch (err) { wbMsg("Could not read the file: " + err.message, true); }
}
function wbFromWiki(m, p) {
  if (!p) { wbMsg("Pick a page from the list.", true); return; }
  if (m.key === "evidence") {
    const r = renderMarkdown(p.body, p), rows = [];
    const plain = p.body.replace(/^\[\^[^\]]+\]:.*$/gm, "");
    r.notes.forEach((txt, id) => {
      const sent = sentences(plain.replace(/\[\[([^\]|]+)(?:\\?\|([^\]]+))?\]\]/g, (x, a, b) => b || a)).find(s => s.includes(`[^${id}]`)) || "";
      parseCitation(txt).forEach(sg => rows.push([`${p.title.slice(0, 12)}-${id}`, sent.replace(/\[\^[^\]]+\]/g, "").replace(/[*_]/g, "").trim(), (sg.note ? sg.note.title : sg.inner) + (sg.locator ? ", " + sg.locator : ""), (sg.note && sg.note.fm.source_type) || "", "", sg.rating || (sg.note && sg.note.rating) || ""]));
    });
    wbAddRows(m, rows); return;
  }
  // typed relationships within one or two steps of the page
  const depth = WB.linkDepth === 1 ? 1 : 2, rows = [], seen = new Set(), near = new Set([p.path]);
  const addRel = (a, rel, b) => { const k = a.title + "|" + rel + "|" + b.title; if (seen.has(k) || rows.length >= 150) return; seen.add(k); rows.push(m.key === "sna" ? [a.title, b.title, "1"] : [a.title, REL[rel] ? REL[rel].label : rel, b.title]); };
  let ring = [p];
  for (let d = 0; d < depth; d++) {
    const next = [];
    ring.forEach(x => {
      x.out.forEach(o => { addRel(x, o.rel, o.page); if (!near.has(o.page.path)) { near.add(o.page.path); next.push(o.page); } });
      (W.inTyped.get(x.path) || []).forEach(o => { const from = o.page || o.from || o; if (!from || !from.title) return; addRel(from, o.rel, x); if (!near.has(from.path)) { near.add(from.path); next.push(from); } });
    });
    ring = next;
  }
  if (!rows.length) return wbMsg("This page has no typed relationships yet.", true);
  wbAddRows(m, rows);
}
// ---- evidence: look each fact up among the wiki's cited sentences
let WB_CITED = null;
const wbWords = t => new Set((String(t).toLowerCase().match(/[a-z0-9]{3,}/g) || []).filter(w => !STOP.has(w)));
function wbCitedIndex() {
  if (WB_CITED) return WB_CITED;
  WB_CITED = [];
  for (const p of W.pages) {
    if (p.type === "meta" || p.type === "source-note" || p.status === "archived") continue;
    const r = renderMarkdown(p.body, p), plain = p.body.replace(/^\[\^[^\]]+\]:.*$/gm, "").replace(/\[\[([^\]|]+)(?:\\?\|([^\]]+))?\]\]/g, (x, a, b) => b || a);
    for (const s of sentences(plain)) {
      const ids = [...s.matchAll(/\[\^([^\]]+)\]/g)].map(x => x[1]); if (!ids.length) continue;
      const segs = ids.flatMap(id => parseCitation(r.notes.get(id) || "")).filter(sg => sg.note || sg.inner); if (!segs.length) continue;
      const text = s.replace(/\[\^[^\]]+\]/g, "").replace(/[*_>]/g, "").trim();
      WB_CITED.push({ text, words: wbWords(text), page: p, seg: segs[0] });
    }
  }
  return WB_CITED;
}
function wbFillSources(m) {
  const idx = wbCitedIndex(), rows = wbRows(m); let filled = 0, none = 0;
  rows.forEach(r => {
    if (!String(r[1] || "").trim() || String(r[2] || "").trim()) return;
    const fw = wbWords(r[1]); if (fw.size < 3) return;
    let best = null, bs = 0;
    idx.forEach(c => { let hit = 0; fw.forEach(w => { if (c.words.has(w)) hit++; }); const sc = hit / fw.size * (hit / Math.max(fw.size, c.words.size)) ** .25; if (sc > bs) { bs = sc; best = c; } });
    if (!best || bs < .55) { none++; return; }
    const sg = best.seg;
    r[2] = (sg.note ? sg.note.title : sg.inner) + (sg.locator ? ", " + sg.locator : "");
    if (!String(r[5] || "").trim()) r[5] = sg.rating || (sg.note && sg.note.rating) || "";
    if (!String(r[3] || "").trim() && sg.note && sg.note.fm.source_type) r[3] = String(sg.note.fm.source_type);
    filled++;
  });
  rows.forEach((r, i) => { if (String(r[1] || "").trim() && !String(r[0] || "").trim()) r[0] = "E" + (i + 1); });
  wbSave(); wbInputView(m); wbRun(true);
  wbMsg(filled ? `Filled ${filled} source${filled === 1 ? "" : "s"} from the wiki's citations. Check each locator against the source.${none ? ` ${none} fact${none === 1 ? "" : "s"} had no close match.` : ""}` : none ? `No close match in the wiki for ${none} fact${none === 1 ? "" : "s"}. Enter those sources by hand.` : "Nothing to fill: every fact already has a source, or none is long enough to look up.", !filled);
}
// ---- timeline: dates found in the evidence table's facts
const WB_DATE_RE = /\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},?\s+\d{4}|(?:early|mid|late|spring|summer|fall|autumn|winter)\s+\d{4}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|(?:c\.|ca\.|circa|about|around|~)\s*\d{4}|\d{4}\s*(?:–|—|-|to)\s*\d{4}|(?:19|20)\d{2})\b/i;
function wbDatesFromEvidence(m) {
  const ev = (Array.isArray(WB.data.evidence) ? WB.data.evidence : []).filter(r => String(r[1] || "").trim());
  if (!ev.length) return wbMsg("The evidence table has no facts yet.", true);
  const have = new Set(wbClean(m).map(r => norm(r[1])));
  const rows = ev.map(r => { const d = String(r[1]).match(WB_DATE_RE); return d ? [d[0], String(r[1]).trim().slice(0, 160), String(r[2] || "").trim()] : null; }).filter(r => r && !have.has(norm(r[1])));
  if (!rows.length) return wbMsg("No dates found in the evidence table's facts (or they are already here).", true);
  wbAddRows(m, rows); wbMsg(`Added ${rows.length} dated event${rows.length === 1 ? "" : "s"} from the evidence table. Check each date.`);
}
// ---- chart: a table pasted from a spreadsheet
function wbChartPaste(m) {
  const t = wbParseText($("#wbPasteT").value).filter(r => r.some(c => String(c).trim()));
  if (t.length < 2) return wbMsg("Paste at least a heading row and one row of numbers.", true);
  const head = t[0], body = t.slice(1), num = v => String(v).trim() !== "" && !isNaN(+String(v).replace(/[,$%]/g, ""));
  const cols = head.map((h, j) => j > 0 && body.filter(r => num(r[j])).length >= body.length / 2 ? j : -1).filter(j => j > 0);
  if (!cols.length) return wbMsg("No column of numbers found after the first column.", true);
  if (cols.length > 5) return wbMsg("Five series at most: remove some columns first.", true);
  const rows = body.flatMap(r => cols.filter(j => num(r[j])).map(j => [String(r[0]).trim(), String(+String(r[j]).replace(/[,$%]/g, "")), cols.length > 1 ? String(head[j]).trim() : ""]));
  WB.data[m.key] = rows; wbSave(); $("#wbPasteT").value = ""; wbInputView(m); wbRun(true);
  wbMsg(`Read ${body.length} rows and ${cols.length} series.${WB.chartSource ? "" : " Now write the source line."}`, !WB.chartSource);
}

// ---- calculations
function wbRun(quiet) {
  const m = wbM();
  try {
    const out = ({ evidence: wbEvidence, sna: wbSna, link: wbLink, timeline: wbTimeline, source: wbSource, toulmin: wbToulmin, ach: wbAch, dmatrix: wbDmatrix, kac: wbKac, chart: wbChart })[m.key](m);
    if (!out) return null;
    $("#wbOutArea").innerHTML = `${out.svg || ""}${out.summary ? `<div class="wb-sum">${out.summary}</div>` : ""}${out.table || ""}`;
    wbFlagRows(out.flags);
    const prod = { id: Date.now().toString(36), method: m.key, methodName: m.name, page: m.page, title: (WB.title[m.key] || "").trim() || m.name, notes: WB.notes[m.key] || "", svg: out.svg || "", table: out.table || "", summary: out.summary || "", md: out.md || "", data: JSON.parse(JSON.stringify(WB.data[m.key] || [])), extra: out.extra || null, block: out.block || "", created: localDate() };
    if (!quiet) wbMsg(out.block ? out.block : "Done.", !!out.block);
    return prod;
  } catch (err) { wbMsg(err.message, true); wbFlagRows(null); return null; }
}
const wbClean = m => wbRows(m).filter(r => r.some(c => String(c).trim()));
const htmlTable = (head, rows) => `<div class="wb-tablewrap"><table class="wb-res"><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
const mdTable = (head, rows) => `| ${head.join(" | ")} |\n| ${head.map(() => "---").join(" | ")} |\n` + rows.map(r => `| ${r.map(c => String(c).replace(/\|/g, "\\|")).join(" | ")} |`).join("\n");

function wbEvidence(m) {
  const xs = wbCleanIdx(m); if (!xs.length) throw new Error("Add at least one fact.");
  const rows = xs.map(x => x.r);
  const count = k => { const c = new Map(); rows.forEach(r => { const v = (r[k] || "—").trim() || "—"; c.set(v, (c.get(v) || 0) + 1); }); return [...c].sort((a, b) => b[1] - a[1]); };
  const byInt = count(3), byKiq = count(4), single = count(2).filter(([k, n]) => n === 1 && k !== "—").length;
  // duplicates: the same words, or nearly (Jaccard 0.8 or more)
  const ws = xs.map(x => wbWords(x.r[1])), flags = {}, dups = [];
  for (let a = 0; a < xs.length; a++) for (let b = a + 1; b < xs.length; b++) {
    const A = ws[a], B = ws[b]; if (!A.size || !B.size) continue; let inter = 0; A.forEach(w => { if (B.has(w)) inter++; });
    const j = inter / (A.size + B.size - inter);
    if (j >= .8 || norm(xs[a].r[1]) === norm(xs[b].r[1])) { dups.push([xs[a].i + 1, xs[b].i + 1, j]); flags[xs[b].i] = ["dup", `Repeats row ${xs[a].i + 1}`]; flags[xs[a].i] = flags[xs[a].i] || ["dup", `Repeated in row ${xs[b].i + 1}`]; }
  }
  const noSrc = xs.filter(x => !String(x.r[2] || "").trim()); noSrc.forEach(x => { if (!flags[x.i]) flags[x.i] = ["bad", "No source"]; });
  const sum = [`${rows.length} facts · by INT: ${byInt.map(([k, n]) => `${esc(k)} ${n}`).join(", ")} · by KIQ: ${byKiq.map(([k, n]) => `${esc(k)} ${n}`).join(", ")} · ${single} source${single === 1 ? "" : "s"} cited only once`,
    dups.length ? `<span class="flag warn">Duplicates</span> ${dups.map(([a, b, j]) => `rows ${a} and ${b}${j < 1 ? " (nearly the same)" : ""}`).join("; ")}. One report is never counted as two.` : "",
    noSrc.length ? `<span class="flag bad">No source</span> rows ${noSrc.map(x => x.i + 1).join(", ")}. Press Fill sources, or enter them.` : ""].filter(Boolean).map(t => `<p>${t}</p>`).join("");
  return { table: htmlTable(m.cols, rows), summary: sum, md: mdTable(m.cols, rows), flags };
}

function wbGraph(edges) {
  const names = [...new Set(edges.flatMap(e => [e.a, e.b]))];
  const idx = new Map(names.map((n, i) => [n, i]));
  const adj = names.map(() => []);
  edges.forEach(e => { const a = idx.get(e.a), b = idx.get(e.b); if (a === b) return; if (!adj[a].includes(b)) adj[a].push(b); if (!adj[b].includes(a)) adj[b].push(a); });
  return { names, adj };
}
function wbSnaMeasures(g) {
  const n = g.names.length, deg = g.adj.map(a => a.length);
  const close = [], btw = new Array(n).fill(0);
  for (let s = 0; s < n; s++) {
    // BFS for distances (closeness) and Brandes' betweenness
    const dist = new Array(n).fill(-1), sigma = new Array(n).fill(0), pred = g.names.map(() => []), stack = [];
    dist[s] = 0; sigma[s] = 1; const q = [s];
    for (let h = 0; h < q.length; h++) { const v = q[h]; stack.push(v); for (const w of g.adj[v]) { if (dist[w] < 0) { dist[w] = dist[v] + 1; q.push(w); } if (dist[w] === dist[v] + 1) { sigma[w] += sigma[v]; pred[w].push(v); } } }
    const reach = dist.filter(d => d > 0), sum = reach.reduce((a, b) => a + b, 0);
    close[s] = sum ? (reach.length / sum) * (reach.length / Math.max(1, n - 1)) : 0;   // within-component closeness, scaled by reach (Wasserman and Faust: closeness needs a connected graph)
    const delta = new Array(n).fill(0);
    while (stack.length) { const w = stack.pop(); for (const v of pred[w]) delta[v] += sigma[v] / sigma[w] * (1 + delta[w]); if (w !== s) btw[w] += delta[w]; }
  }
  const norm2 = n > 2 ? (n - 1) * (n - 2) : 1;   // undirected: each pair counted twice above
  const btwN = btw.map(b => b / norm2);
  let ev = new Array(n).fill(1);
  for (let it = 0; it < 200; it++) { const nx = g.adj.map(a => a.reduce((s, j) => s + ev[j], 0)); const mx = Math.max(...nx) || 1; ev = nx.map(x => x / mx); }
  const edges = deg.reduce((a, b) => a + b, 0) / 2;
  return { degree: deg, closeness: close, betweenness: btwN, eigenvector: ev, density: n > 1 ? 2 * edges / (n * (n - 1)) : 0, edges };
}
// Fruchterman-Reingold layout in a unit square, then scaled to fit the drawing with a margin
function wbLayout(n, links, w, h) {
  if (!n) return [];
  const P = [...Array(n)].map((_, i) => ({ x: .5 + Math.cos(i / n * 6.283) * .35 + (Math.random() - .5) * .01, y: .5 + Math.sin(i / n * 6.283) * .35 }));
  const k = Math.sqrt(1 / n) * .9, ITER = 400;
  for (let it = 0; it < ITER; it++) {
    const temp = .1 * (1 - it / ITER) + .002;
    const D = P.map(() => ({ x: 0, y: 0 }));
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const dx = P[i].x - P[j].x, dy = P[i].y - P[j].y, d = Math.hypot(dx, dy) || 1e-4, f = k * k / d;
      D[i].x += dx / d * f; D[i].y += dy / d * f; D[j].x -= dx / d * f; D[j].y -= dy / d * f;
    }
    for (const [a, b] of links) {
      const dx = P[a].x - P[b].x, dy = P[a].y - P[b].y, d = Math.hypot(dx, dy) || 1e-4, f = d * d / k;
      D[a].x -= dx / d * f; D[a].y -= dy / d * f; D[b].x += dx / d * f; D[b].y += dy / d * f;
    }
    P.forEach((p, i) => {
      D[i].x += (.5 - p.x) * k * .6; D[i].y += (.5 - p.y) * k * .6;   // light gravity keeps separate components close
      const m = Math.hypot(D[i].x, D[i].y) || 1e-4, s = Math.min(m, temp);
      p.x += D[i].x / m * s; p.y += D[i].y / m * s;
    });
  }
  const xs = P.map(p => p.x), ys = P.map(p => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const mx = 70, my = 40, sx = (w - 2 * mx) / ((x1 - x0) || 1), sy = (h - 2 * my) / ((y1 - y0) || 1);
  return P.map(p => ({ x: n === 1 ? w / 2 : mx + (p.x - x0) * sx, y: n === 1 ? h / 2 : my + (p.y - y0) * sy }));
}
const svgOpen = (w, h, label) => `<svg class="wb-svg" viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="${esc(label)}" xmlns="http://www.w3.org/2000/svg">`;

function wbSna(m) {
  const rows = wbClean(m).filter(r => r[0].trim() && r[1].trim()); if (!rows.length) throw new Error("Add ties: From and To on each row.");
  const g = wbGraph(rows.map(r => ({ a: r[0].trim(), b: r[1].trim() })));
  const M = wbSnaMeasures(g), n = g.names.length, key = WB.snaMeasure, vals = M[key], mx = Math.max(...vals) || 1;
  const links = []; g.adj.forEach((a, i) => a.forEach(j => { if (i < j) links.push([i, j]); }));
  const W2 = 900, H2 = 560, P = wbLayout(n, links, W2, H2), c = wbPal()[0];
  const order = g.names.map((_, i) => i).sort((a, b) => vals[b] - vals[a]);
  const top = new Set(order.slice(0, Math.min(8, n)));
  const svg = svgOpen(W2, H2, `Network of ${n} actors sized by ${key}`) + `<g class="wb-edges">${links.map(([a, b]) => `<line x1="${P[a].x.toFixed(1)}" y1="${P[a].y.toFixed(1)}" x2="${P[b].x.toFixed(1)}" y2="${P[b].y.toFixed(1)}"/>`).join("")}</g>` +
    g.names.map((nm, i) => { const r = 5 + 16 * Math.sqrt(vals[i] / mx); return `<g class="wb-node"><circle cx="${P[i].x.toFixed(1)}" cy="${P[i].y.toFixed(1)}" r="${r.toFixed(1)}" fill="${c}"><title>${esc(nm)}: degree ${M.degree[i]}, closeness ${M.closeness[i].toFixed(3)}, betweenness ${M.betweenness[i].toFixed(3)}, eigenvector ${M.eigenvector[i].toFixed(3)}</title></circle>${top.has(i) || n <= 25 ? `<text x="${P[i].x.toFixed(1)}" y="${(P[i].y + r + 12).toFixed(1)}">${esc(nm)}</text>` : ""}</g>`; }).join("") + `</svg>`;
  const head = ["Actor", "Degree", "Closeness", "Betweenness", "Eigenvector"];
  const tr = order.map(i => [g.names[i], M.degree[i], M.closeness[i].toFixed(3), M.betweenness[i].toFixed(3), M.eigenvector[i].toFixed(3)]);
  return { svg, table: htmlTable(head, tr.slice(0, 25)), summary: `${n} actors · ${M.edges} ties · density ${M.density.toFixed(3)} · node size: ${key} · highest ${key}: ${esc(g.names[order[0]])}`, md: `${n} actors, ${M.edges} ties, density ${M.density.toFixed(3)}.\n\n` + mdTable(head, tr) };
}

function wbLink(m) {
  const rows = wbClean(m).filter(r => r[0].trim() && r[2].trim()); if (!rows.length) throw new Error("Add rows: Entity A, Relationship, Entity B.");
  const names = [...new Set(rows.flatMap(r => [r[0].trim(), r[2].trim()]))], idx = new Map(names.map((x, i) => [x, i]));
  const links = rows.map(r => [idx.get(r[0].trim()), idx.get(r[2].trim()), r[1].trim()]);
  const relOf = t => RELS.find(x => norm(x[1]) === norm(t) || x[0] === t);
  const W2 = 900, H2 = 560, P = wbLayout(names.length, links, W2, H2), c = wbPal()[1];
  const cols = new Set();
  const svg = svgOpen(W2, H2, "Link chart") + `<defs><marker id="wbArr" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" class="wb-arrow"/></marker></defs>` +
    links.map(([a, b, rel]) => { const R = relOf(rel), col = R ? R[2] : null; if (R) cols.add(R[1] + "|" + R[2]); const dx = P[b].x - P[a].x, dy = P[b].y - P[a].y, d = Math.hypot(dx, dy) || 1, x2 = P[b].x - dx / d * 14, y2 = P[b].y - dy / d * 14; return `<g class="wb-edge"><line x1="${P[a].x.toFixed(1)}" y1="${P[a].y.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" marker-end="url(#wbArr)" ${col ? `style="stroke:${col}"` : ""}/>${rel ? `<text class="wb-elab" x="${((P[a].x + P[b].x) / 2).toFixed(1)}" y="${((P[a].y + P[b].y) / 2 - 4).toFixed(1)}">${esc(rel)}</text>` : ""}</g>`; }).join("") +
    names.map((nm, i) => { const pg = byTitle(nm), fill = pg ? (TYPES[pg.type] || [0, c])[1] : c; return `<g class="wb-node"><rect x="${(P[i].x - 9).toFixed(1)}" y="${(P[i].y - 9).toFixed(1)}" width="18" height="18" rx="4" fill="${fill}"><title>${esc(nm)}${pg ? ` (${esc((TYPES[pg.type] || ["page"])[0])})` : ""}</title></rect><text x="${P[i].x.toFixed(1)}" y="${(P[i].y + 24).toFixed(1)}">${esc(nm)}</text></g>`; }).join("") + `</svg>`;
  const legend = cols.size ? ` · colors: ${[...cols].map(x => { const [l, col] = x.split("|"); return `<span style="color:${col}">■</span> ${esc(l)}`; }).join(" ")}` : "";
  return { svg, summary: `${names.length} entities · ${rows.length} links${legend}. Node colors show the wiki page type where the entity is a wiki page.`, table: htmlTable(m.cols, rows), md: mdTable(m.cols, rows) };
}

function wbDate(s) {
  // a date or a range: { a, b } in ms (b is the end of the period), and whether it is approximate
  s = String(s).trim(); if (!s) return null;
  const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11 };
  const day = 864e5, Y = y => [Date.UTC(y, 0, 1), Date.UTC(y + 1, 0, 1) - day], M = (y, mo) => [Date.UTC(y, mo, 1), Date.UTC(y, mo + 1, 1) - day];
  let approx = /\?|^(c\.|ca\.|circa|about|around|~)/i.test(s);
  const t = s.replace(/\?/g, "").replace(/^(c\.|ca\.|circa|about|around|~)\s*/i, "").trim();
  const rng = t.match(/^(?:between\s+)?(.+?)\s*(?:\s(?:to|until|and)\s|–|—|\s-\s)\s*(.+)$/i) || t.match(/^(\d{4})-(\d{4})$/);
  if (rng) { const A = wbDate(rng[1]), B = wbDate(rng[2]); if (A && B && B.b >= A.a) return { a: A.a, b: B.b, approx: approx || A.approx || B.approx, range: true }; }
  let m;
  if ((m = t.match(/^(early|mid|late|spring|summer|fall|autumn|winter)\s+(\d{4})$/i))) { const y = +m[2], q = { early: [0, 3], spring: [2, 4], mid: [4, 7], summer: [5, 7], late: [8, 11], fall: [8, 10], autumn: [8, 10], winter: [11, 13] }[m[1].toLowerCase()]; return { a: Date.UTC(y, q[0], 1), b: Date.UTC(y, q[1] + 1, 1) - day, approx: true, range: true }; }
  if ((m = t.match(/^(\d{4})$/))) { const [a, b] = Y(+m[1]); return approx ? { a: Date.UTC(+m[1] - 1, 0, 1), b: Date.UTC(+m[1] + 2, 0, 1) - day, approx, range: true } : { a, b, approx, range: true }; }
  if ((m = t.match(/^(\d{4})-(\d{2})$/))) { const [a, b] = M(+m[1], +m[2] - 1); return { a, b, approx, range: true }; }
  if ((m = t.match(/^([A-Za-z]{3,9})\.?\s+(\d{4})$/)) && MONTHS[m[1].slice(0, 4).toLowerCase()] != null || (m = t.match(/^([A-Za-z]{3,9})\.?\s+(\d{4})$/)) && MONTHS[m[1].slice(0, 3).toLowerCase()] != null) { const mo = MONTHS[m[1].slice(0, 4).toLowerCase()] ?? MONTHS[m[1].slice(0, 3).toLowerCase()]; const [a, b] = M(+m[2], mo); return { a, b, approx, range: true }; }
  if ((m = t.match(/^(\d{4})-(\d{2})-(\d{2})$/))) { const a = Date.UTC(+m[1], +m[2] - 1, +m[3]); return approx ? { a: a - 7 * day, b: a + 7 * day, approx, range: true } : { a, b: a, approx }; }
  if ((m = t.match(/^(\d{4})-(\d{2})-(\d{2})$/))) { const a = Date.UTC(+m[1], +m[2] - 1, +m[3]); return approx ? { a: a - 7 * day, b: a + 7 * day, approx, range: true } : { a, b: a, approx }; }
  if (/^\d{8}$/.test(t)) { const a = Date.UTC(+t.slice(0, 4), +t.slice(4, 6) - 1, +t.slice(6, 8)); return { a, b: a, approx }; }
  const p = Date.parse(t); if (isNaN(p)) return null;
  const d = new Date(p), a = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return approx ? { a: a - 7 * day, b: a + 7 * day, approx, range: true } : { a, b: a, approx };
}
function wbTimeline(m) {
  const rows = wbCleanIdx(m).map(x => ({ i: x.i, t: wbDate(x.r[0]), d: x.r[0], e: x.r[1], s: x.r[2] }));
  const bad = rows.filter(r => !r.t), ok = rows.filter(r => r.t).sort((a, b) => a.t.a - b.t.a || a.t.b - b.t.b);
  const flags = {}; bad.forEach(r => { flags[r.i] = ["bad", "No readable date"]; });
  if (!ok.length) throw new Error("Add dated events (for example 2026-09-25, Sep 2026, 2019 to 2021, or c. 2020).");
  const day = 864e5, fmt = t => new Date(t).toISOString().slice(0, 10);
  const lab = r => r.t.range ? `${fmt(r.t.a)} to ${fmt(r.t.b)}${r.t.approx ? " (approx.)" : ""}` : fmt(r.t.a) + (r.t.approx ? " (approx.)" : "");
  const t0 = Math.min(...ok.map(r => r.t.a)), t1 = Math.max(...ok.map(r => r.t.b)), span = Math.max(day, t1 - t0);
  const W2 = 900, x0 = 60, x1 = W2 - 60, X = t => x0 + (t - t0) / span * (x1 - x0), c = wbPal()[1];
  // gaps: time between the end of one event and the start of the next, shaded when over twice the median
  const gaps = []; let end = ok[0].t.b;
  for (let i = 1; i < ok.length; i++) { if (ok[i].t.a > end) gaps.push({ a: end, b: ok[i].t.a, d: ok[i].t.a - end }); end = Math.max(end, ok[i].t.b); }
  const med = gaps.length ? gaps.map(g => g.d).sort((a, b) => a - b)[Math.floor(gaps.length / 2)] : 0;
  const big = ok.length > 2 ? gaps.filter(g => g.d > 2 * med && g.d >= 2 * day) : [];
  const lanes = ok.map((r, i) => i % 4), H2 = 380, mid = H2 / 2;
  const svg = svgOpen(W2, H2, "Timeline") + big.map(g => `<rect class="wb-gap" x="${X(g.a).toFixed(1)}" y="${mid - 9}" width="${Math.max(2, X(g.b) - X(g.a)).toFixed(1)}" height="18"><title>Gap: ${Math.round(g.d / day)} days (${fmt(g.a)} to ${fmt(g.b)})</title></rect>`).join("") +
    `<line class="wb-axis" x1="${x0}" y1="${mid}" x2="${x1}" y2="${mid}"/>` +
    ok.map((r, i) => { const xa = X(r.t.a), xb = X(r.t.b), x = (xa + xb) / 2, up = i % 2 === 0, y = up ? mid - 44 - (lanes[i] > 1 ? 40 : 0) : mid + 56 + (lanes[i] > 1 ? 40 : 0);
      const mark = r.t.range && xb - xa > 3 ? `<rect class="wb-range ${r.t.approx ? "approx" : ""}" x="${xa.toFixed(1)}" y="${mid - 5}" width="${(xb - xa).toFixed(1)}" height="10" rx="5" fill="${c}"/>` : `<circle cx="${x.toFixed(1)}" cy="${mid}" r="5" fill="${c}" class="${r.t.approx ? "approx" : ""}"/>`;
      return `<g class="wb-ev"><title>${esc(r.d)}: ${esc(r.e)}${r.s ? " (" + esc(r.s) + ")" : ""}</title><line class="wb-tick" x1="${x.toFixed(1)}" y1="${mid}" x2="${x.toFixed(1)}" y2="${(up ? y + 6 : y - 14).toFixed(1)}"/>${mark}<text x="${x.toFixed(1)}" y="${y.toFixed(1)}"><tspan class="wb-date" x="${x.toFixed(1)}">${esc(r.t.range ? String(r.d).slice(0, 24) : fmt(r.t.a))}${r.t.approx ? "?" : ""}</tspan><tspan x="${x.toFixed(1)}" dy="13">${esc(String(r.e).slice(0, 34))}${String(r.e).length > 34 ? "…" : ""}</tspan></text></g>`; }).join("") + `</svg>`;
  const tr = ok.map(r => [lab(r), r.e, r.s]);
  const sum = [`${ok.length} events from ${fmt(t0)} to ${fmt(t1)}. ${ok.filter(r => r.t.range).length} with uncertain or period dates, drawn as bars${ok.some(r => r.t.approx) ? "; approximate ones are faded" : ""}.`,
    big.length ? `<span class="flag warn">Gaps</span> ${big.map(g => `${Math.round(g.d / day)} days, ${fmt(g.a)} to ${fmt(g.b)}`).join("; ")} (shaded: more than twice the usual ${Math.max(1, Math.round(med / day))} days between events). Ask what happened then, and whether collection missed it.` : "No unusual gaps.",
    bad.length ? `<span class="flag bad">No readable date</span> rows ${bad.map(r => r.i + 1).join(", ")}.` : ""].filter(Boolean).map(t => `<p>${t}</p>`).join("");
  return { svg, summary: sum, table: htmlTable(["Date", "Event", "Source"], tr), md: mdTable(["Date", "Event", "Source"], tr) + (big.length ? `\n\nGaps: ${big.map(g => `${fmt(g.a)} to ${fmt(g.b)} (${Math.round(g.d / day)} days)`).join("; ")}.` : ""), flags };
}

function wbSource(m) {
  const rows = wbClean(m).filter(r => r[0].trim()); if (!rows.length) throw new Error("Add a source on each row.");
  const res = rows.map(r => wbScore(r)).sort((a, b) => b.cred - a.cred || b.comp - a.comp || a.open - b.open);
  const W2 = 900, rowH = 34, H2 = 70 + res.length * rowH, lim = Math.max(5, ...res.map(r => Math.max(Math.abs(r.comp), Math.abs(r.cred)))), x0 = 260, x1 = W2 - 110, zero = (x0 + x1) / 2, sx = v => zero + v / lim * (x1 - x0) / 2;
  const [cC, cR] = [wbPal()[1], wbPal()[0]];
  const svg = svgOpen(W2, H2, "Source scores") + `<g class="wb-legend"><rect x="${x0}" y="10" width="12" height="12" rx="2" fill="${cC}"/><text x="${x0 + 18}" y="20">Competence (net, of 5)</text><rect x="${x0 + 200}" y="10" width="12" height="12" rx="2" fill="${cR}"/><text x="${x0 + 218}" y="20">Credibility (net, of 20)</text><text x="${x1 + 20}" y="20">Proposed</text></g>` +
    `<line class="wb-axis" x1="${zero}" y1="36" x2="${zero}" y2="${H2 - 10}"/>` +
    res.map((r, i) => { const y = 44 + i * rowH; const bar = (v, dy, col, lab) => `<rect x="${Math.min(sx(0), sx(v)).toFixed(1)}" y="${y + dy}" width="${Math.max(2, Math.abs(sx(v) - sx(0))).toFixed(1)}" height="11" rx="3" fill="${col}"><title>${esc(r.name)}: ${lab} ${v > 0 ? "+" : ""}${v}</title></rect>`; return `<text class="wb-rowlab" x="${x0 - 10}" y="${y + 16}">${esc(r.name)} <tspan class="wb-dim">· ${r.open} open</tspan></text>${bar(r.comp, 0, cC, "competence")}${bar(r.cred, 13, cR, "credibility")}<text x="${x1 + 20}" y="${y + 18}" class="wb-date">${r.prop}</text>`; }).join("") + `</svg>`;
  const head = ["Rank", "Source", "Competence (net)", "Credibility (net)", "Unanswered (of 25)", "Proposed rating"];
  const tr = res.map((r, i) => [i + 1, r.name, r.comp, r.cred, r.open, `${r.prop}: ${(RELIAB.find(x => x[0] === r.rel) || ["", ""])[1].toLowerCase()}; ${(CRED.find(x => x[0] === r.num) || ["", ""])[1].toLowerCase()}`]);
  const fw = byTitle("Source Credibility Framework");
  return { svg, summary: `<p>Ranked by credibility, then competence, then fewest unanswered questions. Net = questions favoring minus questions disfavoring.</p><p><b>Proposed ratings</b> (a starting point; the rating is yours${fw ? `, by ${pageLink(fw)}` : ""}): the letter comes from all four attributes, net over the questions answered (A 0.8 or more, B 0.5, C 0.2, D −0.2, E below; F when fewer than 10 of 25 are answered). The number comes from veracity and sensitivity, the attributes about the information (2 at 0.6 or more, 3 at 0.2, 4 at −0.2, 5 below; 6 when fewer than 5 are answered). A 1 needs other sources to confirm the information, so it is never proposed.</p>`, table: htmlTable(head, tr), md: mdTable(head, tr) };
}
// one source's Schum-Morris scores and a proposed Admiralty rating (shared with ACH's weighting)
function wbScore(r) {
  const attrs = Object.keys(SM_TOTALS);
  const v = attrs.map((a, k) => { const plus = +r[1 + k * 2] || 0, minus = +r[2 + k * 2] || 0; if (plus + minus > SM_TOTALS[a]) throw new Error(`${r[0]}: ${a} has ${SM_TOTALS[a]} questions, but ${plus + minus} answers.`); return { plus, minus, open: SM_TOTALS[a] - plus - minus }; });
  const comp = v[0].plus - v[0].minus, cred = v.slice(1).reduce((s, x) => s + x.plus - x.minus, 0), open = v.reduce((s, x) => s + x.open, 0);
  const answered = 25 - open, net = v.reduce((s, x) => s + x.plus - x.minus, 0), q = answered ? net / answered : 0;
  const rel = answered < 10 ? "F" : q >= .8 ? "A" : q >= .5 ? "B" : q >= .2 ? "C" : q >= -.2 ? "D" : "E";
  const infoAns = (v[1].plus + v[1].minus) + (v[3].plus + v[3].minus), iq = infoAns ? ((v[1].plus - v[1].minus) + (v[3].plus - v[3].minus)) / infoAns : 0;
  const num = infoAns < 5 ? "6" : iq >= .6 ? "2" : iq >= .2 ? "3" : iq >= -.2 ? "4" : "5";
  return { name: String(r[0]).trim(), comp, cred, open, rel, num, prop: rel + num };
}

function wbKac(m) {
  const rows = wbClean(m); if (!rows.length) throw new Error("Add at least one assumption.");
  const kinds = ["unsupported", "caveated", "solid"], rate = v => { const t = norm(v); if (!t) return ""; const k = kinds.find(x => x.startsWith(t) || t.startsWith(x)); if (!k) throw new Error(`“${v}” is not a rating: use solid, caveated or unsupported.`); return k; };
  const rs = rows.map(r => { const c = m.cols.map((x, j) => String(r[j] || "")); c[1] = rate(c[1]); return c; });
  const ord = r => r[1] ? kinds.indexOf(r[1]) : 3, sorted = rs.slice().sort((a, b) => ord(a) - ord(b));
  const n = k => rs.filter(r => r[1] === k).length, noTest = rs.filter(r => !r[3].trim()).length, uns = rs.filter(r => r[1] === "unsupported");
  const summary = `<p>${rs.length} assumption${rs.length === 1 ? "" : "s"} · ${n("unsupported")} unsupported, ${n("caveated")} caveated, ${n("solid")} solid${n("") ? `, ${n("")} not rated` : ""}${noTest ? ` · ${noTest} with nothing said about what would prove ${noTest === 1 ? "it" : "them"} wrong` : ""}.</p>` +
    (uns.length ? `<p><span class="flag bad">Sources to find</span></p><ol class="small">${uns.map(r => `<li>${esc(r[0])}${r[3].trim() ? ` <span class="dim">· would be disproved by: ${esc(r[3])}</span>` : ""}</li>`).join("")}</ol><p class="small dim">Add this product to products; the analytic brief's <b>From assumption checks</b> puts these under Gaps.</p>` : "");
  return { table: htmlTable(m.cols, sorted), summary, md: mdTable(m.cols, sorted) + (uns.length ? `\n\n**Sources to find (unsupported assumptions):**\n\n${uns.map(r => `- ${r[0]}`).join("\n")}` : ""), extra: { assumptions: rs.map(r => [r[0], r[1]]), unsupported: uns.map(r => r[0]), line: (WB.title[m.key] || "").trim() } };
}
function wbToulmin(m) {
  const d = WB.data[m.key] || {};
  if (!String(d.Claim || "").trim()) throw new Error("Enter at least a claim.");
  const W2 = 900, H2 = 470, hy = wbHyp(d.Hypothesis);
  const box = (x, y, w, h, title, text, cls) => { const lines = wbWrap(text || "—", Math.floor(w / 7.4)).slice(0, Math.floor((h - 30) / 15)); return `<g class="wb-tbox ${cls}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6"/><text x="${x + 12}" y="${y + 20}" class="wb-tt">${esc(title)}</text>${lines.map((l, i) => `<text x="${x + 12}" y="${y + 40 + i * 15}">${esc(l)}</text>`).join("")}</g>`; };
  const svg = svgOpen(W2, H2, "Toulmin argument") + `<defs><marker id="wbArr2" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" class="wb-arrow"/></marker></defs>` +
    box(20, 20, 300, 170, "Data (grounds)", String(d.Data || "").split(/\n/).filter(Boolean).map(x => "• " + x).join(" "), "data") +
    box(580, 20, 300, 170, "Claim" + (d.Qualifier ? ` (${d.Qualifier})` : ""), d.Claim, "claim") +
    `<line class="wb-flow" x1="320" y1="105" x2="576" y2="105" marker-end="url(#wbArr2)"/>` +
    box(330, 140, 240, 120, "Warrant (since)", d.Warrant, "warrant") + `<line class="wb-flow thin" x1="450" y1="140" x2="450" y2="108"/>` +
    box(330, 300, 240, 150, "Backing (because)", d.Backing, "backing") + `<line class="wb-flow thin" x1="450" y1="300" x2="450" y2="262"/>` +
    box(580, 250, 300, 200, "Rebuttal (unless)" + (hy ? ` → H${hy.i + 1}` : ""), d.Rebuttal, "rebuttal") + `<line class="wb-flow thin" x1="730" y1="250" x2="730" y2="192"/>` + `</svg>`;
  const md = m.fields.map(f => `- **${f}:** ${f === "Hypothesis" ? (hy ? `H${hy.i + 1}. ${hy.name}` : "none") : String(d[f] || "").replace(/\n/g, "; ")}`).join("\n");
  return { svg, md, summary: hy ? `<p>The rebuttal bears on <b>H${hy.i + 1} (${esc(hy.name)})</b>; ACH lists it under that hypothesis.</p>` : "" };
}
// "H2", "h2: …" or a hypothesis's own words → { i, name }
function wbHyp(v) {
  const t = String(v || "").trim(); if (!t) return null; const hs = WB.achHyp || [];
  const m = t.match(/^h\s*([1-5])\b/i); if (m && String(hs[+m[1] - 1] || "").trim()) return { i: +m[1] - 1, name: hs[+m[1] - 1].trim() };
  const k = hs.findIndex(h => h && norm(h) === norm(t)); return k >= 0 ? { i: k, name: hs[k].trim() } : null;
}
// ACH weights: high/medium/low, an Admiralty rating, or a source scored in Source scoring
function wbWeight(v) {
  const t = String(v || "").trim(); if (!t) return { w: 1, how: "" };
  const words = { high: 1, h: 1, medium: .7, moderate: .7, m: .7, low: .4, l: .4 }; if (words[t.toLowerCase()] != null) return { w: words[t.toLowerCase()], how: t.toLowerCase() };
  const LW = { A: 1, B: .85, C: .7, D: .5, E: .3, F: .6 }, NW = { 1: 1, 2: .85, 3: .7, 4: .5, 5: .3, 6: .6 };
  const a = t.match(/^([A-F])\s*([1-6])$/i); if (a) return { w: +((LW[a[1].toUpperCase()] + NW[a[2]]) / 2).toFixed(2), how: a[1].toUpperCase() + a[2] };
  const src = (Array.isArray(WB.data.source) ? WB.data.source : []).find(r => norm(r[0]) && norm(r[0]) === norm(t));
  if (src) { try { const s = wbScore(src); return { w: +((LW[s.rel] + NW[s.num]) / 2).toFixed(2), how: `${s.name}: ${s.prop} from Source scoring` }; } catch (e) { /* bad counts */ } }
  return { w: 1, how: `“${t}” not recognized: counted in full` };
}
// ACH (Analysis of Competing Hypotheses page: Heuer's eight steps; INT 423 slide 66's +/− legend).
// Calculates only: inconsistency counts, diagnosticity and the items that separate the two leading hypotheses.
const ACH_SCORE = v => { const t = String(v || "").trim().replace(/[–—−]/g, "-").toUpperCase(); if (!t || t === "N" || t === "NA" || t === "N/A" || t === "0") return { mark: t ? "N" : "", inc: 0 }; if (/^(--|II)$/.test(t)) return { mark: "−−", inc: 2 }; if (/^(-|I)$/.test(t)) return { mark: "−", inc: 1 }; if (/^(\+\+|CC)$/.test(t)) return { mark: "++", inc: 0 }; if (/^(\+|C)$/.test(t)) return { mark: "+", inc: 0 }; throw new Error(`“${v}” is not a mark: use ++, +, N, − or −−.`); };
function wbAch(m) {
  const hyps = (WB.achHyp || []).map((h, i) => ({ i, name: String(h || "").trim() })).filter(h => h.name);
  if (hyps.length < 2) throw new Error("Name at least two hypotheses (H1, H2…).");
  const xs = wbCleanIdx(m).filter(x => String(x.r[0]).trim()); if (!xs.length) throw new Error("Add at least one item of evidence.");
  const rows = xs.map(x => x.r), useW = !!WB.achWeight;
  const marks = rows.map(r => hyps.map(h => ACH_SCORE(r[3 + h.i]))), wts = rows.map(r => wbWeight(r[1]));
  const rank = skip => hyps.map((h, k) => ({ ...h, inc: +marks.reduce((s, row, j) => s + (j === skip ? 0 : row[k].inc * (useW ? wts[j].w : 1)), 0).toFixed(2), raw: marks.reduce((s, row, j) => s + (j === skip ? 0 : row[k].inc), 0), n: marks.reduce((s, row, j) => s + (j !== skip && row[k].inc > 0 ? 1 : 0), 0) })).sort((a, b) => a.inc - b.inc || a.raw - b.raw);
  const res = rank(-1);
  const diag = marks.map(row => new Set(row.map(x => x.mark || "N")).size > 1);
  const flags = {}; xs.forEach((x, j) => { if (!diag[j]) flags[x.i] = ["nondiag", "No diagnostic value: the same mark for every hypothesis"]; });
  const nonDiag = rows.filter((r, i) => !diag[i]).map(r => r[0]);
  const [a, b] = res, ka = hyps.findIndex(h => h.i === a.i), kb = hyps.findIndex(h => h.i === b.i);
  const turning = rows.map((r, i) => ({ r, i })).filter(({ i }) => marks[i][ka].mark !== marks[i][kb].mark);
  const ddHigh = turning.filter(({ r }) => /^h/i.test(String(r[2] || "").trim()));
  const hasDec = hyps.some(h => /decep|d&d|denial/i.test(h.name));
  // sensitivity: remove one item at a time and see whether the leader changes
  const tie = r => r[0].inc === r[1].inc;
  const sens = rows.map((r, j) => { const rr = rank(j); return { r, j, lead: rr[0], tie: tie(rr) }; }).filter(x => x.lead.i !== a.i || (x.tie && !tie(res)));
  sens.forEach(x => { flags[xs[x.j].i] = ["bad", "Removing this item alone changes the leading hypothesis"]; });
  // links from the Toulmin argument and the deception matrix
  const tl = WB.data.toulmin && !Array.isArray(WB.data.toulmin) ? WB.data.toulmin : null, tlH = tl && wbHyp(tl.Hypothesis);
  const dm = (Array.isArray(WB.data.dmatrix) ? WB.data.dmatrix : []).filter(r => String(r[0] || "").trim()).map(r => ({ el: String(r[0]).trim(), h: wbHyp(r[4]) })).filter(x => x.h);
  const links = hyps.map(h => ({ h, reb: tlH && tlH.i === h.i ? String(tl.Rebuttal || "").trim() : "", dm: dm.filter(x => x.h.i === h.i).map(x => x.el) })).filter(x => x.reb || x.dm.length);
  const W2 = 900, rowH = 36, H2 = 60 + res.length * rowH, lim = Math.max(2, ...res.map(r => r.inc)), x0 = 300, x1 = W2 - 60, sx = v => x0 + v / lim * (x1 - x0);
  const col = wbPal()[4];
  const svg = svgOpen(W2, H2, "ACH: inconsistency by hypothesis") + `<text x="${x0}" y="22" class="wb-dim">${useW ? "Weighted by credibility: " : ""}inconsistency (− = 1, −− = 2). Fewest at the top; Heuer: proceed by trying to disprove.</text>` +
    `<line class="wb-axis" x1="${x0}" y1="34" x2="${x0}" y2="${H2 - 10}"/>` +
    res.map((r, i) => { const y = 42 + i * rowH; return `<text class="wb-rowlab" x="${x0 - 10}" y="${y + 15}">H${r.i + 1}: ${esc(r.name.length > 34 ? r.name.slice(0, 33) + "…" : r.name)}</text><rect x="${x0}" y="${y + 4}" width="${Math.max(2, sx(r.inc) - x0).toFixed(1)}" height="16" rx="3" fill="${col}"><title>${esc(r.name)}: ${r.inc}${useW ? " weighted" : ""}, ${r.n} items inconsistent</title></rect><text x="${(Math.max(x0 + 2, sx(r.inc)) + 8).toFixed(1)}" y="${y + 17}">${r.inc} <tspan class="wb-dim">(${r.n} item${r.n === 1 ? "" : "s"})</tspan></text>`; }).join("") + `</svg>`;
  const head = ["Evidence", "Credibility", "Weight", "D&D potential", ...hyps.map(h => `H${h.i + 1}`), "Diagnostic"];
  const tr = rows.map((r, i) => [r[0], r[1] || "", useW ? String(wts[i].w) : "–", r[2] || "", ...marks[i].map(x => x.mark), diag[i] ? "yes" : "no"]);
  const unk = wts.map((w, i) => w.how.startsWith("“") ? rows[i][0] : null).filter(Boolean);
  const sum = [`Fewest inconsistencies: <b>H${a.i + 1} (${esc(a.name)})</b>, ${a.inc}${useW ? " weighted" : ""}; next H${b.i + 1}, ${b.inc}. This is a ranking for your judgment, not a probability.`,
    useW ? `Weighted by credibility: high 1, medium 0.7, low 0.4; Admiralty ratings by letter and number; scored sources by their proposed rating.${unk.length ? ` <span class="flag warn">Not recognized</span> ${unk.map(esc).join("; ")} (counted in full).` : ""}` : `Credibility is shown, not weighted. Turn on Weight by credibility to count weaker evidence less.`,
    nonDiag.length ? `<span class="flag dim">No diagnostic value</span> ${nonDiag.map(esc).join("; ")}. The same mark for every hypothesis: it cannot tell them apart (Heuer step 4; consider deleting).` : "Every item helps tell the hypotheses apart.",
    sens.length ? `<span class="flag bad">Sensitive</span> Removing any one of these alone changes the leader: ${sens.map(x => `${esc(x.r[0])} (then H${x.lead.i + 1}${x.tie ? ", tied" : ""})`).join("; ")}. Check these items first (Heuer step 6).` : `<span class="flag ok">Stable</span> No single item, removed, changes the leading hypothesis.`,
    turning.length ? `Items that separate H${a.i + 1} from H${b.i + 1}: ${turning.map(({ r }) => esc(r[0])).join("; ")}.` : `No item separates H${a.i + 1} from H${b.i + 1}.`,
    ddHigh.length ? `Of those, high D&D potential: ${ddHigh.map(({ r }) => esc(r[0])).join("; ")}. If they were planted, the ranking changes.` : "",
    links.length ? `<b>Linked from other instruments:</b> ${links.map(x => `H${x.h.i + 1}: ${x.reb ? `Toulmin rebuttal “${esc(x.reb.slice(0, 120))}”` : ""}${x.reb && x.dm.length ? "; " : ""}${x.dm.length ? `deception matrix ${x.dm.map(esc).join(", ")}` : ""}`).join(" · ")}.` : "",
    hasDec ? "" : "No deception hypothesis is listed. Heuer: do not reject deception for lack of evidence; keep it until disproved or until a systematic search finds none (see Deception Hypothesis)."].filter(Boolean).map(t => `<p>${t}</p>`).join("");
  const md = `**Hypotheses:** ${hyps.map(h => `H${h.i + 1}. ${h.name}`).join("; ")}\n\n` + mdTable(head, tr) + `\n\n` + mdTable(["Rank", "Hypothesis", useW ? "Weighted inconsistency" : "Inconsistency", "Items inconsistent"], res.map((r, i) => [i + 1, `H${r.i + 1}. ${r.name}`, r.inc, r.n])) + `\n\n` + sum.replace(/<\/p><p>/g, "\n\n").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"');
  return { svg, summary: sum, table: htmlTable(head, tr), md, flags };
}

// Deception matrix (Deception Matrix page, INT 423 slide 22; overlay from the Deception Matrix with Counterdeception Overlay page, slide 58).
const DM_CELLS = { "true|reveal": "Reveal limited truth", "true|conceal": "DISSIMULATE: conceal the truth", "false|reveal": "SIMULATE / MISDIRECTION", "false|conceal": "Protect the simulations (OPSEC)" };
function wbDmatrix(m) {
  const rows = wbClean(m).filter(r => String(r[0]).trim()); if (!rows.length) throw new Error("Add at least one element.");
  const rc = v => /^r/i.test(String(v).trim()) ? "reveal" : /^c/i.test(String(v).trim()) ? "conceal" : null;
  const tf = v => /^t/i.test(String(v).trim()) ? "true" : /^f/i.test(String(v).trim()) ? "false" : null;
  const cells = { "true|reveal": [], "true|conceal": [], "false|reveal": [], "false|conceal": [] };
  rows.forEach((r, i) => { const a = rc(r[1]), b = tf(r[2]), h = wbHyp(r[4]); if (!a || !b) throw new Error(`Row ${i + 1}: write Reveal or Conceal, and True or False.`); cells[b + "|" + a].push(r[0] + (String(r[3] || "").trim() ? ` [${String(r[3]).trim()}]` : "") + (h ? ` → H${h.i + 1}` : "")); });
  const ov = !!WB.dmOverlay, W2 = 900, cw = 360, x0 = 150, y0 = 50, lines = k => cells[k].flatMap(t => wbWrap("• " + t, 46)), ch = Math.max(150, 40 + 15 * Math.max(...Object.keys(cells).map(k => lines(k).length)));
  const H2 = y0 + 2 * ch + 30 + (ov ? 150 : 0);
  const box = (k, x, y) => { const ls = lines(k); return `<g class="wb-tbox"><rect x="${x}" y="${y}" width="${cw}" height="${ch}" rx="6"/><text x="${x + 12}" y="${y + 20}" class="wb-tt">${esc(DM_CELLS[k])}</text>${ls.map((l, i) => `<text x="${x + 12}" y="${y + 40 + i * 15}">${esc(l)}</text>`).join("") || `<text x="${x + 12}" y="${y + 40}" class="wb-dim">No entry yet</text>`}</g>`; };
  let svg = svgOpen(W2, H2, "Deception matrix") + `<text x="${x0 + cw / 2}" y="${y0 - 14}" text-anchor="middle" class="wb-tt">REVEAL</text><text x="${x0 + cw * 1.5 + 10}" y="${y0 - 14}" text-anchor="middle" class="wb-tt">CONCEAL</text>` +
    `<text x="${x0 - 14}" y="${y0 + ch / 2}" class="wb-rowlab wb-tt">TRUE</text><text x="${x0 - 14}" y="${y0 + ch * 1.5 + 10}" class="wb-rowlab wb-tt">FALSE</text>` +
    box("true|reveal", x0, y0) + box("true|conceal", x0 + cw + 10, y0) + box("false|reveal", x0, y0 + ch + 10) + box("false|conceal", x0 + cw + 10, y0 + ch + 10);
  if (ov) { const oy = y0 + 2 * ch + 30; svg += `<g class="wb-tbox overlay"><rect x="${x0}" y="${oy}" width="${cw}" height="70" rx="6"/><text x="${x0 + 12}" y="${oy + 20}" class="wb-tt">Clues: incongruities about the displayed</text><text x="${x0 + 12}" y="${oy + 40}">imperfections and incompleteness</text></g>` +
      `<g class="wb-tbox overlay"><rect x="${x0 + cw + 10}" y="${oy}" width="${cw}" height="70" rx="6"/><text x="${x0 + cw + 22}" y="${oy + 20}" class="wb-tt">Clues: incongruities about the protected</text><text x="${x0 + cw + 22}" y="${oy + 40}">what is protected and what should be protected</text></g>` +
      `<text x="${x0}" y="${oy + 98}">Ask: Why that? there? now? only that? What is missing?</text><text x="${x0}" y="${oy + 118}" class="wb-dim">Sprignals and leaks: incongruous with everything else revealed (Whaley and Busby, INT 423 slide 58).</text>`; }
  svg += `</svg>`;
  const empty = Object.keys(cells).filter(k => !cells[k].length).map(k => DM_CELLS[k]);
  const byH = {}; rows.forEach(r => { const h = wbHyp(r[4]); if (h) (byH[h.i] = byH[h.i] || []).push(String(r[0]).trim()); });
  const summary = `${rows.length} elements: ${Object.keys(cells).map(k => `${esc(DM_CELLS[k])} ${cells[k].length}`).join(" · ")}.${empty.length ? ` Empty cells: ${empty.map(esc).join("; ")}; ask whether the deceiver must be doing something there.` : ""}${ov ? " Overlay on: for each element, ask what incongruity it would leave." : ""}${Object.keys(byH).length ? ` Linked to ACH: ${Object.entries(byH).map(([i, els]) => `H${+i + 1} (${els.length})`).join(", ")}; ACH lists them.` : ""}`;
  const head = ["Element", "Cell", "Channel", "Hypothesis"], tr = rows.map(r => { const h = wbHyp(r[4]); return [r[0], DM_CELLS[tf(r[2]) + "|" + rc(r[1])], r[3] || "", h ? `H${h.i + 1}. ${h.name}` : String(r[4] || "")]; });
  const md = `| | Reveal | Conceal |\n| --- | --- | --- |\n| **True** | ${cells["true|reveal"].join("; ") || "-"} | ${cells["true|conceal"].join("; ") || "-"} |\n| **False** | ${cells["false|reveal"].join("; ") || "-"} | ${cells["false|conceal"].join("; ") || "-"} |` + (ov ? `\n\nCounterdeception overlay: incongruities about the displayed (imperfections and incompleteness) and about what is protected and what should be protected. Ask: Why that? there? now? only that? What is missing?` : "");
  return { svg, summary, table: htmlTable(head, tr), md };
}
function wbWrap(t, n) { const words = String(t).split(/\s+/), out = []; let cur = ""; words.forEach(w => { if ((cur + " " + w).trim().length > n) { if (cur) out.push(cur); cur = w; } else cur = (cur + " " + w).trim(); }); if (cur) out.push(cur); return out; }

function wbChart(m) {
  const rows = wbClean(m).filter(r => r[0].trim() && r[1].trim() !== "" && !isNaN(+r[1]));
  if (!rows.length) throw new Error("Add rows with a label and a numeric value, or paste a table.");
  const series = [...new Set(rows.map(r => (r[2] || "").trim() || "Value"))];
  if (series.length > 5) throw new Error("Five series at most (fold the rest into “Other”).");
  const labels = [...new Set(rows.map(r => r[0].trim()))], src = String(WB.chartSource || "").trim();
  const val = (l, s) => { const r = rows.find(r => r[0].trim() === l && ((r[2] || "").trim() || "Value") === s); return r ? +r[1] : null; };
  const all = rows.map(r => +r[1]), lo = Math.min(0, ...all), hi = Math.max(0, ...all) || 1;
  const W2 = 900, H2 = 470, x0 = 64, x1 = W2 - 24, y0 = H2 - 90, y1 = series.length > 1 ? 44 : 20;
  const Y = v => y0 - (v - lo) / (hi - lo) * (y0 - y1);
  const ticks = [...Array(5)].map((_, i) => lo + (hi - lo) * i / 4);
  const pal = wbPal();
  let marks = "";
  if (WB.chartType === "scatter") {
    const xs = labels.map(Number); if (xs.some(isNaN)) throw new Error("A scatter chart needs numeric labels for the x axis.");
    const xl = Math.min(...xs), xh = Math.max(...xs), X = v => x0 + (v - xl) / ((xh - xl) || 1) * (x1 - x0);
    marks = rows.map(r => { const s = (r[2] || "").trim() || "Value"; return `<circle cx="${X(+r[0]).toFixed(1)}" cy="${Y(+r[1]).toFixed(1)}" r="5" fill="${pal[series.indexOf(s)]}" class="wb-dot"><title>${esc(s)}: x ${esc(r[0])}, y ${esc(r[1])}</title></circle>`; }).join("") +
      [xl, (xl + xh) / 2, xh].map(v => `<text class="wb-tickl" x="${X(v).toFixed(1)}" y="${y0 + 18}" text-anchor="middle">${+v.toFixed(2)}</text>`).join("");
  } else {
    const bw = (x1 - x0) / labels.length, X = i => x0 + bw * i + bw / 2;
    if (WB.chartType === "bar") {
      const inner = Math.min(30, (bw - 10) / series.length);
      marks = labels.map((l, i) => series.map((s, k) => { const v = val(l, s); if (v == null) return ""; const x = X(i) - inner * series.length / 2 + k * inner + 1; const yv = Y(v), yz = Y(0); return `<path d="${wbBarPath(x, Math.min(yv, yz), inner - 2, Math.abs(yz - yv), v >= 0)}" fill="${pal[k]}"><title>${esc(l)} · ${esc(s)}: ${v}</title></path>`; }).join("")).join("");
    } else {
      marks = series.map((s, k) => { const pts = labels.map((l, i) => [X(i), val(l, s)]).filter(p => p[1] != null); return `<polyline fill="none" stroke="${pal[k]}" stroke-width="2" points="${pts.map(p => `${p[0].toFixed(1)},${Y(p[1]).toFixed(1)}`).join(" ")}"/>` + pts.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="4" fill="${pal[k]}" class="wb-dot"><title>${esc(s)}: ${p[1]}</title></circle>`).join(""); }).join("");
    }
    marks += labels.map((l, i) => `<text class="wb-tickl" x="${X(i).toFixed(1)}" y="${y0 + 18}" text-anchor="middle">${esc(l.length > 14 ? l.slice(0, 13) + "…" : l)}</text>`).join("");
  }
  const svg = svgOpen(W2, H2, `${WB.chartType} chart`) +
    ticks.map(t => `<line class="wb-grid" x1="${x0}" x2="${x1}" y1="${Y(t).toFixed(1)}" y2="${Y(t).toFixed(1)}"/><text class="wb-tickl" x="${x0 - 8}" y="${(Y(t) + 4).toFixed(1)}" text-anchor="end">${+t.toFixed(2)}</text>`).join("") +
    `<line class="wb-axis" x1="${x0}" x2="${x1}" y1="${Y(0).toFixed(1)}" y2="${Y(0).toFixed(1)}"/>` + marks +
    (series.length > 1 ? `<g class="wb-legend">${series.map((s, k) => `<rect x="${x0 + k * 150}" y="8" width="12" height="12" rx="2" fill="${pal[k]}"/><text x="${x0 + k * 150 + 18}" y="18">${esc(s)}</text>`).join("")}</g>` : "") +
    `<text class="wb-src" x="${x0}" y="${H2 - 22}">${src ? "Source: " + esc(src.slice(0, 130)) : "Source: (none yet)"}</text></svg>`;
  return { svg, summary: src ? "" : `<p><span class="flag bad">No source line</span> Write where the numbers come from. A chart without one is not added to products or saved.</p>`, block: src ? "" : "Write the source line before adding or saving the chart.", table: htmlTable(["Label", "Value", "Series"], rows), md: mdTable(["Label", "Value", "Series"], rows) + `\n\nSource: ${src}` };
}
// a bar with 4px rounded data end, square at the baseline
function wbBarPath(x, y, w, h, up) {
  const r = Math.min(4, w / 2, h);
  if (h <= 0) return `M${x},${y}h${w}`;
  return up ? `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`
    : `M${x},${y}V${y + h - r}Q${x},${y + h} ${x + r},${y + h}H${x + w - r}Q${x + w},${y + h} ${x + w},${y + h - r}V${y}Z`;
}

// ---- products: download and outbox
function wbFileBase(p) { const t = p ? p.title : ((WB.title[wbM().key] || "").trim() || wbM().name); return t.replace(/[^A-Za-z0-9 ._()-]+/g, "").slice(0, 90) || "REACH product"; }
function wbStandaloneSvg(svgEl) {
  // the exported file carries its own styles so it reads the same outside REACH
  const css = `text{font-family:Arial,sans-serif;font-size:12px;fill:#dbe6ef}.wb-elab,.wb-tickl,.wb-dim{fill:#8fa3b5;font-size:11px}.wb-edges line,.wb-edge line{stroke:#5b7a99;stroke-width:1.2}.wb-arrow{fill:#5b7a99}.wb-axis{stroke:#8fa3b5;stroke-width:1}.wb-grid{stroke:#233244;stroke-width:1}.wb-tick{stroke:#5b7a99}.wb-gap{fill:rgba(255,179,71,.18)}.wb-date{fill:#ffb347;font-size:11px}.wb-node text{text-anchor:middle}.wb-rowlab{text-anchor:end}.wb-tbox rect{fill:#141c27;stroke:#4a90d9}.wb-tbox.claim rect{stroke:#c47d12}.wb-tbox.rebuttal rect{stroke:#de5a64}.wb-tt{font-weight:bold;fill:#ffb347}.wb-flow{stroke:#8fa3b5;stroke-width:2}.wb-flow.thin{stroke-width:1;stroke-dasharray:4 3}`;
  const c = svgEl.cloneNode(true); c.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  const vb = (c.getAttribute("viewBox") || "0 0 900 560").split(" ");
  c.setAttribute("width", vb[2]); c.setAttribute("height", vb[3]);
  c.insertAdjacentHTML("afterbegin", `<style>${css}</style><rect width="100%" height="100%" fill="#0d141d"/>`);
  return new XMLSerializer().serializeToString(c);
}
function wbDownload(name, blob) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
function wbProductMd(p) {
  const today = localDate();
  const rels = ["is_a", "part_of", "example_of", "supports", "contradicts", "uses", "precedes", "defined_in", "contrasts_with", "applies_to"];
  return `---\ntype: output\ntitle: ${JSON.stringify(p.title)}\naliases: []\nstatus: draft\ncourses: []\nsources: []\ncreated: ${today}\nupdated: ${today}\nverified_on:\nquestion: ""\nasked_on: ${today}\noutput_format: ${JSON.stringify("workbench product: " + p.methodName)}\nconfidence:\n${rels.map(r => r === "uses" && p.page ? `uses:\n  - "[[${p.page}]]"` : `${r}: []`).join("\n")}\n---\n# ${p.title}\n\n> Made in the REACH Analysis Workbench on ${today} with ${p.page ? `[[${p.page}]]` : "a basic chart"}. The data was entered by Brian${p.svg ? `; the figure is saved beside this file as an SVG` : ""}. The workbench calculated and drew only; no judgments are its own.\n\n${p.summary ? p.summary.replace(/<[^>]+>/g, "") + "\n\n" : ""}${p.md}\n\n## Notes\n\n${p.notes || "-"}\n`;
}
async function wbOutbox(p) {
  wbMsg("Saving to the outbox…");
  const base = wbFileBase(p), files = [{ name: base + ".md", text: wbProductMd(p) }, { name: base + " - data.json", text: JSON.stringify(p, null, 2) }];
  const svgEl = document.createElement("div"); svgEl.innerHTML = p.svg;
  if (svgEl.firstElementChild) files.push({ name: base + ".svg", text: wbStandaloneSvg(svgEl.firstElementChild) });
  try {
    const r = await fetch("/api/outbox", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ folder: base, files }) });
    const j = await r.json(); if (!r.ok) throw new Error(j.error || r.status);
    wbMsg(`Saved to ${j.saved}.`);
  } catch (err) { wbMsg("Could not save: " + err.message, true); }
}
function wbShowProduct(p) {
  $("#wbOutArea").innerHTML = `<div class="eyebrow">${esc(p.title)} · ${esc(p.methodName)} · ${esc(p.created)}</div>${p.svg}${p.summary ? `<div class="wb-sum">${p.summary}</div>` : ""}${p.table}${p.notes ? `<p class="small"><b>Notes:</b> ${esc(p.notes)}</p>` : ""}`;
}

// ---- step 2: the analytic brief
// Brian's Advanced Targeting Analytic Checklist (INT 423 midterm, 01-sources/my-work/coursework), items 1–28.
const WB_CHECKLIST = [
  ["Before drafting", [["Know the customer: needs, timeliness and classification limits identified before drafting.", "ICD 208"], ["KIQs defined: leadership KIQs identified and situational context understood before analysis begins.", "Course"]]],
  ["Sources and sourcing", [["CVOS scored: each HUMINT source rated on competence, veracity, objectivity and sensitivity; rely on the strongest and note why weaker ones were set aside.", "Schum"], ["INT type correct: every citation labeled with its true discipline.", "ICD 206"], ["Source descriptions: each bullet describes the source's access and reliability, consistent with its score.", "ICD 206"], ["Independent corroboration: single-source and circular reporting flagged; one report is never counted as two.", "ICD 203"], ["Source summary: strengths and weaknesses of the source base and methodology stated.", "ICD 206"], ["Gaps: what is unknown that matters to the judgment, and what collection would fill it.", "ICD 203"]]],
  ["Evidence marshaling", [["Evidence table: reports broken into single numbered facts, each with its source, INT type and the KIQ it answers.", "Course"], ["Source vs. event: facts about a source's reliability kept separate from facts about what happened.", "Schum"], ["Conflicts: where reports disagree or cut against the main judgment, explained or stated as uncertainty.", "Schum"], ["Chronology check: a dated chronology from all reports confirms every sequence and co-location claim.", "Course"]]],
  ["Argumentation and reasoning", [["Facts vs. assumptions: reported facts, assumptions and conclusions distinguished; every key assumption stated.", "ICD 203"], ["Toulmin: claim, data, warrant, backing and rebuttal laid out.", "Toulmin"], ["Schum / Wigmore: each item passes a credibility inference, then relevance inferences; links labeled convergent, redundant or conflicting.", "Wigmore"], ["Causal model: cause, mediator, confounder and enabling condition distinguished; motive alone is not attribution.", "Causal"], ["Alternatives: competing hypotheses (H0 / H1) stated and weighed with diagnostic evidence; own biases checked.", "ICD 203"], ["Traceable figures: every diagram node cites evidence IDs; caption states what the figure shows.", "Course"]]],
  ["Written assessment", [["BLUF: main analytic message up front; title and BLUF claim no more than the body supports.", "ICD 203"], ["Judgment ↔ bullet: every judgment has at least one supporting bullet, and every bullet supports a judgment.", "ICD 203"], ["Internally consistent: no two judgments contradict; tensions reconciled or framed as alternatives.", "ICD 203"], ["Estimative language: “we assess”; likelihood and confidence never in one sentence.", "ICD 203"], ["Precise and consistent: names, numbers and times match across evidence table, figures and text.", "ICD 203"], ["Objective: judgments target specific actors and behaviors; free of advocacy.", "ICD 203"], ["Implications: customer relevance; anticipated questions answered; fallback if the assessment is wrong.", "ICD 203"]]],
  ["Product and citations", [["Citations complete: every cited source has an SRC (originator, unique ID, title, date, classification).", "ICD 206"], ["Tailored re-use: lowest-classification tearline congruent with the original.", "ICD 208"], ["Final proofread: footnote numbers match the source list; brackets closed; no typos.", "Course"]]],
];
const LIKELY_WORDS = /\b(almost no chance|remote|very unlikely|highly improbable|unlikely|improbable|roughly even chance|roughly even odds|likely|probable|very likely|highly probable|almost certain(ly)?|nearly certain)\b/i;
const WB_BRIEF_DEFAULT = () => ({ format: "int423", title: "", hypothesis: "", author: "", date: localDate(), customer: "", purpose: "", kiqs: "", judgments: [{ text: "", conf: "medium", bullets: "" }], assumptions: "", alternatives: "", implications: "", gaps: "", summary: "", sources: [{ originator: "", id: "", title: "", date: "", int: "", descriptor: "" }], products: [], checks: {} });

function wbBrief() {
  const B = WB.brief = WB.brief || WB_BRIEF_DEFAULT();
  const ta = (k, label, rows, ph) => `<label class="bb-f wb-wide">${label}<textarea class="filter" data-k="${k}" rows="${rows}" placeholder="${esc(ph || "")}">${esc(B[k] || "")}</textarea></label>`;
  const inp = (k, label, ph) => `<label class="bb-f">${label}<input class="filter" data-k="${k}" value="${esc(B[k] || "")}" placeholder="${esc(ph || "")}"></label>`;
  const kacN = WB.products.filter(p => p.method === "kac").length, evN = WB.products.filter(p => p.method === "evidence").length;
  view().innerHTML = toolPage("abrief", `<div class="wb-bgrid">
    <section class="panel wb-form">
      <div class="tm-head"><div class="tm-sec">Format</div><div class="chips"><button class="chip ${B.format === "int423" ? "on" : ""}" data-fmt="int423">INT 423 (Brian's checklist)</button><button class="chip ${B.format === "icd" ? "on" : ""}" data-fmt="icd">ICD 203 / 206</button></div></div>
      <div class="tm-sec">Pull in your work</div>
      <div class="tm-bar"><button class="act sm" id="wbEvS" type="button" ${evN ? "" : "disabled"} title="Add each distinct source from evidence-table products">From evidence tables (${evN})</button><button class="act sm" id="wbKacB" type="button" ${kacN ? "" : "disabled"} title="Add assumptions, and unsupported ones as sources to find">From assumption checks (${kacN})</button></div>
      <div class="tm-bar">${Object.entries(IMP_BRIEF).map(([k, v]) => `<button class="act sm" data-bimp="${k}" type="button">Import ${esc(v.title)}</button>`).join("")}</div>
      <div class="tm-sec">Header</div>
      ${inp("title", "Title", "states the main judgment")}${inp("hypothesis", "Hypothesis", "H0 vs. H1")}${inp("author", "Author")}${inp("date", "Date")}${inp("customer", "Customer")}
      ${ta("purpose", "Purpose", 2)}${ta("kiqs", "KIQs", 3, "one per line")}
      <div class="tm-sec">Key judgments</div>
      <div id="wbJ"></div><button class="act sm" id="wbAddJ" type="button">Add a judgment</button>
      <div class="tm-sec">Analysis</div>
      ${ta("assumptions", "Assumptions", 3, "one per line")}${ta("alternatives", "Alternatives", 3, "competing hypotheses and how the evidence weighs on them")}${ta("implications", "Implications", 2)}${ta("gaps", "Gaps", 3, "one per line: what is unknown, and what collection would fill it")}${ta("summary", "Source summary", 3, "strengths and weaknesses of the source base, the most important sources, corroboration and conflicts (ICD 206)")}
      <div class="tm-sec">Sources (numbered as cited: [1], [2]…)</div>
      <div id="wbS"></div><button class="act sm" id="wbAddS" type="button">Add a source</button>
      <div class="tm-sec">Products to include as figures</div>
      <div class="wb-pick">${WB.products.map(p => `<label><input type="checkbox" data-p="${esc(p.id)}" ${B.products.includes(p.id) ? "checked" : ""}> ${esc(p.title)} <span class="dim small">${esc(p.methodName)}</span></label>`).join("") || `<span class="dim small">No products yet: make them in the instruments.</span>`}</div>
    </section>
    <section class="panel wb-side">
      <div class="tm-bar"><button class="act primary" id="wbBPrint" type="button">Print / PDF</button><button class="act" id="wbBOut" type="button">Save to outbox</button><button class="act sm" id="wbBNew" type="button">Start a new brief</button></div>
      <div id="wbMsg" class="bb-msg"></div>
      <div class="tm-sec">Checks</div><ul id="wbChecks" class="wb-checks"></ul>
      <div class="tm-sec">Preview</div><div id="wbPrev" class="wb-doc"></div>
      ${B.format === "int423" ? `<div class="tm-sec">Brian's Advanced Targeting Analytic Checklist</div><div id="wbList" class="wb-list"></div>` : ""}
    </section></div>`, { before: `<p class="small"><a class="act sm" href="#/workbench/method">${icon("left", 14)} Back to the instruments</a></p>` });
  const upd = () => { wbSave(); wbBriefPreview(); };
  $$("[data-k]").forEach(e => e.addEventListener("input", () => { B[e.dataset.k] = e.value; upd(); }));
  $$("[data-fmt]").forEach(b => b.addEventListener("click", () => { B.format = b.dataset.fmt; wbSave(); wbBrief(); }));
  $$("[data-p]").forEach(c => c.addEventListener("change", () => { B.products = c.checked ? [...B.products, c.dataset.p] : B.products.filter(x => x !== c.dataset.p); upd(); }));
  $$("[data-bimp]").forEach(b => b.addEventListener("click", () => wbBriefImport(b.dataset.bimp)));
  $("#wbAddJ").addEventListener("click", () => { B.judgments.push({ text: "", conf: "medium", bullets: "" }); wbSave(); wbJList(); upd(); });
  $("#wbAddS").addEventListener("click", () => { B.sources.push({ originator: "", id: "", title: "", date: "", int: "", descriptor: "" }); wbSave(); wbSList(); upd(); });
  $("#wbEvS").addEventListener("click", () => {
    const have = new Set(B.sources.map(s => norm(s.title || s.id))); let n = 0;
    WB.products.filter(p => p.method === "evidence").forEach(p => p.data.forEach(r => { const t = String(r[2] || "").trim(); if (t && !have.has(norm(t))) { have.add(norm(t)); n++; B.sources.push({ originator: "", id: "", title: t, date: "", int: r[3] || "", descriptor: r[5] ? `rated ${r[5]}` : "" }); } }));
    B.sources = B.sources.filter((s, i) => i === 0 || Object.values(s).some(v => String(v).trim())); wbSave(); wbSList(); upd(); wbMsg(n ? `Added ${n} source${n === 1 ? "" : "s"}.` : "Every source in the evidence tables is already listed.");
  });
  $("#wbKacB").addEventListener("click", () => {
    const ks = WB.products.filter(p => p.method === "kac" && p.extra), have = new Set(wbLines(B.assumptions).map(norm)), gaps = new Set(wbLines(B.gaps).map(norm)); let a = 0, g = 0;
    ks.forEach(p => { p.extra.assumptions.forEach(([t, r]) => { const line = `${t}${r ? ` (${r})` : ""}`; if (!have.has(norm(line)) && !have.has(norm(t))) { have.add(norm(line)); B.assumptions = [B.assumptions, line].filter(x => String(x).trim()).join("\n"); a++; } });
      p.extra.unsupported.forEach(t => { const line = `Find a source for the assumption: ${t}`; if (!gaps.has(norm(line))) { gaps.add(norm(line)); B.gaps = [B.gaps, line].filter(x => String(x).trim()).join("\n"); g++; } }); });
    wbSave(); wbBrief(); wbMsg(`Added ${a} assumption${a === 1 ? "" : "s"} and ${g} source${g === 1 ? "" : "s"} to find (under Gaps).`);
  });
  $("#wbBPrint").addEventListener("click", () => { if (wbBriefGate("print")) printWith("print-outline wb-print", "size: letter; margin: 0.7in;", wbBriefHtml()); });
  $("#wbBOut").addEventListener("click", () => { if (wbBriefGate("save")) wbBriefOutbox(); });
  $("#wbBNew").addEventListener("click", () => { if (!confirm("Start a new brief? The current one is cleared from this browser.")) return; WB.brief = WB_BRIEF_DEFAULT(); wbSave(); wbBrief(); });
  wbJList(); wbSList(); wbBriefPreview();
  if ($("#wbList")) {
    let n = 0;
    $("#wbList").innerHTML = WB_CHECKLIST.map(([g, items], gi) => `<div class="wb-lg"><b>${gi} · ${esc(g)}</b>${items.map(([t, ref]) => { n++; return `<label><input type="checkbox" data-c="${n}" ${B.checks[n] ? "checked" : ""}> <span>${n}. ${esc(t)} <span class="dim small">${esc(ref)}</span></span></label>`; }).join("")}</div>`).join("");
    $$("[data-c]").forEach(c => c.addEventListener("change", () => { B.checks[c.dataset.c] = c.checked; wbSave(); }));
  }
}
// the checks run again before export; problems marked ✖ need a yes to go ahead
function wbBriefGate(what) {
  const bad = wbBriefChecks().filter(c => c[0] === "bad"); wbBriefPreview();
  if (!bad.length) return true;
  return confirm(`The checks found ${bad.length} problem${bad.length === 1 ? "" : "s"}:\n\n${bad.map(c => "• " + c[1]).join("\n")}\n\n${what === "print" ? "Print" : "Save"} anyway?`);
}
function wbBriefImport(k) {
  const B = WB.brief, spec = IMP_BRIEF[k];
  const done = msg => { wbSave(); wbBrief(); wbMsg(msg + " The file is used for this brief only and is not a vault source."); };
  const conf = t => { const m = String(t).match(/\b(high|medium|moderate|low)\b/i); return m ? (norm(m[1]) === "moderate" ? "medium" : norm(m[1])) : "medium"; };
  if (spec.mode === "lines") return impOpen({ title: `Analytic brief: ${spec.title}`, lines: true, onApply: (lines, replace) => { B[spec.field] = [replace ? "" : B[spec.field], ...lines].filter(x => String(x).trim()).join("\n"); done(`${lines.length} line${lines.length === 1 ? "" : "s"} added to ${spec.title}.`); } });
  if (spec.mode === "fields") {
    const keys = { Title: "title", Hypothesis: "hypothesis", Author: "author", Date: "date", Customer: "customer", Purpose: "purpose", Alternatives: "alternatives", Implications: "implications", "Source summary": "summary" };
    return impOpen({ title: `Analytic brief: ${spec.title}`, names: spec.fields, onApply: vals => { spec.fields.forEach((n, i) => { if (String(vals[i] || "").trim()) B[keys[n]] = vals[i]; }); done("Fields filled from the file."); } });
  }
  if (k === "judgments") return impOpen({ title: "Analytic brief: key judgments", fields: spec.fields, onApply: (rows, replace) => { const js = rows.map(r => ({ text: r[0], conf: conf(r[1] || r[0]), bullets: String(r[2] || "").split(/\s*(?:·|•|;|\n)\s*/).filter(Boolean).join("\n") })); B.judgments = (replace ? [] : B.judgments.filter(j => j.text.trim())).concat(js); if (!B.judgments.length) B.judgments = [{ text: "", conf: "medium", bullets: "" }]; done(`${js.length} judgment${js.length === 1 ? "" : "s"} added.`); } });
  if (k === "sources") return impOpen({ title: "Analytic brief: sources", fields: spec.fields, onApply: (rows, replace) => { const ss = rows.map(r => ({ originator: r[0] || "", id: r[1] || "", title: r[2] || "", date: r[3] || "", int: r[4] || "", descriptor: r[5] || "" })); const seen = new Set(); B.sources = (replace ? [] : B.sources.filter(s => Object.values(s).some(v => String(v).trim()))).concat(ss).filter(s => { const key = norm(s.id + "|" + s.title); if (seen.has(key)) return false; seen.add(key); return true; }); done(`${ss.length} source${ss.length === 1 ? "" : "s"} read (duplicates merged).`); } });
}
function wbJList() {
  const B = WB.brief;
  $("#wbJ").innerHTML = B.judgments.map((j, i) => `<div class="wb-j"><div class="bb-row"><b>KJ ${i + 1}</b><select class="filter sel" data-jc="${i}">${["high", "medium", "low"].map(c => `<option ${j.conf === c ? "selected" : ""}>${c}</option>`).join("")}</select><button class="mini" data-jd="${i}" title="Remove">×</button></div>
    <textarea class="filter" data-jt="${i}" rows="2" placeholder="We assess with ${esc(j.conf)} confidence that …">${esc(j.text)}</textarea>
    <textarea class="filter" data-jb="${i}" rows="3" placeholder="Supporting bullets, one per line, each with its source numbers, e.g. [1, 3]">${esc(j.bullets)}</textarea></div>`).join("");
  const upd = () => { wbSave(); wbBriefPreview(); };
  $$("[data-jc]").forEach(e => e.addEventListener("change", () => { B.judgments[+e.dataset.jc].conf = e.value; upd(); }));
  $$("[data-jt]").forEach(e => e.addEventListener("input", () => { B.judgments[+e.dataset.jt].text = e.value; upd(); }));
  $$("[data-jb]").forEach(e => e.addEventListener("input", () => { B.judgments[+e.dataset.jb].bullets = e.value; upd(); }));
  $$("[data-jd]").forEach(e => e.addEventListener("click", () => { B.judgments.splice(+e.dataset.jd, 1); wbSave(); wbJList(); wbBriefPreview(); }));
}
function wbSList() {
  const B = WB.brief, f = ["originator", "id", "title", "date", "int", "descriptor"], ph = { originator: "Originator", id: "Unique ID", title: "Title", date: "Date", int: "INT", descriptor: "Descriptor: access and reliability" };
  $("#wbS").innerHTML = B.sources.map((s, i) => `<div class="wb-src"><b>[${i + 1}]</b>${f.map(k => `<input class="filter" data-s="${i}" data-sf="${k}" value="${esc(s[k] || "")}" placeholder="${ph[k]}">`).join("")}<button class="mini" data-sd="${i}" title="Remove">×</button></div>`).join("");
  $$("[data-s]").forEach(e => e.addEventListener("input", () => { B.sources[+e.dataset.s][e.dataset.sf] = e.value; wbSave(); wbBriefPreview(); }));
  $$("[data-sd]").forEach(e => e.addEventListener("click", () => { B.sources.splice(+e.dataset.sd, 1); wbSave(); wbSList(); wbBriefPreview(); }));
}
const wbLines = t => String(t || "").split(/\n/).map(x => x.trim()).filter(Boolean);
function wbBriefChecks() {
  const B = WB.brief, out = [];
  const cites = t => (String(t).match(/\[(\d+(?:\s*[,–-]\s*\d+)*)\]/g) || []).flatMap(m => m.slice(1, -1).split(/\s*,\s*/).flatMap(x => { const r = x.split(/[–-]/).map(Number); return r.length === 2 ? Array.from({ length: r[1] - r[0] + 1 }, (_, i) => r[0] + i) : [r[0]]; }));
  const CONF = /\b(high|medium|moderate|low)[- ]confidence\b|\bconfidence (is |level (is )?)?(high|medium|moderate|low)\b/i;
  if (!B.title.trim()) out.push(["warn", "No title. The title should state the main judgment."]);
  B.judgments.forEach((j, i) => {
    if (!j.text.trim()) { out.push(["warn", `KJ ${i + 1} is empty.`]); return; }
    if (!CONF.test(j.text)) out.push(["bad", `KJ ${i + 1} is not labeled with its confidence in words (“We assess with ${j.conf} confidence that …”).`]);
    if (!/\bwe (assess|judge|estimate)\b/i.test(j.text)) out.push(["warn", `KJ ${i + 1} does not say “we assess”: a judgment should read as one.`]);
    if (!wbLines(j.bullets).length) out.push(["warn", `KJ ${i + 1} has no supporting bullet (checklist item 20).`]);
    wbLines(j.bullets).forEach((b, k) => { if (!cites(b).length) out.push(["warn", `KJ ${i + 1}, bullet ${k + 1} cites no source number.`]); });
  });
  // language (schema 10, ICD 203): never a confidence level and a likelihood term in one sentence, anywhere
  const fields = [["title", "the title"], ["purpose", "Purpose"], ["assumptions", "Assumptions"], ["alternatives", "Alternatives"], ["implications", "Implications"], ["gaps", "Gaps"], ["summary", "Source summary"]];
  const texts = [...B.judgments.flatMap((j, i) => [[j.text, `KJ ${i + 1}`], [j.bullets, `KJ ${i + 1}'s bullets`]]), ...fields.map(([k, l]) => [B[k], l])];
  texts.forEach(([t, where]) => wbLines(t).flatMap(sentences).forEach(s => {
    if (/\bconfiden(ce|t)\b/i.test(s) && LIKELY_WORDS.test(s)) out.push(["bad", `${where}: a confidence level and a likelihood term in one sentence (“${s.slice(0, 80)}${s.length > 80 ? "…" : ""}”). Split it (schema 10).`]);
  }));
  // judgments outside the key judgments must be labeled too
  [...fields.filter(([k]) => k !== "title").map(([k, l]) => [B[k], l])].forEach(([t, where]) => wbLines(t).flatMap(sentences).forEach(s => {
    if (/\bwe (assess|judge|estimate)\b/i.test(s) && !CONF.test(s)) out.push(["bad", `${where}: a judgment with no confidence level (“${s.slice(0, 70)}…”).`]);
  }));
  const used = new Set(B.judgments.flatMap(j => cites(j.bullets + " " + j.text)));
  used.forEach(n => { if (!B.sources[n - 1] || !Object.values(B.sources[n - 1]).some(v => String(v).trim())) out.push(["bad", `Source [${n}] is cited but not listed.`]); });
  B.sources.forEach((s, i) => { if (!Object.values(s).some(v => String(v).trim())) return; if (!used.has(i + 1)) out.push(["warn", `Source [${i + 1}] is listed but never cited.`]); if (!s.descriptor.trim()) out.push(["warn", `Source [${i + 1}] has no descriptor (access and reliability; ICD 206).`]); });
  // footnotes carried over: every source an included product cites is in the source list
  const listed = B.sources.map(s => norm([s.title, s.id, s.originator].join(" ")));
  const prods = WB.products.filter(p => B.products.includes(p.id));
  const missing = new Set();
  prods.forEach(p => { const col = { evidence: 2, timeline: 2 }[p.method]; if (col == null || !Array.isArray(p.data)) return; p.data.forEach(r => { const t = String(r[col] || "").trim(); if (t && !listed.some(l => l.includes(norm(t.split(",")[0])))) missing.add(t.split(",")[0]); }); });
  if (missing.size) out.push(["bad", `Not carried into the source list: ${[...missing].slice(0, 6).join("; ")}${missing.size > 6 ? ` and ${missing.size - 6} more` : ""}. Press From evidence tables, or add them.`]);
  prods.filter(p => p.method === "kac" && p.extra && p.extra.unsupported.length).forEach(p => { const g = norm(B.gaps); p.extra.unsupported.forEach(t => { if (!g.includes(norm(t).slice(0, 40))) out.push(["warn", `“${p.title}”: the unsupported assumption “${t.slice(0, 60)}” is not under Gaps. Press From assumption checks.`]); }); });
  prods.filter(p => p.method === "chart" && p.block).forEach(p => out.push(["bad", `The chart “${p.title}” has no source line.`]));
  if (!wbLines(B.assumptions).length) out.push(["warn", "No assumptions stated (checklist item 13)."]);
  if (!B.alternatives.trim()) out.push(["warn", "No alternatives considered (checklist item 17)."]);
  if (!B.summary.trim()) out.push(["warn", "No source summary statement (ICD 206)."]);
  if (!wbLines(B.gaps).length) out.push(["warn", "No gaps listed (checklist item 8)."]);
  return out;
}
function wbBriefHtml() {
  const B = WB.brief, prods = WB.products.filter(p => B.products.includes(p.id));
  const kj = B.judgments.filter(j => j.text.trim()).map((j, i) => `<div class="kj"><p><b>KJ ${i + 1}.</b> ${esc(j.text)}</p>${wbLines(j.bullets).length ? `<ul>${wbLines(j.bullets).map(b => `<li>${esc(b)}</li>`).join("")}</ul>` : ""}</div>`).join("");
  const list = (t, h) => wbLines(t).length ? `<h2>${h}</h2><ul>${wbLines(t).map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : "";
  const para = (t, h) => String(t || "").trim() ? `<h2>${h}</h2>${String(t).split(/\n\s*\n/).map(x => `<p>${esc(x)}</p>`).join("")}` : "";
  const src = B.sources.map((s, i) => Object.values(s).some(v => String(v).trim()) ? `<li value="${i + 1}">${esc([s.originator, s.id, s.title, s.date].filter(x => String(x).trim()).join(", "))}${s.int ? ` (${esc(s.int)})` : ""}${s.descriptor ? `. <i>${esc(s.descriptor)}</i>` : ""}</li>` : "").join("");
  const figs = prods.map((p, i) => `<div class="fig">${p.svg}<p class="cap"><b>Figure ${i + 1}.</b> ${esc(p.title)} (${esc(p.methodName)}).${p.summary ? " " + p.summary.replace(/<[^>]+>/g, "") : ""}${p.notes ? " " + esc(p.notes) : ""}</p>${p.method === "evidence" || p.method === "source" ? p.table : ""}</div>`).join("");
  const head = `<h1>${esc(B.title || "Untitled assessment")}</h1><p class="o-meta">${[B.author, B.date, B.customer ? "For " + B.customer : ""].filter(Boolean).map(esc).join(" · ")}</p>${B.hypothesis ? `<p><b>Hypothesis:</b> ${esc(B.hypothesis)}</p>` : ""}`;
  if (B.format === "icd") return head + `<h2>Key judgments</h2>${kj}${para(B.purpose, "Scope")}${figs ? `<h2>Discussion</h2>${figs}` : ""}${list(B.assumptions, "Key assumptions")}${para(B.alternatives, "Alternatives")}${para(B.implications, "Implications")}${list(B.gaps, "Gaps")}${para(B.summary, "Source summary statement")}${src ? `<h2>Sources</h2><ol>${src}</ol>` : ""}`;
  return head + `<h2>Critical thinking table</h2><table class="o-tab"><tbody>${[["Purpose", esc(B.purpose)], ["KIQs", wbLines(B.kiqs).map(esc).join("<br>")], ["Assumptions", wbLines(B.assumptions).map(esc).join("<br>")]].map(([k, v]) => `<tr><th>${k}</th><td>${v || "—"}</td></tr>`).join("")}</tbody></table>
    <h2>BLUF and key judgments</h2>${kj}${figs ? `<h2>Evidence and analysis</h2>${figs}` : ""}${para(B.alternatives, "Alternatives (H0 / H1)")}${para(B.implications, "Implications")}${list(B.gaps, "Gaps")}${para(B.summary, "Source summary")}${src ? `<h2>Sources</h2><ol>${src}</ol>` : ""}`;
}
function wbBriefPreview() {
  const c = wbBriefChecks();
  $("#wbChecks").innerHTML = c.length ? c.map(([k, t]) => `<li class="${k}">${k === "bad" ? icon("xc", 14) : icon("alert", 14)} ${esc(t)}</li>`).join("") : `<li class="ok">${icon("check", 14)} No problems found by the automatic checks.</li>`;
  $("#wbPrev").innerHTML = wbBriefHtml();
}
async function wbBriefOutbox() {
  const B = WB.brief, today = localDate(), base = ("Analytic Brief - " + (B.title || "Untitled")).replace(/[^A-Za-z0-9 ._()-]+/g, "").slice(0, 100);
  const prods = WB.products.filter(p => B.products.includes(p.id));
  const rels = ["is_a", "part_of", "example_of", "supports", "contradicts", "uses", "precedes", "defined_in", "contrasts_with", "applies_to"];
  const methods = [...new Set(prods.map(p => p.page).filter(Boolean))];
  const kj = B.judgments.filter(j => j.text.trim()).map((j, i) => `**KJ ${i + 1}.** ${j.text}\n\n${wbLines(j.bullets).map(b => `- ${b}`).join("\n")}`).join("\n\n");
  const md = `---\ntype: output\ntitle: ${JSON.stringify(base)}\naliases: []\nstatus: draft\ncourses: []\nsources: []\ncreated: ${today}\nupdated: ${today}\nverified_on:\nquestion: ${JSON.stringify(B.hypothesis || "")}\nasked_on: ${today}\noutput_format: ${JSON.stringify(B.format === "icd" ? "analytic brief (ICD 203/206)" : "analytic brief (INT 423)")}\nconfidence: ${B.judgments[0] ? B.judgments[0].conf : ""}\n${rels.map(r => r === "uses" && methods.length ? `uses:\n${methods.map(m => `  - "[[${m}]]"`).join("\n")}` : `${r}: []`).join("\n")}\n---\n# ${B.title || "Untitled assessment"}\n\n> Analytic brief built in the REACH Analysis Workbench on ${today} by ${B.author || "Brian"}. The judgments are the author's. Bracketed numbers cite the source list at the end, not wiki source notes.\n\n${B.hypothesis ? `**Hypothesis:** ${B.hypothesis}\n\n` : ""}## Purpose\n\n${B.purpose || "-"}\n\n## KIQs\n\n${wbLines(B.kiqs).map(x => `- ${x}`).join("\n") || "-"}\n\n## Key judgments\n\n${kj || "-"}\n\n## Key assumptions\n\n${wbLines(B.assumptions).map(x => `> [!assumption]\n> ${x}`).join("\n\n") || "-"}\n\n## Alternatives\n\n${B.alternatives || "-"}\n\n## Implications\n\n${B.implications || "-"}\n\n## Gaps\n\n${wbLines(B.gaps).map(x => `- ${x}`).join("\n") || "-"}\n\n## Products\n\n${prods.map((p, i) => `### Figure ${i + 1}. ${p.title} (${p.methodName})\n\n${p.md}\n\n${p.notes ? "Notes: " + p.notes : ""}`).join("\n\n") || "-"}\n\n## Source summary statement\n\n${B.summary || "-"}\n\n## Sources\n\n${B.sources.map((s, i) => Object.values(s).some(v => String(v).trim()) ? `${i + 1}. ${[s.originator, s.id, s.title, s.date].filter(x => String(x).trim()).join(", ")}${s.int ? ` (${s.int})` : ""}${s.descriptor ? `. ${s.descriptor}` : ""}` : "").filter(Boolean).join("\n") || "-"}\n\n## Checklist\n\n${(() => { let n = 0; return WB_CHECKLIST.map(([g, items]) => `**${g}**\n\n` + items.map(([t]) => { n++; return `- [${B.checks[n] ? "x" : " "}] ${n}. ${t}`; }).join("\n")).join("\n\n"); })()}\n`;
  const files = [{ name: base + ".md", text: md }, { name: base + " - data.json", text: JSON.stringify({ brief: B, products: prods }, null, 2) }];
  prods.forEach((p, i) => { if (!p.svg) return; const d = document.createElement("div"); d.innerHTML = p.svg; files.push({ name: `${base} - figure ${i + 1}.svg`, text: wbStandaloneSvg(d.firstElementChild) }); });
  wbMsg("Saving to the outbox…");
  try { const r = await fetch("/api/outbox", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ folder: base, files }) }); const j = await r.json(); if (!r.ok) throw new Error(j.error || r.status); wbMsg(`Saved to ${j.saved}.`); }
  catch (err) { wbMsg("Could not save: " + err.message, true); }
}

// ------------------------------------------------------------------ importer
// One importer for every workbench method and every section of the analytic brief (Brian, 2026-11-19).
// Reads Excel, CSV/TSV, Word (.docx), Markdown, plain text and JSON; finds every table in the file (skipping title
// rows, splitting tables that sit side by side); guesses which column fits which field; and shows a preview where
// Brian moves columns between fields, picks a cleanup for each, changes the layout, then adds the rows.
// Files are read in the browser for this use only; nothing is stored in the vault.

const MARK_RE = /^(●|•|◉|✓|✔|x|X|yes|y|true|1)$/i;
const IMP_FIELDS = {   // target fields per workbench method: synonyms and the kind of value
  evidence: [{ k: "ID", syn: ["item", "id", "no", "no.", "#", "number", "e#", "ref", "fact no"], req: false }, { k: "Fact", syn: ["evidence statement", "fact", "evidence", "statement", "snippet", "snippets", "text", "description", "what", "summary"], type: "long", req: true }, { k: "Source", syn: ["source", "report", "reference", "src", "origin", "source id", "report id"] }, { k: "INT", syn: ["int", "int type", "discipline", "collection", "type", "intel type"] }, { k: "KIQ", syn: ["kiq", "question", "category", "who", "what", "how", "where", "when", "why", "motive", "opportunity", "means"], type: "marks" }, { k: "Rating", syn: ["rating", "reliability", "credibility", "admiralty", "grade"] }],
  sna: [{ k: "From", syn: ["from", "from selector", "caller", "source", "actor a", "entity a", "node 1", "node a", "a"], req: true }, { k: "To", syn: ["to", "to selector", "callee", "target", "actor b", "entity b", "node 2", "node b", "b"], req: true }, { k: "Weight", syn: ["weight", "count", "calls", "duration", "duration (min)", "strength", "value", "minutes"], type: "number" }],
  link: [{ k: "Entity A", syn: ["entity a", "from", "from selector", "subject", "actor", "source", "node a"], req: true }, { k: "Relationship", syn: ["relationship", "relation", "link", "link type", "type", "analyst comment", "comment", "how"] }, { k: "Entity B", syn: ["entity b", "to", "to selector", "object", "target", "node b"], req: true }],
  timeline: [{ k: "Date", syn: ["date", "date-time group", "dtg", "date time", "datetime", "time", "when", "date, source"], type: "date", req: true }, { k: "Event", syn: ["event", "what", "evidence statement", "snippet", "snippets", "description", "statement", "comment", "analyst comment", "fact"], type: "long", req: true }, { k: "Source", syn: ["source", "report", "reference", "from selector", "date, source"] }],
  source: [{ k: "Source", syn: ["source", "name", "person", "asset", "source person"], req: true }, ...["Competence", "Veracity", "Objectivity", "Sensitivity"].flatMap(a => [{ k: a + " +", syn: [a.toLowerCase() + " +", a.toLowerCase() + " favor", a.toLowerCase() + " yes", a.toLowerCase().slice(0, 4) + "+"], type: "number", req: a === "Competence" || a === "Veracity" }, { k: a + " −", syn: [a.toLowerCase() + " -", a.toLowerCase() + " −", a.toLowerCase() + " disfavor", a.toLowerCase() + " no", a.toLowerCase().slice(0, 4) + "-"], type: "number" }])],
  ach: [{ k: "Evidence", syn: ["evidence", "item", "fact", "evidence statement", "report", "argument", "assumption"], type: "long", req: true }, { k: "Credibility", syn: ["credibility", "reliability", "rating", "cred"] }, { k: "D&D potential", syn: ["d&d potential", "d&d", "deception potential", "deception", "dd"] }, ...[1, 2, 3, 4, 5].map(i => ({ k: "H" + i, syn: ["h" + i, "hypothesis " + i, "hyp " + i] }))],
  dmatrix: [{ k: "Element", syn: ["element", "item", "action", "activity", "what", "description"], type: "long", req: true }, { k: "Reveal or conceal", syn: ["reveal or conceal", "reveal/conceal", "control", "information controlled", "reveal", "conceal"], req: true }, { k: "True or false", syn: ["true or false", "true/false", "epistemology", "truth", "true", "false"], req: true }, { k: "Channel", syn: ["channel", "means", "conduit", "int", "sensor"] }, { k: "Hypothesis", syn: ["hypothesis", "ach hypothesis", "supports hypothesis"] }],
  kac: [{ k: "Assumption", syn: ["assumption", "key assumption", "premise", "statement"], type: "long", req: true }, { k: "Rating", syn: ["rating", "status", "assessment", "supported"] }, { k: "Why it must be true", syn: ["why it must be true", "why", "basis", "support", "reason"], type: "long" }, { k: "What would prove it wrong", syn: ["what would prove it wrong", "indicator", "disproof", "would change", "test"], type: "long" }, { k: "Effect on the judgment", syn: ["effect on the judgment", "effect", "impact", "if wrong"], type: "long" }],
  chart: [{ k: "Label", syn: ["label", "category", "name", "selector", "identity", "item", "x"], req: true }, { k: "Value", syn: ["value", "count", "total", "number", "amount", "total appearances", "appearances", "total minutes", "y"], type: "number", req: true }, { k: "Series", syn: ["series", "group", "type", "kind"] }],
};
const IMP_BRIEF = {
  kiqs: { title: "KIQs", mode: "lines", field: "kiqs" },
  assumptions: { title: "Assumptions", mode: "lines", field: "assumptions" },
  gaps: { title: "Gaps", mode: "lines", field: "gaps" },
  judgments: { title: "Key judgments", mode: "rows", fields: [{ k: "Judgment", syn: ["judgment", "key judgment", "kj", "assessment", "bluf", "statement"], type: "long", req: true }, { k: "Confidence", syn: ["confidence", "level"] }, { k: "Bullets", syn: ["bullets", "support", "supporting", "evidence", "basis"], type: "long" }] },
  sources: { title: "Sources", mode: "rows", fields: [{ k: "Originator", syn: ["originator", "author", "agency", "producer", "owner"] }, { k: "ID", syn: ["id", "unique id", "identifier", "report id", "source", "report", "src"] , req: true }, { k: "Title", syn: ["title", "name", "document"] }, { k: "Date", syn: ["date", "dtg", "date, source"], type: "date" }, { k: "INT", syn: ["int", "int type", "discipline", "type"] }, { k: "Descriptor", syn: ["descriptor", "description", "access", "reliability", "source description", "rating"] }] },
  header: { title: "Header and analysis", mode: "fields", fields: ["Title", "Hypothesis", "Author", "Date", "Customer", "Purpose", "Alternatives", "Implications", "Source summary"] },
};

// ---- reading files into tables
async function impRead(file) {
  const name = file.name || "pasted text", ext = (name.match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase() || "txt";
  if (["xlsx", "xls", "xlsm", "ods"].includes(ext)) {
    await loadSheet();
    const wb = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: false });
    return wb.SheetNames.flatMap(sn => impBlocks(XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: false, defval: "" }).map(r => r.map(c => String(c).trim())), sn));
  }
  if (ext === "docx") {
    if (!window.mammoth) throw new Error("Word reader missing");
    const html = (await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() })).value;
    return impFromHtml(html, name);
  }
  const text = await file.text();
  if (ext === "json") return impFromJson(text, name);
  if (ext === "md" || ext === "markdown") return impFromMarkdown(text, name);
  return impFromText(text, name);
}
function impFromHtml(html, name) {
  const d = document.createElement("div"); d.innerHTML = html;
  const out = [];
  $$("table", d).forEach((t, i) => { const grid = $$("tr", t).map(tr => Array.from(tr.children).map(td => td.textContent.replace(/\s+/g, " ").trim())); out.push(...impBlocks(grid, `table ${i + 1}`)); });
  $$("ul, ol", d).forEach((l, i) => { if (l.closest("table") || l.parentElement.closest("ul,ol")) return; const items = Array.from(l.children).map(li => li.textContent.replace(/\s+/g, " ").trim()).filter(Boolean); if (items.length) out.push({ name: `list ${i + 1}`, caption: "", head: ["Text"], rows: items.map(x => [x]), list: true }); });
  const paras = $$("p, h1, h2, h3, h4", d).filter(p => !p.closest("table, ul, ol")).map(p => p.textContent.replace(/\s+/g, " ").trim()).filter(Boolean);
  if (paras.length) out.push({ name: "paragraphs", caption: "", head: ["Text"], rows: paras.map(x => [x]), list: true });
  out.forEach(t => t.file = name);
  return out;
}
function impFromJson(text, name) {
  const j = JSON.parse(text), arr = Array.isArray(j) ? j : (Object.values(j).find(Array.isArray) || [j]);
  if (!arr.length) return [];
  if (Array.isArray(arr[0])) return impBlocks(arr.map(r => r.map(String)), name);
  const head = [...new Set(arr.flatMap(o => Object.keys(o || {})))];
  return [{ name, caption: "", head, rows: arr.map(o => head.map(h => o && o[h] != null ? (typeof o[h] === "object" ? JSON.stringify(o[h]) : String(o[h])) : "")), file: name }];
}
function impFromMarkdown(text, name) {
  const lines = text.split(/\r?\n/), out = [];
  let tbl = [], list = [];
  const flushT = () => { if (tbl.length >= 2) out.push(...impBlocks(tbl.filter(r => !r.every(c => /^:?-{2,}:?$/.test(c))), `table ${out.length + 1}`)); tbl = []; };
  const flushL = () => { if (list.length) out.push({ name: `list ${out.length + 1}`, caption: "", head: ["Text"], rows: list.map(x => [x]), list: true }); list = []; };
  lines.forEach(l => {
    if (/^\s*\|.*\|\s*$/.test(l)) { flushL(); tbl.push(l.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, "|"))); return; }
    flushT();
    const m = l.match(/^\s*(?:[-*+]|\d+[.)])\s+(.*)$/);
    if (m) list.push(m[1].replace(/\*\*/g, "").trim()); else { flushL(); }
  });
  flushT(); flushL();
  const paras = text.split(/\n\s*\n/).map(p => p.replace(/^#+\s*/gm, "").replace(/\s+/g, " ").trim()).filter(p => p && !/^\|/.test(p) && !/^[-*+]\s/.test(p));
  if (paras.length) out.push({ name: "paragraphs", caption: "", head: ["Text"], rows: paras.map(x => [x]), list: true });
  out.forEach(t => t.file = name);
  return out;
}
function impFromText(text, name) {
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (!lines.length) return [];
  const tabs = lines.filter(l => l.includes("\t")).length, commas = lines.filter(l => l.includes(",")).length;
  if (tabs >= lines.length * .6 || commas >= lines.length * .8) { const sep = tabs >= lines.length * .6 ? "\t" : ","; return impBlocks(lines.map(l => impSplit(l, sep)), name); }
  return [{ name, caption: "", head: ["Text"], rows: lines.map(l => [l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").trim()]), list: true, file: name }];
}
function impSplit(l, sep) { const out = []; let cur = "", q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (q) { if (ch === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; } else if (ch === '"') q = true; else if (ch === sep) { out.push(cur.trim()); cur = ""; } else cur += ch; } out.push(cur.trim()); return out; }

// split a sheet into tables: by empty columns (tables side by side) and empty rows; title rows become captions
function impBlocks(grid, name) {
  grid = grid.filter(r => r.some(c => String(c).trim()) || true);
  const W = Math.max(0, ...grid.map(r => r.length));
  grid = grid.map(r => Array.from({ length: W }, (_, j) => String(r[j] ?? "").trim()));
  const out = [];
  // row bands separated by empty rows
  const bands = []; let cur = [];
  grid.forEach((r, i) => { if (r.every(c => !c)) { if (cur.length) bands.push(cur); cur = []; } else cur.push(i); });
  if (cur.length) bands.push(cur);
  let caption = "";
  bands.forEach(band => {
    const rows = band.map(i => grid[i]);
    // column groups separated by empty columns within this band
    const used = Array.from({ length: W }, (_, j) => rows.some(r => r[j]));
    const groups = []; let g = [];
    used.forEach((u, j) => { if (u) g.push(j); else if (g.length) { groups.push(g); g = []; } });
    if (g.length) groups.push(g);
    groups.forEach((cols, gi) => {
      const sub = rows.map(r => cols.map(j => r[j]));
      const filled = sub.map(r => r.filter(Boolean).length);
      // a band of one-cell rows is a caption (title or note) unless it is a long list
      if (Math.max(...filled) <= 1 && (cols.length === 1 || sub.length <= 3)) {
        const text = sub.map(r => r.find(Boolean)).join(" ");
        if (sub.length <= 3) { caption = (caption ? caption + " " : "") + text; return; }
        out.push({ name: `${name} · notes`, caption, head: ["Text"], rows: sub.map(r => [r.find(Boolean) || ""]), list: true }); caption = ""; return;
      }
      // header: first of the top rows that is mostly filled with short labels
      let h = 0;
      for (let i = 0; i < Math.min(5, sub.length); i++) {
        const r = sub[i], f = r.filter(Boolean);
        if (f.length >= Math.max(2, cols.length * .5) && f.every(c => c.length < 60) && f.filter(c => !isNaN(+c)).length <= f.length * .3) { h = i; break; }
        if (i === 0 && f.length <= 1) { caption = (caption ? caption + " " : "") + (f[0] || ""); }
      }
      const head = sub[h].map((c, j) => c || `Column ${j + 1}`);
      const body = sub.slice(h + 1).filter(r => r.some(Boolean));
      if (!body.length) return;
      out.push({ name: groups.length > 1 ? `${name} · table ${gi + 1}` : name, caption, head, rows: body });
      caption = "";
    });
  });
  return out;
}

// ---- values
const MON = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11 };
function impDate(s) {
  s = String(s || "").trim(); if (!s) return null;
  const pad = n => String(n).padStart(2, "0"), fmt = (y, m, d, hh, mm) => `${y}-${pad(m + 1)}-${pad(d)}${hh != null ? ` ${pad(hh)}:${pad(mm || 0)}` : ""}`;
  const y4 = y => y < 100 ? 2000 + y : y;
  let m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/))) return { iso: fmt(+m[1], m[2] - 1, +m[3], m[4] != null ? +m[4] : null, +m[5]), len: m[0].length };
  if ((m = s.match(/^(\d{8})(?!\d)/)) && +m[1].slice(0, 4) > 1900) return { iso: fmt(+m[1].slice(0, 4), +m[1].slice(4, 6) - 1, +m[1].slice(6, 8)), len: 8 };
  if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})(?:,?\s+(\d{1,2}):(\d{2}))?/))) return { iso: fmt(y4(+m[3]), m[1] - 1, +m[2], m[4] != null ? +m[4] : null, +m[5]), len: m[0].length };
  if ((m = s.match(/^(\d{1,2})[-\s]([A-Za-z]{3,9})\.?[-\s,]+(\d{2,4})/)) && MON[m[2].toLowerCase().slice(0, 3)] != null) return { iso: fmt(y4(+m[3]), MON[m[2].toLowerCase().slice(0, 3)], +m[1]), len: m[0].length };
  if ((m = s.match(/^([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})/)) && MON[m[1].toLowerCase().slice(0, 3)] != null) return { iso: fmt(+m[3], MON[m[1].toLowerCase().slice(0, 3)], +m[2]), len: m[0].length };
  if ((m = s.match(/^(\d{1,2})(\d{2})(\d{2})Z?\s*([A-Za-z]{3})\s*(\d{2,4})/)) && MON[m[4].toLowerCase()] != null) return { iso: fmt(y4(+m[5]), MON[m[4].toLowerCase()], +m[1], +m[2], +m[3]), len: m[0].length };   // DTG 251200Z SEP 26
  if (/^\d{5}(\.\d+)?$/.test(s) && +s > 20000 && +s < 80000) { const t = new Date(Math.round((+s - 25569) * 864e5)); return { iso: fmt(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()), len: s.length }; }   // Excel serial
  if (/^\d{4}$/.test(s)) return { iso: s, len: 4 };
  return null;
}
const IMP_TX = {
  as: { label: "as is", f: v => v },
  date: { label: "date only", f: v => (impDate(v) || {}).iso || "" },
  afterdate: { label: "text after the date", f: v => { const d = impDate(v); return d ? String(v).slice(d.len).replace(/^[\s,;:–-]+/, "") : v; } },
  w1: { label: "first word", f: v => String(v).split(/\s+/)[0] || "" },
  w2: { label: "first two words", f: v => String(v).split(/\s+/).slice(0, 2).join(" ") },
  after2: { label: "after the first two words", f: v => String(v).split(/\s+/).slice(2).join(" ").replace(/^[\s–-]+/, "") },
  num: { label: "number only", f: v => (String(v).replace(/,/g, "").match(/-?\d+(\.\d+)?/) || [""])[0] },
  marks: { label: "names of marked columns", f: v => v },
};
const isMark = (v, h) => MARK_RE.test(v) || (h && norm(v) === norm(h));
const isMarks = (vals, h) => { const f = vals.filter(Boolean); return f.length > 0 && f.every(v => isMark(v, h)); };

// ---- mapping a table to a method's fields
function impColInfo(t) { return t.head.map((h, j) => { const vals = t.rows.map(r => r[j] || ""), f = vals.filter(Boolean); return { j, h, nh: norm(h).replace(/\s+/g, " "), marks: isMarks(vals, h), date: f.length && f.filter(v => impDate(v)).length >= f.length * .6, num: f.length && f.filter(v => !isNaN(+String(v).replace(/,/g, ""))).length >= f.length * .7, long: f.length && f.reduce((a, v) => a + v.length, 0) / f.length > 30 }; }); }
function impScore(c, fld) {
  let s = 0;
  for (const syn of fld.syn) { const n = norm(syn); if (c.nh === n) s = Math.max(s, 8); else if (new RegExp(`(^|[^a-z])${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z]|$)`).test(c.nh)) s = Math.max(s, 5); }
  if (fld.type === "date" && c.date) s += s ? 2 : 3;
  if (fld.type === "number" && c.num) s += s ? 2 : 0;
  if (fld.type === "long" && c.long) s += s ? 1 : 2;
  if (fld.type === "marks" && c.marks) s += 2;
  if (fld.type !== "number" && c.num && !c.date && s < 8) s -= 1;
  return s;
}
function impAutoMap(t, fields) {
  const cols = impColInfo(t), map = fields.map(() => ({ cols: [], tx: "as" }));
  const taken = new Map();
  const pairs = [];
  fields.forEach((f, i) => cols.forEach(c => { const s = impScore(c, f); if (s >= 3) pairs.push({ i, c, s }); }));
  pairs.sort((a, b) => b.s - a.s);
  pairs.forEach(({ i, c }) => {
    const f = fields[i];
    if (f.type === "marks" && c.marks) { map[i].cols.push(c.j); map[i].tx = "marks"; taken.set(c.j, i); return; }
    if (map[i].cols.length) return;
    if (taken.has(c.j)) {
      const other = fields[taken.get(c.j)];
      // a combined column such as "Date, Source": the date goes to the date field, the rest to the other
      if (other.type === "date" && f.type !== "date" && c.date) { map[i].cols = [c.j]; map[i].tx = "afterdate"; }
      return;
    }
    map[i].cols = [c.j]; taken.set(c.j, i);
    if (f.type === "date" && c.date) map[i].tx = "date";
    if (f.type === "date" && c.date && /,|source|report/.test(c.nh)) map[i].tx = "date";
    if (f.type === "number" && !c.num) map[i].tx = "num";
  });
  const si = fields.findIndex(f => f.k === "Source" || f.k === "ID" && fields.some(g => g.k === "Originator")), li = fields.findIndex(f => f.type === "long");
  if (si >= 0 && li >= 0 && map[li].cols.length === 1) {
    const lc = map[li].cols[0], vals = t.rows.map(r => r[lc] || "").filter(Boolean);
    const idLike = vals.filter(v => /^[A-Za-z][\w.-]*\s+[\w.-]*\d[\w.-]*\b/.test(v)).length >= vals.length * .6;
    const dateOnly = v => { const d = impDate(v); return !String(v).trim() || (d && d.len >= String(v).trim().length - 1); };
    const srcEmpty = !map[si].cols.length || t.rows.every(r => dateOnly(IMP_TX[map[si].tx].f(r[map[si].cols[0]] || "")));
    if (idLike && srcEmpty) { map[si] = { cols: [lc], tx: "w2" }; map[li].tx = "after2"; }
  }
  // a table that is a list of text: put it in the main text field
  if (!map.some(m => m.cols.length) && t.head.length === 1) { const i = Math.max(0, fields.findIndex(f => f.type === "long")); map[i].cols = [0]; }
  const score = map.reduce((a, m, i) => a + (m.cols.length ? (fields[i].req ? 3 : 1) : (fields[i].req ? -3 : 0)), 0);
  return { map, score, ok: fields.every((f, i) => !f.req || map[i].cols.length) };
}
function impLayouts(t, method) {
  const out = [{ k: "rows", label: "rows as they are" }];
  const firstCol = t.rows.map(r => r[0]).filter(Boolean), heads = t.head.slice(1);
  const overlap = heads.filter(h => firstCol.includes(h)).length;
  const bodyOk = t.rows.every(r => r.slice(1).every(v => !v || MARK_RE.test(v) || !isNaN(+v)));
  if (heads.length >= 2 && overlap >= heads.length * .6 && bodyOk) out.push({ k: "matrix", label: "grid of who-to-whom → pairs" });
  const numCols = impColInfo(t).filter(c => c.num && c.j > 0);
  if (numCols.length >= 2) out.push({ k: "wide", label: "each number column becomes a series" });
  return out;
}
function impApplyLayout(t, layout) {
  if (layout === "matrix") return { ...t, head: ["From", "To", "Weight"], rows: t.rows.flatMap(r => t.head.slice(1).map((h, j) => [r[0], h, r[j + 1]]).filter(x => x[2] && x[2] !== "0" && x[0] !== x[1]).map(x => [x[0], x[1], MARK_RE.test(x[2]) && isNaN(+x[2]) ? "1" : x[2]])) };
  if (layout === "wide") { const info = impColInfo(t); const lab = info.find(c => !c.num) || info[0]; const nums = info.filter(c => c.num && c !== lab); return { ...t, head: ["Label", "Value", "Series"], rows: t.rows.flatMap(r => nums.map(c => [r[lab.j], r[c.j], c.h]).filter(x => x[1] !== "")) }; }
  return t;
}
function impOutput(t, fields, map) {
  return t.rows.map(r => fields.map((f, i) => {
    const m = map[i]; if (!m.cols.length) return "";
    if (m.tx === "marks") return m.cols.filter(j => isMark(r[j] || "", t.head[j])).map(j => t.head[j]).join(", ");
    return m.cols.map(j => IMP_TX[m.tx] ? IMP_TX[m.tx].f(r[j] || "") : (r[j] || "")).filter(Boolean).join(" · ");
  })).filter(row => fields.every((f, i) => !f.req || String(row[i]).trim()));
}

// ---- the preview dialog
let IMP = null;
function impOpen(opt) {
  // opt: { title, fields (rows mode) | names (fields mode) | lines: true, onApply(result, replace), also: [{label, fields, apply(rows)}] }
  impClose();
  IMP = { ...opt, tables: opt.tables || null, ti: 0, layout: "rows", map: null };
  const el = document.createElement("div"); el.className = "imp"; el.id = "imp";
  el.innerHTML = `<div class="imp-box panel" role="dialog" aria-label="Import">
    <div class="imp-top"><div><div class="eyebrow">Import</div><h3>${esc(opt.title)}</h3></div><button class="mini" id="impX" type="button" title="Close (Esc)" aria-label="Close">${icon("x", 14)}</button></div>
    <div class="imp-src"><label class="act sm">Choose a file<input type="file" id="impFile" hidden accept=".xlsx,.xls,.xlsm,.ods,.csv,.tsv,.txt,.md,.markdown,.docx,.json"></label>
      <span class="dim small">Excel, CSV, Word, Markdown, plain text or JSON. Or paste below.</span></div>
    <textarea id="impPaste" class="filter" rows="3" placeholder="…or paste a table copied from Excel or Word, or a list (one item per line)"></textarea>
    <div class="bb-row"><span class="dim small">The file is read here for this import only; it is not saved to the vault.</span><button class="act sm" id="impPasteGo" type="button">Read pasted text</button></div>
    <div id="impBody"></div></div>`;
  document.body.appendChild(el);
  $("#impX").addEventListener("click", impClose);
  el.addEventListener("click", e => { if (e.target === el) impClose(); });
  $("#impFile").addEventListener("change", async e => { const f = e.target.files[0]; if (!f) return; try { IMP.fileName = f.name; impLoad(await impRead(f)); } catch (err) { $("#impBody").innerHTML = `<p class="bad">Could not read ${esc(f.name)}: ${esc(err.message)}</p>`; } });
  $("#impPasteGo").addEventListener("click", () => { const t = $("#impPaste").value; if (!t.trim()) return; IMP.fileName = "pasted text"; impLoad(t.includes("|") && /^\s*\|/m.test(t) ? impFromMarkdown(t, "pasted") : impFromText(t, "pasted")); });
  if (IMP.tables) impLoad(IMP.tables);
}
function impClose() { const e = $("#imp"); if (e) e.remove(); IMP = null; }
function impSchum(tables) {
  const attrs = ["competence", "veracity", "objectivity", "sensitivity"];
  const people = tables.filter(t => t.rows.filter(r => attrs.includes(norm(r[0]).replace(/^observational\s+/, ""))).length >= 3 && t.head.some(h => /favor/i.test(h)));
  if (!people.length) return null;
  const col = (t, re) => t.head.findIndex(h => re.test(h));
  const rows = people.map((t, k) => {
    const name = ((t.caption || "").match(/(?:source(?: person)?|person|asset)\s*[:–-]\s*(.+)$/i) || [])[1] || `Source ${k + 1}`;
    const fav = col(t, /^favou?r/i), dis = col(t, /disfavou?r/i);
    return [name.trim(), ...attrs.flatMap(a => { const r = t.rows.find(x => norm(x[0]).replace(/^observational\s+/, "") === a) || []; return [r[fav] || "0", r[dis] || "0"]; })];
  });
  return { name: `Source scoring tables (${people.length} sources)`, caption: "one row per source person, from its Favoring and Disfavoring counts", head: ["Source", "Competence +", "Competence −", "Veracity +", "Veracity −", "Objectivity +", "Objectivity −", "Sensitivity +", "Sensitivity −"], rows };
}
function impLoad(tables) {
  IMP.tables = tables.filter(t => t.rows.length);
  const sm = impSchum(IMP.tables); if (sm) IMP.tables.unshift(sm);
  if (!IMP.tables.length) { $("#impBody").innerHTML = `<p class="dim">No tables or lists found.</p>`; return; }
  if (IMP.fields) {   // choose the table that fits best
    const sc = IMP.tables.map(t => impAutoMap(t, IMP.fields).score + (t.list ? -2 : 0));
    IMP.ti = sc.indexOf(Math.max(...sc));
  } else IMP.ti = Math.max(0, IMP.tables.findIndex(t => t.list));
  impPick(IMP.ti);
}
function impPick(ti) {
  IMP.ti = ti; const t0 = IMP.tables[ti];
  const lays = IMP.fields ? impLayouts(t0, IMP.method) : [{ k: "rows" }];
  IMP.layout = "rows";
  if (IMP.method === "sna" && lays.some(l => l.k === "matrix")) IMP.layout = "matrix";
  if (IMP.method === "chart" && !impAutoMap(t0, IMP.fields).ok && lays.some(l => l.k === "wide")) IMP.layout = "wide";
  IMP.map = IMP.fields ? impAutoMap(impApplyLayout(t0, IMP.layout), IMP.fields).map : null;
  impRender();
}
function impRender() {
  const t0 = IMP.tables[IMP.ti], t = impApplyLayout(t0, IMP.layout);
  const tablesList = `<div class="imp-tables"><div class="eyebrow">Found in ${esc(IMP.fileName || "the file")}</div>${IMP.tables.map((x, i) => `<label class="imp-t ${i === IMP.ti ? "on" : ""}"><input type="radio" name="impT" value="${i}" ${i === IMP.ti ? "checked" : ""}> <b>${esc(x.name)}</b> <span class="dim small">${x.rows.length} rows × ${x.head.length} col${x.head.length === 1 ? "" : "s"}${x.caption ? " · " + esc(clip(x.caption, 60)) : ""}</span></label>`).join("")}</div>`;
  let main = "";
  if (IMP.fields) {
    const lays = impLayouts(t0, IMP.method);
    const out = impOutput(t, IMP.fields, IMP.map);
    main = `${lays.length > 1 ? `<label class="bb-f">Layout <select id="impLay" class="filter sel">${lays.map(l => `<option value="${l.k}" ${l.k === IMP.layout ? "selected" : ""}>${esc(l.label)}</option>`).join("")}</select></label>` : ""}
      <div class="eyebrow">Fields: move data by choosing the column for each field</div>
      <div class="imp-map">${IMP.fields.map((f, i) => { const m = IMP.map[i]; return `<div class="imp-row"><b>${esc(f.k)}${f.req ? " *" : ""}</b>
        <span class="imp-cols">${(m.cols.length ? m.cols : [-1]).map((j, n) => `<select class="filter sel" data-f="${i}" data-n="${n}"><option value="-1">—</option>${t.head.map((h, k) => `<option value="${k}" ${k === j ? "selected" : ""}>${esc(h)}</option>`).join("")}</select>`).join("")}<button class="mini" data-addcol="${i}" title="Combine another column into this field">+</button></span>
        <select class="filter sel" data-tx="${i}">${Object.entries(IMP_TX).map(([k, v]) => `<option value="${k}" ${k === m.tx ? "selected" : ""}>${v.label}</option>`).join("")}</select></div>`; }).join("")}</div>
      <div class="eyebrow">Preview · ${out.length} rows to add${t.rows.length - out.length ? ` (${t.rows.length - out.length} left out: a required field is empty)` : ""}</div>
      <div class="wb-tablewrap imp-prev"><table class="wb-res"><thead><tr>${IMP.fields.map(f => `<th>${esc(f.k)}</th>`).join("")}</tr></thead><tbody>${out.slice(0, 12).map(r => `<tr>${r.map(c => `<td>${esc(clip(String(c), 120))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
      <div class="bb-row imp-actions"><span>${(IMP.also || []).map((a, k) => { const r = impAutoMap(impApplyLayout(t0, impLayouts(t0, a.method).some(l => l.k === "matrix") && a.method === "sna" ? "matrix" : "rows"), a.fields); return r.ok ? `<button class="act sm" data-also="${k}" type="button" title="Add these rows here, then open this file for ${esc(a.label)}">Also use for ${esc(a.label)}</button>` : ""; }).join("")}</span>
        <span><button class="act" id="impAdd" type="button">Add rows</button> <button class="act" id="impRep" type="button">Replace rows</button></span></div>`;
  } else if (IMP.names) {
    const cands = impFieldCands(IMP.tables, IMP.names);
    IMP.vals = IMP.vals || cands.auto;
    main = `<div class="eyebrow">Fields: choose the text for each, or edit it</div>${IMP.names.map((n, i) => `<label class="bb-f">${esc(n)} <textarea class="filter" data-nf="${i}" rows="2">${esc(IMP.vals[i] || "")}</textarea></label>`).join("")}
      <div class="bb-row imp-actions"><span class="dim small">Matched from headings, “Name: text” lines and two-column tables.</span><button class="act" id="impFill" type="button">Fill these fields</button></div>`;
  } else {
    const items = t.rows.map(r => r.filter(Boolean).join(" · ")).filter(Boolean);
    main = `<div class="eyebrow">Preview · ${items.length} lines</div><ul class="small imp-lines">${items.slice(0, 15).map(x => `<li>${esc(clip(x, 160))}</li>`).join("")}</ul>
      <div class="bb-row imp-actions"><span></span><span><button class="act" id="impAdd" type="button">Add lines</button> <button class="act" id="impRep" type="button">Replace</button></span></div>`;
  }
  $("#impBody").innerHTML = `<div class="imp-grid">${tablesList}<div class="imp-main">${main}</div></div>`;
  $$('input[name="impT"]').forEach(r => r.addEventListener("change", () => { IMP.vals = null; impPick(+r.value); }));
  if ($("#impLay")) $("#impLay").addEventListener("change", e => { IMP.layout = e.target.value; IMP.map = impAutoMap(impApplyLayout(t0, IMP.layout), IMP.fields).map; impRender(); });
  $$("[data-f]").forEach(s => s.addEventListener("change", () => { const m = IMP.map[+s.dataset.f], n = +s.dataset.n, v = +s.value; if (v < 0) m.cols.splice(n, 1); else m.cols[n] = v; if (m.tx === "marks" && !m.cols.length) m.tx = "as"; impRender(); }));
  $$("[data-addcol]").forEach(b => b.addEventListener("click", () => { const m = IMP.map[+b.dataset.addcol]; const free = t.head.findIndex((h, k) => !m.cols.includes(k)); if (free >= 0) m.cols.push(free); impRender(); }));
  $$("[data-tx]").forEach(s => s.addEventListener("change", () => { IMP.map[+s.dataset.tx].tx = s.value; impRender(); }));
  $$("[data-nf]").forEach(a => a.addEventListener("input", () => { IMP.vals[+a.dataset.nf] = a.value; }));
  const rowsOut = () => IMP.fields ? impOutput(t, IMP.fields, IMP.map) : t.rows.map(r => r.filter(Boolean).join(" · ")).filter(Boolean);
  if ($("#impAdd")) $("#impAdd").addEventListener("click", () => { IMP.onApply(rowsOut(), false); impClose(); });
  if ($("#impRep")) $("#impRep").addEventListener("click", () => { IMP.onApply(rowsOut(), true); impClose(); });
  if ($("#impFill")) $("#impFill").addEventListener("click", () => { IMP.onApply(IMP.vals, true); impClose(); });
  $$("[data-also]").forEach(b => b.addEventListener("click", () => { const a = IMP.also[+b.dataset.also], tables = IMP.tables, name = IMP.fileName; IMP.onApply(rowsOut(), false); impClose(); a.open(tables, name); }));
}
// fields mode: find text for named fields in headings, "Name: text" lines, two-column tables and header rows
function impFieldCands(tables, names) {
  const auto = names.map(() => "");
  const nn = names.map(n => norm(n));
  const syn = { data: ["grounds", "evidence"], "source summary": ["source summary statement", "summary"], purpose: ["scope", "purpose"], alternatives: ["alternative", "alternatives", "alternative hypotheses"], rebuttal: ["rebuttal", "unless", "exception"], warrant: ["warrant", "since"], backing: ["backing", "because"], qualifier: ["qualifier", "confidence"], hypothesis: ["hypothesis", "h0"], author: ["author", "analyst", "prepared by"] };
  const match = h => { const k = norm(h).replace(/[:*]/g, "").trim(); return nn.findIndex(n => k === n || (syn[n] || []).includes(k) || k.startsWith(n + " ")); };
  tables.forEach(t => {
    if (t.head.length === 2 && !t.list) [[t.head[0], t.head[1]], ...t.rows].forEach(r => { const i = match(r[0]); if (i >= 0 && !auto[i]) auto[i] = r[1]; });
    t.head.forEach((h, j) => { const i = match(h); if (i >= 0 && !auto[i]) auto[i] = t.rows.map(r => r[j]).filter(Boolean).join("\n"); });
    if (t.list) t.rows.forEach(([line]) => { const m = String(line).match(/^([A-Za-z][A-Za-z ]{1,30})\s*[:–-]\s+(.+)$/); if (m) { const i = match(m[1]); if (i >= 0 && !auto[i]) auto[i] = m[2]; } });
  });
  return { auto };
}

// ------------------------------------------------------------------ lifeline
// The server stops by itself once no REACH page is open: each page says hello on load,
// pings with every update check, and says goodbye when it closes. A reload says goodbye
// and hello again within the server's grace period, so it does not stop the server.

const PAGE_ID = Math.random().toString(36).slice(2) + Date.now().toString(36);

// Only a page in the browser keeps REACH running. The copy inside Obsidian (a frame) does not
// check in, so closing the browser tab stops the server even while Obsidian is open.
const IN_FRAME = (() => { try { return window.top !== window; } catch (e) { return true; } })();

function wireLifeline() {
  if (IN_FRAME) return;
  fetch("/api/hello?id=" + PAGE_ID, { method: "POST", cache: "no-store" }).catch(() => {});
  window.addEventListener("pagehide", () => navigator.sendBeacon("/api/bye?id=" + PAGE_ID));
}

// ------------------------------------------------------------------ live updates

async function poll() {
  try {
    const r = await fetch("/api/version" + (IN_FRAME ? "" : "?id=" + PAGE_ID), { cache: "no-store" });
    const { version } = await r.json();
    if (version !== W.version) {
      await loadWiki();
      if (!$("#gModal") && !currentRoute.startsWith("toolbox/youtube/")) render(true);   // never interrupt a video
      toast("Updated from the vault");
    }
    setOnline(true);
  } catch (e) { setOnline(false); }
}

function setOnline(ok) { document.body.classList.toggle("offline", !ok); }

function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove("show"), 2200);
}

// ------------------------------------------------------------------ start

async function start() {
  if (location.protocol === "file:") {
    view().innerHTML = `<section class="panel"><div class="eyebrow">Start REACH</div><h1>Open REACH with the desktop shortcut</h1>
      <p>This page needs the small REACH program that reads the vault. Double-click the <b>REACH</b> shortcut on your desktop (or <code>REACH.bat</code> in the vault). It opens this site at <code>http://127.0.0.1:8723/</code>.</p></section>`;
    return;
  }
  try { await loadWiki(); }
  catch (e) { view().innerHTML = `<section class="panel"><h1>Could not read the vault</h1><p>${esc(e.message)}</p></section>`; return; }
  render(false);
  window.addEventListener("hashchange", () => render(false));
  // ?cite=N opens citation N on the current page (used for testing and for sharing a citation)
  const cite = (location.search.match(/[?&]cite=([^&]+)/) || [])[1];
  if (cite) { const a = $(`sup.fn a[data-fn="${CSS.escape(decodeURIComponent(cite))}"]`); if (a) a.click(); }
  setInterval(poll, 3000);

  const q = $("#q");
  q.addEventListener("input", () => doSearch(q.value));
  q.addEventListener("focus", () => { if (q.value.trim()) doSearch(q.value); });
  q.addEventListener("keydown", e => {
    if (e.key === "ArrowDown") { e.preventDefault(); moveSel(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); moveSel(-1); }
    else if (e.key === "Enter") { const items = $$("#results a"); const a = items[sel >= 0 ? sel : 0]; if (a) { location.hash = a.getAttribute("href"); q.blur(); closeSearch(); } }
    else if (e.key === "Escape") { closeSearch(); q.blur(); }
  });
  $("#results").addEventListener("click", () => { closeSearch(); q.blur(); });
  document.addEventListener("click", e => {
    if (!e.target.closest(".search")) closeSearch();
    const f = e.target.closest("a.wl.file");
    if (f) { e.preventDefault(); openFile(f.dataset.file, f.dataset.page); }
    const an = e.target.closest("a.wl[data-anchor]");
    if (an) { e.preventDefault(); scrollToHeading(an.dataset.anchor); }
  });
  document.addEventListener("keydown", e => {
    if (e.key === "/" && !/input|textarea/i.test(document.activeElement.tagName)) { e.preventDefault(); q.focus(); q.select(); }
    if (BRIEF) {
      if (["ArrowRight", "PageDown", " "].includes(e.key)) { e.preventDefault(); briefGo(BRIEF.i + 1); }
      else if (["ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); briefGo(BRIEF.i - 1); }
      else if (e.key === "Escape" && !document.fullscreenElement) closeBrief();
      else if (e.key.toLowerCase() === "f") briefFull();
      else if (e.key.toLowerCase() === "n") briefNotes();
      else if (e.key.toLowerCase() === "t") briefTimer();
      return;
    }
    if (e.key.toLowerCase() === "b" && !/input|textarea|select/i.test(document.activeElement.tagName) && currentRoute.startsWith("p/")) { const p = W.byPath.get(currentRoute.slice(2).split("~")[0]); if (p) openBrief(p); }
    if (e.key === "Escape") { if ($("#gModal")) closeGraphModal(); else if (side().classList.contains("open")) closeSide(); else if (currentRoute.startsWith("map")) mapEscape(); }
  });
  $("#spClose").addEventListener("click", closeSide);
  $("#spWide").addEventListener("click", toggleWide);
  // opening a page from the panel (such as the full source note) shows it in full, so the panel closes
  side().addEventListener("click", e => { const a = e.target.closest('a.wl[href^="#/p/"]'); if (a) closeSide(); });
  wirePreviews();
  wireLifeline();
}

// test hook (?test): exposes internals to automated checks only
if (/[?&]test(&|=|$)/.test(location.search)) window.REACH = { get MAP() { return MAP; }, get W() { return W; }, mapStep: a => mapStep(a) };

start();
