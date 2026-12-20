// content/alphabet.mjs -> the chart the app reads (data.kana()).
import { LETTERS, MARKS, EXTRAS } from './content/alphabet.mjs';
const T = 'ـ';
export function alphabet() {
  const rows = [];
  let id = 0;
  for (const [title, cells] of LETTERS) {
    rows.push({ group: title, title, kind: 'letter', cells: cells.map((c) => {
      const { iso } = c;
      const forms = c.two ? [iso, iso + T, T + iso + T, T + iso] : [iso, iso, T + iso, T + iso];
      // Joined, it is shown the way it looks inside a word.
      return { id: id++, kind: 'letter', iso, join: c.two ? T + iso + T : T + iso, r: c.r, name: c.name, nameAr: c.nameAr, how: c.how, forms, note: c.note, x: c.x, confuse: c.confuse, say: c.nameAr };
    }) });
  }
  for (const [kind, list] of [['mark', MARKS], ['extra', EXTRAS]]) {
    for (const [title, note, cells] of list) {
      rows.push({ group: title, title, note, kind, cells: cells.map((c) => ({
        id: id++, kind, iso: c.iso, join: c.join, r: c.r, name: c.name, nameAr: c.nameAr, how: c.how, note: c.note, x: c.x, confuse: c.confuse, say: c.say,
        // Asked by sound, these have no single answer: “ʾ” is three signs.
        ...(['ء', 'ؤ', 'ئ', 'أ', 'ى', 'ة'].includes(c.iso) ? { noQuiz: 1 } : {}),
      })) });
    }
  }
  const flat = rows.flatMap((r) => r.cells);
  return { rows, flat, counts: { total: flat.length, base: 28 } };
}
