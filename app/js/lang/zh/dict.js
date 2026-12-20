// The Chinese dictionary: CC-CEDICT, cut to the words people meet, with the
// app's own meanings first for every word it teaches.
//
// One spelling can be several words: 长 is cháng (long) or zhǎng (to grow), 得 is
// de, děi or dé. Each is an entry of its own. The first one is called by its
// spelling; the others by spelling and reading, “长 zhǎng”, and that name is what
// travels from a tapped word to the sheet, so the sheet never shows the wrong one.
import { HAN, fold, numberOf } from './text.js';

let data = null;
let loading = null;
/** spelling -> entry numbers, the most useful reading first */
let words = null;
/** the same, by traditional spelling */
let old = new Map();
let taught = new Set();
let split = new Set();
let names = new Set();
let longest = 1;

// An entry in the file: [word, pinyin, parts, meanings, how common ×10, traditional]
const W = 0; const PY = 1; const POS = 2; const GLOSS = 3; const FQ = 4; const TRAD = 5;

export const PART = { n: 'noun', v: 'verb', a: 'adjective', d: 'adverb', r: 'pronoun', m: 'number', q: 'measure word', p: 'preposition', c: 'conjunction', u: 'particle', e: 'interjection', o: 'sound', i: 'idiom', l: 'phrase', h: 'prefix', k: 'suffix', N: 'name' };
export const MISC_LABEL = { north: 'Beijing and the north', south: 'the south', taiwan: 'Taiwan', hk: 'Hong Kong', net: 'Internet slang' };
export const POS_LABEL = PART;

function index(i) {
  const w = data.e[i][W];
  const l = words.get(w);
  if (l) l.push(i); else words.set(w, [i]);
  longest = Math.max(longest, Math.min(8, w.length));
  // Text in traditional characters finds the same entries: 學生 is 学生.
  for (const t of (data.e[i][TRAD] || '').split(', ')) {
    if (!t || t === w) continue;
    const o = old.get(t);
    if (o) o.push(i); else old.set(t, [i]);
  }
}
export function use(json) {
  data = json;
  words = new Map();
  old = new Map();
  taught = new Set(json.t);
  split = new Set((json.sep || []).map((i) => json.e[i][W]));
  names = new Set(json.names || '');
  longest = 1;
  for (let i = 0; i < json.e.length; i++) index(i);
  if (words.has('你')) old.set('妳', words.get('你'));
  extended = null;
  applyExtras();
  return json;
}

// The regional words the tracks teach, added once the list has loaded.
let extras = [];
let extended = null;
export function extend(list) { extras = Array.isArray(list) ? list : []; applyExtras(); }
function applyExtras() {
  if (!data || extended === extras || !extras.length) return;
  extended = extras;
  for (const x of extras) {
    if (!x?.form || !x.gloss || !HAN.test(x.form)) continue;
    const known = words.get(x.form);
    if (known?.some((i) => data.e[i][GLOSS].split('|')[0] === x.gloss)) continue;
    const reading = x.r || (known ? data.e[known[0]][PY] : [...x.form].map((c) => (words.get(c) ? data.e[words.get(c)[0]][PY] : c)).join(' '));
    const p = data.pos.indexOf('l') < 0 ? data.pos.push('l') - 1 : data.pos.indexOf('l');
    const e = [x.form, reading, p, x.gloss, known ? data.e[known[0]][FQ] : 34, ''];
    e.misc = (x.misc || []).filter((m) => MISC_LABEL[m]);
    data.e.push(e);
    index(data.e.length - 1);
  }
}

export async function load(url = './data/zh/dict/common.json') {
  if (data) return data;
  if (loading) return loading;
  loading = fetch(url)
    .then((r) => { if (!r.ok) throw new Error(`dictionary ${r.status}`); return r.json(); })
    .then((j) => { loading = null; return use(j); })
    .catch((e) => { loading = null; throw e; });
  return loading;
}
export const isLoaded = () => !!data;
export async function ready() {
  if (data) return true;
  try { await load(); return true; } catch { return false; }
}

