// Reading the hand-written Korean content.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const CONTENT = path.join(ROOT, 'build/ko/content');
export const CACHE = path.join(ROOT, 'build/cache/ko');
export const RAW = path.join(ROOT, 'build/cache/raw/ko');
export const OUT = path.join(ROOT, 'app/data/ko');
export const LEVELS = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6'];
export const lines = (file) => {
  const f = path.join(CONTENT, file);
  return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').normalize('NFC').split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('#')) : [];
};
/** Every word of the course: words-<level>.txt, `number | word | meaning | part [| hint]` under ## topics. */
export function readTaught() {
  const out = [];
  for (const lv of LEVELS) {
    let topic = '';
    const f = path.join(CONTENT, `words-${lv.toLowerCase()}.txt`);
    if (!fs.existsSync(f)) continue;
    fs.readFileSync(f, 'utf8').normalize('NFC').split(/\r?\n/).forEach((line, n) => {
      if (line.startsWith('## ')) { topic = line.slice(3).trim(); return; }
      if (!line.trim() || line.startsWith('#')) return;
      const [id, w, m, p, hint] = line.split('|').map((x) => x.trim());
      if (!w || !m || !p) throw new Error(`words-${lv}:${n + 1} ${line}`);
      out.push({ id: +id, w, m: m.split(/;\s*/), p, hint: hint || '', topic, lv, at: `${lv}:${n + 1}` });
    });
  }
  return out;
}
/** The taught words with their entries in the dictionary: {id, w, m, p, lv, topic, i, name}. */
export function taughtWith(dict) {
  const rows = JSON.parse(fs.readFileSync(path.join(CACHE, 'rows.json'), 'utf8'));
  const at = new Map();
  rows.forEach((r, i) => { for (const id of [r.id, ...(r.also || [])]) if (id) at.set(id, i); if (!r.id) at.set(`${r.w}|${r.p}`, i); });
  return readTaught().map((t) => {
    const i = at.get(t.id || `${t.w}|${t.p}`);
    if (i === undefined) throw new Error(`${t.at}: ${t.w} is not in the dictionary`);
    return { ...t, i, name: dict.nameOf(i), han: rows[i].han, fq: rows[i].fq };
  });
}
