"""Read-only lint for the REACH vault (schema section 12). Run: python site/tools/wiki_lint.py [lines per finding]"""
import io,re,os,sys,collections,datetime
sys.stdout.reconfigure(encoding="utf-8"); V=os.path.abspath(os.path.join(os.path.dirname(__file__),"..","..")); os.chdir(V)
R=["is_a","part_of","example_of","supports","contradicts","uses","precedes","defined_in","contrasts_with","applies_to"]
names=set(); pages={}; titles={}
for r,d,f in os.walk("."):
    d[:]=[x for x in d if x not in (".git",".extracts",".obsidian",".trash")]
    for x in f:
        names.add(x.lower())
        if x.endswith(".md"):
            s=io.open(os.path.join(r,x),encoding="utf-8",errors="replace").read().replace("\r\n","\n"); names.add(x[:-3].lower()); pages[os.path.join(r,x)[2:].replace("\\","/")]=s
W={p:s for p,s in pages.items() if p.startswith(("02-wiki/","04-outputs/","05-prompts/","06-workflows/","07-guides/","03-perspectives/")) and not p.endswith("_README.md")}
def fm(s):
    m=re.match(r"---\n(.*?)\n---\n",s,re.S); return m[1] if m else ""
def val(f,k):
    m=re.search(rf"^{k}:[ \t]*(.*)$",f,re.M); return m[1].strip().strip("'\"") if m else None
def lst(f,k):
    m=re.search(rf"^{k}:[ \t]*(\[.*\])?\n((?:[ ]+- .*\n?)*)",f+"\n",re.M); return [x.strip().strip("'\"") for x in re.findall(r"^\s+- (.*)$",m[2],re.M)] if m else None
out=collections.OrderedDict()
def add(k,x): out.setdefault(k,[]).append(x)
al=collections.defaultdict(set); src={}
for p,s in W.items():
    f=fm(s); t=p.rsplit("/",1)[1][:-3]; al[t.lower()].add(t)
    for a in lst(f,"aliases") or []: al[a.lower()].add(t)
    if val(f,"type")=="source-note": src[t]=(val(f,"reliability") or "")+(val(f,"credibility") or "")
res=lambda l:l.strip().lower() in names or l.strip().lower() in al or l.strip().lower().split("/")[-1] in names
linked=collections.Counter(); today=datetime.date.today(); stat=collections.Counter()
for p,s in pages.items():
    if p.startswith("00-meta/templates") : continue
    for l in re.findall(r"\[\[([^\]|#\n]+?)\\?(?:[|#][^\]]*)?\]\]",s):
        l=l.rstrip("\\").strip(); t=p.rsplit("/",1)[1][:-3]
        key=l.lower()
        for q in (al.get(key) or {l}):
            if q!=t and not p.startswith(("00-meta/index","00-meta/log")): linked[q.lower()]+=1
        if not res(l) : add("broken links",f"{p}: {l}")
