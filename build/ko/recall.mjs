// How often the analyser finds the word a dictionary example was written for.
// The learners' dictionary gives sentences for each word, so each sentence is a
// question with a known answer: is that word among the ones found in it?
//   node build/ko/recall.mjs [how many sentences] [show]
import fs from 'node:fs';
import path from 'node:path';
import * as dict from '../../app/js/lang/ko/dict.js';
import { tokenize } from '../../app/js/lang/ko/tokenize.js';
import { CACHE } from './lib.mjs';
const want = +(process.argv[2] || 20000); const show = +(process.argv[3] || 0);
dict.use(JSON.parse(fs.readFileSync(path.join(CACHE, 'dict.json'), 'utf8')));
const rows = JSON.parse(fs.readFileSync(path.join(CACHE, 'rows.json'), 'utf8'));
const at = new Map(rows.flatMap((r, i) => [r.id, ...(r.also || [])].map((id) => [id, i])));
const Q = [];
for (const l of fs.readFileSync(path.join(CACHE, 'krdict.jsonl'), 'utf8').split('\n')) {
  if (!l) continue;
  const r = JSON.parse(l);
  if (r.u !== '단어' || r.lv === '없음' || !at.has(r.id) || r.p === '접사') continue;
  for (const s of r.s) for (const x of s.x) if (x[0] === '문장') for (const t of x.slice(1)) Q.push([at.get(r.id), t]);
}
const step = Math.max(1, Math.floor(Q.length / want));
let n = 0; let exact = 0; let spelled = 0; let unknown = 0; let words = 0;
const miss = []; const t0 = Date.now(); const mixed = new Map();
for (let k = 0; k < Q.length; k += step) {
  const [i, text] = Q[k];
  const t = tokenize(text); n++;
  for (const x of t) if (x.kind === 'word' || x.kind === 'unknown') { words++; if (x.kind === 'unknown') unknown++; }
  const names = t.map((x) => x.base).filter(Boolean);
  if (names.includes(dict.nameOf(i))) { exact++; spelled++; continue; }
  if (names.some((x) => x.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+$/, '') === rows[i].w)) { spelled++; const m = `${dict.nameOf(i)}`; mixed.set(m, (mixed.get(m) || 0) + 1); continue; }
  miss.push([rows[i].w, rows[i].p, text, t.filter((x) => x.kind !== 'punct').map((x) => (x.s === x.base ? x.s : `${x.s}<${x.base}`)).join(' ')]);
}
console.log(`${n} sentences: the very word ${(100 * exact / n).toFixed(1)}%, its spelling ${(100 * spelled / n).toFixed(1)}%; ${unknown} of ${words} words unknown (${(100 * unknown / words).toFixed(2)}%); ${((Date.now() - t0) / n).toFixed(2)} ms a sentence`);
if (show) {
  const seed = Math.max(1, Math.floor(miss.length / show));
  for (let k = 0; k < miss.length; k += seed) console.log(miss[k].join(' | '));
  console.log([...mixed].sort((a, b) => b[1] - a[1]).slice(0, 60).map(([a, b]) => `${a} ${b}`).join(', '));
}
