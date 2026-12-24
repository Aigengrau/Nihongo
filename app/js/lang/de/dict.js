// The German dictionary, and the analyser that finds a word in it.
//
// Nobody lists “gingst”, “Häusern” or “aufzustehen”; they are gehen, Haus and
// aufstehen, bent. So a tapped word is taken apart by rule: endings come off,
// changed stems (gib-, ging-, käm-) are known from the dictionary file, a front
// piece such as auf- is set aside, and a long noun nobody listed is cut into the
// nouns it is made of. What follows no rule (bin, hast) the file lists whole.
//
// German writes nouns with a capital, and that settles most doubts: Morgen is
// the morning, morgen is tomorrow. The rest is settled by the words around it,
// which the tokenizer passes along.
import { key, fold, reading } from './text.js';
import { ENDINGS, ADJ, say } from './conj.js';

let data = null;
let loading = null;
/** spelling -> entry numbers */
let words = null;
/** spelling -> [entry number, code] for forms that follow no rule */
let whole = null;
/** kind + stem -> entry numbers */
let stems = null;
/** spelling without umlauts -> entry numbers */
let folded = null;
/** “entry number + spelling” the endings would make but nobody says */
let never = null;
/** first word -> [words of the phrase, entry number], longest first */
let phrases = null;
/** front piece of a separable verb -> 1: auf, an, zurück … */
let fronts = null;
/** plain verb -> the entry taught with sich */
let selves = null;
let taught = new Set();
let dialectFrom = Infinity;       // entries from here on are the regional forms added at startup

// An entry in the file: [word, part, meanings, how common 0–100, gender, stems, marks, how it is said]
const POS = 1; const GLOSS = 2; const FQ = 3; const GENDER = 4; const STEMS = 5; const MISC = 6; const SAID = 7;
const add = (m, k, v) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };
const posOf = (i) => data.pos[data.e[i][POS]];

/** arbeiten -> arbeit, sammeln -> sammel, tun -> tu */
export const verbStem = (w) => w.replace(/(?<=[^aeiouäöü]e?[lr])n$|en$|n$/, '');
const KEEPS_GE = /^(?:be|ge|er|ver|zer|ent|emp|miss)(?=.{3})|ieren$/;
/** What a regular verb's participle would be: gemacht, verkauft, studiert. */
export const regularPart = (w) => { const s = verbStem(w); return `${KEEPS_GE.test(w) ? '' : 'ge'}${s}${/(?:[dt]|[^aeiouäöülrh][mn])$/.test(s) ? 'e' : ''}t`; };

/** A plural is stored as what changes: `"er` is Haus -> Häuser. */
const UML = { a: 'ä', o: 'ö', u: 'ü' };
export function pluralOf(w, code) {
  if (code[0] === '=') return code.slice(1);
  if (code[0] !== '"') return w + code;
  const m = /^(.*)(aa|au|a|o|u)([^aou]*)$/i.exec(w);
  if (!m) return w + code.slice(1);
  const up = (c) => { const x = UML[c.toLowerCase()]; return c === c.toLowerCase() ? x : x.toUpperCase(); };
  const v = m[2].toLowerCase() === 'aa' ? up(m[2][0]) : up(m[2][0]) + m[2].slice(1);
  return m[1] + v + m[3] + code.slice(1);
}

