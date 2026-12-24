// build/cache/de/lexicon.jsonl -> the tap-any-word dictionary, and how common
// every word in it is.
//
//  · A verb is boiled down to its principal parts (gib-, ging-, gegangen), a noun
//    to how its plural is made, an adjective to nothing at all; the app's own
//    analyser must then find every form again, and any it cannot is stored whole.
//  · Frequency lists count spellings, not words (sein: to be, his). Each count is
//    shared between the readings by how common they already look, and that is
//    repeated until it settles.
//   node build/de/dict.mjs
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { key, syllables, stressed } from '../../app/js/lang/de/text.js';
import { ENDINGS } from '../../app/js/lang/de/conj.js';
import * as dict from '../../app/js/lang/de/dict.js';
import { CACHE, readWords } from './lib.mjs';
import { KEEP, EXTRA, BOOST, DROP, GLOSS, LISTED, BASE, NOUN, PHRASE_KEEP, SAID } from './content/lexicon-fixes.mjs';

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
  if (/^(The name of the|the letter|letter of the)/i.test(r.g[0]) || drop.has(r.w) || drop.has(rowKey(r))) continue;
  const old = merged.get(rowKey(r));
  if (!old) { merged.set(rowKey(r), r); continue; }
  // Two etymologies of one spelling and part: one entry, all its meanings, the living one first.
  const [a, b] = (!!old.stale - !!r.stale) > 0 ? [r, old] : [old, r];
  if (!b.stale || a.stale) a.g = [...new Set([...a.g, ...b.g])];
  a.f = [...a.f, ...b.f.filter(([f]) => !a.f.some(([x]) => x === f))];
  a.main = { ...b.main, ...a.main };
  a.n += b.n;
  if (!b.stale && b.gen && a.gen && ![...b.gen].every((g) => a.gen.includes(g))) a.gen += b.gen;       // der See, die See
  a.gen ||= b.gen; a.sep ||= b.sep; a.aux ||= b.aux; a.a = [...a.a, ...b.a];
  a.misc = a.misc.filter((m) => b.misc.includes(m));
  merged.set(rowKey(r), a);
}
for (const x of EXTRA) merged.set(rowKey(x), { misc: [], gen: '', main: {}, f: [], a: [], n: 8, ...(merged.get(rowKey(x)) || {}), stale: undefined, ...x });

const taught = readWords();
const seenKeys = new Set();
const dup = taught.filter((t) => seenKeys.has(rowKey(t)) || !seenKeys.add(rowKey(t)));
if (dup.length) throw new Error(`taught twice: ${dup.map((d) => `${d.w}/${d.p} at ${d.at}`).join(', ')}`);

const blank = { g: [], misc: [], gen: '', main: {}, f: [], a: [], n: 6 };
const invented = [];
const plainOf = new Set();
for (const t of taught) {
  const self = t.p === 'verb' && /^sich (\S+)$/.exec(t.w);
  if (self) { plainOf.add(`${self[1]}|verb`); if (!merged.has(`${self[1]}|verb`)) invented.push(rowKey(t)); }
  if (merged.has(rowKey(t))) continue;
  const plain = self && merged.get(`${self[1]}|verb`);
  merged.set(rowKey(t), { ...blank, w: t.w, p: t.p, main: plain?.main || {}, aux: plain ? 'haben' : undefined, sep2: plain?.sep, ipa: plain?.ipa });
  if (rowKey(t) === 'voranbringen|verb') { const b = merged.get('bringen|verb'); const v = merged.get(rowKey(t)); v.sep = 'voran'; v.aux = 'haben'; v.main = Object.fromEntries(Object.entries(b.main).map(([c, f]) => [c, c === 'part' || c === 'ger' ? `voran${f}` : `${f} voran`])); v.main.zu = 'voranzubringen'; }
  if (!plain && t.p !== 'phrase') invented.push(rowKey(t));
}
if (invented.length) log(`${invented.length} taught words Wiktionary files elsewhere: ${invented.join(' · ')}`);
for (const t of taught) {
  const r = merged.get(rowKey(t));
  const mine = t.m.join('; ');
  const said = new Set(mine.toLowerCase().match(/[a-z]{3,}/g) || []);
  // Keep the dictionary's other senses, minus the ones that say the same thing.
  r.g = [mine, ...r.g.filter((g) => !(g.toLowerCase().match(/[a-z]{3,}/g) || []).every((x) => said.has(x)))].slice(0, 4);
  r.misc = []; r.stale = undefined;
  r.lv = t.at.slice(0, 2);
  // Taught without sich too? Then the bare verb says what it means with it.
  if (/^sich /.test(t.w)) { const p = merged.get(`${t.w.slice(5)}|verb`); if (p && !p.lv && !p.g.includes(`(sich ${p.w}) ${mine}`)) p.g = [...p.g.slice(0, 2), `(sich ${p.w}) ${mine}`]; }
}
for (const [k, g] of Object.entries(GLOSS)) {
  const r = merged.get(k);
  if (!r) { console.warn(`GLOSS: no word ${k}`); continue; }
  r.g = Array.isArray(g) ? g : [g, ...r.g.filter((x) => x !== g)].slice(0, 4);
}
for (const [k, [gen, pl]] of Object.entries(NOUN)) { const r = merged.get(k); if (!r) { console.warn(`NOUN: no word ${k}`); continue; } r.gen = gen; if (pl !== undefined) { r.main.plural = pl; r.f = r.f.filter(([, c]) => !c.includes('plural')); } }

