// The Arabic dictionary, and the analyser that finds a word in it.
//
// Arabic glues small words onto big ones — وَبِكِتَابِهِمْ is and + with + book +
// their — and bends the big ones from inside: كِتَاب, books كُتُب; قَالَ he said,
// يَقُولُ he says, قُلْتُ I said. So a tapped word is taken apart here: peel off
// what can stand in front and behind, see whether what is left is a stem of
// something in the dictionary, and rank what survives by how common the word is.
//
// Text with its vowels written is far less ambiguous than text without, so
// vowels are used wherever they are there and never required.
import { strip, key, split } from './text.js';

let data = null;
let loading = null;
/** kind + spelling -> [[entry number, stem with its vowels, label]] */
let index = null;
/** The words the course teaches. */
let taught = new Set();
/** First word -> phrases that start with it, longest first. */
let phrases = null;

// What the kinds of stem are (see build/ar/lexicon.mjs, which writes them):
//   B the word itself   L its plural   F its feminine
//   P / p past stem, active / passive     I / i present stem, active / passive
//   M command stem      N verbal noun      A / Q active / passive participle
//   X a whole form that follows no rule, with its label
const PERSON = {
  '': 'he', 'ت': 'she / I / you', 'وا': 'they', 'ا': 'they two', 'تا': 'they two (f.)', 'ن': 'they (f.)',
  'نا': 'we', 'تم': 'you (pl.)', 'تما': 'you two', 'تن': 'you (f. pl.)', 'و': 'they', 'تمو': 'you (pl.)',
};
const PAST = Object.keys(PERSON);
const T_VOWEL = { 'ْ': 'she', 'ُ': 'I', 'َ': 'you (m.)', 'ِ': 'she / you (f.)' };
const PRES = [
  // prefix, suffix, who, mood hint
  ['ي', '', 'he'], ['ت', '', 'she / you (m.)'], ['ا', '', 'I'], ['ن', '', 'we'],
  ['ي', 'ون', 'they'], ['ت', 'ون', 'you (pl.)'], ['ت', 'ين', 'you (f.)'],
  ['ي', 'وا', 'they'], ['ت', 'وا', 'you (pl.)'], ['ي', 'و', 'they', 1], ['ت', 'و', 'you (pl.)', 1],
  ['ت', 'ي', 'you (f.)'], ['ي', 'ان', 'they two'], ['ت', 'ان', 'you two'], ['ي', 'ا', 'they two'], ['ت', 'ا', 'you two'],
  ['ي', 'ن', 'they (f.)'], ['ت', 'ن', 'you (f. pl.)'],
];
const IMP = [['', 'to a man'], ['ي', 'to a woman'], ['وا', 'to a group'], ['و', 'to a group'], ['ا', 'to two'], ['ن', 'to women']];
const CONJ = [['', null], ['و', 'and'], ['ف', 'so'], ['أ', '…? (a question)']];
const PREP = [['', null], ['ب', 'with / in'], ['ل', 'to / for'], ['ك', 'like']];
const ENC = [
  ['', null, null], ['هما', 'their (two)', 'them (two)'], ['كما', 'your (two)', 'you (two)'],
  ['هم', 'their', 'them'], ['هن', 'their (f.)', 'them (f.)'], ['كم', 'your (pl.)', 'you (pl.)'], ['كن', 'your (f. pl.)', 'you (f. pl.)'],
  ['ها', 'her / its', 'her / it'], ['نا', 'our', 'us'], ['ني', null, 'me'], ['ه', 'his / its', 'him / it'], ['ك', 'your', 'you'], ['ي', 'my', null],
];

const add = (k, row) => { const l = index.get(k); if (l) l.push(row); else index.set(k, [row]); };

