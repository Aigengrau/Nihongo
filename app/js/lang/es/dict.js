// The Spanish dictionary, and the analyser that finds a word in it.
//
// Nobody lists “tuvieron”, “dígamelo” or “jóvenes”; they are tener, decir and
// joven, bent. So a tapped word is taken apart by rule: endings come off, the
// changed stems (tien-, tuv-, tendr-) are known from the dictionary file, and
// the pronouns glued on behind are peeled away. What follows no rule at all
// (voy, fui) the file lists whole.
//
// Many spellings are two words: “casa” is a house or “he marries”, “vino” is
// wine or “he came”. The word in front settles nearly all of them — la casa,
// se casa — so the tokenizer passes it along.
import { key, fold, unaccent, reading } from './text.js';
import { ENDINGS, say } from './conj.js';

let data = null;
let loading = null;
/** spelling -> entry numbers */
let words = null;
/** spelling -> [entry number, label] for forms that follow no rule */
let whole = null;
/** kind + stem -> entry numbers */
let stems = null;
/** spelling without accents -> entry numbers */
let folded = null;
/** “entry number + spelling” the endings would make but nobody says: estar has no “esto” */
let never = null;
/** first word -> [words of the phrase, entry number], longest first */
let phrases = null;
let taught = new Set();
let dialectFrom = Infinity;       // entries from here on are the regional forms added at startup

// An entry in the file: [word, part, meanings, how common 0–100, gender, stems, marks]
const POS = 1; const GLOSS = 2; const FQ = 3; const GENDER = 4; const STEMS = 5; const MISC = 6;
const add = (m, k, v) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };
const posOf = (i) => data.pos[data.e[i][POS]];

/** pensar -> ['pens', 'ar']; levantarse -> ['levant', 'ar']; reír counts as an -ir verb. */
export function verbParts(w) {
  const inf = unaccent(/[aeií]rse$/.test(w) ? w.slice(0, -2) : w);
  return [inf.slice(0, -2), inf.slice(-2)];
}

function indexEntry(i) {
  const e = data.e[i];
  const k = key(e[0]);
  if (k.includes(' ')) {
    const ws = k.split(' ');
    const l = phrases.get(ws[0]) || [];
    l.push([ws, i]);
    phrases.set(ws[0], l.sort((a, b) => b[0].length - a[0].length));
  }
  add(words, k, i);
  const f = fold(k);
  if (f !== k) add(folded, f, i);
  if (posOf(i) === 'verb' && !k.includes(' ')) {
    const [stem, cls] = verbParts(k);
    add(stems, `P${stem}`, i);
    add(stems, `F${stem}${cls}`, i);
  }
  if (!e[STEMS]) return;
  for (const s of e[STEMS].split('|')) {
    if (s[0] === 'N') never.add(`${i} ${s.slice(1)}`);
    else if (s[0] === 'X') { const at = s.indexOf(':'); add(whole, s.slice(at + 1), [i, data.x[+s.slice(1, at)]]); } else add(stems, s, i);
  }
}

/** Use an already parsed dictionary (the build and the tests do). */
export function use(json) {
  data = json;
  taught = new Set(json.t || []);
  words = new Map(); whole = new Map(); stems = new Map(); folded = new Map(); phrases = new Map(); never = new Set();
  dialectFrom = Infinity; extended = null;
  for (let i = 0; i < data.e.length; i++) indexEntry(i);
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
    data.e.push([x.form, pi, x.gloss, 22, '', '', (x.misc || []).join(' ')]);
    indexEntry(data.e.length - 1);
  }
}

