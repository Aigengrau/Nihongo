// German text: spellings that count as the same word, and how a word sounds.

export const key = (s) => String(s ?? '').normalize('NFC').replace(/ẞ/g, 'ß').replace(/’/g, "'").toLowerCase();

/** As people type on a phone without the German keys: “fuer” and “fur” for “für”, “strasse” for “Straße”. */
export const fold = (s) => key(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/([aou])e/g, '$1');
export const isGerman = (s) => /[A-Za-zÄÖÜäöüß]/.test(s);

const VOWEL = /[aeiouyäöüéèêàâ]/;
const PAIR = new Set(['aa', 'ee', 'oo', 'ie', 'ei', 'ai', 'au', 'äu', 'eu', 'ey', 'ay', 'oi']);
const ONSET = /^(?:[pbtdkgf]r|[pbkgf]l|qu|schw)$/;

/** One written word cut into its beats: ar-bei-ten, Zu-cker, Fens-ter. A compound
 *  cuts where its parts meet, which no rule can see: those carry a hint. */
export function syllables(word) {
  const s = String(word).normalize('NFC');
  const low = s.toLowerCase();
  const units = [];
  for (let i = 0; i < s.length;) {
    let n = 1;
    const v = VOWEL.test(low[i]) && !(low[i] === 'y' && VOWEL.test(low[i + 1] || ''));
    if (v) { if (low.startsWith('ion', i) && i && /[tsgln]/.test(low[i - 1]) && !/^ion[^es]/.test(low.slice(i))) n = 2; else if (PAIR.has(low.slice(i, i + 2)) && !(low.slice(i, i + 2) === 'ie' && /^r?t?[aä]t/.test(low.slice(i + 1, i + 5)))) n = 2; } else if (low.startsWith('sch', i)) n = 3;
    else if (/^(?:ch|ck|ph|th|qu|sh|rh)/.test(low.slice(i, i + 2))) n = 2;
    units.push([s.slice(i, i + n), v]);
    i += n;
  }
  const out = [];
  let onset = '';
  for (let i = 0; i < units.length; i++) {
    if (!units[i][1]) { onset += units[i][0]; continue; }
    let j = i + 1;
    while (j < units.length && !units[j][1]) j++;
    const between = units.slice(i + 1, j).map(([x]) => x);
    let keep = between.length;
    if (j < units.length && keep) keep -= keep > 1 && ONSET.test(between.slice(-2).join('').toLowerCase()) ? 2 : 1;
    out.push(onset + units[i][0] + between.slice(0, keep).join(''));
    onset = between.slice(keep).join('');
    i = j - 1;
  }
  if (onset) { if (out.length) out[out.length - 1] += onset; else out.push(onset); }
  return out;
}

const WEAK = /^(?:be|ge|er|ver|zer|ent|emp)$/;
const MURMUR = /^[^aeiouäöü]*e(?:n|r|l|m|s|t|ln|rn|nd|st|ns|rs|lt|rt)?$/;
/** Which beat is loud: the first — unless the word opens with be-, ge-, ver- … or ends like a borrowed one. */
export function stressed(syl) {
  const s = syl.map((x) => x.toLowerCase());
  const n = s.length;
  if (n < 2) return 0;
  const end = s[n - 1];
  const word = s.join('');
  if (/ier(?:en|t|te|st|ten|er|ung)$/.test(word)) return s.findIndex((x, i) => i >= n - 3 && /ie/.test(x));
  if (/(?:ion|tät|ur|ell|ös|iv|ist|ent|ant|enz|anz|ment|ei|al|ekt|ept|om|on|ik|ett|mus)$/.test(word) && !/(?:ung|heit|keit)$/.test(word) && n > 1 && /^(?:.*(?:ion|tät|ell|ös|enz|ment|ekt|ei))$/.test(end)) return n - 1;
  if (WEAK.test(s[0]) && !(n === 2 && MURMUR.test(s[1]))) return 1;
  return 0;
}

/** How it is said, in beats, the loud one in capitals: “ver-STE-hen”.
 *  `hint` is what the rules miss: "Haus-tür" for the cuts, "2" for the loud beat, or "a-b-c 1". */
export function reading(text, hint = '') {
  return String(text ?? '').split(/(\s+)/).map((word) => {
    if (/\p{L}-\p{L}/u.test(word)) return word;              // U-Bahn, T-Shirt
    const bare = word.replace(/[^A-Za-zÄÖÜäöüßéèêàâ]/g, '');
    if (!bare) return /^\s+$/.test(word) ? ' ' : '';
    const [, cuts, loud] = /^([^\d\s]*)\s*(\d*)$/.exec(hint) || [];
    const syl = cuts ? cuts.split('-') : syllables(bare);
    if (syl.length < 2) return bare;
    const at = loud ? +loud : stressed(syl);
    // ß has no everyday capital: gro-ße, but GRO-ße.
    return syl.map((x, i) => (i === at ? x.replace(/[^ß]+/g, (y) => y.toUpperCase()) : x)).join('-');
  }).join('').trim();
}

export const LETTER = 'abcdefghijklmnopqrstuvwxyzäöüß';
