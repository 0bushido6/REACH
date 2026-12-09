"""Keeps what an AI has to read small. Offline, standard library only.

    python site/tools/context.py rules <job>      print the full schema sections for a job (no job: list them)
    python site/tools/context.py find <words>     pages that match, best first: status, path, summary
    python site/tools/context.py index            sync statuses and ratings in 00-meta/index/, add new pages, rebuild index.md
    python site/tools/context.py rotate           move older log entries to 00-meta/log/ when log.md is over its limit
    python site/tools/context.py sources <regex>  search the source text cache, with PDF page numbers (extracts new PDFs first)
    python site/tools/context.py budget           check the size limits; exit 1 if one is over

`rotate` and `index` write only in 00-meta/. `sources` writes only in .extracts/. Nothing here sets a status.
"""
import datetime
import glob
import io
import os
import re
import subprocess
import sys

V = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
os.chdir(V)
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

LOG, LOGDIR, IDXDIR = "00-meta/log.md", "00-meta/log", "00-meta/index"
# file -> limit in characters (about 4 to a token)
BUDGET = {"CLAUDE.md": 3500, "00-meta/schema-core.md": 13000, LOG: 24000, "00-meta/session-handoff.md": 6000, "00-meta/index.md": 5000}
LOG_KEEP = 12000      # rotate down to this
ENTRY_MAX = 1600      # one log entry
JOBS = {
    "pages": (["2", "3", "5", "6", "7", "8", "10"], "writing or changing a page"),
    "sources": (["5", "6", "8", "9", "12", "15", "16", "17"], "ingesting or rating a source"),
    "query": (["10", "12", "15"], "answering a question"),
    "review": (["4", "10", "11", "13"], "reviews, statuses, disputes, archiving"),
    "lint": (["3", "4", "8", "9", "12"], "health checks and gold questions"),
    "site": (["2", "3", "8", "10"], "the site, the plugin, diagrams"),
    "worldview": (["10", "15"], "the worldview lens, worldviews and religions"),
    "relations": ([], "adding a typed relationship (prints the ontology)"),
    "privacy": (["1", "14", "17"], "purpose, exclusions, Brian's own work"),
    "change": (["18"], "schema changes and the changelog"),
}
SECTIONS = [("Courses", "courses"), ("Concepts", "concepts"), ("Terms", "terms"), ("Frameworks", "frameworks"), ("Techniques", "techniques"),
            ("Entities", "entities"), ("Worldviews", "worldviews"), ("Religions", "religions"), ("Source Notes", "source-notes"),
            ("Perspectives", "perspectives"), ("Outputs", "outputs"), ("Prompts", "prompts"), ("Workflows", "workflows"), ("Guides", "guides")]
FOLDER = {"02-wiki/" + k: k for _, k in SECTIONS[:9]}
FOLDER.update({"03-perspectives": "perspectives", "04-outputs": "outputs", "05-prompts": "prompts", "06-workflows": "workflows", "07-guides": "guides"})


def rd(p):
    with io.open(p, encoding="utf-8", newline="") as fh:
        return fh.read().replace("\r\n", "\n")


