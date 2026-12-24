// Is the German side whole? The data the phone gets, the word lookup, the verb
// forms, and that the German pack answers everything the Japanese one does.
//   node build/de/test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, CONTENT, OUT as D } from './lib.mjs';

globalThis.NIHONGO_LANG = 'de';
const read = (f) => JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'));
globalThis.fetch = async (u) => ({ ok: true, status: 200, json: async () => read(String(u).replace('./data/de/', '')) });

const { LANGS, L } = await import('../../app/js/lang/index.js');
const dict = await import('../../app/js/dict.js');
const { tokenize } = await import('../../app/js/tokenize.js');
await dict.load();

let bad = 0;
const check = (name, ok, why = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !why ? '' : `  — ${why}`}`); };
const none = (name, list) => check(name, !list.length, `${list.length}: ${list.slice(0, 6).join(' · ')}`);

// ----------------------------------------------------------------- the packs
check('German is the live pack', L.id === 'de' && L.db === 'nihongo-de' && new Set(Object.values(LANGS).map((x) => x.db)).size === Object.keys(LANGS).length);
const shape = (o, at = '', out = new Map()) => {
  for (const [k, v] of Object.entries(o)) { out.set(at + k, typeof v); if (v && typeof v === 'object' && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype && !at) shape(v, `${k}.`, out); }
  return out;
};
const ja = shape(LANGS.ja); const de = shape(LANGS.de);
none('the German pack has every field the Japanese one has', [...ja.keys()].filter((k) => !de.has(k) && !/^(forms|levelNames|marks)\./.test(k)));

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
none('every word is sounded out and translated', words.filter((w) => !w.r || !w.m?.[0]).map((w) => w.w));
// “die WOH-nung”: one loud beat in every word that has more than one.
none('every reading of two beats or more has a loud one', words.filter((w) => w.r.split(' ').some((p) => p.includes('-') && !/\p{Lu}/u.test(p))).map((w) => `${w.w} ${w.r}`));
none('a noun has its capital, and nothing else has', words.filter((w) => !w.w.includes(' ') && w.w !== 'T-Shirt' && (w.cls === 'noun') !== /^\p{Lu}/u.test(w.w) && !/^(Sie|Ihr|Deutsch|Deutschland|Österreich|Schweiz)$/.test(w.w)).map((w) => w.w));
none('a noun shows its article', words.filter((w) => w.cls === 'noun' && !w.w.includes(' ') && !/^(der|die|das|ein) /.test(w.r)).map((w) => `${w.w} ${w.r}`));
const sentences = read('sentences.json'); const i1 = read('i1.json');
none('every word has an example', words.filter((w) => !w.x?.length).map((w) => w.w));
none('no example points at a sentence that is not there', Object.values(i1).flat().filter((s) => !sentences[s]));
none('every sentence has both languages', Object.entries(sentences).filter(([, [a, e]]) => !/\p{L}/u.test(a) || !/[a-z]/i.test(e)).map(([id]) => id));
const audio = read('audio.json'); const keys = new Set(words.map((w) => `${w.w}|${w.r}`));
none('every recording belongs to a word', Object.keys(audio).filter((k) => !keys.has(k)));
const goneFile = path.join(CONTENT, 'no-audio.txt');
const gone = new Set((fs.existsSync(goneFile) ? fs.readFileSync(goneFile, 'utf8') : '').split('\n').map((l) => l.split('\t')[0]));
none('no recording is one Commons does not have', Object.values(audio).filter((p) => gone.has(p.split('/').pop())));
const conj = read('conjugations.json');
none('every table belongs to a word', Object.keys(conj).filter((id) => !byId.has(+id)));
none('every verb has a table, its he-form and its past', words.filter((w) => w.cls === 'verb' && !/ .* |^spazieren/.test(w.w) && w.w !== 'möchten' && (!conj[w.id] || !w.pr || !w.pt || !w.pf)).map((w) => w.w));
for (const lv of levels) {
  const g = read(`levels/${lv.toLowerCase()}/grammar.json`);
  none(`${lv} grammar: pattern, meaning and two examples each`, g.filter((p) => !p.pattern || (p.examples || p.x || []).length < 2).map((p) => p.pattern));
}
for (const s of read('stories/index.json')) {
  const st = read(`stories/${s.id}.json`);
  if (!levels.includes(st.lv) || !st.lines?.length || st.lines.some((l) => !l.ja || !l.en)) check(`story ${s.id}`, false);
}
const tracks = read('tracks/index.json');
check('tracks open', tracks.length >= 6 && tracks.every((t) => fs.existsSync(path.join(D, `tracks/${t.id}.json`))));
const families = new Set(levels.flatMap((lv) => read(`levels/${lv.toLowerCase()}/${L.char.file}.json`).map((r) => r.c)));
none('every family on a word exists', [...new Set(words.flatMap((w) => w.rt || []))].filter((k) => !families.has(k)));
const videos = read('videos/index.json');
none('videos: a level, a length, a human German track', videos.filter((v) => !levels.includes(v.lv) || !(v.durationSec > 0) || v.jaTrack !== 'manual' || (v.subs && !fs.existsSync(path.join(D, `videos/${v.id}.json`)))).map((v) => v.id));
check(`videos: ${videos.length}`, videos.length > 0);

// ----------------------------------------------------------------- the verbs
// Written out by hand, one per trap: vowel changes, front pieces, sein or haben.
const tableWord = new Map([...words].sort((a, b) => (a.cls === 'verb') - (b.cls === 'verb')).map((w) => [w.w, conj[w.id]]));
for (const [verb, want] of Object.entries({
  sein: ['bin', 'bist', 'ist', 'sind', 'seid', 'war', 'wäre', 'ist gewesen', 'sei', 'seien Sie'],
  haben: ['habe', 'hast', 'hat', 'habt', 'hatte', 'hätte', 'hat gehabt'],
  werden: ['werde', 'wirst', 'wird', 'wurde', 'würde', 'ist geworden'],
  können: ['kann', 'kannst', 'könnt', 'konnte', 'könnte', 'hat gekonnt'],
  gehen: ['gehe', 'geht', 'ging', 'ginge', 'ist gegangen', 'geh', 'gehen Sie'],
  geben: ['gebe', 'gibst', 'gibt', 'gab', 'gäbe', 'gib', 'wird gegeben'],
  fahren: ['fährst', 'fährt', 'fahrt', 'fuhr', 'ist gefahren', 'fahr'],
  nehmen: ['nimmst', 'nimmt', 'nahm', 'hat genommen', 'nimm'],
  essen: ['isst', 'esst', 'aß', 'hat gegessen', 'iss'],
  lesen: ['liest', 'las', 'hat gelesen', 'lies'],
  arbeiten: ['arbeitest', 'arbeitet', 'arbeitete', 'hat gearbeitet'],
  aufstehen: ['stehe auf', 'steht auf', 'stand auf', 'ist aufgestanden', 'aufzustehen', 'stehen Sie auf'],
  einladen: ['lädt ein', 'lud ein', 'hat eingeladen', 'einzuladen'],
  verstehen: ['versteht', 'verstand', 'hat verstanden', 'zu verstehen'],
  studieren: ['studiert', 'studierte', 'hat studiert'],
  bringen: ['bringt', 'brachte', 'hat gebracht'],
  wissen: ['weiß', 'weißt', 'wisst', 'wusste', 'wüsste', 'hat gewusst'],
  heißen: ['heißt', 'hieß', 'hat geheißen'],
  'sich freuen': ['freue mich', 'freust dich', 'freut sich', 'freuen uns', 'freut euch', 'hat sich gefreut', 'freu dich', 'freuen Sie sich'],
  'sich anziehen': ['ziehe mich an', 'zieht sich an', 'hat sich angezogen', 'sich anzuziehen'],
  Haus: ['Häuser', 'des Hauses', 'Häusern'], Kunde: ['Kunden', 'des Kunden'], Auto: ['Autos', 'des Autos'], Stadt: ['Städte', 'Städten'],
  groß: ['großer', 'große', 'großes', 'großen', 'größer', 'am größten'], gut: ['guter', 'besser', 'am besten'], teuer: ['teurer', 'teure', 'am teuersten'],
})) {
  const t = tableWord.get(verb);
  if (!t) { check(`${verb} is taught`, false); continue; }
  const have = new Set(t[1].split('|'));
  none(`${verb}: forms`, want.filter((f) => !have.has(f)));
}

// --------------------------------------------------------------- the lookup
const top = (s) => tokenize(s).filter((t) => t.kind !== 'punct').map((t) => t.base || '?').join(' ');
for (const [text, want] of [
  ['Meine Oma hat eine schwarze Katze.', 'mein Oma haben ein schwarz Katze'],
  ['Die Kinder schlafen im Haus.', 'die Kind schlafen im Haus'],
  ['Ich stehe jeden Tag um sechs auf.', 'ich aufstehen jeder Tag um sechs aufstehen'],      // in two pieces
  ['Sie hört nicht auf zu reden.', 'sie aufhören nicht aufhören zu reden'],
  ['Es ist wichtig, früh aufzustehen.', 'es sein wichtig früh aufstehen'],
  ['Ich habe gestern meine Mutter angerufen.', 'ich haben gestern mein Mutter anrufen'],
  ['Der Baum ist gefallen.', 'der Baum sein fallen'],
  ['Das Buch hat mir gefallen.', 'das Buch haben ich gefallen'],                             // the same word, another verb
  ['Wir freuen uns auf den Urlaub.', 'wir sich freuen wir auf der Urlaub'],
  ['Der Mann, der dort steht, ist mein Bruder.', 'der Mann der dort stehen sein mein Bruder'],
  ['Morgen fahren wir los.', 'morgen losfahren wir losfahren'],                             // tomorrow, not morning
  ['Guten Morgen, Frau Müller!', 'guten Morgen Frau Müller'],
  ['Das ist die beste Idee.', 'das sein die gut Idee'],
  ['Ich weiß es nicht.', 'ich wissen es nicht'],                                            // not white
  ['Die Wand ist weiß.', 'die Wand sein weiß'],
  ['Er fährt mit seinem neuen Auto.', 'er fahren mit sein neu Auto'],
  ['Beim Lesen brauche ich eine Brille.', 'beim lesen brauchen ich ein Brille'],
  ['Ihr seid spät.', 'ihr sein spät'],
  ['Mach bitte das Fenster zu!', 'zumachen bitte das Fenster zumachen'],
  ['Wenn ich Zeit hätte, würde ich kommen.', 'wenn ich Zeit haben werden ich kommen'],
]) check(`reads “${text}”`, top(text) === want, top(text));
let seen = 0; let lost = 0; const miss = [];
for (const w of words) {
  if (w.w.includes(' ')) continue;
  const own = w.x.find(([, , id]) => id?.startsWith('own-'));
  if (!own) continue;
  seen++;
  if (!tokenize(own[0]).some((t) => t.base === w.w || t.s === w.w)) { lost++; miss.push(`${w.w}: ${own[0]}`); }
}
check(`the word can be tapped in its own example (${seen - lost} of ${seen})`, !seen || lost / seen < 0.02, miss.slice(0, 12).join(' · '));
const unknown = Object.values(sentences).flatMap(([a]) => tokenize(a).filter((t) => t.kind === 'unknown'));
const total = Object.values(sentences).reduce((n, [a]) => n + tokenize(a).filter((t) => t.kind !== 'punct').length, 0);
check(`words in the examples that nothing explains: ${unknown.length} of ${total}`, unknown.length / total < 0.005, [...new Set(unknown.map((t) => t.s))].slice(0, 20).join(' '));

// --------------------------------------------------------------------- drill
{
  const { decode, decoys } = await import('../../app/js/lang/de/conj.js');
  const word = Object.fromEntries(levels.flatMap((lv) => read(`levels/${lv}/vocab.json`)).map((w) => [w.id, w]));
  const wrong = []; let drilled = 0;
  for (const [id, t] of Object.entries(decode(conj))) for (const [k, a] of Object.entries(t.forms)) {
    if (!word[id]) continue;
    const d = decoys(a, k, t, word[id]); drilled++;
    if (d.includes(a) || new Set(d).size !== d.length || d.some((x) => !x || /undefined|null|false/.test(x))) wrong.push(`${word[id].w} ${k}: ${d.join(' · ')}`);
  }
  none(`the drill's wrong answers are never the right one (${drilled} forms)`, drilled > 1000 ? wrong : ['nothing drilled']);
}