function indexEntry(i) {
  const e = data.e[i];
  const k = key(e[0]);
  const p = posOf(i);
  add(words, k, i);
  const f = fold(k);
  if (f !== k) add(folded, f, i);
  if (/^sich [^ ]+$/.test(k) && p === 'verb') selves.set(k.slice(5), i);
  else if (k.includes(' ')) { const w = k.split(' '); add(phrases, w[0], [w, i]); }
  const list = e[STEMS] ? e[STEMS].split('|') : [];
  if (p === 'verb' && !k.includes(' ') && !list.some((s) => s[0] === 'Z')) {
    add(stems, `P${verbStem(k)}`, i);
    if (!list.some((s) => s[0] === 'G')) add(whole, regularPart(k), [i, 'part']);
  }
  for (const s of list) {
    const v = s.slice(1);
    if (s[0] === 'N') never.add(`${i} ${v}`);
    else if (s[0] === 'Z') fronts.set(v, 1);
    else if (s[0] === 'G') add(whole, v, [i, 'part']);
    else if (s[0] === 'L') { const pl = key(pluralOf(e[0], v)); if (pl !== k) add(whole, pl, [i, 'plural']); if (!/[ns]$/.test(pl)) add(whole, `${pl}n`, [i, 'datpl']); } else if (s[0] === 'X') { const at = s.indexOf(':'); add(whole, s.slice(at + 1), [i, data.x[+s.slice(1, at)]]); } else add(stems, s, i);
  }
}

/** Use an already parsed dictionary (the build and the tests do). */
export function use(json) {
  data = json;
  taught = new Set(json.t || []);
  words = new Map(); whole = new Map(); stems = new Map(); folded = new Map(); phrases = new Map(); never = new Set(); fronts = new Map(); selves = new Map();
  dialectFrom = Infinity; extended = null;
  for (let i = 0; i < data.e.length; i++) indexEntry(i);
  for (const l of phrases.values()) l.sort((a, b) => b[0].length - a[0].length);
  applyExtras();
  resetMemo();
  return data;
}

// Regional forms the dictionary does not carry, taught by js/register.js.
let extras = [];
let extended = null;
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
    if ((words.get(key(x.form)) || []).some((i) => data.e[i][GLOSS] === x.gloss)) continue;
    const p = x.pos?.[0] || 'phrase';
    let pi = data.pos.indexOf(p);
    if (pi < 0) pi = data.pos.push(p) - 1;
    data.e.push([x.form, pi, x.gloss, 22, '', '', (x.misc || []).join(' '), '']);
    indexEntry(data.e.length - 1);
  }
  resetMemo();
}