export async function load(url = './data/es/dict/common.json') {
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
  spa: 'Spain', lat: 'Latin America', mex: 'Mexico', arg: 'Argentina, Uruguay', and: 'Colombia, Peru, Ecuador', car: 'the Caribbean', chl: 'Chile', cam: 'Central America',
  col: 'colloquial', vul: 'vulgar', lit: 'literary', old: 'dated',
};
function hydrate(i) {
  const [w, , gloss, fq, gender, , misc] = data.e[i];
  const p = posOf(i);
  const m = misc ? misc.split(' ') : [];
  const r = reading(w);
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
const CLITIC = { me: 'me', te: 'you', se: 'self / him', nos: 'us', os: 'you all', lo: 'it, him', la: 'it, her', los: 'them', las: 'them', le: 'him, her', les: 'them' };
const GLUED = /^(.{2,}?)((?:me|te|se|nos|os)?(?:lo|la|los|las|le|les|me|te|se|nos|os))$/;
const splitClitics = (s) => s.match(/nos|los|las|les|me|te|se|os|lo|la|le/g) || [];
/** Whose reflexive it is: me goes with “I”, se with everyone who is not here. */
const BACK = { me: ['yo'], te: ['tu', 'voseo'], se: ['el', 'ellos', 'usted', 'ustedes'], nos: ['nos'], os: ['vos', 'vosotros'] };

const set = (s) => new Set(s.split(' '));
const NOUNY = set('el la los las un una unos unas este esta estos estas ese esa esos esas aquel aquella aquellos aquellas mi mis tu tus su sus nuestro nuestra nuestros nuestras vuestro vuestra vuestros vuestras '
  + 'cada otro otra otros otras mucho mucha muchos muchas poco poca pocos pocas algún alguna algunos algunas ningún ninguna varios varias todo toda todos todas cuánto cuánta cuántos cuántas tanto tanta tantos tantas '
  + 'del al de en con sin por para sobre entre hasta desde hacia según contra durante gran buen mal primer tercer cualquier buena mala buenas malas único única último última próximo próxima nuevo nueva viejo vieja pequeño pequeña verdadero verdadera mismo misma dos tres cuatro cinco seis siete ocho nueve diez cien mil ambos ambas más demasiado demasiada');
const ARTICLE = set('el la los las un una unos unas del al');
const VERBY = set('yo tú él ella usted nosotros nosotras vosotros vosotras ellos ellas ustedes vos me te se nos os lo le les no nunca jamás ya también tampoco siempre quien quién que qué cuando cuándo donde dónde como cómo si aunque porque mientras esto eso aquello todo');
const OBJECT = set('me te se nos os lo la los las le les');
const HAVE = set('he has ha hemos habéis han había habías habíamos habían hubiera hubieras hubiéramos hubieran haya hayas hayamos hayan haber habría habrías habríamos habrían habré habrá habrán');
const BENDS = set('noun adjective determiner numeral pronoun');
/** A verb is spread over fifty forms, a noun over two: how unlikely one form is, by itself. */
const rare = (codes) => Math.min(...codes.map((c) => (/voseo|_vos/.test(c) ? 16 : /^cmd/.test(c) ? 13 : /^subjp|_nos$|_tu$/.test(c) ? 10 : /^(subj|fut|cond|impf)/.test(c) ? 9 : 6)));
const commanding = (c) => c === 'ger' || c.startsWith('cmd');

/** First names (and one capital) spelled like a word. Others, such as Justo or Perfecto, are mostly the word. */
const PEOPLE = new Set('Alba Amparo Ángel Blanca Clara Consuelo Dolores Domingo Esperanza Julio León Lidia Lima Lucía Luz Marco Mercedes Nieves Pilar Rocío Rosa Rosario Soledad Tomás Victoria'.split(' '));

/** ser and ir share these: fue un error (it was), fue a casa (she went). */
const WAS_WENT = new Set('fui fuiste fue fuimos fuisteis fueron fuera fueras fuéramos fuerais fueran fuese fueses fuésemos fueseis fuesen'.split(' '));
const THERE = set('a al hasta hacia allí allá ahí contigo conmigo bien mal mejor peor');
/** What the word behind says about this one: somewhere to go, a thing named, or nothing. */
const behind = (next) => {
  const n = key(next);
  return !n ? '' : THERE.has(n) || (/[aeiy]ndo$/.test(n) && n !== 'cuando') ? 'there' : ARTICLE.has(n) ? 'article' : '';
};

/**
 * Every way to read one written word, best first.
 * @param {string} surface
 * @param {string} [prev] the word right before it; '^' at the start of a sentence
 * @param {string} [next] what behind() makes of the word after it
 */
export function analyse(surface, prev = '', next = '') {
  const k = key(surface);
  const front = key(prev);
  const out = [];
  const capital = surface !== k && surface.slice(1) === k.slice(1);

  /** `codes`: what verb form it is; null for anything that is not a verb. */
  const push = (i, cost, how = [], after = [], codes = null, exact = false) => {
    const p = posOf(i);
    let score = data.e[i][FQ] - cost;
    if (p === 'name' && !capital) score -= 40;
    // A capital in the middle of a sentence is a name; at its start it may be either.
    if (capital && prev && prev !== '^') score += p === 'name' ? 60 : -15;
    // … and Spanish puts an article before a noun there, so Clara and Rosa are people.
    else if (p === 'name' && capital) score += PEOPLE.has(surface) ? 95 : 8;
    if (exact && taught.has(i)) score += 10;                // abuela is grandmother before it is abuelo, bent
    // ven aquí, di la verdad: come and say before they see and I gave.
    if (codes?.length === 1 && codes[0] === 'cmd_tu' && front === '^') score += 25;
    const finite = !!codes && !['part', 'ger', 'inf'].includes(codes[0]);
    if (codes && WAS_WENT.has(k) && data.e[i][0] === (next === 'there' ? 'ser' : BACK[front] ? '' : 'ir')) score -= 30;
    // Falta la sal, vale la pena: is missing, is worth — not a lack, not OK.
    if (front === '^' && next === 'article' && (p === 'noun' || p === 'interjection')) score -= 15;
    if (p === 'adverb' && k === 'fuera' && VERBY.has(front) && !OBJECT.has(front)) score -= 45;   // si yo fuera, que fuera
    if (p === 'interjection' && front && front !== '^') score -= 45;         // vale! — but: eso vale mucho
    if (front) {
      const nouny = NOUNY.has(front); const verby = VERBY.has(front); const object = OBJECT.has(front);
      if (finite) {
        if (nouny) score -= object ? 20 : 40;               // la casa — but: la veo
        else if (verby) score += 14;
        else if (front === '^') score += 20;                // Trabajo mucho: no sentence starts with a bare noun
        if (HAVE.has(front)) score -= 25;
      } else if (p === 'noun' || p === 'adjective') {
        if (nouny) score += p === 'adjective' && ARTICLE.has(front) ? 4 : 12;   // el público, el paciente
        else if (verby && object) score -= 30;              // se casa, lo quiero
        else if (verby && p === 'noun') score -= 10;
      }
      if (codes?.[0] === 'part' && HAVE.has(front)) score += 45;
      // la salida, el poder, el sobre, el este: after an article comes a thing.
      if (ARTICLE.has(front)) {
        if (codes?.[0] === 'part' || (p === 'verb' && exact && !object)) score -= 25;
        else if (p === 'adverb' && k === 'solo') score -= 20;                        // un solo efecto
        else if ((p === 'determiner' && /^es[ts]?[ea]$/.test(k)) || (p === 'preposition' && k !== 'de' && !object)) score -= 45;
      }
    }
    // me llamo is llamarse; te llamo is llamar.
    if (exact && p === 'verb' && data.e[i][0].endsWith('se')) score += 35;
    else if (p === 'verb' && codes && data.e[i][0].endsWith('se')) {
      const agrees = (who) => !!BACK[who] && (['inf', 'ger'].includes(codes[0]) || codes.some((c) => BACK[who].includes(c.split('_')[1])));
      score += (after.length ? after.some(agrees) : agrees(front)) ? 45 : -60;
    }
    out.push({ i, how, after, score, exact });
  };
  const each = (m, s, f) => { for (const x of m.get(s) || []) f(x); };

  /** Verb forms of `s` by rule; `only` limits them to what can carry a pronoun behind it. */
  const verbs = (s, cost, after, only) => {
    const hit = new Map();
    const run = (kind, table) => {
      for (const [end, code] of table) {
        if (!s.endsWith(end) || s.length < end.length + (kind === 'P' ? 1 : 2) || (only && !only(code))) continue;
        each(stems, kind + s.slice(0, s.length - end.length), (i) => {
          if ((kind === 'P' && ENDINGS[verbParts(key(data.e[i][0]))[1]] !== table) || never.has(`${i} ${s}`)) return;
          if (!hit.has(i)) hit.set(i, []);
          if (!hit.get(i).includes(code)) hit.get(i).push(code);
        });
      }
    };
    run('P', ENDINGS.ar); run('P', ENDINGS.er); run('P', ENDINGS.ir); run('F', ENDINGS.F); run('S', ENDINGS.S);
    const odd = (c) => +/^cmd|voseo/.test(c);               // habla is “he speaks” before it is “speak!”
    for (const [i, h] of hit) { const codes = h.sort((a, b) => odd(a) - odd(b)); push(i, cost + rare(codes), [say(codes)], after, codes); }
  };

  // ---- the word as listed
  each(words, k, (i) => push(i, 0, [], [], posOf(i) === 'verb' ? ['inf'] : null, true));
  each(whole, k, ([i, label]) => {
    const codes = posOf(i) === 'verb' ? label.split(',') : null;
    push(i, codes ? rare(codes) : 2, [codes ? say(codes) : label], [], codes);
  });

  // ---- plurals and feminines
  const nominal = (s, cost, how) => {
    const take = (t, c, h, bent) => each(words, t, (i) => {
      const p = posOf(i);
      if ((t.length > 2 || t === 'tu') && BENDS.has(p) && (!bent || p === 'adjective' || p === 'determiner' || data.e[i][GENDER].includes('F'))) push(i, cost + c + (bent && p === 'noun' ? 8 : 0), [...how, ...h]);
    });
    const fem = (t, c, h) => {
      if (!t.endsWith('a')) return;
      const u = t.slice(0, -1);
      take(`${u}o`, c + 2, [...h, 'feminine'], true);
      take(u, c + 3, [...h, 'feminine'], true);
      const m = /^(.*)([aeiou])([ns])$/.exec(u);
      if (m) take(`${m[1]}${'áéíóú'['aeiou'.indexOf(m[2])]}${m[3]}`, c + 3, [...h, 'feminine'], true);
    };
    if (how.length) take(s, 0, []);
    fem(s, 0, []);
    if (!s.endsWith('s') || s.length < 3) return;
    const t = s.slice(0, -1);
    take(t, 1, ['plural']);
    fem(t, 1, ['plural']);
    if (!t.endsWith('e')) return;
    const u = t.slice(0, -1);
    take(u, 2, ['plural']);
    if (u.endsWith('c')) take(`${u.slice(0, -1)}z`, 2, ['plural']);
    const m = /^(.*)([aeiou])([ns])$/.exec(u);
    if (m) take(`${m[1]}${'áéíóú'['aeiou'.indexOf(m[2])]}${m[3]}`, 2, ['plural']);
  };
  nominal(k, 0, []);
  verbs(k, 0, []);

  // ---- pronouns glued on behind: dar + me + lo
  const g = GLUED.exec(k);
  for (const two of g ? [false, true] : []) {
    const all = splitClitics(g[2]);
    if (two && all.length < 2) continue;
    const tail = two ? all : all.slice(-1);
    const stem = k.slice(0, k.length - tail.join('').length);
    if (stem.length < 2) continue;
    const plain = unaccent(stem);
    const cost = 5 + tail.length + (tail.includes('os') ? 22 : 0);     // Dios is not “say to you all”
    for (const s of new Set([plain, stem])) {
      each(words, s, (i) => { if (posOf(i) === 'verb') push(i, cost, [], tail, ['inf']); });
      if (/[aeií]r$/.test(s)) each(words, `${s}se`, (i) => { if (posOf(i) === 'verb') push(i, cost, [], tail, ['inf']); });
      each(whole, s, ([i, label]) => { const codes = label.split(',').filter(commanding); if (codes.length) push(i, cost + rare(codes), [say(codes)], tail, codes); });
      verbs(s, cost, tail, commanding);
    }
    // decime, vení + te: the vos command drops its accent when something is glued on.
    if (/[aei]$/.test(stem)) {
      const vos = stem.slice(0, -1) + 'áéí'['aei'.indexOf(stem.slice(-1))];
      verbs(vos, cost + 4, tail, (c) => c === 'cmd_voseo');
      each(whole, vos, ([i, label]) => { if (label.includes('cmd_voseo')) push(i, cost + 4, [say(['cmd_voseo'])], tail, ['cmd_voseo']); });
    }
    // vámonos, sentaos: the last letter of the command gives way.
    if (tail[0] === 'nos') {
      verbs(`${plain}s`, cost, tail, (c) => c === 'cmd_nos');
      each(whole, `${plain}s`, ([i, label]) => { if (label.includes('cmd_nos')) push(i, cost + 13, [say(['cmd_nos'])], tail, ['cmd_nos']); });
    }
    if (tail[0] === 'os') verbs(`${plain}d`, cost, tail, (c) => c === 'cmd_vosotros');
  }

  // ---- words made from others
  const made = (base, ends, kinds, cost, how) => {
    for (const s of new Set([base, base.replace(/qu$/, 'c').replace(/gu$/, 'g'), base.replace(/c$/, 'z')])) {
      for (const end of ends) if (s.length + end.length > 2) each(words, s + end, (i) => { if (kinds.includes(posOf(i))) push(i, cost, how); });
    }
  };
  const ly = /^(.+)mente$/.exec(k);
  if (ly) nominal(ly[1], 10, ['-ly']);
  const small = /^(.{2,}?)(?:e?c)?(?:it|ill)[oa](s?)$/.exec(k);
  if (small) made(small[1], ['', 'o', 'a', 'e', 'é'], ['noun', 'adjective', 'adverb'], 24, ['little', ...(small[2] ? ['plural'] : [])]);
  const most = /^(.+)ísim[oa]s?$/.exec(k);
  if (most) made(most[1].replace(/bil$/, 'ble'), ['', 'o', 'e', 'a'], ['adjective', 'adverb', 'determiner'], 12, ['very, very']);

  // ---- typed without its accents
  if (!out.length) each(folded, k, (i) => push(i, 20));

  for (const c of out) if (c.i >= dialectFrom && c.exact) c.score += 8;
  out.sort((a, b) => b.score - a.score);
  const seen = new Set();
  return out.filter((c) => !seen.has(c.i) && seen.add(c.i));
}

const memo = new Map();
const MEMO_MAX = 20000;
export const resetMemo = () => memo.clear();
export function best(surface, prev = '', after = '') {
  if (!data) return null;
  const next = behind(after);
  const k = `${surface}\t${prev}\t${next}`;
  if (memo.has(k)) return memo.get(k);
  const r = analyse(surface, prev, next)[0] || null;
  if (memo.size >= MEMO_MAX) memo.clear();
  memo.set(k, r);
  return r;
}
export const wordOf = (i) => data.e[i][0];
export const freqOf = (i) => data.e[i][FQ];
export const isTaught = (i) => taught.has(i);

/** A set phrase that starts at list[at]: “sin embargo” is one thing to look up, not two. */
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

/**
 * Full explanation of a tapped word. `base` is the dictionary word the page
 * already settled on, so the sheet never contradicts the chip it came from.
 */
export function explain(surface, base = null) {
  if (!data || !surface) return null;
  let all = analyse(surface);
  if (base) {
    // “me llamo”: the page saw the pronoun in front; here only its answer is left.
    const asked = /[aeií]rse$/.test(base) ? Object.keys(BACK).flatMap((p) => analyse(surface, p)).sort((a, b) => b.score - a.score) : all;
    const mine = asked.find((c) => data.e[c.i][0] === base);
    if (mine) all = [mine, ...all.filter((c) => c.i !== mine.i)];
  }
  const b = all[0];
  if (!b || (base && data.e[b.i][0] !== base)) {
    const e = lookupExact(base || surface);
    if (e.length) return { surface, base: e[0].kanji[0], inflection: [], entries: e, alternatives: [] };
    if (!b) return null;
  }
  const w = data.e[b.i][0];
  const gloss = data.e[b.i][GLOSS].split(/\||; |, /)[0].replace(/\s*\([^)]*\)/g, '');
  // levantarme: the “me” is the verb's own, and nobody is got up.
  const glued = /[aeií]rse$/.test(w) ? b.after.filter((c) => !BACK[c]) : b.after;
  const entry = hydrate(b.i);
  const others = lookupExact(w).filter((x) => x.idx !== b.i && x.kanji[0] === w);
  // Tapped as it stands, “tarde” may be the afternoon or “late”: say both.
  if (others.length) entry.senses = [...entry.senses.slice(0, 3), ...others.flatMap((x) => x.senses.slice(0, 2))];
  return {
    surface,
    base: w,
    inflection: !b.how.length && !glued.length ? [] : [`${gloss}${b.how.length ? ` (${b.how.join(', ')})` : ''}`, ...glued.map((c) => CLITIC[c])],
    entries: [entry, ...others],
    alternatives: all.slice(1, 4).map((c) => ({ base: data.e[c.i][0], chain: [] })),
  };
}
