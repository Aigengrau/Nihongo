// content/words-*.txt: gives every line that has none the number of its entry in
// the learners’ dictionary — `word|meaning|part` becomes `number | word | meaning | part`.
// Where a spelling is several words the English decides, and doubt is reported.
//   node build/ko/number-words.mjs
import fs from 'node:fs';
import path from 'node:path';
import { CACHE, CONTENT, LEVELS } from './lib.mjs';
import { PART } from './dict-parts.mjs';
import { EXTRA } from './content/lexicon-fixes.mjs';

export const SHORT = { n: 'noun', v: 'verb', a: 'adjective', d: 'adverb', c: 'counter', p: 'pronoun', t: 'determiner', i: 'interjection', '#': 'number', ph: 'phrase' };
const K = fs.readFileSync(path.join(CACHE, 'krdict.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((r) => r.u === '단어' && PART[r.p]);
const by = new Map();
for (const r of K) { if (!by.has(r.w)) by.set(r.w, []); by.get(r.w).push(r); }
const own = new Set(EXTRA.map((x) => `${x[0]}|${x[1]}`));
const SMALL = new Set('to a an the of in on at for with by and or not be is are one’s someone something sb sth up out off it that this from'.split(' '));
const stem = (w) => w.replace(/(ing|ed|es|s|ly|ful)$/, '');
const bag = (s) => [...new Set((s.toLowerCase().replace(/’/g, "'").match(/[a-z]+(?:'[a-z]+)?/g) || []).filter((x) => !SMALL.has(x)).map(stem))];
const NEAR = { noun: ['number', 'adverb', 'counter', 'pronoun', 'determiner'], adverb: ['noun', 'determiner'], pronoun: ['noun', 'determiner', 'interjection'], number: ['determiner', 'noun'], determiner: ['number', 'pronoun', 'noun'], counter: ['noun'], interjection: ['adverb', 'noun', 'pronoun'], verb: ['adjective'], adjective: ['verb'] };
const LV = { 초급: 3, 중급: 2, 고급: 1 };

const used = new Map(); const report = { none: [], unsure: [], twice: [] };
for (const lv of LEVELS) {
  const f = path.join(CONTENT, `words-${lv.toLowerCase()}.txt`);
  if (!fs.existsSync(f)) continue;
  const out = [];
  for (const line of fs.readFileSync(f, 'utf8').normalize('NFC').split(/\r?\n/)) {
    if (!line.trim() || line.startsWith('#')) { out.push(line); continue; }
    const c = line.split('|').map((x) => x.trim());
    let id; let w; let m; let p; let hint = '';
    if (/^\d+$/.test(c[0])) [id, w, m, p, hint = ''] = c;
    else {
      [w, m, p] = c; p = SHORT[p || 'n'] || p; id = ''; let set = '';
      if (/#\d+$/.test(w)) [w, set] = w.split('#');
      const mine = bag(m);
      const cand = (by.get(w) || []).map((r) => {
        const same = PART[r.p] === p;
        let s = (LV[r.lv] || 0) * 0.5 + (same ? 2.5 : (NEAR[p] || []).includes(PART[r.p]) ? 0.8 : -4);
        r.s.forEach((x, n) => { const b = new Set(bag(x.en)); s += mine.filter((y) => b.has(y)).length * (n === 0 ? 3 : n < 3 ? 1.5 : 1); });
        if (used.has(`${r.id}`)) s -= 2;
        return [s, r];
      }).sort((a, b) => b[0] - a[0]);
      if (set) id = set;
      else if (own.has(`${w}|${p}`)) id = '0';
      else if (!cand.length || cand[0][0] < 0) { report.none.push(`${lv} ${w} (${m})`); id = '0'; } else {
        id = String(cand[0][1].id);
        const hit = cand[0][1].s.some((x) => { const b = new Set(bag(x.en)); return mine.some((y) => b.has(y)); });
        if (cand[1] && (cand[0][0] - cand[1][0] < 1.6 || !hit)) report.unsure.push(`${lv} ${w} “${m}” → ${id} ${cand[0][1].s.map((x) => x.en).join(' / ').slice(0, 50)} ‖ ${cand[1][1].id} ${cand[1][1].s.map((x) => x.en).join(' / ').slice(0, 50)}`);
      }
    }
    const k = id === '0' ? `${w}|${p}` : id;
    if (used.has(k)) { report.twice.push(`${lv} ${w} (${m}) = ${used.get(k)}`); continue; }
    used.set(k, `${lv} ${w} (${m})`);
    out.push([id, w, m, p, ...(hint ? [hint] : [])].join(' | '));
  }
  fs.writeFileSync(process.argv.includes('--write') ? f : path.join(CACHE, `numbered-${lv.toLowerCase()}.txt`), out.join('\n'));
}
console.log(`none (${report.none.length}): ${report.none.join(' · ')}\n\ntwice (${report.twice.length}): ${report.twice.join(' · ')}\n\nunsure (${report.unsure.length}):\n${report.unsure.join('\n')}`);
