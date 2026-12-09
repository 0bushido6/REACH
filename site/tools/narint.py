"""NARINT workspace tool for REACH. Offline, standard library only, no AI.

The AI work (fetching pages and feeds, reading them, finding narratives) happens in a
Claude Code conversation, run by the `narint` skill (.claude/skills/narint/SKILL.md).
That conversation writes one JSON file per collected item into the NARINT workspace,
which lives in the outbox, OUTSIDE the vault:

    ~/REACH-outbox/narint/
        feeds.txt          Brian's feed list (one URL per line, # for comments)
        inbox/             files Brian drops in for the next collection run
        items/<id>.json    one collected item each (schema below)
        items/<id>.txt     optional full text of the item
        narratives.json    the narratives the items are grouped into
        report/            what `report` builds: narint-report.html and .md

This script only checks and displays that data. It never calls the internet or an AI,
and it never writes in the vault.

    python site/tools/narint.py init        create the workspace
    python site/tools/narint.py check       validate items and narratives
    python site/tools/narint.py list        one line per item
    python site/tools/narint.py countries   country names the map knows
    python site/tools/narint.py report      build the offline HTML and Markdown report
"""
import datetime
import html
import io
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ATLAS = os.path.join(HERE, "..", "assets", "vendor", "world-atlas", "countries-110m.json")
WS = os.environ.get("REACH_NARINT") or os.path.join(os.path.expanduser("~"), "REACH-outbox", "narint")
ITEMS = os.path.join(WS, "items")
NARR = os.path.join(WS, "narratives.json")
REPORT = os.path.join(WS, "report")

ITEM_REQUIRED = ["id", "collected", "input", "outlet", "title", "rating", "places",
                 "narratives", "worldview", "perspective"]
INPUTS = {"url", "file", "feed", "social"}
OUTLET_TYPES = {"state media", "news", "social", "blog", "official", "think tank", "other"}
WORLDVIEW_KEYS = ["god", "reality", "truth", "purpose", "humanity"]
PLACE_ROLES = {"subject", "origin", "audience"}

# Common names -> the names used in the map file (Natural Earth 1:110m).
ALIASES = {
    "united states": "United States of America", "usa": "United States of America",
    "us": "United States of America", "u.s.": "United States of America", "america": "United States of America",
    "uk": "United Kingdom", "britain": "United Kingdom", "great britain": "United Kingdom", "england": "United Kingdom",
    "scotland": "United Kingdom", "wales": "United Kingdom", "northern ireland": "United Kingdom",
    "bosnia and herzegovina": "Bosnia and Herz.", "bosnia": "Bosnia and Herz.",
    "central african republic": "Central African Rep.", "car": "Central African Rep.",
    "democratic republic of the congo": "Dem. Rep. Congo", "drc": "Dem. Rep. Congo", "dr congo": "Dem. Rep. Congo",
    "republic of the congo": "Congo", "congo-brazzaville": "Congo",
    "dominican republic": "Dominican Rep.", "equatorial guinea": "Eq. Guinea", "south sudan": "S. Sudan",
    "north macedonia": "Macedonia", "ivory coast": "Côte d'Ivoire", "cote d'ivoire": "Côte d'Ivoire",
    "eswatini": "eSwatini", "swaziland": "eSwatini", "western sahara": "W. Sahara",
    "solomon islands": "Solomon Is.", "falkland islands": "Falkland Is.", "czech republic": "Czechia",
    "türkiye": "Turkey", "turkiye": "Turkey", "burma": "Myanmar", "east timor": "Timor-Leste",
    "gaza": "Palestine", "gaza strip": "Palestine", "west bank": "Palestine", "palestinian territories": "Palestine",
    "dprk": "North Korea", "rok": "South Korea", "korea": "South Korea", "russian federation": "Russia",
    "prc": "China", "people's republic of china": "China", "uae": "United Arab Emirates", "holland": "Netherlands",
    "persia": "Iran", "syrian arab republic": "Syria", "lao pdr": "Laos", "viet nam": "Vietnam",
    "northern cyprus": "N. Cyprus",
}


