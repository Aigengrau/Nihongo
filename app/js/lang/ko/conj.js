// The forms of a word, made on the spot from how its stem bends (shapes() in
// text.js). The data file only says which words are drilled: id -> [word, how it
// bends, what it is, exceptions].
//
// Verbs and describing words take endings; a noun takes particles, and which
// one depends on whether it closes with a consonant: 책이, but 학교가.
import { C, D, ending, hasTail, shapes, split, tailOf } from './text.js';

const LABELS = [
  // T1
  ['pres', 'Polite, now (-아요/어요)'], ['formal', 'Formal, now (-습니다/ㅂ니다)'], ['past', 'Past (-았어요/었어요)'], ['neg', 'Not (안 …)'],
  ['will', 'Will (-을 거예요)'], ['want', 'Want to (-고 싶어요)'], ['please', 'Please do (-으세요)'],
  ['subj', 'Subject (이/가)'], ['topic', 'Topic (은/는)'], ['obj', 'Object (을/를)'], ['is', 'It is … (이에요/예요)'], ['isnt', 'It is not … (이/가 아니에요)'],
  // T2
  ['and', 'And (-고)'], ['but', 'But (-지만)'], ['because', 'Because, so (-아서/어서)'], ['if', 'If, when (-으면)'], ['can', 'Can (-을 수 있어요)'],
  ['must', 'Must (-아야/어야 해요)'], ['now', 'In the middle of (-고 있어요)'], ['may', 'May, it is fine to (-아도/어도 돼요)'], ['dont', 'Please don’t (-지 마세요)'],
  ['shall', 'Shall we? (-을까요?)'], ['desc', 'Before a noun: that …-s, that is … (-는/은)'], ['did', 'Before a noun: that …-ed (-은)'], ['todo', 'Before a noun: to …, that will … (-을)'],
  ['hon', 'Past, about someone respected (-으셨어요)'], ['with', 'With, and (과/와)'], ['by', 'By, to (으로/로)'],
  // T3
  ['casual', 'Casual, now (-아/어)'], ['casualp', 'Casual, past (-았어/었어)'], ['since', 'Because, since (-으니까)'], ['while', 'While (-으면서)'], ['try', 'Give it a try (-아/어 보세요)'],
  ['favour', 'Please do it for me (-아/어 주세요)'], ['before', 'Before …-ing (-기 전에)'], ['after', 'After …-ing (-은 후에)'], ['seem', 'It seems (-는/은 것 같아요)'], ['plan', 'Intend to (-으려고 해요)'],
  ['though', 'Even if (-아도/어도)'], ['plain', 'Plain, as in books and diaries (-다)'], ['bg', 'And, but, so … (-는데/은데)'], ['become', 'Become, get (-아/어져요)'], ['looks', 'Looks … (-아/어 보여요)'], ['ly', '… -ly (-게)'],
  // T4
  ['soon', 'As soon as (-자마자)'], ['sothat', 'So that, until (-도록)'], ['quote', 'They say that (-다고 해요)'], ['more', 'The more …, the more (-을수록)'], ['ever', 'Have done before (-은 적이 있어요)'],
  ['used', 'Before a noun: that used to … (-던)'], ['guess', 'I guess, must be (-겠어요)'], ['notice', 'Oh, it … ! (-네요)'],
  // T5
  ['busy', 'Because of …-ing (-느라고)'], ['way', 'Just as, as soon as (-는 대로)'], ['iffact', 'If, supposing (-다면)'], ['had', 'If … had (-았더라면/었더라면)'], ['only', 'Only, nothing but (-을 뿐이에요)'],
  // T6
  ['even', 'Even though, be it … (-을지라도)'], ['letalone', 'Far from …-ing (-기는커녕)'], ['inorder', 'In order to, formal (-고자)'], ['asmuch', 'As far as one can (-는 한)'],
];
export const CONJ = Object.fromEntries(LABELS);
export const KEYS = LABELS.map(([k]) => k);
const level = (s) => s.split(' ').map((k) => [k, CONJ[k]]);
/** What each level drills. The label names the ending: choosing its shape, and the stem's, is the work. */
export const BY_LEVEL = {
  T1: level('pres formal past neg will want please subj topic obj is isnt'),
  T2: level('and but because if can must now may dont shall desc did todo hon with by'),
  T3: level('casual casualp since while try favour before after seem plan though plain bg become looks ly'),
  T4: level('soon sothat quote more ever used guess notice'),
  T5: level('busy way iffact had only'),
  T6: level('even letalone inorder asmuch'),
};

