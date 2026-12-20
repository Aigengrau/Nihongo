# Finds Mandarin videos that carry a HUMAN-written Chinese caption track, and Shorts.
# One request at a time, with a pause after each; the first time YouTube says
# “too many” it stops for good and keeps what it has.
#   python build/zh/fetch/ytscan.py
import yt_dlp, json, os, sys, time, random
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "cache", "zh", "yt"); os.makedirs(OUT, exist_ok=True)
VIDEOS = ["Lazy Chinese comprehensible input beginner", "Mandarin Corner HSK 1 listening", "Comprehensible Chinese super beginner", "Easy Mandarin street interview 简单中文", "Everyday Chinese slow story",
  "ShuoshuoChinese说说中文 vlog", "Xiaogua Chinese 小瓜中文", "慢速中文 故事 字幕", "HSK 3 story Chinese subtitles pinyin", "Chinese immersion vlog slow 字幕", "一席 演讲 字幕", "TED-Ed 中文 字幕", "李永乐老师 科普 字幕",
  "家常菜 做法 中文字幕", "旅行 vlog 中文字幕 北京", "Chinese podcast intermediate transcript subtitles", "Chinese short story HSK 4", "HSK 5 listening story subtitles", "回形针PaperClip 科普", "Little Fox Chinese story", "Grace Mandarin Chinese 台湾 生活",
  # The second round, for HSK 4 to 6, where the first found next to nothing.
  "HSK 6 Chinese podcast subtitles advanced", "大鹏说中文 podcast", "TeaTime Chinese 茶歇中文", "Mandarin Corner intermediate interview", "Learn Chinese news HSK 5 HSK 6 subtitles", "advanced Chinese listening culture documentary 字幕",
  "中文播客 高级 中文字幕", "HSK 5 Chinese vlog immersion subtitles", "中国传统文化 介绍 中文字幕 HSK5", "Chinese idiom story HSK 5 subtitles 成语故事", "Street interview Chinese 街头采访 easy mandarin subtitles", "人类 历史 动画 科普 中文字幕"]
ROUND = 12            # only the videos of the last so many searches are looked at
SHORTS = ["学中文 shorts 日常用语", "learn chinese shorts daily phrases", "mandarin shorts story slow", "chinese listening practice shorts", "everyday chinese shorts dialogue", "chinese teacher shorts 中文老师",
  "HSK shorts chinese sentence", "中文 冷知识 shorts", "普通话 小故事 shorts", "chinese food shorts 中文 学", "北京话 普通话 区别 shorts", "lazy chinese shorts"]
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
        if per[c] > 5 or found[i]["q"] not in VIDEOS[-ROUND:] + ["回形针PaperClip 科普"]: continue
        d = ask({"ignore_no_formats_error": True}, "https://www.youtube.com/watch?v=" + i)
        seen[i] = d if "err" in d else {"title": d.get("title"), "channel": d.get("channel"), "dur": d.get("duration"), "subs": sorted((d.get("subtitles") or {}).keys()), "embed": d.get("playable_in_embed"), "views": d.get("view_count")}
        save("scan.json", seen)
        if len(seen) % 20 == 0: print("looked at", len(seen), "of", len(todo), flush=True)
    print("done")
except Stop as e: print("YouTube asked us to stop:", e)
ok = [i for i, r in seen.items() if any(s.split("-")[0] == "zh" for s in r.get("subs", [])) and r.get("embed")]
print("with human Chinese captions:", len(ok), "| shorts found:", sum(1 for i, f in found.items() if i != "_done" and f["k"] == "short"))
