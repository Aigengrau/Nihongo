// content/alphabet.mjs -> the chart the app reads (data.kana()).
import { ROWS } from './content/alphabet.mjs';
import { reading } from '../../app/js/lang/es/text.js';
export function alphabet() {
  let id = 0;
  const rows = ROWS.map(([kind, title, note, cells]) => ({ group: title, title, note, kind, cells: cells.map((c) => ({
    id: id++, kind, iso: c.iso, join: c.iso, r: c.r, name: c.name, nameEs: c.nameEs, how: c.how, note: c.note,
    x: c.x.map(([w, en]) => [w, reading(w), en]), confuse: c.confuse, say: c.say || c.iso, ...(c.noQuiz ? { noQuiz: 1 } : {}),
  })) }));
  const flat = rows.flatMap((r) => r.cells);
  const iso = new Set(flat.map((c) => c.iso));
  for (const c of flat) for (const x of c.confuse) if (!iso.has(x)) throw new Error(`alphabet: ${c.iso} is mixed up with “${x}”, which is not there`);
  return { rows, flat, counts: { total: flat.length, base: rows.filter((r) => r.kind === 'letter').flatMap((r) => r.cells).length } };
}
