// The forms of a word, and what each is called.
//
// A thousand verbs times forty forms is a lot of JSON, so the file stores each
// word's forms as one string in the order of KEYS, with '' for a form the word
// does not have; decode() turns that back into the {cls, forms} the screens read.
const WHO = [['he', 'he'], ['she', 'she'], ['they', 'they'], ['you_m', 'you (m.)'], ['you_f', 'you (f.)'], ['you_pl', 'you (pl.)'], ['i', 'I'], ['we', 'we']];
const tense = (t, name) => WHO.map(([id, who]) => [`${t}_${id}`, `${name} · ${who}`]);

export const LABELS = [
  ...tense('past', 'Past'),
  ...tense('pres', 'Present'),
  ...tense('subj', 'After أَنْ / لَنْ'),
  ...tense('juss', 'After لَمْ'),
  ['imp_m', 'Command · to a man'], ['imp_f', 'Command · to a woman'], ['imp_pl', 'Command · to a group'],
  ['pass_past', 'Passive past · he'], ['pass_pres', 'Passive present · he'],
  ['act_part', 'Active participle'], ['pass_part', 'Passive participle'], ['masdar', 'Verbal noun'],
  ['fem', 'Feminine'], ['dual', 'Dual (two)'], ['plural', 'Plural'], ['plural_f', 'Feminine plural'],
  ['construct', 'Before a noun'], ['elative', 'More / most'],
];
export const KEYS = LABELS.map(([k]) => k);
export const CONJ = Object.fromEntries(LABELS);

/** @param {{[id:string]: [string, string]}} packed word id -> [class, forms joined by |] */
export function decode(packed) {
  const out = {};
  for (const [id, [cls, joined]] of Object.entries(packed || {})) {
    const forms = {};
    joined.split('|').forEach((f, i) => { if (f) forms[KEYS[i]] = f; });
    out[id] = { cls, forms };
  }
  return out;
}