def wr(p, s):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with io.open(p, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(s)


def prop(s, k):
    m = re.search(r"^%s:[ \t]*(.*)$" % k, s.split("\n---", 1)[0], re.M)
    return m[1].strip().strip("'\"") if m else ""


def touch(s):
    return re.sub(r"^updated: .*", "updated: " + datetime.date.today().isoformat(), s, count=1, flags=re.M)


# ---------------------------------------------------------------- rules

def rules(job):
    if job not in JOBS:
        print("Jobs:")
        for k, (n, d) in JOBS.items():
            print(f"  {k:10} {d} (sections {', '.join(n) or 'ontology'})")
        return 0 if not job else 1
    if job == "relations":
        print(rd("00-meta/ontology.md"))
        return 0
    s = rd("00-meta/schema.md")
    parts = {m[1]: m[0] for m in re.finditer(r"^## (\d+)\. .*?(?=^## \d+\. |\Z)", s, re.M | re.S)}
    print(f"REACH schema v{prop(s, 'version')}, sections for: {JOBS[job][1]}\n")
    for n in JOBS[job][0]:
        print(parts[n])
    return 0


# ---------------------------------------------------------------- log

def entries(s):
    """(text before the first entry, list of entries). Headings inside code fences are not entries."""
    starts, fence, pos = [], False, 0
    for line in s.splitlines(keepends=True):
        if line.startswith("```"):
            fence = not fence
        elif not fence and re.match(r"## \d{4}-\d{2}-\d{2} \| ", line):
            starts.append(pos)
        pos += len(line)
    if not starts:
        return s, []
    return s[:starts[0]], [s[a:b] for a, b in zip(starts, starts[1:] + [len(s)])]


def part_of(e):
    d = e[3:13]
    day = int(d[8:])
    return f"{d[:7]}-{'a' if day <= 10 else 'b' if day <= 20 else 'c'}"


def rotate():
    s = rd(LOG)
    head, es = entries(s)
    if len(s) <= BUDGET[LOG]:
        print(f"log.md is {len(s):,} characters; nothing to move (limit {BUDGET[LOG]:,}).")
        return 0
    keep, size = 0, len(head)
    for e in es:
        if keep and size + len(e) > LOG_KEEP:
            break
        size += len(e)
        keep += 1
    moved = es[keep:]
    groups = {}
    for e in moved:
        groups.setdefault(part_of(e), []).append(e)
    norm = lambda e: e.rstrip("\n") + "\n\n"
    for k, g in groups.items():
        p = f"{LOGDIR}/log-{k}.md"
        old = entries(rd(p))[1] if os.path.exists(p) else []
        new = [norm(e) for e in g if norm(e) not in {norm(x) for x in old}]
        allp = new + [norm(x) for x in old]
        day = datetime.date.today().isoformat()
        wr(p, f"---\ntype: log\ntitle: Wiki Log {k}\nstatus: draft\ncreated: {prop(rd(p), 'created') if os.path.exists(p) else day}\nupdated: {day}\n---\n\n"
              f"# Wiki Log {k}\n\nOlder entries of the log, unchanged, newest first. The current log is [[log]].\n\n" + "".join(allp))
    have = set()
    for p in glob.glob(LOGDIR + "/log-*.md"):
        have |= {norm(x) for x in entries(rd(p))[1]}
    missing = [e for e in moved if norm(e) not in have]
    if missing:
        print("STOPPED: some entries were not archived; log.md is unchanged.")
        return 1
    table = log_table()
    head = re.sub(r"\n## Older entries\n.*\Z", "\n", head, flags=re.S).rstrip("\n") + "\n\n" + table
    wr(LOG, touch(head + "".join(norm(e) for e in es[:keep])))
    print(f"Moved {len(moved)} entries; log.md now holds {keep}.")
    return 0


def log_table():
    rows = []
    for p in sorted(glob.glob(LOGDIR + "/log-*.md"), reverse=True):
        es = entries(rd(p))[1]
        ds = sorted(e[3:13] for e in es)
        if ds:
            rows.append(f"| [[{os.path.basename(p)[:-3]}]] | {ds[0]} to {ds[-1]} | {len(es)} |")
    return "## Older entries\n\nSearch these; do not read them whole.\n\n| File | Dates | Entries |\n| --- | --- | --- |\n" + "\n".join(rows) + "\n\n"


# ---------------------------------------------------------------- index

ROW = re.compile(r"^- \[\[([^\]|]+)(\|[^\]]*)?\]\]")


def pages():
    for d, k in FOLDER.items():
        for p in sorted(glob.glob(d + "/*.md")):
            if not os.path.basename(p).startswith("_"):
                yield k, p.replace("\\", "/"), os.path.basename(p)[:-3]


def first_line(s):
    body = s.split("\n---\n", 1)[-1]
    for l in body.splitlines():
        l = l.strip()
        if l and not l.startswith(("#", ">", "|", "- ", "```", "*")):
            t = re.sub(r"\[\^[^\]]+\]", "", l)
            t = re.sub(r"\[\[(?:[^\]|]+\|)?([^\]]+)\]\]", r"\1", t).replace("*", "")
            return re.split(r"(?<=[a-z0-9)\"])\. ", t)[0].rstrip(".")[:160]
    return "no summary yet"


def index():
    info = {}
    for k, p, name in pages():
        s = rd(p)
        info[name] = (k, prop(s, "status"), prop(s, "reliability") + prop(s, "credibility") if k == "source-notes" else "", s)
    old = {}
    for p in glob.glob(IDXDIR + "/index-*.md"):
        k = os.path.basename(p)[6:-3]
        old[k] = [l for l in rd(p).splitlines() if ROW.match(l)]
    counts, added, gone, day = {}, [], [], datetime.date.today().isoformat()
    for title, k in SECTIONS:
        rows, seen = [], set()
        for l in old.get(k, []):
            n = ROW.match(l)[1]
            if n not in info or info[n][0] != k:
                gone.append(n)
                continue
            st, rt = info[n][1], info[n][2]
            l = re.sub(r" — (draft|verified|disputed|archived)\s*$", " — " + st, l)
            if rt:
                l = re.sub(r" — [A-F][1-6] — (\w+)$", rf" — {rt} — \1", l)
            rows.append(l)
            seen.add(n)
        for n, (kk, st, rt, s) in info.items():
            if kk == k and n not in seen:
                rows.append(f"- [[{n}]] — {first_line(s)} — {rt + ' — ' if rt else ''}{st}")
                added.append(n)
        if k != "courses":
            rows.sort(key=str.lower)
        counts[k] = (len(rows), sum(1 for l in rows if l.endswith("— verified")), sum(1 for l in rows if l.endswith("— draft")))
        p = f"{IDXDIR}/index-{k}.md"
        new = f"---\ntype: index\ntitle: Index - {title}\nstatus: draft\ncreated: {prop(rd(p), 'created') if os.path.exists(p) else day}\nupdated: {day}\n---\n\n# Index - {title}\n\n" + ("\n".join(rows) or "No pages yet.") + "\n"
        if not os.path.exists(p) or re.sub(r"updated: .*", "", rd(p)) != re.sub(r"updated: .*", "", new):
            wr(p, new)
    total = [sum(c[i] for c in counts.values()) for i in range(3)]
    body = f"""---
type: index
title: Wiki Index
status: draft
created: 2026-10-23
updated: {day}
---

# REACH Wiki Index

The catalog of the wiki, one file per kind of page. To answer a question, search first (`python site/tools/context.py find <words>`), then open only the index files or pages you need. This file and the status in each row are kept by `context.py index`; summaries are edited in the index files.

| Index | Pages | Verified | Draft |
| --- | --- | --- | --- |
""" + "\n".join(f"| [[index-{k}\\|{t}]] | {counts[k][0]} | {counts[k][1]} | {counts[k][2]} |" for t, k in SECTIONS) + f"\n| **All** | {total[0]} | {total[1]} | {total[2]} |\n"
    if not os.path.exists("00-meta/index.md") or re.sub(r"updated: .*", "", rd("00-meta/index.md")) != re.sub(r"updated: .*", "", body):
        wr("00-meta/index.md", body)
    print(f"{total[0]} pages indexed. Added: {', '.join(added) or 'none'}. Removed rows with no page: {', '.join(gone) or 'none'}.")
    return 0


# ---------------------------------------------------------------- find

def find(words):
    ws = [w.lower() for w in words]
    if not ws:
        print("Give one or more words.")
        return 1
    summ = {}
    for p in glob.glob(IDXDIR + "/index-*.md"):
        for l in rd(p).splitlines():
            m = ROW.match(l)
            if m:
                summ[m[1]] = l[m.end():].lstrip(" —")
    hits = []
    for k, p, name in pages():
        s = rd(p)
        fm, _, body = s.partition("\n---\n")
        al = re.search(r"^aliases:\n((?:  - .*\n)*)", fm + "\n", re.M)
        names = (name + " " + (al[1] if al else "")).lower()
        low, sm = body.lower(), summ.get(name, "").lower()
        if not all(w in names or w in sm or w in low for w in ws):
            continue
        score = sum(40 * (w in names) + 15 * (w in sm) + min(low.count(w), 10) for w in ws) + (60 if " ".join(ws) in names else 0)
        hits.append((score, p, summ.get(name) or prop(s, "status")))
    hits.sort(reverse=True)
    for sc, p, t in hits[:15]:
        print(f"{p}\n    {t[:170]}")
    print(f"({len(hits)} match{'es' if len(hits) != 1 else ''}; best 15 shown)")
    return 0


# ---------------------------------------------------------------- sources

def sources(rx):
    for p in glob.glob("01-sources/**/*.pdf", recursive=True):
        o = ".extracts/" + os.path.relpath(p, "01-sources").replace("\\", "/")[:-4] + ".txt"
        if not os.path.exists(o):
            os.makedirs(os.path.dirname(o), exist_ok=True)
            subprocess.run(["pdftotext", "-layout", p, o], stderr=subprocess.DEVNULL)
            print("extracted", o)
    pat, n = re.compile(rx, re.I), 0
    for f in sorted(glob.glob(".extracts/**/*.txt", recursive=True)):
        with io.open(f, encoding="utf-8", errors="replace") as fh:
            for i, pg in enumerate(fh.read().split("\f"), 1):
                t = re.sub(r"\s+", " ", pg)
                m = pat.search(t)
                if m:
                    n += 1
                    if n <= 40:
                        print(f"{os.path.basename(f)[:-4][:70]} [PDF p. {i}] …{t[max(0, m.start() - 90):m.end() + 130]}…")
    print(f"({n} pages match; first 40 shown). Check every locator against the original.")
    return 0


# ---------------------------------------------------------------- budget

def budget():
    bad = 0
    for p, lim in BUDGET.items():
        n = len(rd(p)) if os.path.exists(p) else 0
        over = n > lim
        bad += over
        print(f"{'OVER' if over else 'ok  '} {p}: {n:,} of {lim:,} characters (about {n // 4:,} tokens)")
    if os.path.exists(LOG):
        for e in entries(rd(LOG))[1]:
            if len(e) > ENTRY_MAX and e[3:13] > "2026-11-25":
                bad += 1
                print(f"OVER entry: {e.splitlines()[0][3:80]} ({len(e):,} of {ENTRY_MAX:,})")
    core, full = prop(rd("00-meta/schema-core.md"), "version"), prop(rd("00-meta/schema.md"), "version")
    if core != full:
        bad += 1
        print(f"OVER schema-core.md is v{core}; schema.md is v{full}. Update the short version.")
    secs = set(re.findall(r"^## (\d+)\. ", rd("00-meta/schema.md"), re.M))
    lost = secs - {n for v, _ in JOBS.values() for n in v}
    if lost:
        bad += 1
        print("OVER schema sections in no job:", ", ".join(sorted(lost)))
    return 1 if bad else 0


# ---------------------------------------------------------------- start and the commit check

def code():
    """Changes whenever the short schema changes, so a stale reading shows."""
    import hashlib
    v = prop(rd("00-meta/schema-core.md"), "version").strip("\"'")
    return f"{v}-{hashlib.sha256(rd('00-meta/schema-core.md').replace(chr(13), '').encode()).hexdigest()[:6]}"


def start(brief):
    import contextlib
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        bad = budget()
    if not brief:
        print(rd("00-meta/schema-core.md").split("---", 2)[-1].strip() + "\n")
    print("REACH: the short schema (00-meta/schema-core.md) governs this session" + (" and is loaded with CLAUDE.md." if brief else "; it is printed above.") + " If it is not in your context, read it now, before anything else.")
    print("Before a job in its table, run: python site/tools/context.py rules <job>")
    print("Size limits: " + ("all within limits." if not bad else "fix these before asking to commit:\n" + "\n".join(l for l in out.getvalue().splitlines() if l.startswith("OVER"))))
    print(f"Every AI commit message carries this line: Schema-Read: {code()}")
    return 0


AI = re.compile(r"^co-authored-by:.*(claude|anthropic|gpt|openai|codex|copilot|gemini|grok|mistral|llama|deepseek|qwen|cursor|aider|\bAI\b)|generated (with|by)\b.*(claude|gpt|codex|copilot|gemini|grok|cursor|aider|\bAI\b)|^schema-read:", re.I | re.M)


def commitcheck(path):
    """Git's commit-msg hook. An AI's commit is refused without the current Schema-Read line or over a limit.
    Brian's own commits are never refused for that: he only sees a note. Transcripts are refused for everyone."""
    import contextlib
    import subprocess
    with open(path, encoding="utf-8", errors="replace") as fh:
        msg = "\n".join(l for l in fh.read().splitlines() if not l.startswith("#"))
    staged = subprocess.run(["git", "diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z"], capture_output=True).stdout.decode("utf-8", "replace").split("\0")
    tr = [f for f in staged if re.search(r"(\.transcript\.md|\.vtt|\.srt)$|^01-sources/youtube/", f, re.I)]
    if tr:
        print("REACH: video transcripts never go to GitHub (schema 14). Unstage:\n  " + "\n  ".join(tr))
        return 1
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        bad = budget()
    over = "\n".join(l for l in out.getvalue().splitlines() if l.startswith("OVER"))
    if not AI.search(msg):
        if bad:
            print("REACH note (your commit goes ahead); over a size limit:\n" + over)
        return 0
    m = re.search(r"^Schema-Read:\s*(\S+)\s*$", msg, re.M)
    if not m or m.group(1) != code():
        print("REACH: this AI commit " + ("has an out-of-date Schema-Read line." if m else "has no Schema-Read line.") + " Run: python site/tools/context.py start   Read what it prints, check your work against it, and add the line it gives.")
        return 1
    if bad:
        print("REACH: over a size limit; run context.py rotate, or shorten:\n" + over)
        return 1
    return 0


if __name__ == "__main__":
    a = sys.argv[1:] or [""]
    run = {"rules": lambda: rules(a[1] if len(a) > 1 else ""), "find": lambda: find(a[1:]), "index": index, "rotate": rotate,
           "sources": lambda: sources(" ".join(a[1:])), "budget": budget,
           "start": lambda: start("--brief" in a), "commitcheck": lambda: commitcheck(a[1])}.get(a[0])
    if not run:
        print(__doc__)
        sys.exit(1)
    sys.exit(run())
