# Finds SHORT Mandarin videos that carry a human-written Chinese caption track.
# YouTube had no speech track for the Mandarin Shorts tried, so these take their words
# and their timing from captions their makers wrote. Search is asked for videos
# under four minutes with captions; then each promising one is looked at.
# One request at a time, with a pause; stops for good the first time YouTube says no.
#   python build/zh/fetch/ytcaptioned.py
import yt_dlp, json, os, time, random
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "cache", "zh", "yt", "captioned.json")
QS = ["学中文 shorts", "chinese shorts 中文字幕", "learn chinese shorts", "mandarin shorts dialogue", "中文 vlog shorts", "每天成语", "Slow Chinese story", "中文 冷知识", "普通话 日常对话", "easy mandarin 街头采访",
  "中国 美食 shorts", "chinese idiom shorts", "HSK 听力 shorts", "中文 小故事", "台灣 華語 shorts 字幕"]
MAKERS = ["虫小绿", "GoEast Mandarin", "Chatty Chinese", "Better in Chinese", "HuiChinese", "大大 Mandarin Chinese", "jiayouchinese", "Storytime in Chinese", "Siyun's Chinese Stories", "Zhen Into Chinese",
  "Jun - Stickynote Chinese", "Chloe Chinese Class", "Blabla Chinese", "Chinese with Lumi", "Encounter China Stories", "每天成语", "Mr Zhong Wen", "小麦吉", "Grace Mandarin Chinese", "Easy Mandarin", "Yoyo Chinese", "Rita Mandarin Chinese"]
have = json.load(open(OUT, encoding="utf8")) if os.path.exists(OUT) else {"_done": [], "v": {}}
def save(): json.dump(have, open(OUT, "w", encoding="utf8"), ensure_ascii=False, indent=0)
class Stop(Exception): pass
def ask(opts, what):
    time.sleep(5 + random.random() * 3)
    try:
        with yt_dlp.YoutubeDL({"quiet": True, "no_warnings": True, "skip_download": True, "extractor_retries": 0, "noprogress": True, **opts}) as y: return y.extract_info(what, download=False)
    except Exception as e:
        if any(x in str(e) for x in ("429", "not a bot", "Sign in to confirm you", "try again later")): raise Stop(str(e)[:160])
        return {"err": str(e)[:120]}
def look(i, v):
    d = ask({"ignore_no_formats_error": True}, "https://www.youtube.com/watch?v=" + i)
    if "err" in d: v["err"] = d["err"]
    else: v.update(subs=sorted(d.get("subtitles") or {}), embed=d.get("playable_in_embed"), d=d.get("duration"), c=d.get("channel"), t=d.get("title"), w=d.get("width"), h=d.get("height"))
    save()
    if any(s.split("-")[0] == "zh" for s in v.get("subs", [])): print(i, v["d"], v["embed"], v["c"], "|", v["t"][:70], "|", v["subs"], flush=True)
try:
    for q in QS:
        if q in have["_done"]: continue
        r = ask({"extract_flat": True, "playlistend": 30}, "https://www.youtube.com/results?search_query=" + q.replace(" ", "+") + "&sp=EgQYASgB")
        n = 0
        for e in r.get("entries") or []:
            if e and e.get("id") and (e.get("duration") or 0) <= 95 and len(e["id"]) == 11 and e["id"] not in have["v"]:
                have["v"][e["id"]] = {"t": e.get("title"), "c": e.get("channel"), "d": e.get("duration"), "q": q}; n += 1
        have["_done"].append(q); save(); print(q, n, r.get("err", ""), flush=True)
    # Makers who write captions: the Shorts page of each, two looked at, and more where those have them.
    for name in MAKERS:
        m = have.setdefault("makers", {}).setdefault(name, {})
        if "url" not in m:
            r = ask({"extract_flat": True}, "ytsearch3:" + name)
            m["url"] = next((e.get("channel_url") for e in r.get("entries") or [] if e and name.lower() in (e.get("channel") or "").lower()), None); save()
        if m["url"] and "ids" not in m:
            r = ask({"extract_flat": True, "playlistend": 30}, m["url"] + "/shorts")
            m["ids"] = [e["id"] for e in r.get("entries") or [] if e]; save()
            for e in r.get("entries") or []:
                if e: have["v"].setdefault(e["id"], {"t": e.get("title"), "c": name, "d": None, "q": "maker"})
        got = 0
        for n, i in enumerate(m.get("ids", [])):
            v = have["v"][i]
            if n >= 2 and not got: break
            if n >= 9: break
            if "subs" not in v and "err" not in v: look(i, v)
            got += any(s.split("-")[0] == "zh" for s in v.get("subs", []))
        print("##", name, len(m.get("ids", [])), "looked at", sum("subs" in have["v"][i] for i in m.get("ids", [])), "with captions", got, flush=True)
    for i, v in list(have["v"].items()):
        if v["q"] != "maker" and "subs" not in v and "err" not in v: look(i, v)
    print("done")
except Stop as e: print("YouTube asked us to stop:", e)
