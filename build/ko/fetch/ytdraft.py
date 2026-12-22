# For Shorts that might do: what each is, whether it may be embedded, its speech-
# recognition track (the word timings, and a first draft to correct) and the
# Korean and English captions its maker wrote, if there are any.
# One at a time with a pause; stops for good the first time YouTube says no.
#   python -X utf8 build/ko/fetch/ytdraft.py id id id …     (no id: those in build/ko/shorts/catalog.json)
import yt_dlp, json, os, sys, time, random, glob
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..", "..", "..")
ASR = os.path.join(ROOT, "build", "cache", "ko", "shorts-asr")
RAW = os.path.join(ROOT, "build", "cache", "ko", "shorts-cc")
META = os.path.join(ROOT, "build", "cache", "ko", "yt", "shorts.json")
for p in (ASR, RAW): os.makedirs(p, exist_ok=True)
meta = json.load(open(META, encoding="utf8")) if os.path.exists(META) else {}
CAT = os.path.join(ROOT, "build", "ko", "shorts", "catalog.json")
for i in sys.argv[1:] or [v["id"] for v in json.load(open(CAT, encoding="utf8"))]:
    if i in meta and os.path.exists(os.path.join(ASR, f"{i}.json3")): continue
    opts = {"quiet": True, "noprogress": True, "no_warnings": True, "skip_download": True, "writeautomaticsub": True, "writesubtitles": True, "subtitleslangs": ["ko-orig", "ko", "en"],
            "subtitlesformat": "json3", "outtmpl": os.path.join(RAW, "%(id)s.%(ext)s"), "ignore_no_formats_error": True, "sleep_interval_subtitles": 3}
    try:
        with yt_dlp.YoutubeDL(opts) as y: probe = y.extract_info(f"https://www.youtube.com/shorts/{i}", download=False)
        human = [s for s in ("ko", "en") if s in (probe.get("subtitles") or {})]
        opts["subtitleslangs"] = (["ko-orig"] if "ko-orig" in (probe.get("automatic_captions") or {}) else []) + human
        time.sleep(random.uniform(2, 4))
        with yt_dlp.YoutubeDL(opts) as y: d = y.process_ie_result(probe, download=True) if opts["subtitleslangs"] else probe
    except Exception as e:
        msg = str(e); print("ERR", i, msg[:160], flush=True)
        if any(w in msg for w in ("429", "not a bot", "rate-limit", "try again later")): print("stopping"); break
        continue
    got = os.path.join(RAW, f"{i}.ko-orig.json3")
    if os.path.exists(got): os.replace(got, os.path.join(ASR, f"{i}.json3"))
    meta[i] = {"title": probe.get("title"), "channel": probe.get("channel"), "dur": probe.get("duration"), "embed": probe.get("playable_in_embed"), "views": probe.get("view_count"),
               "subs": sorted(probe.get("subtitles") or {}), "asr": os.path.exists(os.path.join(ASR, f"{i}.json3")), "w": probe.get("width"), "h": probe.get("height")}
    json.dump(meta, open(META, "w", encoding="utf8"), ensure_ascii=False, indent=1)
    print(i, meta[i]["dur"], "embed" if meta[i]["embed"] else "NOT EMBEDDABLE", "speech" if meta[i]["asr"] else "-", human, meta[i]["channel"], "|", (meta[i]["title"] or "")[:60], flush=True)
    time.sleep(random.uniform(5, 9))
print("done", len(meta))
