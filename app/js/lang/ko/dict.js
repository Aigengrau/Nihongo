// The Korean dictionary, and the analyser that finds a word in it.
//
// Nobody lists “가셨겠어요” or “친구한테서는”: they are 가다 with three endings
// and 친구 with two particles. So whatever stands between two spaces is taken
// apart by rule — a noun and what hangs on it, or a stem and its endings — and
// of all the ways to do that the likeliest wins.
//
// Many spellings are several words (배: belly, ship, pear). Each is an entry of
// its own; the commonest goes by its spelling, the others by spelling and number
// (배², as Korean dictionaries print it), and that name is what travels from a
// tapped word to its sheet. The words around it settle which one is meant.
import { C, D, HANGUL, hasTail, tailOf, pronounce, romanize, shapes } from './text.js';
import { PARTICLE_OF, NOUNY, particles, suffixes } from './endings.js';

let data = null;
let loading = null;
/** spelling -> entry numbers, the commonest first */
let words = null;
/** a stem in one of its shapes (jamo) -> [entry number, which shape] */
let stems = null;
/** the ways to say “is” after a noun (jamo) -> [{after, how, cost}] */
let copula = null;
let taught = new Set();
let number = new Map();           // entry number -> its superscript, for all but the first of a spelling
let near = new Map();             // entry number -> how much each word around speaks for it
let numerals = new Set();
let notIs = -1;                   // 아니다

// An entry in the file: [word, part, meanings, how common 0–100, characters, how it bends, marks, how it is said, number]
const W = 0; const P = 1; const GLOSS = 2; const FQ = 3; const HAN = 4; const IRR = 5; const MISC = 6; const SAID = 7; const NUM = 8;
const add = (m, k, v) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };
export const partOf = (i) => data.pos[data.e[i][P]];
export const VERBAL = new Set(['verb', 'adjective', 'helping verb', 'helping adjective']);
const NOMINAL = new Set(['noun', 'pronoun', 'number', 'name', 'counter', 'suffix']);

export const MISC_LABEL = {
  gs: 'Busan and Gyeongsang', jl: 'Jeolla', jj: 'Jeju', cc: 'Chungcheong', nk: 'North Korea', net: 'Internet slang',
  hon: 'honorific', hum: 'humble', low: 'rude', cas: 'casual', col: 'spoken', old: 'dated',
};
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const sup = (n) => [...String(n)].map((c) => SUP[+c]).join('');

/** Verbs that are honorific as they stand: their 시 melts into the ending like the added one. */
const POLITE = /^(계시|주무시|드시|잡수시|돌아가시|편찮으시)다$/;
const OWN_POLITE = /^(드시|돌아가시)다$/;
function indexEntry(i) {
  const e = data.e[i];
  add(words, e[W], i);
  const p = partOf(i);
  if (p === 'number') numerals.add(e[W]);
  if (!VERBAL.has(p) || !e[W].endsWith('다') || e[W].includes(' ')) return;
  const s = shapes(e[W], e[IRR]);
  if (!s) return;
  for (const kind of ['c', 'n', 'e', 'l']) add(stems, D(s[kind]), [i, kind]);
  for (const a of s.a) add(stems, D(a), [i, 'a']);
  if (e[W] === '말다') add(stems, D('마'), [i, 'a']);                      // 하지 마
  if (POLITE.test(e[W])) add(stems, D(e[W].slice(0, -2)), [i, 'h']);       // 계세요, not 계셔요
  if (e[W] === '아니다' && p === 'adjective') notIs = i;
}

/** Use an already parsed dictionary (the build and the tests do). */
export function use(json) {
  data = json;
  words = new Map(); stems = new Map(); number = new Map(); numerals = new Set();
  notIs = -1;
  taught = new Set(json.t || []);
  near = new Map(Object.entries(json.near || {}).map(([i, s]) => [+i, new Map(s.split(' ').map((x) => { const at = x.lastIndexOf(':'); return [x.slice(0, at), +x.slice(at + 1)]; }))]));
  extended = null;
  for (let i = 0; i < data.e.length; i++) indexEntry(i);
  for (const l of words.values()) {
    if (l.length < 2) continue;
    l.sort((a, b) => data.e[b][FQ] - data.e[a][FQ]);
    l.slice(1).forEach((i, n) => number.set(i, data.e[i][NUM] || n + 2));
  }
  if (!copula) copula = isForms();
  applyExtras();
  resetMemo();
  return data;
}

