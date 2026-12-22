# The National Institute of the Korean Language's learners' dictionary
# (build/cache/raw/ko/krdict/*.xml) -> build/cache/ko/krdict.jsonl, English only.
#   python -I -X utf8 build/ko/fetch/krdict.py
import io, json, os, re, unicodedata
import xml.etree.ElementTree as ET
from concurrent.futures import ProcessPoolExecutor
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")
RAW = os.path.join(ROOT, "build", "cache", "raw", "ko", "krdict")
OUT = os.path.join(ROOT, "build", "cache", "ko", "krdict.jsonl")
nfc = lambda s: unicodedata.normalize("NFC", s or "").strip()

def feats(e):
    out = {}
    for f in e.findall("feat"):
        out.setdefault(f.get("att"), []).append(nfc(f.get("val")))
    return out

def read(name):
    rows = []
    # One value in the export holds a bare "<", which XML does not allow.
    raw = re.sub(rb'(?<=val=")[^"\n]*(?=")', lambda m: m.group(0).replace(b"<", b"&lt;"), open(os.path.join(RAW, name), "rb").read())
    for _, e in ET.iterparse(io.BytesIO(raw), events=("end",)):
        if e.tag != "LexicalEntry":
            continue
        f = feats(e); one = lambda k: (f.get(k) or [""])[0]
        lemma = e.find("Lemma")
        r = {"id": int(e.get("val")), "w": feats(lemma).get("writtenForm", [""])[0], "h": int(one("homonym_number") or 0),
             "u": one("lexicalUnit"), "p": one("partOfSpeech"), "lv": one("vocabularyLevel"), "o": one("origin"),
             "cat": f.get("semanticCategory", []), "sub": f.get("subjectCategiory", []), "pr": [], "cj": [], "rel": [], "s": []}
        for w in e.findall("WordForm"):
            x = feats(w); t = x.get("type", [""])[0]
            if t == "발음": r["pr"] += x.get("pronunciation", [])
            elif t == "활용": r["cj"] += x.get("writtenForm", [])
        for w in e.findall("RelatedForm"):
            x = feats(w); r["rel"].append([x.get("type", [""])[0], x.get("writtenForm", [""])[0]])
        for s in e.findall("Sense"):
            x = feats(s); en = ["", ""]
            for q in s.findall("Equivalent"):
                y = feats(q)
                if y.get("language", [""])[0] == "영어": en = [y.get("lemma", [""])[0], y.get("definition", [""])[0]]
            ex = [[feats(q).get("type", [""])[0], *feats(q).get("example", [])] for q in s.findall("SenseExample")]
            r["s"].append({"en": en[0], "def": en[1], "ko": x.get("definition", [""])[0], "pat": x.get("syntacticPattern", []), "ann": x.get("syntacticAnnotation", []) + x.get("annotation", []), "x": ex})
        rows.append(r); e.clear()
    return rows

if __name__ == "__main__":
    with ProcessPoolExecutor(6) as pool:
        rows = [r for l in pool.map(read, sorted(os.listdir(RAW))) for r in l]
    rows.sort(key=lambda r: r["id"])
    with open(OUT, "w", encoding="utf8", newline="\n") as f:
        for r in rows: f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(len(rows), "entries")
