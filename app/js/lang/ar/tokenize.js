// Cutting Arabic into words. The spaces do most of it; what is left is keeping
// punctuation apart and keeping set phrases together.
import { best, phraseAt, wordOf, resetMemo } from './dict.js';
import { isArabic } from './text.js';

// A run of letters with their marks; a run of anything else; a run of spaces.
const CUT = /([ء-ْٰٟٱۀ-ۓـ]+)|([A-Za-z0-9À-ɏ٠-٩]+(?:[.:,٫][0-9٠-٩]+)*)|(\s+)|([^\sء-ْٰٟٱۀ-ۓـA-Za-z0-9À-ɏ٠-٩]+)/g;

export const resetTokenizerCache = () => resetMemo();

/**
 * @returns {{s:string, i:number, kind:string, base?:string}[]}
 */
export function tokenize(text) {
  const runs = [...String(text ?? '').matchAll(CUT)].map((m) => ({
    s: m[0], i: m.index, kind: m[1] ? 'word' : m[2] ? 'other' : 'punct', space: !!m[3],
  }));
  const out = [];
  for (let n = 0; n < runs.length; n++) {
    const r = runs[n];
    if (r.kind !== 'word') { out.push(r.kind === 'other' ? { s: r.s, i: r.i, kind: 'punct' } : { s: r.s, i: r.i, kind: 'punct' }); continue; }
    // Words joined only by single spaces from here on: where a phrase could be.
    const run = [r];
    for (let m = n + 1; m + 1 < runs.length && run.length < 6 && runs[m].space && runs[m + 1].kind === 'word'; m += 2) run.push(runs[m + 1]);
    const ph = run.length > 1 ? phraseAt(run.map((x) => x.s), 0) : null;
    if (ph) {
      const last = run[ph.n - 1];
      out.push({ s: text.slice(r.i, last.i + last.s.length), i: r.i, kind: 'word', base: wordOf(ph.i) });
      n += (ph.n - 1) * 2;
      continue;
    }
    const b = best(r.s);
    out.push(b ? { s: r.s, i: r.i, kind: 'word', base: wordOf(b.i) } : { s: r.s, i: r.i, kind: 'unknown' });
  }
  return out;
}

/** The same, cut at the given places as well, with some stretches kept whole
 *  (the Shorts subtitles say where). */
export function splitAt(text, breaks, lookup, whole = null) {
  if (!breaks?.length && !whole?.length) return tokenize(text);
  const cuts = [...new Set([...(breaks || []), ...(whole || []).flat(), text.length])].sort((x, y) => x - y);
  const out = [];
  let prev = 0;
  for (const c of cuts) {
    if (c <= prev) continue;
    const s = text.slice(prev, c);
    if (whole?.some(([ws, we]) => ws === prev && we === c)) {
      const b = best(s);
      out.push({ s, i: prev, kind: 'word', base: b ? wordOf(b.i) : s });
    } else for (const t of tokenize(s)) out.push({ ...t, i: t.i + prev });
    prev = c;
  }
  return out;
}
export { isArabic };
