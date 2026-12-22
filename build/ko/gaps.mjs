// Words Tatoeba has no good sentence for: short examples out of the learners'
// dictionary, as few as cover them all. The English is written by hand, into
// content/sentences-<n>.txt (`dictionary number.example | sentence | English`).
//   node build/ko/gaps.mjs T1 [T2 …]     prints what is still wanted
import fs from 'node:fs';
import path from 'node:path';
import * as dict from '../../app/js/lang/ko/dict.js';
import { tokenize } from '../../app/js/lang/ko/tokenize.js';
import { CACHE, CONTENT, LEVELS, lines, taughtWith } from './lib.mjs';
import { fits } from './match.mjs';

const want = process.argv.slice(2).filter((x) => /^T\d$/.test(x));
const PER = 1;
dict.use(JSON.parse(fs.readFileSync(path.join(CACHE, 'dict.json'), 'utf8')));
const words = taughtWith(dict);
const lvN = (w) => LEVELS.indexOf(w.lv);
const byName = new Map(words.map((w) => { w.cls = w.p; w.n = 0; return [w.name, w]; }));
// 약속하다 is taught as 약속.
const baseOf = (b) => (!byName.has(b) && /.(하다|되다)$/.test(b) && byName.has(b.slice(0, -2)) ? b.slice(0, -2) : b);
const real = (ko) => tokenize(ko).filter((t) => t.kind !== 'punct').map((t) => ({ ...t, base: baseOf(t.base) }));
const REJECT = new Set(lines('reject.txt').flatMap((l) => l.split(/\s+/)));
const written = fs.readdirSync(CONTENT).filter((f) => /^sentences-\d+\.txt$/.test(f)).flatMap((f) => lines(f)).map((l) => l.split(' | '));
const count = (ko, en, id) => { for (const t of new Set(real(ko).map((x) => x.base))) { const w = byName.get(t); if (w && (w.id === id || fits(w, en))) w.n++; } };
const w1 = new Map(words.map((w) => [w.w, w]));
for (const [id, ko, en] of written) {
  if (!en) throw new Error(ko || id);
  count(ko, en, +id.split('.')[0]);
  if (!/^\d/.test(id)) for (const n of id.split(', ')) {
    const w = /#/.test(n) ? words.find((x) => x.id === +n.split('#')[1]) : byName.get(n) || w1.get(n);
    if (!w) console.error(`not taught: ${n}`);
    else if (!real(ko).some((t) => t.base === w.name)) console.error(`${n} not seen in ${ko} -> ${real(ko).map((t) => `${t.s}:${t.base}`).join(' ')}`);
    else w.n++;
  }
}
for (const l of fs.readFileSync(path.join(CACHE, 'cands.tsv'), 'utf8').split('\n')) { const [id, ko, en] = l.split('\t'); if (!REJECT.has(id)) count(ko, en, 0); }

const need = new Map(words.filter((w) => w.n < PER && want.includes(w.lv)).map((w) => [w.id || w.name, w]));
console.error(`${need.size} words need an example`);
const NO = /자살|살인|시체|강간|성폭|섹스|마약|매춘|창녀|고문|학살|나치|테러|총을 쏘|목을 매|죽이|피살|낙태|간첩|빨갱이/;
const cands = [];
for (const line of fs.readFileSync(path.join(CACHE, 'krdict.jsonl'), 'utf8').split('\n')) {
  if (!line) continue;
  const r = JSON.parse(line);
  const w = need.get(r.id);
  if (!w || (r.u !== '단어' && r.u !== '구')) continue;
  let n = 0;
  r.s.forEach((s, si) => s.x.forEach(([kind, ...turns]) => {
    n++;
    if (kind === '구' || si > 2) return;
    turns.forEach((t, ti) => {
      const parts = t.normalize('NFC').split(/(?<=[.?!]) /);
      parts.forEach((ko, pi) => {
        if (!/[.?!]$/.test(ko) || /[A-Za-z0-9“”"'‘’()…:;~]/.test(ko) || NO.test(ko)) return;
        const e = ko.split(' ').length;
        if (e < 2 || e > 9) return;
        const toks = real(ko);
        const at = toks.find((x) => x.base === w.name);
        if (!at || toks.some((x) => x.kind === 'unknown')) return;
        const lv = toks.filter((x) => x.kind !== 'particle' && x !== at).map((x) => (x.base === '이다' ? 0 : byName.has(x.base) ? lvN(byName.get(x.base)) : 7));
        const above = lv.filter((x) => x > lvN(w)).length;
        const gain = [...new Set(toks.map((x) => byName.get(x.base)).filter((x) => x && x !== w && need.has(x.id || x.name)))];
        cands.push({ w, id: `${r.id}.${n}${turns.length > 1 ? 'ab'[ti] || '' : ''}${parts.length > 1 ? `-${pi + 1}` : ''}`, ko, gain, bad: Math.abs(e - 4.5) * 0.5 + above * 1.2 + lv.filter((x) => x === 7).length * 1.5 + si * 1.5 + (kind === '대화' ? -0.8 : 0) + (/^(그|그녀|우리|나)[는의]/.test(ko) ? 0.2 : 0) });
      });
    });
  }));
}
const out = [];
while (need.size) {
  let best = null;
  for (const c of cands) {
    if (!need.has(c.w.id || c.w.name)) continue;
    const v = 3 + c.gain.filter((x) => need.has(x.id || x.name)).length * 2.2 - c.bad;
    if (!best || v > best.v) best = { v, c };
  }
  if (!best) break;
  need.delete(best.c.w.id || best.c.w.name);
  for (const g of best.c.gain) need.delete(g.id || g.name);
  out.push(best.c);
}
out.sort((a, b) => lvN(a.w) - lvN(b.w));
fs.writeFileSync(path.join(CACHE, `gaps-${want.join('')}.json`), JSON.stringify(out.map((c) => [c.id, c.ko, c.w.w])));
console.log(out.map((c, i) => `${i} ${c.w.w}${c.w.m[0] ? `=${c.w.m[0].replace(/^to (be )?/, '').slice(0, 18)}` : ''} | ${c.ko}`).join('\n'));
console.log(`none found: ${[...need.values()].map((w) => `${w.id} ${w.w}(${w.lv})`).join(', ')}`);
