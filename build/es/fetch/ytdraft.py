# For Shorts that might do: what each is, whether it may be embedded, and its
# speech-recognition track (the word timings, and a first draft to correct).
# One at a time with a pause; stops for good the first time YouTube says no.
#   python build/es/fetch/ytdraft.py id id id …
import yt_dlp, json, os, sys, time, random, glob
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..", "..", "..")
ASR = os.path.join(ROOT, "build", "cache", "es", "shorts-asr")
META = os.path.join(ROOT, "build", "cache", "es", "yt", "shorts.json")
os.makedirs(ASR, exist_ok=True)
meta = json.load(open(META, encoding="utf8")) if os.path.exists(META) else {}
for i in sys.argv[1:]:
    if i in meta: continue
    opts = {"quiet": True, "no_warnings": True, "skip_download": True, "writeautomaticsub": True, "subtitleslangs": ["es-orig"],
            "subtitlesformat": "json3", "outtmpl": os.path.join(ASR, "%(id)s.%(ext)s"), "ignore_no_formats_error": True}
    try:
        with yt_dlp.YoutubeDL(opts) as y:
            d = y.extract_info(f"https://www.youtube.com/shorts/{i}", download=True)
    except Exception as e:
        msg = str(e)
        print("ERR", i, msg[:160], flush=True)
        if any(w in msg for w in ("429", "not a bot", "rate-limit", "try again later")): print("stopping"); break
        continue
    got = os.path.join(ASR, f"{i}.es-orig.json3")
    if os.path.exists(got): os.replace(got, os.path.join(ASR, f"{i}.json3"))
    meta[i] = {"title": d.get("title"), "channel": d.get("channel"), "dur": d.get("duration"), "embed": d.get("playable_in_embed"),
               "subs": sorted(d.get("subtitles") or {}), "asr": os.path.exists(os.path.join(ASR, f"{i}.json3")), "w": d.get("width"), "h": d.get("height")}
    json.dump(meta, open(META, "w", encoding="utf8"), ensure_ascii=False, indent=1)
    print(i, meta[i]["dur"], meta[i]["embed"], meta[i]["asr"], flush=True)
    time.sleep(random.uniform(6, 10))
print("done", len(meta))
