// Segmenting unsegmented Japanese.
//
// Greedy longest-match is the obvious approach and it is wrong often enough to
// matter: 天気がいいので becomes 天気 / がい(害) / いの / で, because がい happens to
// be a dictionary word. Instead this scores every possible segmentation and
// takes the cheapest one overall (a shortest-path over the string), so a
// locally attractive long match loses when it forces nonsense afterwards.
import { deinflect } from './deinflect.js';

const KANJI = /[一-鿿㐀-䶿々〆ヶ]/;
const HIRA = /[぀-ゟ]/;
const KATA = /[゠-ヿー]/;
const LATIN = /[A-Za-z0-9]/;
// ー (U+30FC) is NOT punctuation: it is part of every long katakana word
// (コーヒー, スーパー). Treating it as a boundary made the scan break on it while
// charClass still called it katakana, so no segmentation could cross it and the
// whole sentence collapsed into one dead chip. ・ separates name parts and is
// likewise routinely word-internal.
const PUNCT = /[\s、。「」『』（）()！？!?…―〜~,.:;"'”“]/;
// Characters that end a token but are still worth showing on their own line.
const SEPARATOR = /・/;

// Function words. Seeing one of these is unremarkable, so they cost little.
const PARTICLES = new Set([
  'は', 'が', 'を', 'に', 'へ', 'と', 'で', 'も', 'の', 'や', 'か', 'ね', 'よ', 'な', 'さ',
  'から', 'まで', 'より', 'など', 'ほど', 'だけ', 'しか', 'でも', 'ので', 'のに', 'ため',
  'けど', 'けれど', 'たら', 'ば', 'し', 'ても', 'では', 'には', 'とは', 'って', 'という',
  'です', 'ます', 'だ', 'である', 'でしょう', 'ください',
]);

const charClass = (c) =>
  KANJI.test(c) ? 'kanji' : HIRA.test(c) ? 'hira' : KATA.test(c) ? 'kata'
  : LATIN.test(c) ? 'latin' : PUNCT.test(c) ? 'punct' : 'other';

// JMdict marks a sense "uk" when it is normally written in kana. The two
// directions need different tests:
//   kana surface  — fine if ANY sense is usually-kana (なかなか, 中々)
//   kanji surface — suspicious only if EVERY sense is usually-kana (今日は)
const anyUk = (e) =>
  !!e && Array.isArray(e.senses) && e.senses.some((s) => (s.misc || []).includes('uk'));
const allUk = (e) =>
  !!e && Array.isArray(e.senses) && e.senses.length > 0 && e.senses.every((s) => (s.misc || []).includes('uk'));
const hasKanjiForm = (e) => !!e && Array.isArray(e.kanji) && e.kanji.length > 0;

/**
 * What it costs to accept `surface` as one token. Lower is better.
 * The weights are ordinary heuristics, tuned against the sentences in
 * build/test/tok.mjs; they only ever compete against each other.
 */
const ALL_KATA = /^[゠-ヿー]+$/;
const DEMONSTRATIVE_TTE = /^[こそあど]れって$/;
const KANA_VERB_FORMS = new Set(['te-form', 'polite']);

function cost(surface, cand) {
  if (!cand) {
    // An unknown run of pure katakana is almost always a name or a loanword the
    // dictionary does not carry (マイケル, ジャクソン). Splitting it into a real
    // word plus a fragment is worse than keeping it whole, so price it cheaply.
    if (ALL_KATA.test(surface) && surface.length >= 2) return 1.6;
    // Anything else unknown is expensive, and worse the longer it runs.
    return 12 + surface.length * 2;
  }
  const { entry, chain } = cand;
  let c = 1;

  if (PARTICLES.has(surface)) c = 0.4;

  // Prefer longer words, mildly — enough to beat two short ones, not enough
  // to justify an implausible match.
  c -= Math.min(surface.length - 1, 4) * 0.28;

  // Every inflection step is an assumption; simpler analyses win ties.
  c += (chain?.length || 0) * 0.18;

  const kanaSurface = !KANJI.test(surface);

  // A word that HAS kanji and is not normally written in kana, appearing here
  // in bare kana, is usually a coincidence: がい matching 害 inside 〜がいい,
  // から matching 空. Distrust it.
  if (kanaSurface && hasKanjiForm(entry) && !anyUk(entry) && !PARTICLES.has(surface)) c += 2.6;

  // The mirror case: an entry normally written in kana (こんにちは) matched
  // against a kanji surface (今日は) is usually really two words.
  if (!kanaSurface && allUk(entry)) c += 2.6;

  if (entry && entry.common === false) c += 0.9;

  // A lone kana that is not a particle is nearly always a fragment.
  if (surface.length === 1 && kanaSurface && !PARTICLES.has(surface)) c += 1.6;
  // A kana て-form or ます-form of a real verb (やって, なって, します) otherwise
  // loses to two cheap particles — や + って, な + って, し + ます — which is
  // never what was said.
  if (kanaSurface && chain?.length === 1 && KANA_VERB_FORMS.has(chain[0])) c -= 0.45;
  // …but これって / それって / あれって / どれって are "this/that + って", not
  // te-forms of これる or それる (逸れる, "to stray").
  if (DEMONSTRATIVE_TTE.test(surface)) c += 3;

  return c;
}

/**
 * @param {string} text
 * @param {(s:string)=>any} lookup dictionary lookup, returns an entry or null
 * @param {number} maxLen longest candidate substring to consider
 * @returns {{s:string, i:number, kind:string, base?:string, chain?:string[], entry?:any}[]}
 */
// Deinflection dominates the cost and the same substrings recur constantly
// across a page of subtitles, so cache across calls. Bounded so a long reading
// session cannot grow it without limit.
const memo = new Map();
const MEMO_MAX = 20000;
function analyse(sub, lookup) {
  const hit = memo.get(sub);
  if (hit !== undefined) return hit;
  // Deinflection ranks by chain length, but the plainest reading is not always
  // the plausible one: 頑張って is listed as a kana-usually expression, which
  // the cost model rightly distrusts in kanji, while 頑張る + て is exactly what
  // was written. Score the first few analyses and keep the cheapest.
  const all = deinflect(sub, lookup);
  let r = all[0] || null;
  for (let k = 1; k < Math.min(all.length, 4); k++) if (cost(sub, all[k]) < cost(sub, r)) r = all[k];
  if (memo.size >= MEMO_MAX) memo.clear();
  memo.set(sub, r);
  return r;
}

/** Drop the cache if the dictionary is swapped for a different one. */
export const resetTokenizerCache = () => memo.clear();

export function tokenize(text, lookup, maxLen = 12) {
  const n = text.length;
  if (!n) return [];

  // best[i] = cheapest cost to cover text[0..i)
  const best = new Float64Array(n + 1).fill(Infinity);
  const from = new Int32Array(n + 1).fill(-1);
  const pick = new Array(n + 1).fill(null);
  best[0] = 0;

  for (let i = 0; i < n; i++) {
    if (best[i] === Infinity) continue;
    const cls = charClass(text[i]);

    // Punctuation and latin/number runs are their own tokens, always.
    if (cls === 'punct' || SEPARATOR.test(text[i])) {
      const c = best[i] + 0.2;
      if (c < best[i + 1]) { best[i + 1] = c; from[i + 1] = i; pick[i + 1] = { kind: 'punct' }; }
      continue;
    }
    if (cls === 'latin') {
      let j = i;
      while (j < n && charClass(text[j]) === 'latin') j++;
      const c = best[i] + 1;
      if (c < best[j]) { best[j] = c; from[j] = i; pick[j] = { kind: 'latin' }; }
      continue;
    }

    const limit = Math.min(maxLen, n - i);
    for (let len = 1; len <= limit; len++) {
      const end = i + len;
      const sub = text.slice(i, end);
      // Never span punctuation or a ・ separator, but ー is word-internal.
      if (PUNCT.test(sub) || SEPARATOR.test(sub)) break;
      const cand = analyse(sub, lookup);
      // Unknown runs are only worth considering one character at a time, plus
      // whole katakana runs (names, loanwords the dictionary will not have).
      if (!cand && len > 1) {
        const isKataRun = cls === 'kata' && charClass(text[end - 1]) === 'kata';
        if (!isKataRun) continue;
      }
      const c = best[i] + cost(sub, cand);
      if (c < best[end]) {
        best[end] = c;
        from[end] = i;
        pick[end] = cand
          ? { kind: PARTICLES.has(sub) && sub.length <= 2 ? 'particle' : 'word', cand }
          : { kind: 'unknown' };
      }
    }
  }

  // Walk the cheapest path back.
  const out = [];
  let i = n;
  while (i > 0) {
    const j = from[i];
    if (j < 0) { // no path (should not happen) — emit the rest as unknown
      out.push({ s: text.slice(0, i), i: 0, kind: 'unknown' });
      break;
    }
    const p = pick[i];
    const s = text.slice(j, i);
    out.push(
      p?.cand
        ? { s, i: j, kind: p.kind, base: p.cand.form, chain: p.cand.chain, entry: p.cand.entry }
        : { s, i: j, kind: p?.kind || 'unknown' }
    );
    i = j;
  }
  return out.reverse();
}

/**
 * Tokenize with hand-made corrections, for subtitles written by a person:
 * `breaks` are offsets where a word must end (とか|に, not と + かに "crab"),
 * and `whole` are [start, end) ranges that are one word however the scorer
 * would split them (あと, not あ + と; 淡路島, not 淡 + 路 + 島).
 */
export function splitAt(text, breaks, lookup, whole = null) {
  if (!breaks?.length && !whole?.length) return tokenize(text, lookup);
  const cuts = new Set([...(breaks || []), ...(whole || []).flat(), text.length]);
  const out = [];
  let prev = 0;
  for (const b of [...cuts].sort((x, y) => x - y)) {
    if (b <= prev) continue;
    const s = text.slice(prev, b);
    if (whole?.some(([ws, we]) => ws === prev && we === b)) {
      const d = deinflect(s, lookup)[0];
      out.push(d
        ? { s, i: prev, kind: 'word', base: d.form, chain: d.chain, entry: d.entry }
        : { s, i: prev, kind: 'word', base: s });
    } else {
      for (const t of tokenize(s, lookup)) out.push({ ...t, i: t.i + prev });
    }
    prev = b;
  }
  return out;
}
