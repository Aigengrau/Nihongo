// content/pinyin.mjs -> the chart the app reads (data.kana()).
import { ROWS } from './content/pinyin.mjs';
import * as dict from '../../app/js/lang/zh/dict.js';
import { retone, tone, fold } from '../../app/js/lang/zh/text.js';

const ONE = new Map();   // syllable -> the commonest character said that way first
function characterFor(py) {
  if (!ONE.size) {
    const best = new Map();
    for (let c = 0x4e00; c < 0x9fff; c++) {
      const ch = String.fromCharCode(c);
      const l = dict.entriesOf(ch);
      if (!l || dict.wordOf(l[0]) !== ch) continue;
      const p = dict.pinyinOf(l[0]); const z = dict.weightOf(l[0]) + (dict.isTaught(l[0]) ? 20 : 0);   // one the learner will meet, where there is one
      if (!best.has(p) || best.get(p) < z) { best.set(p, z); ONE.set(p, ch); }
    }
  }
  return ONE.get(py) || '';
}
const word = (w) => { const [e] = dict.lookupExact(w); if (!e) throw new Error(`pinyin: ${w} is not in the dictionary`); return [w, e.kana[0], e.glosses[0]]; };

/**
 * @param {(w:string, r:string)=>void} record  called for everything that will be said aloud
 * @param {(r:string)=>boolean} recorded  is there a recording of this syllable?
 */
export function pinyinChart(record, recorded) {
  let id = 0;
  const say = (r, w = '') => { const s = { w: w || characterFor(r) || r, r }; record(s.w, s.r); return s; };
  const rows = ROWS.map(([kind, title, note, cells]) => ({ group: title, title, note, kind, cells: cells.map((c) => {
    const cell = { id: id++, kind };
    if (kind === 'pair') {
      const [w, r, en] = word(c[0]);
      const [a, b] = c[1].split(' + ');
      const name = { 1: 'high', 2: 'rising', 3: 'low', 4: 'falling', light: 'light' };
      const got = r.split(' ').map((s) => (tone(s) === 5 ? 'light' : String(tone(s)))).join(' + ');
      if (got !== c[1]) throw new Error(`pinyin: ${w} is ${r}, not ${c[1]}`);
      return { ...cell, iso: r.replace(' ', ''), r: c[1], how: `${name[a]}, then ${name[b]}.`, x: [[w, r, en]], say: say(r, w), confuse: [] };
    }
    const [iso, r, how, words, more = {}] = c;
    const x = words ? words.split(' ').map(word) : [];
    const base = { ...cell, iso, r, how, ...(more.note ? { note: more.note } : {}), x, confuse: (more.mix || '').split(' ').filter(Boolean) };
    if (kind === 'rule') return { ...base, noQuiz: 1, say: say(x[0][1], x[0][0]) };
    if (kind === 'tone' || kind === 'twin') {
      const four = [1, 2, 3, 4].map((t) => retone(iso, t)).filter((s) => s === iso || recorded(s));
      return { ...base, say: say(iso), tones: four.map((s) => [s, say(s).w]), confuse: kind === 'tone' ? four.filter((s) => s !== iso) : base.confuse };
    }
    // A letter is heard in the first syllable of a word that has it, in all four tones.
    const written = iso.replace('-', '');
    const syl = x.flatMap((w) => w[1].split(' ')).find((s) => {
      const f = fold(s);
      return kind === 'initial' ? f.startsWith(written) && (written.length > 1 || f[1] !== 'h') : true;
    })?.toLowerCase() || x[0][1].split(' ')[0].toLowerCase();
    const four = [1, 2, 3, 4].map((t) => retone(syl, t)).filter((s) => recorded(s));
    return { ...base, say: say(syl), tones: four.map((s) => [s, say(s).w]) };
  }) }));
  const flat = rows.flatMap((r) => r.cells);
  return { rows, flat, counts: { total: flat.length, base: flat.filter((c) => c.kind === 'tone').length } };
}
