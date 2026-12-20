// Which recording says each word.
//
// First Audio-CMN (one studio voice for words, one for syllables), then Lingua
// Libre on Wikimedia Commons. A file is named after the characters, so for a
// spelling with several readings only the syllable recordings can be trusted.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { tone, fold } from '../../app/js/lang/zh/text.js';
import { CONTENT, RAW } from './lib.mjs';

const SPEAKERS = ['Luilui6666', 'CanonNi', 'Jouketou', 'Bakerkobe', 'Fake estate', 'Assassas77', '雲角'];
const pathOf = (file) => {
  const f = file.replace(/ /g, '_');
  const h = crypto.createHash('md5').update(f).digest('hex');
  return `${h[0]}/${h.slice(0, 2)}/${f}`;
};

export function recordings() {
  const tree = JSON.parse(fs.readFileSync(path.join(RAW, 'audio-tree.json'), 'utf8')).tree.map((x) => x.path);
  const named = (dir) => new Set(tree.filter((p) => p.startsWith(`64k/${dir}/cmn-`) && p.endsWith('.mp3')).map((p) => p.slice(`64k/${dir}/cmn-`.length, -4)));
  const words = named('hsk');
  const syllables = named('syllabs');
  const file = path.join(CONTENT, 'no-audio.txt');
  const gone = new Set(fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.trim().split('\t')[0]) : []);
  const commons = new Map();
  for (const t of JSON.parse(fs.readFileSync(path.join(RAW, 'commons.json'), 'utf8'))['Lingua_Libre_pronunciation-cmn']) {
    const m = /^File:(LL-Q9192 \(cmn\)-(.+?)-(.+)\.(?:wav|ogg|flac))$/.exec(t.normalize('NFC'));
    if (!m || !SPEAKERS.includes(m[2])) continue;
    if (!commons.has(m[3])) commons.set(m[3], []);
    commons.get(m[3]).push({ file: m[1], who: m[2] });
  }
  const count = { word: 0, syllable: 0, commons: 0 };
  /** s/ma3 for mǎ; the light tone has files too. */
  const syllable = (py) => {
    if (/r$/.test(py) && fold(py) !== 'er') return null;
    const n = `${fold(py)}${tone(py)}`;
    const id = `s/${n}`;
    return syllables.has(n) && !gone.has(id) ? id : null;
  };
  /** @param {boolean} [sure] no other word is spelled like this */
  const find = (w, r, sure = true) => {
    if ([...w].length === 1) { const s = syllable(r); if (s) { count.syllable++; return s; } }
    if (!sure) return null;
    if (words.has(w) && !gone.has(w)) { count.word++; return w; }
    const said = (commons.get(w) || []).filter((x) => !gone.has(`c/${pathOf(x.file)}`)).sort((a, b) => SPEAKERS.indexOf(a.who) - SPEAKERS.indexOf(b.who));
    if (said.length) { count.commons++; return `c/${pathOf(said[0].file)}`; }
    return null;
  };
  return { find, syllable, count };
}
