# The file lists of the Chinese recordings on Wikimedia Commons -> build/cache/raw/zh/commons.json
import json, os, time, urllib.parse, urllib.request
API = "https://commons.wikimedia.org/w/api.php"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "cache", "raw", "zh", "commons.json")
out = {}
for cat in ["Lingua_Libre_pronunciation-cmn", "Chinese_pronunciation"]:
    cont = {}; rows = []
    while True:
        q = {"action": "query", "list": "categorymembers", "cmtitle": "Category:" + cat, "cmlimit": "500", "cmtype": "file", "format": "json", **cont}
        r = urllib.request.Request(API + "?" + urllib.parse.urlencode(q), headers={"User-Agent": "StudyAppBuild/1.0"})
        for a in range(6):
            try: j = json.load(urllib.request.urlopen(r, timeout=60)); break
            except Exception as e:
                if a == 5: raise
                time.sleep(int(getattr(e, "headers", None) and e.headers.get("retry-after") or 5 * (a + 1)))
        rows += [m["title"] for m in j["query"]["categorymembers"]]
        if "continue" not in j: break
        cont = j["continue"]
    out[cat] = rows; print(cat, len(rows), flush=True)
json.dump(out, open(OUT, "w", encoding="utf8"), ensure_ascii=False)
