// What the tokenizer put together by rule, most frequent first, and what it could not read.
import fs from 'node:fs';
import path from 'node:path';
import * as dict from '../../../app/js/lang/zh/dict.js';
import { tokenize } from '../../../app/js/lang/zh/tokenize.js';
import { OUT, CACHE } from '../lib.mjs';
dict.use(JSON.parse(fs.readFileSync(path.join(OUT, 'dict/common.json'), 'utf8')));
const simp = /[這個們來會說學時國過還後對麼為開關點見長門問間車東馬頭書買賣電話語讀寫讓誰請認識該應當發現無從員園圖體歲歡與區運動質飛機場號愛戀戰區]/;
const made = new Map(); const un = new Map(); const ex = new Map(); let n = 0; let t0 = performance.now(); let chars = 0;
for (const l of fs.readFileSync(path.join(CACHE, 'pairs.tsv'), 'utf8').split('\n')) {
  const s = l.split('\t')[1]; if (!s || simp.test(s)) continue; n++; chars += s.length;
  for (const t of tokenize(s)) {
    if (t.kind === 'unknown') un.set(t.s, (un.get(t.s) || 0) + 1);
    else if (t.kind === 'word' && t.base.split(' ')[0] !== t.s) { const k = `${t.s}←${t.base.split(' ')[0]}`; made.set(k, (made.get(k) || 0) + 1); ex.set(k, s); }
  }
}
console.log(n, 'sentences', chars, 'characters', ((performance.now() - t0) / n).toFixed(2), 'ms each');
console.log([...made].sort((a, b) => b[1] - a[1]).slice(0, 420).map(([k, v]) => `${k} ${v}`).join(' · '));
console.log('RARE', [...made].filter(([, v]) => v === 1).filter((_, i) => i % 9 === 0).slice(0, 90).map(([k]) => `${k} (${ex.get(k)})`).join(' · '));
console.log('UNKNOWN', [...un].sort((a, b) => b[1] - a[1]).slice(0, 150).map(([k, v]) => k + v).join(' '));
