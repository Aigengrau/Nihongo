import json, sys, os, re, collections
H=os.path.dirname(os.path.abspath(__file__))
out=open(os.path.join(H,"wikt-trim.jsonl"),"w",encoding="utf8")
pos=collections.Counter(); n=0; aud=0; ex={}
keysc=collections.Counter()
for line in open(os.path.join(H,"wikt-ar.jsonl"),encoding="utf8"):
    d=json.loads(line); 
    if d.get("source")=="thesaurus": continue
    pos[d["pos"]]+=1
    senses=[]
    for s in d.get("senses",[]):
        g=s.get("glosses") or s.get("raw_glosses")
        if not g: continue
        senses.append({"g":g,"t":s.get("tags",[]),"fo":[x["word"] for x in s.get("form_of",[])],"ao":[x["word"] for x in s.get("alt_of",[])],"tp":s.get("topics",[]),
          "ex":[[e.get("text"),e.get("english") or e.get("translation"),e.get("type")] for e in s.get("examples",[]) if e.get("text") and (e.get("english") or e.get("translation"))][:3]})
    forms=[[f["form"],f.get("tags",[]),f.get("roman","")] for f in d.get("forms",[]) if f.get("form")]
    roots=[]
    for t in d.get("etymology_templates",[]):
        if t["name"] in("ar-root","root","ar-rootbox") : roots.append(t.get("args",{}))
    for t in d.get("head_templates",[]): 
        pass
    cats=[c if isinstance(c,str) else c.get("name") for c in d.get("categories",[])]
    for s in d.get("senses",[]): cats+= [c if isinstance(c,str) else c.get("name") for c in s.get("categories",[])]
    rc=[c for c in cats if c and "belonging to the root" in c]
    snd=[[x.get("audio"),x.get("mp3_url") or x.get("ogg_url"),x.get("tags",[])] for x in d.get("sounds",[]) if x.get("audio")]
    aud+=bool(snd)
    r={"w":d["word"],"p":d["pos"],"e":d.get("etymology_number"),"h":[[t["name"],t.get("args",{}),t.get("expansion","")] for t in d.get("head_templates",[])],"f":forms,"s":senses,"r":roots,"rc":rc,"a":snd,"rel":[x.get("word") for x in d.get("related",[])][:10]}
    out.write(json.dumps(r,ensure_ascii=False)+"\n"); n+=1
    if d["pos"] in("root","verb","noun","adj") and ex.get(d["pos"],0)<2 and d["word"] in ("ك ت ب","كتب","كتاب","كبير","بيت","جديد","د ر س","مدرسة"):
        ex[d["pos"]]=ex.get(d["pos"],0)+1; print(json.dumps(r,ensure_ascii=False)[:3800]); print("---")
print(n,pos.most_common(40)); print("with audio",aud)
