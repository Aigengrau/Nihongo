// Reading the hand-written content, and checking it against the dictionary.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const CONTENT = path.join(ROOT, 'build/ar/content');
export const CACHE = path.join(ROOT, 'build/cache/ar');
export const OUT = path.join(ROOT, 'app/data/ar');
export const PART = { n: 'noun', v: 'verb', adj: 'adjective', adv: 'adverb', prep: 'preposition', conj: 'conjunction', pron: 'pronoun', part: 'particle', num: 'numeral', int: 'interjection', phr: 'phrase', name: 'name' };

/** `word | meaning | part | sentence | English` lines, # comments, ## topics. */
export function readWords(re) {
  const out = [];
  for (const f of fs.readdirSync(CONTENT).filter((x) => re.test(x)).sort()) {
    let topic = '';
    fs.readFileSync(path.join(CONTENT, f), 'utf8').split(/\r?\n/).forEach((line, n) => {
      if (line.startsWith('## ')) { topic = line.slice(3).trim(); return; }
      if (!line.trim() || line.startsWith('#')) return;
      const [w, m, p, ar, en] = line.normalize('NFC').split('|').map((x) => x.trim());
      if (!PART[p]) throw new Error(`${f}:${n + 1} unknown part of speech "${p}" in ${line}`);
      out.push({ w, m: m.split(/;\s*/), p: PART[p], x: ar ? [[ar, en]] : [], topic, at: `${f}:${n + 1}` });
    });
  }
  return out;
}
export const tokensOf = (s) => s.match(/[ء-ْٰٟٱ]+/g) || [];
