"""YouTube transcripts for REACH. No AI service and no API key.

The one part of REACH that uses the internet: only after Brian pastes a link and presses a button.
It saves to ~/REACH-outbox/youtube/<video id>/, never to the vault, and keeps no video or sound.

  (server)  imports the functions below
  (worker)  <venv python> youtube.py fetch <id> captions <lang>
            <venv python> youtube.py fetch <id> sound <lang|auto> <model>
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time

HOME = os.path.expanduser("~")
BOX = os.path.join(HOME, "REACH-outbox", "youtube")
TOOLS = os.path.join(HOME, "REACH-tools", "youtube")
PY = os.path.join(TOOLS, "Scripts", "python.exe") if os.name == "nt" else os.path.join(TOOLS, "bin", "python")
ID = re.compile(r"[A-Za-z0-9_-]{11}")
LANG = re.compile(r"[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*")
MODELS = ("base", "small")
MAX_WORK = 8 * 1024 * 1024
_jobs, _lock = {}, threading.Lock()


def video_id(text):
    """The 11-character id in a YouTube link (or the id itself)."""
    t = str(text or "").strip()
    if ID.fullmatch(t):
        return t
    m = re.match(r"(?:https?://)?(?:www\.|m\.|music\.)?(?:youtube(?:-nocookie)?\.com/(?:watch\?(?:[^#\s]*&)?v=|embed/|shorts/|live/|v/)|youtu\.be/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])", t)
    if not m:
        raise ValueError("That is not a YouTube video link.")
    return m.group(1)


def _check(vid):
    if not ID.fullmatch(str(vid or "")):
        raise ValueError("bad video id")
    return vid


def _folder(vid):
    return os.path.join(BOX, _check(vid))


def _read(path, default):
    try:
        with open(path, encoding="utf-8") as fh:
            return json.load(fh)
    except (OSError, ValueError):
        return default


def _write(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, indent=1)
    os.replace(tmp, path)


def ready():
    return os.path.isfile(PY)


def listing():
    out = []
    if os.path.isdir(BOX):
        for v in sorted(os.listdir(BOX)):
            if not ID.fullmatch(v):
                continue
            d = os.path.join(BOX, v)
            m, w = _read(os.path.join(d, "transcript.json"), {}), _read(os.path.join(d, "work.json"), {})
            out.append({"id": v, "title": m.get("title") or w.get("title") or v, "channel": m.get("channel", ""), "duration": m.get("duration", 0),
                        "kind": m.get("kind", ""), "lines": len(m.get("segments", [])), "pos": w.get("pos", 0), "state": w.get("state", "to watch"),
                        "saved": w.get("saved", ""), "pack": bool(w.get("pack"))})
    return {"ready": ready(), "folder": BOX, "items": sorted(out, key=lambda x: x["saved"], reverse=True)}


def item(vid):
    d = _folder(vid)
    return {"id": vid, "transcript": _read(os.path.join(d, "transcript.json"), None), "work": _read(os.path.join(d, "work.json"), None)}


def save_work(vid, work):
    if not isinstance(work, dict) or len(json.dumps(work)) > MAX_WORK:
        raise ValueError("nothing to save, or too much")
    work["saved"] = time.strftime("%Y-%m-%d %H:%M:%S")
    _write(os.path.join(_folder(vid), "work.json"), work)
    return {"saved": work["saved"]}


def save_transcript(vid, data):
    """A transcript Brian pasted or loaded from a caption file."""
    segs = [{"t": round(float(s["t"]), 2), "x": str(s["x"])[:2000]} for s in (data.get("segments") or [])][:50000]
    if not segs:
        raise ValueError("no lines found")
    path = os.path.join(_folder(vid), "transcript.json")
    old = _read(path, {})
    old.update({"id": vid, "kind": "pasted" if data.get("kind") != "file" else "caption file", "lang": str(data.get("lang") or "")[:12],
                "segments": segs, "fetched": time.strftime("%Y-%m-%d")})
    old["url"] = "https://www.youtube.com/watch?v=" + vid
    _write(path, old)
    return old


def pack(vid, name, files):
    """The package Brian reviews and, if he wants it, copies into 01-sources/."""
    d = os.path.join(_folder(vid), "to review")
    os.makedirs(d, exist_ok=True)
    safe = re.sub(r"[^A-Za-z0-9 .,_()\-]+", "", str(name)).strip(" .")[:110] or vid
    for f in files[:4]:
        ext = {"transcript": ".transcript.md", "notes": " - notes.md", "claims": " - claims.csv"}.get(f.get("what"))
        if not ext:
            raise ValueError("file not allowed")
        text = str(f.get("text", ""))
        if len(text) > MAX_WORK:
            raise ValueError("too large")
        with open(os.path.join(d, safe + ext), "w", encoding="utf-8", newline="\n") as fh:
            fh.write(text)
    return {"folder": d, "name": safe + ".transcript.md"}


def remove(vid):
    """Deletes one video's folder (transcript, notes, package). Only on Brian's click."""
    _check(vid)
    j = _jobs.get(vid)
    if j and j["running"]:
        raise ValueError("A transcript is still being made for this video. Cancel it first.")
    d = _folder(vid)
    if os.path.isdir(d):
        shutil.rmtree(d)
    _jobs.pop(vid, None)
    return {"removed": [vid]}


def clear():
    """Deletes every video folder in the outbox. Other files there are left alone."""
    if any(j["running"] for j in _jobs.values()):
        raise ValueError("A transcript is still being made. Cancel it first.")
    gone = [v for v in (os.listdir(BOX) if os.path.isdir(BOX) else []) if ID.fullmatch(v) and os.path.isdir(os.path.join(BOX, v))]
    for v in gone:
        shutil.rmtree(os.path.join(BOX, v))
    _jobs.clear()
    return {"removed": gone}


# ------------------------------------------------------------------ jobs

def start(vid, how, lang, model):
    _check(vid)
    if how not in ("captions", "sound"):
        raise ValueError("bad method")
    if lang and lang != "auto" and not LANG.fullmatch(lang):
        raise ValueError("bad language")
    if model not in MODELS:
        model = "base"
    if not ready():
        raise ValueError("The YouTube tools are not installed (see the guide Using REACH with an LLM).")
    with _lock:
        if any(j["running"] for j in _jobs.values()):
            raise ValueError("Another transcript is still being made. Wait for it or cancel it.")
        job = _jobs[vid] = {"running": True, "note": "Starting…", "error": "", "pct": 0, "proc": None, "tmp": ""}
    threading.Thread(target=_run, args=(vid, how, lang or "en", model, job), daemon=True).start()
    return {"started": True}


def _run(vid, how, lang, model, job):
    tmp = tempfile.mkdtemp(prefix="reach-yt-")
    try:
        p = subprocess.Popen([PY, "-I", os.path.abspath(__file__), "fetch", vid, how, lang, model, tmp], stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                             stdin=subprocess.DEVNULL, encoding="utf-8", errors="replace", env={**os.environ, "HF_HUB_DISABLE_SYMLINKS_WARNING": "1"},
                             creationflags=0x08000000 if os.name == "nt" else 0)
        job["proc"] = p
        result, tail = None, ""
        for ln in p.stdout:
            try:
                d = json.loads(ln)
            except ValueError:
                tail = ln.strip() or tail
                continue
            if not isinstance(d, dict):
                continue
            if "result" in d:
                result = d["result"]
            elif "error" in d:
                job["error"] = d["error"]
            else:
                job["note"], job["pct"] = d.get("note", job["note"]), d.get("pct", job["pct"])
        p.wait()
        if result:
            _write(os.path.join(_folder(vid), "transcript.json"), result)
            job["note"], job["pct"] = "Done.", 100
        elif not job["error"]:
            job["error"] = job.get("stop") or "It stopped: " + (tail[-300:] or "no reason given")
    except Exception as exc:  # shown on the page
        job["error"] = str(exc)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)   # the sound is never kept
        job["running"] = False


def job(vid):
    j = _jobs.get(_check(vid))
    return {k: j[k] for k in ("running", "note", "error", "pct")} if j else {"running": False, "note": "", "error": "", "pct": 0}


def cancel(vid):
    j = _jobs.get(_check(vid))
    if j and j["running"] and j["proc"]:
        j["stop"] = "Canceled."
        j["proc"].kill()
    return {"canceled": True}


# ------------------------------------------------------------------ worker (runs in the tools' own Python)

def say(**k):
    print(json.dumps(k, ensure_ascii=False), flush=True)


def fetch(vid, how, lang, model, tmp):
    import yt_dlp
    opts = {"quiet": True, "no_warnings": True, "noprogress": True, "skip_download": True, "noplaylist": True, "socket_timeout": 25,
            "js_runtimes": {"node": {}, "deno": {}}, "paths": {"home": tmp}, "cachedir": False, "ignore_no_formats_error": how == "captions"}
    url = "https://www.youtube.com/watch?v=" + vid
    say(note="Reading the video's details…", pct=3)
    with yt_dlp.YoutubeDL(opts) as y:
        info = y.extract_info(url, download=False)
        d = info.get("upload_date") or ""
        meta = {"id": vid, "url": url, "title": info.get("title") or vid, "channel": info.get("channel") or info.get("uploader") or "",
                "channel_url": info.get("channel_url") or "", "published": f"{d[:4]}-{d[4:6]}-{d[6:]}" if len(d) == 8 else "", "duration": info.get("duration") or 0,
                "license": info.get("license") or "", "description": (info.get("description") or "")[:5000],
                "chapters": [{"t": c.get("start_time", 0), "x": c.get("title", "")} for c in (info.get("chapters") or [])], "fetched": time.strftime("%Y-%m-%d")}
        if info.get("is_live"):
            raise ValueError("This is a live stream. Try again when it has ended.")
        if how == "captions":
            man = {k: v for k, v in (info.get("subtitles") or {}).items() if k != "live_chat"}
            auto = info.get("automatic_captions") or {}
            own = [k for k in auto if k.endswith("-orig")]
            base = lambda k: k.split("-")[0].lower()
            pick = lambda c: next((k for k in c if k.lower() == lang.lower()), None) or next((k for k in c if base(k) == base(lang)), None)
            meta["languages"] = sorted(man)
            orig = [k[:-5] for k in own] or [info.get("language") or ""]
            kind, key, tracks = None, pick(man), man
            if key:
                kind = "captions written by the channel"
            else:
                key = next((k for k in own if base(k) == base(lang)), None) or (pick(auto) if any(base(o) == base(lang) for o in orig if o) else None)
                tracks, kind = auto, "automatic captions"
            if not key and man:
                key, tracks, kind = sorted(man)[0], man, "captions written by the channel"
            if not key and own:
                key, tracks, kind = own[0], auto, "automatic captions"
            if not key:
                raise ValueError("NOCAPTIONS")
            say(note=f"Getting {kind} ({key})…", pct=40)
            fmt = next((f for f in tracks[key] if f.get("ext") == "json3"), None)
            if not fmt:
                raise ValueError("NOCAPTIONS")
            raw = json.loads(y.urlopen(fmt["url"]).read().decode("utf-8"))
            segs = []
            for e in raw.get("events", []):
                x = re.sub(r"\s+", " ", "".join(s.get("utf8", "") for s in e.get("segs", []))).strip()
                if x:
                    segs.append({"t": round(e.get("tStartMs", 0) / 1000, 2), "x": x})
            if not segs:
                raise ValueError("NOCAPTIONS")
            meta.update(kind=kind, lang=key.replace("-orig", ""), segments=segs)
            return meta
    say(note="Getting the sound (deleted afterward)…", pct=8)
    o = {**opts, "skip_download": False, "format": "worstaudio[abr>=40]/bestaudio/best", "outtmpl": "sound.%(ext)s", "ignore_no_formats_error": False}
    with yt_dlp.YoutubeDL(o) as y:
        y.download([url])
    files = [os.path.join(tmp, f) for f in os.listdir(tmp) if f.startswith("sound.")]
    if not files:
        raise ValueError("The sound could not be read.")
    say(note=f"Loading the speech model ({model}; the first time it is downloaded)…", pct=15)
    from faster_whisper import WhisperModel
    w = WhisperModel(model, device="cpu", compute_type="int8", download_root=os.path.join(TOOLS, "models"))
    it, inf = w.transcribe(files[0], language=None if lang == "auto" else lang.split("-")[0], vad_filter=True)
    segs = []
    for s in it:
        x = s.text.strip()
        if x:
            segs.append({"t": round(s.start, 2), "x": x})
        say(note=f"Writing the transcript: {int(s.end // 60)} of {int(inf.duration // 60) + 1} minutes", pct=min(99, 18 + int(80 * s.end / max(1, inf.duration))))
    if not segs:
        raise ValueError("No speech was found.")
    meta.update(kind=f"speech to text on this laptop (Whisper {model})", lang=inf.language, segments=segs)
    return meta


if __name__ == "__main__" and len(sys.argv) >= 7 and sys.argv[1] == "fetch":
    sys.stdout.reconfigure(encoding="utf-8")
    try:
        say(result=fetch(_check(sys.argv[2]), sys.argv[3], sys.argv[4], sys.argv[5], sys.argv[6]))
    except Exception as exc:
        t = re.sub(r"\x1b\[[0-9;]*m", "", str(exc))
        say(error="This video has no captions. Use “Transcribe from the sound”." if "NOCAPTIONS" in t else t[:400])
        sys.exit(1)