function indexEntry(i) {
  const [w, , , , , , stems] = data.e[i];
  if (w.includes(' ')) {
    const first = key(w).split(' ')[0];
    const l = phrases.get(first) || [];
    l.push([key(w).split(' '), i]);
    phrases.set(first, l.sort((a, b) => b[0].length - a[0].length));
    // نَظَرًا لِـ: the second half is glued to the next word, so the first stands for both.
    if (/ لِـ$/.test(w)) add(`B${first}`, [i, w.split(' ')[0]]);
    add(`B${key(w)}`, [i, w]);
    return;
  }
  add(`B${key(w)}`, [i, w]);
  // مَاضٍ, but الْمَاضِي: the ي comes back once nothing stands in its way.
  if (w.endsWith('ٍ')) add(`B${key(w)}ي`, [i, `${w.slice(0, -1)}ِي`]);
  if (!stems) return;
  for (const s of stems.split('|')) {
    const kind = s[0];
    if (kind === 'X') {
      const at = s.indexOf(':');
      add(`X${key(s.slice(at + 1))}`, [i, s.slice(at + 1), data.x[+s.slice(1, at)]]);
    } else add(kind + key(s.slice(1)), [i, s.slice(1)]);
  }
}

/** Use an already parsed dictionary (the build and the tests do). */
export function use(json) {
  data = json;
  taught = new Set(json.t || []);
  index = new Map();
  phrases = new Map();
  for (let i = 0; i < data.e.length; i++) indexEntry(i);
  applyExtras();
  return data;
}

// Dialect forms the dictionary does not carry, taught by js/register.js.
let extras = [];
let extended = null;
let dialectFrom = Infinity; // entries from here on are the dialect forms added at startup
export function extend(list) {
  extras = Array.isArray(list) ? list : [];
  applyExtras();
}
function applyExtras() {
  if (!data || extended === extras || !extras.length) return;
  extended = extras;
  dialectFrom = Math.min(dialectFrom, data.e.length);
  for (const x of extras) {
    if (!x?.form || !x.gloss) continue;
    if ((index.get(`B${key(x.form)}`) || []).some(([i]) => data.e[i][3] === x.gloss)) continue;
    const p = x.pos?.[0] || 'phrase';
    let pi = data.pos.indexOf(p);
    if (pi < 0) pi = data.pos.push(p) - 1;
    // Frequency 22: ahead of rare standard words, behind every everyday one.
    data.e.push([x.form, x.reading || '', pi, x.gloss, '', 22, '', (x.misc || []).join(' ')]);
    indexEntry(data.e.length - 1);
  }
}

export async function load(url = './data/ar/dict/common.json') {
  if (data) return data;
  if (loading) return loading;
  loading = fetch(url)
    .then((r) => { if (!r.ok) throw new Error(`dictionary ${r.status}`); return r.json(); })
    .then((j) => { loading = null; return use(j); })
    // Clear the latch on failure, or tap-a-word stays off for the whole session.
    .catch((e) => { loading = null; throw e; });
  return loading;
}
export const isLoaded = () => !!data;
export async function ready() {
  if (data) return true;
  try { await load(); return true; } catch { return false; }
}

const MISC_LABEL = {
  egy: 'Egyptian', lev: 'Levantine', glf: 'Gulf', mag: 'Maghrebi', col: 'colloquial', lit: 'literary', rel: 'religious', dia: 'dialect',
};
function hydrate(i) {
  const [w, r, pos, gloss, root, fq, , misc] = data.e[i];
  const p = data.pos[pos];
  const m = misc ? misc.split(' ') : [];
  return {
    idx: i,
    kanji: [w],
    kana: r ? [r] : [],
    common: fq >= 30,
    root,
    senses: gloss.split('|').map((g, n) => ({
      pos: [p], posLabels: n ? [] : [p], misc: n ? [] : m, miscLabels: n ? [] : m.map((c) => MISC_LABEL[c]).filter(Boolean), gloss: g,
    })),
    get glosses() { return gloss.split(/\||; /); },
  };
}