// “female equivalent of Lehrer: female teacher” -> “female teacher”; “synonym of X” -> what X means.
const POINTS = /^(?:(?:fe)?male equivalent|feminine|augmentative|diminutive|alternative (?:form|spelling)|synonym|short for|abbreviation|clipping|ellipsis|superlative|comparative|gerund|agent noun|verbal noun|nominalization|present participle|past participle)(?: form| degree)? (?:of )?[“"]?([A-Za-zäöüßÄÖÜ-]+)[”"]?(.*)$/i;
let solved = 0;
for (const r of merged.values()) {
  r.g = r.g.map((g) => {
    const m = POINTS.exec(g);
    if (!m) return g;
    const own = /^[:;,]?\s*(?:\(“([^”]+)”\)|:\s*(.+)|[,;]\s*(.+))$/.exec(m[2].trim());
    const fem = /^female/i.test(g);
    const said = own?.[1] || own?.[2] || own?.[3];
    if (said) { solved++; return `${said}${fem && !/female|woman|lady|girl/.test(said) ? ' (a woman)' : ''}`; }
    const of = ['noun', 'adjective', 'verb', 'adverb', 'name'].map((p) => merged.get(`${m[1]}|${p}`)).find((x) => x && x !== r && x.g[0] && !POINTS.test(x.g[0]));
    if (!of) return g;
    solved++;
    return `${of.g[0]} (${fem ? 'a woman' : m[1]})`;
  });
}

// A word nobody has written or said in either corpus helps no reader.
const uses = (r) => {
  let m = counts.get(key(r.w)) || 0;
  for (const [f] of r.f) m = Math.max(m, counts.get(key(f)) || 0);
  return m;
};
const rows = [];
const phrases = new Set([...PHRASE_KEEP]);
for (const r of merged.values()) {
  if (!r.g.length) continue;
  if (r.lv || KEEP.has(rowKey(r)) || plainOf.has(rowKey(r)) || EXTRA.some((x) => rowKey(x) === rowKey(r))) { rows.push(r); continue; }
  if (r.w.includes(' ')) { if (phrases.has(r.w) && !rows.some((x) => x.w === r.w)) rows.push(r); continue; }
  const u = uses(r);
  const bar = r.p === 'name' ? 1.6 : r.stale ? 3 : r.misc.length ? 0.3 : 0.1;
  if (u >= bar) rows.push(r);
}
log(`${all.length} entries read, ${rows.length} kept (${rows.filter((r) => r.lv).length} taught), ${solved} pointers followed`);

// ---- every separable verb needs the plain one it is built on
const have = new Map(rows.map((r) => [rowKey(r), r]));
let hidden = 0;
for (const r of [...rows]) {
  if (r.p !== 'verb' || !r.sep || r.w.includes(' ') || !key(r.w).startsWith(key(r.sep))) { if (!r.w.includes(' ')) r.sep = undefined; continue; }
  const b = r.w.slice(r.sep.length);
  if (have.has(`${b}|verb`)) continue;
  let base = merged.get(`${b}|verb`);
  if (!base || !base.main.pres_er) {
    const cut = (f) => (f.endsWith(` ${r.sep}`) ? f.slice(0, -r.sep.length - 1) : key(f).startsWith(key(r.sep)) ? f.slice(r.sep.length) : f);
    const main = Object.fromEntries(Object.entries(r.main).filter(([c]) => c !== 'zu').map(([c, f]) => [c, cut(f)]));
    base = { ...blank, w: b, p: 'verb', g: [`only with a front piece: ${r.w}`], main, f: Object.entries(main).map(([c, f]) => [f, [c]]), n: 0, bare: 1 };
  }
  have.set(`${b}|verb`, base); rows.push(base); hidden++;
}
log(`${hidden} plain verbs added under separable ones`);

