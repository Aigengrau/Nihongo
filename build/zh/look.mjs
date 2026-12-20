// How a sentence is cut and read:  node build/zh/look.mjs 我长大了 这条路很长
import fs from 'node:fs';
import path from 'node:path';
import * as dict from '../../app/js/lang/zh/dict.js';
import { tokenize } from '../../app/js/lang/zh/tokenize.js';
import { OUT } from './lib.mjs';
dict.use(JSON.parse(fs.readFileSync(path.join(OUT, 'dict/common.json'), 'utf8')));
for (const s of process.argv.slice(2)) console.log(tokenize(s).map((t) => (t.kind === 'word' ? `${t.s}[${t.r}${t.base !== t.s ? ` ←${t.base}` : ''}]` : t.kind === 'unknown' ? `?${t.s}?` : t.s)).join(' '));