// ---------------------------------------------------------------- analysis
const isV = (i) => data.pos[data.e[i][2]] === 'verb';
const isAdj = (i) => data.pos[data.e[i][2]] === 'adjective';
const FIXED = new Set(['preposition', 'conjunction', 'pronoun', 'particle', 'determiner', 'adverb', 'interjection', 'phrase', 'numeral']);

const TANWIN = /[\u064B-\u064D]/;
/** Irregular forms that count as the word itself: أَبِي for أَب, لٰكِنَّ for لٰكِنْ, مِنَّا for مِنْ. */
const WHOLE_X = new Set(['noun', 'numeral', 'conjunction', 'preposition']);
const CASE = /[\u064B-\u0650]+$/;
const bareOf = new Map();
const bare = (s) => { let b = bareOf.get(s); if (b === undefined) bareOf.set(s, b = strip(s)); return b; };
// The small alif of هٰذَا is an “a”, written هَذَا as often as not.
const marksOf = (m) => [...new Set([...m].filter((c) => c !== 'ْ').map((c) => (c === 'ٰ' ? 'َ' : c)))].sort().join('');
/**
 * Do the vowels written on the text fit this stem? Only letters that carry a
 * mark on both sides can disagree, and the last letter is let off: its vowel
 * belongs to the sentence (or to whatever was glued on after it).
 */
function fits(letters, from, stem, assimilated, lax = 1) {
  const t = split(stem);
  let marked = 0;
  for (let i = 0; i < t.length; i++) {
    const s = letters[from + i];
    if (!s) return 0;
    let a = s[1];
    if (i === 0 && assimilated) a = a.replace('ّ', '');    // الشَّمس: the ال did that
    if (!a) continue;
    if (i >= t.length - lax) {
      // …except its doubling, which is part of the word.
      if (a.includes('ّ') && !t[i][1].includes('ّ')) return -1;
      continue;
    }
    if (!t[i][1]) {
      // Some entries leave out the vowel a long letter already tells: أَهْرام.
      const next = t[i + 1]?.[0];
      if (a === 'ْ' || /[اويى]/.test(t[i][0]) || (a === 'َ' && /[اى]/.test(next)) || (a === 'ُ' && next === 'و') || (a === 'ِ' && next === 'ي')) continue;
      return -1;
    }
    // مُسْتَشْفًى، الْمُسْتَشْفَى: the tanwin goes when the article comes.
    const want = i === t.length - 2 && /[اى]/.test(t[i + 1][0]) ? t[i][1].replace('ً', 'َ') : t[i][1];
    // المدرّس: many people write the doubling and nothing else.
    if (marksOf(a) !== marksOf(want) && marksOf(a) !== marksOf(t[i][1]) && !(a === 'ّ' && want.includes('ّ'))) return -1;
    marked++;
  }
  return marked;
}

/**
 * يَكْتُبُ but يُعَلِّمُ: the vowel of the prefix tells the shape of the verb. With ُ
 * come فَعَّلَ, فَاعَلَ, أَفْعَلَ and the four-letter verbs, and every passive.
 */
function wrongPrefix(i, pv, passive) {
  if (passive) return pv === 'َ';
  const l = split(data.e[i][0]);
  const doubled = (n) => !!l[n]?.[1].includes('ّ');
  let u;
  if (l[0][0] === 'ا') u = false;
  else if (l.length >= 5) u = false;
  else if (l.length === 4) u = !(l[0][0] === 'ت' && doubled(2));
  else if (doubled(1)) u = true;
  else if (/[أآ]/.test(l[0][0])) return false;                // أَكَلَ or أَعَدَّ: no telling
  else u = false;
  return u !== (pv === 'ُ');
}

/**
 * Is the stem written out here letter for letter, every vowel in place? The last
 * letter only has to agree on its doubling, and ة may have opened into ت.
 */
