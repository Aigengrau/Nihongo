// Which Wikimedia Commons recording says each word.
//
// build/cache/raw/ko/commons.json is the file list of the Lingua Libre Korean
// category (about a thousand words, far fewer than the other languages have),
// and Wiktionary's older files. The official dictionary has a recording of
// nearly every word, but its terms open up the text only, not the voices: the
// word sheet links to its page instead.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { CONTENT, RAW } from './lib.mjs';

// Those with most of the course first: one voice for most words is easier on the ear.
const SPEAKERS = ['호로조', 'CHK2605', 'HappyMidnight', 'Jeebeen (호로조)', 'Diahasy', 'Daniel Mietchen', 'Gaillon27', 'Kaday Han Thaw'];
// In the Wiktionary entries for these words (fetch: aud.mjs over wikt-ko.jsonl.gz).
const OLDER = { 후: 'Ko-후.ogg', 돈: 'Ko-돈.ogg', 한글: 'Ko-한글.oga', 더: 'Ko-더.ogg', 의자: 'Ko-의자.ogg', 또: 'Ko-또.ogg', 쌀: 'Ko-쌀.ogg', 끝: 'Ko-끝.ogg', 자신: 'Ko-자신.ogg', 듯: 'Ko-듯.ogg', 잡히다: 'Ko-잡히다.ogg', 격: 'Ko-격.ogg', 탁자: 'Ko-탁자.ogg', 고등학생: 'Ko-고등학생.oga', 흑백: 'Ko-흑백.oga' };

export const pathOf = (file) => {
  const f = file.replace(/ /g, '_');
  const h = crypto.createHash('md5').update(f).digest('hex');
  return `${h[0]}/${h.slice(0, 2)}/${f}`;
};
export function recordings() {
  const lists = JSON.parse(fs.readFileSync(path.join(RAW, 'commons.json'), 'utf8'));
  const by = new Map();
  const add = (k, file, who) => { if (!by.has(k)) by.set(k, []); by.get(k).push({ file, who }); };
  for (const t of lists['Lingua_Libre_pronunciation-kor']) {
    const m = /^File:(LL-Q9176 \(kor\)-(.+?)-(-?)(.+)\.(?:wav|ogg|flac))$/.exec(t);
    if (m && SPEAKERS.includes(m[2].normalize('NFC'))) add(m[4].normalize('NFC'), m[1], m[2].normalize('NFC'));
  }
  for (const [w, f] of Object.entries(OLDER)) add(w, f, 'Wiktionary');
  const file = path.join(CONTENT, 'no-audio.txt');
  const gone = new Set(fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split('\t')[0]) : []);
  const rank = (who) => { const i = SPEAKERS.indexOf(who); return i < 0 ? 99 : i; };
  const speakers = new Map();
  const find = (w) => {
    const said = (by.get(w) || []).filter((x) => !gone.has(x.file.replace(/ /g, '_'))).sort((a, b) => rank(a.who) - rank(b.who) || (a.file < b.file ? -1 : 1));
    if (!said.length) return null;
    speakers.set(said[0].who, (speakers.get(said[0].who) || 0) + 1);
    return pathOf(said[0].file);
  };
  return { find, speakers };
}
