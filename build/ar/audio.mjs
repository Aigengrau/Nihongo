// Which Wikimedia Commons recording says each word.
//
// build/cache/raw/ar/commons.json is the file list of the Lingua Libre Arabic
// category and of Wiktionary's older recordings (fetch/commons.py). A Lingua
// Libre file is named after its speaker and the word as written, without
// vowels — so it is only used where that spelling can be one everyday word.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { strip, key } from '../../app/js/lang/ar/text.js';
import { ROOT, CONTENT } from './lib.mjs';

// Most recordings first; one voice for most of the course is easier on the ear.
// Not a native speaker.
const SKIP = new Set(['Annisa Tiara Ramadhani']);
const SPEAKERS = ['Spotless Mind1988', 'Raghda', 'Shahjina', 'Zinou2go'];

export const pathOf = (file) => {
  const f = file.replace(/ /g, '_');
  const h = crypto.createHash('md5').update(f).digest('hex');
  return `${h[0]}/${h.slice(0, 2)}/${f}`;
};

/** @returns {{find:(row:object)=>string|null, speakers:Map<string,number>}} */
export function recordings(rows) {
  const lists = JSON.parse(fs.readFileSync(path.join(ROOT, 'build/cache/raw/ar/commons.json'), 'utf8'));
  const ll = new Map();
  for (const t of lists['Lingua_Libre_pronunciation-ara'] || []) {
    const m = t.match(/^File:(LL-Q\d+ \(ara\)-(.+?)-(.+)\.(?:wav|ogg|flac))$/);
    if (!m || SKIP.has(m[2]) || !/^[ء-ْٰٱ ]+$/.test(m[3])) continue;
    const k = strip(m[3].normalize('NFC'));
    if (!ll.has(k)) ll.set(k, []);
    ll.get(k).push({ file: m[1], who: m[2], voiced: m[3] !== k ? m[3].normalize('NFC') : '' });
  }
  const byKey = new Map();
  for (const r of rows) { const k = strip(r.w); if (!byKey.has(k)) byKey.set(k, []); byKey.get(k).push(r); }
  // Files without an MP3 copy, or gone (fetch/checkaudio.mjs finds them).
  const gone = new Set(fs.readFileSync(path.join(CONTENT, 'no-audio.txt'), 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split('\t')[0]));
  const ok = (file) => !gone.has(file.replace(/ /g, '_'));
  const speakers = new Map();
  const rank = (who) => { const i = SPEAKERS.indexOf(who); return i < 0 ? 9 : i; };
  const find = (r) => {
    const k = strip(r.w);
    const others = (byKey.get(k) || []).filter((x) => x.w !== r.w && (x.fq || 0) >= Math.min(55, (r.fq || 0) - 18));
    const said = (ll.get(k) || []).filter((x) => ok(x.file) && (x.voiced ? x.voiced === r.w : !others.length)).sort((a, b) => rank(a.who) - rank(b.who) || (a.file < b.file ? -1 : 1));
    // Wiktionary links its file from the very word, so it wins where it exists.
    const own = (r.a || []).find(([file, , tags]) => ok(file.replace(/^File:/, '')) && !(tags || []).some((t) => /egypt|levant|gulf|morocc|alger|tunis|iraq|hijaz|najd|dialect|sudan|yemen|liban|syria/i.test(t)));
    if (own && !/LL-Q(?!13955)/.test(own[0])) return pathOf(own[0].replace(/^File:/, ''));
    if (!said.length) return null;
    speakers.set(said[0].who, (speakers.get(said[0].who) || 0) + 1);
    return pathOf(said[0].file);
  };
  return { find, speakers };
}