function spelled(letters, from, stem, assimilated) {
  const t = split(stem);
  for (let i = 0; i < t.length; i++) {
    const s = letters[from + i];
    if (!s) return false;
    if (i === 0 && /[أإآ]/.test(s[0]) && s[0] !== t[0][0]) return false;
    let a = marksOf(s[1]);
    let b = marksOf(t[i][1]);
    if (i === t.length - 2 && /[اى]/.test(t[i + 1][0])) { a = a.replace('ً', 'َ'); b = b.replace('ً', 'َ'); }   // مَعْنًى, الْمَعْنَى
    if (i === 0 && assimilated) a = a.replace('ّ', '');
    if (i === 0 && s[0] === 'ا' && !a) b = '';                    // ابْن for اِبْن
    if (i === t.length - 1) { a = a.includes('ّ') ? 'ّ' : ''; b = b.includes('ّ') ? 'ّ' : ''; }
    if (a !== b) return false;
  }
  return true;
}

/**
 * Every way to read one written word, best first.
 * @returns {{i:number, parts:string[], how:string[], score:number, kind:string}[]}
 */
export function analyse(surface) {
  const k = key(surface);
  const letters = split(surface);
  const n = k.length;
  const voiced = letters.some((l) => l[1]);
  const out = [];
  const give = (row, cost, from, before, how, after, { def = false, lax = 1, kind = '', verb = false, tail = 0, derived = false, form = '', own = false } = {}) => {
    const [i, stem] = row;
    const fit = voiced ? fits(letters, from, stem, def, lax) : 0;
    if (fit < 0) return;
    // A hamza left off is everyday spelling; a different one is another word.
    let other = false;
    for (let x = 0; x < stem.length && x < 4; x++) {
      const a = letters[from + x]?.[0];
      if (/[أإآ]/.test(a || '') && bare(stem)[x] !== a) { cost += 25; other = true; break; }
    }
    if (voiced && bare(stem)[0] === 'أ' && letters[from]?.[0] === 'ا') cost += 12;
    // Written out in full exactly as the dictionary has it: that is the word.
    if (voiced && !before.length && !after.length && surface === data.e[i][0]) cost -= 70;
    else if (voiced && kind === 'B' && surface.replace(CASE, '') === stem.replace(CASE, '')) cost -= 30;
    // A word the course teaches, standing there whole: 1, or 2 when even its last
    // vowel is as listed (أَخِيرًا “finally” against أَخِير “last”).
    let whole = 0;
    const listed = form === 'X' && WHOLE_X.has(data.pos[data.e[i][2]]);
    if (!other && ((taught.has(i) && (kind === 'B' || (listed && kind === 'X'))) || (listed && how[0]?.startsWith('+'))) && bare(stem).length >= k.length - from - tail) {
      if (!voiced) whole = 1;
      else if (spelled(letters, from, stem, def)) whole = 1 + (kind === 'B' && !after.length && marksOf(letters[letters.length - 1][1]) === marksOf(split(stem).pop()[1]) ? 1 : 0);
    }
    // …or bent: مُؤَثِّرَة, حِقْدًا, مُتَنَوِّعِينَ.
    if (!whole && !own && voiced && !verb && /[BLF]/.test(form) && taught.has(i) && spelled(letters, from, stem, def)) whole = /ًا$|اً$/.test(surface) ? 0.8 : 0.5;
    if (whole && verb && after.length) whole = 0.9;                // وَلَهُ is “and he has” before it is “he followed him”
    // A dialect form standing there as it is listed. The build marks none that is
    // spelled like an everyday standard word, so it cannot push one aside.
    if (i >= dialectFrom && !before.length && !after.length && key(surface) === key(data.e[i][0])) whole = surface === data.e[i][0] ? 2 : 1;
    const intact = voiced && kind === 'B' && data.pos[data.e[i][2]] !== 'name' && !verb && !before.length && !after.length && data.e[i][5] >= 20 && bare(stem).length === k.length && spelled(letters, from, stem, def);
    if (voiced && verb && taught.has(i)) cost -= 8;
    // Tanwin is a noun's ending; no verb has it.
    if (verb && !after.length && TANWIN.test(letters[letters.length - 1][1] + (letters[letters.length - 2]?.[1].match(/ً/) || ''))) cost += 70;
    out.push({ i, stem, before, how, after, whole, derived, intact, score: data.e[i][5] - cost + fit * 3 });
  };
  const look = (kind, s) => index.get(kind + s);

  for (const [c, cl] of CONJ) {
    // The key has no hamzas, so the أ of a question is looked for in the text itself.
    if (c && (c === 'أ' ? letters[0]?.[0] !== 'أ' || n < 4 : !k.startsWith(c) || n < 3)) continue;
    if ((c === 'و' || c === 'ف') && /[ُِ]/.test(letters[0][1])) continue;        // “and” is وَ, “so” is فَ: فِلْم is a film
    const a = c.length;
    const cCost = c === 'أ' ? 30 : c ? 5 : 0;
    const before0 = cl ? [cl] : [];

    // ---- names of things
    const heads = [];
    for (const [p, pl] of PREP) {
      if (p && !k.startsWith(p, a)) continue;
      const b = a + p.length;
      const bl = pl ? [...before0, pl] : before0;
      const bc = cCost + (p ? 6 : 0);
      heads.push([b, bl, bc, false]);
      if (p === 'ل' && k[b] === 'ل') {
        heads.push([b + 1, [...bl, 'the'], bc + 1, true]);          // للكتاب
        heads.push([b, [...bl, 'the'], bc + 3, true]);              // للغة
      } else if (k.startsWith('ال', b) && n - b > 3) heads.push([b + 2, [...bl, 'the'], bc + 1, true]);
    }
    for (const [from, before, cost, def] of heads) {
      for (const [e, poss, obj] of ENC) {
        if (e && (def || !k.endsWith(e) || n - from - e.length < 2)) continue;
        if (e && !poss && !obj) continue;
        if (e === 'ي' && letters[letters.length - 1][1].includes('ّ')) continue;     // ـِيّ makes adjectives
        const s = k.slice(from, n - e.length);
        if (!s) continue;
        const ec = cost + (e ? 7 + (e.length === 1 ? 2 : 0) : 0);
        const noun = (kind, st, extra, how, opt = {}) => {
          for (const row of look(kind, st) || []) {
            const i = row[0];
            const fixed = FIXED.has(data.pos[data.e[i][2]]);
            const nominal = kind === 'N' || kind === 'A' || kind === 'Q';     // of a verb, but used as a noun
            if (isV(i) && kind !== 'X' && !nominal) continue;
            if (isV(i) && !nominal && (def || before.length > before0.length)) continue;
            // لَنَا is no لَنْ with an ending; only tanwin goes on these: أَيًّا, رَغْمًا.
            if (fixed && !e && kind === 'B' && st.length < s.length && !letters.slice(-2).some((l) => l[1].includes('ً'))) continue;
            // “our gold” is ذَهَبُنَا. ذَهَبْنَا, with no vowel there, is “we went”.
            if (!fixed && e && e !== 'ي' && voiced && !isV(i) && letters[n - e.length - 1]?.[1] === 'ْ' && !/[ويا]/.test(letters[n - e.length - 1][0])) continue;
            if (fixed && (how.length || (def && extra && data.pos[data.e[i][2]] !== 'numeral'))) continue;
            if (e && !poss && (nominal || (!fixed && !isV(i)))) continue;
            if (e && isAdj(i)) extra += 6;
            // No “or-my”: of the linking words only those in ـنّ take a pronoun.
            if (fixed && e && data.pos[data.e[i][2]] === 'conjunction' && !st.endsWith('ن')) continue;
            // سَلَامَة “safety” is a word of its own, not the feminine of سَلَام “peace”.
            const own = kind === 'F' && data.pos[data.e[i][2]] === 'noun' && (look('B', st) || []).some((r) => r[0] !== i && data.pos[data.e[r[0]][2]] === 'noun');
            const label = row[2] ? [...how, row[2]] : how;
            give(row, ec + extra, from, before, label, e ? [fixed || (isV(i) && !nominal) ? obj || poss : poss] : [], { def, lax: opt.lax || 1, kind: how.length ? '' : kind, tail: e.length, derived: how.length > 0 && kind !== 'X', form: kind, own });
          }
        };
        noun('B', s, 0, []);
        noun('L', s, 2, ['plural']);
        noun('F', s, 2, ['feminine']);
        noun('X', s, 3, []);
        noun('N', s, 12, ['the act of it']);
        noun('A', s, 10, ['one who does']);
        noun('Q', s, 11, ['that is …ed']);
        const t = s.slice(0, -1);
        const z = s[s.length - 1];
        const zz = s.slice(-2);
        if (e) {
          if (z === 'ت') { noun('B', `${t}ة`, 1, []); noun('L', `${t}ة`, 3, ['plural']); noun('B', t, 4, ['feminine']); }
          if (z === 'ا') { noun('B', `${t}ي`, 3, []); noun('L', `${t}ي`, 4, ['plural']); }
          // both his …s: كُلْيَتَاهُ, كُلْيَتَيْهِ
          if ((z === 'ا' || z === 'ي') && t.length > 2) { noun('B', t, 12, ['two']); if (t.endsWith('ت')) noun('B', `${t.slice(0, -1)}ة`, 12, ['two']); }
          if (z === 'ؤ' || z === 'ئ') { noun('B', `${t}ء`, 2, []); noun('L', `${t}ء`, 3, ['plural']); }
        }
        if (s.length >= 3) {
          if (z === 'ا' && !def && !e) { noun('B', t, 4, []); noun('L', t, 6, ['plural']); noun('F', t, 6, ['feminine']); noun('A', t, 12, ['while doing it']); noun('N', t, 13, ['the act of it']); }
          if (z === 'ة') { noun('B', t, 3, ['feminine']); noun('A', t, 8, ['one who does, f.']); noun('Q', t, 9, ['that is …ed, f.']); }
        }
        if (s.length >= 4) {
          const u = s.slice(0, -2);
          const tt = z === 'ة' ? '' : u[u.length - 1] === 'ت' ? `${u.slice(0, -1)}ة` : '';
          if (zz === 'ات') { noun('B', `${u}ة`, 3, ['plural']); noun('B', u, 4, ['plural']); noun('N', u, 8, ['plural']); }
          if (zz === 'ان') { noun('B', u, 5, ['two']); if (tt) noun('B', tt, 5, ['two']); }
          if (zz === 'ين') { noun('B', `${u}ون`, 3, []); noun('B', u, 5, ['plural / two']); if (tt) noun('B', tt, 5, ['two']); }
          if (zz === 'ون') noun('B', u, 4, ['plural']);
          if (z === 'ا' && u[u.length - 1] !== 'ا' && !def) { const w = t[t.length - 1] === 'ت' ? `${t.slice(0, -1)}ة` : ''; if (w) noun('B', w, 12, ['two']); }
          if (z === 'و' && !def) noun('B', t, 10, ['plural']);
          if (z === 'ي' && !def && !e) noun('B', t, 14, ['plural / two']);
          if (z === 'ي' && !def && e) noun('B', t, 13, ['plural']);
        }
      }
    }

    // ---- doing words
    for (const [f, fl] of [['', null], ['س', 'will'], ['ل', 'to / let / would']]) {
      if (f && !k.startsWith(f, a)) continue;
      const from = a + f.length;
      const before = fl ? [...before0, fl] : before0;
      for (const [e, , obj] of ENC) {
        if (e && (!obj || !k.endsWith(e) || n - from - e.length < 2)) continue;
        const s = k.slice(from, n - e.length);
        if (!s || (f && s.length < 2)) continue;
        const ec = cCost + (f ? 5 : 0) + (e ? 6 + (e.length === 1 ? 1 : 0) : 0);
        const after = e ? [obj] : [];
        const each = (kind, st, cost, at, how, pv = '') => {
          if (!st) return;
          for (const row of look(kind, st) || []) give(row, ec + cost + (pv && wrongPrefix(row[0], pv, kind === 'i') ? 45 : 0), at, before, [how], after, { verb: true, kind: kind === 'P' && how === 'he · past' ? 'B' : '', tail: e.length });
          if (e && st.endsWith('ا')) for (const row of look(kind, `${st.slice(0, -1)}ي`) || []) give(row, ec + cost + 1, at, before, [how], after);
        };
        if (!f || f === 'ل') {
          for (const suf of PAST) {
            if (!s.endsWith(suf)) continue;
            if ((suf === 'و' || suf === 'تمو') && !e) continue;
            if ((suf === 'وا' || suf === 'تم') && e) continue;
            // “He …ed us” is تَبِعَنَا. With no vowel before the ending, تَحَوَّلْنَا is “we”, دَعْهُ a command.
            const join = letters[n - e.length - 1];
            if (e && !suf && voiced && join?.[1] === 'ْ' && !/[ويا]/.test(join[0])) continue;
            const st = s.slice(0, s.length - suf.length);
            let who = PERSON[suf];
            if (suf === 'ت') who = T_VOWEL[(letters[from + s.length - 1]?.[1] || '').replace('ّ', '')] || who;
            // “he did” ends in َ; with ُ or ِ it is a noun.
            const tail = voiced && !suf && !e ? letters[letters.length - 1][1].replace(/[^ُِ]/g, '') : '';
            each('P', st, (suf ? 2 : 0) + (tail ? 45 : 0), from, `${who} · past`);
            each('p', st, (suf ? 9 : 7) + (tail ? 45 : 0), from, `${who} · past passive`);
          }
        }
        if (!f) {
          for (const [suf, who] of IMP) {
            if (!s.endsWith(suf) || (suf === 'و' && !e)) continue;
            each('M', s.slice(0, s.length - suf.length), 7, from, `command, ${who}`);
          }
        }
        for (const [pre, suf, who, only] of PRES) {
          if (!s.startsWith(pre) || !s.endsWith(suf) || (only && !e)) continue;
          if (voiced && letters[from]?.[1] === 'ْ') continue;         // لَنْدَن is no verb
          // “I” is written with its hamza wherever the vowels are.
          const bareI = pre === 'ا' && voiced && letters[from]?.[0] === 'ا' ? 25 : 0;
          const pv = voiced ? (letters[from]?.[1] || '').replace(/[^َُ]/g, '') : '';
          const st = s.slice(pre.length, s.length - suf.length);
          each('I', st, 1 + (suf ? 1 : 0) + bareI, from + pre.length, `${who} · present`, pv);
          // A passive is always يُـ; spoken تِعْرَف is not one.
          each('i', st, 9 + bareI + (voiced && /ِ/.test(letters[from]?.[1] || '') ? 45 : 0), from + pre.length, `${who} · present passive`, pv);
        }
        for (const row of look('X', s) || []) if (isV(row[0])) give(row, ec + 3, from, before, [row[2]], after);
      }
    }
  }

  // بِنْت is the word “girl” before it is the feminine of اِبْن, and مَمْنُوع
  // “forbidden” before “that is prevented” — where the word itself is taught.
  if (out.some((c) => c.whole)) for (const c of out) if (c.derived) c.score -= 25;
  // With its vowels written there is no more guessing to do.
  // بِنَاء is a word of its own, whatever بِـ and نَاءٍ would make.
  const uncut = out.some((c) => c.intact);
  const top = Math.max(...out.map((c) => c.score));
  const rank = (c) => (c.before.includes(CONJ[3][1]) || (uncut && c.before.length) || (c.score < top - 20 && c.before.some((b) => !['and', 'so', 'the', CONJ[3][1]].includes(b))) ? 0 : voiced && c.whole >= 1 ? c.whole + (c.before.length ? 0 : 0.5) + (c.after.length ? 0 : 0.25) : c.whole || 0);
  // The best reading of each word, best word first.
  out.sort((x, y) => rank(y) - rank(x) || y.score - x.score);
  const seen = new Set();
  return out.filter((c) => !seen.has(c.i) && seen.add(c.i));
}

