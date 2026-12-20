// Cutting Spanish into words. Spaces do most of it; what is left is keeping
// punctuation apart, keeping set phrases together, and telling each word which
// one stood before it (la casa / se casa) and which comes next (fue un / fue a).
import { best, phraseAt, wordOf, resetMemo } from './dict.js';

const W = 'A-Za-zÀ-ÖØ-öø-ÿ';
const CUT = new RegExp(`([${W}]+(?:['’][${W}]+)*)|([0-9]+(?:[.:,][0-9]+)*[ºª%]?)|(\\s+)|([^\\s${W}0-9]+)`, 'g');

export const resetTokenizerCache = () => resetMemo();

/** @returns {{s:string, i:number, kind:string, base?:string}[]} */
export function tokenize(text) {
  const runs = [...String(text ?? '').matchAll(CUT)].map((m) => ({ s: m[0], i: m.index, kind: m[1] ? 'word' : 'punct', space: !!m[3] }));
  const out = [];
  let prev = '';
  for (let n = 0; n < runs.length; n++) {
    const r = runs[n];
    if (r.kind !== 'word') { out.push({ s: r.s, i: r.i, kind: 'punct' }); if (!r.space) prev = ''; continue; }
    // Words joined only by spaces from here on: where a phrase could be.
    const run = [r];
    for (let m = n + 1; m + 1 < runs.length && run.length < 7 && runs[m].space && runs[m + 1].kind === 'word'; m += 2) run.push(runs[m + 1]);
    const ph = run.length > 1 ? phraseAt(run.map((x) => x.s), 0) : null;
    if (ph) {
      const last = run[ph.n - 1];
      out.push({ s: text.slice(r.i, last.i + last.s.length), i: r.i, kind: 'word', base: wordOf(ph.i) });
      n += (ph.n - 1) * 2;
      prev = last.s;
      continue;
    }
    const b = best(r.s, prev || (run.length > 1 && !out.some((t) => t.kind !== 'punct') ? '^' : ''), run[1]?.s);
    out.push(b ? { s: r.s, i: r.i, kind: 'word', base: wordOf(b.i) } : { s: r.s, i: r.i, kind: 'unknown' });
    prev = r.s;
  }
  return out;
}

/** The same, cut at the given places as well, with some stretches kept whole
 *  (the Shorts subtitles say where). */
export function splitAt(text, breaks, lookup, keep = null) {
  if (!breaks?.length && !keep?.length) return tokenize(text);
  const cuts = [...new Set([...(breaks || []), ...(keep || []).flat(), text.length])].sort((x, y) => x - y);
  const out = [];
  let from = 0;
  for (const c of cuts) {
    if (c <= from) continue;
    const s = text.slice(from, c);
    if (keep?.some(([a, b]) => a === from && b === c)) {
      const b = best(s);
      out.push({ s, i: from, kind: 'word', base: b ? wordOf(b.i) : s });
    } else for (const t of tokenize(s)) out.push({ ...t, i: t.i + from });
    from = c;
  }
  return out;
}
