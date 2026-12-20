// Spanish text: spellings that count as the same word, and how a word sounds.

export const key = (s) => String(s ?? '').normalize('NFC').toLowerCase();

/** Without its accents, as people type on a phone: “manana” for “mañana”, “esta” for “está”. */
export const fold = (s) => key(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/** Only the acute goes: adding a pronoun or a plural moves it (da → dámelo, joven → jóvenes). */
export const unaccent = (s) => s.replace(/[áéíóú]/g, (c) => 'aeiou'['áéíóú'.indexOf(c)]);

export const isSpanish = (s) => /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/.test(s);

const STRONG = 'aeoáéó';
const WEAK = 'iuü';
const VOWEL = /[aeiouáéíóúü]/;
const TOGETHER = /^(?:[pbtdcgkf]r|[pbcgkf]l|tl)$/;

/** One written word cut into its syllables: pro-fe-sor, ciu-dad, pa-ís, trans-por-te. */
export function syllables(word) {
  const s = key(word);
  // Units: a vowel group that is said together, or one consonant sound.
  const units = [];
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    const n = s[i + 1] || '';
    if ((c === 'q' && n === 'u') || (c === 'g' && n === 'u' && /[eiéí]/.test(s[i + 2] || ''))) { units.push([c + n, 0]); i++; continue; }
    if ((c === 'c' && n === 'h') || (c === 'l' && n === 'l') || (c === 'r' && n === 'r')) { units.push([c + n, 0]); i++; continue; }
    const last = units[units.length - 1];
    if (c === 'y' && i === s.length - 1 && last?.[1]) { last[0] += c; continue; }   // rey, muy
    if (!VOWEL.test(c) && !(c === 'y' && s.length === 1)) { units.push([c, 0]); continue; }
    if (last?.[1]) {
      const p = last[0][last[0].length - 1];
      // Two strong vowels are two beats (te-a-tro), and so is a weak one with an accent (dí-a).
      const apart = (STRONG.includes(p) && STRONG.includes(c)) || /[íú]/.test(p) || (/[íú]/.test(c) && !WEAK.includes(p)) || p === c;
      if (!apart) { last[0] += c; continue; }
    }
    units.push([c, 1]);
  }
  const out = [];
  let onset = '';
  for (let i = 0; i < units.length; i++) {
    const [u, v] = units[i];
    if (!v) { onset += u; continue; }
    // The consonants up to the next vowel, shared between this beat and the next.
    let j = i + 1;
    while (j < units.length && !units[j][1]) j++;
    const between = units.slice(i + 1, j).map(([x]) => x);
    let keep = between.length;
    if (j < units.length && between.length) keep -= between.length >= 2 && TOGETHER.test(between.slice(-2).join('')) ? 2 : 1;
    out.push(onset + u + between.slice(0, keep).join(''));
    onset = between.slice(keep).join('');
    i = j - 1;
  }
  if (onset) { if (out.length) out[out.length - 1] += onset; else out.push(onset); }
  return out;
}

/** Which beat is the loud one. Spanish spelling always says. */
export function stressed(syl) {
  const marked = syl.findIndex((x) => /[áéíóú]/.test(x));
  if (marked >= 0) return marked;
  return /[aeiouns]$/.test(syl[syl.length - 1] || '') ? Math.max(0, syl.length - 2) : syl.length - 1;
}

/** How it is said, in beats, the loud one in capitals: “pro-fe-SOR”, “BUE-nos DÍ-as”. */
export function reading(text) {
  return String(text ?? '').split(/(\s+)/).map((word) => {
    const bare = word.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g, '');
    if (!bare) return /^\s+$/.test(word) ? ' ' : '';
    const syl = syllables(bare);
    if (syl.length < 2) return key(bare);
    const loud = new Set([stressed(syl)]);
    // rápidamente keeps the beat of rápida and adds its own.
    if (/mente$/.test(key(bare)) && syl.length > 3) loud.add(syl.length - 2);
    return syl.map((x, i) => (loud.has(i) ? x.toUpperCase() : x)).join('-');
  }).join('').trim();
}

export const LETTER = 'abcdefghijlmnñopqrstuvxyzáéíóú';
