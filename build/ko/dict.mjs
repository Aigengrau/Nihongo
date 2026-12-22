// The learners' dictionary -> the tap-any-word dictionary, and how common every
// word in it is.
//
//  · How a verb bends and how a word is said are worked out by rule in the app;
//    only what the rules get wrong is stored (문법 is said 문뻡).
//  · Frequency lists count spellings (갔어요, 나라를). Each count goes to the word
//    the app's own analyser finds in it.
//  · Words spelled alike (배: belly, ship, pear) are told apart by the company
//    they keep, learned from the dictionary's own example sentences.
//   node build/ko/dict.mjs
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import readline from 'node:readline';
import * as dict from '../../app/js/lang/ko/dict.js';
import { tokenize } from '../../app/js/lang/ko/tokenize.js';
import { CACHE, RAW, lines, readTaught } from './lib.mjs';
import { C, D, pronounce, romanize } from '../../app/js/lang/ko/text.js';
import { PART } from './dict-parts.mjs';
import { classOf, saidOf, PRED } from './stems.mjs';
import { DROP, GLOSS, EXTRA, BOOST, KEEP_APART, SAME } from './content/lexicon-fixes.mjs';
/** The official dictionary splits hairs its English cannot show (“to go” four times over):
 *  a meaning is said once, and one that adds nothing new is left out. */
function senses(list) {
  const seen = new Set(); const out = [];
  for (const g of list) {
    const parts = g.split(/;\s*/).map((x) => x.trim()).filter((x) => { const k = x.toLowerCase(); if (!x || seen.has(k)) return false; seen.add(k); return true; });
    if (parts.length) out.push(parts.join('; '));
  }
  return out;
}

