"""REACH local server.

Serves the REACH site and reads the vault live, so the site always shows the wiki as it is
right now. It listens on 127.0.0.1 only (this laptop), needs no internet, and uses only the
Python standard library. Start it with REACH.bat (or the desktop shortcut).

It stops by itself about 5 seconds after the last REACH page in the browser is closed (each page
says hello, pings while open, and says goodbye when it closes). The copy shown inside Obsidian does
not keep it running. Closing its window also stops it.
Run with --keep-alive to turn the automatic stop off (used for testing and recording).

It writes two things only. (1) What the page asks it to save (a brief, a chart, an analytic
product) goes into the outbox, a folder OUTSIDE the vault (~/REACH-outbox). (2) When Brian clicks
Verify or Return to draft on one page, it changes that page's `status`, `verified_on` and
`last_verified` properties and the status word on the page's row in 00-meta/index/, and nothing
else (schema sections 2 and 4). One page per click, and never for the AI to call.
"""
import base64
import csv
import hashlib
import http.server
import json
import mimetypes
import os
import re
import socketserver
import subprocess
import sys
import threading
import time
import urllib.parse
import urllib.request
import webbrowser

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import youtube  # noqa: E402  (site/youtube.py; the only part that uses the internet, on Brian's click)

PORT = 8723
HOST = "127.0.0.1"
SITE = os.path.dirname(os.path.abspath(__file__))
VAULT = os.path.dirname(SITE)

# Folders whose markdown pages the site shows. 08-archive (rejected drafts) is left out.
PAGE_DIRS = ["02-wiki", "03-perspectives", "04-outputs", "05-prompts", "06-workflows", "07-guides"]
# All meta files (schema, ontology, index, log, handoff, evaluation...), except templates and Bases views.
META_SKIP = {"templates", "bases"}
# Folders whose files may be served raw (sources, attachments, pages).
RAW_DIRS = ["01-sources", "02-wiki", "03-perspectives", "04-outputs", "05-prompts",
            "06-workflows", "07-guides", "99-attachments", "00-meta"]

# The outbox: outside the vault, only these file types, only this much.
OUTBOX = os.path.join(os.path.expanduser("~"), "REACH-outbox")
OUTBOX_EXT = {".md", ".json", ".csv", ".svg", ".png", ".pdf", ".pptx", ".docx", ".txt"}
OUTBOX_MAX_FILE = 25 * 1024 * 1024
OUTBOX_MAX_POST = 60 * 1024 * 1024

mimetypes.add_type("text/javascript", ".mjs")
mimetypes.add_type("text/markdown; charset=utf-8", ".md")
mimetypes.add_type("application/vnd.openxmlformats-officedocument.wordprocessingml.document", ".docx")
mimetypes.add_type("font/woff2", ".woff2")
mimetypes.add_type("application/octet-stream", ".bcmap")


# ---------------------------------------------------------------- frontmatter

def _scalar(v):
    v = v.strip()
    if v == "" or v == "~" or v == "null":
        return None
    if v == "[]":
        return []
    if v.startswith("[") and v.endswith("]"):
        inner = v[1:-1].strip()
        return [_scalar(x) for x in _split_inline(inner)] if inner else []
    if len(v) >= 2 and v[0] == v[-1] and v[0] in "\"'":
        s = v[1:-1]
        return s.replace('\\"', '"') if v[0] == '"' else s.replace("''", "'")
    if v in ("true", "false"):
        return v == "true"
    return v


def _split_inline(s):
    out, cur, q, depth = [], "", None, 0
    for ch in s:
        if q:
            cur += ch
            if ch == q:
                q = None
        elif ch in "\"'":
            q = ch; cur += ch
        elif ch == "[":
            depth += 1; cur += ch
        elif ch == "]":
            depth -= 1; cur += ch
        elif ch == "," and depth == 0:
            out.append(cur); cur = ""
        else:
            cur += ch
    if cur.strip():
        out.append(cur)
    return out


