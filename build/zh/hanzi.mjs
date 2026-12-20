// The characters the taught words are written with, and what each is built from.
import { hanzi as readHanzi, lines, cut } from './lib.mjs';
import * as dict from '../../app/js/lang/zh/dict.js';
import { fold, tone } from '../../app/js/lang/zh/text.js';

// Not shown as parts: layout marks, single strokes, and shapes that only exist inside characters.
const OPS = /[⿰-⿿？丨丶丿乀乁乙乚乛亅亠冂冖凵勹匚匸卩厶丷龴龶龷⺀-⻳㇀-㇣]/u;
const short = (s) => (s || '').replace(/\([^)]*\)/g, '').split(/[;,]/).map((x) => x.trim()).filter(Boolean);
/** How it is built, where the source tells a story that is wrong or unkind. */
const HOW = new Map(lines('hanzi-built.txt').map((l) => cut(l)));
const own = new Map(lines('hanzi-meanings.txt').map((l) => { const [c, m] = cut(l); return [c, m.split(/;\s*/)]; }));

/** @param words taught words with lv (a number), w, r, id, fq, m, t */
export function hanziDeck(words, idOf, LEVELS) {
  const all = readHanzi();
  const by = new Map();
  for (const w of words) {
    const chars = [...w.w];
    const syl = w.r.split(' ');
    chars.forEach((c, n) => {
      if (!/[㐀-鿿]/.test(c)) return;
      if (!by.has(c)) by.set(c, { c, v: [], py: new Map(), lv: 9, weight: 0 });
      const k = by.get(c);
      if (!k.v.includes(w)) k.v.push(w);
      k.lv = Math.min(k.lv, w.lv);
      k.weight += 1 / (w.fq + 20);
      if (syl.length === chars.length) { const p = syl[n].toLowerCase(); k.py.set(p, (k.py.get(p) || 0) + (w.w === c ? 100 : 0) + 1 / (w.fq + 20)); }
    });
  }
  const ranked = [...by.values()].sort((a, b) => b.weight - a.weight);
  ranked.forEach((k, i) => { k.fq = i + 1; });
  const guessed = [];
  const name = (c) => (own.get(c) || short(all.get(c)?.definition))[0] || '';
  const of = (c) => `${c}${name(c) ? ` (${name(c)})` : ''}`;
  const rows = ranked.map((k) => {
    const h = all.get(k.c) || {};
    const single = k.v.filter((w) => w.w === k.c);
    let m = own.get(k.c);
    if (!m && single.length) m = single.flatMap((w) => w.m).slice(0, 3).map((x) => x.replace(/^\((.*)\)$/, '$1'));
    if (!m) { m = short(h.definition).slice(0, 3); guessed.push([k.lv, k.c, m.join('; '), k.v.slice(0, 3).map((w) => w.w).join(' ')]); }
    const said = [...k.py].sort((a, b) => b[1] - a[1]).map(([p]) => p);
    // 子 is light in most words and zǐ by itself: show its full tone too.
    const clear = said.filter((p, n) => !(n && tone(p) === 5 && !single.some((w) => w.r === p) && said.some((q) => q !== p && fold(q) === fold(p))));
    const py = [...new Set([...clear, ...(said.every((p) => tone(p) === 5) ? (h.pinyin || []).slice(0, 1) : [])])].slice(0, 4);
    const e = h.etymology;
    let how = HOW.get(k.c) ?? '';
    if (HOW.has(k.c)) { /* written by hand */ } else if (e?.type === 'pictophonetic' && e.semantic && e.phonetic) {
      const i = dict.entriesOf(e.phonetic)?.[0];
      const p = i === undefined ? (all.get(e.phonetic)?.pinyin || [])[0] : dict.pinyinOf(i);
      how = `${of(e.semantic)} for the meaning, ${e.phonetic}${p ? ` ${p}` : ''} for the sound`;
    } else if (e?.type === 'pictographic' && e.hint) how = `a picture: ${e.hint[0].toLowerCase()}${e.hint.slice(1)}`;
    else if (e?.type === 'ideographic' && e.hint) how = e.hint;
    how = how.replace(/; compare .*$/, '').replace(/; \S+ also provides the pronunciation/, ', which also gives the sound').replace(/(\S) provides the pronunciation/, '$1 gives the sound').replace(/ {2,}/g, ' ');
    const comp = [...new Set([...(h.decomposition || '')].filter((c) => !OPS.test(c) && c !== k.c))].slice(0, 4).map((c) => ({ r: c, m: name(c) })).filter((x) => x.m);
    const old = k.v.map((w) => { const t = [...(w.t || '').split(', ')[0]]; const s = [...w.w]; return t.length === s.length ? t[s.indexOf(k.c)] : ''; }).filter((t) => t && t !== k.c);
    k.v.sort((a, b) => (b.w === k.c) - (a.w === k.c) || a.lv - b.lv || a.fq - b.fq);
    return {
      c: k.c, lv: LEVELS[k.lv - 1], fq: k.fq, m, py,
      ...(old.length ? { t: [...new Set(old)].join(', ') } : {}), ...(how ? { how } : {}), ...(comp.length > 1 ? { comp } : {}),
      s: h.matches?.length || undefined, v: k.v.slice(0, 12).map((w) => w.id), id: idOf('char', k.c),
    };
  });
  return { rows, guessed };
}