const letters = (x) => x.toLowerCase().replace(/^(to be|to|be)\s+/, '').replace(/[^a-z]/g, '');
function onlySpelled(en, w, r) {
  const e = letters(en);
  const ways = [pronounce(w), w, (r.pr[0] || '').replace(/ː/g, '').split('/')[0]].filter((y) => /^[가-힣]+$/.test(y));
  return !!e && ways.some((y) => letters(romanize(y, w)) === e || letters(romanize(y, y)) === e);
}
/** The dictionary's explanation, cut down to a gloss: “A suffix used to mean a room.” -> “a room”. */
function inShort(def) {
  let x = (def || '').replace(/&quot;|[“”]/g, '').replace(/\s+/g, ' ').replace(/\.$/, '').trim();
  // “iron pot; cauldron: A big, heavy pot …”: the English word stands in front.
  const word = x.match(/^([a-z][\w ;,'-]{2,45}): [A-Z(“]/);
  if (word) return word[1];
  let first = '';
  x = x.replace(/^\(([^)]*)\)\s*/, (_, y) => { first = `(${y}) `; return ''; });
  x = x.replace(/^(A|An|The) (bound noun|suffix|prefix|word|expression|auxiliary verb|auxiliary adjective|unit)\b,?\s*/i, '')
    .replace(/^(that )?serves as a unit (for|of|to)\s+/, (_, _a, y) => (y === 'of' ? 'a unit of ' : ''))
    .replace(/^(used to|that|to)\s+(mean|means|indicate|refer to|express)( that)?\s+/, '').replace(/^(meaning|indicating|used to|used when|used as|that)( that)?\s+/, '')
    .replace(/^counting the (number|frequency) of (the )?/, 'counts ').replace(/^counting /, 'counts ').replace(/^measuring /, 'measures ').replace(/^indicating /, 'shows ')
    .replace(/,? and (makes|making|make) the word an? .*$/, '').replace(/^makes the word an? /, 'makes a ');
  x = x[0] ? x[0].toLowerCase() + x.slice(1) : '';
  if (x.length > 110) x = `${x.slice(0, 108).replace(/[\s,;(]+\S*$/, '')} …`;
  return x && first + x;
}

const t0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s]`, ...a);
const LV = { 초급: 3, 중급: 2, 고급: 1 };

// ---------------------------------------------------------------- words
const taught = readTaught();
const lvOf = new Map(taught.filter((t) => t.id).map((t) => [t.id, t.lv]));
const meant = new Map(taught.map((t) => [t.id || `${t.w}|${t.p}`, t]));
const K = fs.readFileSync(path.join(CACHE, 'krdict.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const tidy = (s) => s.replace(/\s+/g, ' ').replace(/\s*[;,]\s*$/, '').replace(/\bsth\b/g, 'something').replace(/\bsb\b/g, 'someone').replace(/\|/g, '/').trim();
const drop = new Set(DROP);
const rows = [];
const mute = [];             // no English in the dictionary
for (const r of K) {
  let p = PART[r.p];
  if (!p || (r.u !== '단어' && r.u !== '구') || drop.has(r.id)) continue;
  let w = r.w;
  if (r.p === '접사') { if (w.startsWith('-')) w = w.slice(1); else if (w.endsWith('-')) { w = w.slice(0, -1); p = 'prefix'; } }
  if (!/^[가-힣]+$/.test(w)) continue;
  const g = [];
  for (const s of r.s) {
    let x = tidy(s.en);
    if (!x || /[가-힣]/.test(x)) continue;
    // “sipda”, “-san”: only the sound of it. What it means is in the explanation.
    if (onlySpelled(x, w, r)) {
      const d = inShort(s.def);
      if (d && p !== 'noun') { if (!g.includes(d) && g.join('; ').length < 170) g.push(d); continue; }
      if (d && d.length < 90) x = `${x} (${d})`;
    }
    if (p === 'verb' || p === 'helping verb') x = x.split(/;\s*/).map((y) => (/^to /.test(y) ? y : `to ${y}`)).join('; ');
    else if (p.endsWith('adjective') && !x.startsWith('to ')) x = `to be ${x.replace(/^be /, '')}`;
    if (!g.includes(x) && g.join('; ').length < 170) g.push(x);
  }
  if (GLOSS[r.id]) g.splice(0, g.length, ...[].concat(GLOSS[r.id]));
  if (!g.length && meant.has(r.id)) g.push(meant.get(r.id).m.join('; '));
  if (!g.length) { mute.push(r); continue; }
  const irr = PRED.has(r.p) ? classOf(w, r.cj) : '';
  const said = (r.pr[0] || '').replace(/ː/g, '').split('/')[0];
  const row = { id: r.id, w, p, g: g.slice(0, 5), han: r.o && /[\u4e00-\u9fff]/.test(r.o) ? r.o : '', irr, num: r.h, lv: LV[r.lv] || 0, misc: '', said: '', n: r.s.length, k: r };
  // 뒷산 is said 뒤싼 or 뒫싼, both by the book; only what the rules miss is written down.
  if (/^[가-힣]+$/.test(said) && said.length === w.length && ![...r.pr].some((x) => x.replace(/ː/g, '').split('/').includes(saidOf({ ...r, w })))) row.said = said;
  if (row.said && w.normalize('NFD').includes('\u11ba') && C(D(saidOf({ ...r, w })).replace(/\u11ae/g, '')) === C(D(said).replace(/\u11ae/g, ''))) row.said = '';
  if (/낮잡아|속되게|욕/.test(r.s[0]?.ko || '')) row.misc = 'low';
  else if (r.s[0]?.ann?.some?.((a) => /높임/.test(a)) || /^\(높임말로\)/.test(r.s[0]?.ko || '')) row.misc = 'hon';
  else if (/^\(옛날|^옛날에|예전에/.test(r.s[0]?.ko || '')) row.misc = 'old';
  rows.push(row);
}
// 오늘 the noun and 오늘 the adverb, 사회적 and 사회적: one word to a learner.
const RANK = ['number', 'pronoun', 'noun', 'adverb', 'determiner', 'interjection', 'counter'];
const firsts = (r) => new Set(r.g.flatMap((g) => g.toLowerCase().split(/;\s*/)));
{
  const groups = new Map();
  for (const r of rows) if (RANK.includes(r.p)) { const k = r.w; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
  let merged = 0;
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    list.sort((a, b) => b.lv - a.lv || b.n - a.n);
    for (let i = 0; i < list.length; i++) for (let j = list.length - 1; j > i; j--) {
      const a = list[i]; const b = list[j];
      if (a.p === b.p || KEEP_APART.has(b.id) || KEEP_APART.has(a.id)) continue;
      const A = firsts(a);
      if (!(a.han && a.han === b.han) && ![...firsts(b)].some((x) => A.has(x))) continue;
      if (RANK.indexOf(b.p) < RANK.indexOf(a.p)) a.p = b.p;
      for (const g of b.g) if (a.g.length < 4 && !g.split(/;\s*/).every((x) => A.has(x.toLowerCase()))) a.g.push(g);
      a.also = [...(a.also || []), b.id, ...(b.also || [])]; a.n += b.n; a.lv = Math.max(a.lv, b.lv); b.gone = 1;
      list.splice(j, 1); merged++;
    }
  }
  const byId = new Map(rows.map((r) => [r.id, r]));
  for (const [x, y] of SAME) {
    const a = byId.get(x); const b = byId.get(y);
    if (!a || !b || b.gone || a === b) continue;
    for (const g of b.g) if (a.g.length < 4 && !a.g.includes(g)) a.g.push(g);
    a.also = [...(a.also || []), b.id, ...(b.also || [])]; a.n += b.n; a.lv = Math.max(a.lv, b.lv); b.gone = 1; merged++;
  }
  rows.splice(0, rows.length, ...rows.filter((r) => !r.gone));
  log(`${merged} pairs that are one word in two uses`);
}
log(`${rows.length} words of the learners’ dictionary; without English: ${mute.filter((r) => !rows.some((x) => x.w === r.w)).map((r) => `${r.id} ${r.w} ${r.lv}`).join(', ')}`);
const have = new Map();
for (const r of rows) { if (!have.has(r.w)) have.set(r.w, []); have.get(r.w).push(r); }

for (const x of EXTRA) {
  const [w, p, g, misc = ''] = x;
  const row = { id: 0, w, p, g: g.split('|'), han: '', irr: x[4] || '', num: 0, lv: 0, misc, said: '', n: 2, own: 1 };
  rows.push(row);
  if (!have.has(w)) have.set(w, []);
  have.get(w).push(row);
}

// ---------------------------------------------------------------- what Wiktionary adds: names, new words, slang
function unpack(b) {
  let p = 0;
  const str = (n) => { const s = b.toString('utf8', p, p + n); p += n; return s; };
  const arr = (n) => { const a = []; for (let i = 0; i < n; i++) a.push(next()); return a; };
  const map = (n) => { const o = {}; for (let i = 0; i < n; i++) { const k = next(); o[k] = next(); } return o; };
  const u = (n) => { const v = b.readUIntBE(p, n); p += n; return v; };
  function next() {
    const c = b[p++];
    if (c < 0x80) return c;
    if (c < 0x90) return map(c & 15);
    if (c < 0xa0) return arr(c & 15);
    if (c < 0xc0) return str(c & 31);
    if (c >= 0xe0) return c - 256;
    switch (c) {
      case 0xc0: return null; case 0xc2: return false; case 0xc3: return true;
      case 0xcc: return u(1); case 0xcd: return u(2); case 0xce: return u(4);
      case 0xd9: return str(u(1)); case 0xda: return str(u(2)); case 0xdb: return str(u(4));
      case 0xdc: return arr(u(2)); case 0xdd: return arr(u(4)); case 0xde: return map(u(2));
      default: throw new Error(`msgpack byte ${c.toString(16)} at ${p}`);
    }
  }
  return next();
}
const bins = unpack(zlib.gunzipSync(fs.readFileSync(path.join(RAW, 'small_ko.msgpack.gz')))).slice(1);
const web = new Map();
bins.forEach((list, n) => { for (const w of list || []) web.set(w, 10 ** (-n / 100) * 1e6); });
const film = fs.readFileSync(path.join(RAW, 'os2018_ko_50k.txt'), 'utf8').split('\n').map((l) => l.trim().split(' ')).filter((x) => x.length === 2 && /^[가-힣]+$/.test(x[0]));
const filmAll = film.reduce((a, [, n]) => a + +n, 0);
const filmOf = new Map(film.map(([w, n]) => [w, (+n / filmAll) * 1e6]));

const WP = { noun: 'noun', name: 'name', verb: 'verb', adj: 'adjective', adv: 'adverb', intj: 'interjection' };
let added = 0;
const extraW = [];
const rl = readline.createInterface({ input: fs.createReadStream(path.join(RAW, 'wikt-ko.jsonl.gz')).pipe(zlib.createGunzip()), crlfDelay: Infinity });
for await (const line of rl) {
  const d = JSON.parse(line);
  const p = WP[d.pos]; const w = String(d.word).normalize('NFC');
  if (!p || !/^[가-힣]{2,}$/.test(w) || (have.has(w) && (p !== 'name' || have.get(w).some((r) => r.p === 'name' || r.lv)))) continue;
  const senses = (d.senses || []).filter((s) => s.glosses && !s.form_of && !s.alt_of && !(s.tags || []).some((t) => /^(obsolete|archaic|form-of|alt-of|dialectal|North-Korea|misspelling|rare|dated|historical|Middle|Early)/.test(t)));
  if (!senses.length) continue;
  const f = Math.max(web.get(w) || 0, filmOf.get(w) || 0);
  if (f < (p === 'name' ? 2.2 : 1.1)) continue;
  let g = [...new Set(senses.map((s) => tidy(s.glosses.slice(-1)[0])).filter((x) => x && x.length < 110))].slice(0, 3);
  g = g.map((x) => x.replace(/^(?:A|a) (?:unisex|female|male) (?:given )?name.*$/, 'a given name').replace(/^a common surname.*$/i, 'a surname'));
  if (p === 'verb') g = g.map((x) => (x.startsWith('to ') ? x : `to ${x}`));
  if (!g.length || /romanization|syllable/i.test(g[0])) continue;
  const row = { id: 0, w, p, g, han: '', irr: '', num: 0, lv: 0, misc: senses.every((s) => (s.tags || []).some((t) => /slang|Internet/.test(t))) ? 'net' : '', said: '', n: 1 };
  if (/^(verb|adjective)$/.test(p)) { if (!w.endsWith('다')) continue; const forms = (d.forms || []).map((x) => x.form).filter((x) => /^[가-힣]+$/.test(x)); row.irr = classOf(w, forms); }
  extraW.push(row);
}

// ---------------------------------------------------------------- how common
// What a word is taught to mean leads its entry; the dictionary's other senses follow.
const content = (s) => (s.toLowerCase().match(/[a-z]{3,}/g) || []).filter((x) => !/^(the|and|with|one|someone|something|for|from)$/.test(x));
for (const r of rows) {
  const t = [r.id, ...(r.also || [])].map((id) => id && meant.get(id)).find(Boolean) || meant.get(`${r.w}|${r.p}`);
  if (!t || (t.id && !r.id)) continue;
  r.lvT = t.lv; r.tid = t.id || `${t.w}|${t.p}`;
  const said = new Set(content(t.m.join(' ')));
  const more = r.g.map((g) => g.split(/;\s*/).filter((x) => { const c = content(x); return !c.length || !c.some((y) => said.has(y)); }).join('; ')).filter(Boolean);
  r.g = [t.m.join('; '), ...more].slice(0, 4);
}
const FIXED = new Set(['pronoun', 'determiner', 'helping verb', 'helping adjective']);
const prior = (r) => 12 + r.lv * 7 + (r.lvT ? 11 - 1.5 * +r.lvT[1] : 0) + Math.min(9, Math.log2(1 + r.n) * 2.6) + (FIXED.has(r.p) ? 6 : 0) - (r.p === 'name' ? 5 : 0) - (r.shy ? 40 : 0) - (r.misc === 'low' ? 5 : 0) - (r.misc === 'old' ? 6 : 0)
  - (r.p === 'suffix' || r.p === 'prefix' ? 8 : 0) - (r.k?.cj.length === 0 && PRED.has(r.k?.p) && !r.lv ? 1 : 0) + (BOOST[r.id] || BOOST[r.w] || 0);
const parts = [...new Set([...rows, ...extraW].map((r) => r.p))];
const near = {};
const json = () => ({
  v: 1, pos: parts, t: rows.flatMap((r, i) => (r.lv || r.lvT || r.own ? [i] : [])),
  e: rows.map((r) => { const e = [r.w, parts.indexOf(r.p), senses(r.g).join('|'), r.fq, r.han, r.irr, r.misc, r.said, r.num]; while (!e[e.length - 1]) e.pop(); return e; }),
  near,
});
for (const r of rows) r.fq = Math.round(prior(r) * 1.4);
// Wiktionary also lists forms (때문에, 그는, 위해): only what is not already understood gets in.
dict.use(json());
for (const row of extraW) {
  const best = dict.analyse(row.w)[0];
  if (best && best.i >= 0 && (best.verb || best.parts || best.is || best.short) && best.cost < 10 && row.p !== 'name') continue;
  row.fq = Math.round(prior(row) * 1.4);
  rows.push(row);
  if (!have.has(row.w)) have.set(row.w, []);
  have.get(row.w).push(row);
  added++;
}
log(`${added} more from Wiktionary; ${rows.length} in all`);
// A rare word that looks like a form of a common one (배가 “doubling” and 배+가) steps back.
dict.use(json());
let shy = 0;
for (const r of rows) {
  if (r.lv || r.lvT || PRED.has(r.k?.p) || r.own) continue;
  if (dict.analyse(r.w).some((c) => c.i >= 0 && rows[c.i].lv > 0 && rows[c.i] !== r && !c.chain?.length && (c.verb || c.parts || c.is || c.short) && c.cost < 10)) { r.shy = 1; shy++; }
}
log(`${shy} rare words that look like forms`);

// Everything written in the examples, once each: what people write, to go with what they say in films.
const sentences = [];
for (const r of K) for (const s of r.s) for (const x of s.x) if (x[0] === '문장' || x[0] === '대화') sentences.push(...x.slice(1));
const wrote = new Map();
let total = 0;
for (const s of sentences) for (const m of s.match(/[가-힣]+/g) || []) { wrote.set(m, (wrote.get(m) || 0) + 1); total++; }
const spell = new Map();
for (const [w, c] of wrote) if (c > 2) spell.set(w, ((c / total) * 1e6) * 0.5);
for (const [w, c] of filmOf) spell.set(w, (spell.get(w) || 0) + c * 0.5);
log(`${sentences.length} example sentences, ${spell.size} spellings with a count`);

// Counting is slow, so an ordinary build goes on from the last count; --full starts over.
const FULL = process.argv.includes('--full');
const COUNTS = path.join(CACHE, 'counts.json');
const key = (r) => `${r.id}:${r.w}:${r.p}`;
const last = !FULL && fs.existsSync(COUNTS) ? JSON.parse(fs.readFileSync(COUNTS, 'utf8')) : null;
if (last) for (const r of rows) r.fq = last.fq[key(r)] ?? r.fq;
for (let round = 0; round < (last ? 1 : 3); round++) {
  dict.use(json());
  const sum = new Float64Array(rows.length);
  for (const [w, c] of spell) {
    const all = dict.analyse(w);
    if (!all.length || all[0].i < 0) continue;
    const top = all.filter((a) => a.i >= 0 && a.cost < all[0].cost + 2);
    const z = top.map((a) => 10 ** (all[0].cost - a.cost));
    const all1 = z.reduce((a, b) => a + b, 0);
    top.forEach((a, n) => { sum[a.i] += (c * z[n]) / all1; for (const l of a.chain || []) if (rows[l.i].w.length > 1) sum[l.i] += (c * z[n]) / all1 / 2; if (a.then) sum[a.then.i] += (c * z[n]) / all1; });
  }
  // wordfreq counts dictionary-like pieces (a noun, a bare stem): a second opinion.
  const twin = new Map(); for (const r of rows) twin.set(r.w, (twin.get(r.w) || 0) + 1);
  rows.forEach((r, i) => {
    const piece = web.get(PRED.has(r.k?.p) ? r.w.slice(0, -1) : r.w) || 0;
    const share = Math.max(...(have.get(r.w) || [r]).map((x) => x.pm0 || 0)) || 1;
    const second = piece * (twin.get(r.w) > 1 ? Math.min(1, (r.pm0 || 0) / share) : 1);
    r.pm = sum[i] * 0.75 + Math.min(second, sum[i] * 4 + 3) * 0.25;
    r.pm0 = sum[i];
    const f = r.pm > 0 ? 34 + 17 * Math.log10(r.pm) : 4;
    r.fq = Math.max(1, Math.min(120, Math.round(f * 0.72 * (r.shy ? 0.5 : 1) + prior(r) * 0.6)));
  });
  log(`round ${round + 1}`);
}

// ---------------------------------------------------------------- the company words keep
const alike = new Map();
rows.forEach((r, i) => { if (!r.k) return; if (!alike.has(r.w)) alike.set(r.w, []); alike.get(r.w).push(i); });
dict.use(json());
const nominalPart = (p) => !dict.VERBAL.has(p);
if (last && !process.argv.includes('--near')) { const at = new Map(rows.map((r, i) => [key(r), i])); for (const [k, v] of Object.entries(last.near)) if (at.has(k)) near[at.get(k)] = v; } else company();
function company() {
const seen = new Map();                                    // i -> Map(word around -> count)
const around = (text, w) => {
  const toks = tokenize(text).filter((t) => t.kind !== 'punct');
  const names = toks.map((t) => (t.kind === 'particle' ? null : String(t.base || t.s).replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+$/, '')));
  const at = names.findIndex((n) => n === w);
  if (at < 0) return [];
  return names.filter((n, j) => n && j !== at && Math.abs(j - at) <= 5);
};
let homographs = 0;
for (const [w, list] of alike) {
  if (list.length < 2) continue;
  const v = list.filter((i) => !nominalPart(rows[i].p)); const n = list.filter((i) => nominalPart(rows[i].p));
  for (const group of [v, n]) {
    if (group.length < 2) continue;
    homographs++;
    const all = new Map();
    for (const i of group) {
      const m = new Map(); let size = 0;
      for (const s of rows[i].k.s) for (const x of s.x) for (const text of x.slice(1)) { size++; for (const a of new Set(around(text, w))) m.set(a, (m.get(a) || 0) + 1); }
      seen.set(i, [m, size]);
      for (const [a, c] of m) all.set(a, (all.get(a) || 0) + c);
    }
    for (const i of group) {
      const [m, size] = seen.get(i);
      if (!size) continue;
      const rest = group.filter((j) => j !== i).reduce((x, j) => x + (seen.get(j)?.[1] || 0), 0);
      const scored = [...m].map(([a, c]) => {
        const other = all.get(a) - c;
        // how much likelier this neighbour is here than at the others, in tenths of a cost unit
        const s = Math.log2(((c + 0.3) / (size + 1)) / ((other + 0.3) / (rest + 1)));
        return [a, Math.round(Math.min(40, s * 6)), c];
      }).filter(([, s, c]) => s >= 6 && (c > 1 || size < 25)).sort((a, b) => b[2] * b[1] - a[2] * a[1]).slice(0, 10);
      if (scored.length) near[i] = scored.map(([a, s]) => `${a}:${s}`).join(' ');
    }
  }
}
log(`${homographs} spellings with several words`);
}
fs.writeFileSync(COUNTS, JSON.stringify({ fq: Object.fromEntries(rows.map((r) => [key(r), r.fq])), near: Object.fromEntries(Object.entries(near).map(([i, v]) => [key(rows[i]), v])) }));
for (const line of lines('near.txt')) {
  const [id, list] = line.split('|').map((x) => x.trim());
  const i = rows.findIndex((r) => r.id === +id);
  if (i < 0) throw new Error(`near.txt: ${line}`);
  near[i] = [near[i], ...list.split(' ').map((x) => (x.includes(':') ? x : `${x}:35`))].filter(Boolean).join(' ');
}
log(`${Object.keys(near).length} words with company`);

const J = json();
fs.writeFileSync(path.join(CACHE, 'dict.json'), JSON.stringify(J));
fs.writeFileSync(path.join(CACHE, 'rows.json'), JSON.stringify(rows.map(({ k, ...r }) => r)));
const s = JSON.stringify(J);
log(`dictionary: ${rows.length} entries, ${(Buffer.byteLength(s) / 1e6).toFixed(2)} MB, ${(zlib.gzipSync(s).length / 1e6).toFixed(2)} MB gzipped; ${rows.filter((r) => r.said).length} pronunciations written down`);
const t = Date.now(); dict.use(JSON.parse(s)); log(`loads in ${Date.now() - t} ms here`);
