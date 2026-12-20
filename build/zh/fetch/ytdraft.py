# For the short videos chosen: the Chinese captions their makers wrote (the words,
# and when each line is said) and the English ones if there are any.
# YouTube had no speech track for the Mandarin Shorts tried, so there are no per-word
# times to be had: each line's time is the maker's, and the characters are spread evenly over
# it. The result is written in the same shape as a speech track, which is what
# build/build-shorts.mjs reads.
# One at a time with a pause; stops for good the first time YouTube says no.
#   python build/zh/fetch/ytdraft.py id id id …     (no id: those in build/zh/shorts/catalog.json)
import yt_dlp, json, os, sys, time, random, glob, re
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..", "..", "..")
ASR = os.path.join(ROOT, "build", "cache", "zh", "shorts-asr")
RAW = os.path.join(ROOT, "build", "cache", "zh", "shorts-cc")
META = os.path.join(ROOT, "build", "cache", "zh", "yt", "shorts.json")
for p in (ASR, RAW): os.makedirs(p, exist_ok=True)
meta = json.load(open(META, encoding="utf8")) if os.path.exists(META) else {}

def lines(file):
    out = []
    for e in json.load(open(file, encoding="utf8")).get("events") or []:
        t = re.sub(r"\s+", " ", "".join(s.get("utf8", "") for s in e.get("segs") or [])).strip()
        if t: out.append({"t": e["tStartMs"], "d": e.get("dDurationMs", 0), "x": t})
    return out

def spread(cues):
    ev = []
    for n, c in enumerate(cues):
        end = c["t"] + c["d"]
        if n + 1 < len(cues): end = min(end, cues[n + 1]["t"])          # captions may overlap
        # Some makers write the pinyin in the caption too, before the line or in brackets: nobody says it twice.
        x = re.sub(r"\([^)]*\)", "", c["x"]); x = re.sub(r"^[^\W\d_][^\d《]*?(?=[\u4e00-\u9fff《])", "", x) if re.match(r"[A-Za-z\u00c0-\u024f]", x) else x
        ch = [y for y in x if re.match(r"\w", y)]
        if not ch: continue
        step = min(450, (end - c["t"]) * .94 / len(ch))                 # nobody says a character slower than that
        ev.append({"tStartMs": c["t"], "segs": [{"utf8": x, "tOffsetMs": round(k * step)} for k, x in enumerate(ch)]})
    return {"events": ev}

CAT = os.path.join(ROOT, "build", "zh", "shorts", "catalog.json")
for i in sys.argv[1:] or [v["id"] for v in json.load(open(CAT, encoding="utf8"))]:
    if i not in meta or "zh" not in meta[i]:
        opts = {"quiet": True, "noprogress": True, "no_warnings": True, "skip_download": True, "writesubtitles": True, "subtitleslangs": ["zh.*", "en.*"],
                "subtitlesformat": "json3", "outtmpl": os.path.join(RAW, "%(id)s.%(ext)s"), "ignore_no_formats_error": True, "sleep_interval_subtitles": 3}
        try:
            with yt_dlp.YoutubeDL(opts) as y: d = y.extract_info(f"https://www.youtube.com/watch?v={i}", download=True)
        except Exception as e:
            msg = str(e); print("ERR", i, msg[:160], flush=True)
            if any(w in msg for w in ("429", "not a bot", "rate-limit", "try again later")): print("stopping"); break
            continue
        got = sorted(os.path.basename(f)[len(i) + 1:-6] for f in glob.glob(os.path.join(RAW, glob.escape(i) + ".*.json3")))
        pick = lambda order: next((g for o in order for g in got if g == o or g.startswith(o + "-")), None)
        meta[i] = {"title": d.get("title"), "channel": d.get("channel"), "dur": d.get("duration"), "embed": d.get("playable_in_embed"), "got": got,
                   "zh": pick(["zh-Hans", "zh-CN", "zh", "zh-Hant", "zh-TW"]), "en": pick(["en"]), "w": d.get("width"), "h": d.get("height")}
        json.dump(meta, open(META, "w", encoding="utf8"), ensure_ascii=False, indent=1)
        time.sleep(random.uniform(6, 10))
    m = meta[i]
    if not m["zh"]: print(i, "no Chinese captions", m["got"], flush=True); continue
    zh = lines(os.path.join(RAW, f"{i}.{m['zh']}.json3"))
    json.dump(spread(zh), open(os.path.join(ASR, f"{i}.json3"), "w", encoding="utf8"), ensure_ascii=False)
    print(i, m["dur"], "embed" if m["embed"] else "NOT EMBEDDABLE", m["zh"], m["en"], len(zh), "lines", flush=True)
print("done", len(meta))