// ---------------------------------------------------------------- stems
const xl = [];
const xIdx = (l) => { let i = xl.indexOf(l); if (i < 0) i = xl.push(l) - 1; return i; };
const plural = (w, pl) => {
  for (const c of ['', 'e', 'en', 'n', 's', 'er', 'nen', '"', '"e', '"er', 'se']) if (dict.pluralOf(w, c) === pl) return c;
  return `=${pl}`;
};
// ich möchte is taught as a verb of its own, möchten.
for (const r of rows) if (r.p === 'verb' && r.w === 'mögen') { r.f = r.f.filter(([f]) => !/^möcht/.test(f)); for (const c of Object.keys(r.main)) if (c.startsWith('k2_')) delete r.main[c]; }
for (const r of rows) {
  r.st = [];
  const m = r.main || {};
  if (LISTED[rowKey(r)]) { r.f = []; for (const [f, ...l] of LISTED[rowKey(r)]) r.st.push(`X${xIdx(l.join(':'))}:${key(f)}`); }
  if (BASE[rowKey(r)]) r.st.push(`A${BASE[rowKey(r)]}`);
  if (r.w.includes(' ')) continue;
  if (r.p === 'noun' || r.p === 'name') {
    if (m.plural && r.gen !== 'p' && r.p === 'noun') r.st.push(`L${plural(r.w, m.plural)}`);
  } else if (r.p === 'verb') {
    if (r.sep) { r.st.push(`Z${key(r.sep)}`); r.f = []; continue; }
    const P = dict.verbStem(key(r.w));
    const by = (c) => (m[c] ? key(m[c]) : '');
    const no = (kind, stem, c) => !by(c) || ENDINGS[kind].some(([e, k]) => (k === c || (c === 'pres_er' && k === 'pres_ere') || (c === 'pres_ihr' && k === 'pres_er')) && stem + e === by(c));
    if (!no('P', P, 'pres_er')) { const v = by('pres_er'); r.st.push(`V${v.endsWith('t') && !P.endsWith('t') ? v.slice(0, -1) : v}`); if (/tt$/.test(v)) r.st.push(`V${v.slice(0, -1)}`); }
    if (!no('P', P, 'pret_ich')) { const v = by('pret_ich'); r.st.push(v.endsWith('te') ? `J${v.slice(0, -1)}` : `I${v}`); }
    if (by('k2_ich').endsWith('e') && !no('P', P, 'pret_ich')) r.st.push(`K${by('k2_ich').slice(0, -1)}`);
    if (by('part') && by('part') !== dict.regularPart(key(r.w))) r.st.push(`G${by('part')}`);
  } else if (r.p === 'adjective' || r.p === 'determiner' || r.p === 'adverb') {
    if (LISTED[rowKey(r)] || BASE[rowKey(r)]) { r.f = []; continue; }
    const k = key(r.w);
    const A = m.adj_m ? key(m.adj_m).replace(/er$/, '') : k;
    if (A !== k) r.st.push(`A${A}`);
    if (m.comp && (r.p !== 'adjective' || key(m.comp) !== `${k}er`)) r.st.push(`C${key(m.comp)}`);
    const s = m.sup && key(m.sup).replace(/^am /, '').replace(/en$/, '');
    if (s && (r.p !== 'adjective' || (s !== `${k}st` && s !== `${k}est`))) r.st.push(`S${s}`);
  }
}

