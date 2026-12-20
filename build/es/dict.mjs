// build/cache/es/lexicon.jsonl -> the tap-any-word dictionary, and how common
// every word in it is.
//
//  · A verb's forms are boiled down to the few stems they are built on (tener:
//    ten-, teng-, tien-, tuv-, tendr-); the app's own analyser must then find
//    every form again, and any it cannot is stored whole.
//  · Frequency lists count spellings, not words (vino: wine, he came). Each
//    count is shared between the readings by how common they already look, and
//    that is repeated until it settles.
//   node build/es/dict.mjs
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { key, unaccent } from '../../app/js/lang/es/text.js';
import { ENDINGS } from '../../app/js/lang/es/conj.js';
import * as dict from '../../app/js/lang/es/dict.js';
import { CACHE, readWords } from './lib.mjs';
import { KEEP, ONLY, EXTRA, BOOST, DROP, GLOSS, FORMS, PHRASE_FIRST, PHRASE_KEEP } from './content/lexicon-fixes.mjs';

const t0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)}s]`, ...a);
const rowKey = (r) => `${r.w}|${r.p}`;

// ---------------------------------------------------------------- frequency lists
const freq = fs.readFileSync(path.join(CACHE, 'freq.tsv'), 'utf8').split('\n').map((l) => l.split('\t'));
// Subtitles and web text say different things about a word: what people say, and
// what they write. A learner needs both, so neither list may dominate.
const counts = new Map(freq.map(([w, web, sub]) => [w, Math.sqrt((+web + 0.03) * (+sub + 0.01)) * 0.6 + +web * 0.2 + +sub * 0.2]).filter(([, c]) => c > 0.05));
log(`${counts.size} spellings with a usable count`);

// ---------------------------------------------------------------- words
const drop = new Set(DROP);
const all = fs.readFileSync(path.join(CACHE, 'lexicon.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const merged = new Map();
for (const r of all) {
  if (/^The name of the Latin script letter/i.test(r.g[0]) || drop.has(r.w.toLowerCase()) || drop.has(rowKey(r))) continue;
  const old = merged.get(rowKey(r));
  if (!old) { merged.set(rowKey(r), r); continue; }
  // Two etymologies of one spelling and part: one entry, all its meanings, the living one first.
  const [a, b] = (!!old.stale - !!r.stale) > 0 ? [r, old] : [old, r];
  if (!b.stale || a.stale) a.g = [...new Set([...a.g, ...b.g])];
  a.f = [...a.f, ...b.f.filter(([f]) => !a.f.some(([x]) => x === f))];
  a.main = { ...b.main, ...a.main };
  a.n += b.n;
  if (a.gen !== b.gen && a.gen && b.gen && a.gen[0] !== b.gen[0]) a.two = true;       // el capital / la capital
  a.misc = a.misc.filter((m) => b.misc.includes(m));
  merged.set(rowKey(r), a);
}
for (const x of EXTRA) merged.set(rowKey(x), { misc: [], gen: '', main: {}, f: [], a: [], n: 8, ...(merged.get(rowKey(x)) || {}), ...x });

const taught = readWords();
const taughtKeys = new Set(taught.map(rowKey));
const dup = taught.filter((t, i) => taught.findIndex((u) => rowKey(u) === rowKey(t)) !== i);
if (dup.length) throw new Error(`taught twice: ${dup.map((d) => `${d.w}/${d.p} at ${d.at}`).join(', ')}`);

// “to get up” lives under levantar; the reflexive verb bends exactly like it.
const invented = [];
for (const t of taught) {
  if (merged.has(rowKey(t))) continue;
  const plain = t.p === 'verb' && /[aeií]rse$/.test(t.w) ? merged.get(`${t.w.slice(0, -2)}|verb`) || merged.get(`${t.w.slice(0, -2).replace('í', 'i')}|verb`) : null;
  merged.set(rowKey(t), { w: t.w, p: t.p, g: [], misc: [], gen: '', main: plain?.main || {}, f: plain?.f || [], a: [], n: 6 });
  if (!plain && t.p !== 'phrase') invented.push(rowKey(t));
}
if (invented.length) log(`${invented.length} taught words Wiktionary files elsewhere: ${invented.join(' ')}`);
for (const t of taught) {
  const r = merged.get(rowKey(t));
  const mine = t.m.join('; ');
  const said = new Set(mine.toLowerCase().match(/[a-z]{3,}/g) || []);
  // Keep the dictionary's other senses, minus the ones that say the same thing.
  r.g = [mine, ...r.g.filter((g) => !(g.toLowerCase().match(/[a-z]{3,}/g) || []).every((x) => said.has(x)))].slice(0, 5);
  r.misc = []; r.stale = undefined;
  r.lv = t.at.slice(0, 2);
}
for (const [k, g] of Object.entries(GLOSS)) {
  const r = merged.get(k);
  if (!r) { if (!k.includes(' ')) console.warn(`GLOSS: no word ${k}`); continue; }
  r.g = Array.isArray(g) ? g : [g, ...r.g.filter((x) => x !== g)].slice(0, 5);
}

// “agent noun of X”, “feminine equivalent of Y”: say what X means instead.
const POINTS = /^(?:female equivalent|feminine equivalent|feminine|augmentative|diminutive|alternative (?:form|spelling)|synonym|short for|abbreviation|clipping|ellipsis|apocopic form|superlative|plural|agent noun)(?: form| degree)? (?:of )?[“"]?([a-záéíóúüñ]+)[”"]?(?:\s*[:;,(].*)?$/i;
let solved = 0;
for (const r of merged.values()) {
  const real = r.g.filter((g) => !POINTS.test(g));
  if (real.length) { r.g = real; continue; }
  const to = r.g[0]?.match(POINTS)?.[1];
  const of = to && ['noun', 'adjective', 'verb', 'adverb', 'name'].map((p) => merged.get(`${to}|${p}`)).find((x) => x && x !== r && x.g[0] && !POINTS.test(x.g[0]));
  if (of) { r.g = [`${of.g[0]} (${to})`]; solved++; }
}

// A word nobody has written or said in either corpus helps no reader.
const uses = (r) => {
  let m = counts.get(key(r.w)) || 0;
  for (const [f] of r.f) m = Math.max(m, counts.get(f) || 0);
  return m;
};
const PHRASE_OK = (r) => (PHRASE_FIRST.test(r.w) || PHRASE_KEEP.has(r.w.toLowerCase())) && !/^Used other than/.test(r.g[0]) && r.w.split(' ').length <= 5 && !/[?!]/.test(r.g[0]) && r.w.split(' ').every((w) => (counts.get(key(w)) || 0) > 2);
const rows = [];
for (const r of merged.values()) {
  if (!r.g.length) continue;
  if (r.lv || KEEP.has(rowKey(r))) { rows.push(r); continue; }
  if (r.w.includes(' ')) { if (['adverb', 'preposition', 'conjunction', 'phrase', 'interjection', 'determiner', 'pronoun'].includes(r.p) && PHRASE_OK(r) && !r.stale && !(r.misc.includes('vul'))) rows.push(r); continue; }
  const u = uses(r);
  const bar = r.p === 'name' ? 1.6 : r.stale ? 3 : r.misc.length ? 0.35 : 0.11;
  if (u >= bar) rows.push(r);
}
log(`${all.length} entries read, ${rows.length} kept (${rows.filter((r) => r.lv).length} taught), ${solved} pointers followed`);

// ---------------------------------------------------------------- stems
const xl = [];
const xIdx = (l) => { let i = xl.indexOf(l); if (i < 0) i = xl.push(l) - 1; return i; };
const BY_CODE = {};
for (const [cls, table] of Object.entries(ENDINGS)) { BY_CODE[cls] = {}; for (const [e, c] of table) (BY_CODE[cls][c] ||= []).push(e); }
for (const r of rows) {
  r.st = [];
  // vete, vámonos, yéndose: the analyser takes these apart itself.
  if (r.p === 'verb') r.f = r.f.filter(([f, c]) => !((c.includes('ger') && !f.endsWith('ndo')) || (c.every((x) => x.startsWith('cmd')) && /(te|se|nos|ros?)$/.test(f) && /^irs?e?$/.test(r.w))));
  if (ONLY[rowKey(r)]) r.f = ONLY[rowKey(r)];
  const forced = FORMS[rowKey(r)];
  if (forced) for (const [f, c] of forced) { const at = r.f.find(([x]) => x === f); if (at) { if (!at[1].includes(c)) at[1].push(c); } else r.f.push([f, [c]]); }
  if (r.p !== 'verb' || r.w.includes(' ')) continue;
  const [base, cls] = dict.verbParts(key(r.w));
  if (!BY_CODE[cls]) continue;
  // Every (kind, stem) that would explain each form; take the one that explains most, and again.
  const left = new Map();
  for (const [f, codes] of r.f) for (const c of codes) left.set(`${f}\t${c}`, [f, c]);
  const makes = (f, c) => {
    const out = [];
    for (const [kind, table] of [['P', BY_CODE[cls]], ['F', BY_CODE.F], ['S', BY_CODE.S]]) for (const e of table[c] || []) if (f.endsWith(e) && f.length > e.length) out.push(kind + f.slice(0, f.length - e.length));
    return out;
  };
  const cover = (have) => { for (const [k, [f, c]] of left) if (makes(f, c).some((s) => have.has(s))) left.delete(k); };
  cover(new Set([`P${base}`, `F${base}${cls}`]));
  for (;;) {
    const votes = new Map();
    for (const [f, c] of left.values()) for (const s of new Set(makes(f, c))) votes.set(s, (votes.get(s) || 0) + 1);
    const [s, n] = [...votes].sort((a, b) => b[1] - a[1] || a[0].length - b[0].length)[0] || [];
    if (!s || n < 3) break;
    r.st.push(s);
    cover(new Set([s]));
  }
  const odd = new Map();
  for (const [f, c] of left.values()) { if (!odd.has(f)) odd.set(f, []); odd.get(f).push(c); }
  for (const [f, codes] of odd) r.st.push(`X${xIdx(codes.join(','))}:${f}`);
  // What the endings would make and nobody says, where it is a word of its own.
  if (!r.f.length) continue;
  const real = new Set(r.f.map(([f]) => f));
  const make = [[`P${base}`, ENDINGS[cls]], [`F${base}${cls}`, ENDINGS.F], ...r.st.filter((s) => /^[PFS]/.test(s)).map((s) => [s, s[0] === 'P' ? ENDINGS[cls] : ENDINGS[s[0]]])];
  const codesOf = new Map(r.f);
  for (const [s, table] of make) for (const [e, c] of table) {
    const f = s.slice(1) + e;
    if (!real.has(f)) { if (counts.has(f)) { real.add(f); r.st.push(`N${f}`); } continue; }
    // A form that exists, but not as what the ending says: vení is a command, never “I came”.
    const truth = codesOf.get(f);
    if (!truth || truth.includes(c) || r.st.includes(`N${f}`)) continue;
    r.st.push(`N${f}`);
    if (!r.st.some((x) => x[0] === 'X' && x.endsWith(`:${f}`))) r.st.push(`X${xIdx(truth.join(','))}:${f}`);
  }
}

// “a female given name from Latin, equivalent to English Lucy” → “a woman’s name (Lucy)”,
// and first, unless the place is what people mean by it.
const PLACES = new Set(['Florencia', 'Valencia', 'Asunción', 'Trinidad', 'Israel', 'Guadalupe', 'Lourdes', 'África', 'América', 'Roma', 'Jordán', 'Martinica']);
for (const r of rows) {
  if (r.p !== 'name') continue;
  const at = r.g.findIndex((g) => /^a (fe)?male given name/.test(g));
  if (at < 0) continue;
  const g = r.g[at];
  const said = `a ${/^a female/.test(g) ? 'wo' : ''}man’s name${/equivalent to English ([A-Z][a-z]+)/.test(g) && RegExp.$1 !== r.w ? ` (${RegExp.$1})` : ''}`;
  const rest = r.g.filter((_, n) => n !== at && !/given name|surname|^the letter/.test(r.g[n]));
  r.g = PLACES.has(r.w) ? [...rest, said] : [said, ...rest];
}

const LV = { a1: 12, a2: 7, b1: 4, b2: 2, c1: 0 };
const posList = [...new Set(rows.map((r) => r.p))];
const entry = (r) => [r.w, posList.indexOf(r.p), r.g.map((g) => g.replace(/\|/g, '/')).slice(0, 4).join('|'), r.fq ?? 20, r.gen + (r.two ? '2' : ''), r.st.join('|'), [...r.misc, ...(r.stale ? ['old'] : [])].join(' ')];
const json = () => ({ v: 1, pos: posList, x: xl, t: rows.flatMap((r, i) => (r.lv ? [i] : [])), e: rows.map(entry) });

dict.use(json());
let forms = 0; let missed = 0;
for (let i = 0; i < rows.length; i++) {
  const r = rows[i];
  for (const [f, codes] of r.f) {
    if (f === key(r.w)) continue;
    forms++;
    if (dict.analyse(f).some((c) => c.i === i)) continue;
    if (r.p === 'verb' && /[aeií]rse$/.test(r.w)) continue;
    missed++;
    r.st.push(`X${xIdx(r.p === 'verb' ? codes.join(',') : { plural: 'plural', fem: 'feminine', plural_f: 'plural, feminine' }[codes[0]] || codes[0])}:${f}`);
  }
}
log(`${forms} written forms, ${missed} follow no rule and are stored whole`);

// ---------------------------------------------------------------- how common
const twins = new Set(rows.filter((r) => r.p === 'noun' && /(dor|ero|ista)$/.test(r.w)).map((r) => r.w));
const FIXED = new Set(['preposition', 'conjunction', 'pronoun', 'particle', 'determiner', 'contraction']);
const prior = (r) => 14 + (r.lv ? LV[r.lv] + 4 : 0) + Math.min(10, Math.log2(1 + r.n) * 2.4) - (r.stale ? 14 : 0) - (r.misc.length ? 8 : 0) - (r.misc.includes('vul') ? 6 : 0)
  - (r.p === 'name' ? 7 : 0) - (r.p === 'adjective' && !r.lv && twins.has(r.w) ? 10 : 0) + (FIXED.has(r.p) ? 8 : 0) + (BOOST[rowKey(r)] || BOOST[r.w] || 0);
for (const r of rows) r.fq = Math.round(prior(r));
const J = json();
dict.use(J);
const list = [...counts].map(([w, c]) => [w, c]);
for (let round = 0; round < 6; round++) {
  const sum = new Float64Array(rows.length);
  for (const [w, c] of list) {
    // The lists are all in small letters, so a name is owed what the analyser takes off for that.
    const cand = dict.analyse(w).map((a) => (rows[a.i].p === 'name' ? { ...a, score: a.score + 40 } : a)).sort((a, b) => b.score - a.score).slice(0, 8);
    if (!cand.length) continue;
    const p = cand.map((a) => 10 ** ((a.score - cand[0].score) / 19));
    const z = p.reduce((a, b) => a + b, 0);
    cand.forEach((a, n) => { sum[a.i] += (c * p[n]) / z; });
  }
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    r.pm = sum[i];
    // log scale, 0..100: ten points is a factor of about three
    const f = sum[i] > 0 ? 30 + 20 * Math.log10(sum[i]) * 0.9 : 4;
    r.fq = r.w.includes(' ') ? 30 + (r.lv ? 10 : 0) : Math.max(1, Math.min(100, Math.round(f * 0.8 + prior(r) * 0.5)));
    J.e[i][3] = r.fq;
  }
  log(`round ${round + 1}`);
}
fs.writeFileSync(path.join(CACHE, 'dict.json'), JSON.stringify(json()));
fs.writeFileSync(path.join(CACHE, 'rows.json'), JSON.stringify(rows.map(({ f, ...r }) => r)));
const s = JSON.stringify(json());
log(`dictionary: ${rows.length} entries, ${(Buffer.byteLength(s) / 1e6).toFixed(2)} MB, ${(gzipSync(s).length / 1e6).toFixed(2)} MB gzipped`);
const t = Date.now(); dict.use(json()); log(`loads in ${Date.now() - t} ms here`);
const top = [...rows].filter((r) => !r.lv && !r.w.includes(' ') && !['name', 'contraction'].includes(r.p) && !r.misc.length).sort((a, b) => b.pm - a.pm).slice(0, +(process.argv[2] || 160));
console.log('most common words not taught:', top.map((r) => `${r.w}/${r.p.slice(0, 4)}`).join(' '));
