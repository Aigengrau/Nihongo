// build/cache/ar/lexicon.json -> the tap-any-word dictionary, and how common
// every word in it is.
//
// Two things happen here that the phone relies on:
//  · every inflected form Wiktionary lists is run through the app's own
//    analyser; a form it cannot trace back to its word is stored whole;
//  · frequency lists count spellings, not words, and an Arabic spelling without
//    vowels is often several words (كتب: he wrote, books, was written). Each
//    count is shared between the readings in proportion to how common they
//    already look, and that is repeated until it settles.
//   node build/ar/dict.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { strip, key } from '../../app/js/lang/ar/text.js';
import * as dict from '../../app/js/lang/ar/dict.js';
import { translit } from './translit.mjs';
import { readWords, CONTENT } from './lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const C = path.join(ROOT, 'build/cache/ar');
const t0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)}s]`, ...a);

const lex = JSON.parse(fs.readFileSync(path.join(C, 'lexicon.json'), 'utf8'))
  .filter((r) => {
    const a = strip(r.w).replace(/[أإآ]/g, 'ا');
    const b = strip(r.d).replace(/[أإآ]/g, 'ا');
    return a === b || a === b.replace(/^ال/, '') || `ال${a}` === b;
  });
// Words the app teaches and Wiktionary files elsewhere or not at all.
const { EXTRA, BOOST, DROP, RENAME, FORMS, LIKE, MORE, ROOTS, STEMS } = await import('./content/lexicon-fixes.mjs');
const drop = new Set(DROP);
const rows = lex.filter((r) => !drop.has(`${r.w}|${r.p}`) && !drop.has(r.w));
for (const x of EXTRA) {
  const at = rows.findIndex((r) => r.w === x.w && r.p === x.p);
  const row = { d: strip(x.w), r: translit(x.w), misc: [], root: '', fo: '', forms: {}, stems: [], all: [], n: 8, ex: [], a: [], g1: '', ...(at >= 0 ? rows[at] : {}), ...x };
  if (at >= 0) rows[at] = row; else rows.push(row);
}

for (const r of rows) { const to = RENAME[`${r.w}|${r.p}`]; if (to) { r.w = to; r.r = translit(to); } }

// The words the app teaches: what they mean is written by hand, and comes first.
const rowKey = (r) => `${r.w}|${r.p}`;
const at = new Map(rows.map((r) => [rowKey(r), r]));
const byBare = new Map();
for (const r of rows) { const k = key(r.w); if (!byBare.has(k)) byBare.set(k, []); byBare.get(k).push(r); }
const taught = readWords(/^[abc][12].*\.txt$/);
const invented = [];
for (const t of taught) {
  const same = byBare.get(key(t.w)) || [];
  let r = at.get(rowKey(t)) || same.find((x) => x.w === t.w)
    // Wiktionary sometimes leaves a vowel out (جاهِز); the same word, then.
    || same.find((x) => x.p === t.p && t.w.length > x.w.length && [...x.w].every((c) => t.w.includes(c)) && strip(x.w) === strip(t.w) && x.w.replace(/[\u064B-\u0652]/g, '').length === strip(x.w).length && subseq(x.w, t.w));
  if (t.p === 'phrase') { r = same.find((x) => x.w.includes(' ')) || r; if (r) r.p = 'phrase'; }
  if (!r) {
    r = { w: t.w, d: strip(t.w), r: translit(t.w), p: t.p, g: [], misc: [], root: '', fo: '', forms: {}, stems: [], all: [], n: 8, ex: [], a: [], g1: '' };
    rows.push(r); invented.push(`${t.w}/${t.p}`);
  }
  if (r.w !== t.w) { r.w = t.w; r.r = translit(t.w); }
  r.p = t.p;
  const mine = t.m.join('; ');
  const words = new Set(mine.toLowerCase().match(/[a-z]{3,}/g) || []);
  // Keep the dictionary's other senses, minus the ones that say the same thing.
  r.g = [mine, ...r.g.filter((g) => !(g.toLowerCase().match(/[a-z]{3,}/g) || []).every((x) => words.has(x)))].slice(0, 5);
  r.misc = []; r.stale = r.dia = undefined;
  r.lv = t.at.slice(0, 2);
}
for (const { w, root, pl } of MORE) {
  const r = rows.find((x) => x.w === w);
  if (!r) { console.warn(`MORE: no word ${w}`); continue; }
  if (root && !r.root) r.root = root;
  if (pl && !r.forms.plural) { r.forms.plural = pl; r.stems.push(`L${pl}`); }
}
for (const line of fs.readFileSync(path.join(CONTENT, 'word-roots.txt'), 'utf8').split(/\r?\n/)) {
  if (!line || line.startsWith('#')) continue;
  const at = line.indexOf(' ');
  const root = [...line.slice(0, at)].join(' ');
  for (const w of line.slice(at + 1).split(' | ')) for (const r of rows) if (r.w === w && !r.root && r.lv) r.root = root;
}
for (const [k, add] of Object.entries(STEMS)) {
  const [w] = k.normalize('NFC').split('|');
  const r = rows.find((x) => rowKey(x) === k.normalize('NFC')) || rows.find((x) => x.w === w);
  if (!r) console.warn(`STEMS: no word ${k}`); else r.stems.push(...add.filter((s) => !r.stems.includes(s)));
}
for (const r of rows) if (r.lv && ROOTS[r.w] !== undefined) r.root = ROOTS[r.w];
for (const [w, [model, ...swaps]] of Object.entries(LIKE)) {
  const m = rows.find((x) => x.w === model && x.p === 'verb');
  const r = rows.find((x) => x.w === w && x.p === 'verb');
  if (!m?.all.length || !r) { console.warn(`LIKE: ${w} after ${model}: ${m ? 'no table' : 'no model'}`); continue; }
  const turn = (s) => {
    for (let i = 0; i < swaps.length; i += 2) {
      const [a, b] = [swaps[i], swaps[i + 1]];
      if (a.length === b.length && !/[\u064B-\u0652]/.test(a)) s = [...s].map((c) => { const at = a.indexOf(c); return at >= 0 ? b[at] : c; }).join('');
    }
    return s;
  };
  if (turn(model) !== w) { console.warn(`LIKE: ${model} turns into ${turn(model)}, not ${w}`); continue; }
  r.forms = Object.fromEntries(Object.entries(m.forms).map(([k, f]) => [k, turn(f)]));
  r.stems = m.stems.filter((s) => s[0] !== 'X').map((s) => s[0] + turn(s.slice(1)));
  r.all = m.all.map(([f, l]) => [turn(f), l]);
  r.fo = m.fo;
}
function subseq(a, b) { let i = 0; for (const c of b) if (c === a[i]) i++; return i === a.length; }
if (invented.length) log(`${invented.length} taught words are not in Wiktionary: ${invented.join(' ')}`);

// A phrasebook's whole sentences are better read word by word: “do you speak
// English?” is a verb and a noun worth knowing. Slogans are nobody's vocabulary.
const SENTENCE = /\?$|^I (am|have|don't)\b|free Palestine|support for a Palest|workers of the world|Islamic te|how are you|What is this/i;
const taughtPhrases = new Set(rows.filter((r) => r.lv && r.w.includes(' ')).map((r) => key(r.w)));
for (let i = rows.length - 1; i >= 0; i--) {
  const r = rows[i];
  if (r.lv || !r.w.includes(' ')) continue;
  if (taughtPhrases.has(key(r.w))) { rows.splice(i, 1); continue; }
  if ((r.p === 'phrase' && r.g.some((g) => SENTENCE.test(g))) || /^يوم ال/.test(strip(r.w))) rows.splice(i, 1);
}

// “verbal noun of نَظَّمَ” tells a learner nothing. Say what the word it points to means.
const POINTS = /^(elative degree|verbal noun|instance noun|passive participle|active participle) of ([\u0621-\u0671]+)/;
const SAYS = { 'elative degree': 'more / most', 'verbal noun': 'the act of it', 'instance noun': 'one act of it', 'passive participle': 'that is …ed', 'active participle': 'one who does' };
const isPointer = (g) => POINTS.test(g) || /^elative degree of/.test(g);
const byWord = new Map();
for (const r of rows) byWord.set(r.w, [...(byWord.get(r.w) || []), r]);
let resolved = 0;
for (const r of rows) {
  r.g = r.g.map((g) => g.replace(/^a transliteration of the .*?(?:given name|surname|name)s? ([A-Z][\w'’-]+).*$/, '$1 (a name)'));
  if (!isPointer(r.g[0] || '')) continue;
  const real = r.g.filter((g) => !isPointer(g));
  if (real.length) { r.g = real; resolved++; continue; }
  const [, what, w] = r.g[0].match(POINTS) || [];
  const of = (byWord.get(w) || []).filter((x) => x !== r && x.g[0] && !isPointer(x.g[0]) && (what === 'elative degree' ? x.p === 'adjective' : x.p === 'verb'));
  const to = of.sort((a, b) => !!b.lv - !!a.lv)[0];
  if (to) { r.g = [`${to.g[0].replace(/[\s:]+$/, '')} (${SAYS[what]})`]; resolved++; }
}
log(`${resolved} entries that only pointed to another word now say what they mean`);

const posList = [...new Set(rows.map((r) => r.p))];
const xl = [];
const LV = { a1: 14, a2: 8, b1: 5, b2: 3, c1: 0 };
const xIdx = (l) => { let i = xl.indexOf(l); if (i < 0) i = xl.push(l) - 1; return i; };
const entry = (r) => [
  r.w, r.r && r.r.length > 1 ? r.r : translit(r.w), posList.indexOf(r.p), r.g.map((g) => g.replace(/\|/g, '/')).slice(0, 5).join('|'), r.root, r.fq ?? 20,
  r.stems.filter((s) => s[0] !== 'E').join('|'), r.misc.join(' '),
];
xIdx('');
for (const [k, list] of Object.entries(FORMS)) {
  const r = rows.find((x) => rowKey(x) === k);
  if (!r) throw new Error(`no such word: ${k}`);
  for (const [f, label] of list) r.stems.push(`X${xIdx(`+ ${label}`)}:${f}`);
}
const json = () => ({ v: 1, pos: posList, x: xl, t: rows.flatMap((r, i) => (r.lv || r.lead ? [i] : [])), e: rows.map(entry) });

dict.use(json());
let forms = 0; let missed = 0;
for (let i = 0; i < rows.length; i++) {
  const r = rows[i];
  const seen = new Set([key(r.w)]);
  for (const [f, label] of r.all) {
    const k = key(f);
    if (seen.has(k)) continue;
    seen.add(k);
    forms++;
    if (!dict.analyse(strip(f)).some((c) => c.i === i)) { missed++; r.stems.push(`X${xIdx(label)}:${f}`); }
  }
}
log(`${rows.length} words, ${forms} written forms, ${missed} follow no rule and are stored whole`);

// ---------------------------------------------------------------- frequency
const freq = fs.readFileSync(path.join(ROOT, 'build/cache/raw/ar/freq.tsv'), 'utf8').split('\n').map((l) => l.split('\t'))
  .filter((l) => l.length === 3 && /^[ء-ي]+$/.test(l[0]));
// Subtitles and web text say different things about a word: what people say, and
// what they write. A learner needs both, so neither list may dominate.
const counts = freq.map(([w, web, sub]) => [w, Math.sqrt((+web + 0.05) * (+sub + 0.02)) * 0.6 + (+web * 0.2 + +sub * 0.2)]).filter(([, c]) => c > 0.04);
log(`${counts.length} spellings with a usable count`);

const prior = (r) => 14 + (r.lv ? LV[r.lv] : 0) + Math.min(10, Math.log2(1 + r.n) * 2.4) + (r.a?.length ? 2 : 0) - (r.stale ? 14 : 0) - (r.dia ? 12 : 0)
  - (r.p === 'name' ? 7 : 0) + (['preposition', 'conjunction', 'pronoun', 'particle', 'determiner'].includes(r.p) ? 8 : 0);
for (const r of rows) r.fq = Math.round(prior(r));
let J = json();
dict.use(J);
for (let round = 0; round < 4; round++) {
  const sum = new Float64Array(rows.length);
  for (const [w, c] of counts) {
    const all = dict.analyse(w).slice(0, 8);
    if (!all.length) continue;
    const top = all[0].score;
    const p = all.map((a) => 10 ** ((a.score - top) / 7));
    const z = p.reduce((a, b) => a + b, 0);
    all.forEach((a, n) => { sum[a.i] += (c * p[n]) / z; });
  }
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    r.pm = sum[i];
    // log scale, 0..100: ten points is a factor of about three
    const f = sum[i] > 0 ? 34 + 10 * Math.log10(sum[i]) * 2 : 4;
    r.fq = Math.max(1, Math.min(100, Math.round(f + prior(r) * 0.25 - 4 + (r.lv ? LV[r.lv] : 0) + (BOOST[r.w] || BOOST[`${r.w}|${r.p}`] || 0))));
    J.e[i][5] = r.fq;
  }
  log(`round ${round + 1}`);
}
fs.writeFileSync(path.join(C, 'dict.json'), JSON.stringify(json()));
fs.writeFileSync(path.join(C, 'rows.json'), JSON.stringify(rows.map(({ all, ...r }) => r)));
const s = JSON.stringify(json());
const { gzipSync } = await import('node:zlib');
log(`dictionary ${(s.length / 1e6).toFixed(2)} M characters, ${(Buffer.byteLength(s) / 1e6).toFixed(2)} MB, ${(gzipSync(s).length / 1e6).toFixed(2)} MB gzipped`);
const t = Date.now(); dict.use(json()); log(`loads in ${Date.now() - t} ms here`);
for (const x of ['وبكتابهم', 'للمدرسة', 'سيكتبونها', 'قلت', 'أصدقائي', 'يحبها', 'بيتنا', 'كتب', 'الطالبات', 'لم', 'مستشفاهم', 'رأيته', 'تتكلمين', 'علمي', 'والدي', 'ذهبوا', 'اللغة', 'للغة']) {
  const e = dict.explain(x);
  console.log(x, '→', e?.base, '|', e?.inflection.join(' + '), '|', e?.alternatives.map((a) => a.base).join(' '));
}
const top = [...rows].sort((a, b) => b.fq - a.fq || b.pm - a.pm);

