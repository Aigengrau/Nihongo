// Every tap meaning in a text that no level teaches, for reading over.
//   node build/es/taps.mjs file…      (Spanish is taken up to the first “|”)
import fs from 'node:fs';
import path from 'node:path';
import * as dict from '../../app/js/lang/es/dict.js';
import { tokenize } from '../../app/js/lang/es/tokenize.js';
import { CACHE } from './lib.mjs';
dict.use(JSON.parse(fs.readFileSync(path.join(CACHE, 'dict.json'), 'utf8')));
const said = new Map();
for (const f of process.argv.slice(2)) {
  for (const raw of fs.readFileSync(f, 'utf8').split('\n')) {
    if (!raw.includes(' | ') || /^[@#FNRS]/.test(raw)) continue;
    const s = raw.replace(/^(X: |- )/, '').split(' | ')[0];
    for (const t of tokenize(s)) {
      if (t.kind === 'punct') continue;
      const e = t.kind === 'word' ? dict.explain(t.s, t.base) : null;
      if (e && dict.isTaught(e.entries[0].idx)) continue;
      const line = e ? `${t.s}${e.base.toLowerCase() === t.s.toLowerCase() ? '' : `→${e.base}`}: ${e.inflection.length ? e.inflection.join(' + ') : e.entries[0].senses[0].gloss}` : `?? ${t.s}`;
      if (!said.has(line)) said.set(line, s);
    }
  }
}
console.log([...said.keys()].join('\n'));
