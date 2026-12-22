// content/grammar-<level>.txt -> levels/<level>/grammar.json rows.
import fs from 'node:fs';
import path from 'node:path';
import { CONTENT } from './lib.mjs';

export function readGrammar(lv) {
  if (!fs.existsSync(path.join(CONTENT, `grammar-${lv}.txt`))) return [];
  const out = [];
  let g = null;
  for (const raw of fs.readFileSync(path.join(CONTENT, `grammar-${lv}.txt`), 'utf8').normalize('NFC').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('@ ')) {
      const [gid, pattern, meaning] = line.slice(2).split('|').map((x) => x.trim());
      if (!meaning) throw new Error(`grammar ${lv}: ${line}`);
      g = { gid, pattern, meaning, detail: '', formation: '', notes: [], formality: '', related: [], x: [] };
      out.push(g);
    } else if (line.startsWith('F: ')) g.formation = line.slice(3);
    else if (line.startsWith('N: ')) g.notes.push(line.slice(3));
    else if (line.startsWith('R: ')) g.related = line.slice(3).split(/,\s*/);
    else if (line.startsWith('X: ')) {
      const [ko, en, blank] = line.slice(3).split('|').map((x) => x.trim());
      if (!en || !blank) throw new Error(`grammar ${lv} ${g.gid}: example needs three parts: ${line}`);
      if (ko.split(blank).length !== 2) throw new Error(`grammar ${lv} ${g.gid}: “${blank}” must stand once in ${ko}`);
      g.x.push([ko, en, blank]);
    } else g.detail += (g.detail ? ' ' : '') + line;
  }
  return out;
}
