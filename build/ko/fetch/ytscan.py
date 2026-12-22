# Finds Korean videos that carry a HUMAN-written Korean caption track, and Shorts
# with either such a track or YouTube's own transcript of the speech.
# One request at a time, with a pause after each; the first time YouTube says
# “too many” it stops for good and keeps what it has.
#   python build/ko/fetch/ytscan.py [video|short]      searches, then looks at up to four from each maker
#   python build/ko/fetch/ytscan.py ids id id …         looks at just those
import yt_dlp, json, os, sys, time, random
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "cache", "ko", "yt"); os.makedirs(OUT, exist_ok=True)
VIDEOS = ["comprehensible input Korean beginner", "Korean comprehensible input super beginner story", "Immersion in Korean beginner", "slow Korean story for beginners Korean subtitles", "TOPIK 1 listening story Korean subtitles", "쉬운 한국어 이야기 초급 듣기",
  "Easy Korean street interview", "Didi의 한국문화 podcast", "Choisusu's Korean podcast", "Korean vlog for learners 한국어 자막", "중급 한국어 듣기 팟캐스트 자막", "Talk To Me In Korean iyagi", "Korean conversation daily life 한국어 회화 드라마 초급",
  "백종원 요리비책 레시피", "하루한끼 요리 자막", "박막례 할머니 korea grandma", "세바시 강연 자막", "1분과학", "지식 애니메이션 한국어 자막 과학 쿠르츠게작트", "TED-Ed 한국어 자막", "한국 역사 이야기 애니메이션 자막", "서울 여행 브이로그 한국어 자막",
  "뽀로로 한국어 자막", "전래동화 한국어 자막 호랑이", "고급 한국어 뉴스 듣기 TOPIK 6", "스브스뉴스 자막", "한국 전통 문화 소개 자막", "TOPIK II 듣기 이야기 중급 한국어",
  # The second round, for T4 to T6, where the first found little.
  "우리역사넷 자막 지원", "한눈에 보는 세상 Kurzgesagt", "Didi's Korean Culture Podcast 한국 문화", "세바시 외국인 한국어 강연", "TTMIK Iyagi intermediate Korean listening", "최수수 Korean Podcast for Intermediate", "국립국어원 우리말 자막", "국립중앙박물관 유물 이야기 자막 해설"]
SHORTS = ["learn korean shorts dialogue", "korean shorts daily conversation 한국어 회화", "한국어 배우기 shorts", "slow korean story shorts", "한국어 문법 차이 shorts", "korean teacher shorts 한국어 선생님", "부산 사투리 shorts", "korean listening practice shorts",
  "맞춤법 shorts", "오늘의 상식 shorts 1분", "korean food shorts 한국어 자막", "korean vlog shorts 한국어 자막", "과학 상식 shorts", "속담 shorts 한국어", "TOPIK shorts 듣기"]
ids = sys.argv[2:] if sys.argv[1:2] == ["ids"] else None
kinds = [] if ids else sys.argv[1:] or ["video", "short"]
def load(n): p = os.path.join(OUT, n); return json.load(open(p, encoding="utf8")) if os.path.exists(p) else {}
def save(n, d): json.dump(d, open(os.path.join(OUT, n), "w", encoding="utf8"), ensure_ascii=False, indent=0)
class Stop(Exception): pass
def ask(opts, what):
    time.sleep(3 + random.random() * 2)
    try:
        with yt_dlp.YoutubeDL({"quiet": True, "no_warnings": True, "skip_download": True, "extractor_retries": 0, **opts}) as y: return y.extract_info(what, download=False)
    except Exception as e:
        if any(x in str(e) for x in ("429", "not a bot", "Sign in to confirm you", "try again later")): raise Stop(str(e)[:160])
        return {"err": str(e)[:120]}
found, seen = load("found.json"), load("scan.json")
try:
    for kind, qs, lo, hi in (("video", VIDEOS, 60, 960), ("short", SHORTS, 12, 95)):
        if kind not in kinds: continue
        for q in qs:
            if q in found.get("_done", []): continue
            r = ask({"extract_flat": True, "playlistend": 30}, f"ytsearch15:{q}" if kind == "video" else "https://www.youtube.com/results?search_query=" + q.replace(" ", "+") + "&sp=EgIYAQ%3D%3D")
            for e in r.get("entries") or []:
                if e and e.get("duration") and lo <= e["duration"] <= hi and len(e["id"]) == 11: found.setdefault(e["id"], {"k": kind, "t": e.get("title"), "c": e.get("channel"), "d": e["duration"], "v": e.get("view_count"), "q": q})
            found.setdefault("_done", []).append(q); save("found.json", found); print(kind, q, sum(1 for x in found if x != "_done"), flush=True)
    per = {}
    todo = ids or [i for i, f in found.items() if i != "_done" and f["k"] in kinds]
    for n, i in enumerate(todo):
        c = found.get(i, {}).get("c"); per[c] = per.get(c, 0) + 1
        if i in seen or (not ids and per[c] > 4): continue
        d = ask({"ignore_no_formats_error": True}, "https://www.youtube.com/watch?v=" + i)
        seen[i] = d if "err" in d else {"title": d.get("title"), "channel": d.get("channel"), "dur": d.get("duration"), "subs": sorted(d.get("subtitles") or {}), "asr": "ko-orig" in (d.get("automatic_captions") or {}), "embed": d.get("playable_in_embed"), "views": d.get("view_count"), "lang": d.get("language"), "w": d.get("width"), "h": d.get("height")}
        save("scan.json", seen)
        if len(seen) % 20 == 0: print("looked at", len(seen), "at", n, "of", len(todo), flush=True)
    print("done")
except Stop as e: print("YouTube asked us to stop:", e)
ok = [i for i, r in seen.items() if any(s.split("-")[0] == "ko" for s in r.get("subs", [])) and r.get("embed")]
print("with human Korean captions:", len(ok), "| with a speech track:", sum(1 for r in seen.values() if r.get("asr")), "| shorts found:", sum(1 for i, f in found.items() if i != "_done" and f["k"] == "short"))
