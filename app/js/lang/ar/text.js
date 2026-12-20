// Arabic text: the vowel marks, and the spellings that count as the same word.

// Short vowels, tanwin, shadda, sukun, dagger alif, small Quranic signs — and
// the tatweel, which only stretches a word on the page.
const MARKS = /[ً-ٰٟۖ-ۭـ]/g;

/** A word as it is normally written: without its vowel marks. */
export const strip = (s) => String(s ?? '').replace(MARKS, '').replace(/ٱ/g, 'ا');

/**
 * The spelling used to look a word up. Writers leave the hamza off an initial
 * alif all the time (احمد for أحمد), and Egyptian print writes final ي as ى;
 * a reader takes them for the same word, so the index does too.
 */
export const key = (s) => strip(s).replace(/[أإآ]/g, 'ا').replace(/ى(?=$|\s)/g, 'ي');

/** Do two vowellings agree wherever both of them say something? */
export function agrees(a, b) {
  const x = split(a);
  const y = split(b);
  if (x.length !== y.length) return false;
  // The last letter carries case, which changes with the sentence.
  for (let i = 0; i < x.length - 1; i++) {
    if (!x[i][1] || !y[i][1]) continue;
    if (norm(x[i][1]) !== norm(y[i][1])) return false;
  }
  return true;
}
const norm = (m) => [...m].filter((c) => c !== 'ْ' && c !== 'ٰ').sort().join('');
/** Letters, each with the marks written on it. */
export function split(s) {
  const out = [];
  for (const c of String(s ?? '').replace(/ـ/g, '')) {
    if (/[ً-ٰٟ]/.test(c) && out.length) out[out.length - 1][1] += c;
    else out.push([c, '']);
  }
  return out;
}

export const isArabic = (s) => /[ء-يٮ-ۓ]/.test(s);

export const LETTER = 'ابتثجحخدذرزسشصضطظعغفقكلمنهويةىأإآءؤئ';
