// content/stories-*.txt -> stories/<id>.json
import fs from 'node:fs';
import path from 'node:path';
import { CONTENT } from './lib.mjs';

export function readStories() {
  const out = [];
  for (const f of fs.readdirSync(CONTENT).filter((x) => /^stories-\d+\.txt$/.test(x)).sort()) {
    for (const raw of fs.readFileSync(path.join(CONTENT, f), 'utf8').normalize('NFC').split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      if (line.startsWith('@ ')) {
        const [id, title, lv, topic] = line.slice(2).split('|').map((x) => x.trim());
        out.push({ id, title, topic, lv, lines: [] });
      } else {
        const at = line.indexOf(' | ');
        if (at < 0) throw new Error(`${f}: no English for ${line}`);
        out[out.length - 1].lines.push({ ja: line.slice(0, at), en: line.slice(at + 3) });
      }
    }
  }
  return out;
}
