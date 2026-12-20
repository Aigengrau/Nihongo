// Is the Spanish side whole? The data the phone gets, the word lookup, the verb
// forms, and that the Spanish pack answers everything the Japanese one does.
//   node build/es/test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, CONTENT, OUT as D } from './lib.mjs';

globalThis.NIHONGO_LANG = 'es';
const read = (f) => JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'));
globalThis.fetch = async (u) => ({ ok: true, status: 200, json: async () => read(String(u).replace('./data/es/', '')) });

const { LANGS, L } = await import('../../app/js/lang/index.js');
const dict = await import('../../app/js/dict.js');
const { tokenize } = await import('../../app/js/tokenize.js');
await dict.load();

let bad = 0;
const check = (name, ok, why = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !why ? '' : `  — ${why}`}`); };
const none = (name, list) => check(name, !list.length, `${list.length}: ${list.slice(0, 6).join(' · ')}`);

// ----------------------------------------------------------------- the packs
check('Spanish is the live pack', L.id === 'es' && L.db === 'nihongo-es' && new Set(Object.values(LANGS).map((x) => x.db)).size === Object.keys(LANGS).length);
const shape = (o, at = '', out = new Map()) => {
  for (const [k, v] of Object.entries(o)) { out.set(at + k, typeof v); if (v && typeof v === 'object' && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype && !at) shape(v, `${k}.`, out); }
  return out;
};
const ja = shape(LANGS.ja); const es = shape(LANGS.es);
none('the Spanish pack has every field the Japanese one has', [...ja.keys()].filter((k) => !es.has(k) && !/^(forms|levelNames|marks)\./.test(k)));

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
// “la CA-sa”: one loud beat in every word that has more than one.
none('every reading of two beats or more has a loud one', words.filter((w) => w.r.split(' ').some((p) => p.includes('-') && !/\p{Lu}/u.test(p))).map((w) => `${w.w} ${w.r}`));
none('a noun shows its article', words.filter((w) => w.cls === 'noun' && !w.w.includes(' ') && !/^(el|la|los|las) /.test(w.r)).map((w) => `${w.w} ${w.r}`));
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
none('every verb has a table and its two “I” forms', words.filter((w) => w.cls === 'verb' && !w.w.includes(' ') && (!conj[w.id] || !w.pr || !w.pt)).map((w) => w.w).filter((w) => !/^(hay|haber|soler|llover|nevar|suceder|ocurrir|acontecer|atañer|concernir|abolir|anochecer|amanecer)$/.test(w)));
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
none('videos: a level, a length, a human Spanish track', videos.filter((v) => !levels.includes(v.lv) || !(v.durationSec > 0) || v.jaTrack !== 'manual' || (v.subs && !fs.existsSync(path.join(D, `videos/${v.id}.json`)))).map((v) => v.id));
check(`videos: ${videos.length}`, videos.length > 0);

// ----------------------------------------------------------------- the verbs
// Written out by hand, one per trap: stem changes, spelling changes, accents.
const tableWord = new Map(words.filter((w) => w.cls === 'verb').map((w) => [w.w, conj[w.id]]));
for (const [verb, want] of Object.entries({
  ser: ['soy', 'eres', 'es', 'somos', 'sois', 'son', 'fui', 'era', 'sea', 'sido'],
  ir: ['voy', 'vas', 'va', 'vamos', 'vais', 'van', 'fui', 'iba', 'vaya', 'ido', 'yendo', 've'],
  tener: ['tengo', 'tienes', 'tiene', 'tuve', 'tendré', 'tenga', 'ten', 'tenía'],
  hacer: ['hago', 'haces', 'hice', 'hizo', 'haré', 'hecho', 'haz'],
  decir: ['digo', 'dices', 'dije', 'dijeron', 'diré', 'dicho', 'di', 'diciendo'],
  poder: ['puedo', 'podemos', 'pude', 'podré', 'pudiendo'],
  dormir: ['duermo', 'dormimos', 'durmió', 'durmamos', 'durmiendo'],
  pedir: ['pido', 'pedimos', 'pidió', 'pidiendo'],
  buscar: ['busco', 'busqué', 'buscó', 'busque'],
  llegar: ['llegué', 'llegue'],
  empezar: ['empiezo', 'empecé', 'empiece'],
  conocer: ['conozco', 'conoces', 'conozca'],
  leer: ['leo', 'leí', 'leyó', 'leyendo', 'leído'],
  oír: ['oigo', 'oyes', 'oímos', 'oyó'],
  construir: ['construyo', 'construimos', 'construyó'],
  enviar: ['envío', 'envías', 'enviamos', 'envíe'],
  escribir: ['escribo', 'escrito'],
  ver: ['veo', 'vi', 'vio', 'visto', 'veía'],
  dar: ['doy', 'di', 'dio', 'dé'],
  caer: ['caigo', 'cayó', 'caído'],
  jugar: ['juego', 'jugamos', 'jugué'],
  seguir: ['sigo', 'sigues', 'siguió', 'siga'],
  elegir: ['elijo', 'eliges', 'elija'],
  traer: ['traigo', 'traje', 'trajeron', 'trayendo'],
})) {
  const t = tableWord.get(verb);
  if (!t) { check(`${verb} is taught`, false); continue; }
  const have = new Set(JSON.stringify(t).match(/[\p{L}]+/gu));
  none(`${verb}: forms`, want.filter((f) => !have.has(f)));
}

// --------------------------------------------------------------- the lookup
const top = (s) => tokenize(s).filter((t) => t.kind !== 'punct').map((t) => t.base || '?').join(' ');
for (const [text, want] of [
  ['Mi abuela tiene un gato negro.', 'mi abuela tener un gato negro'],
  ['Los niños duermen en la casa.', 'los niño dormir en la casa'],
  ['Dámelo, por favor.', 'dar por favor'],                              // two pronouns on the end
  ['Estamos escribiéndole una carta.', 'estar escribir una carta'],
  ['¿Cuántos años tienes?', 'cuánto año tener'],
  ['Se levantó temprano.', 'se levantarse temprano'],
  ['Voy a comprarlo mañana.', 'ir a comprar mañana'],
  ['María vive en Lima.', 'María vivir en Lima'],                       // names, not limar or a file
  ['Vení, decime qué querés.', 'venir decir qué querer'],               // Argentina
  ['¿Dónde está la salida?', 'dónde estar la salida'],                  // not “left”, from salir
  ['El poder de la palabra.', 'el poder de la palabra'],
  ['Clara vive aquí, en Lima.', 'Clara vivir aquí en Lima'],
  ['Ven aquí, di la verdad.', 'venir aquí dar la verdad'],
  ['La sal está en la mesa.', 'la sal estar en la mesa'],
  ['Un mes después.', 'un mes después'],
  ['Ten cuidado.', 'tener cuidado'],
  ['Los hechos hablan.', 'los hecho hablar'],
]) check(`reads “${text}”`, top(text) === want, top(text));
let seen = 0; let lost = 0; const miss = [];
for (const w of words) {
  if (w.w.includes(' ')) continue;
  const own = w.x.find(([, , id]) => id?.startsWith('own-'));
  if (!own) continue;
  seen++;
  if (!tokenize(own[0]).some((t) => t.base === w.w || t.s.toLowerCase() === w.w)) { lost++; miss.push(`${w.w}: ${own[0]}`); }
}
check(`the word can be tapped in its own example (${seen - lost} of ${seen})`, !seen || lost / seen < 0.02, miss.slice(0, 12).join(' · '));
const unknown = Object.values(sentences).flatMap(([a]) => tokenize(a).filter((t) => t.kind === 'unknown'));
const total = Object.values(sentences).reduce((n, [a]) => n + tokenize(a).filter((t) => t.kind !== 'punct').length, 0);
check(`words in the examples that nothing explains: ${unknown.length} of ${total}`, unknown.length / total < 0.005, [...new Set(unknown.map((t) => t.s))].slice(0, 20).join(' '));

// -------------------------------------------------------------------- shorts
const reg = read('register.json');
dict.extend(Object.entries(reg).map(([k, row]) => ({ form: row.form || k, gloss: row.en, pos: L.register.pos(row.form || k, row.en), misc: [] })));
const shorts = fs.existsSync(path.join(D, 'shorts.json')) ? read('shorts.json').items : [];
check(`Shorts: ${shorts.length}, each with a channel`, shorts.length > 0 && shorts.every((v) => v.channel));
none('Shorts: a level, lines in order, both languages', shorts.filter((v) => !levels.includes(v.lv) || !v.cues.length || v.cues.some((c, i) => !c.ja || !c.en || c.e <= c.t || (i && c.t < v.cues[i - 1].t))).map((v) => v.id));
none('every subtitle starts inside the video', shorts.filter((v) => v.cues.some((c) => c.t > v.dur)).map((v) => v.id));
none('every colour in the Spanish has its partner in the English', shorts.flatMap((v) => v.cues.filter((c) => {
  const a = new Set(c.jg.map((g) => g[2])); const b = new Set(c.eg.map((g) => g[2]));
  return a.size !== b.size || [...a].some((g) => !b.has(g));
}).map((c) => `${v.id} ${c.ja}`)));
// Sounds, a name, a letter, and the Latin a Short about the history of “el” quotes.
const NO_ENTRY = new Set(['ehm', 'mmm', 'hm', 'h', 'cody', 'illa', 'spata', 'ela']);
none('every word in the Shorts can be tapped', shorts.flatMap((v) => v.cues.flatMap((c) => tokenize(c.ja).filter((t) => t.kind === 'unknown' && !NO_ENTRY.has(t.s.toLowerCase())).map((t) => `${v.id} ${t.s}`))));

console.log(bad ? `\n${bad} FAILED` : '\nSpanish: all good');
process.exit(bad ? 1 : 0);