idx="\n".join(v for k,v in pages.items() if k.startswith("00-meta/index"))
for p,s in W.items():
    f=fm(s); t=p.rsplit("/",1)[1][:-3]; ty=val(f,"type"); b=s[len(f)+8:]; st=val(f,"status"); stat[st]+=1
    if not f: add("no frontmatter",p); continue
    for k in ("type","title","aliases","status","courses","sources","created","updated","verified_on"):
        if not re.search(rf"^{k}:",f,re.M): add("missing property",f"{p}: {k}")
    miss=[k for k in R if not re.search(rf"^{k}:",f,re.M)]
    if miss: add("missing relationships",f"{p}: {','.join(miss)}")
    if val(f,"title")!=t: add("title differs from filename",f"{p}: {val(f,'title')}")
    if st not in("draft","verified","disputed","archived"): add("bad status",f"{p}: {st}")
    if st=="verified" and not val(f,"verified_on"): add("verified without date",p)
    if st=="draft" and val(f,"verified_on"): add("draft with verified_on",p)
    ex={"source-note":["source_type","author","originator","date_published","date_accessed","course","original_file","reliability","credibility","rating_rationale"],"framework":["category"],"technique":["category","hub"],"entity":["entity_type"]}.get(ty,[])
    for k in ex:
        if val(f,k) is None: add("missing type property",f"{p}: {k}")
        elif not val(f,k) and k in("reliability","credibility","category","original_file","entity_type","rating_rationale"): add("empty type property",f"{p}: {k}")
    if ty=="source-note":
        o=val(f,"original_file") or ""
        if o and not os.path.exists(o): add("original_file missing",f"{p}: {o}")
        if "orldview lens" not in b: add("source note without lens",t)
        if not val(f,"bias_check") or "## Bias check" not in b: add("source note without bias check",t)
        if src[t] and not re.search(rf"Rating: {src[t]}",b): add("rating in body differs/missing",f"{t}: {src[t]}")
    if ty in("framework","technique") and "## Worldview lens" not in b: add(f"{ty} without lens section",t)
    if ty in("term","concept") and not re.search(r"\[\^\d+\]",b): add("no citations",p)
    if ty in ("framework","technique"):
        ms=[h for h in("Purpose","Steps","Inputs","Outputs","When to use","Limits","Example") if not re.search(rf"^## {h}",b,re.M)]
        if ms and val(f,"category")!="hub": add("outline gaps",f"{p}: {', '.join(ms)}")
    if st=="draft":
        try:
            if (today-datetime.date.fromisoformat(val(f,"updated"))).days>30: add("stale drafts",f"{p} ({val(f,'updated')})")
        except Exception: add("bad date",p)
    us=re.findall(r"\[\^([\w-]+)\](?!:)",b); de=re.findall(r"^\[\^([\w-]+)\]:(.*)$",b,re.M); dn=[x for x,_ in de]
    for x in set(us)-set(dn): add("footnote undefined",f"{p}: {x}")
    for x in set(dn)-set(us): add("footnote unused",f"{p}: {x}")
    if len(dn)!=len(set(dn)): add("footnote defined twice",p)
    c=collections.Counter(y.strip() for _,y in de)
    for y,n in c.items():
        if n>1: add("duplicate footnote text",f"{p}: {y[:80]}")
    for n,y in de:
        m=re.search(r"\[\[(Source - [^\]|]+)",y)
        g=re.findall(r"\b([A-F][1-6])\b",y)
        if ty!="evaluation" and m and not g: add("footnote without rating",f"{p}: [^{n}]")
        if m and m[1] not in src: add("footnote to missing source note",f"{p}: {m[1]}")
        elif m and len(re.findall(r"\[\[Source",y))==1 and g and src[m[1]] not in g: add("footnote rating differs from note",f"{p}: [^{n}] {g} vs {src[m[1]]} ({m[1]})")
        if m and val(f,"sources") is not None and ty!="source-note" and f"[[{m[1]}]]" not in f and not p.startswith(("05-","06-","07-")): add("cited source not in sources",f"{p}: {m[1]}")
    for k in ("contradicts","contrasts_with"):
        for x in lst(f,k) or []:
            q=re.sub(r"[\[\]]","",x).split("|")[0]; q=(list(al.get(q.lower(),{q})))[0]
            other=[z for pp,z in W.items() if pp.endswith("/"+q+".md")]
            if other:
                back=[re.sub(r"[\[\]]","",y).split("|")[0].lower() for y in lst(fm(other[0]),k) or []]
                if not any(t in al.get(y,{y}) or y==t.lower() for y in back): add(k+" one-way",f"{t} -> {q}")
    for k in R:
        for x in lst(f,k) or []:
            q=re.sub(r"[\[\]]","",x).split("|")[0]
            if q.lower()==t.lower(): add("self relationship",f"{t} {k}")
    if linked[t.lower()]==0 and p.startswith("02-wiki/") : add("orphans",p)
    if p.startswith("02-wiki/"):
        m=re.search(rf"^- \[\[{re.escape(t)}(?:\|[^\]]*)?\]\].*$",idx,re.M)
        if not m: add("not in index",p)
        elif not re.search(rf"\b{st}\b\s*$",m[0]) : add("index status mismatch",f"{t}: page {st}; index …{m[0][-22:]}")
        if m and ty=="source-note" and src[t] not in m[0]: add("index rating mismatch",f"{t}: {src[t]}")
for a,x in al.items():
    if len(x)>1: add("alias collision",f"{a}: {sorted(x)}")
for m in re.findall(r"^- \[\[([^\]|]+)",idx,re.M):
    if not res(m): add("index entry without page",m)
c=collections.Counter(re.findall(r"^- \[\[([^\]|]+)",idx,re.M))
for k,n in c.items():
    if n>1: add("index duplicate",k)
for p,s in W.items():
    if val(fm(s),"status")=="disputed": add("disputed",p)
    if lst(fm(s),"contradicts"): add("contradicts present",p)
print(len(W),"pages",dict(stat))
lim=int(sys.argv[1]) if len(sys.argv)>1 else 12
for k,v in out.items():
    print(f"\n## {k}: {len(v)}")
    for x in v[:lim]: print("  ",x)
