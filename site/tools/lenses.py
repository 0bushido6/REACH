"""Collect every Worldview lens in the wiki into one list. Offline, no AI, read-only on the vault.

Source notes carry a "**Worldview lens:**" line in their source summary statement; frameworks,
techniques, outputs and some other pages carry a "## Worldview lens" section (schema section 15).
This script gathers both into ~/REACH-outbox/worldview/lens-lines.md, grouped by page type, and
lists the source notes that still have no lens line (the lint backfill list).

    python site/tools/lenses.py            write the list
    python site/tools/lenses.py --missing  only print the source notes without a lens line
"""
import datetime
import io
import os
import re
import sys

VAULT = os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
OUT = os.path.join(os.path.expanduser("~"), "REACH-outbox", "worldview")
FOLDERS = ["02-wiki", "04-outputs", "05-prompts", "06-workflows", "07-guides"]


def front(text):
    m = re.match(r"---\n(.*?)\n---\n", text, re.S)
    fm = {}
    if m:
        for line in m.group(1).splitlines():
            k, _, v = line.partition(":")
            if v.strip():
                fm[k.strip()] = v.strip().strip("'\"")
    return fm, text[m.end():] if m else text


def lens_of(body):
    line = re.search(r"^\s*[-*]?\s*\*\*Worldview lens:?\*\*:?\s*(.+)$", body, re.M)
    if line:
        return line.group(1).strip()
    sec = re.search(r"^## Worldview lens\s*\n(.*?)(?=^## |\Z)", body, re.M | re.S)
    if sec:
        return re.sub(r"\n{3,}", "\n\n", sec.group(1).strip())
    return None


def main():
    found, missing = {}, []
    for folder in FOLDERS:
        for root, _, files in os.walk(os.path.join(VAULT, folder)):
            for fn in sorted(files):
                if not fn.endswith(".md"):
                    continue
                text = io.open(os.path.join(root, fn), encoding="utf-8").read().replace("\r\n", "\n")
                fm, body = front(text)
                title = fm.get("title") or fn[:-3]
                ptype = fm.get("type", "other")
                lens = lens_of(body)
                if lens:
                    found.setdefault(ptype, []).append((title, fm.get("status", ""), lens))
                elif ptype == "source-note":
                    missing.append(title)
    if "--missing" in sys.argv:
        print("\n".join(missing))
        print("%d source notes without a Worldview lens line" % len(missing))
        return
    total = sum(len(v) for v in found.values())
    out = ["# Worldview lens lines", "",
           "Built %s from the vault (read-only). %d pages carry a Worldview lens; %d source notes do not yet. "
           "Each lens is Brian's framework applied by the AI for his review (schema section 15)." %
           (datetime.date.today().isoformat(), total, len(missing)), ""]
    for ptype in sorted(found):
        out += ["## %s (%d)" % (ptype, len(found[ptype])), ""]
        for title, status, lens in sorted(found[ptype]):
            out.append("### [[%s]] (%s)" % (title, status or "no status"))
            out += ["", lens, ""]
    if missing:
        out += ["## Source notes without a lens line (%d)" % len(missing), ""] + ["- [[%s]]" % t for t in missing] + [""]
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, "lens-lines.md")
    io.open(path, "w", encoding="utf-8").write("\n".join(out))
    print("wrote %s: %d lenses, %d source notes missing one" % (path, total, len(missing)))


if __name__ == "__main__":
    main()