const memo = new Map();
const MEMO_MAX = 20000;
export const resetMemo = () => memo.clear();
export function best(surface) {
  if (!data) return null;
  if (memo.has(surface)) return memo.get(surface);
  // Vowels that match nothing are somebody's typo, or a spelling we do not have.
  const r = analyse(surface)[0] || analyse(strip(surface))[0] || null;
  if (memo.size >= MEMO_MAX) memo.clear();
  memo.set(surface, r);
  return r;
}
export const wordOf = (i) => data.e[i][0];
export const freqOf = (i) => data.e[i][5];

/** A phrase that starts at words[at] — إِنْ شَاءَ اللّٰهُ is one thing to look up, not three. */
export function phraseAt(words, at) {
  if (!phrases) return null;
  const first = key(words[at]);
  // …as listed, with “and” in front, or made definite: الذَّكَاء الِاصْطِنَاعِيّ.
  for (const f of [first, /^[وف]/.test(first) ? first.slice(1) : '', first.startsWith('ال') ? first.slice(2) : '']) {
    for (const [ws, i] of (f && phrases.get(f)) || []) {
      if (ws.length <= words.length - at && ws.every((w, n) => { const t = n ? key(words[at + n]) : f; return w === t || (n && `ال${w}` === t); })) return { i, n: ws.length };
    }
  }
  return null;
}

