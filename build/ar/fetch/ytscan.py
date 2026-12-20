# Finds Arabic videos that carry a HUMAN-written Arabic caption track.
import yt_dlp, json, os, sys
from concurrent.futures import ThreadPoolExecutor
HERE=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.join(HERE,"yt","scan.json")
Q=["Easy Arabic","Easy Egyptian Arabic street interview","Easy Palestinian Arabic","Super Easy Standard Arabic","Easy Standard Arabic interview",
"Arabic comprehensible input MSA story","Comprehensible Input Arabic A1 story","Learn Arabic through story beginners english subtitles",
"قصص أطفال بالعربية الفصحى مع ترجمة","قصة قصيرة عربية فصحى للمبتدئين","My Arabic Class Juha story","Learn Arabic with Asmae slow",
"TEDx Talks عربي","TED بالعربي","وثائقي قصير الجزيرة","AJ+ عربي","الدحيح","تعلم العربية محادثة يومية فصحى","Arabic podcast for intermediate learners fusha",
"Learn Arabic with Khasu listening","Arabic listening practice intermediate fusha","Arabic all the time story","قصة جحا رسوم متحركة عربية","وصفة طبخ بالعربية سهلة","Learn Arabic through drama and movies fusha conversation"]
seen=json.load(open(OUT,encoding="utf8")) if os.path.exists(OUT) else {}
flat={"quiet":True,"no_warnings":True,"extract_flat":True,"skip_download":True}
def search(q):
    try:
        with yt_dlp.YoutubeDL(flat) as y: return [e for e in y.extract_info("ytsearch30:"+q,download=False)["entries"] if e]
    except Exception as e: return []
ids={}
with ThreadPoolExecutor(5) as ex:
    for es in ex.map(search,Q):
        for e in es:
            if e.get("duration") and 45<=e["duration"]<=1500: ids[e["id"]]=1
todo=[i for i in ids if i not in seen]; print("candidates",len(ids),"todo",len(todo),flush=True)
full={"quiet":True,"no_warnings":True,"skip_download":True,"ignore_no_formats_error":True}
def probe(i):
    try:
        with yt_dlp.YoutubeDL(full) as y: d=y.extract_info("https://www.youtube.com/watch?v="+i,download=False)
        return i,{"title":d.get("title"),"channel":d.get("channel"),"dur":d.get("duration"),"views":d.get("view_count"),"subs":sorted((d.get("subtitles") or {}).keys()),"lang":d.get("language"),"embed":d.get("playable_in_embed"),"w":d.get("width"),"h":d.get("height")}
    except Exception as e: return i,{"err":str(e)[:120]}
n=0
with ThreadPoolExecutor(4) as ex:
    for i,r in ex.map(probe,todo):
        seen[i]=r; n+=1
        if n%25==0: json.dump(seen,open(OUT,"w",encoding="utf8"),ensure_ascii=False); print(n,flush=True)
json.dump(seen,open(OUT,"w",encoding="utf8"),ensure_ascii=False)
ok=[(i,r) for i,r in seen.items() if any(s.split("-")[0]=="ar" for s in r.get("subs",[]))]
print("with human Arabic captions:",len(ok),"errors",sum("err" in r for r in seen.values()))
