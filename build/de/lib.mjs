// Reading the hand-written German content.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const CONTENT = path.join(ROOT, 'build/de/content');
export const CACHE = path.join(ROOT, 'build/cache/de');
export const RAW = path.join(ROOT, 'build/cache/raw/de');
export const OUT = path.join(ROOT, 'app/data/de');
export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];
export const PART = { n: 'noun', v: 'verb', adj: 'adjective', adv: 'adverb', prep: 'preposition', conj: 'conjunction', pron: 'pronoun', det: 'determiner', num: 'numeral', int: 'interjection', phr: 'phrase', name: 'name', contraction: 'contraction' };

/** `word | meaning | part | sentence | English` lines, # comments, ## topics.
 *  The word is written as German writes it: a noun with its capital. */
export function readWords(re = /^[abc][12]-/) {
  const out = [];
  for (const f of fs.readdirSync(CONTENT).filter((x) => re.test(x)).sort()) {
    let topic = '';
    fs.readFileSync(path.join(CONTENT, f), 'utf8').split(/\r?\n/).forEach((line, n) => {
      if (line.startsWith('## ')) { topic = line.slice(3).trim(); return; }
      if (!line.trim() || line.startsWith('#')) return;
      const [w, m, p, de, en] = line.normalize('NFC').split('|').map((x) => x.trim());
      if (!PART[p]) throw new Error(`${f}:${n + 1} unknown part of speech "${p}" in ${line}`);
      if (p === 'n' && !/^[A-ZÄÖÜ]/.test(w)) throw new Error(`${f}:${n + 1} a noun needs its capital: ${line}`);
      if (de && !en) throw new Error(`${f}:${n + 1} a sentence without its English: ${line}`);
      out.push({ w, m: m.split(/;\s*/), p: PART[p], x: de ? [[de, en]] : [], topic, at: `${f}:${n + 1}` });
    });
  }
  return out;
}
export const lines = (file) => fs.readFileSync(path.join(CONTENT, file), 'utf8').normalize('NFC').split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('#'));
