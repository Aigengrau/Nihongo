// Vowelled Arabic -> Latin letters a learner can read aloud.
//
// The scheme is the usual textbook one: macrons for long vowels, dots under the
// emphatics, sh kh gh th dh as English spells them, ʿ for ع and ʾ for hamza.
// Case endings are written only if the Arabic writes them. Checked against the
// transliteration Wiktionary editors gave 25,000 words (build/ar/test.mjs).
const C = {
  ب: 'b', ت: 't', ث: 'th', ج: 'j', ح: 'ḥ', خ: 'kh', د: 'd', ذ: 'dh', ر: 'r', ز: 'z', س: 's', ش: 'sh', ص: 'ṣ', ض: 'ḍ',
  ط: 'ṭ', ظ: 'ẓ', ع: 'ʿ', غ: 'gh', ف: 'f', ق: 'q', ك: 'k', ل: 'l', م: 'm', ن: 'n', ه: 'h', و: 'w', ي: 'y',
  ء: 'ʾ', أ: 'ʾ', إ: 'ʾ', ؤ: 'ʾ', ئ: 'ʾ', پ: 'p', چ: 'ch', ڤ: 'v', گ: 'g', ژ: 'zh',
};
const V = { 'َ': 'a', 'ِ': 'i', 'ُ': 'u', 'ً': 'an', 'ٍ': 'in', 'ٌ': 'un' };
const SUN = new Set('تثدذرزسشصضطظلن');
const isMark = (c) => /[ً-ٰٟ]/.test(c);

function cut(word) {
  const out = [];
  for (const c of word.replace(/ـ/g, '')) {
    if (isMark(c) && out.length) out[out.length - 1].m += c; else out.push({ c, m: '' });
  }
  return out;
}
const vowel = (m) => [...m].map((x) => V[x] || '').join('');

function one(word) {
  const L = cut(word);
  let s = '';
  let i = 0;
  // the article, with its ل turning into the letter after it
  const article = (at) => L[at]?.c === 'ا' && !/[ِ]/.test(L[at].m) && L[at + 1]?.c === 'ل' && !/[َُِ]/.test(L[at + 1].m)
    && L.length - at > 3 && !/ّ/.test(L[at + 1].m);
  const putArticle = (at, lead) => {
    const n = L[at + 2];
    const sun = n && SUN.has(n.c) && /ّ/.test(n.m);
    s += `${lead}${sun ? C[n.c] : 'l'}-`;
    if (sun) n.m = n.m.replace('ّ', '');
    i = at + 2;
  };
  if (article(0)) putArticle(0, 'a');
  else if (L.length > 4 && /^[وفبك]$/.test(L[0].c) && vowel(L[0].m) && article(1)) putArticle(1, `${C[L[0].c]}${vowel(L[0].m)}-`);
  for (; i < L.length; i++) {
    const { c, m } = L[i];
    const prev = L[i - 1];
    const pv = prev ? vowel(prev.m) : '';
    const v = vowel(m);
    const dbl = /ّ/.test(m);
    const dagger = /ٰ/.test(m);
    const start = s === '' || s.endsWith('-');
    if (c === 'آ') { s += start ? 'ā' : 'ʾā'; continue; }
    if (c === 'ا' || c === 'ٱ') {
      if (v && (start || i === 0)) { s += v; continue; }
      if (pv === 'a') { s = s.replace(/a$/, 'ā'); continue; }
      if (pv === 'an') continue;                                    // the alif that carries ـًا
      if (start) { s += v || 'i'; continue; }
      continue;                                                     // silent alif of وا
    }
    if (c === 'ى') { if (pv === 'a') s = s.replace(/a$/, 'ā'); else if (v) s += v; continue; }
    if (c === 'ة') { if (pv !== 'a' && !/[āa]$/.test(s)) s += 'a'; if (v) s += `t${v}`; else if (/ā$/.test(s)) s += 'h'; continue; }
    if (c === 'و' && !v && !dbl && !dagger && pv === 'u') { s = s.replace(/u$/, 'ū'); continue; }
    if (c === 'ي' && !v && !dbl && !dagger && pv === 'i') { s = s.replace(/i$/, 'ī'); continue; }
    let l = C[c] ?? c;
    if (start && /[ءأإ]/.test(c)) l = '';
    if (dbl) l += l;
    s += l + v;
    if (dagger) s = v ? s.replace(/a$/, 'ā') : `${s}ā`;
  }
  return s;
}

export const translit = (text) => text.split(/(\s+|[^؀-ۿ]+|[،؛؟])/).map((w) => (/[ء-ي]/.test(w) ? one(w) : w === '،' ? ',' : w === '؟' ? '?' : w)).join('');

/** Wiktionary's scholarly scheme, rewritten in ours. */
export const fromWiktionary = (r) => r.replace(/ḵ/g, 'kh').replace(/ḡ/g, 'gh').replace(/š/g, 'sh').replace(/ṯ/g, 'th').replace(/ḏ/g, 'dh')
  .replace(/ʔ/g, 'ʾ').replace(/ʕ/g, 'ʿ').replace(/(^|[\s-])ʾ/g, '$1');
