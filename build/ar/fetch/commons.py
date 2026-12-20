import urllib.request, urllib.parse, json, sys, time, os
API="https://commons.wikimedia.org/w/api.php"
out={}
for cat in ["Lingua_Libre_pronunciation-ara","Lingua_Libre_pronunciation-arz","Lingua_Libre_pronunciation-apc","Arabic_pronunciation"]:
    cont={}; rows=[]
    while True:
        q={"action":"query","list":"categorymembers","cmtitle":"Category:"+cat,"cmlimit":"500","cmtype":"file","format":"json",**cont}
        r=urllib.request.Request(API+"?"+urllib.parse.urlencode(q),headers={"User-Agent":"NihongoBuild/1.0"})
        for a in range(4):
            try: j=json.load(urllib.request.urlopen(r,timeout=60)); break
            except Exception as e: time.sleep(3)
        rows+=[m["title"] for m in j["query"]["categorymembers"]]
        if "continue" not in j: break
        cont=j["continue"]
    out[cat]=rows; print(cat,len(rows),flush=True)
json.dump(out,open(os.path.join(os.path.dirname(os.path.abspath(__file__)),"commons.json"),"w",encoding="utf8"),ensure_ascii=False)