def die(msg):
    print("narint: " + msg)
    sys.exit(1)


def load_json(path):
    with io.open(path, encoding="utf-8") as f:
        return json.load(f)


# ------------------------------------------------------------------ map geometry

def atlas_paths(width=960, height=470):
    """Decode the TopoJSON country file into SVG paths (equirectangular, Antarctica dropped)."""
    topo = load_json(ATLAS)
    sx, sy = topo["transform"]["scale"]
    tx, ty = topo["transform"]["translate"]
    arcs = []
    for arc in topo["arcs"]:
        x = y = 0
        pts = []
        for dx, dy in arc:
            x += dx
            y += dy
            pts.append((x * sx + tx, y * sy + ty))
        arcs.append(pts)
    lat_top, lat_bot = 84.0, -58.0

    def proj(lon, lat):
        return ((lon + 180.0) / 360.0 * width, (lat_top - lat) / (lat_top - lat_bot) * height)

    def ring(idx):
        pts = []
        for i in idx:
            a = arcs[i] if i >= 0 else list(reversed(arcs[~i]))
            pts.extend(a if not pts else a[1:])
        # Unwrap rings that cross the date line, then draw a shifted copy so both sides show
        # (the SVG viewBox clips what falls outside).
        un = [pts[0]]
        for lon, lat in pts[1:]:
            prev = un[-1][0]
            while lon - prev > 180:
                lon -= 360
            while lon - prev < -180:
                lon += 360
            un.append((lon, lat))
        copies = [0]
        if max(p[0] for p in un) > 180:
            copies.append(-360)
        if min(p[0] for p in un) < -180:
            copies.append(360)
        return "".join("M" + "L".join("%.1f,%.1f" % proj(lon + s, lat) for lon, lat in un) + "Z" for s in copies)

    out = {}
    for g in topo["objects"]["countries"]["geometries"]:
        name = g["properties"]["name"]
        if name in ("Antarctica", "Fr. S. Antarctic Lands"):
            continue
        polys = g["arcs"] if g["type"] == "MultiPolygon" else [g["arcs"]]
        out[name] = "".join(ring(r) for poly in polys for r in poly)
    return out, width, height


def country_names():
    topo = load_json(ATLAS)
    return sorted(g["properties"]["name"] for g in topo["objects"]["countries"]["geometries"])


def map_name(country, known):
    if not country:
        return None
    if country in known:
        return country
    a = ALIASES.get(country.strip().lower())
    if a:
        return a
    for k in known:
        if k.lower() == country.strip().lower():
            return k
    return None


# ------------------------------------------------------------------ data

def load_all():
    if not os.path.isdir(ITEMS):
        die("no workspace yet; run: python site/tools/narint.py init")
    items = []
    for fn in sorted(os.listdir(ITEMS)):
        if fn.endswith(".json"):
            try:
                it = load_json(os.path.join(ITEMS, fn))
            except ValueError as e:
                die("%s is not valid JSON: %s" % (fn, e))
            it["_file"] = fn
            txt = os.path.join(ITEMS, fn[:-5] + ".txt")
            it["_has_text"] = os.path.exists(txt)
            items.append(it)
    narrs = load_json(NARR) if os.path.exists(NARR) else []
    return items, narrs