// Endings that make no sense on “is”: nobody is-ing, no order to be a student.
const NOT_IS = /^(that …-s|plain statement|do it!|do it |in order|because of \(|I’ll|let’s|please … \(formal|I promise|suggests|as soon|don’t|not|tells|says to|\(the order|if told|I told|about to|that is about|meaning|if you want|was about|that was about|just as|when I try|if you mean|go on|\(about|even trying|do …)/;
/** Every way to write “is” with its endings: 이에요, 예요, 입니다, 였어요, 인데 … */
function isForms() {
  const m = new Map();
  const put = (text, after, how, cost) => add(m, text, { after, how, cost });
  for (const [suf, list] of suffixes()) {
    for (const [kind, how] of list) {
      if (how.length === 1 && NOT_IS.test(how[0])) continue;
      if (kind === 'a') {
        if (!suf || !(suf[0] === '\u11bb' || [D('서'), D('도'), D('야')].some((x) => suf.startsWith(x)))) continue;
        put(D('이어') + suf, 'C', how, 0);
        put(D('여') + suf, 'V', how, 0);
      } else {
        put(D('이') + suf, '', how, 0);
        // After a vowel the 이 may go: 의사다, 누굽니까.
        if (suf) put(suf, 'V', how, suf[0] >= '\u11a8' ? 3 : 2);
      }
    }
  }
  const own = {
    야: 'casual', 라: 'and; (is), so', 라서: 'because', 라고: 'says that it is', 라구: 'I said it is …', 라는: '(the fact) that it is; called', 라면: 'if it is', 라면서: 'I hear it is …, right?', 라며: 'I hear it is …, right?',
    라니: 'to think that it is', 라니까: 'I’m telling you it is', 래: 'they say it is', 란다: 'you know, it is', 랍니다: 'you know, it is', 라도: 'even if it is', 라기보다: 'rather than being', 라기보다는: 'rather than being',
    라든지: 'or, whether', 라든가: 'or, whether', 라는데: 'they say it is, and', 라던데: 'I heard it is', 로구나: 'oh, it is …!', 라면야: 'if only it is', 라네: 'they say it is', 라지만: 'though they say it is', 라지: 'they say it is, right?',
  };
  const set = (text, after, how, cost) => m.set(D(text), [{ after, how: [how], cost }]);
  for (const [t, how] of Object.entries(own)) {
    for (const [f, h] of /^(라서|라고|라구|라면서|라며|라니|라니까|래|라는데|라던데|라네|라지)$/.test(t) ? [[t, how], [`${t}요`, `${how} (polite)`]] : [[t, how]]) {
      set(`이${f}`, '', h, 0);
      set(f, 'V', h, f.length > 1 ? 1 : 2);
    }
  }
  set('이에요', 'C', 'polite', 0); set('예요', 'V', 'polite', 0); set('이예요', '', 'polite', 1); set('에요', 'V', 'polite', 1);
  return m;
}

// Regional forms the dictionary does not carry, taught by js/register.js.
let extras = [];
let extended = null;
let firstExtra = Infinity;
export function extend(list) { extras = Array.isArray(list) ? list : []; applyExtras(); }
function applyExtras() {
  if (!data || extended === extras || !extras.length) return;
  extended = extras;
  firstExtra = Math.min(firstExtra, data.e.length);
  for (const x of extras) {
    if (!x?.form || !x.gloss || !HANGUL.test(x.form)) continue;
    if ((words.get(x.form) || []).some((i) => data.e[i][GLOSS] === x.gloss)) continue;
    const p = x.pos?.[0] || 'phrase';
    let pi = data.pos.indexOf(p);
    if (pi < 0) pi = data.pos.push(p) - 1;
    data.e.push([x.form, pi, x.gloss, 40, '', '', (x.misc || []).join(' ')]);
    const i = data.e.length - 1;
    indexEntry(i);
    // The word everybody knows keeps its plain name.
    const n = words.get(x.form).length;
    if (n > 1) number.set(i, n + 1);
  }
  resetMemo();
}

export async function load(url = './data/ko/dict/common.json') {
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

// ---------------------------------------------------------------- names
export const wordOf = (i) => data.e[i][W];
export const nameOf = (i) => (number.has(i) ? `${data.e[i][W]}${sup(number.get(i))}` : data.e[i][W]);
export const isTaught = (i) => taught.has(i);
export const isNumeral = (w) => numerals.has(w);
/** The entry a name stands for: “배” or “배²”. */
export function entryNamed(name) {
  const m = /^(.+?)[⁰¹²³⁴⁵⁶⁷⁸⁹]+$/.exec(name ?? '');
  if (!m) return words?.get(name)?.[0] ?? -1;
  return words?.get(m[1])?.find((i) => nameOf(i) === name) ?? -1;
}

// ---------------------------------------------------------------- how a word is said
const isHan = (e) => !!e[HAN] && !HANGUL.test(e[HAN]);
export function saidOf(i) {
  const e = data.e[i];
  return e[SAID] || pronounce(e[W], { stem: VERBAL.has(partOf(i)) ? e[W].length - 1 : 0, han: isHan(e) });
}
/** A stretch of text that begins with entry `i` written as `form`: how the whole is said. */
export function saidWith(i, form, rest) {
  const e = i >= 0 ? data.e[i] : null;
  if (!e || !HANGUL.test(form)) return pronounce(form + rest);
  if (VERBAL.has(partOf(i))) {
    const stem = e[W].slice(0, -1);
    return pronounce(form + rest, { stem: form.startsWith(stem) ? stem.length : 0 });
  }
  if (form !== e[W]) return pronounce(form + rest);
  const said = saidOf(i);
  if (!rest) return said;
  // 문뻡 + 은: the last block keeps how it opens and gets back how it is written.
  const a = D(said.slice(-1)); const b = D(form.slice(-1));
  return said.slice(0, -1) + pronounce(C(a.slice(0, 2) + b.slice(2)) + rest);
}

// ---------------------------------------------------------------- analysis
const RARE = /old-fashioned|literary|to a child/;
const VERB_ONLY = /^(that …-s, …-ing|because of \(being busy\)|I’ll|let’s|in order to|please … \(formal\)|I promise|suggests|as soon as|don’t!|plain statement|is it …\? \(plain)/;
const PAST_MOD = 'that is …, that …-ed';
/** What an ending says on this kind of word: 간 “that went”, 큰 “that is big”. */
const says = (how, i) => how.map((h) => (h !== PAST_MOD ? h : /verb/.test(partOf(i)) ? 'that …-ed' : 'that is …'));
/** Called adjectives, but they take a verb's endings: 있는, 없는, 맛있는. */
const HAVE = /(있|없|계시)다$/;

/** Verbs that run together with the one before them: 해주세요, 가봤어요. */
const HELPERS = new Set(['주다', '보다', '버리다', '놓다', '두다', '가다', '오다', '지다', '드리다', '내다', '있다', '대다', '하다', '계시다', '봐주다', '먹다', '치우다', '가지다']);
const HELP_AFTER = { 고: new Set(['있다', '싶다', '나다', '계시다']), 지: new Set(['않다', '말다', '못하다']) };
const MAKERS = /^(하다|드리다|되다|시키다|받다|당하다|없다|있다|스럽다|롭다|답다)$/;
// Cost is how unlikely a word is, as a power of ten; 17 points of “how common” are one power.
const EVEN = 17;
/** Endings that make what looks like a noun (감자, 대기, 모음): the noun goes first. */
const AS_NOUN = new RegExp(`^(${['자', '기', '음', 'ㅁ', '지', '바', '게'].map((x) => (x === 'ㅁ' ? '\u11b7' : D(x))).join('|')})$`);
const FIRST = 8;

const SHORT_END = new Set(['진', '긴', '길', '질', 'ᆯ게', '려', '다', '을게'].map((x) => x.normalize('NFD')));
/** Endings that are another word's own letters far more often than not: 가진 is 가지다, not 가지는. */
function unlikely(rest, how, dep) {
  let c = SHORT_END.has(rest) ? 1.5 : rest.length > 2 && rest.startsWith(D('기')) ? 1.4 : 0;
  // 할 수, 갈 때: a noun that needs -(으)ㄹ before it speaks for it, anything else against.
  if (rest === '\u11af' || rest === D('을')) c += dep ? -1.2 : 0.7;
  return c;
}

const GI = D('기');
const NJI = `\u11ab${D('지')}`;     // 편지를 is a letter, not “whether … spread”
/** Stems with endings from place `from` on, pushed onto `out`. */
function verbal(d, from, out, depth = 0, dep = false) {
  const suf = suffixes();
  for (let k = d.length; k > from; k--) {
    const hits = stems.get(d.slice(from, k));
    if (!hits) continue;
    const rest = d.slice(k);
    const ends = suf.get(rest);
    for (const [i, kind] of hits) {
      const e = data.e[i];
      const p = partOf(i);
      const adj = p.endsWith('adjective') && !HAVE.test(e[W]);
      const base = FIRST - e[FQ] / EVEN + (p.startsWith('helping') ? 0.8 : 0);
      for (const [want, how] of ends || []) {
        if (want !== kind && !(want === 'v' && kind === 'e' && d[k - 1] < '\u11a8') && !(kind === 'h' && want === 'e' && /honorific/.test(how[0]))) continue;
        const last = how[how.length - 1];
        if (adj && VERB_ONLY.test(how[how.length - 1])) continue;
        out.push({ i, from, to: d.length, how: says(kind === 'h' && how[0] === 'honorific' ? how.slice(1) : how, i), cost: base + how.length * 0.35 + (RARE.test(last) ? 3 : 0) + (rest ? 0 : 0.6) + (how[0] === 'honorific' ? 0.6 : 0) + (AS_NOUN.test(rest) ? 1 : 0) + unlikely(rest, how, dep) + (rest.length > 3 && rest.startsWith(GI) && isWord(C(d.slice(from, k) + GI)) ? 0.8 : 0) + (rest.length > NJI.length && rest.startsWith(NJI) && isWord(C(d.slice(from, k) + NJI)) ? 1.5 : 0) + (k - from < 3 && d.length - from < 4 && (!rest || rest[0] >= '\u11a8') ? 0.7 : 0), verb: true, mod: /^(that |\(the fact)/.test(last) });
      }
      // What -기, -ㅁ or -는지 made a thing of takes particles: 하기에는, 했는지를.
      if (rest.length > 1) nounified(d, from, k, i, kind, base, out);
      if (depth) continue;
      // 해|주세요, 하고|있어요 written as one.
      const joined = (to, how, allowed, extra) => {
        const more = [];
        verbal(d, to, more, 1);
        for (const m of more) if (allowed.has(data.e[m.i][W])) out.push({ i, from, to, how: [how], cost: base + m.cost + extra, verb: true, mod: m.mod, then: { ...m, i: helper(m.i) } });
      };
      if (kind === 'a' && rest.length > 1 && rest[0] < '\u1160') joined(k, 'joined to the next verb', HELPERS, 0.6);
      if (kind === 'c') {
        for (const link of ['고', '지']) {
          const l = D(link);
          if (rest.startsWith(l) && rest.length > l.length && rest[l.length] < '\u1160') joined(k + l.length, link === '고' ? 'joined to the next verb' : 'not (goes with the next word)', HELP_AFTER[link], 0.3);
        }
      }
    }
  }
}
const helperMemo = new Map();
/** The helping verb of the same spelling, if there is one: 봐 주다. */
function helper(i) {
  if (!helperMemo.has(i)) helperMemo.set(i, (words.get(data.e[i][W]) || []).find((x) => partOf(x).startsWith('helping')) ?? i);
  return helperMemo.get(i);
}
function nounified(d, from, k, i, kind, base, out) {
  const suf = suffixes(); const ps = particles();
  for (let m = d.length - 1; m > k; m--) {
    if (d[m] >= '\u1160') continue;                          // only at the start of a block
    const p = ps.get(C(d.slice(m)));
    if (!p) continue;
    const head = C(d.slice(from, m));
    if ((p.after === 'C' && !hasTail(head)) || (p.after === 'V' && hasTail(head))) continue;
    if (!NOUNY.test(tailOf(head) === 'ㅁ' ? 'ㅁ' : head)) continue;
    for (const [want, how] of suf.get(d.slice(k, m)) || []) {
      if (want === kind) out.push({ i, from, to: m, how: says(how, i), cost: base + how.length * 0.35 + (/지$/.test(head) ? 4 : /기$/.test(head) ? (isWord(head) ? 3.2 : 2.2) : /(있|없|했|었|았)음$/.test(head) ? 1.5 : 4.2) + (kind === 'h' || how[0] === 'honorific' ? 0.6 : 0), verb: true, parts: p.list });
    }
  }
}

/** Taught as a noun of its own: 크기, 읽기. */
const isWord = (w) => (words.get(w) || []).some((i) => taught.has(i));
const nounCost = (i, ctx) => {
  const p = partOf(i);
  const e = data.e[i];
  let c = FIRST - e[FQ] / EVEN;
  if (p === 'counter') c += ctx.num ? -2 : ctx.mod ? -1 : e[W].length > 1 ? 0.6 : 2;
  if (p === 'name') c += 1.4;
  if (p === 'suffix') c += ctx.inside ? 0.6 : 7;
  if (p === 'number') c += ctx.num ? -0.6 : 0.4;
  if (e[W].length === 1 && p === 'noun') c += 0.8;
  if (/old/.test(e[MISC] || '')) c += 2;
  if (ctx.whole && i >= firstExtra) c -= 2;                      // a regional form, met as it stands
  if (ctx.whole && !ctx.inside && e[W].length > 1 && taught.has(i)) c -= p === 'noun' ? 0.3 : 2;      // 그래서, 제대로, 이른바: learned whole, meant whole
  return c;
};

const PRONOUNS = /^(나|너|저|[이그저]거|뭐|[여거저]기|누구|거)$/;
const SHORT_ONES = /^[거뭐저나너누]$/;
/** Everything that may hang on a noun that ends at place k: [{cost, parts | how | short}] */
function behind(d, k, head) {
  const rest = d.slice(k);
  if (!rest) return [{ cost: 0 }];
  const out = [];
  const closed = d[k - 1] >= '\u11a8';
  const fits = (after) => !after || (after === 'C' ? closed : !closed);
  if (rest[0] < '\u1160') {
    const w = C(rest);
    const p = particles().get(w);
    if (p && (fits(p.after) || (closed && tailOf(head) === 'ㄹ' && w.startsWith('로')))) out.push({ cost: 0.5 + p.list.length * 0.25 + (UNLIKELY.has(p.list[0]) && !(p.list[0] === '서' && PLACES.test(head)) ? 2 : p.list[0] === '하고' ? 1.5 : 0), parts: p.list });
  } else if (!closed) {
    if (rest === '\u11ab') out.push({ cost: PRONOUNS.test(head) ? 1.2 : 2.2, short: '는' });       // 난, 그건, 얘긴
    if (rest === '\u11af') out.push({ cost: PRONOUNS.test(head) ? 1.6 : 2.2, short: '를' });       // 날, 그걸, 얘길
  }
  for (const c of copula.get(rest) || []) {
    if (fits(c.after)) out.push({ cost: 1.3 + c.cost + c.how.length * 0.3 + (head.length === 1 && c.cost > 1 && !SHORT_ONES.test(head) ? 3 : 0), how: c.how });
  }
  // 것뿐이었다, 여기까지예요, 집에서입니다: “is” behind a particle.
  for (let m = d.length - 1; m > k + 1 && rest[0] < '\u1160'; m--) {
    const p = particles().get(C(d.slice(k, m)));
    if (!p || p.list.length > 1 || !BEFORE_IS.has(p.list[0]) || !fits(p.after)) continue;
    for (const c of copula.get(d.slice(m)) || []) if (c.after !== 'C' ? !c.after || d[m - 1] < '\u11a8' : d[m - 1] >= '\u11a8') out.push({ cost: 2.2 + c.cost + c.how.length * 0.3, parts: p.list, how: c.how });
  }
  return out;
}
/** Particles that are something else far more often. */
const UNLIKELY = new Set(['고', '이고', '여', '이여', '치고', '서', '며', '이며', '깨나', '따라', '보고', '란', '이란', '아', '든', '나마', '이나마', '대로']);
const PLACES = /^([여거저]기|어디|혼자|둘이)$/;
const BEFORE_IS = new Set(['뿐', '까지', '부터', '에서', '만', '처럼', '때문', '만큼', '대로']);
/** Shortened together with what follows: 이게 is 이것이, 내가 is 나 with 가. */
const MELTED = {
  이게: ['이거', '이'], 그게: ['그거', '이'], 저게: ['저거', '이'], 게: ['거', '이'], 내가: ['나', '가'], 네가: ['너', '가'], 제가: ['저', '가'], 내게: ['나', '에게'], 네게: ['너', '에게'], 제게: ['저', '에게'],
  누가: ['누구', '가'], 무얼: ['무엇', '을'], 이걸로: ['이거', '로'], 그걸로: ['그거', '로'], 걸로: ['거', '로'], 뭘로: ['뭐', '로'], 뭔가: ['뭔가', ''], 누군가: ['누군가', ''],
  텐데: ['터', '인데'], 텐데요: ['터', '인데'], 텐데도: ['터', '인데'], 테니: ['터', '이니'], 테니까: ['터', '이니까'], 테니까요: ['터', '이니까'], 테지만: ['터', '이지만'], 테야: ['터', '이야'],
};
const AFTER_ADVERB = /^(서|도|만|은|는|요|까지|부터|이나|나|이라도|라도)$/;

/** Nouns from place `from` on — several in a row if need be — with what hangs on the last. */
function nominal(d, ctx, out, from = 0, chain = [], cost = 0) {
  if (chain.length > 3) return;
  const inside = chain.length > 0;
  for (let k = d.length; k > from; k--) {
    if (k < d.length && d[k] >= '\u1160' && d[k] < '\u11a8') continue;         // in the middle of a block
    const w = C(d.slice(from, k));
    const l = words.get(w);
    if (!l) continue;
    const whole = k === d.length;
    const num = inside ? numerals.has(chain[chain.length - 1].w) : ctx.num;
    const tails = behind(d, k, w);
    // 지훈이는: a given name that ends in a consonant takes 이 before anything else.
    const called = !whole && d[k - 1] >= '\u11a8' && d.startsWith(D('이'), k) && d.length > k + 2 && d[k + 2] < '\u1160' ? behind(d, k + 2, `${w}이`) : [];
    for (const i of l) {
      const p = partOf(i);
      const noun = NOMINAL.has(p) || (inside && num && p === 'determiner' && /^[한두세네]$/.test(w));     // 열두 시
      if (inside && (!noun || (w.length === 1 && !['suffix', 'counter', 'number', 'determiner'].includes(p)))) continue;
      if (inside && (p === 'counter' || (p === 'number' && w.length === 1)) && !num) continue;
      const c = cost + nounCost(i, { num, mod: ctx.mod, inside, whole });
      for (const b of tails) {
        if (!noun && !whole && !(b.parts && p === 'adverb' && (AFTER_ADVERB.test(b.parts[0]) || (w === '모두' && /^[가를의]$|^에게$/.test(b.parts[0]))))) continue;
        out.push({ i, from, to: k, cost: c + b.cost, chain, parts: b.parts, is: b.how, short: b.short });
      }
      // 케빈이에요 is “is Kevin”, not Kevin's 이 with 에 and 요.
      if (p === 'name') for (const b of called) if ((b.parts && b.parts.join('') !== '에요') || b.how) out.push({ i, from, to: k + 2, cost: c + b.cost + 0.4, chain, parts: b.parts, is: b.how });
      if (whole || !noun || d[k] >= '\u1160') continue;
      const link = [...chain, { i, w, from, to: k }];
      nominal(d, ctx, out, k, link, c + 0.8);
      // 운동해요 where only 운동 is listed: a noun and 하다, or its like.
      if (p === 'pronoun' || p === 'number') continue;
      const more = [];
      verbal(d, k, more, 1);
      // 목욕했어요 is 목욕하다 where that is a word of its own.
      for (const m of more) if (MAKERS.test(data.e[m.i][W]) && !stems.has(D(C(d.slice(from, k)) + data.e[m.i][W].slice(0, -1)))) out.push({ ...m, cost: m.cost + c + (/^(하다|되다)$/.test(data.e[m.i][W]) ? 1.2 : 2.5), chain: link });
    }
  }
}

const memo = new Map();
const MEMO_MAX = 12000;
export const resetMemo = () => { memo.clear(); helperMemo.clear(); };
const LONE = new Set('은 는 이 가 을 를 도 만 의 에 와 과 로 요'.split(' '));

/** Both readings are everyday Korean: 들어서 is “heard, so” as well as “step in”. */
const EITHER = /^(들어서|나서|맞대)|라고$/;
/**
 * 놀라면 is 놀라다, not 놀다 told to somebody; 번지는 is 번지다, not 벌다 with -ㄴ지. A verb
 * of the course that is spelled out whole beats a shorter one with a long ending.
 */
function longer(text, all, ctx) {
  const size = (c) => data.e[c.i][W].length;
  const verbs = all.filter((c) => c.verb && c.i >= 0 && !c.chain?.length);
  // Spelled out: 놀라면, 마셔요 (마시-) — but 가는 is not 가늘-.
  const d = D(text);
  const whole = (c) => { const st = data.e[c.i][W].slice(0, -1); return d.startsWith(hasTail(st) ? D(st) : D(st).slice(0, -1)); };
  const best = verbs.filter((c) => taught.has(c.i) && !c.then && !c.parts && whole(c)).sort((a, b) => size(b) - size(a) || a.cost - b.cost)[0];
  if (!best || EITHER.test(text)) return;
  for (const c of verbs) {
    if (size(c) >= size(best) || (/honorific/.test(c.how?.[0] || '') && data.e[c.i][W] !== '말다')) continue;
    if (ctx.not && text.startsWith(`${data.e[c.i][W].slice(0, -1)}지`)) continue;               // 가지는 않아요
    c.cost = Math.max(c.cost, best.cost + 0.2);
  }
  // 나와요 is 나오다, sooner than “with me” made polite.
  for (const c of all) if (!c.verb && c.parts?.at(-1) === '요' && c.cost > best.cost - 1.5) c.cost = Math.max(c.cost, best.cost + 0.2);
}

/**
 * Every way to read one stretch between spaces, best first.
 * @param {string} text
 * @param {{num?:boolean, mod?:boolean, dep?:boolean, not?:boolean, unit?:boolean, bare?:boolean, around?:string[]}} ctx a number before it; a word that describes it; 수, 때 and their like behind it; 않다, 못하다 behind it; 원, 년 and their like behind it; nothing behind it that could be described; the words around it
 */
export function analyse(text, ctx = {}) {
  const key = `${text}\t${ctx.num ? 1 : 0}${ctx.mod ? 1 : 0}${ctx.dep ? 1 : 0}${ctx.not ? 1 : 0}`;
  let all = memo.get(key);
  if (!all) {
    const d = D(text);
    all = [];
    nominal(d, ctx, all);
    verbal(d, 0, all, 0, !!ctx.dep);
    const melt = MELTED[text];
    if (melt?.[1]) for (const i of words.get(melt[0]) || []) if (/pronoun|counter/.test(partOf(i))) { all.push({ i, from: 0, to: d.length, cost: 2.2, chain: [], short: melt[1] }); break; }
    // 아니다 ends the way “is” does, on a stem of its own: 아니에요, 아니라고.
    if (notIs >= 0 && text.startsWith('아니') && text.length > 2) {
      const rest = d.slice(D('아니').length);
      for (const c of [...(copula.get(D('이') + rest) || []), ...(copula.get(rest) || [])].slice(0, 1)) all.push({ i: notIs, from: 0, to: d.length, how: c.how, cost: 0.5 + c.how.length * 0.3, verb: true, mod: /^(that |\(the fact)/.test(c.how[c.how.length - 1]) });
    }
    if (all.every((c) => c.cost > 11)) {
      // A name or a word nobody listed, with a particle that is.
      for (let n = text.length - 1; n > 0; n--) {
        const head = text.slice(0, n);
        const p = particles().get(text.slice(n));
        if (!p || (p.after === 'C' && !hasTail(head)) || (p.after === 'V' && hasTail(head) && tailOf(head) !== 'ㄹ')) continue;
        if (n < 2 && LONE.has(text.slice(n))) continue;
        all.push({ i: -1, from: 0, to: D(head).length, cost: 9 + n * 0.5 - (text.length - n) * 0.3, parts: p.list });
      }
      // … or with “is”: 케빈이에요, 서울입니다.
      for (let n = text.length - 1; n > 0; n--) {
        const head = text.slice(0, n);
        const tail = hasTail(head);
        for (const c of copula.get(d.slice(D(head).length)) || []) {
          if ((c.after === 'C' && !tail) || (c.after === 'V' && tail)) continue;
          // 한창이었다, 사람들이다: a listed word is that word, and only a name nobody listed is “?”.
          const known = (words.get(head) || []).find((i) => NOMINAL.has(partOf(i)) || partOf(i) === 'adverb');
          const many = head.length > 1 && head.endsWith('들') ? (words.get(head.slice(0, -1)) || []).find((i) => NOMINAL.has(partOf(i))) : undefined;
          if (known !== undefined) all.push({ i: known, from: 0, to: D(head).length, cost: 7 + c.cost, is: c.how });
          else if (many !== undefined) all.push({ i: many, from: 0, to: D(head.slice(0, -1)).length, cost: 7.5 + c.cost, parts: ['들'], is: c.how });
          else all.push({ i: -1, from: 0, to: D(head).length, cost: 9.3 + n * 0.5 - (text.length - n) * 0.3 + c.cost, is: c.how });
        }
      }
    }
    // 드셨어요 is 드시다, a verb of its own, sooner than 들다 with a respectful 시.
    const own = all.find((c) => c.verb && !c.chain?.length && c.i >= 0 && OWN_POLITE.test(data.e[c.i][W]));
    if (own) for (const c of all) if (c !== own && c.verb && (/^honorific/.test(c.how?.[0] || '') || (/honorific/.test(c.how?.[0] || '') && data.e[own.i][W] === '드시다'))) c.cost = Math.max(c.cost, own.cost + 0.3);
    longer(text, all, ctx);
    all = all.sort((a, b) => a.cost - b.cost).slice(0, 12);
    if (memo.size >= MEMO_MAX) memo.clear();
    memo.set(key, all);
  }
  if (all.length < 2) return all;
  // 만 원 is money, not “that has rolled up”; 배우는 정말 … has no noun to describe.
  if (ctx.unit || ctx.bare) all = all.map((c) => ({ ...c, cost: c.cost + (ctx.unit && c.i >= 0 && partOf(c.i) === 'number' ? -2 : 0) + (ctx.bare && c.mod ? 1.5 : 0) })).sort((a, b) => a.cost - b.cost);
  if (!ctx.around?.length) return all;
  // Which of the words spelled alike: ask the company each one keeps.
  let moved = false;
  const again = all.map((c) => {
    const n = c.i >= 0 ? near.get(c.i) : null;
    let s = 0;
    if (n) for (const w of ctx.around) s += n.get(w) || 0;
    if (!s) return c;
    moved = true;
    return { ...c, cost: c.cost - Math.min(5, s * 0.1) };
  });
  return moved ? again.sort((a, b) => a.cost - b.cost) : all;
}

// ---------------------------------------------------------------- for the screens
function hydrate(i) {
  const e = data.e[i];
  const p = partOf(i);
  const m = e[MISC] ? e[MISC].split(' ') : [];
  const said = saidOf(i);
  return {
    idx: i,
    kanji: [nameOf(i)],
    word: p === 'suffix' ? `-${e[W]}` : p === 'prefix' ? `${e[W]}-` : e[W],
    kana: [HANGUL.test(e[W]) && said !== e[W] ? `[${said}]` : ''],
    latin: HANGUL.test(e[W]) ? romanize(said, e[W]) : '',
    han: e[HAN] || '',
    common: e[FQ] >= 45,
    senses: e[GLOSS].split('|').map((g, n) => ({ pos: n ? [] : [p], posLabels: n ? [] : [p], misc: n ? [] : m, miscLabels: n ? [] : m.map((c) => MISC_LABEL[c]).filter(Boolean), gloss: g })),
    get glosses() { return e[GLOSS].split(/\||; /); },
  };
}
export function lookupExact(surface) {
  if (!data || !surface) return [];
  const at = entryNamed(surface);
  if (at < 0) return [];
  return [at, ...words.get(data.e[at][W]).filter((i) => i !== at)].map(hydrate);
}
/** The word a stretch of text comes down to, as an entry. */
export function lookup(surface) {
  if (!data) return null;
  const at = entryNamed(surface);
  if (at >= 0) return hydrate(at);
  const b = analyse(surface)[0];
  return b && b.i >= 0 ? hydrate(b.i) : null;
}
lookup.all = lookupExact;

/** What a token for “is” is called. */
export const IS = '이다';
const TWIN = { 은: '는', 는: '은', 이: '가', 가: '이', 을: '를', 를: '을', 과: '와', 와: '과', 으로: '로', 로: '으로', 이랑: '랑', 랑: '이랑', 이나: '나', 나: '이나', 이라도: '라도', 라도: '이라도', 으로서: '로서', 로서: '으로서', 으로써: '로써', 로써: '으로써' };
/** Particles go by their spelling and a dash, so that 이 “this” and -이 stay two things. */
export const particleName = (p) => `-${p}`;

/** Something explained by what it does, not by an entry in the list. */
const small = (surface, base, word, twin, part, gloss, how = []) => ({
  surface, base, inflection: how, alternatives: [],
  entries: [{ idx: -1, kanji: [base], word, kana: [twin ? `also -${twin}` : ''], latin: '', han: '', common: true, senses: [{ pos: [part], posLabels: [part], misc: [], miscLabels: [], gloss }], glosses: [gloss] }],
});

/**
 * Full explanation of a tapped word. `base` is the word the page already
 * settled on, so the sheet never contradicts the chip it came from.
 */
export function explain(surface, base = null) {
  if (!data || !surface) return null;
  if (base?.startsWith('-') && PARTICLE_OF.has(base.slice(1))) {
    const p = base.slice(1);
    return small(surface, base, base, TWIN[p], 'particle', PARTICLE_OF.get(p));
  }
  if (base === IS) return small(surface, IS, '이다', '', 'after a noun', 'to be: is, am, are', ['is', ...((copula.get(D(surface)) || [])[0]?.how || [])]);
  const at = base ? entryNamed(base) : -1;
  if (at >= 0 && data.e[at][W] === surface) return { surface, base, inflection: [], entries: lookupExact(base), alternatives: [] };
  const all = analyse(surface);
  const mine = at >= 0 ? bentAs(surface, at, all) : all[0];
  if (!mine || mine.i < 0) return at >= 0 ? { surface, base, inflection: [], entries: lookupExact(base), alternatives: [] } : null;
  const name = nameOf(mine.i);
  const gloss = data.e[mine.i][GLOSS].split(/\||; |, /)[0].replace(/\s*\([^)]*\)/g, '');
  return {
    surface,
    base: name,
    inflection: mine.how ? [gloss, ...mine.how] : mine.short ? [gloss, PARTICLE_OF.get(mine.short)] : mine.is && at >= 0 ? [gloss, 'is', ...mine.is] : [],
    entries: lookupExact(name),
    alternatives: all.filter((c) => c.i >= 0 && c.i !== mine.i).slice(0, 3).map((c) => ({ base: nameOf(c.i), chain: [] })),
  };
}
/** How this very entry came to look like that — also cut off from what followed it (알아 of 알아보다). */
function bentAs(surface, at, all) {
  const hit = all.find((c) => c.i === at && !c.then && !c.parts && !c.chain?.length && (c.how || c.short || c.is));
  if (hit) return hit;
  if (!VERBAL.has(partOf(at))) return null;
  const d = D(surface);
  for (let k = d.length; k > 0; k--) {
    for (const [i, kind] of stems.get(d.slice(0, k)) || []) {
      if (i !== at) continue;
      const e = (suffixes().get(d.slice(k)) || []).find(([want]) => want === kind || (want === 'v' && kind === 'e'));
      if (e) return { i: at, how: says(e[1], at) };
    }
  }
  return null;
}