// ---- how it is said, where the rules in text.js do not see it
const nuclei = (s) => (s.replace(/[̯̩̍͡ˌː.()]/gu, (c) => (c === '̩' || c === '̍' ? '@' : '')).match(/[aeiouyøœəɐɛɪɔʊʏɑæãõɛ̃ɜʌ]+|@/g) || []).length;
function loudOf(r, n) {
  for (const ipa of r.ipa || []) {
    const s = ipa.replace(/^[/[]|[/\]].*$/g, '').normalize('NFD');
    const at = s.indexOf('ˈ');
    if (at < 0) continue;
    // Diphthongs carry a mark under their second half; without it the count is off, so check it.
    const plain = s.replace(/[aɔʊo][ɪʊʏɐi]̯/g, 'a').replace(/ɐ̯/g, '').replace(/[iuyo]̯/g, '');
    const before = plain.slice(0, plain.indexOf('ˈ'));
    const count = (x) => (x.replace(/[ː.ˌˈ͡]/g, '').replace(/(?:aɪ|aʊ|ɔɪ|ɔʏ|aə|aɛ|aɔ|ɔø|ɔɛ)/g, 'a').match(/[aeiouyøœəɐɛɪɔʊʏɑæɜʌ]|̩/g) || []).length;
    if (count(plain) === n) return count(before);
  }
  return null;
}
const LV = { a1: 12, a2: 7, b1: 4, b2: 2, c1: 0 };
const posList = [...new Set(rows.map((r) => r.p))];
const entry = (r) => [r.w, posList.indexOf(r.p), r.g.map((g) => g.replace(/\|/g, '/')).slice(0, 4).join('|'), r.fq ?? 20, r.p === 'verb' ? (/^sein$/.test(r.aux || '') ? 's' : /sein/.test(r.aux || '') ? 'hs' : 'h') : r.gen || '', r.st.join('|'), [...r.misc, ...(r.stale ? ['old'] : [])].join(' '), r.said || ''];
const json = () => ({ v: 1, pos: posList, x: xl, t: rows.flatMap((r, i) => (r.lv ? [i] : [])), e: rows.map(entry) });
dict.use(json());

const kin = (c) => ({ pres_ere: 'pres_er', pres_ihr: 'pres_er', cmd_ihr: 'pres_er', pres_sie: 'pres_wir', pret_er: 'pret_ich', pret_sie: 'pret_wir', k1_ich: 'pres_ich', k1_er: 'pres_ich', k1_sie: 'pres_wir', k2_er: 'k2_ich', k2_sie: 'k2_wir' }[c] || c);
const like = (a, b) => kin(a) === kin(b) || (a.startsWith('k2') && kin(a.replace('k2', 'pret')) === kin(b)) || (b === 'inf' && kin(a) === 'pres_wir');
let forms = 0; let missed = 0; let nay = 0;
const CORE = /^(?:pres|pret|k2|cmd|part|ger|k1_er|k1_sie)/;
for (let i = 0; i < rows.length; i++) {
  const r = rows[i];
  if (r.w.includes(' ')) continue;
  for (const [f, codes] of r.f) {
    const use = r.p === 'verb' ? codes.filter((c) => CORE.test(c)) : codes;
    if (key(f) === key(r.w) || !use.length) continue;
    forms++;
    if (dict.analyse(f, '?').some((c) => c.i === i && (r.p !== 'verb' || use.some((x) => c.codes?.some((y) => like(x, y)))))) continue;
    missed++;
    r.st.push(`X${xIdx(use.map((c) => (c.startsWith('pres') || c.startsWith('pret') || c.startsWith('k') || c.startsWith('cmd') ? c : c)).join(','))}:${key(f)}`);
  }
  if (r.p !== 'verb' || r.sep || !r.f.length) continue;
  // What the endings would make and nobody says, where it is a word of its own.
  const real = new Set(r.f.map(([f]) => key(f)));
  const P = dict.verbStem(key(r.w));
  for (const s of [`P${P}`, ...r.st.filter((x) => /^[VIJK]/.test(x))]) for (const [e] of ENDINGS[s[0]]) {
    const f = s.slice(1) + e;
    if (f !== key(r.w) && !real.has(f) && counts.has(f) && !r.st.includes(`N${f}`)) { r.st.push(`N${f}`); nay++; }
  }
}
log(`${forms} written forms, ${missed} follow no rule and are stored whole, ${nay} ruled out`);

// ---------------------------------------------------------------- how common
const FIXED = new Set(['preposition', 'conjunction', 'pronoun', 'particle', 'determiner', 'contraction']);
const prior = (r) => 14 + (r.lv ? LV[r.lv] + 4 : 0) + Math.min(10, Math.log2(1 + r.n) * 2.4) - (r.stale ? 14 : 0) - (r.misc.length ? 8 : 0) - (r.misc.includes('vul') ? 6 : 0) - (r.bare ? 14 : 0)
  - (r.p === 'name' ? 9 : 0) - (r.p === 'interjection' && !r.lv ? 14 : 0) + (FIXED.has(r.p) ? 8 : 0) + (BOOST[rowKey(r)] || BOOST[r.w] || 0);
