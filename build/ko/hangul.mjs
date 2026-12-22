// content/hangul.mjs -> hangul.json, the chart the app reads (data.kana()).
import { ROWS, TRAPS } from './content/hangul.mjs';
import { pronounce, romanize } from '../../app/js/lang/ko/text.js';
import * as dict from '../../app/js/lang/ko/dict.js';

export function hangul() {
  let id = 0;
  const said = (w) => { const s = dict.lookupExact(w); const e = s?.[0]; return e?.kana?.[0]?.replace(/[[\]]/g, '') || pronounce(w); };
  const rows = ROWS.map(([kind, title, note, cells]) => ({ group: title, title, note, kind, cells: cells.map((c) => ({
    id: id++, kind, iso: c.iso, r: c.r ?? romanize(pronounce(c.iso)), how: c.how, note: c.note,
    x: c.x.map(([w, en]) => { const s = said(w); return [w, `${s !== w ? `[${s}] ` : ''}${romanize(s, w)}`, en]; }),
    confuse: c.confuse, say: c.say || c.iso, ...(c.noQuiz ? { noQuiz: 1 } : {}), ...(TRAPS[c.iso] ? { traps: TRAPS[c.iso] } : {}),
  })) }));
  const flat = rows.flatMap((r) => r.cells);
  const iso = new Set(flat.map((c) => c.iso));
  for (const c of flat) for (const x of c.confuse) if (!iso.has(x)) throw new Error(`hangul: ${c.iso} is mixed up with “${x}”, which is not there`);
  return { rows, flat, counts: { total: flat.length, base: rows.filter((r) => r.kind === 'vowel' || r.kind === 'consonant').flatMap((r) => r.cells).length } };
}