const add = (stem, ...ends) => C(ends.reduce((s, e) => s + ending(e), D(stem)));
const closed = (c) => { const t = tailOf(c); return !!t && t !== 'ㄹ'; };
/** Words for respected people already carry -시-, and it shows up as -세요. */
const HON = /(계시|주무시|드시|잡수시|돌아가시|편찮으시)$/;
/** 재미있다, 맛없다: describing words that take the verbs' -는. */
const HAVE = /[있없]$/;

function verbForms(word, s, kind, x) {
  const adj = kind === 'adjective';
  const { c, n, e, l } = s;
  const a = s.a[0];
  const f = {};
  const full = word.slice(0, -1);                                       // 살, where n is 사
  const hon = HON.test(full);
  const pres = hon ? add(full.slice(0, -1), '세') : a;
  f.pres = x.pres || `${pres}요`;
  f.formal = closed(full) ? `${full}습니다` : add(n, 'ㅂ니다');
  f.past = `${add(a, 'ㅆ')}어요`;
  f.neg = x.neg ?? (x.noun ? `${x.noun} 안 ${f.pres.slice(x.noun.length)}` : `안 ${f.pres}`);
  f.will = `${add(e, 'ㄹ')} 거예요`;
  if (!adj) { f.want = `${full}고 싶어요`; f.please = hon ? f.pres : `${e}세요`; }
  f.and = `${full}고`; f.but = `${full}지만`; f.because = `${a}서`; f.if = `${l}면`;
  if (!adj) f.can = `${add(e, 'ㄹ')} 수 있어요`;
  f.must = `${a}야 해요`;
  if (!adj) { f.now = `${full}고 있어요`; f.may = `${a}도 돼요`; f.dont = `${full}지 마세요`; f.shall = `${add(e, 'ㄹ')}까요?`; }
  const now = !adj || HAVE.test(full) ? `${n === e ? n : full}는` : add(e, 'ㄴ');
  f.desc = now;
  if (!adj) f.did = add(e, 'ㄴ');
  f.todo = add(e, 'ㄹ');
  if (!hon) f.hon = `${e}셨어요`;
  f.casual = x.pres ? x.pres.slice(0, -1) : hon ? `${full.slice(0, -1)}셔` : a; f.casualp = `${add(a, 'ㅆ')}어`;
  f.since = `${e}니까`; f.while = `${l}면서`;
  if (!adj) { f.try = `${a} 보세요`; f.favour = `${a} 주세요`; f.before = `${full}기 전에`; f.after = `${add(e, 'ㄴ')} 후에`; }
  f.seem = `${now} 것 같아요`;
  if (!adj) f.plan = `${l}려고 해요`;
  f.though = `${a}도`;
  f.plain = adj ? word : closed(full) ? `${full}는다` : add(n, 'ㄴ다');
  f.bg = `${now}데`;
  if (adj) { f.become = `${a}져요`; f.looks = `${a} 보여요`; f.ly = `${full}게`; }
  if (!adj) { f.soon = `${full}자마자`; f.sothat = `${full}도록`; }
  f.quote = `${f.plain}고 해요`;
  f.more = `${add(e, 'ㄹ')}수록`;
  if (!adj) f.ever = `${add(e, 'ㄴ')} 적이 있어요`;
  f.used = `${full}던`; f.guess = `${full}겠어요`; f.notice = `${n === e ? n : full}네요`;
  if (!adj) { f.busy = `${n === e ? n : full}느라고`; f.way = `${now} 대로`; }
  f.iffact = `${f.plain}면`; f.had = `${add(a, 'ㅆ')}더라면`; f.only = `${add(e, 'ㄹ')} 뿐이에요`;
  f.even = `${add(e, 'ㄹ')}지라도`; f.letalone = `${full}기는커녕`;
  if (!adj) { f.inorder = `${full}고자`; f.asmuch = `${now} 한`; }
  for (const k of x.no || []) delete f[k];
  return f;
}
function nounForms(w) {
  const t = hasTail(w);
  return {
    subj: `${w}${t ? '이' : '가'}`, topic: `${w}${t ? '은' : '는'}`, obj: `${w}${t ? '을' : '를'}`,
    is: `${w}${t ? '이에요' : '예요'}`, isnt: `${w}${t ? '이' : '가'} 아니에요`,
    with: `${w}${t ? '과' : '와'}`, by: `${w}${closed(w) ? '으로' : '로'}`,
  };
}
export const formsOf = (word, irr, kind, x = {}) => (kind === 'noun' ? nounForms(word) : verbForms(word, shapes(word, irr), kind, x));