def parse_frontmatter(text):
    """Parse the simple YAML used in the vault: scalars, inline lists and dash lists."""
    if not text.startswith("---"):
        return {}, text
    m = re.match(r"^---\r?\n(.*?)\r?\n---\r?\n?", text, re.S)
    if not m:
        return {}, text
    fm, key = {}, None
    for line in m.group(1).splitlines():
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        item = re.match(r"^\s*-\s+(.*)$", line) or re.match(r"^\s*-()$", line)
        if item and key is not None:
            if not isinstance(fm.get(key), list):
                fm[key] = []
            fm[key].append(_scalar(item.group(1)))
            continue
        kv = re.match(r"^([A-Za-z0-9_\-]+):\s*(.*)$", line)
        if kv:
            key = kv.group(1)
            fm[key] = _scalar(kv.group(2))
        elif key is not None and isinstance(fm.get(key), str):
            fm[key] += " " + line.strip()   # folded continuation line
    return fm, text[m.end():]


# ---------------------------------------------------------------- vault reader

_cache = {}   # path -> (mtime, page)
_lock = threading.Lock()


def _rel(p):
    return os.path.relpath(p, VAULT).replace("\\", "/")


def _md_paths():
    for d in PAGE_DIRS:
        root = os.path.join(VAULT, d)
        for dirpath, dirnames, filenames in os.walk(root):
            dirnames[:] = [x for x in dirnames if not x.startswith(".")]
            for f in filenames:
                if f.endswith(".md") and not f.startswith("_"):
                    yield os.path.join(dirpath, f)
    meta = os.path.join(VAULT, "00-meta")
    for dirpath, dirnames, filenames in os.walk(meta):
        dirnames[:] = [x for x in dirnames if not x.startswith(".") and x not in META_SKIP]
        for f in filenames:
            if f.endswith(".md") and not f.startswith("_"):
                yield os.path.join(dirpath, f)


def _source_files():
    out = []
    for d in ("01-sources", "99-attachments"):
        root = os.path.join(VAULT, d)
        for dirpath, dirnames, filenames in os.walk(root):
            dirnames[:] = [x for x in dirnames if not x.startswith(".")]
            for f in filenames:
                if not f.startswith("_") and not f.startswith("."):
                    out.append(_rel(os.path.join(dirpath, f)))
    return sorted(out)


def read_page(path):
    mtime = os.path.getmtime(path)
    hit = _cache.get(path)
    if hit and hit[0] == mtime:
        return hit[1]
    with open(path, "rb") as fh:
        raw = fh.read()
    text = raw.decode("utf-8").replace("\r\n", "\n")
    fm, body = parse_frontmatter(text)
    rel = _rel(path)
    name = os.path.splitext(os.path.basename(path))[0]
    page = {"path": rel, "name": name, "folder": rel.split("/")[0], "fm": fm, "body": body, "mtime": mtime,
            "sha": hashlib.sha1(raw).hexdigest()}
    _cache[path] = (mtime, page)
    return page


def snapshot():
    with _lock:
        paths = list(_md_paths())
        pages = []
        for p in paths:
            try:
                pages.append(read_page(p))
            except (OSError, UnicodeDecodeError) as e:
                pages.append({"path": _rel(p), "name": os.path.basename(p), "folder": "", "fm": {}, "body": "", "error": str(e)})
        live = set(paths)
        for k in list(_cache):
            if k not in live:
                del _cache[k]
        files = _source_files()
        return pages, files


def version():
    h = hashlib.sha1()
    for p in _md_paths():
        try:
            h.update(f"{p}|{os.path.getmtime(p)}\n".encode())
        except OSError:
            pass
    for f in _source_files():
        h.update(f.encode() + b"\n")
    return h.hexdigest()[:16]


def history(rel):
    """The Git commits that touched one page, newest first (read-only: git log)."""
    full = os.path.realpath(os.path.join(VAULT, rel))
    if not full.endswith(".md") or not full.startswith(os.path.realpath(VAULT) + os.sep) or not os.path.isfile(full):
        return None
    try:
        out = subprocess.run(
            ["git", "log", "--follow", "--date=short", "--format=%h%x1f%ad%x1f%s", "--", rel],
            cwd=VAULT, capture_output=True, text=True, encoding="utf-8", timeout=8,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0)).stdout
    except (OSError, subprocess.SubprocessError):
        return []
    rows = []
    for line in out.splitlines():
        parts = line.split("")
        if len(parts) == 3:
            rows.append({"hash": parts[0], "date": parts[1], "subject": parts[2]})
    return rows


