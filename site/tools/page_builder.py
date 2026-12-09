"""Helpers that write draft pages and source notes in the schema format. Imported by a batch script; the AI writes drafts only."""
import io,re,os
V=os.path.abspath(os.path.join(os.path.dirname(__file__),"..","..")); import datetime; T=datetime.date.today().isoformat(); COURSE="SAIL"; FOLDER="sail"
SRC={}  # caller fills: key -> (source note title, rating or None)
def rating(k):
    if SRC[k][1]: return SRC[k][1]
    s=io.open(os.path.join(V,"02-wiki","source-notes",SRC[k][0]+".md"),encoding="utf-8").read()
    return re.search(r"^reliability: (\w)",s,re.M)[1]+re.search(r"^credibility: (\d)",s,re.M)[1]
DIR={"term":"terms","concept":"concepts","framework":"frameworks","technique":"techniques","entity":"entities","source-note":"source-notes"}
RELS=["is_a","part_of","example_of","supports","contradicts","uses","precedes","defined_in","contrasts_with","applies_to"]
def q(x): return "'"+x.replace("'","''")+"'"
def lst(k,v): return f"{k}: []\n" if not v else f"{k}:\n"+"".join(f'  - "{x}"\n' for x in v)
def footnotes(body,start=1):
    seen={};n=[start-1]
    def f(m):
        key=(m[1],m[2].strip())
        if key not in seen: n[0]+=1; seen[key]=n[0]
        return f"[^{seen[key]}]"
    body=re.sub(r"\{([A-Z0-9]+)\|([^}]*)\}",f,body)
    fn="".join(f"[^{i}]: [[{SRC[k][0]}]], {l} ({rating(k)}).\n" for (k,l),i in seen.items())
    used=[]
    for (k,_l) in seen:
        if SRC[k][0] not in used: used.append(SRC[k][0])
    return body,fn,used
CREATED=[]
def page(t,title,body,summary,aliases=(),rels=None,extra="",related=()):
    assert not re.search(r'[\\/:?*"<>|]',title),title
    p=os.path.join(V,"02-wiki",DIR[t],title+".md"); assert not os.path.exists(p) or T in io.open(p,encoding="utf-8").read(),title
    b,fn,used=footnotes(body.strip())
    rels=dict(rels or {}); 
    if t=="term" or "defined_in" not in rels:
        if t!="entity" or "defined_in" in rels: rels.setdefault("defined_in",[u for u in used if "Worldview" not in u])
    y=f"---\ntype: {t}\ntitle: {title}\n"+lst("aliases",aliases)+"status: draft\n"+lst("courses",[]).replace("courses: []","courses:\n  - "+COURSE)+lst("sources",[f"[[{u}]]" for u in used])+f"created: {T}\nupdated: {T}\nverified_on:\n"+extra
    for r in RELS: y+=lst(r,[f"[[{x}]]" for x in rels.get(r,[])])
    y+="---\n\n"
    if t=="term" and not b.startswith("#"): pass
    rel="\n\n## Related\n\n"+"".join(f"- [[{x}]]\n" for x in related) if related else "\n"
    io.open(p,"w",encoding="utf-8",newline="\n").write(y+f"# {title}\n\n"+b+rel+("\n"+fn if fn else ""))
    CREATED.append((t,title,summary))
LENS="This is Brian's lens applied by the AI for his review, not a claim of the source."
def note(key,summary,short,points,original,read,strengths,weak,corr,differs,lens,rat,meta,aliases=()):
    title=SRC[key][0]; p=os.path.join(V,"02-wiki","source-notes",title+".md")
    r=SRC[key][1]
    y=f"---\ntype: source-note\ntitle: {title}\n"+lst("aliases",aliases)+f"status: draft\ncourses:\n  - {COURSE}\nsources: []\ncreated: {T}\nupdated: {T}\nverified_on:\nsource_type: {meta['st']}\nauthor: {meta['a']}\noriginator: {meta['o']}\ndate_published: {meta['d']}\ndate_accessed: {T}\ncourse: {COURSE}\noriginal_file: 01-sources/{FOLDER}/{original}\npage_offset: {meta.get('off','')}".rstrip()+f"\nreliability: {r[0]}\ncredibility: {r[1]}\nrating_rationale: \"{rat}\"\n"+"".join(lst(x,[]) for x in RELS)+"---\n\n"
    y+=f"# {title}\n\n## Summary\n\n{summary}\n\n## Key points\n\n"+"".join(f"- {x}\n" for x in points)+f"\n## Original\n\n- File: [[{original}]]\n- {read}\n\n## Source summary statement\n\n- **Strengths:** {strengths}\n- **Weaknesses:** {weak}\n- **Corroborates:** {corr}\n"+(f"- **Differs:** {differs}\n" if differs else "")+f"- **Conflicts with:** nothing in the vault.\n- **Worldview lens:** {lens} {LENS}\n- **Rating: {r}.**\n"
    io.open(p,"w",encoding="utf-8",newline="\n").write(y); CREATED.append(("source-note",title,short+f" — {r}"))