// ---------------------------------------------------------------- for the tokenizer
export const longestWord = () => longest;
export const entriesOf = (w) => words?.get(w) || old.get(w) || null;
export const wordOf = (i) => data.e[i][W];
export const pinyinOf = (i) => data.e[i][PY];
export const partsOf = (i) => data.pos[data.e[i][POS]];
export const weightOf = (i) => data.e[i][FQ] / 10;
export const isTaught = (i) => taught.has(i);
export const splits = (w) => split.has(w);
export const isSurname = (c) => names.has(c);
export const nameOf = (i) => (words.get(data.e[i][W])[0] === i ? data.e[i][W] : `${data.e[i][W]} ${data.e[i][PY]}`);
/** The entry a name stands for: “长” or “长 zhǎng”. */
export function entryNamed(name) {
  const at = String(name ?? '').indexOf(' ');
  if (at < 0) return entriesOf(name)?.[0] ?? -1;
  const py = name.slice(at + 1);
  return words?.get(name.slice(0, at))?.find((i) => data.e[i][PY] === py) ?? -1;
}

// ---------------------------------------------------------------- for the screens
function hydrate(i) {
  const e = data.e[i];
  const parts = [...partsOf(i)].map((p) => PART[p]).filter(Boolean);
  const misc = e.misc || [];
  return {
    idx: i,
    kanji: [nameOf(i), ...(nameOf(i) === e[W] ? [] : [e[W]])].slice(0, 1),
    word: e[W],
    kana: [e[PY]],
    trad: e[TRAD] || '',
    sep: split.has(e[W]),
    common: e[FQ] >= 40,
    senses: e[GLOSS].split('|').map((g, n) => ({ pos: n ? [] : parts, posLabels: n ? [] : parts, misc: n ? [] : misc, miscLabels: n ? [] : misc.map((m) => MISC_LABEL[m]).filter(Boolean), gloss: g })),
    get glosses() { return e[GLOSS].split(/\||; /); },
  };
}
export function lookupExact(surface) {
  if (!data || !surface) return [];
  const at = entryNamed(surface);
  if (at < 0) return [];
  return [at, ...words.get(data.e[at][W]).filter((i) => i !== at)].map(hydrate);
}
export const lookup = (surface) => lookupExact(surface)[0] || null;
lookup.all = lookupExact;

const digits = (n) => n.toLocaleString('en');
/** What was done to the word in the text: 看了看 is 看, done briefly. */
export const HOW = {
  twice: 'said twice: just a bit, have a go',
  ask: 'yes or no? (… or not …)',
  cant: 'can’t',
  can: 'can; manage to',
  gap: 'with something inside: the word splits',
  er: 'with the northern -r',
  men: 'plural',
  vivid: 'doubled: more vivid',
};
/**
 * Full explanation of a tapped word. `base` is the entry the page settled on.
 * A number is worked out; everything else is an entry, with what was done to it.
 */
export function explain(surface, base = null) {
  if (!data || !surface) return null;
  const name = String(base || surface);
  const n = numberOf(surface);
  if (n !== null && (!words.has(surface) || base === surface)) {
    const py = [...surface].map((c) => (words.get(c) ? data.e[words.get(c)[0]][PY] : c)).join(' ');
    return { surface, base: surface, inflection: [], alternatives: [], entries: [{ idx: -1, kanji: [surface], word: surface, kana: [py], trad: '', common: true, senses: [{ pos: ['number'], posLabels: ['number'], misc: [], miscLabels: [], gloss: digits(n) }], glosses: [digits(n)] }] };
  }
  const entries = lookupExact(name);
  if (!entries.length) return null;
  const w = entries[0].word;
  const how = surface === w ? null : howOf(surface, w);
  // Other readings belong under the word only when the page did not choose one.
  return { surface, base: name, inflection: how ? [HOW[how]] : [], entries, alternatives: [] };
}

/** What turns the dictionary's word into the one in the text. */
export function howOf(s, w) {
  if (s === w) return null;
  if (s === `${w}儿`) return 'er';
  if (s === `${w}们`) return 'men';
  const [a, b = ''] = [w[0], w.slice(1)];
  if (new RegExp(`^(${w}|${a})(不|没)${w}$`).test(s)) return 'ask';
  if (s === `${a}不${b}`) return 'cant';
  if (s === `${a}得${b}`) return 'can';
  if (w.length === 1 && s.length <= 4 && [...s].every((c) => c === w || c === '一' || c === '了')) return 'twice';
  if (s === w + w) return 'twice';
  if (w.length === 2 && s === a + a + b + b) return 'vivid';
  if (b && s.startsWith(a) && s.endsWith(b)) return s === a + a + b ? 'twice' : 'gap';
  return null;
}
export const search = (q) => { const f = fold(q); return f; };