export async function load(url = './data/de/dict/common.json') {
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

export const MISC_LABEL = {
  aut: 'Austria', sui: 'Switzerland', sou: 'Bavaria and the South', nor: 'the North',
  col: 'colloquial', vul: 'vulgar', lit: 'literary', old: 'dated',
};
const THE = { m: 'der', f: 'die', n: 'das', p: 'die' };
/** der/die/das for an entry: two genders, two articles. */
export const articleOf = (g) => [...new Set([...String(g || '').replace(/[^mfnp]/g, '')].map((x) => THE[x]))].join(' · ');
function hydrate(i) {
  const [w, , gloss, fq, gender, , misc, said] = data.e[i];
  const p = posOf(i);
  const m = misc ? misc.split(' ') : [];
  const art = p === 'noun' ? articleOf(gender) : '';
  const r = `${art ? `${art} ` : ''}${reading(w, said || '')}`;
  return {
    idx: i,
    kanji: [w],
    kana: r && r !== w ? [r] : [],
    common: fq >= 30,
    gender,
    senses: gloss.split('|').map((g, n) => ({
      pos: [p], posLabels: n ? [] : [p], misc: n ? [] : m, miscLabels: n ? [] : m.map((c) => MISC_LABEL[c]).filter(Boolean), gloss: g,
    })),
    get glosses() { return gloss.split(/\||; /); },
  };
}

// ---------------------------------------------------------------- analysis
const set = (s) => new Set(s.split(' '));
const BENDS = set('adjective determiner numeral pronoun');
/** A verb is spread over thirty forms, a noun over three: how unlikely one form is, by itself. */
const COST = { inf: 0, pres_er: 5, pres_ere: 5, pres_ich: 6, pres_wir: 6, pres_du: 8, part: 6, pret_ich: 7, pret_wir: 9, pret_du: 12, pret_ihr: 16, cmd_du: 11, ger: 10, zu: 6, plural: 2, datpl: 6, gen: 6, dat: 4, acc: 4, comp: 4, sup: 6, bent: 2 };
const costOf = (c) => COST[c] ?? (c.startsWith('k2') ? 10 : c.startsWith('k1') ? 14 : 8);
const NOMINAL = set('noun name');
const FINITE = /^(?:pres|pret|k1|k2|cmd)/;
export const HAVE = set('habe hast hat haben habt hatte hattest hatten hattet hätte hättest hätten hättet');
export const BE = set('bin bist ist sind seid war warst waren wart sei seien wäre wärst wären');
export const MODAL = set('kann kannst können könnt konnte konnten könnte könntest könnten muss musst müssen müsst musste mussten müsste müssten will willst wollen wollt wollte wollten soll sollst sollen sollte sollten darf darfst dürfen durfte dürfte mag möchte möchtest möchten werde wirst wird werden werdet würde würdest würden lass lasst lässt lassen');
export const BECOME = set('werde wirst wird werden werdet wurde wurden worden');
const PEOPLE = set('Heinrich Rosa Rose August Mark Max Ernst Wolf Christian Franz Frank Peter Paul Anna Emma Lena Jonas Karl Klara Mia Ben Tim Jan Felix Leon Lukas');

/**
 * Every way to read one written word, best first.
 * @param {string} surface
 * @param {string} [ctx] what the tokenizer saw around it, as letters:
 *   ^ opens a sentence · , opens a clause · N a noun follows · P a participle is due · F an infinitive is due
 *   V a verb is due · D after an article or preposition · I after “ich” · E last of its clause · a lone word has none
 */
export function analyse(surface, ctx = '') {
  const k = key(surface);
  const out = [];
  const capital = surface[0] !== surface[0]?.toLowerCase();
  const on = (c) => ctx.includes(c);
  const known = ctx !== '' && ctx !== '?';                 // seen in a sentence, so capitals mean something
  const blind = ctx === '?';                               // from a list all in small letters

  const push = (i, cost, how = [], codes = null, more = {}) => {
    const p = posOf(i);
    const big = NOMINAL.has(p) || /^\p{Lu}/u.test(data.e[i][0]);
    let score = data.e[i][FQ] - cost;
    if (blind) { /* nothing to learn from its first letter */ } else if (capital && (big || more.noun)) score += on('^') ? (/^(?:Sie|Ihr)$/.test(data.e[i][0]) || p === 'noun' ? -8 : 6) : known ? 60 : 20;
    else if (capital && !on('^')) score -= known ? 30 : 6;
    else if (!capital && big) score -= known ? 90 : 25;
    if (p === 'name' && !PEOPLE.has(surface)) score -= 10;
    if (!codes && !how.length && taught.has(i)) score += 10;
    const c = codes?.[0] || '';
    const verb = p === 'verb';
    if (verb) {
      if (on('P')) score += codes?.includes('part') ? 45 : c === 'inf' ? 0 : -15;
      // hat gefallen is gefallen; ist gefallen is fallen.
      if (on('P') && codes?.includes('part')) { const aux = data.e[i][GENDER]; if (on('H') && aux === 's') score -= 30; else if (on('B') && aux === 'h') score -= 8; }
      if (on('F')) score += c === 'inf' ? 30 : c === 'part' ? -5 : -20;
      if (on('V')) score += codes?.some((x) => FINITE.test(x)) ? 22 : c === 'inf' ? 12 : 0;
      if (on('D')) score -= FINITE.test(c) || c === 'inf' ? 35 : 0;
      if (on('I') && !codes?.some((x) => /_ich|_er$/.test(x))) score -= 12;
      if (on('^') && c === 'inf') score -= 12;
      // liebe Grüße: before a noun, a describing word is likelier.
      if (on('N') && !on('V') && !on('^') && !on('I') && FINITE.test(c)) score -= 14;
    } else if (on('V') && (p === 'adjective' || p === 'determiner')) score -= 14;
    if (p === 'determiner') score += on('N') ? 14 : known ? -10 : 0;
    if (p === 'adjective' && on('N')) score += 6;
    // , der … : who, which
    if (p === 'pronoun' && (on('N') || !known) && /^(?:der|die|das|den|dem)$/.test(k)) score -= 25;
    if (k === 'morgen' && on('^') && p === 'noun') score -= 25;
    if (p === 'pronoun' && on(',') && /^(?:der|die|das|den|dem|denen|dessen|deren)$/.test(k)) score += 40;
    if (p === 'interjection' && known && !on('^') && !on(',')) score -= 40;
    out.push({ i, how, score, codes, exact: !how.length, ...more });
  };
  const each = (m, s, f) => { for (const x of m.get(s) || []) f(x); };

  /** Verb forms of `s`, by rule and by list: calls f(entry, codes). */
  const verbs = (s, f) => {
    const hit = new Map();
    const got = (i, c) => { if (!hit.has(i)) hit.set(i, []); if (!hit.get(i).includes(c)) hit.get(i).push(c); };
    for (const kind of Object.keys(ENDINGS)) {
      for (const [end, code] of ENDINGS[kind]) {
        if (!s.endsWith(end) || s.length < end.length + 2) continue;
        each(stems, kind + s.slice(0, s.length - end.length), (i) => { if (!never.has(`${i} ${s}`)) got(i, code); });
      }
    }
    each(whole, s, ([i, code]) => { if (posOf(i) === 'verb') for (const c of code.split(',')) got(i, c); });
    each(words, s, (i) => { if (posOf(i) === 'verb') { const c = hit.get(i) || []; hit.delete(i); f(i, ['inf', ...c]); } });
    const dear = (c) => costOf(c) + (c.startsWith('cmd') && !on('^') ? 20 : 0);
    for (const [i, codes] of hit) f(i, codes.sort((a, b) => dear(a) - dear(b)));
  };
  const tell = (codes, c0 = codes[0]) => {
    if (c0 === 'inf') return [];
    if (on('P') && codes.includes('part')) return [say('part')];
    // verkauft: he sells; sold.
    return [...new Set([say(c0), ...(codes.includes('part') && c0 !== 'part' ? ['or done: past participle'] : [])])];
  };

  // ---- the word as listed
  each(words, k, (i) => { if (posOf(i) !== 'verb') push(i, 0); });
  verbs(k, (i, codes) => {
    push(i, costOf(codes[0]), tell(codes), codes);
    // beim Lesen, das Lachen: any verb can be a noun.
    if (codes[0] === 'inf' && capital && known) push(i, on('D') ? 14 : 24, ['as a noun: the …-ing'], null, { noun: 1 });
  });

  // ---- nouns, and whatever else is stored whole
  each(whole, k, ([i, code]) => { if (posOf(i) !== 'verb') push(i, costOf(code.split(',')[0]), [say(code.split(',')[0])]); });
  const nounGen = /^(.{2,}?)(e?s)$/.exec(k);
  if (nounGen && (capital || blind)) for (const s of [k.slice(0, -1), nounGen[2] === 'es' ? k.slice(0, -2) : null]) if (s) each(words, s, (i) => { if (posOf(i) === 'name' || (posOf(i) === 'noun' && /[mn]/.test(data.e[i][GENDER]))) push(i, posOf(i) === 'name' ? 12 : 7, [posOf(i) === 'name' ? '’s' : say('gen')]); });
  if (capital && /[^ns]e$/.test(k)) each(words, k.slice(0, -1), (i) => { if (posOf(i) === 'noun' && /[mn]/.test(data.e[i][GENDER])) push(i, 16, ['old ending after dem']); });

  // ---- describing words: the ending in front of a noun, more, most
  const bends = (s, cost, how) => {
    const base = (t, c, h) => {
      each(words, t, (i) => { if (BENDS.has(posOf(i)) && (t !== s || how.length) && !never.has(`${i} ${s}`)) push(i, cost + c, [...how, ...h]); });
      each(stems, `A${t}`, (i) => push(i, cost + c, [...how, ...h]));
    };
    const degree = (t, c, h) => {
      each(stems, `C${t}`, (i) => push(i, cost + c + 3, [...h, 'more']));
      each(stems, `S${t}`, (i) => push(i, cost + c + 3, [...h, 'most']));
      if (t.endsWith('er') && t.length > 4) each(words, t.slice(0, -2), (i) => { if (posOf(i) === 'adjective') push(i, cost + c + 7, [...h, 'more']); });
      const m = /^(.{2,})st$/.exec(t);
      if (m) for (const u of m[1].endsWith('e') ? [m[1], m[1].slice(0, -1)] : [m[1]]) each(words, u, (i) => { if (posOf(i) === 'adjective') push(i, cost + c + 6, [...h, 'most']); });
    };
    degree(s, 0, []);
    for (const e of ADJ) {
      if (!s.endsWith(e) || s.length < e.length + 2) continue;
      const t = s.slice(0, -e.length);
      base(t, 2, []);
      degree(t, 2, []);
      // gebrochene, kommenden: a verb doing an adjective's work.
      if (/(?:t|n|nd)$/.test(t)) verbs(t, (i, codes) => { const c = codes.find((x) => x === 'part' || x === 'ger'); if (c) push(i, cost + 11, [c === 'part' ? 'done' : '-ing']); });
    }
  };
  bends(k, 0, []);

  // ---- a front piece: auf + gestanden, auf + zu + stehen
  if (k.length > 5) {
    for (let n = 2; n <= Math.min(11, k.length - 3); n++) {
      const front = k.slice(0, n);
      if (!fronts.has(front)) continue;
      const rest = k.slice(n);
      const join = (s, zu, bent) => verbs(s, (b, codes) => {
        if (zu && codes[0] !== 'inf') return;
        if (bent && !codes.some((c) => c === 'part' || c === 'ger')) return;
        each(words, front + key(data.e[b][0]), (i) => {
          if (posOf(i) !== 'verb' || (!zu && !bent && codes[0] === 'inf')) return;
          push(i, bent ? 12 : zu ? 4 : costOf(codes[0]) + 1, zu ? [say('zu')] : bent ? ['done'] : tell(codes), zu ? ['zu'] : codes);
        });
      });
      join(rest);
      if (rest.startsWith('zu')) join(rest.slice(2), true);
      for (const e of ADJ) if (rest.endsWith(e) && rest.length > e.length + 3) join(rest.slice(0, -e.length), false, true);
    }
  }

  // ---- a noun made of nouns
  if (!out.length && k.length > 6 && (capital || !known)) { const c = compound(k); if (c) push(c.i, 24, [], null, { made: c.parts, exact: false }); }
  // Ex-Freundin, Open-Air-Festival: the last piece says what it is.
  for (let at = surface.indexOf('-'); at > 0 && !out.length; at = surface.indexOf('-', at + 1)) {
    for (const c of analyse(surface.slice(at + 1), ctx)) if (NOMINAL.has(posOf(c.i))) out.push({ ...c, exact: false, made: [...(words.get(key(surface.slice(0, at))) || []).slice(0, 1), c.i] });
  }
  // Gürkchen, Tischlein
  const small = /^(.{3,})(?:chen|lein)s?$/.exec(k);
  if (small && !out.length && (capital || !known)) {
    const plain = small[1].replace(/ä(?=[^ä]*$)/, 'a').replace(/ö(?=[^ö]*$)/, 'o').replace(/(?<!e)ü(?=[^ü]*$)/, 'u');
    for (const t of new Set([small[1], plain, `${small[1]}e`, `${plain}e`, `${plain}en`])) each(words, t, (i) => { if (posOf(i) === 'noun') push(i, 10, ['little']); });
  }
  // geht's, gibt's, hab's
  const es = /^(.+)'s$/.exec(k);
  if (es && !out.length) for (const c of analyse(surface.slice(0, -2), ctx)) out.push({ ...c, how: [...c.how, '+ es: it'], score: c.score - 3 });
  // ---- typed without its umlauts
  if (!out.length) each(folded, fold(k), (i) => push(i, 20));
  if (!out.length) each(words, fold(k), (i) => push(i, 22));

  for (const c of out) if (c.i >= dialectFrom && c.exact) c.score += 8;
  out.sort((a, b) => b.score - a.score);
  const seen = new Set();
  return out.filter((c) => !seen.has(c.i) && seen.add(c.i));
}

const LINK = ['', 's', 'n', 'en', 'es', 'er', 'e', 'ns'];
/** Haustürschlüssel -> Haus + Tür + Schlüssel; the last one says what it is. */
function compound(k, deep = 0) {
  let top = null;
  const noun = (s) => {
    const l = [...(words.get(s) || []).map((i) => [i, 0]), ...(whole.get(s) || []).filter(([, c]) => /plural|gen|dat/.test(c)).map(([i]) => [i, 4])].filter(([i]) => posOf(i) === 'noun');
    return l.sort((a, b) => data.e[b[0]][FQ] - b[1] - data.e[a[0]][FQ] + a[1])[0]?.[0];
  };
  const front = (s) => {
    let b;
    for (const link of LINK) {
      if (!s.endsWith(link) || s.length - link.length < 3) continue;
      const t = s.slice(0, s.length - link.length);
      for (const i of words.get(t) || []) if (['noun', 'adjective', 'preposition', 'adverb', 'name', 'numeral'].includes(posOf(i))) { const v = data.e[i][FQ] - (link ? 3 : 0) - (posOf(i) === 'name' ? 15 : 0); if (!b || v > b[1]) b = [i, v]; }
      for (const [i, c] of whole.get(t) || []) if (c === 'plural') { const v = data.e[i][FQ] - 3; if (!b || v > b[1]) b = [i, v]; }
    }
    for (const i of stems.get(`P${s}`) || []) { const v = data.e[i][FQ] - 6; if (!b || v > b[1]) b = [i, v]; }     // Wohn-zimmer, Schlaf-sack
    return b;
  };
  for (let n = 3; n <= k.length - 3; n++) {
    const tail = noun(k.slice(n));
    if (tail === undefined || data.e[tail][FQ] < 14) continue;
    const a = front(k.slice(0, n));
    if (a) {
      const score = Math.min(a[1], data.e[tail][FQ]) + (k.length - n) * 0.8;
      if (!top || score > top.score) top = { i: tail, parts: [a[0], tail], score, at: n };
    } else if (!deep && n > 6) {
      const c = compound(k.slice(0, n).replace(/s$/, ''), 1);
      if (c && c.score > 12) { const score = Math.min(c.score, data.e[tail][FQ]) - 6; if (!top || score > top.score) top = { i: tail, parts: [...c.parts, tail], score, at: n }; }
    }
  }
  return top && top.score > 10 ? top : null;
}

/** Where a listed compound joins, for sounding it out: [4] in Haustür. */
export function joints(w, at = 0) {
  const k = key(w);
  if (k.length < 6) return [];
  const c = compound(k);
  if (!c || c.score < 22) return [];
  const n = c.at;
  return [...joints(k.slice(0, n).replace(/s$/, '')).map((x) => x + at), at + n];
}

const memo = new Map();
const MEMO_MAX = 20000;
export const resetMemo = () => memo.clear();
export function best(surface, ctx = '') {
  if (!data) return null;
  const k = `${surface}\t${ctx}`;
  if (memo.has(k)) return memo.get(k);
  const r = analyse(surface, ctx)[0] || null;
  if (memo.size >= MEMO_MAX) memo.clear();
  memo.set(k, r);
  return r;
}
export const wordOf = (i) => data.e[i][0];
export const freqOf = (i) => data.e[i][FQ];
export const partOf = (i) => posOf(i);
export const isTaught = (i) => taught.has(i);
export const isFront = (s) => !!fronts?.has(s);
/** “stehe … auf”: is there an aufstehen? */
export const joined = (front, i) => (words.get(front + key(data.e[i][0])) || []).find((x) => posOf(x) === 'verb' && (data.e[x][STEMS] || '').split('|').includes(`Z${front}`));
/** The entry taught with sich, for a plain verb. */
export const selfOf = (i) => selves.get(key(data.e[i][0]));

/** A set phrase that starts at list[at]: “zum Beispiel” is one thing to look up, not two. */
export function phraseAt(list, at) {
  if (!phrases) return null;
  for (const [ws, i] of phrases.get(key(list[at])) || []) {
    if (ws.length <= list.length - at && ws.every((w, n) => key(list[at + n]) === w)) return { i, n: ws.length };
  }
  return null;
}

export function lookupExact(surface) {
  if (!data) return [];
  return [...(words.get(key(surface)) || [])]
    .sort((a, b) => (data.e[b][0] === surface) - (data.e[a][0] === surface) || data.e[b][FQ] - data.e[a][FQ]).map(hydrate);
}
export function lookup(surface) {
  const b = best(surface);
  return b ? hydrate(b.i) : null;
}
lookup.all = lookupExact;

const first = (i) => data.e[i][GLOSS].split(/\||; |, /)[0].replace(/\s*\([^)]*\)/g, '');
const CTX = ['', 'E', 'EP', 'EF', 'V', 'IV', 'N', 'D', 'DN', ',', '^', '^V'];
/**
 * Full explanation of a tapped word. `base` is the dictionary word the page
 * already settled on, so the sheet never contradicts the chip it came from.
 */