def _git(args, timeout=8):
    return subprocess.run(["git"] + args, cwd=VAULT, capture_output=True, encoding="utf-8", errors="replace", timeout=timeout,
                          creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))


def changes(rel):
    """What changed in a page since Brian last verified it (read-only: git log, git show).
    The verified version is the newest commit in which the page has status: verified and the
    verified_on date that is now its last_verified date."""
    import difflib
    full = os.path.realpath(os.path.join(VAULT, rel))
    if not full.endswith(".md") or not full.startswith(os.path.realpath(VAULT) + os.sep) or not os.path.isfile(full):
        return None
    with open(full, encoding="utf-8", errors="replace") as fh:
        cur = fh.read().replace("\r\n", "\n")
    fm = cur.split("\n---", 1)[0] if cur.startswith("---") else ""
    def day(v):   # 2026-11-07 or 11/07/2026
        m = re.match(r"(\d{4})-(\d{1,2})-(\d{1,2})", v or "") or re.match(r"(\d{1,2})/(\d{1,2})/(\d{4})", v or "")
        if not m:
            return ""
        y, mo, d = (m.group(1), m.group(2), m.group(3)) if len(m.group(1)) == 4 else (m.group(3), m.group(1), m.group(2))
        return "%s-%02d-%02d" % (y, int(mo), int(d))
    lv = re.search(r"^last_verified:\s*['\"]?([0-9/-]+)", fm, re.M)
    lv = day(lv.group(1)) if lv else ""
    try:
        log = _git(["log", "-n", "60", "--format=%h%x1f%ad", "--date=short", "--", rel]).stdout.splitlines()
    except (OSError, subprocess.SubprocessError):
        return {"found": False, "why": "Git could not be read."}
    for line in log:
        h, _, d = line.partition("\x1f")
        try:
            old = _git(["show", h + ":" + rel]).stdout.replace("\r\n", "\n")
        except (OSError, subprocess.SubprocessError):
            continue
        ofm = old.split("\n---", 1)[0] if old.startswith("---") else ""
        if not re.search(r"^status:\s*['\"]?verified\b", ofm, re.M):
            continue
        von = re.search(r"^verified_on:\s*['\"]?([0-9/-]+)", ofm, re.M)
        if lv and (not von or day(von.group(1)) != lv):
            continue
        diff = list(difflib.unified_diff(old.split("\n"), cur.split("\n"), lineterm="", n=2))[2:]
        return {"found": True, "commit": h, "date": d, "verified_on": von.group(1) if von else "", "diff": diff[:1500], "cut": len(diff) > 1500}
    return {"found": False, "why": "No committed verified version was found in Git, so the change cannot be shown."}


def verifications():
    """Brian's verification clicks, from the outbox log (time, where, page, from, to)."""
    path = os.path.join(OUTBOX, "verifications.csv")
    rows = []
    if os.path.isfile(path):
        with open(path, encoding="utf-8", errors="replace", newline="") as fh:
            for r in csv.reader(fh):
                if len(r) >= 5 and re.match(r"\d{4}-\d\d-\d\d", r[0]):
                    rows.append({"at": r[0], "via": r[1], "path": r[2], "from": r[3], "to": r[4]})
    return {"rows": rows[-5000:]}


# ---------------------------------------------------------------- open pages (automatic stop)

GRACE = 5          # seconds with no open page before the server stops (a reload takes far less)
STALE = 75         # a page silent this long is treated as closed (browser quit without goodbye, crash, sleep);
                   # above 60 s because a browser checks in only once a minute from a background tab
_pages = {}        # page id -> last time it was heard from
_pages_lock = threading.Lock()
_last_change = time.time()
_seen_any = False


def page_seen(pid):
    global _seen_any, _last_change
    if not pid:
        return
    with _pages_lock:
        if pid not in _pages:
            _last_change = time.time()
        _pages[pid] = time.time()
        _seen_any = True


def page_closed(pid):
    global _last_change
    with _pages_lock:
        if _pages.pop(pid, None) is not None:
            _last_change = time.time()


