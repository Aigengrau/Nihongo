// How the app reads a sentence: every word with what a tap on it says.
//   node build/de/look.mjs "Das Haus ist schön." …     (or lines on stdin with --)
import fs from 'node:fs';
import path from 'node:path';
import * as dict from '../../app/js/lang/de/dict.js';
import { tokenize } from '../../app/js/lang/de/tokenize.js';
import { CACHE } from './lib.mjs';
dict.use(JSON.parse(fs.readFileSync(path.join(CACHE, 'dict.json'), 'utf8')));
const list = process.argv[2] === '--' ? fs.readFileSync(0, 'utf8').split('\n').filter(Boolean) : process.argv.slice(2);
for (const s of list) {
  console.log(`\n${s}`);
  console.log(`  ${tokenize(s).filter((t) => t.kind !== 'punct').map((t) => { if (t.kind === 'unknown') return `?? ${t.s}`; const e = dict.explain(t.s, t.base); return `${t.s}${e.base.toLowerCase() === t.s.toLowerCase() ? '' : `→${e.base}`}: ${e.inflection.length ? e.inflection.join(' + ') : e.entries[0].senses[0].gloss.slice(0, 40)}`; }).join(' · ')}`);
}