def check(items, narrs, quiet=False):
    known = set(country_names())
    problems, warnings = [], []
    nids = set()
    for n in narrs:
        for k in ("id", "title", "summary"):
            if not n.get(k):
                problems.append("narrative %r: missing %s" % (n.get("id"), k))
        if n.get("id") in nids:
            problems.append("narrative id %r used twice" % n.get("id"))
        nids.add(n.get("id"))
    seen = set()
    for it in items:
        f = it["_file"]
        for k in ITEM_REQUIRED:
            if k not in it:
                problems.append("%s: missing %s" % (f, k))
        if it.get("id") in seen:
            problems.append("%s: id %r used twice" % (f, it.get("id")))
        seen.add(it.get("id"))
        if it.get("id") and f != it["id"] + ".json":
            warnings.append("%s: file name does not match id %r" % (f, it["id"]))
        if it.get("input") not in INPUTS:
            problems.append("%s: input must be one of %s" % (f, sorted(INPUTS)))
        if it.get("outlet_type") and it["outlet_type"] not in OUTLET_TYPES:
            warnings.append("%s: unusual outlet_type %r" % (f, it["outlet_type"]))
        try:
            datetime.date.fromisoformat(str(it.get("collected", ""))[:10])
        except ValueError:
            problems.append("%s: collected must be a date (YYYY-MM-DD)" % f)
        r = it.get("rating") or {}
        if not re.fullmatch(r"[A-F]", str(r.get("reliability", ""))) or not re.fullmatch(r"[1-6]", str(r.get("credibility", ""))):
            problems.append("%s: rating needs reliability A-F and credibility 1-6" % f)
        if not r.get("rationale"):
            warnings.append("%s: rating has no rationale" % f)
        for p in it.get("places", []):
            if p.get("role") not in PLACE_ROLES:
                warnings.append("%s: place %r role should be one of %s" % (f, p.get("name"), sorted(PLACE_ROLES)))
            if p.get("country") and not map_name(p["country"], known):
                warnings.append("%s: country %r is not on the map (listed as unmapped)" % (f, p["country"]))
        for n in it.get("narratives", []):
            if n.get("narrative_id") not in nids:
                problems.append("%s: narrative_id %r is not in narratives.json" % (f, n.get("narrative_id")))
        wv = it.get("worldview") or {}
        for k in WORLDVIEW_KEYS:
            if k not in wv:
                warnings.append("%s: worldview.%s missing (use \"not stated\" if the item says nothing)" % (f, k))
        if not it.get("quotes"):
            warnings.append("%s: no quotes; the perspective should be backed by quoted evidence" % f)
    if not quiet:
        for p in problems:
            print("PROBLEM  " + p)
        for w in warnings:
            print("warning  " + w)
        print("%d items, %d narratives: %d problems, %d warnings" % (len(items), len(narrs), len(problems), len(warnings)))
    return problems


# ------------------------------------------------------------------ report

def public(it):
    return {k: v for k, v in it.items() if not k.startswith("_")}


def build_markdown(items, narrs, known):
    by_n = {n["id"]: [] for n in narrs}
    for it in items:
        for n in it.get("narratives", []):
            by_n.setdefault(n["narrative_id"], []).append(it)
    out = ["# NARINT report", "",
           "Built %s from %d items and %d narratives in `~/REACH-outbox/narint/`. "
           "NARINT items are **not vault sources**; one becomes a source only when Brian files it in `01-sources/`. "
           "Worldview and perspective lines are the AI's reading under Brian's framework, for his review." %
           (datetime.date.today().isoformat(), len(items), len(narrs)), ""]
    for n in sorted(narrs, key=lambda n: -len(by_n.get(n["id"], []))):
        its = by_n.get(n["id"], [])
        out += ["## %s" % n["title"], "", n.get("summary", ""), "",
                "- **Items:** %d; first seen %s" % (len(its), min([i["collected"][:10] for i in its] or ["-"]))]
        actors = sorted({a for i in its for x in i["narratives"] if x["narrative_id"] == n["id"] for a in x.get("actors", [])})
        auds = sorted({x.get("audience", "") for i in its for x in i["narratives"] if x["narrative_id"] == n["id"]} - {""})
        places = sorted({map_name(p.get("country"), known) or p.get("country") or p.get("name") for i in its for p in i.get("places", [])} - {None, ""})
        out += ["- **Actors:** " + (", ".join(actors) or "-"), "- **Audiences:** " + ("; ".join(auds) or "-"),
                "- **Places:** " + (", ".join(places) or "-"), "", "**Perspectives being pushed**", ""]
        for i in its:
            out.append("- %s (%s, %s%s): %s" % (i["title"], i["outlet"], i["rating"]["reliability"], i["rating"]["credibility"],
                                               ("[link](%s)" % i["url"]) if i.get("url") else "no link", ) + "")
            out.append("  - " + i.get("perspective", ""))
            for q in i.get("quotes", [])[:2]:
                out.append("  - \"%s\"%s" % (q.get("text", ""), (" (" + q["where"] + ")") if q.get("where") else ""))
        out += ["", "**Worldview (five questions)**", ""]
        for k in WORLDVIEW_KEYS:
            vals = sorted({(i.get("worldview") or {}).get(k, "") for i in its} - {"", "not stated"})
            out.append("- **%s:** %s" % (k.capitalize(), " / ".join(vals) or "not stated"))
        conf = sorted({(i.get("worldview") or {}).get("conflict", "") for i in its} - {""})
        agr = sorted({(i.get("worldview") or {}).get("agree", "") for i in its} - {""})
        if agr:
            out.append("- **Agrees with Brian's framework:** " + " / ".join(agr))
        if conf:
            out.append("- **Conflicts with Brian's framework:** " + " / ".join(conf))
        out.append("")
    return "\n".join(out) + "\n"


