// Which Wikimedia Commons recording says each word.
//
// Wiktionary's own recordings come first: they were made for the entry, by
// speakers of standard German, and the entry names the file (lexicon.mjs keeps
// them). Where it has none, Lingua Libre volunteers fill in; the file named
// after the word is the word.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { CONTENT, RAW } from './lib.mjs';

const SPEAKERS = ['Jeuwre', 'Sebastian Wallroth', 'Natschoba', 'Mighty Wire', 'PetiteTrolline', 'Frank C. Müller', 'Mathieu Kappler', 'Nortix08'];

// Wiktionary still uses the old name of a file Commons has renamed.
const movedFile = path.join(CONTENT, 'audio-moved.txt');
const MOVED = new Map((fs.existsSync(movedFile) ? fs.readFileSync(movedFile, 'utf8') : '').split('\n').filter((l) => l.includes('\t')).map((l) => l.trim().split('\t')));

export const pathOf = (file) => {
  const f = (MOVED.get(file) || file).replace(/ /g, '_');
  const h = crypto.createHash('md5').update(f).digest('hex');
  return `${h[0]}/${h.slice(0, 2)}/${f}`;
};

export function recordings() {
  const lists = JSON.parse(fs.readFileSync(path.join(RAW, 'commons.json'), 'utf8'));
  const by = new Map();
  const add = (k, file, who) => { if (!by.has(k)) by.set(k, []); by.get(k).push({ file, who }); };
  for (const t of lists['Lingua_Libre_pronunciation-deu']) {
    const m = t.match(/^File:(LL-Q188 \(deu\)-(.+?)-(.+)\.(?:wav|ogg|flac))$/);
    if (m) add(m[3].normalize('NFC'), m[1], m[2]);
  }
  for (const t of lists.German_pronunciation) {
    const m = t.match(/^File:(De-(?!at-|ch-)(.+)\.(?:ogg|oga|wav|mp3|flac))$/i);
    if (m) add(m[2].normalize('NFC'), m[1], 'Wiktionary');
  }
  const file = path.join(CONTENT, 'no-audio.txt');
  const gone = new Set(fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split('\t')[0]) : []);
  const rank = (who) => { const i = SPEAKERS.indexOf(who); return i >= 0 ? i : 50; };
  const speakers = new Map();
  /** @param {string} w  @param {[string,string][]} listed what the Wiktionary entry names */
  const find = (w, listed = []) => {
    const bare = w.replace(/^sich /, '');
    // De-Haus.ogg says the word alone; De-Haus2, De-at-Haus and the article-and-word
    // files (De-das Haus.ogg) come after it.
    const cost = ([f, tag]) => (/^De-at-|Austria/i.test(`${f} ${tag}`) ? 40 : 0) + (/^De-ch-|Switz/i.test(`${f} ${tag}`) ? 60 : 0) + (f.replace(/^De-/i, '').replace(/\.\w+$/, '').replace(/_/g, ' ').normalize('NFC') === bare ? 0 : 5);
    const ok = (f) => !gone.has(f.replace(/ /g, '_'));
    const own = listed.filter(([f]) => ok(f) && /^De-/i.test(f)).sort((a, b) => cost(a) - cost(b))[0];
    const said = (by.get(bare) || []).filter((x) => ok(x.file)).sort((a, b) => rank(a.who) - rank(b.who) || (a.file < b.file ? -1 : 1))[0];
    const pick = own && (cost(own) < 40 || !said) ? { file: own[0], who: 'Wiktionary' } : said;
    if (!pick) return null;
    speakers.set(pick.who, (speakers.get(pick.who) || 0) + 1);
    return pathOf(pick.file);
  };
  return { find, speakers };
}
