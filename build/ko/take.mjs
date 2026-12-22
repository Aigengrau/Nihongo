// The English written for what gaps.mjs printed -> content/sentences-<n>.txt.
//   node build/ko/take.mjs T2 build/cache/ko/en-T2a.txt
import fs from 'node:fs';
import path from 'node:path';
import { CACHE, CONTENT } from './lib.mjs';
const [lv, ...files] = process.argv.slice(2);
const list = JSON.parse(fs.readFileSync(path.join(CACHE, `gaps-${lv}.json`), 'utf8'));
const out = new Map(); const left = new Set(list.map((_, i) => i)); const skipped = [];
for (const f of files) for (const l of fs.readFileSync(f, 'utf8').split('\n')) {
  if (!l.trim()) continue;
  const at = l.indexOf('|'); const n = +l.slice(0, at); const en = l.slice(at + 1).trim();
  if (!list[n] || !en) throw new Error(l);
  left.delete(n);
  if (en === 'x') skipped.push(list[n][2]); else out.set(n, `${list[n][0]} | ${list[n][1]} | ${en}`);
}
const file = path.join(CONTENT, `sentences-${lv[1]}.txt`);
const head = '# number of the word in the learners’ dictionary, and of the example | the example | English, written for this course\n';
fs.writeFileSync(file, head + [...out].sort((a, b) => a[0] - b[0]).map((x) => x[1]).join('\n') + '\n');
console.log(`${out.size} taken; skipped: ${skipped.join(' ')}; not translated: ${[...left].join(' ')}`);
