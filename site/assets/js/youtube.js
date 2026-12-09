/* REACH YouTube tool: watch, transcribe, mark and package a video as a possible source. No AI.
   Nothing reaches YouTube until Brian presses Load. The player is a plain YouTube frame driven by messages,
   so no YouTube script runs inside REACH. Work is kept in ~/REACH-outbox/youtube/<id>/. */

import { toolPage } from "./guide.js";

let H, Y = null;       // Y: the open video
const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const ORIGIN = "https://www.youtube-nocookie.com";
const REL = "ABCDEF", CRED = "123456";
export function initYoutube(helpers) { H = helpers; }

export const clock = s => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), p = n => String(n).padStart(2, "0"); return h ? `${h}:${p(m)}:${p(s % 60)}` : `${m}:${p(s % 60)}`; };
const secs = t => String(t).split(":").reduce((a, x) => a * 60 + parseFloat(x.replace(",", ".")), 0);
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
async function api(path, body) {
  const r = await fetch("/api/youtube/" + path, body ? { method: "POST", headers: { "Content-Type": "application/json", "X-REACH": "brian-click" }, body: JSON.stringify(body) } : { cache: "no-store" });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "REACH needs a restart to use this tool.");
  return j;
}
export function videoId(t) {
  t = String(t || "").trim();
  if (/^[\w-]{11}$/.test(t)) return t;
  const m = t.match(/^(?:https?:\/\/)?(?:www\.|m\.|music\.)?(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#\s]*&)?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([\w-]{11})(?![\w-])/);
  return m ? m[1] : "";
}
// seconds from a link's t= or start=
const linkTime = t => { const m = String(t).match(/[?&#](?:t|start)=(?:(\d+)h)?(?:(\d+)m)?(\d+)?s?/); return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0; };
const say = (t, bad) => { const e = H.$("#ytMsg"); if (e) { e.textContent = t; e.classList.toggle("bad", !!bad); } };

// ------------------------------------------------------------------ list

export async function renderYoutube(sub) {
  close();
  const [id, at] = String(sub || "").split("@");
  if (id) return openVideo(id, +at || 0);
  const { $, $$, esc, view } = H;
  view().innerHTML = toolPage("youtube", `<section class="panel"><div class="tm-sec">Open a video</div>
    <form class="tm-bar" id="ytForm"><input class="filter yt-link" id="ytLink" placeholder="Paste a YouTube link" aria-label="YouTube link"><button class="act primary" type="submit">Open</button><button class="act" type="button" id="ytAdd">Add to watch list</button></form><div id="ytMsg" class="bb-msg"></div></section>
    <section class="panel"><div class="tm-head"><div class="tm-sec">Watch list</div><button class="act sm" type="button" id="ytClear">Clear all</button></div><div id="ytList"><p class="dim">Loading…</p></div></section>`);
  const link = () => { const v = videoId($("#ytLink").value); if (!v) say("That is not a YouTube video link.", true); return v; };
  $("#ytForm").addEventListener("submit", e => { e.preventDefault(); const v = link(); if (v) { const t = linkTime($("#ytLink").value); location.hash = `#/toolbox/youtube/${v}${t ? "@" + t : ""}`; } });
  $("#ytAdd").addEventListener("click", async () => { const v = link(); if (!v) return; try { const it = await api("item?id=" + v); if (!it.work) await api("work", { id: v, work: blank() }); $("#ytLink").value = ""; say("Added."); draw(); } catch (e) { say(e.message, true); } });
  async function draw() {
    let d; try { d = await api("list"); } catch (e) { if ($("#ytList")) $("#ytList").innerHTML = `<p>${esc(e.message)}</p>`; return; }
    const box = $("#ytList"); if (!box) return;
    box.innerHTML = (d.ready ? "" : `<p class="dim">The transcript tools are not installed on this computer, so transcripts can only be pasted or loaded from a file.</p>`) + (d.items.length ? `<div class="app-scroll"><table class="srctable"><thead><tr><th>Video</th><th>Channel</th><th>Length</th><th>Transcript</th><th>Place</th><th>State</th><th></th></tr></thead><tbody>${d.items.map(i => `<tr><td><a href="#/toolbox/youtube/${i.id}">${esc(i.title)}</a></td><td>${esc(i.channel)}</td><td class="nowrap">${i.duration ? clock(i.duration) : ""}</td><td>${esc(i.kind || "none yet")}</td><td class="nowrap">${i.pos ? `${clock(i.pos)}${i.duration ? ` (${Math.min(100, Math.round(100 * i.pos / i.duration))}%)` : ""}` : ""}</td><td>${esc(i.state)}${i.pack ? " · packaged" : ""}</td><td><button class="mini" type="button" data-rm="${i.id}" data-t="${esc(i.title)}">Remove</button></td></tr>`).join("")}</tbody></table></div><p class="small dim">Kept in ${esc(d.folder)}</p>` : `<div class="empty-state">Nothing yet. Paste a link above.</div>`);
    $("#ytClear").disabled = !d.items.length;
    $$("[data-rm]", box).forEach(b => b.addEventListener("click", async () => {
      if (!confirm(`Remove "${b.dataset.t}" from this laptop? Its transcript, notes, marks and package are deleted. This cannot be undone.`)) return;
      try { await api("remove", { id: b.dataset.rm }); say("Removed."); draw(); } catch (e) { say(e.message, true); }
    }));
  }
  $("#ytClear").addEventListener("click", () => clearYoutube(n => { say(n ? `Removed ${n} video${n === 1 ? "" : "s"}.` : "Nothing to clear."); draw(); }, e => say(e.message, true)));
  draw();
}

// every video in the outbox, after one confirmation
export async function clearYoutube(done, fail) {
  try {
    const d = await api("list");
    if (!d.items.length) return done(0);
    if (!confirm(`Delete all ${d.items.length} YouTube video${d.items.length === 1 ? "" : "s"} from this laptop (${d.folder})? Transcripts, notes, marks and packages are deleted. This cannot be undone.`)) return;
    done((await api("clear", { all: true })).removed.length);
  } catch (e) { fail(e); }
}
export const youtubeCount = async () => { try { return (await api("list")).items.length; } catch (e) { return null; } };

// ------------------------------------------------------------------ one video

const blank = () => ({ title: "", state: "to watch", pos: 0, notes: [], marks: {}, edits: {}, checked: {}, claims: [], rating: { rel: "", cred: "", why: "", corroborates: "", conflicts: "" }, speed: 1 });

async function openVideo(id, at) {
  const { $, $$, esc, view } = H;
  if (!videoId(id)) { view().innerHTML = H.notFound("toolbox/youtube/" + id); return; }
  const here = location.hash;
  view().innerHTML = `<section class="panel"><p class="dim">Loading…</p></section>`;
  let it; try { it = await api("item?id=" + id); } catch (e) { view().innerHTML = `<section class="panel"><h1>YouTube</h1><p>${esc(e.message)}</p></section>`; return; }
  if (location.hash !== here) return;
  Y = { id, tr: it.transcript, w: { ...blank(), ...(it.work || {}) }, t: at || (it.work && it.work.pos) || 0, playing: false, dur: (it.transcript && it.transcript.duration) || 0, loop: null, follow: true, cc: true, cur: -1, hit: 0, saveT: 0, lastPos: 0, alive: true };
  Y.w.rating = { ...blank().rating, ...Y.w.rating };
  view().innerHTML = toolPage("ytvideo", `<section class="panel"><h2 id="ytTitle" class="yt-h"></h2><p class="dim" id="ytSub"></p><div id="ytMsg" class="bb-msg" role="status"></div></section>
  <div class="yt-cols"><div class="yt-left">
    <section class="panel yt-player"><div class="yt-frame" id="ytFrame"><div class="yt-wait"><p>The video is on YouTube's servers. Load it to watch here.</p><button class="act" id="ytLoad" type="button">Load player</button></div></div><div class="yt-sub" id="ytSubline" aria-live="off"></div>
      <div class="yt-ctl"><button class="mini" data-do="back10" title="Back 10 seconds (J)">−10</button><button class="mini" data-do="back5" title="Back 5 seconds (←)">−5</button><button class="act sm" data-do="play" title="Play or pause (K or Space)">Play / pause</button><button class="mini" data-do="fwd5" title="Forward 5 seconds (→)">+5</button><button class="mini" data-do="fwd10" title="Forward 10 seconds (L)">+10</button>
        <span class="yt-time" id="ytTime">0:00</span>
        <label class="app-inline">Speed <select class="filter sel" id="ytSpeed">${SPEEDS.map(s => `<option value="${s}" ${s === Y.w.speed ? "selected" : ""}>${s}×</option>`).join("")}</select></label></div>
      <div class="yt-ctl" id="ytChapBar" hidden><button class="mini" data-do="prevch" title="Previous chapter ([)">‹ Chapter</button><select class="filter sel yt-chap" id="ytChap" aria-label="Jump to a chapter"></select><button class="mini" data-do="nextch" title="Next chapter (])">Chapter ›</button></div>
      <div class="yt-ctl"><button class="mini" data-do="A" title="Start of the section to repeat (A)">Repeat from</button><button class="mini" data-do="B" title="End of the section to repeat (B)">to</button><button class="mini" data-do="noloop">Stop repeating</button><span class="small dim" id="ytLoop"></span>
        <label class="app-inline"><input type="checkbox" id="ytCc" checked> REACH subtitles</label><label class="app-inline"><input type="checkbox" id="ytYcc"> YouTube subtitles</label><input class="filter yt-lang" id="ytYl" value="en" maxlength="8" aria-label="YouTube subtitle language" title="Language code, such as en or ar. YouTube offers a translation in its own ⚙ menu."></div>
</section>
    <section class="panel"><div class="eyebrow">Notes</div><div class="bb-actions"><input class="filter yt-link" id="ytNote" placeholder="Note at the current time (N)"><button class="act sm" id="ytNoteAdd" type="button">Add</button></div><div id="ytNotes"></div></section>
    <section class="panel"><div class="eyebrow">Claims to check</div><p class="small dim">Mark statements from the transcript or write your own. They are the speaker's claims, not REACH's.</p><div id="ytClaims"></div><div class="bb-actions"><button class="act sm" id="ytToEv" type="button">Send to the evidence table</button></div></section>
    <section class="panel"><div class="eyebrow">Your rating (Admiralty)</div><div class="bb-actions"><label class="app-inline">Reliability <select class="filter sel" data-r="rel"><option value="">?</option>${[...REL].map(x => `<option>${x}</option>`).join("")}</select></label><label class="app-inline">Credibility <select class="filter sel" data-r="cred"><option value="">?</option>${[...CRED].map(x => `<option>${x}</option>`).join("")}</select></label><span class="small" id="ytRp"></span></div>
      ${[["why", "Reason: who speaks, how they know, what evidence they show"], ["corroborates", "Corroborates"], ["conflicts", "Conflicts with"]].map(([k, l]) => `<label class="app-f">${l}<textarea class="filter" rows="2" data-r="${k}"></textarea></label>`).join("")}</section>
  </div><div class="yt-right"><section class="panel"><div class="eyebrow">Transcript</div><div id="ytKind" class="small"></div>
      <div class="bb-actions"><select class="filter sel" id="ytHow"><option value="captions">From YouTube's captions</option><option value="base">Transcribe from the sound (faster)</option><option value="small">Transcribe from the sound (more accurate, slower)</option></select><input class="filter yt-lang" id="ytLang" value="en" maxlength="8" aria-label="Transcript language" title="Language code, such as en, or auto for speech"><button class="act" id="ytGet" type="button">Get transcript</button><button class="act sm" id="ytStop" type="button" hidden>Cancel</button></div>
      <div class="yt-bar" id="ytBar" hidden><i></i></div>
      <details class="small"><summary>Paste it or load a caption file instead</summary><textarea class="filter yt-paste" id="ytPaste" rows="4" placeholder="Paste YouTube's Show transcript text, or .srt / .vtt text"></textarea><div class="bb-actions"><button class="act sm" id="ytPasteGo" type="button">Use this text</button><label class="act sm app-file">Load .srt, .vtt or .txt<input type="file" id="ytFile" accept=".srt,.vtt,.txt" hidden></label></div></details>
      <div class="bb-actions"><input class="filter yt-find" id="ytFind" placeholder="Search the transcript (/)"><button class="mini" id="ytNext" type="button">Next</button><span class="small dim" id="ytHits"></span><label class="app-inline"><input type="checkbox" id="ytFollow" checked> Follow</label><label class="app-inline"><input type="checkbox" id="ytOnly"> Marked only</label></div>
      <div class="yt-lines" id="ytLines" tabindex="0"></div></section>
    <section class="panel"><div class="eyebrow">Source details</div><div id="ytMeta"></div></section>
    <section class="panel"><div class="eyebrow">Ready to review</div><p class="small dim">Saves the transcript, your notes and the claims to the outbox. Nothing enters the vault until you copy it in.</p>
      <div class="yt-names"><label class="app-f small">Source file (schema 5: Author - Name (year))<span class="tm-bar"><input class="filter" id="ytFileName"><button class="mini" type="button" data-cpn="ytFileName">Copy</button></span></label>
        <label class="app-f small">Source note<span class="tm-bar"><input class="filter" id="ytNoteName"><button class="mini" type="button" data-cpn="ytNoteName">Copy</button></span></label></div><div class="bb-actions"><button class="act" id="ytPack" type="button">Save package</button><button class="act sm" id="ytCopy" type="button">Copy transcript</button><label class="app-inline">State <select class="filter sel" id="ytState">${["to watch", "watching", "watched", "approved as a source", "rejected"].map(s => `<option ${s === Y.w.state ? "selected" : ""}>${s}</option>`).join("")}</select></label></div><div id="ytPackOut"></div></section>
  </div></div>`, { crumbs: [["#/toolbox", "Toolbox"], ["#/toolbox/youtube", "YouTube"]] });
  const on = (sel, ev, f) => $(sel).addEventListener(ev, f);
  on("#ytLoad", "click", loadPlayer);
  $$("[data-do]", view()).forEach(b => b.addEventListener("click", () => act(b.dataset.do)));
  on("#ytSpeed", "change", e => speed(+e.target.value));
  on("#ytCc", "change", e => { Y.cc = e.target.checked; tick(true); });
  on("#ytYcc", "change", e => ycc(e.target.checked)); on("#ytYl", "change", () => ycc($("#ytYcc").checked));
  on("#ytNoteAdd", "click", addNote); on("#ytNote", "keydown", e => { if (e.key === "Enter") addNote(); });
  on("#ytToEv", "click", toEvidence);
  $$("[data-r]", view()).forEach(f => { f.value = Y.w.rating[f.dataset.r] || ""; f.addEventListener("input", () => { Y.w.rating[f.dataset.r] = f.value; ratingLine(); keep(); }); });
  on("#ytGet", "click", getTranscript); on("#ytStop", "click", () => api("cancel", { id: Y.id }).catch(e => say(e.message, true)));
  on("#ytPasteGo", "click", () => useText($("#ytPaste").value, "pasted")); on("#ytFile", "change", async e => { const f = e.target.files[0]; if (f) useText(await f.text(), "file"); e.target.value = ""; });
  on("#ytFind", "input", () => { Y.hit = 0; lines(); }); on("#ytFind", "keydown", e => { if (e.key === "Enter") nextHit(); }); on("#ytNext", "click", nextHit);
  on("#ytFollow", "change", e => { Y.follow = e.target.checked; }); on("#ytOnly", "change", lines);
  on("#ytLines", "click", lineClick);
  on("#ytPack", "click", savePack); on("#ytCopy", "click", () => H.copyText(transcriptMd()).then(() => say("Copied."), () => say("Copying is blocked here.", true)));
  on("#ytState", "change", e => { Y.w.state = e.target.value; keep(); });
  on("#ytChap", "change", e => seek(+e.target.value));
  on("#ytFileName", "input", e => { Y.w.fileName = e.target.value; keep(); }); on("#ytNoteName", "input", e => { Y.w.noteName = e.target.value; keep(); });
  $$("[data-cpn]", view()).forEach(b => b.addEventListener("click", () => H.copyText($("#" + b.dataset.cpn).value).then(() => say("Copied."), () => say("Copying is blocked here.", true))));
  addEventListener("message", onMsg); document.addEventListener("keydown", onKey);
  Y.timer = setInterval(() => { if (Y && location.hash !== here && !location.hash.startsWith("#/toolbox/youtube/" + id)) close(); }, 1500);
  all();
  try { const j = await api("job?id=" + id); if (j.running) watchJob(); } catch (e) { /* no job */ }
}
function close() { if (!Y) return; clearInterval(Y.timer); clearTimeout(Y.saveT); removeEventListener("message", onMsg); document.removeEventListener("keydown", onKey); if (Y.dirty) push(Y); Y = null; }
const push = y => { y.dirty = false; return api("work", { id: y.id, work: y.w }); };
function keep(now) { if (!Y) return; const y = Y; y.dirty = true; y.w.title = (y.tr && y.tr.title) || y.w.title; clearTimeout(y.saveT); y.saveT = setTimeout(() => push(y).catch(e => { y.dirty = true; say("Not saved: " + e.message, true); }), now ? 0 : 900); }
function all() { header(); meta(); notes(); claims(); ratingLine(); lines(); chapters(); names(); tick(true); }
const chs = () => ((Y.tr && Y.tr.chapters) || []).filter(c => c && c.x != null).sort((a, b) => a.t - b.t);
function chapters() {
  const { $, esc } = H, c = chs(); $("#ytChapBar").hidden = !c.length;
  $("#ytChap").innerHTML = c.map((x, i) => `<option value="${x.t}">${i + 1}. ${esc(x.x)} (${clock(x.t)})</option>`).join("");
}
function chapterJump(step) { const c = chs(); if (!c.length) return; let i = -1; c.forEach((x, k) => { if (x.t <= Y.t + .5) i = k; }); const j = Math.max(0, Math.min(c.length - 1, step > 0 ? i + 1 : (Y.t - (c[i] || { t: 0 }).t > 3 ? i : i - 1))); seek(c[j].t); }
// schema 5: source files are "<Author Name> - <Name of source> (<year>)"; source notes are "Source - <Short Title>"
const clean = t => String(t || "").replace(/[‘’']/g, "").replace(/[“”"]/g, "").replace(/[^A-Za-z0-9 .,()\-]+/g, " ").replace(/\s+/g, " ").trim();
const titleCase = t => t.replace(/\b([a-z])([a-z]*)/g, (m, a, b, i) => (i && /^(a|an|and|as|at|but|by|for|in|of|on|or|the|to|vs|via)$/.test(a + b) ? a + b : a.toUpperCase() + b));
function proposed() {
  const t = Y.tr || {}, year = (String(t.published || "").match(/\d{4}/) || [""])[0], title = clean(t.title || Y.w.title || Y.id);
  const short = titleCase(title.replace(/[.,()]/g, " ").split(/\s+/).filter(Boolean).slice(0, 8).join(" "));
  return { file: `${clean(t.channel || "Author Unknown")} - ${title}${year ? ` (${year})` : ""}`.slice(0, 140), note: `Source - ${short.replace(/[^A-Za-z0-9 -]+/g, "").trim()}` };
}
function names() { const { $ } = H, p = proposed(); $("#ytFileName").value = Y.w.fileName || p.file; $("#ytNoteName").value = Y.w.noteName || p.note; }
function header() {
  const { $, esc } = H, t = Y.tr || {};
  $("#ytTitle").textContent = t.title || Y.w.title || "YouTube video";
  $("#ytSub").innerHTML = [t.channel && esc(t.channel), t.published && esc(t.published), t.duration && clock(t.duration)].filter(Boolean).join(" · ") || "Get the transcript to fill in the details.";
}
const segs = () => (Y.tr && Y.tr.segments) || [];
const text = i => Y.w.edits[i] != null ? Y.w.edits[i] : segs()[i].x;

// ---- player (messages to and from YouTube's frame)
function loadPlayer() {
  const { $ } = H, f = document.createElement("iframe");
  const p = new URLSearchParams({ enablejsapi: 1, origin: location.origin, rel: 0, playsinline: 1, start: Math.floor(Y.t), cc_lang_pref: $("#ytYl").value || "en", cc_load_policy: $("#ytYcc").checked ? 1 : 0 });
  f.src = `${ORIGIN}/embed/${Y.id}?${p}`; f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen"; f.allowFullscreen = true; f.referrerPolicy = "strict-origin-when-cross-origin"; f.title = "YouTube player";
  f.setAttribute("sandbox", "allow-scripts allow-same-origin allow-presentation allow-popups");
  f.addEventListener("load", () => { let n = 0; const y = Y, k = setInterval(() => { if (Y !== y || y.ready || n++ > 40) { clearInterval(k); if (Y === y && !y.ready) say("The player did not answer. Check the internet connection, or the owner may not allow playing outside YouTube.", true); return; } post({ event: "listening", id: 1, channel: "widget" }); }, 250); });
  $("#ytFrame").replaceChildren(f); Y.frame = f;
}
const post = m => { if (Y && Y.frame) Y.frame.contentWindow.postMessage(JSON.stringify(m), ORIGIN); };
const cmd = (func, ...args) => post({ event: "command", func, args, id: 1, channel: "widget" });
function onMsg(e) {
  if (!Y || !Y.frame || e.origin !== ORIGIN || e.source !== Y.frame.contentWindow) return;
  let d; try { d = JSON.parse(e.data); } catch (x) { return; }
  if (!Y.ready && (d.event === "onReady" || d.event === "initialDelivery" || d.event === "infoDelivery")) { Y.ready = true; if (Y.w.speed !== 1) cmd("setPlaybackRate", Y.w.speed); if (Y.w.state === "to watch") { Y.w.state = "watching"; H.$("#ytState").value = "watching"; keep(); } }
  if (d.event === "onError") say(`YouTube could not play it here (code ${d.info}). ${[101, 150].includes(d.info) ? "The owner does not allow playing outside YouTube; the transcript still works." : ""}`, true);
  const i = d.info; if (!i || typeof i !== "object") return;
  if (i.duration) Y.dur = i.duration;
  if (i.playerState != null) Y.playing = i.playerState === 1;
  if (i.playbackRate) { const s = H.$("#ytSpeed"); if (s && +s.value !== i.playbackRate && SPEEDS.includes(i.playbackRate)) s.value = i.playbackRate; }
  if (i.currentTime != null) { Y.t = i.currentTime; tick(); }
}
function tick(force) {
  const { $ } = H; if (!Y || !$("#ytTime")) return;
  if (Y.loop && Y.loop.b > Y.loop.a && Y.t >= Y.loop.b) seek(Y.loop.a);
  $("#ytTime").textContent = `${clock(Y.t)}${Y.dur ? " / " + clock(Y.dur) : ""}`;
  if (Math.abs(Y.t - Y.lastPos) > 10) { Y.lastPos = Y.t; if (Y.ready) { Y.w.pos = Math.floor(Y.t); if (Y.dur && Y.t > Y.dur * .95 && Y.w.state === "watching") { Y.w.state = "watched"; $("#ytState").value = "watched"; } keep(); } }
  const s = segs(); let lo = 0, hi = s.length - 1, c = -1; while (lo <= hi) { const m = lo + hi >> 1; if (s[m].t <= Y.t + .15) { c = m; lo = m + 1; } else hi = m - 1; }
  const cs = chs(); if (cs.length) { let ci = -1; cs.forEach((x, k) => { if (x.t <= Y.t + .5) ci = k; }); const sel = $("#ytChap"); if (sel && ci >= 0 && sel.selectedIndex !== ci) sel.selectedIndex = ci; }
  if (c === Y.cur && !force) return; Y.cur = c;
  $("#ytSubline").textContent = Y.cc && Y.ready && c >= 0 ? text(c) : "";
  H.$$(".yt-l.now").forEach(x => x.classList.remove("now"));
  const el = c >= 0 && $(`.yt-l[data-i="${c}"]`); if (!el) return;
  el.classList.add("now");
  if (Y.follow && Y.ready) { const b = $("#ytLines"); b.scrollTop = el.offsetTop - b.offsetTop - b.clientHeight / 2.5; }
}
function seek(t) { if (!Y) return; t = Math.max(0, t); Y.t = t; if (Y.ready) cmd("seekTo", t, true); tick(); }
function speed(v) { Y.w.speed = v; H.$("#ytSpeed").value = v; cmd("setPlaybackRate", v); keep(); }
function ycc(on) { if (on) { cmd("loadModule", "captions"); cmd("setOption", "captions", "track", { languageCode: H.$("#ytYl").value || "en" }); } else cmd("unloadModule", "captions"); }
function act(k) {
  const d = { back10: -10, back5: -5, fwd5: 5, fwd10: 10 }[k];
  if (d) return seek(Y.t + d);
  if (k === "prevch" || k === "nextch") return chapterJump(k === "nextch" ? 1 : -1);
  if (k === "play") { if (!Y.frame) return loadPlayer(); return cmd(Y.playing ? "pauseVideo" : "playVideo"); }
  if (k === "A") Y.loop = { a: Y.t, b: 0 }; if (k === "B" && Y.loop) { Y.loop.b = Y.t; seek(Y.loop.a); } if (k === "noloop") Y.loop = null;
  H.$("#ytLoop").textContent = Y.loop ? `${clock(Y.loop.a)} to ${Y.loop.b > Y.loop.a ? clock(Y.loop.b) : "…"}` : "";
}
function onKey(e) {
  if (!Y || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || /^(INPUT|TEXTAREA|SELECT|BUTTON|SUMMARY|A)$/.test(e.target.tagName) || e.target.isContentEditable) return;
  const k = e.key.toLowerCase(), m = { k: "play", " ": "play", j: "back10", l: "fwd10", arrowleft: "back5", arrowright: "fwd5", a: "A", b: "B" }[k];
  const { $ } = H;
  if (m) act(m); else if (k === "[" || k === "]") chapterJump(k === "]" ? 1 : -1); else if (/^[1-8]$/.test(k)) speed(SPEEDS[+k - 1]); else if (k === "n") $("#ytNote").focus(); else if (k === "/") $("#ytFind").focus(); else if (k === "h" && Y.cur >= 0) mark(Y.cur); else if (k === "c" && Y.cur >= 0) claim(Y.cur);
  else if (e.key === ">" || e.key === "<") { const i = SPEEDS.indexOf(Y.w.speed) + (e.key === ">" ? 1 : -1); if (SPEEDS[i]) speed(SPEEDS[i]); } else return;
  e.preventDefault(); e.stopImmediatePropagation();
}

// ---- transcript
async function getTranscript() {
  const { $ } = H, how = $("#ytHow").value;
  if (segs().length && (Object.keys(Y.w.edits).length || Object.keys(Y.w.marks).length || Object.keys(Y.w.checked).length) && !confirm("A new transcript replaces this one. Your corrections, highlights and check marks belong to the old lines and will be cleared. Notes and claims are kept.")) return;
  try { await api("start", { id: Y.id, how: how === "captions" ? "captions" : "sound", model: how === "captions" ? "base" : how, lang: $("#ytLang").value.trim() || "en" }); Y.fresh = true; watchJob(); } catch (e) { say(e.message, true); }
}
async function watchJob() {
  const { $ } = H, y = Y; $("#ytGet").disabled = true; $("#ytStop").hidden = false; $("#ytBar").hidden = false;
  for (;;) {
    let j; try { j = await api("job?id=" + y.id); } catch (e) { j = { running: false, error: e.message }; }
    if (Y !== y) return;
    $("#ytBar i").style.width = (j.pct || 0) + "%";
    if (j.running) { say(j.note); await new Promise(r => setTimeout(r, 900)); if (Y !== y) return; continue; }
    $("#ytGet").disabled = false; $("#ytStop").hidden = true; $("#ytBar").hidden = true;
    if (j.error) { say(j.error, true); return; }
    const it = await api("item?id=" + y.id); if (Y !== y) return;
    newTranscript(it.transcript); say(`Transcript ready: ${segs().length} lines.`); return;
  }
}
function newTranscript(tr) { delete Y.w.fileName; delete Y.w.noteName; Y.tr = tr; Y.w.edits = {}; Y.w.marks = {}; Y.w.checked = {}; if (tr.duration) Y.dur = tr.duration; keep(true); all(); }
export function parseText(t) {
  t = String(t).replace(/\r/g, "").replace(/^﻿/, ""); const out = [];
  const T = "(?:\\d{1,2}:)?\\d{1,2}:\\d{2}(?:[.,]\\d{1,3})?";
  if (t.includes("-->")) {
    for (const b of t.split(/\n{2,}/)) { const m = b.match(new RegExp(`(${T})\\s*-->`)); if (!m) continue; const x = b.slice(b.indexOf("\n", m.index) + 1).replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim(); if (b.indexOf("\n", m.index) > 0 && x && (!out.length || out[out.length - 1].x !== x)) out.push({ t: secs(m[1]), x }); }
    return out;
  }
  let cur = null;
  for (const l of t.split("\n")) { const m = l.trim().match(new RegExp(`^(${T})\\s*(.*)$`)); const rest = m ? m[2].replace(/^(?:\d+ hours?,? ?)?(?:\d+ minutes?,? ?)?(?:\d+ seconds?)(?=\S|\s|$)/, "").trim() : l.trim(); if (m) { cur = { t: secs(m[1]), x: rest }; out.push(cur); } else if (cur && rest) cur.x = (cur.x + " " + rest).trim(); }
  return out.filter(s => s.x);
}
async function useText(t, kind) {
  const s = parseText(t); if (!s.length) return say("No lines with times were found. Copy from YouTube's Show transcript panel with the timestamps on.", true);
  try { newTranscript(await api("transcript", { id: Y.id, kind, lang: H.$("#ytLang").value, segments: s })); H.$("#ytPaste").value = ""; say(`${s.length} lines read.`); } catch (e) { say(e.message, true); }
}
const unchecked = () => Y.tr && !/written by the channel/.test(Y.tr.kind);
function lines() {
  const { $, esc } = H, s = segs(), q = $("#ytFind").value.trim().toLowerCase(), only = $("#ytOnly").checked, ch = (Y.tr && Y.tr.chapters) || [];
  const done = Object.values(Y.w.checked).filter(Boolean).length;
  $("#ytKind").innerHTML = Y.tr && s.length ? `${esc(Y.tr.kind)} · ${esc(Y.tr.lang || "")} · ${s.length} lines${unchecked() ? ` · <b class="yt-un">Unchecked: made by a machine or pasted. Check a line against the video before it is quoted (${done} checked).</b>` : ` · ${done} checked`}` : `<span class="dim">No transcript yet.</span>`;
  let n = 0, c = 0;
  $("#ytLines").innerHTML = s.map((x, i) => {
    let h = ""; while (c < ch.length && ch[c].t <= x.t + .5) h += `<div class="yt-ch">${esc(ch[c++].x)}</div>`;
    const t = text(i), hit = q && t.toLowerCase().includes(q); if (hit) n++;
    if (only && !Y.w.marks[i] && !Y.w.checked[i] && Y.w.edits[i] == null) return "";
    let body = esc(t); if (hit) { const a = t.toLowerCase().indexOf(q); body = esc(t.slice(0, a)) + "<mark>" + esc(t.slice(a, a + q.length)) + "</mark>" + esc(t.slice(a + q.length)); }
    return `${h}<div class="yt-l ${Y.w.marks[i] ? "hl" : ""} ${hit ? "hit" : ""} ${i === Y.cur ? "now" : ""}" data-i="${i}"><button class="yt-at" data-a="seek">${clock(x.t)}</button><span class="yt-x">${body}${Y.w.edits[i] != null ? ` <span class="yt-ed" title="As captured: ${esc(x.x)}">corrected</span>` : ""}</span><span class="yt-b"><button data-a="check" class="${Y.w.checked[i] ? "on" : ""}" title="Checked against the video">✓</button><button data-a="mark" title="Highlight">★</button><button data-a="claim" title="Add as a claim">?</button><button data-a="edit" title="Correct this line">✎</button><button data-a="cite" title="Copy a citation">❝</button></span></div>`;
  }).join("");
  $("#ytHits").textContent = q ? `${n} found` : "";
}
function nextHit() { const h = H.$$(".yt-l.hit"); if (!h.length) return; const el = h[Y.hit++ % h.length], b = H.$("#ytLines"); b.scrollTop = el.offsetTop - b.offsetTop - 40; seek(segs()[+el.dataset.i].t); }
const mark = i => { Y.w.marks[i] = !Y.w.marks[i]; keep(); lines(); };
const claim = i => { Y.w.claims.push({ t: segs()[i].t, x: text(i), status: "to check" }); keep(); claims(); say("Added to claims."); };
export const citation = (tr, t, x) => `“${x}” ${tr.channel || "Unknown channel"}, “${tr.title || tr.id}” (YouTube, ${tr.published || "no date"}), at ${clock(t)}. ${tr.url}&t=${Math.floor(t)}s (accessed ${tr.fetched || today()}).`;
function lineClick(e) {
  const l = e.target.closest(".yt-l"); if (!l) return; const i = +l.dataset.i, a = (e.target.closest("[data-a]") || {}).dataset;
  if (!a) return;
  if (a.a === "seek") seek(segs()[i].t); else if (a.a === "mark") mark(i); else if (a.a === "claim") claim(i);
  else if (a.a === "check") { Y.w.checked[i] = !Y.w.checked[i]; keep(); lines(); }
  else if (a.a === "cite") H.copyText(citation(Y.tr, segs()[i].t, text(i))).then(() => say("Citation copied."), () => say("Copying is blocked here.", true));
  else if (a.a === "edit") { const v = prompt("Correct this line to match what is said:", text(i)); if (v != null) { if (v.trim() && v.trim() !== segs()[i].x) Y.w.edits[i] = v.trim(); else delete Y.w.edits[i]; keep(); lines(); } }
}

// ---- notes, claims, rating, details
function addNote() { const { $ } = H, v = $("#ytNote").value.trim(); if (!v) return; Y.w.notes.push({ t: Math.floor(Y.t), x: v }); Y.w.notes.sort((a, b) => a.t - b.t); $("#ytNote").value = ""; keep(); notes(); }
function notes() {
  const { $, $$, esc } = H, b = $("#ytNotes"), bm = Object.keys(Y.w.marks).filter(i => Y.w.marks[i] && segs()[i]);
  b.innerHTML = Y.w.notes.map((n, i) => `<div class="yt-row"><button class="yt-at" data-s="${n.t}">${clock(n.t)}</button><span>${esc(n.x)}</span><button class="mini" data-x="${i}" title="Delete">×</button></div>`).join("") || `<p class="small dim">None yet.${bm.length ? ` ${bm.length} highlighted lines.` : ""}</p>`;
  $$("[data-s]", b).forEach(x => x.addEventListener("click", () => seek(+x.dataset.s))); $$("[data-x]", b).forEach(x => x.addEventListener("click", () => { Y.w.notes.splice(+x.dataset.x, 1); keep(); notes(); }));
}
const CST = ["to check", "supported", "not supported", "opinion"];
function claims() {
  const { $, $$, esc } = H, b = $("#ytClaims");
  b.innerHTML = Y.w.claims.map((c, i) => `<div class="yt-row"><button class="yt-at" data-s="${c.t}">${clock(c.t)}</button><textarea class="filter" rows="2" data-c="${i}">${esc(c.x)}</textarea><select class="filter sel" data-st="${i}">${CST.map(s => `<option ${s === c.status ? "selected" : ""}>${s}</option>`).join("")}</select><button class="mini" data-x="${i}" title="Delete">×</button></div>`).join("") || `<p class="small dim">None yet.</p>`;
  $$("[data-s]", b).forEach(x => x.addEventListener("click", () => seek(+x.dataset.s))); $$("[data-c]", b).forEach(x => x.addEventListener("input", () => { Y.w.claims[+x.dataset.c].x = x.value; keep(); }));
  $$("[data-st]", b).forEach(x => x.addEventListener("change", () => { Y.w.claims[+x.dataset.st].status = x.value; keep(); })); $$("[data-x]", b).forEach(x => x.addEventListener("click", () => { Y.w.claims.splice(+x.dataset.x, 1); keep(); claims(); }));
}
const rate = () => (Y.w.rating.rel || "") + (Y.w.rating.cred || "");
function ratingLine() { const p = H.byTitle("Source Credibility Framework"); H.$("#ytRp").innerHTML = `${rate() ? `<span class="rating">${H.esc(rate())}</span> ` : ""}${p ? H.pageLink(p) : ""}`; }
function toEvidence() {
  if (!Y.w.claims.length) return say("Mark a claim first.", true);
  const t = Y.tr || { title: Y.w.title }, n = H.addEvidence(Y.w.claims.filter(c => !c.sent).map(c => { c.sent = true; return { fact: c.x, source: `${t.channel || "YouTube"}, “${t.title || Y.id}”, at ${clock(c.t)}`, int: "OSINT", rating: rate() }; }));
  keep(); say(n ? `${n} sent to the evidence table in the Workbench.` : "These claims were already sent.");
}
function meta() {
  const { $, esc } = H, t = Y.tr || {}, r = [["Title", t.title], ["Channel", t.channel], ["Published", t.published], ["Length", t.duration && clock(t.duration)], ["Accessed", t.fetched], ["License", t.license || (t.title ? "Standard YouTube license (none stated)" : "")], ["Link", `https://www.youtube.com/watch?v=${Y.id}`]].filter(x => x[1]);
  $("#ytMeta").innerHTML = `<table class="srctable"><tbody>${r.map(([k, v]) => `<tr><th>${k}</th><td>${k === "Link" ? `<a href="${esc(v)}" target="_blank" rel="noopener noreferrer">${esc(v)}</a>` : esc(v)}</td></tr>`).join("")}</tbody></table>${t.description ? `<details class="small"><summary>Description (by the channel)</summary><p class="yt-desc">${esc(t.description)}</p></details>` : ""}`;
}

// ---- package
function transcriptMd() {
  const t = Y.tr || {}, out = [], s = segs(); let para = [], start = 0;
  s.forEach((x, i) => { if (!para.length) start = x.t; para.push(text(i) + (Y.w.checked[i] ? " ✓" : "")); if (x.t - start >= 30 || i === s.length - 1) { out.push(`**[${clock(start)}]** ${para.join(" ")}`); para = []; } });
  return `# ${t.title || Y.id}\n\n- Channel: ${t.channel || ""}\n- Published: ${t.published || ""}\n- Length: ${t.duration ? clock(t.duration) : ""}\n- Link: https://www.youtube.com/watch?v=${Y.id}\n- Accessed: ${t.fetched || today()}\n- License: ${t.license || "not stated"}\n- Transcript: ${t.kind || ""}, ${t.lang || ""}. ${unchecked() ? "**Unchecked: check a line against the video before it is quoted.** " : ""}Lines Brian checked are marked ✓; ${Object.keys(Y.w.edits).length} lines corrected by him.\n- Personal study copy. Never commit to Git.\n\n## Transcript\n\n${out.join("\n\n")}\n`;
}
async function savePack() {
  const { $, esc } = H; if (!segs().length) return say("Get the transcript first.", true);
  const t = Y.tr, w = Y.w, name = (H.$("#ytFileName").value.trim() || proposed().file).slice(0, 110), note = H.$("#ytNoteName").value.trim() || proposed().note;
  const q = v => `"${String(v == null ? "" : v).replace(/"/g, '""').replace(/^([=+\-@])/, "'$1")}"`;
  const marks = Object.keys(w.marks).filter(i => w.marks[i] && segs()[i]).map(Number);
  const notesMd = `# Notes: ${t.title}\n\n> Brian's notes and rating, made in REACH on ${today()}.\n\n## Rating (Brian's)\n\n${rate() || "not rated"}. ${w.rating.why || ""}\n\n- Corroborates: ${w.rating.corroborates || ""}\n- Conflicts with: ${w.rating.conflicts || ""}\n\n## Notes\n\n${w.notes.map(n => `- [${clock(n.t)}] ${n.x}`).join("\n") || "None."}\n\n## Highlights\n\n${marks.map(i => `- [${clock(segs()[i].t)}] ${text(i)}`).join("\n") || "None."}\n`;
  const csv = [["Time", "Claim", "Status", "Source", "Rating"], ...w.claims.map(c => [clock(c.t), c.x, c.status, `${t.channel}: ${t.title}`, rate()])].map(r => r.map(q).join(",")).join("\r\n");
  try {
    const r = await api("pack", { id: Y.id, name, files: [{ what: "transcript", text: transcriptMd() }, { what: "notes", text: notesMd }, { what: "claims", text: "﻿" + csv }] });
    w.pack = today(); keep(true); say("Saved.");
    $("#ytPackOut").innerHTML = `<p class="small">Saved to <b>${esc(r.folder)}</b>. If you approve it, copy the transcript into <b>01-sources/youtube/</b> (Git ignores that folder), then say to Claude Code:</p><div class="app-say"><code>Ingest the YouTube transcript “${esc(r.name)}” as a source, with the source note “${esc(note)}”.</code></div>`;
  } catch (e) { say(e.message, true); }
}
