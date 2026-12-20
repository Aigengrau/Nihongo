// Which Wikimedia Commons recording says each word.
//
// build/cache/raw/es/commons.json is the file list of the Lingua Libre Spanish
// category and of Wiktionary's older recordings (fetch/commons.py). Spanish
// spelling says how a word sounds, so the file named after the word is the word.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { CONTENT, RAW } from './lib.mjs';

// Those with most of the course first: one voice for most words is easier on the ear.
const SPEAKERS = ['AdrianAbdulBaha', 'Marreromarco', 'Precision27', 'GlyphEnjoyer', 'Guergana', 'Rodelar', 'Anonymât (Kvardek du)', 'Rodrigo5260', 'Eavqwiki', 'Sinaloa', 'Rdrg109'];

export const pathOf = (file) => {
  const f = file.replace(/ /g, '_');
  const h = crypto.createHash('md5').update(f).digest('hex');
  return `${h[0]}/${h.slice(0, 2)}/${f}`;
};

/** @returns {{find:(w:string, p?:string)=>string|null, speakers:Map<string,number>}} */
export function recordings() {
  const lists = JSON.parse(fs.readFileSync(path.join(RAW, 'commons.json'), 'utf8'));
  const by = new Map();
  const add = (k, file, who) => { if (!by.has(k)) by.set(k, []); by.get(k).push({ file, who }); };
  for (const t of lists['Lingua_Libre_pronunciation-spa']) {
    const m = t.match(/^File:(LL-Q1321 \(spa\)-(.+?)-(.+)\.(?:wav|ogg|flac))$/);
    if (m) add(m[3].normalize('NFC'), m[1], m[2]);
  }
  for (const t of lists.Spanish_pronunciation) {
    const m = t.match(/^File:(Es[- ](?:am-lat-|am-|chile-)?(.+)\.(?:ogg|oga|wav|mp3|flac))$/i);
    if (m) add(m[2].normalize('NFC'), m[1], 'Wiktionary');
  }
  // Files without an MP3 copy, gone, or badly recorded (fetch/checkaudio.mjs finds the first two).
  const file = path.join(CONTENT, 'no-audio.txt');
  const gone = new Set(fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split('\t')[0]) : []);
  const rank = (who) => { const i = SPEAKERS.indexOf(who); return i >= 0 ? i : who === 'Wiktionary' ? 99 : 50; };
  const speakers = new Map();
  const find = (w) => {
    const said = [w, w[0].toUpperCase() + w.slice(1)].flatMap((k) => by.get(k) || []).filter((x) => !gone.has(x.file.replace(/ /g, '_')))
      .sort((a, b) => rank(a.who) - rank(b.who) || (a.file < b.file ? -1 : 1));
    if (!said.length) return null;
    speakers.set(said[0].who, (speakers.get(said[0].who) || 0) + 1);
    return pathOf(said[0].file);
  };
  return { find, speakers };
}