const BENDS = { d: 'ㄷ changes', b: 'ㅂ changes', s: 'ㅅ drops', h: 'ㅎ drops', r: '르 doubles', R: '러 added', u: '우 drops', x: 'shrinks' };
/** @param {{[id:string]: [string, string, string, object?]}} packed */
export function decode(packed) {
  const out = {};
  for (const [id, [w, irr, kind, x]] of Object.entries(packed || {})) {
    let made;
    const name = { v: 'verb', a: 'adjective', n: 'noun' }[kind];
    out[id] = { cls: BENDS[irr] ? `${name}, ${BENDS[irr]}` : name, w, irr, kind: name, x, get forms() { return (made ||= formsOf(w, irr, name, x)); } };
  }
  return out;
}

/** Wrong answers a learner really gives: 듣어요 for 들어요, 춥어요 for 추워요, 학교이 for 학교가. */
export function decoys(answer, key, t) {
  const out = new Set();
  if (t.kind === 'noun') {
    const swap = [['이 아', '가 아'], ['이에요', '예요'], ['으로', '로'], ['이', '가'], ['은', '는'], ['을', '를'], ['과', '와']];
    const tail = answer.slice(t.w.length);
    for (const [a, b] of swap) { if (tail.startsWith(a)) { out.add(t.w + b + tail.slice(a.length)); break; } if (tail.startsWith(b)) { out.add(t.w + a + tail.slice(b.length)); break; } }
    for (const k of ['subj', 'topic', 'obj', 'with']) if (out.size < 3 && k !== key && !(key === 'is' || key === 'isnt')) out.add(t.forms[k]);
    if (key === 'is') { out.add(`${t.w} 이에요`); out.add(`${t.w}이예요`); }
    if (key === 'isnt') { out.add(`${t.w} 안 이에요`); out.add(`안 ${t.w}예요`); }
  } else {
    const [, v, last] = split(t.w.slice(-2, -1));
    const ways = [''];
    if (last === 'ㄷ') ways.push('d'); else if (last === 'ㅂ') ways.push('b'); else if (last === 'ㅅ') ways.push('s'); else if (last === 'ㅎ') ways.push('h');
    if (/르다$/.test(t.w)) ways.push('r', 'R');
    const s = shapes(t.w, t.irr);
    const other = [];
    for (const w of ways) if (w !== t.irr) other.push(shapes(t.w, w));
    // The other vowel: 먹아요, 잡어요.
    const c = s.c;
    if (last || v === 'ㅡ') { const stem = t.w.slice(0, -1); other.push({ ...s, a: [`${stem}${/[ㅏㅗ]/.test(v) ? '어' : '아'}`] }, { ...s, a: [`${stem}${/[ㅏㅗ]/.test(v) ? '아' : '어'}`] }); }
    else if (v !== 'ㅏ' && v !== 'ㅓ' && !/하다$/.test(t.w)) other.push({ ...s, a: [`${c}아`] });
    if (/하다$/.test(t.w)) other.push({ ...s, a: [`${c}아`] }, { ...s, a: [c] }, { ...s, a: [`${c}어`] });
    // ㄹ kept where it gives way: 살으세요, 살는.
    if (last === 'ㄹ') other.push({ ...s, n: `${s.l}으`, e: `${s.l}으`, l: `${s.l}으` });
    else if (last && !t.irr) other.push({ ...s, e: c, l: c });                                  // 먹세요
    else if (!last) other.push({ ...s, e: `${c}으`, l: `${c}으` });                             // 가으면
    // The other kind of word: 예쁘는, 먹은 for 먹는.
    const kinds = t.kind === 'verb' ? ['verb', 'adjective'] : ['adjective', 'verb'];
    for (const k of kinds) for (const o of k === kinds[0] ? other : [s]) if (o && out.size < 6) { const f = verbForms(t.w, o, k, { ...t.x, pres: undefined, no: [] })[key]; if (f) out.add(f); }
  }
  out.delete(answer);
  return [...out].filter((x) => typeof x === 'string' && !/[ᆨ-ᇿ]/.test(x)).slice(0, 3);
}
