# Tatoeba's Chinese-English pairs -> build/cache/zh/pairs.tsv (id, Chinese, English).
import bz2, collections, os
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "cache")
raw = os.path.join(R, "raw", "zh")
links = collections.defaultdict(list)
for l in bz2.open(os.path.join(raw, "cmn-eng_links.tsv.bz2"), "rt", encoding="utf8"):
    a, e = l.split(); links[a].append(e)
want = {e for v in links.values() for e in v}
eng = {}
# The English side is the same file the Arabic build uses.
for l in bz2.open(os.path.join(R, "raw", "ar", "eng_sentences.tsv.bz2"), "rt", encoding="utf8"):
    i, _, t = l.rstrip("\n").split("\t", 2)
    if i in want: eng[i] = t
n = 0
with open(os.path.join(R, "zh", "pairs.tsv"), "w", encoding="utf8", newline="\n") as f:
    for l in bz2.open(os.path.join(raw, "cmn_sentences.tsv.bz2"), "rt", encoding="utf8"):
        i, _, t = l.rstrip("\n").split("\t", 2)
        out = [eng[e] for e in links.get(i, []) if e in eng]
        if not out or "\t" in t: continue
        # several translations: the shortest is usually the plainest
        f.write(f"{i}\t{t}\t{min(out, key=len)}\n"); n += 1
print(n, "pairs")