def watchdog(httpd):
    """Stop the server once a page has been open and none has been open for GRACE seconds."""
    global _last_change
    while True:
        time.sleep(2)
        now = time.time()
        with _pages_lock:
            for pid, t in list(_pages.items()):
                if now - t > STALE:
                    del _pages[pid]
                    _last_change = now
            idle = _seen_any and not _pages and now - _last_change > GRACE
        if idle:
            print("The REACH page was closed, so REACH has stopped.")
            httpd.shutdown()
            return


# ---------------------------------------------------------------- outbox

_SAFE = re.compile(r"[^A-Za-z0-9 ._()\-]+")


def _safe_name(name, keep_ext=True):
    name = os.path.basename(str(name or "")).strip()
    base, ext = os.path.splitext(name)
    base = _SAFE.sub("", base).strip(" .")[:120] or "untitled"
    return base + (ext.lower() if keep_ext else "")


def save_outbox(payload):
    """Write one product (a folder of files) into the outbox. Returns the folder written."""
    folder = _safe_name(payload.get("folder") or "REACH product", keep_ext=False)
    stamp = time.strftime("%Y-%m-%d %H%M")
    root = os.path.realpath(OUTBOX)
    target = os.path.realpath(os.path.join(root, f"{stamp} {folder}"))
    vault = os.path.realpath(VAULT)
    if not target.startswith(root + os.sep) or target.startswith(vault + os.sep) or root.startswith(vault + os.sep):
        raise ValueError("outbox path not allowed")
    files = payload.get("files") or []
    if not files or len(files) > 20:
        raise ValueError("no files, or too many")
    out = []
    for item in files:
        name = _safe_name(item.get("name"))
        if os.path.splitext(name)[1] not in OUTBOX_EXT:
            raise ValueError(f"file type not allowed: {name}")
        if item.get("base64"):
            data = base64.b64decode(item["base64"], validate=True)
        else:
            data = str(item.get("text", "")).encode("utf-8")
        if len(data) > OUTBOX_MAX_FILE:
            raise ValueError(f"file too large: {name}")
        out.append((name, data))
    os.makedirs(target, exist_ok=True)
    for name, data in out:
        full = os.path.realpath(os.path.join(target, name))
        if not full.startswith(target + os.sep):
            raise ValueError("bad file name")
        with open(full, "wb") as fh:
            fh.write(data)
    return target


# ---------------------------------------------------------------- NARINT workspace (read-only)

def narint():
    ws = os.path.join(OUTBOX, "narint")
    if not os.path.isdir(ws):
        return {"exists": False, "items": [], "narratives": []}

    def load(p, default):
        try:
            if os.path.getsize(p) > 5 * 1024 * 1024:
                return default
            with open(p, encoding="utf-8") as fh:
                return json.load(fh)
        except (OSError, ValueError):
            return default
    items = []
    folder = os.path.join(ws, "items")
    if os.path.isdir(folder):
        for f in sorted(os.listdir(folder))[:2000]:
            if f.endswith(".json"):
                d = load(os.path.join(folder, f), None)
                if isinstance(d, dict):
                    items.append(d)
    return {"exists": True, "items": items, "narratives": load(os.path.join(ws, "narratives.json"), [])}


# ---------------------------------------------------------------- verification (Brian's click)

_status_lock = threading.Lock()


