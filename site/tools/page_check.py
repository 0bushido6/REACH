"""Read-only check of pages updated on a day: links, footnotes, ratings, and quotes against .extracts/. Run: python site/tools/page_check.py YYYY-MM-DD"""
import io,re,os,sys,glob,collections
sys.stdout.reconfigure(encoding="utf-8"); V=os.path.abspath(os.path.join(os.path.dirname(__file__),"..","..")); DAY=sys.argv[1]; os.chdir(V)
names={};al=collections.defaultdict(set);pages={}
for r,d,f in os.walk("."):
    if ".git" in r or ".extracts" in r: continue
    for x in f:
        names[x.lower()]=1
        if x.endswith(".md"):
            s=io.open(os.path.join(r,x),encoding="utf-8",errors="replace").read().replace("\r\n","\n"); names[x[:-3].lower()]=1; pages[os.path.join(r,x)]=s
            if "02-wiki" in r or "05-" in r:
                m=re.search(r"\naliases:\n((?:  - .*\n)+)",s); al[x[:-3].lower()].add(x)
                for a in re.findall(r"  - (.*)",m[1]) if m else []: al[a.strip("\"' ").lower()].add(x)
new={p:s for p,s in pages.items() if (f"\nupdated: {DAY}" in s and "02-wiki" in p)}
print(len(new),"pages")
for a,x in al.items():
    if len(x)>1: print("COLLISION",a,x)
norm=lambda t:re.sub(r"[^a-z0-9]","",t.lower().replace("ﬁ","fi").replace("ﬂ","fl"))
T=norm(" ".join(io.open(f,encoding="utf-8",errors="replace").read() for f in glob.glob(".extracts/**/*.txt",recursive=True)+glob.glob("01-sources/**/*.md",recursive=True)))
for p,s in new.items():
    for l in re.findall(r"\[\[([^\]|#]+)",s):
        if l.strip(" \\").lower() not in names and l.strip(" \\").lower() not in al: print("LINK",os.path.basename(p),l)
    us=set(re.findall(r"\[\^(\d+)\](?!:)",s)); de=re.findall(r"^\[\^(\d+)\]:",s,re.M)
    if us!=set(de) or len(de)!=len(set(de)): print("FN",p,us^set(de))
    for l in re.findall(r"^\[\^\d+\]:.*$",s,re.M):
        if not re.search(r"\([A-F]\d\)\.?$",l.strip()): print("RATE",os.path.basename(p),l[-60:])
    if re.search(r"\{[A-Z]+\|",s): print("UNRES",p)
    if f"created: {DAY}" in s:
        for q in re.findall(r'"([^"\n]{18,})"',s.split("---\n",2)[2]):
            for part in re.split(r"\.\.\.|\[[^\]]*\]",q):
                n=norm(part)
                if len(n)>14 and n not in T: print("QUOTE",os.path.basename(p),"|",part[:110])