for (const r of rows) r.fq = Math.round(prior(r));
const J = json();
dict.use(J);
const cands = [...counts].map(([w, c]) => [c, dict.analyse(w, '?').slice(0, 8).filter((a) => !a.made).map((a) => [a.i, a.score - J.e[a.i][3]])]).filter(([, l]) => l.length);
log(`${cands.length} spellings explained`);
for (let round = 0; round < 6; round++) {
  const sum = new Float64Array(rows.length);
  for (const [c, list] of cands) {
    const s = list.map(([i, d]) => J.e[i][3] + d);
    const top = Math.max(...s);
    const p = s.map((x) => 10 ** ((x - top) / 19));
    const z = p.reduce((a, b) => a + b, 0);
    list.forEach(([i], n) => { sum[i] += (c * p[n]) / z; });
  }
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    r.pm = sum[i] * (r.sep ? 2.5 : 1);                     // half of its uses are written apart
    // log scale, 0..100: ten points is a factor of about three
    const f = r.pm > 0 ? 30 + 20 * Math.log10(r.pm) * 0.9 : 4;
    r.fq = r.w.includes(' ') ? 30 + (r.lv ? 10 : 0) : Math.max(1, Math.min(100, Math.round(f * 0.8 + prior(r) * 0.5)));
    J.e[i][3] = r.fq;
  }
}
// “sich freuen” is as common as freuen is; nothing in a list of spellings shows the sich.
for (const r of rows) if (/^sich \S+$/.test(r.w)) { const p = have.get(`${r.w.slice(5)}|verb`); if (p) r.pm = (p.pm || 0) * (p.lv ? 0.4 : 1); }
log('frequencies settled');

// ---------------------------------------------------------------- beats
dict.use(json());
let hints = 0;
const spelled = new Set(rows.filter((r) => !r.stale && r.fq > 22).map((r) => key(r.w)));
const known = (s) => spelled.has(key(s)) || spelled.has(`${key(s)}en`);
for (const r of rows) {
  if (/[ -]/.test(r.w) || r.bare) continue;
  let cut = syllables(r.w);
  const nat = cut.join('-');
  if (SAID[r.w]) { r.said = SAID[r.w]; r.loudKnown = true; hints++; continue; }
  const two = r.p === 'verb' && !r.sep && /^(über|unter|hinter|wider|um|durch|voll)(?=.{4})/.exec(r.w);
  const front = /^(be|ge|er|ver|zer|ent|miss|un|da(?=[bfgdhmnvwz])|dar|wo|her|hin|vor|zu|über|unter|wider|gegen|in|an|ob|statt|statt)(?=.{3})/i.exec(r.w);
  const weak = front && /^(?:be|ge|er|ver|zer|ent)$/i.test(front[1]) && (r.p === 'verb' || loudOf(r, cut.length) === 1);
  if (r.hy && r.hy.replace(/-/g, '') === r.w && r.hy.split('-').length >= cut.length) cut = r.hy.split('-');
  else if (weak || two || (front && known(r.w.slice(front[1].length)))) { const at = (two || front)[1].length; cut = [...syllables(r.w.slice(0, at)), ...syllables(r.w.slice(at))]; }
  else if (r.sep) cut = [...syllables(r.w.slice(0, r.sep.length)), ...syllables(r.w.slice(r.sep.length))];
  else if (r.p === 'noun') { const at = dict.joints(r.w); if (at.length) cut = [0, ...at].flatMap((a, n) => syllables(r.w.slice(a, at[n]))); }
  const loud = two ? syllables(two[1]).length : cut.length > 1 ? loudOf(r, cut.length) : null;
  const a = cut.join('-') !== nat ? cut.join('-') : '';
  const b = loud !== null && loud < cut.length && loud !== stressed(cut) ? `${loud}` : r.sep && stressed(cut) !== 0 ? '0' : '';
  r.said = [a, b].filter(Boolean).join(' ');
  if (r.said) hints++;
  r.loudKnown = loud !== null || cut.length < 2;
}
log(`${hints} words carry a hint about how they are said`);
fs.writeFileSync(path.join(CACHE, 'dict.json'), JSON.stringify(json()));
fs.writeFileSync(path.join(CACHE, 'rows.json'), JSON.stringify(rows.map(({ f, ...r }) => r)));
const s = JSON.stringify(json());
log(`dictionary: ${rows.length} entries, ${(Buffer.byteLength(s) / 1e6).toFixed(2)} MB, ${(gzipSync(s).length / 1e6).toFixed(2)} MB gzipped`);
const t = Date.now(); dict.use(json()); log(`loads in ${Date.now() - t} ms here`);
const top = [...rows].filter((r) => !r.lv && !r.bare && !r.w.includes(' ') && !['name', 'contraction'].includes(r.p) && !r.misc.length).sort((a, b) => b.pm - a.pm).slice(0, +(process.argv[2] || 160));
console.log('most common words not taught:', top.map((r) => `${r.w}/${r.p.slice(0, 4)}`).join(' '));
