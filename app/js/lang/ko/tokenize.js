// Cutting Korean into words. Spaces mark off stretches; inside one, a noun and
// its particles come apart (학교|에서|는), a verb keeps its endings (갔어요), and
// a helping verb written together with the one before stands alone (알아|보세요).
import { C, D, HANGUL } from './text.js';
import { analyse, isNumeral, nameOf, particleName, partOf, resetMemo, saidWith, wordOf, IS } from './dict.js';

const CUT = /([가-힣]+)|([0-9]+(?:[.,:][0-9]+)*)|([A-Za-z]+(?:[-'’][A-Za-z]+)*)|(\s+)|([^\s가-힣0-9A-Za-z]+)/g;
const NUM_WORDS = new Set('한 두 세 네 다섯 여섯 일곱 여덟 아홉 열 열한 열두 스무 서른 마흔 쉰 몇 일 이 삼 사 오 육 칠 팔 구 십 백 천 만 억 석 넉 서너 두세 한두 수십 수백 반'.split(' '));

/** Nouns that stand behind -(으)ㄹ: 할 수, 갈 때, 먹을 것. */
const NEEDS_L = /^(수|때|것|거|게|건|걸|줄|만큼|뿐|정도|적|듯|텐|테|만|지|생각|예정|필요|계획|겁|기회|시간|리|바|곳|사람|일)/;

/** Behind 일, 이, 삼 …: 만 원, 이 년. */
const UNIT = /^(원|년|월|층|호|퍼센트|킬로|미터|센티|달러|학년|인분|주년|세기|주일|대)/;
const SINO = /^[일이삼사오육칠팔구십백천만억조영]+$/;

export const resetTokenizerCache = () => resetMemo();

/** One analysis spelled out as tokens; `at` is where its stretch starts in the text. */
function spell(text, at, c) {
  const d = D(text);
  const place = (k) => C(d.slice(0, k)).length;       // from the jamo string back to the text
  const out = [];
  const push = (a, b, base, kind = 'word', e = -1) => { if (b > a) out.push({ s: text.slice(a, b), i: at + a, kind, base, e }); };
  for (const l of c.chain || []) push(place(l.from), place(l.to), nameOf(l.i), 'word', l.i);
  const a = place(c.from);
  const end = place(c.to);
  if (c.i < 0) push(a, end, text.slice(a, end), 'unknown');
  else if (c.short || (c.is && !c.parts && d[c.to] >= '\u11a8')) { push(a, text.length, nameOf(c.i), 'word', c.i); return out; }   // 난, 그건, 뭡니까
  else push(a, end, nameOf(c.i), 'word', c.i);
  if (c.then) push(end, text.length, nameOf(c.then.i), 'word', c.then.i);
  else if (c.is && c.parts) { const b = end + c.parts[0].length; push(end, b, particleName(c.parts[0]), 'particle'); push(b, text.length, IS); }
  else if (c.is) push(end, text.length, IS);
  else if (c.parts?.join('') === text.slice(end)) {
    let b = end;
    for (const p of c.parts) { push(b, b + p.length, particleName(p), 'particle'); b += p.length; }
  } else if (c.parts) push(end, text.length, particleName(c.parts[0]), 'particle');                                       // 엔, 에선
  return out;
}

/** @returns {{s:string, i:number, kind:string, base?:string, r?:string}[]} */
export function tokenize(text) {
  const runs = [...String(text ?? '').matchAll(CUT)].map((m) => ({ s: m[0], i: m.index, kind: m[1] ? 'word' : m[2] ? 'number' : m[4] ? 'space' : 'other' }));
  // A first look at every stretch by itself, so that each can ask who its neighbours are.
  const names = runs.filter((r) => r.kind === 'word').map((r) => {
    const c = analyse(r.s)[0];
    r.adv = !!c && c.i >= 0 && !c.verb && (partOf(c.i) === 'adverb' || /^(정말|진짜|제일|가장|모두|다|매우|아주)$/.test(r.s));
    return !c || c.i < 0 ? [] : [...(c.chain || []).map((l) => wordOf(l.i)), wordOf(c.i), ...(c.then ? [wordOf(c.then.i)] : [])];
  });
  const out = [];
  let n = -1; let num = false; let mod = false;
  for (const [q, r] of runs.entries()) {
    if (r.kind !== 'word') {
      out.push({ s: r.s, i: r.i, kind: 'punct' });
      if (r.kind !== 'space') { num = r.kind === 'number'; mod = false; }
      continue;
    }
    n++;
    const around = [...(names[n - 2] || []), ...(names[n - 1] || []), ...(names[n + 1] || []), ...(names[n + 2] || [])];
    const dep = runs[q + 1]?.kind === 'space' && runs[q + 2]?.kind === 'word' && NEEDS_L.test(runs[q + 2].s);
    const next = runs[q + 1]?.kind === 'space' ? runs[q + 2] : null;
    const unit = !!next && SINO.test(r.s) && UNIT.test(next.s);
    const alone = next ? !!next.adv : !!runs[q + 1] && /^[.?!]/.test(runs[q + 1].s);
    const not = !!next && /^(않|못|말|마)/.test(next.s);
    const c = analyse(r.s, { num, mod, dep, not, unit, bare: alone, around })[0];
    if (!c) out.push({ s: r.s, i: r.i, kind: 'unknown', base: r.s });
    else {
      const toks = spell(r.s, r.i, c);
      // How the stretch is said, as one: 집에서 -> 지베서.
      const said = saidWith(toks[0].e, toks[0].s, r.s.slice(toks[0].s.length));
      let p = 0;
      for (const { e, ...t } of toks) {
        const x = said.slice(p, p + t.s.length);
        p += t.s.length;
        out.push(x !== t.s && said.length === r.s.length ? { ...t, r: x } : t);
      }
    }
    const bare = !!c && !c.parts && !c.is && !c.short;
    num = bare && (NUM_WORDS.has(r.s) || (c.i >= 0 && !c.verb && isNumeral(wordOf(c.i))));
    mod = !!c?.mod || (bare && c.i >= 0 && partOf(c.i) === 'determiner');
  }
  return out;
}

/** The same, cut at the given places as well, with some stretches kept whole
 *  (the Shorts subtitles say where). */
export function splitAt(text, breaks, lookup, keep = null) {
  if (!breaks?.length && !keep?.length) return tokenize(text);
  const cuts = [...new Set([...(breaks || []), ...(keep || []).flat(), text.length])].sort((x, y) => x - y);
  const out = [];
  let from = 0;
  for (const c of cuts) {
    if (c <= from) continue;
    const s = text.slice(from, c);
    if (keep?.some(([a, b]) => a === from && b === c)) {
      const b = HANGUL.test(s) ? analyse(s)[0] : null;
      out.push({ s, i: from, kind: 'word', base: b && b.i >= 0 ? nameOf(b.i) : s });
    } else for (const t of tokenize(s)) out.push({ ...t, i: t.i + from });
    from = c;
  }
  return out;
}
