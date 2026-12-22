// How every verb and adjective in the learners' dictionary bends, and how every
// word is said: worked out by rule, checked against what the dictionary prints.
// Exports the classes the app needs; run on its own it lists what disagrees.
//   node build/ko/stems.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { shapes, pronounce, split, C } from '../../app/js/lang/ko/text.js';
import { CACHE } from './lib.mjs';

export const PRED = new Set(['동사', '형용사', '보조 동사', '보조 형용사']);
const TRY = ['', 'd', 'b', 's', 'h', 'r', 'R', 'u', 'x', 'A'];
/** The class whose forms are the ones printed (들어, 들으니). */
export function classOf(w, printed) {
  const c = w.slice(0, -1);
  const t = split(c.slice(-1));
  if (!t) return '';
  const want = printed.map((f) => C(f));
  const could = TRY.filter((k) => !k || (k === 'd' && t[2] === 'ㄷ') || (k === 'b' && t[2] === 'ㅂ') || (k === 's' && t[2] === 'ㅅ') || (k === 'h' && t[2] === 'ㅎ')
    || (/[rR]/.test(k) && /르$/.test(c) && c.length > 1) || (k === 'u' && /푸$/.test(c)) || (k === 'A' && /하$/.test(c)) || (k === 'x' && /(러|쩌)$/.test(c)));
  let best = ['', -1];
  for (const k of could) {
    const s = shapes(w, k);
    if (!s) continue;
    const made = new Set([...s.a, `${s.e}니`]);
    const n = want.filter((f) => made.has(f)).length;
    if (n > best[1]) best = [k, n];
  }
  return best[0];
}

export const saidOf = (r) => pronounce(r.w, { stem: PRED.has(r.p) ? r.w.length - 1 : 0, han: /^[\u4e00-\u9fff]+$/.test(r.o) });

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const R = fs.readFileSync(path.join(CACHE, 'krdict.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const odd = []; const count = {}; let n = 0;
  for (const r of R) {
    if (!PRED.has(r.p) || !r.cj.length || !r.w.endsWith('다') || r.w.includes(' ')) continue;
    n++;
    const k = classOf(r.w, r.cj); count[k] = (count[k] || 0) + 1;
    const s = shapes(r.w, k);
    const made = new Set([...s.a, `${s.e}니`]);
    for (const f of r.cj) if (!made.has(f) && !/[고지는은운란라]$|니다$|[^ㅇ]우어$/.test(f) && !split(f.slice(-1))?.[2]) odd.push(`${r.w}[${k}] ${f} ≠ ${[...made].join(',')}`);
  }
  console.log(`${n} verbs and adjectives, classes ${JSON.stringify(count)}; ${odd.length} printed forms not made`);
  console.log(odd.slice(0, 60).join('\n'));
  let ok = 0; let bad = 0; const list = [];
  for (const r of R) {
    if (r.u !== '단어' || !r.pr[0] || !/^[가-힣]+$/.test(r.w)) continue;
    const said = r.pr[0].replace(/ː/g, '').split('/')[0];
    if (!/^[가-힣]+$/.test(said)) continue;
    if (saidOf(r) === said || r.pr[0].includes(saidOf(r))) ok++; else { bad++; if (r.lv === '초급' || r.lv === '중급') list.push(`${r.w} ${said} ≠ ${saidOf(r)}`); }
  }
  console.log(`said: ${ok} right by rule, ${bad} listed`);
  console.log(list.filter((_, i) => i % Math.ceil(list.length / 90) === 0).join(' · '));
}