export function explain(surface, base = null) {
  if (!data || !surface) return null;
  let all = analyse(surface);
  const others = (w, not) => lookupExact(w).filter((x) => x.idx !== not && x.kanji[0] === w);
  if (base) {
    const plainly = all.find((x) => data.e[x.i][0] === base && x.score > all[0].score - 45);
    const find = (want) => plainly || CTX.map((c) => analyse(surface, c).find((x) => data.e[x.i][0] === want)).filter(Boolean).sort((a, b) => b.score - a.score)[0];
    const mine = find(base);
    if (mine) all = [mine, ...all.filter((c) => c.i !== mine.i)];
    else {
      // One half of “stehe … auf”, or a verb that goes with sich.
      const e = lookupExact(base)[0];
      const k = key(base).replace(/^sich /, '');
      const front = [...fronts.keys()].filter((f) => k.startsWith(f) && k.length > f.length + 2).sort((a, b) => b.length - a.length);
      if (e) {
        const half = front.includes(key(surface));
        const from = half ? null : [k, ...front.map((f) => k.slice(f.length))].map((v) => CTX.map((c) => analyse(surface, c).find((x) => key(data.e[x.i][0]) === v)).find(Boolean)).find(Boolean);
        const gloss = first(e.idx);
        return { surface, base, inflection: half ? [`${gloss} — this is its front half`] : from ? [`${gloss}${from.how.length ? ` (${from.how.join(', ')})` : ''}`] : [], entries: [e, ...others(base, e.idx)], alternatives: [] };
      }
    }
  }
  const b = all[0];
  if (!b || (base && data.e[b.i][0] !== base)) {
    const e = lookupExact(base || surface);
    if (e.length) return { surface, base: e[0].kanji[0], inflection: [], entries: e, alternatives: [] };
    if (!b) return null;
  }
  const w = data.e[b.i][0];
  const entry = hydrate(b.i);
  const more = others(w, b.i);
  // Tapped as it stands, “sein” may be “his” or “to be”: say both.
  if (more.length) entry.senses = [...entry.senses.slice(0, 3), ...more.flatMap((x) => x.senses.slice(0, 2))];
  return {
    surface,
    base: w,
    inflection: b.made ? b.made.map((i) => `${data.e[i][0]} “${first(i)}”`) : !b.how.length ? [] : [`${first(b.i)} (${b.how.join(', ')})`],
    entries: [entry, ...more],
    alternatives: all.slice(1, 4).map((c) => ({ base: data.e[c.i][0], chain: [] })),
  };
}
