// The Chinese roots inside Korean words. 학교, 학생 and 대학 all carry 학 學,
// “learning”; the learners' dictionary says which characters each word is
// written with, and content/roots.txt says, by hand, what the ones that turn up
// most mean. The native pieces (맨-, -꾸러기) are listed there with their words.
//   node build/ko/roots.mjs [n]     prints the roots with n taught words or more
import fs from 'node:fs';
import path from 'node:path';
import * as dict from '../../app/js/lang/ko/dict.js';
import { CACHE, lines, taughtWith } from './lib.mjs';

/** 學 as read 학 -> the taught words that hold it. */
export function families(words) {
  const by = new Map();
  for (const w of words) {
    const h = (w.han || '').replace(/\s/g, '');
    // 料理하다: the characters stand in order among the Korean blocks.
    const blocks = [...w.w]; const chars = [...h.replace(/하다$|되다$/, '')];
    if (!chars.length) continue;
    let at = 0; const got = [];
    const only = chars.filter((c) => /[\u3400-\u9fff\uf900-\ufaff]/.test(c));
    if (only.length === chars.length && chars.length <= blocks.length) chars.forEach((c, i) => got.push([blocks[i], c]));
    else {
      for (const c of chars) { if (/[가-힣]/.test(c)) { const i = blocks.indexOf(c, at); if (i < 0) { got.length = 0; break; } at = i + 1; } else got.push([blocks[at++], c]); }
    }
    for (const [s, c] of got) {
      if (!s) continue;
      const k = `${s} ${c.normalize('NFKC')}`;
      if (!by.has(k)) by.set(k, []);
      if (!by.get(k).includes(w)) by.get(k).push(w);
    }
  }
  return by;
}

if (process.argv[1]?.endsWith('roots.mjs')) {
  dict.use(JSON.parse(fs.readFileSync(path.join(CACHE, 'dict.json'), 'utf8')));
  const words = taughtWith(dict).sort((a, b) => b.fq - a.fq);
  const min = +process.argv[2] || 5;
  const have = new Set(lines('roots.txt').map((l) => l.split(' | ')[0]));
  const all = [...families(words)].filter(([k, v]) => v.length >= min && !have.has(k)).sort((a, b) => b[1].length - a[1].length);
  console.log(all.length);
  for (const [k, v] of all) console.log(`${k} ${v.length}: ${v.slice(0, 7).map((w) => w.w).join(' ')}`);
}
