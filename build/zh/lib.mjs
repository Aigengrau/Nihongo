// Reading the raw sources and the hand-written Chinese content.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { pinyin } from '../../app/js/lang/zh/text.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const CONTENT = path.join(ROOT, 'build/zh/content');
export const CACHE = path.join(ROOT, 'build/cache/zh');
export const RAW = path.join(ROOT, 'build/cache/raw/zh');
export const OUT = path.join(ROOT, 'app/data/zh');
export const LEVELS = ['HSK1', 'HSK2', 'HSK3', 'HSK4', 'HSK5', 'HSK6'];
export const lines = (file) => (fs.existsSync(path.join(CONTENT, file)) ? fs.readFileSync(path.join(CONTENT, file), 'utf8').normalize('NFC').split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('#')) : []);
export const cut = (l) => l.split('|').map((x) => x.trim());

/** CC-CEDICT: [traditional, simplified, pinyin with marks, senses]. */
export function cedict() {
  const out = [];
  for (const l of zlib.gunzipSync(fs.readFileSync(path.join(RAW, 'cedict.txt.gz'))).toString('utf8').split(/\r?\n/)) {
    const m = /^(\S+) (\S+) \[([^\]]+)\] \/(.+)\/\s*$/.exec(l);
    if (!m) continue;
    let py = pinyin(m[3]).replace(/ r(?= |$)/g, 'r');                  // yī huì r -> yī huìr
    if (/^(.*月|星期.*|礼拜.*|周[一二三四五六日]|摄氏度|华氏度|互联网|西方|东方|除夕|国庆|元旦|春节|中秋|端午)$/.test(m[2])) py = py.toLowerCase();
    out.push([m[1], m[2], py, m[4].split('/')]);
  }
  return out;
}
/** jieba's word counts and parts of speech. */
export function jieba() {
  const out = new Map();
  for (const l of fs.readFileSync(path.join(RAW, 'jieba.txt'), 'utf8').split('\n')) {
    const [w, n, p] = l.trim().split(' ');
    if (p) out.set(w, [+n, p]);
  }
  return out;
}
/** Make Me a Hanzi: what each character is made of. */
export function hanzi() {
  return new Map(fs.readFileSync(path.join(RAW, 'hanzi.txt'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).map((x) => [x.character, x]));
}
/** The syllabus: levels t1–t6 are the list published in November 2025. */
export const syllabus = () => JSON.parse(fs.readFileSync(path.join(RAW, 'complete.min.json'), 'utf8'));
