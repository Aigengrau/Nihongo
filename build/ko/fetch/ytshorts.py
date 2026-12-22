# Reads the Shorts page of good Korean channels: one request per channel, with a
# pause after each, and it stops the first time YouTube says “too many”.
#   python -X utf8 build/ko/fetch/ytshorts.py
import yt_dlp, json, os, time, random
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "cache", "ko", "yt", "channels.json")
CH = ["talktomeinkorean", "EasyKorean", "KoreanwithMina", "choisusu", "ImmersioninKorean", "DailyKoreanwithJaerim", "StorytimeinKorean", "YunoKorean", "RiaKorea", "KoreanDailybySummer",
  "GoBilly", "90DayKorean", "KoreanUnnie", "seemilekorean", "LearnKoreanwithDadano", "1mincook", "1minutescience", "kurzgesagt_kr", "sebasi15", "ytnscience",
  "subusunews", "nikl_kr", "VisitKorea", "sbsnews8", "koreanpatch", "miss_vicky", "HailieKorean", "KoreanTeacherJ", "yangcha_korean", "EBSCulture"]
have = json.load(open(OUT, encoding="utf8")) if os.path.exists(OUT) else {}
for c in CH:
    if c in have: continue
    time.sleep(5 + random.random() * 3)
    try:
        with yt_dlp.YoutubeDL({"quiet": True, "no_warnings": True, "extract_flat": True, "skip_download": True, "playlistend": 48, "extractor_retries": 0}) as y:
            r = y.extract_info(f"https://www.youtube.com/@{c}/shorts", download=False)
        have[c] = [{"id": e["id"], "t": e.get("title"), "v": e.get("view_count")} for e in r.get("entries") or [] if e]
        print(c, r.get("channel"), len(have[c]), flush=True)
    except Exception as e:
        if any(x in str(e) for x in ("429", "not a bot")): print("YouTube asked us to stop:", str(e)[:120]); break
        have[c] = []; print(c, "—", str(e)[:90], flush=True)
    json.dump(have, open(OUT, "w", encoding="utf8"), ensure_ascii=False)
print("done")
