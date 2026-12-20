# Finds Spanish videos that carry a HUMAN-written Spanish caption track, and Shorts.
# One request at a time, with a pause after each; the first time YouTube says
# “too many” it stops for good and keeps what it has.
#   python build/es/fetch/ytscan.py
import yt_dlp, json, os, sys, time, random
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "cache", "es", "yt"); os.makedirs(OUT, exist_ok=True)
VIDEOS = ["Dreaming Spanish superbeginner", "Dreaming Spanish beginner story", "Easy Spanish street interview", "Super Easy Spanish", "Español con Juan historia",
  "Why Not Spanish slow Colombian", "Linguriosa español", "TED-Ed en español", "BBC News Mundo explica", "Spanish comprehensible input A1 story", "Spanish After Hours vlog",
  "cuento corto en español subtítulos", "TEDx Talks en español", "receta fácil en español subtítulos", "DW español reportaje corto", "historia de México explicada corta", "ciencia explicada en español CuriosaMente",
  # The second round, for A1 and A2, where the first found next to nothing.
  "Super Easy Spanish basic phrases", "Easy Spanish super easy numbers colors", "videoele A1 la familia", "Spanish for beginners dialogue subtitles español A1", "español A1 comprensión auditiva presentarse",
  "Spanish After Hours super beginner", "Cuéntame Spanish stories superbeginner", "Español con Juan principiantes A1 A2", "Spanish A1 story with subtitles la casa"]
SHORTS = ["aprende español frases cotidianas shorts", "learn spanish shorts story", "spanish listening practice shorts", "vocabulario español shorts profesora", "español mexicano frases shorts",
  "expresiones españolas shorts", "easy spanish shorts", "dreaming spanish shorts", "curiosidades shorts español", "receta rápida shorts español", "consejos shorts español un minuto", "chiste corto shorts español"]
def load(n): p = os.path.join(OUT, n); return json.load(open(p, encoding="utf8")) if os.path.exists(p) else {}
def save(n, d): json.dump(d, open(os.path.join(OUT, n), "w", encoding="utf8"), ensure_ascii=False, indent=0)
class Stop(Exception): pass
def ask(opts, what):
    time.sleep(3 + random.random() * 2)
    try:
        with yt_dlp.YoutubeDL({"quiet": True, "no_warnings": True, "skip_download": True, "extractor_retries": 0, **opts}) as y: return y.extract_info(what, download=False)
    except Exception as e:
        if any(x in str(e) for x in ("429", "not a bot", "Sign in to confirm you")): raise Stop(str(e)[:160])
        return {"err": str(e)[:120]}
found, seen = load("found.json"), load("scan.json")
try:
    for kind, qs, lo, hi in (("video", VIDEOS, 60, 900), ("short", SHORTS, 12, 61)):
        for q in qs:
            if q in found.get("_done", []): continue
            r = ask({"extract_flat": True}, f"ytsearch{25 if kind == 'short' else 15}:{q}")
            for e in r.get("entries") or []:
                if e and e.get("duration") and lo <= e["duration"] <= hi: found.setdefault(e["id"], {"k": kind, "t": e.get("title"), "c": e.get("channel"), "d": e["duration"], "v": e.get("view_count"), "q": q})
            found.setdefault("_done", []).append(q); save("found.json", found); print(kind, q, sum(1 for x in found if x != "_done"), flush=True)
    todo = [i for i, f in found.items() if i != "_done" and i not in seen and f["k"] == "video"]
    per = {}
    for i in todo:
        c = found[i]["c"]; per[c] = per.get(c, 0) + 1
        if per[c] > 5 or found[i]["q"] not in VIDEOS[-10:]: continue        # the last round only
        d = ask({"ignore_no_formats_error": True}, "https://www.youtube.com/watch?v=" + i)
        seen[i] = d if "err" in d else {"title": d.get("title"), "channel": d.get("channel"), "dur": d.get("duration"), "subs": sorted((d.get("subtitles") or {}).keys()), "embed": d.get("playable_in_embed"), "views": d.get("view_count")}
        save("scan.json", seen)
        if len(seen) % 20 == 0: print("looked at", len(seen), "of", len(todo), flush=True)
    print("done")
except Stop as e: print("YouTube asked us to stop:", e)
ok = [i for i, r in seen.items() if any(s.split("-")[0] == "es" for s in r.get("subs", [])) and r.get("embed")]
print("with human Spanish captions:", len(ok), "| shorts found:", sum(1 for i, f in found.items() if i != "_done" and f["k"] == "short"))
