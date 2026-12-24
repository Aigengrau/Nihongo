# Finds German videos that carry a HUMAN-written German caption track, and Shorts.
# One request at a time, with a pause after each; the first time YouTube says
# “too many” it stops for good and keeps what it has.
#   python build/de/fetch/ytscan.py
import yt_dlp, json, os, sys, time, random
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "cache", "de", "yt"); os.makedirs(OUT, exist_ok=True)
VIDEOS = ["Easy German Super Easy German", "Easy German Straßeninterview", "Comprehensible German superbeginner", "Natürlich German beginner", "Deutsch lernen A1 Dialoge Untertitel", "DW Nicos Weg A1",
  "Deutsch lernen A2 Geschichte Untertitel", "Deutsch mit Rieke", "Deutsch mit Marija B1", "Your German Teacher B1 Hören", "logo! Kindernachrichten erklärt", "Dinge Erklärt kurzgesagt", "MrWissen2go erklärt", "TEDx Talk deutsch",
  "TED-Ed deutsch", "Terra X Lesch", "DW Deutsch Reportage kurz", "simpleshow erklärt", "bpb erklärt einfach", "Sendung mit der Maus Sachgeschichte", "Rezept einfach deutsch Untertitel", "Deutsch lernen vlog slow German", "Tagesschau in 100 Sekunden", "Quarks erklärt", "maiLab"]
SHORTS = ["deutsch lernen shorts dialog", "learn german shorts easy sentences", "german listening practice shorts", "deutsch lernen alltag shorts", "easy german shorts", "deutsch umgangssprache shorts", "schnelles rezept shorts deutsch",
  "wissen shorts deutsch erklärt", "tipps shorts deutsch", "tagesschau shorts", "deutsche witze shorts", "vlog shorts deutsch alltag"]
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
        if per[c] > 4: continue
        d = ask({"ignore_no_formats_error": True}, "https://www.youtube.com/watch?v=" + i)
        seen[i] = d if "err" in d else {"title": d.get("title"), "channel": d.get("channel"), "dur": d.get("duration"), "subs": sorted((d.get("subtitles") or {}).keys()), "embed": d.get("playable_in_embed"), "views": d.get("view_count")}
        save("scan.json", seen)
        if len(seen) % 20 == 0: print("looked at", len(seen), "of", len(todo), flush=True)
    print("done")
except Stop as e: print("YouTube asked us to stop:", e)
ok = [i for i, r in seen.items() if any(s.split("-")[0] == "de" for s in r.get("subs", [])) and r.get("embed")]
print("with human German captions:", len(ok), "| shorts found:", sum(1 for i, f in found.items() if i != "_done" and f["k"] == "short"))
