# Vowel the candidate sentences with CATT (Abjad AI, Apache 2.0).
#   build/cache/ar/cands.tsv -> build/cache/ar/vowelled.tsv  (id, vowelled Arabic)
# The output is a proposal: build.mjs keeps a word's vowels only where they agree
# with a reading the dictionary knows. Already vowelled sentences are kept.
import os, sys, time
sys.stdout.reconfigure(encoding="utf8")
from catt_tashkeel import CATTEncoderDecoder
C = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "cache", "ar")
out = os.path.join(C, "vowelled.tsv")
done = {}
if os.path.exists(out):
    for l in open(out, encoding="utf8"):
        p = l.rstrip("\n").split("\t")
        if len(p) == 2: done[p[0]] = p[1]
rows = [l.rstrip("\n").split("\t") for l in open(os.path.join(C, "cands.tsv"), encoding="utf8") if l.strip()]
todo = [(r[0], r[1]) for r in rows if r[0] not in done]
todo.sort(key=lambda r: len(r[1]))
m = CATTEncoderDecoder()
t = time.time()
with open(out, "a", encoding="utf8", newline="\n") as f:
    for i in range(0, len(todo), 16):
        b = todo[i:i + 16]
        for (k, _), v in zip(b, m.do_tashkeel_batch([x for _, x in b], verbose=False)):
            f.write(f"{k}\t{v}\n")
        f.flush()
        if i % 320 == 0: print(i, "of", len(todo), round(time.time() - t), "s", flush=True)
print("done", len(todo), round(time.time() - t), "s")