export function lookupExact(surface) {
  if (!data) return [];
  const rows = index.get(`B${key(surface)}`) || [];
  // With vowels, only the words that really read that way; without, all of them.
  const letters = split(surface);
  const voiced = letters.some((l) => l[1]);
  const good = voiced ? rows.filter(([, w]) => fits(letters, 0, w, false) >= 0) : rows;
  return (good.length ? good : rows).map(([i]) => i)
    .sort((a, b) => (data.e[b][0] === surface) - (data.e[a][0] === surface) || data.e[b][5] - data.e[a][5]).map(hydrate);
}
export function lookup(surface) {
  const b = best(surface);
  return b ? hydrate(b.i) : null;
}
lookup.all = lookupExact;

/**
 * Full explanation of a tapped word. `base` is the dictionary word the page
 * already settled on, so the sheet never contradicts the chip it came from.
 */
export function explain(surface, base = null) {
  if (!data || !surface) return null;
  const exact = index.get(`B${key(surface)}`)?.filter(([, w]) => w === (base || surface));
  let all = analyse(surface);
  if (!all.length) all = analyse(strip(surface));
  if (base) { const m = all.filter((c) => data.e[c.i][0] === base); if (m.length) all = [...m, ...all.filter((c) => !m.includes(c))]; }
  const b = all[0];
  if (!b) return exact?.length ? { surface, base: exact[0][1], inflection: [], entries: exact.map(([i]) => hydrate(i)), alternatives: [] } : null;
  const w = data.e[b.i][0];
  const gloss = data.e[b.i][3].split(/\||; |, /)[0].replace(/\s*\([^)]*\)/g, '');
  const simple = !b.before.length && !b.after.length && !b.how.length;
  return {
    surface,
    base: w,
    inflection: simple ? [] : [...b.before, `${gloss}${b.how.length ? ` (${b.how.join(', ')})` : ''}`, ...b.after],
    entries: [hydrate(b.i), ...lookupExact(w).filter((x) => x.idx !== b.i && x.kanji[0] === w)],
    alternatives: all.slice(1, 4).map((c) => ({ base: data.e[c.i][0], chain: [] })),
  };
}
