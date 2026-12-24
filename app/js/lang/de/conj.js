// The forms of a word, what each is called, and the endings they are made with.
//
// As for Spanish, the data file keeps a word's forms as one string in the order
// of KEYS; decode() turns it back into the {cls, forms} the screens read.
export const WHO = [['ich', 'I'], ['du', 'you'], ['er', 'he, she, it'], ['wir', 'we'], ['ihr', 'you all'], ['sie', 'they, Sie']];
const tense = (t, name) => WHO.map(([id, who]) => [`${t}_${id}`, `${name} · ${who}`]);

export const LABELS = [
  ...tense('pres', 'Present'),
  ['part', 'Past participle'], ['perf', 'Perfect · he, she, it'],
  ...tense('pret', 'Written past'),
  ...tense('k2', 'Would (Konjunktiv II)'),
  ['cmd_du', 'Command · du'], ['cmd_ihr', 'Command · ihr'], ['cmd_sie', 'Command · Sie'],
  ['zu', 'With zu'], ['pass', 'Passive · it is …'], ['k1_er', 'Reported (Konjunktiv I) · he, she, it'], ['ger', '-ing form'],
  ['plural', 'Plural'], ['gen', 'Genitive (des, eines)'], ['datpl', 'Plural after mit, von, zu …'], ['dat', 'After dem, den (weak noun)'],
  ['adj_m', 'With a der-word: ein …'], ['adj_f', 'With a die-word: eine …'], ['adj_n', 'With a das-word: ein …'], ['adj_acc', 'After den, einen'],
  ['comp', 'More: comparative'], ['sup', 'Most: superlative'],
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

/** What goes on a verb's stems: P the present, V its du and er where the vowel
 *  changes (gibt), I a strong past (ging), J a mixed one (brach-te), K the
 *  Konjunktiv II (käm-e). */
export const ENDINGS = {
  P: [['', 'cmd_du'], ['e', 'pres_ich'], ['st', 'pres_du'], ['est', 'pres_du'], ['t', 'pres_er'], ['et', 'pres_er'], ['en', 'pres_wir'], ['n', 'pres_wir'],
    ['te', 'pret_ich'], ['test', 'pret_du'], ['ten', 'pret_wir'], ['tet', 'pret_ihr'], ['ete', 'pret_ich'], ['etest', 'pret_du'], ['eten', 'pret_wir'], ['etet', 'pret_ihr'],
    ['end', 'ger'], ['nd', 'ger']],
  V: [['', 'cmd_du'], ['st', 'pres_du'], ['t', 'pres_ere']],
  I: [['', 'pret_ich'], ['st', 'pret_du'], ['est', 'pret_du'], ['en', 'pret_wir'], ['n', 'pret_wir'], ['t', 'pret_ihr'], ['et', 'pret_ihr']],
  J: [['e', 'pret_ich'], ['est', 'pret_du'], ['en', 'pret_wir'], ['et', 'pret_ihr']],
  K: [['e', 'k2_ich'], ['est', 'k2_du'], ['st', 'k2_du'], ['en', 'k2_wir'], ['et', 'k2_ihr'], ['t', 'k2_ihr']],
};
/** The endings a describing word takes in front of its noun. */
export const ADJ = ['e', 'en', 'em', 'er', 'es'];

const SAYS = {
  pres_ich: 'I · present', pres_du: 'you · present', pres_er: 'he, she, it; you all · present', pres_ere: 'he, she, it · present', pres_ihr: 'you all · present', pres_wir: 'we, they, Sie · present', pres_sie: 'we, they, Sie · present',
  pret_ich: 'I; he, she, it · past', pret_er: 'I; he, she, it · past', pret_du: 'you · past', pret_wir: 'we, they, Sie · past', pret_sie: 'we, they, Sie · past', pret_ihr: 'you all · past',
  k2_ich: 'I; he, she, it · would', k2_er: 'I; he, she, it · would', k2_du: 'you · would', k2_wir: 'we, they, Sie · would', k2_sie: 'we, they, Sie · would', k2_ihr: 'you all · would',
  k1_ich: 'reported: he says that …', k1_er: 'reported: he says that …', k1_du: 'reported: he says that …', k1_wir: 'reported: he says that …', k1_ihr: 'reported: he says that …', k1_sie: 'reported: he says that …',
  cmd_du: 'command, to a friend', cmd_ihr: 'command, to several friends', part: 'done: past participle', ger: '-ing', zu: 'with zu: to …', inf: '',
  plural: 'plural', datpl: 'plural, after mit, von, zu …', gen: 'of the …', dat: 'after dem, den', acc: 'after den', comp: 'more', sup: 'most', bent: 'with its ending',
};
export const say = (code) => SAYS[code] ?? code;

// ---------------------------------------------------------------- wrong answers
const UML = { a: 'ä', o: 'ö', u: 'ü', A: 'Ä', O: 'Ö', U: 'Ü' };
/** Haus -> Häus, Frage -> Fräge; only a syllable that could change, never -ung. */
const dots = (w) => w.replace(/(?<![aeiouäöü])(aa|au|a|o|u)(?=[^aeiouäöüy]*(?:e[lrn]?)?$)(?!ng$)/i, (m) => UML[m[0]] + (/^aa$/i.test(m) ? '' : m.slice(1)));
/** Both forms are right, so neither may stand as the other's wrong answer. */
const TWO_PARTICIPLES = /(?:hauen|salzen|mahlen|spalten|winken|backen|melken|saugen|dingen|schallen)$/;
const TWO_COMPARATIVES = new Set(['gesund', 'schmal', 'blass', 'glatt', 'nass', 'krumm', 'rot', 'karg', 'bang', 'fromm']);
const TWO_PLURALS = /(?:wort|bank|mutter|general|park|lift|balkon|ballon|karton|test|clown|streik|scheck|block|kran|laden|bogen|magen|kragen|wagen|kasten|admiral|saal|flur|ort)$/i;
const TENSE = /^(pres|pret|k2)_/;

/** The mistakes a learner really makes on this very word: Hause, Hausen, Hauser
 *  for Häuser; gegeht and gegangt for gegangen; großer for größer. */
export function decoys(answer, key, t, w) {
  const f = t.forms; const it = w.w; const out = new Set();
  const put = (...l) => { for (const x of l) if (x && x !== answer) out.add(x); };
  const swapEnd = (p) => (/en$/.test(p) ? p.replace(/en$/, 't') : /e[lr]t$/.test(p) ? p.replace(/t$/, 'n') : p.replace(/e?t$/, 'en'));
  if (key === 'plural' && TWO_PLURALS.test(it)) put(it);
  else if (key === 'plural') {
    if (/e$/.test(it)) put(it, `${it}s`, `${it}r`, `${dots(it)}n`);
    else { put(`${it}e`, `${it}er`, !/[sßzx]$/.test(it) && `${it}s`, it); if (/(?:er|el)$/.test(it)) put(`${it}n`, dots(it)); else put(`${it}en`); if (dots(it) !== it) put(`${dots(it)}e`, `${dots(it)}er`); }
  } else if (key === 'datpl') put(f.plural, it, `${it}en`.replace(/een$/, 'en'), `${it}em`.replace(/eem$/, 'em'));
  else if (key === 'gen') { put(f.plural && `des ${f.plural}`, `des ${it}en`.replace(/een$/, 'en'), `der ${it}`); if (/es$/.test(answer)) put(`des ${it}`); }
  else if (key === 'dat') put(it, `${it}em`.replace(/eem$/, 'em'), `${it}s`);
  else if (key === 'cmd_du') put(f.pres_du, f.cmd_ihr, it);
  else if (key === 'cmd_ihr') put(f.pres_du, f.cmd_du, it);
  else if (key === 'cmd_sie') put(it, f.cmd_ihr && `${f.cmd_ihr} Sie`, f.cmd_du && `${f.cmd_du} Sie`);
  else if (key === 'part' || key === 'perf') {
    if (!TWO_PARTICIPLES.test(it)) put(swapEnd(answer));
    const [aux, p] = key === 'perf' ? [`${answer.split(' ')[0]} `, answer.slice(answer.indexOf(' ') + 1)] : ['', answer];
    if (/^ge/.test(p) && !/^ge/.test(it)) put(aux + p.slice(2));
    put(aux + it, f.pres_er && !f.pres_er.includes(' ') && `${aux}ge${f.pres_er}`);
  } else if (/^adj_/.test(key) && f.adj_f) { const stem = f.adj_f.replace(/e$/, ''); put(...['e', 'en', 'er', 'es', 'em'].map((e) => stem + e)); }
  else if (key === 'comp') { put(`mehr ${it}`, f.sup, f.adj_f); if (!TWO_COMPARATIVES.has(it)) put(`${it}er`); }
  else if (key === 'sup') put(f.comp, `am ${it}`, f.comp && `am ${f.comp}`);
  else if (TENSE.test(key)) { const g = TENSE.exec(key)[0]; for (const [k, v] of Object.entries(f)) if (k.startsWith(g)) put(v); }
  // "Mach!" and "Mache!" are both said, and so is "er ginge" for "er gehe".
  const list = [...out].filter((x) => !(key === 'cmd_du' && x === f.pres_ich));
  if (list.length < 3) for (const [k, v] of Object.entries(f).sort(() => 0.5 - Math.random())) {
    if (list.length >= 3) break;
    if (v && v !== answer && !list.includes(v) && !(key === 'cmd_du' && k === 'pres_ich') && !(key === 'k1_er' && /^k2_/.test(k)) && !(key === 'plural' && k === 'gen')) list.push(v);
  }
  return list.sort(() => 0.5 - Math.random()).slice(0, 3);
}