// -------------------------------------------------------------------- shorts
const reg = read('register.json');
dict.extend(Object.entries(reg).map(([k, row]) => ({ form: row.form || k, gloss: row.en, pos: L.register.pos(row.form || k, row.en), misc: [] })));
const shorts = fs.existsSync(path.join(D, 'shorts.json')) ? read('shorts.json').items : [];
check(`Shorts: ${shorts.length}, each with a channel`, shorts.length > 0 && shorts.every((v) => v.channel));
none('Shorts: a level, lines in order, both languages', shorts.filter((v) => !levels.includes(v.lv) || !v.cues.length || v.cues.some((c, i) => !c.ja || !c.en || c.e <= c.t || (i && c.t < v.cues[i - 1].t))).map((v) => v.id));
none('every subtitle starts inside the video', shorts.filter((v) => v.cues.some((c) => c.t > v.dur)).map((v) => v.id));
none('every colour in the German has its partner in the English', shorts.flatMap((v) => v.cues.filter((c) => {
  const a = new Set(c.jg.map((g) => g[2])); const b = new Set(c.eg.map((g) => g[2]));
  return a.size !== b.size || [...a].some((g) => !b.has(g));
}).map((c) => `${v.id} ${c.ja}`)));
// Sounds and names.
const NO_ENTRY = new Set(['ähm', 'hm', 'mhm', 'yara', 'yaras', 'selma', 'janusz', 'brunner', 'callum', 'yves', 'tarek', 'ikea', 'dmn']);
none('every word in the Shorts can be tapped', shorts.flatMap((v) => v.cues.flatMap((c) => tokenize(c.ja).filter((t) => t.kind === 'unknown' && !NO_ENTRY.has(t.s.toLowerCase())).map((t) => `${v.id} ${t.s}`))));

console.log(bad ? `\n${bad} FAILED` : '\nGerman: all good');
process.exit(bad ? 1 : 0);