def new_status_text(text, action, today):
    """Return the page text with only status, verified_on and last_verified changed."""
    m = re.match(r"^---\r?\n(.*?\r?\n)---\r?\n", text, re.S)
    if not m:
        raise ValueError("the page has no properties")
    nl = "\r\n" if "\r\n" in m.group(0) else "\n"
    lines = m.group(1).splitlines()

    def find(key):
        hits = [i for i, l in enumerate(lines) if re.match(rf"{key}:(\s|$)", l)]
        if len(hits) > 1:
            raise ValueError(f"{key} appears twice")
        return hits[0] if hits else None

    def value(key):
        i = find(key)
        return "" if i is None else lines[i].split(":", 1)[1].strip().strip("'\"")

    def put(key, val, after):
        i = find(key)
        if i is None:
            a = find(after)
            if a is None:
                raise ValueError(f"no {after} property")
            lines.insert(a + 1, f"{key}: {val}".rstrip())
        else:
            lines[i] = f"{key}: {val}".rstrip()

    status = value("status")
    if action == "verify":
        if status != "draft":
            raise ValueError(f"only a draft can be verified; this page is {status or 'without a status'}")
        put("status", "verified", "title")
        put("verified_on", today, "status")
        if find("last_verified") is not None:
            del lines[find("last_verified")]
    elif action == "draft":
        if status != "verified":
            raise ValueError(f"this page is {status or 'without a status'}, not verified")
        old = value("verified_on")
        put("status", "draft", "title")
        put("verified_on", "", "status")
        if old:
            put("last_verified", old, "verified_on")
    else:
        raise ValueError("unknown action")
    return "---" + nl + nl.join(lines) + nl + "---" + nl + text[m.end():], status


INDEX_ROW_STATUS = re.compile(r"( — )(draft|verified|disputed|archived)(\s*)$")


def sync_index_row(rel, new):
    """Set the status word at the end of this page's row in 00-meta/index/index-*.md, and change
    nothing else there. Returns True if a row was changed."""
    title = os.path.splitext(os.path.basename(rel))[0]
    row = re.compile(r"^- \[\[" + re.escape(title) + r"(\|[^\]]*)?\]\]")
    folder = os.path.join(VAULT, "00-meta", "index")
    for name in sorted(os.listdir(folder)):
        if not (name.startswith("index-") and name.endswith(".md")):
            continue
        path = os.path.join(folder, name)
        with open(path, "rb") as fh:
            lines = fh.read().decode("utf-8").splitlines(keepends=True)
        for i, line in enumerate(lines):
            if row.match(line) and INDEX_ROW_STATUS.search(line):
                changed = INDEX_ROW_STATUS.sub(lambda m: m[1] + new + m[3], line)
                if changed == line:
                    return False
                lines[i] = changed
                tmp = path + ".reach-tmp"
                try:
                    with open(tmp, "wb") as fh:
                        fh.write("".join(lines).encode("utf-8"))
                    os.replace(tmp, path)
                finally:
                    if os.path.exists(tmp):
                        os.remove(tmp)
                return True
    return False


def set_status(payload):
    rel, action = payload.get("path"), payload.get("action")
    if not isinstance(rel, str) or rel.split("/")[0] not in PAGE_DIRS:
        raise ValueError("only wiki pages can be verified here")
    full = os.path.realpath(os.path.join(VAULT, rel))
    if not full.endswith(".md") or os.path.basename(full).startswith("_") or \
            not full.startswith(os.path.realpath(os.path.join(VAULT, rel.split("/")[0])) + os.sep) or not os.path.isfile(full):
        raise ValueError("no such page")
    if action == "verify" and payload.get("checks") != [True, True, True]:
        raise ValueError("tick all three checks first")
    with _status_lock:
        with open(full, "rb") as fh:
            raw = fh.read()
        if hashlib.sha1(raw).hexdigest() != payload.get("sha"):
            raise ValueError("the page changed since you opened it; it has been reloaded, so read it again")
        text, old = new_status_text(raw.decode("utf-8"), action, time.strftime("%Y-%m-%d"))
        tmp = full + ".reach-tmp"
        try:
            with open(tmp, "wb") as fh:
                fh.write(text.encode("utf-8"))
            os.replace(tmp, full)
        finally:
            if os.path.exists(tmp):
                os.remove(tmp)
        new = "verified" if action == "verify" else "draft"
        try:  # keep the page's row in the index in step (schema section 2)
            sync_index_row(rel, new)
        except OSError:
            pass  # the page change stands; context.py index will catch the row up
        try:  # a record outside the vault, for the log
            os.makedirs(OUTBOX, exist_ok=True)
            with open(os.path.join(OUTBOX, "verifications.csv"), "a", encoding="utf-8", newline="") as fh:
                csv.writer(fh).writerow([time.strftime("%Y-%m-%d %H:%M:%S"), "site", rel, old, new])
        except OSError:
            pass
    return {"path": rel, "status": new}