HTML_TEMPLATE = r"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>REACH NARINT</title>
<style>
:root{--bg:#0a0e13;--panel:#111821;--line:#223040;--ink:#d8e2ec;--ink2:#93a4b5;--muted:#62737f;--accent:#38d6e8;
--h0:#16212c;--h1:#123f4a;--h2:#13606f;--h3:#178396;--h4:#2bb2c4;--h5:#7fe3ee;--warn:#f2b84b}
@media (prefers-color-scheme: light){:root:not([data-theme="dark"]){--bg:#f6f8fa;--panel:#fff;--line:#d5dde5;--ink:#15202b;--ink2:#3f5161;--muted:#6b7b88;--accent:#0b7f91;
--h0:#e9eef2;--h1:#cdebf0;--h2:#98d6e0;--h3:#5bb9c8;--h4:#23909f;--h5:#0b5e6b;--warn:#a86a00}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.5 system-ui,Segoe UI,sans-serif}
header{padding:16px;border-bottom:1px solid var(--line);display:flex;flex-wrap:wrap;gap:12px;align-items:baseline}
h1{font-size:18px;margin:0;letter-spacing:.06em}h1 b{color:var(--accent)}h2{font-size:15px;margin:0 0 8px}
.note{color:var(--ink2);font-size:12px}.tabs{display:flex;gap:6px;flex-wrap:wrap;padding:10px 16px;border-bottom:1px solid var(--line)}
.tabs button,.ctl button{background:var(--panel);color:var(--ink2);border:1px solid var(--line);border-radius:6px;padding:5px 10px;cursor:pointer;font:inherit}
.tabs button[aria-selected=true]{color:var(--ink);border-color:var(--accent)}
main{padding:16px;max-width:1200px;margin:0 auto}section{display:none}section.on{display:block}
.panel{background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:14px;margin-bottom:14px}
.ctl{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:10px;color:var(--ink2)}
svg{width:100%;height:auto;display:block}.country{stroke:var(--bg);stroke-width:.5}.country:hover{stroke:var(--ink);stroke-width:1}
.legend{display:flex;gap:4px;align-items:center;font-size:12px;color:var(--ink2);margin-top:8px}.legend i{width:26px;height:10px;display:inline-block;border-radius:2px}
table{border-collapse:collapse;width:100%;font-size:13px}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--line);vertical-align:top}
th{color:var(--ink2);font-weight:600}a{color:var(--accent)}.chip{font-family:Consolas,monospace;font-size:12px;border:1px solid var(--line);border-radius:4px;padding:0 4px}
.tip{position:fixed;pointer-events:none;background:var(--panel);border:1px solid var(--line);border-radius:6px;padding:6px 8px;font-size:12px;display:none;max-width:280px;z-index:5}
.wrap{overflow-x:auto}.q{color:var(--ink2);font-style:italic}.warn{color:var(--warn)}
#detail li{margin-bottom:4px}
</style></head><body>
<header><h1><b>REACH</b> NARINT</h1><span class="note">Built __BUILT__ · __NITEMS__ items · __NNARR__ narratives · offline, no AI · items are not vault sources</span></header>
<div class="tabs" role="tablist">
<button data-t="map" aria-selected="true">Map</button><button data-t="graph">Narrative graph</button>
<button data-t="wv">Worldviews active</button><button data-t="persp">Perspectives pushed</button><button data-t="feed">Feed</button></div>
<main>
<div class="ctl"><label>Window: <select id="win"><option value="7">last 7 days (to newest item)</option><option value="30">last 30 days</option><option value="90">last 90 days</option><option value="0" selected>all</option></select></label>
<label>Narrative: <select id="nf"><option value="">all</option></select></label><span id="count" class="note"></span></div>
<section id="map" class="on"><div class="panel"><h2>Where narratives are being built</h2>
<div class="note">Each country is shaded by the number of items that name it (as subject, origin or audience) in the window. Click a country to list its items.</div>
<div class="wrap"><svg id="mapsvg" viewBox="0 0 __W__ __H__" role="img" aria-label="World map shaded by NARINT item count"></svg></div>
<div class="legend" id="legend"></div><div id="unmapped" class="note"></div></div>
<div class="panel" id="detail"><span class="note">Click a country.</span></div></section>
<section id="graph"><div class="panel"><h2>Narrative connections</h2>
<div class="note">Circles are narratives, sized by item count. A line joins two narratives that share an actor, theme, audience or channel; hover a line to see what they share.</div>
<div class="wrap"><svg id="gsvg" viewBox="0 0 900 560" role="img" aria-label="Narrative connection graph"></svg></div></div></section>
<section id="wv"><div class="panel"><h2>Worldviews active</h2><div class="note">What each narrative assumes about God, reality, truth, purpose and humanity, beside Brian's Biblical Christian Worldview Framework. The AI's reading for Brian's review.</div><div class="wrap"><table id="wvt"></table></div></div></section>
<section id="persp"><div class="panel"><h2>Perspectives being pushed</h2><div class="note">The view of the world each item asks its audience to adopt, with the quoted evidence.</div><div id="pl"></div></div></section>
<section id="feed"><div class="panel"><h2>Feed</h2><div class="wrap"><table id="ft"></table></div></div></section>
</main><div class="tip" id="tip"></div>
<script id="data" type="application/json">__DATA__</script>
<script>
const D=JSON.parse(document.getElementById('data').textContent);
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const tip=$('#tip');function showTip(e,h){tip.innerHTML=h;tip.style.display='block';tip.style.left=Math.min(e.clientX+12,innerWidth-300)+'px';tip.style.top=(e.clientY+12)+'px'}function hideTip(){tip.style.display='none'}
document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>{document.querySelectorAll('.tabs button').forEach(x=>x.setAttribute('aria-selected',x===b));document.querySelectorAll('section').forEach(s=>s.classList.toggle('on',s.id===b.dataset.t))});
const NB={};D.narratives.forEach(n=>NB[n.id]=n);D.narratives.forEach(n=>{$('#nf').insertAdjacentHTML('beforeend',`<option value="${esc(n.id)}">${esc(n.title)}</option>`)});
const latest=D.items.reduce((m,i)=>i.collected>m?i.collected:m,'0000');
function sel(){const w=+$('#win').value,nf=$('#nf').value;let cut='';if(w){const d=new Date(latest.slice(0,10));d.setDate(d.getDate()-w);cut=d.toISOString().slice(0,10)}
return D.items.filter(i=>(!cut||i.collected.slice(0,10)>=cut)&&(!nf||i.narratives.some(n=>n.narrative_id===nf)))}
const RAMP=['--h1','--h2','--h3','--h4','--h5'].map(v=>getComputedStyle(document.documentElement).getPropertyValue(v).trim());
function render(){const its=sel();$('#count').textContent=its.length+' items in view';drawMap(its);drawGraph(its);drawWV(its);drawPersp(its);drawFeed(its)}
function drawMap(its){const c={},unm={};its.forEach(i=>{const seen=new Set();(i.places||[]).forEach(p=>{const m=p.map;if(m){if(!seen.has(m)){seen.add(m);(c[m]=c[m]||[]).push(i)}}else{const k=p.country||p.name;(unm[k]=unm[k]||0);unm[k]++}})});
const max=Math.max(1,...Object.values(c).map(a=>a.length)),K=Math.min(5,max);const bin=n=>n?Math.min(K-1,Math.floor((n-1)*K/max)):-1;const col=b=>RAMP[K>1?Math.round(b*4/(K-1)):4];
$('#mapsvg').innerHTML=Object.entries(D.paths).map(([k,d])=>{const n=(c[k]||[]).length,b=bin(n);return `<path class="country" d="${d}" data-k="${esc(k)}" fill="${b<0?'var(--h0)':col(b)}"></path>`}).join('');
$('#mapsvg').querySelectorAll('path').forEach(p=>{const k=p.dataset.k,a=c[k]||[];p.onmousemove=e=>showTip(e,`<b>${esc(k)}</b><br>${a.length} item${a.length==1?'':'s'}`);p.onmouseleave=hideTip;
p.onclick=()=>{$('#detail').innerHTML=`<h2>${esc(k)}: ${a.length} item${a.length==1?'':'s'}</h2>`+(a.length?'<ul>'+a.map(i=>`<li>${esc(i.collected.slice(0,10))} · ${esc(i.outlet)} · ${i.url?`<a href="${esc(i.url)}">${esc(i.title)}</a>`:esc(i.title)} <span class="note">(${i.narratives.map(n=>esc((NB[n.narrative_id]||{}).title||n.narrative_id)).join('; ')})</span></li>`).join('')+'</ul>':'<span class="note">No items in this window.</span>')}});
const steps=[];for(let b=0;b<K;b++){const lo=Math.floor(b*max/K)+1,hi=Math.floor((b+1)*max/K);steps.push(`<i style="background:${col(b)}"></i>${lo}${hi>lo?'–'+hi:''}`)}
$('#legend').innerHTML='<i style="background:var(--h0)"></i>0 '+steps.join(' ');
const u=Object.entries(unm);$('#unmapped').innerHTML=u.length?'Not on the map (no country or a territory too small for the 1:110m outlines): '+u.map(([k,n])=>esc(k)+' ('+n+')').join(', '):''}
function drawGraph(its){const ns={};its.forEach(i=>i.narratives.forEach(x=>{const n=ns[x.narrative_id]=ns[x.narrative_id]||{id:x.narrative_id,count:0,keys:{}};n.count++;
(x.actors||[]).forEach(a=>n.keys['actor: '+a]=1);(x.themes||[]).forEach(a=>n.keys['theme: '+a]=1);if(x.audience)n.keys['audience: '+x.audience]=1;if(x.channel)n.keys['channel: '+x.channel]=1}));
const L=Object.values(ns),W=900,H=560,R=Math.min(W,H)/2-90;L.forEach((n,k)=>{const a=2*Math.PI*k/Math.max(1,L.length)-Math.PI/2;n.x=L.length==1?W/2:W/2+R*Math.cos(a);n.y=L.length==1?H/2:H/2+R*Math.sin(a)});
let s='';for(let a=0;a<L.length;a++)for(let b=a+1;b<L.length;b++){const sh=Object.keys(L[a].keys).filter(k=>L[b].keys[k]);if(sh.length)s+=`<line x1="${L[a].x}" y1="${L[a].y}" x2="${L[b].x}" y2="${L[b].y}" stroke="var(--line)" stroke-width="${Math.min(8,1+sh.length)}" data-s="${esc(sh.join('\n'))}"></line>`}
const mx=Math.max(1,...L.map(n=>n.count));L.forEach(n=>{const r=10+22*Math.sqrt(n.count/mx),t=(NB[n.id]||{}).title||n.id;s+=`<g><circle cx="${n.x}" cy="${n.y}" r="${r}" fill="var(--h3)" stroke="var(--bg)" stroke-width="2"><title>${esc(t)}: ${n.count} items</title></circle><text x="${n.x}" y="${n.y+r+14}" text-anchor="middle" fill="var(--ink)" font-size="12">${esc(t.length>34?t.slice(0,33)+'…':t)}</text></g>`});
$('#gsvg').innerHTML=s||'<text x="20" y="30" fill="var(--ink2)">No narratives in this window.</text>';
$('#gsvg').querySelectorAll('line').forEach(l=>{l.onmousemove=e=>{l.setAttribute('stroke','var(--accent)');showTip(e,'<b>Shared</b><br>'+esc(l.dataset.s).replace(/\n/g,'<br>'))};l.onmouseleave=()=>{l.setAttribute('stroke','var(--line)');hideTip()}})}
const Q=['god','reality','truth','purpose','humanity'];
function uniq(a){return [...new Set(a.filter(x=>x&&x!=='not stated'))]}
function drawWV(its){const by={};its.forEach(i=>i.narratives.forEach(x=>(by[x.narrative_id]=by[x.narrative_id]||[]).push(i)));
let h='<tr><th>Narrative</th>'+Q.map(q=>`<th>${q[0].toUpperCase()+q.slice(1)}</th>`).join('')+'<th>Agrees with Brian\'s framework</th><th>Conflicts with it</th></tr>';
Object.entries(by).forEach(([id,a])=>{h+=`<tr><td><b>${esc((NB[id]||{}).title||id)}</b><br><span class="note">${a.length} items</span></td>`+Q.map(q=>`<td>${uniq(a.map(i=>(i.worldview||{})[q])).map(esc).join('<hr>')||'<span class="note">not stated</span>'}</td>`).join('')+`<td>${uniq(a.map(i=>(i.worldview||{}).agree)).map(esc).join('<hr>')}</td><td class="warn">${uniq(a.map(i=>(i.worldview||{}).conflict)).map(esc).join('<hr>')}</td></tr>`});
$('#wvt').innerHTML=h}
function drawPersp(its){const by={};its.forEach(i=>i.narratives.forEach(x=>(by[x.narrative_id]=by[x.narrative_id]||[]).push([i,x])));
$('#pl').innerHTML=Object.entries(by).map(([id,a])=>`<h2 style="margin-top:14px">${esc((NB[id]||{}).title||id)}</h2><p class="note">${esc((NB[id]||{}).summary||'')}</p><ul>`+a.map(([i,x])=>`<li><b>${esc(i.perspective)}</b><br><span class="note">Audience: ${esc(x.audience||'not stated')} · Channel: ${esc(x.channel||i.outlet)} · ${esc(i.outlet)} <span class="chip">${esc(i.rating.reliability+i.rating.credibility)}</span> ${i.url?`<a href="${esc(i.url)}">source</a>`:''}</span>`+(i.quotes||[]).map(q=>`<div class="q">“${esc(q.text)}”${q.where?' ('+esc(q.where)+')':''}</div>`).join('')+'</li>').join('')+'</ul>').join('')||'<span class="note">No items in this window.</span>'}
function drawFeed(its){$('#ft').innerHTML='<tr><th>Collected</th><th>Item</th><th>Outlet</th><th>Rating</th><th>Narratives</th><th>Places</th></tr>'+its.slice().sort((a,b)=>b.collected.localeCompare(a.collected)).map(i=>`<tr><td>${esc(i.collected.slice(0,10))}</td><td>${i.url?`<a href="${esc(i.url)}">${esc(i.title)}</a>`:esc(i.title)}<br><span class="note">${esc(i.input)}${i.published?' · published '+esc(i.published):''}</span></td><td>${esc(i.outlet)}<br><span class="note">${esc(i.outlet_type||'')}</span></td><td><span class="chip" title="${esc(i.rating.rationale||'')}">${esc(i.rating.reliability+i.rating.credibility)}</span></td><td>${i.narratives.map(n=>esc((NB[n.narrative_id]||{}).title||n.narrative_id)).join('<br>')}</td><td>${(i.places||[]).map(p=>esc(p.name)+(p.role?' <span class="note">'+esc(p.role)+'</span>':'')).join('<br>')}</td></tr>`).join('')}
$('#win').onchange=render;$('#nf').onchange=render;render();
</script></body></html>
"""


def build_html(items, narrs, known):
    paths, w, h = atlas_paths()
    data_items = []
    for it in items:
        d = public(it)
        d["places"] = [dict(p, map=map_name(p.get("country"), known)) for p in d.get("places", [])]
        d["collected"] = str(d.get("collected", ""))
        data_items.append(d)
    data = {"items": data_items, "narratives": narrs, "paths": paths}
    blob = json.dumps(data, ensure_ascii=False).replace("</", "<\\/")
    return (HTML_TEMPLATE.replace("__DATA__", blob).replace("__W__", str(w)).replace("__H__", str(h))
            .replace("__BUILT__", html.escape(datetime.datetime.now().strftime("%Y-%m-%d %H:%M")))
            .replace("__NITEMS__", str(len(items))).replace("__NNARR__", str(len(narrs))))


# ------------------------------------------------------------------ commands

FEEDS_TEMPLATE = """# NARINT feed list. One RSS or Atom feed URL per line; text after # is a comment.
# The narint skill reads this list when Brian says "run the feeds". The site never fetches it.
# Example:
# https://example.com/rss.xml   # outlet name, why it is watched
"""


def cmd_init():
    for d in (WS, ITEMS, REPORT, os.path.join(WS, "inbox"), os.path.join(WS, "inbox", "done")):
        os.makedirs(d, exist_ok=True)
    f = os.path.join(WS, "feeds.txt")
    if not os.path.exists(f):
        io.open(f, "w", encoding="utf-8").write(FEEDS_TEMPLATE)
    if not os.path.exists(NARR):
        io.open(NARR, "w", encoding="utf-8").write("[]\n")
    print("workspace ready: " + WS)


def cmd_list(items, narrs):
    nt = {n["id"]: n["title"] for n in narrs}
    for it in sorted(items, key=lambda i: str(i.get("collected"))):
        r = it.get("rating", {})
        print("%s  %-28s %s%s  %-30s  %s" % (str(it.get("collected"))[:10], it.get("id", "")[:28], r.get("reliability", "?"),
              r.get("credibility", "?"), it.get("outlet", "")[:30],
              "; ".join(nt.get(n.get("narrative_id"), n.get("narrative_id", "?")) for n in it.get("narratives", []))))
    print("%d items, %d narratives" % (len(items), len(narrs)))


def cmd_report(items, narrs):
    if check(items, narrs, quiet=True):
        check(items, narrs)
        die("fix the problems above first")
    known = set(country_names())
    os.makedirs(REPORT, exist_ok=True)
    h = os.path.join(REPORT, "narint-report.html")
    m = os.path.join(REPORT, "narint-report.md")
    io.open(h, "w", encoding="utf-8").write(build_html(items, narrs, known))
    io.open(m, "w", encoding="utf-8").write(build_markdown(items, narrs, known))
    print("wrote " + h)
    print("wrote " + m)


def main():
    cmd = sys.argv[1] if len(sys.argv) > 1 else "help"
    if cmd == "init":
        return cmd_init()
    if cmd == "countries":
        return print("\n".join(country_names()))
    if cmd in ("check", "list", "report"):
        items, narrs = load_all()
        if cmd == "check":
            sys.exit(1 if check(items, narrs) else 0)
        return cmd_list(items, narrs) if cmd == "list" else cmd_report(items, narrs)
    print(__doc__)


if __name__ == "__main__":
    main()
