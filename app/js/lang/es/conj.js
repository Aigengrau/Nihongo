// The forms of a word, what each is called, and the endings they are made with.
//
// As for Arabic, the data file keeps a word's forms as one string in the order
// of KEYS; decode() turns it back into the {cls, forms} the screens read.
export const WHO = [['yo', 'I'], ['tu', 'you'], ['el', 'he, she, usted'], ['nos', 'we'], ['vos', 'you all (Spain)'], ['ellos', 'they, ustedes']];
export const TENSE = {
  pres: 'present', pret: 'past', impf: 'was / used to', fut: 'future', cond: 'would',
  subj: 'present subjunctive', subjp: 'past subjunctive',
};
const tense = (t, name) => WHO.map(([id, who]) => [`${t}_${id}`, `${name} · ${who}`]);

export const LABELS = [
  ...tense('pres', 'Present'),
  ...tense('pret', 'Past'),
  ...tense('impf', 'Imperfect'),
  ...tense('fut', 'Future'),
  ...tense('cond', 'Would'),
  ...tense('subj', 'Subjunctive'),
  ...tense('subjp', 'Past subjunctive'),
  ['cmd_tu', 'Command · tú'], ['cmd_usted', 'Command · usted'], ['cmd_nos', 'Let’s …'], ['cmd_vosotros', 'Command · vosotros'], ['cmd_ustedes', 'Command · ustedes'],
  ['ger', '-ing form'], ['part', 'Past participle'], ['pres_voseo', 'Present · vos (Argentina)'],
  ['fem', 'Feminine'], ['plural', 'Plural'], ['plural_f', 'Feminine plural'],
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

const who6 = (t) => WHO.map(([id]) => `${t}_${id}`);
const zip = (ends, codes) => ends.split(' ').map((e, i) => [e, codes[i]]);
const PART = ['o', 'a', 'os', 'as'];
const er = [
  ...zip('o es e emos éis en', who6('pres')), ['és', 'pres_voseo'],
  ...zip('í iste ió imos isteis ieron', who6('pret')), ...zip('ía ías ía íamos íais ían', who6('impf')),
  ...zip('a as a amos áis an', who6('subj')), ...zip('iera ieras iera iéramos ierais ieran', who6('subjp')), ...zip('iese ieses iese iésemos ieseis iesen', who6('subjp')),
  ['e', 'cmd_tu'], ['a', 'cmd_usted'], ['amos', 'cmd_nos'], ['ed', 'cmd_vosotros'], ['an', 'cmd_ustedes'], ['é', 'cmd_voseo'], ['iendo', 'ger'], ...PART.map((e) => [`id${e}`, 'part']),
];
const NOT_IR = new Set(['pres_nos', 'pres_vos', 'pres_voseo', 'cmd_vosotros', 'cmd_voseo']);
/** Endings put on a verb's stem, by the last two letters of its infinitive. */
export const ENDINGS = {
  ar: [
    ...zip('o as a amos áis an', who6('pres')), ['ás', 'pres_voseo'],
    ...zip('é aste ó amos asteis aron', who6('pret')), ...zip('aba abas aba ábamos abais aban', who6('impf')),
    ...zip('e es e emos éis en', who6('subj')), ...zip('ara aras ara áramos arais aran', who6('subjp')), ...zip('ase ases ase ásemos aseis asen', who6('subjp')),
    ['a', 'cmd_tu'], ['e', 'cmd_usted'], ['emos', 'cmd_nos'], ['ad', 'cmd_vosotros'], ['en', 'cmd_ustedes'], ['á', 'cmd_voseo'], ['ando', 'ger'], ...PART.map((e) => [`ad${e}`, 'part']),
  ],
  er,
  ir: [...er.filter(([, c]) => !NOT_IR.has(c)), ['imos', 'pres_nos'], ['ís', 'pres_vos'], ['ís', 'pres_voseo'], ['id', 'cmd_vosotros'], ['í', 'cmd_voseo']],
  /** Future and conditional go on the whole infinitive, or on what it shrinks to (tendr-). */
  F: [...zip('é ás á emos éis án', who6('fut')), ...zip('ía ías ía íamos íais ían', who6('cond'))],
  /** The strong pasts: tuve, dijo, pudieron. */
  S: [...zip('e iste o imos isteis ieron', who6('pret')), ['eron', 'pret_ellos'],
    ...zip('iera ieras iera iéramos ierais ieran', who6('subjp')), ...zip('era eras era éramos erais eran', who6('subjp')),
    ...zip('iese ieses iese iésemos ieseis iesen', who6('subjp')), ...zip('ese eses ese ésemos eseis esen', who6('subjp'))],
};

const NAME = { yo: 'I', tu: 'you', el: 'he, she', nos: 'we', vos: 'you all', ellos: 'they', voseo: 'vos' };
const TO = { tu: 'a friend', usted: 'usted', voseo: 'a friend (vos)', vosotros: 'friends', ustedes: 'several people' };
/** What a set of codes says in words: pres_el + cmd_tu -> “he, she · present”. */
export function say(codes) {
  const main = codes[0];
  if (main === 'ger') return '-ing';
  if (main === 'part') return 'done: past participle';
  const [t, who] = main.split('_');
  if (t === 'cmd') return who === 'nos' ? 'let’s …' : `command, to ${TO[who]}`;
  const same = codes.filter((c) => c.startsWith(`${t}_`)).map((c) => NAME[c.split('_')[1]]);
  // compramos: we buy, we bought.
  const also = { pres: 'pret', pret: 'pres' }[t];
  return `${[...new Set(same)].join(', ')} · ${TENSE[t]}${also && codes.includes(`${also}_${who}`) ? ` or ${TENSE[also]}` : ''}`;
}