# ---------------------------------------------------------------- HTTP

class Handler(http.server.BaseHTTPRequestHandler):
    server_version = "REACH"

    def log_message(self, fmt, *args):
        pass  # keep the window quiet

    def _host_ok(self):
        host = (self.headers.get("Host") or "").lower()
        return host in (f"127.0.0.1:{PORT}", f"localhost:{PORT}")

    def _send(self, code, body, ctype="text/plain; charset=utf-8", extra=None):
        if isinstance(body, str):
            body = body.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def _file(self, path):
        ctype = mimetypes.guess_type(path)[0] or "application/octet-stream"
        if ctype.startswith("text/") and "charset" not in ctype:
            ctype += "; charset=utf-8"
        try:
            with open(path, "rb") as fh:
                data = fh.read()
        except OSError:
            return self._send(404, "Not found")
        self._send(200, data, ctype)

    def do_POST(self):
        # The page's own hello and goodbye, and saving to the outbox (outside the vault).
        # The vault is written to only by /api/status: Brian's click on one page.
        origin = self.headers.get("Origin")
        if not self._host_ok() or (origin and origin not in (f"http://127.0.0.1:{PORT}", f"http://localhost:{PORT}")):
            return self._send(403, "Forbidden")
        url = urllib.parse.urlsplit(self.path)
        pid = (urllib.parse.parse_qs(url.query).get("id") or [""])[0][:64]
        length = int(self.headers.get("Content-Length") or 0)
        if url.path == "/api/outbox":
            if not origin or length <= 0 or length > OUTBOX_MAX_POST:
                return self._send(400, "Bad request")
            try:
                payload = json.loads(self.rfile.read(length).decode("utf-8"))
                where = save_outbox(payload)
            except Exception as exc:  # report the reason to the page; write nothing on error
                return self._send(400, json.dumps({"error": str(exc)}), "application/json")
            return self._send(200, json.dumps({"saved": where}), "application/json")
        if url.path == "/api/status":
            # The custom header and the Origin check keep any other web page from calling this.
            if not origin or self.headers.get("X-REACH") != "brian-click" or length <= 0 or length > 4096:
                return self._send(400, "Bad request")
            try:
                payload = json.loads(self.rfile.read(length).decode("utf-8"))
                done = set_status(payload)
            except Exception as exc:
                return self._send(409, json.dumps({"error": str(exc)}), "application/json")
            return self._send(200, json.dumps(done), "application/json")
        if url.path.startswith("/api/youtube/"):
            if not origin or self.headers.get("X-REACH") != "brian-click" or length <= 0 or length > 12 * 1024 * 1024:
                return self._send(400, "Bad request")
            try:
                d = json.loads(self.rfile.read(length).decode("utf-8"))
                vid, what = d.get("id"), url.path[len("/api/youtube/"):]
                done = (youtube.start(vid, d.get("how"), str(d.get("lang") or ""), d.get("model")) if what == "start" else
                        youtube.cancel(vid) if what == "cancel" else
                        youtube.save_work(vid, d.get("work")) if what == "work" else
                        youtube.save_transcript(vid, d) if what == "transcript" else
                        youtube.pack(vid, d.get("name"), d.get("files") or []) if what == "pack" else
                        youtube.remove(vid) if what == "remove" else
                        youtube.clear() if what == "clear" and d.get("all") is True else None)
                if done is None:
                    return self._send(404, "Not found")
            except Exception as exc:
                return self._send(400, json.dumps({"error": str(exc)}), "application/json")
            return self._send(200, json.dumps(done, ensure_ascii=False), "application/json; charset=utf-8")
        if length:
            self.rfile.read(min(length, 4096))
        if url.path == "/api/hello":
            page_seen(pid)
            return self._send(204, b"")
        if url.path == "/api/bye":
            page_closed(pid)
            return self._send(204, b"")
        return self._send(404, "Not found")

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        if not self._host_ok():
            return self._send(403, "Forbidden")
        url = urllib.parse.urlsplit(self.path)
        path = urllib.parse.unquote(url.path)

        if path == "/api/ping":
            return self._send(200, "REACH")
        if path == "/api/version":
            page_seen((urllib.parse.parse_qs(url.query).get("id") or [""])[0][:64])
            return self._send(200, json.dumps({"version": version()}), "application/json")
        if path == "/api/wiki":
            pages, files = snapshot()
            data = {"version": version(), "vault": VAULT, "pages": pages, "files": files}
            return self._send(200, json.dumps(data, ensure_ascii=False, default=str), "application/json; charset=utf-8")

        if path == "/api/history":
            rel = (urllib.parse.parse_qs(url.query).get("path") or [""])[0]
            rows = history(rel)
            if rows is None:
                return self._send(404, "Not found")
            return self._send(200, json.dumps({"path": rel, "commits": rows}, ensure_ascii=False), "application/json; charset=utf-8")

        if path == "/api/changes":
            data = changes((urllib.parse.parse_qs(url.query).get("path") or [""])[0])
            if data is None:
                return self._send(404, "Not found")
            return self._send(200, json.dumps(data, ensure_ascii=False), "application/json; charset=utf-8")
        if path == "/api/verifications":
            return self._send(200, json.dumps(verifications(), ensure_ascii=False), "application/json; charset=utf-8")

        if path == "/api/covers":
            folder = os.path.join(SITE, "assets", "covers")
            found = {}
            if os.path.isdir(folder):
                for f in sorted(os.listdir(folder)):
                    stem, ext = os.path.splitext(f)
                    if ext.lower() in (".png", ".jpg", ".jpeg", ".webp"):
                        found[stem] = "assets/covers/" + f
            return self._send(200, json.dumps(found), "application/json; charset=utf-8")

        if path.startswith("/api/youtube/"):
            vid = (urllib.parse.parse_qs(url.query).get("id") or [""])[0]
            try:
                what = path[len("/api/youtube/"):]
                data = youtube.listing() if what == "list" else youtube.item(vid) if what == "item" else youtube.job(vid) if what == "job" else None
            except Exception as exc:
                return self._send(400, json.dumps({"error": str(exc)}), "application/json")
            if data is None:
                return self._send(404, "Not found")
            return self._send(200, json.dumps(data, ensure_ascii=False), "application/json; charset=utf-8")

        if path == "/api/narint":
            try:
                data = narint()
            except Exception as exc:
                return self._send(400, json.dumps({"error": str(exc)}), "application/json")
            return self._send(200, json.dumps(data, ensure_ascii=False), "application/json; charset=utf-8")

        if path.startswith("/vault/"):
            rel = path[len("/vault/"):]
            top = rel.split("/")[0]
            full = os.path.realpath(os.path.join(VAULT, rel))
            if top not in RAW_DIRS or not full.startswith(os.path.realpath(VAULT) + os.sep):
                return self._send(403, "Forbidden")
            if any(part.startswith(".") for part in rel.split("/")):
                return self._send(403, "Forbidden")
            return self._file(full)

        if path in ("/", "/index.html"):
            return self._file(os.path.join(SITE, "index.html"))
        if path.startswith("/assets/"):
            full = os.path.realpath(os.path.join(SITE, path.lstrip("/")))
            if not full.startswith(os.path.realpath(os.path.join(SITE, "assets")) + os.sep):
                return self._send(403, "Forbidden")
            return self._file(full)
        return self._send(404, "Not found")


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = False


def main():
    url = f"http://{HOST}:{PORT}/"
    try:
        httpd = Server((HOST, PORT), Handler)
    except OSError:
        # Already running? Then just open the browser.
        try:
            if urllib.request.urlopen(url + "api/ping", timeout=2).read() == b"REACH":
                webbrowser.open(url)
                return
        except Exception:
            pass
        print(f"Port {PORT} is in use by another program. Close it and try again.")
        input("Press Enter to close.")
        sys.exit(1)
    print("REACH is running at " + url)
    if "--keep-alive" in sys.argv:
        print("Close this window to stop REACH.")
    else:
        print("REACH stops by itself when you close its page in the browser (or close this window).")
        threading.Thread(target=watchdog, args=(httpd,), daemon=True).start()
    if "--no-browser" not in sys.argv:
        threading.Timer(0.4, lambda: webbrowser.open(url)).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
