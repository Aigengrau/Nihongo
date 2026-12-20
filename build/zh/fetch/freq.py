"""wordfreq's Chinese list and the film-subtitle counts -> build/cache/zh/freq.tsv
   word <tab> Zipf in wordfreq <tab> Zipf in subtitles     (3 = once in a million words)"""
import gzip, math, os, struct, sys
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
RAW = os.path.join(ROOT, 'build/cache/raw/zh'); OUT = os.path.join(ROOT, 'build/cache/zh')

def unpack(b):
    """The little of MessagePack that wordfreq uses: arrays, strings, maps, numbers."""
    at = 0
    def take(n):
        nonlocal at
        s = b[at:at + n]; at += n; return s
    def one():
        c = take(1)[0]
        if c <= 0x7F: return c
        if 0x80 <= c <= 0x8F: return {one(): one() for _ in range(c & 15)}
        if 0x90 <= c <= 0x9F: return [one() for _ in range(c & 15)]
        if 0xA0 <= c <= 0xBF: return take(c & 31).decode('utf8')
        if c == 0xD9: return take(take(1)[0]).decode('utf8')
        if c == 0xDA: return take(struct.unpack('>H', take(2))[0]).decode('utf8')
        if c == 0xDC: return [one() for _ in range(struct.unpack('>H', take(2))[0])]
        if c == 0xDD: return [one() for _ in range(struct.unpack('>I', take(4))[0])]
        if c == 0xCC: return take(1)[0]
        if c == 0xCD: return struct.unpack('>H', take(2))[0]
        if c >= 0xE0: return c - 256
        raise ValueError(hex(c))
    return one()

z = {}
for n, words in enumerate(unpack(gzip.open(os.path.join(RAW, 'large_zh.msgpack.gz')).read())):
    if isinstance(words, dict): continue
    for w in words: z[w] = 9 - n / 100
sub = {}
for l in open(os.path.join(RAW, 'os2018_zh_50k.txt'), encoding='utf8'):
    w, n = l.split(); sub[w] = sub.get(w, 0) + int(n)
total = sum(sub.values())
with open(os.path.join(OUT, 'freq.tsv'), 'w', encoding='utf8', newline='\n') as f:
    for w in sorted(set(z) | set(sub)):
        f.write(f"{w}\t{z.get(w, 0):.2f}\t{math.log10(sub[w] / total * 1e9) if w in sub else 0:.2f}\n")
print(len(z), 'in wordfreq,', len(sub), 'in subtitles')
