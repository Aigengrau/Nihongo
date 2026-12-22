// The first draft of the word lists, made once: which words of the learners’
// dictionary each level teaches, with a short meaning cut from its English.
// The lists are then read through and corrected by hand (content/words-*.txt),
// so this never runs again unless they are deleted.
import fs from 'node:fs';
import path from 'node:path';
import { CACHE, CONTENT, readTaught } from './lib.mjs';

const rows = JSON.parse(fs.readFileSync(path.join(CACHE, 'rows.json'), 'utf8'));
const fixes = new Map();
const f = path.join(CONTENT, 'gloss.txt');
if (fs.existsSync(f)) for (const l of fs.readFileSync(f, 'utf8').split(/\r?\n/)) { const m = /^(\S+) (.+)$/.exec(l); if (m && !l.startsWith('#')) fixes.set(m[1], m[2]); }
const names = new Set('지수 유민 민준 승규 영수 최 박 이 민호 지영'.split(' '));
const OUT = /^(helping|suffix|prefix)/;
const short = (r) => {
  const out = [];
  const have = new Set();
  for (const [n, g] of r.g.entries()) {
    if (n > 2) break;
    const parts = g.split(/;\s*/).map((x) => x.replace(/\bone's\b/g, 'one’s').replace(/'/g, '’'));
    for (const p of parts.slice(0, n ? 1 : 3)) {
      const k = p.toLowerCase().replace(/^to (be )?|^(a|an|the) /, '');
      if (have.has(k) || (out.length && out.join('; ').length + p.length > 34)) continue;
      have.add(k); out.push(p);
    }
  }
  return out.join('; ');
};
const have = new Set(readTaught().filter((t) => t.lv < 'T3').map((t) => t.id));
const pick = (lv) => rows.filter((r) => r.lv === lv && r.id && ![r.id, ...(r.also || [])].some((id) => have.has(id)) && !OUT.test(r.p) && !(names.has(r.w) && r.p === 'noun')).sort((a, b) => b.fq - a.fq);
const [low, mid, high] = [pick(3), pick(2), pick(1)];
console.log(`beginner words not taught: ${low.map((r) => r.w).join(' ')}`);
const lists = { t3: mid.slice(0, 850), t4: mid.slice(850, 1800), t5: high.slice(0, 700), t6: high.slice(700, 1450) };
const review = [];
for (const [lv, list] of Object.entries(lists)) {
  const text = list.map((r) => `${r.id} | ${r.w} | ${fixes.get(String(r.id)) || fixes.get(r.w) || short(r)} | ${r.p}`).join('\n');
  if (!process.argv.includes('--write')) fs.writeFileSync(path.join(CACHE, `draft-${lv}.txt`), text);
  else fs.writeFileSync(path.join(CONTENT, `words-${lv}.txt`), `${text}\n`);
  review.push(`${lv} ${list.length}`);
}
console.log(review.join(', '));
