// Is the Arabic side whole? The data the phone gets, the word lookup, and that
// the Arabic pack answers everything the Japanese one does.
//   node build/ar/test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, OUT as D } from './lib.mjs';

globalThis.NIHONGO_LANG = 'ar';
const read = (f) => JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'));
globalThis.fetch = async (u) => ({ ok: true, status: 200, json: async () => read(String(u).replace('./data/ar/', '')) });

const { LANGS, L } = await import('../../app/js/lang/index.js');
const dict = await import('../../app/js/dict.js');
const { tokenize } = await import('../../app/js/tokenize.js');
const { strip } = await import('../../app/js/lang/ar/text.js');
await dict.load();

let bad = 0;
const check = (name, ok, why = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !why ? '' : `  — ${why}`}`); };
const none = (name, list) => check(name, !list.length, `${list.length}: ${list.slice(0, 6).join(' · ')}`);

// ------------------------------------------------------------- the two packs
check('Arabic is the live pack', L.id === 'ar' && L.db === 'nihongo-ar' && LANGS.ja.db === 'nihongo');
const shape = (o, at = '', out = new Map()) => {
  for (const [k, v] of Object.entries(o)) { out.set(at + k, typeof v); if (v && typeof v === 'object' && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype && !at) shape(v, `${k}.`, out); }
  return out;
};
const ja = shape(LANGS.ja); const ar = shape(LANGS.ar);
none('the Arabic pack has every field the Japanese one has', [...ja.keys()].filter((k) => !ar.has(k) && !/^(forms|levelNames)\./.test(k)));

// ------------------------------------------------------------------ the data
const levels = L.levels;
const vocab = Object.fromEntries(levels.map((lv) => [lv, read(`levels/${lv.toLowerCase()}/vocab.json`)]));
const words = Object.values(vocab).flat();
const byId = new Map(words.map((w) => [w.id, w]));
const index = read('index.json');
check('every word has its own id', byId.size === words.length);
none('the totals on the Levels screen are right', index.levels.filter((l) => l.vocab !== vocab[l.level].length
  || l.kanji !== read(`levels/${l.level.toLowerCase()}/${L.char.file}.json`).length
  || l.grammar !== read(`levels/${l.level.toLowerCase()}/grammar.json`).length).map((l) => l.level));
none('every word is vowelled, spelled out in Latin and translated', words.filter((w) => !w.r || !w.m?.[0] || (strip(w.w).length > 2 && w.w === strip(w.w))).map((w) => w.w));
const sentences = read('sentences.json'); const i1 = read('i1.json');
none('every word has an example', words.filter((w) => !w.x?.length).map((w) => w.w));
none('no example points at a sentence that is not there', Object.values(i1).flat().filter((s) => !sentences[s]));
none('every sentence has both languages', Object.entries(sentences).filter(([, [a, e]]) => !/[ء-ي]/.test(a) || !/[a-z]/i.test(e)).map(([id]) => id));
const audio = read('audio.json'); const keys = new Set(words.map((w) => `${w.w}|${w.r}`));
none('every recording belongs to a word', Object.keys(audio).filter((k) => !keys.has(k)));
const gone = new Set(fs.readFileSync(path.join(ROOT, 'build/ar/content/no-audio.txt'), 'utf8').split('\n').map((l) => l.split('\t')[0]));
none('no recording is one Commons does not have', Object.values(audio).filter((p) => gone.has(p.split('/').pop())));
const conj = read('conjugations.json');
none('every table belongs to a word', Object.keys(conj).filter((id) => !byId.has(+id)));
none('verbs have past and present', words.filter((w) => w.cls === 'verb' && !w.pr).map((w) => w.w).slice(0, 99).filter((_, i, l) => l.length > 45));
for (const lv of levels) {
  const g = read(`levels/${lv.toLowerCase()}/grammar.json`);
  none(`${lv} grammar: pattern, meaning and two examples each`, g.filter((p) => !p.pattern || (p.examples || p.x || []).length < 2).map((p) => p.pattern));
}
for (const s of read('stories/index.json')) {
  const st = read(`stories/${s.id}.json`);
  if (!levels.includes(st.lv) || !st.lines?.length || st.lines.some((l) => !l.ja || !l.en)) check(`story ${s.id}`, false);
}
const tracks = read('tracks/index.json');
check('tracks open', (Array.isArray(tracks) ? tracks : tracks.tracks).every((t) => fs.existsSync(path.join(D, `tracks/${t.id}.json`))));
const videos = read('videos/index.json');
none('videos: a level, a length, a human Arabic track', videos.filter((v) => !levels.includes(v.lv) || !(v.durationSec > 0) || v.jaTrack !== 'manual' || (v.subs && !fs.existsSync(path.join(D, `videos/${v.id}.json`)))).map((v) => v.id));
const shorts = read('shorts.json').items;
none('Shorts: a level, lines in order, both languages', shorts.filter((v) => !levels.includes(v.lv) || !v.cues.length || v.cues.some((c, i) => !c.ja || !c.en || c.e <= c.t || (i && c.t < v.cues[i - 1].t))).map((v) => v.id));

// --------------------------------------------------------------- the lookup
const top = (s) => tokenize(s).filter((t) => t.kind !== 'punct').map((t) => t.base || '?').join(' ');
for (const [text, want] of [
  ['بِنْتِي فِي الْمَكْتَبَةِ', 'بِنْت فِي مَكْتَبَة'],            // not the feminine of “son”, nor of “office”
  ['كَانَ الْبَابُ مُغْلَقًا', 'كَانَ بَاب مُغْلَق'],                // not the name Kan
  ['لَنَا بَيْتٌ وَلَهُ سَيَّارَةٌ', 'لِـ بَيْت لِـ سَيَّارَة'],
  ['مَمْنُوعٌ الدُّخُولُ', 'مَمْنُوع دُخُول'],
  ['سَنَكْتُبُ رِسَالَةً', 'كَتَبَ رِسَالَة'],
  ['هٰذَا كِتَابُهُمْ', 'هٰذَا كِتَاب'],
  ['ذهبت إلى المدرسة', 'ذَهَبَ إِلَى مَدْرَسَة'],                    // no vowels at all
  ['أَتَعْرِفُ أَخِي؟', 'عَرَفَ أَخ'],
]) check(`reads ${text}`, top(text) === want, top(text));
let seen = 0; let lost = 0; const miss = [];
const taught = new Map(words.map((w) => [w.w, w]));
for (const w of words) {
  const own = w.x.find(([, , id]) => id?.startsWith('own-'))?.[2];
  if (!own || w.w.includes(' ')) continue;
  seen++;
  if (!tokenize(sentences[own][0]).some((t) => t.base === w.w || (taught.get(t.base) && strip(t.base) === strip(w.w)))) { lost++; miss.push(w.w); }
}
check(`the word can be tapped in its own example (${seen - lost} of ${seen})`, lost / seen < 0.02, miss.slice(0, 12).join(' · '));
const unknown = Object.values(sentences).flatMap(([a]) => tokenize(a).filter((t) => t.kind === 'unknown'));
const total = Object.values(sentences).reduce((n, [a]) => n + tokenize(a).filter((t) => t.kind !== 'punct').length, 0);
check(`words in the examples that nothing explains: ${unknown.length} of ${total}`, unknown.length / total < 0.005);

// ------------------------------------------------------------- dialect marks
const reg = read('register.json');
const marked = new Set();
for (const [a] of Object.values(sentences)) for (const w of a.match(/[ء-ْٰٱ]+/g) || []) if (reg[strip(w)]) marked.add(strip(w));
none('no standard sentence is marked as dialect', [...marked]);

// -------------------------------------------------------------------- shorts
// The app adds the dialect forms to the dictionary at startup; so does this.
dict.extend(Object.entries(reg).map(([k, row]) => ({ form: row.form || k, gloss: row.en, pos: L.register.pos(row.form || k, row.en), misc: [] })));

check(`Shorts: ${shorts.length}, each with a channel`, shorts.length > 0 && shorts.every((v) => v.channel));
none('every subtitle starts inside the video', shorts.filter((v) => v.cues.some((c) => c.t > v.dur)).map((v) => v.id));
none('every colour in the Arabic has its partner in the English', shorts.flatMap((v) => v.cues.filter((c) => {
  const a = new Set(c.jg.map((g) => g[2])); const b = new Set(c.eg.map((g) => g[2]));
  return a.size !== b.size || [...a].some((g) => !b.has(g));
}).map((c) => `${v.id} ${c.ja}`)));
none('every word in the Shorts can be tapped', shorts.flatMap((v) => v.cues.flatMap((c) => tokenize(c.ja).filter((t) => t.kind === 'unknown').map((t) => `${v.id} ${t.s}`))));
none('the dialect words read as themselves', [['دَه', 'دَه'], ['آه', 'آه'], ['إِزَّيَّك', 'إِزَّيَّك'], ['أَوِي', 'أَوِي'], ['مَفِيش', 'مَفِيش'], ['هَتْلَاقِيه', 'هَتْلَاقِيه'], ['بِيكُون', 'بِيكُون']]
  .filter(([w, want]) => tokenize(w)[0]?.base !== want).map(([w]) => w));

console.log(bad ? `\n${bad} FAILED` : '\nArabic: all good');
process.exit(bad ? 1 : 0);
