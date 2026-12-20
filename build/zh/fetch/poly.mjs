// Sentences for each character with several readings, with the reading the app chose.
//   node build/zh/fetch/poly.mjs 长 得 [--n 14]
import fs from 'node:fs';
import path from 'node:path';
import * as dict from '../../../app/js/lang/zh/dict.js';
import { tokenize } from '../../../app/js/lang/zh/tokenize.js';
import { OUT, CACHE } from '../lib.mjs';
dict.use(JSON.parse(fs.readFileSync(path.join(OUT, 'dict/common.json'), 'utf8')));
const n = process.argv.includes('--n') ? +process.argv[process.argv.indexOf('--n') + 1] : 14;
const all = fs.readFileSync(path.join(CACHE, 'pairs.tsv'), 'utf8').split('\n').map((l) => l.split('\t')[1]).filter(Boolean);
for (const c of process.argv.slice(2).filter((a) => !/^--|^\d+$/.test(a))) {
  const by = new Map();
  for (const s of all) { if (!s.includes(c) || s.length > 22) continue; for (const [k, t] of tokenize(s).entries()) if (t.s === c) { if (!by.has(t.r)) by.set(t.r, []); by.get(t.r).push(s.slice(0, t.i) + '【' + c + '】' + s.slice(t.i + 1)); } }
  for (const [r, l] of by) { const step = Math.max(1, Math.floor(l.length / n)); console.log(`${c} ${r} (${l.length}): ${l.filter((_, i) => i % step === 0).slice(0, n).join(' ')}`); }
}
