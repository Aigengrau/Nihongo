// Everything the app loads for Spanish: app/data/es/**.
//
//   node build/es/lexicon.mjs     Wiktionary -> build/cache/es/lexicon.jsonl
//   node build/es/dict.mjs        -> dict.json and rows.json (every word, how common)
//   node build/es/pick.mjs        -> sentences worth showing
//   node build/es/build.mjs       this
//
// What is taught, and what it means, is in build/es/content, written by hand.
import fs from 'node:fs';
import path from 'node:path';
import * as dict from '../../app/js/lang/es/dict.js';
import { tokenize } from '../../app/js/lang/es/tokenize.js';
import { reading, syllables, stressed } from '../../app/js/lang/es/text.js';
import { KEYS } from '../../app/js/lang/es/conj.js';
import { ARTICLE } from './content/lexicon-fixes.mjs';
import { CACHE, CONTENT, OUT, readWords } from './lib.mjs';
import { readGrammar } from './grammar.mjs';
import { readStories } from './stories.mjs';
import { alphabet } from './alphabet.mjs';
import { recordings } from './audio.mjs';
import { fits, names } from './match.mjs';
import { buildTracks } from './tracks.mjs';

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];
let bytes = 0;
const write = (rel, obj) => {
  const file = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const s = JSON.stringify(obj);
  fs.writeFileSync(file, s);
  bytes += s.length;
  console.log(`  ${rel.padEnd(30)} ${(Buffer.byteLength(s) / 1024).toFixed(0).padStart(6)} KB`);
};

// A learner's cards are keyed by word id, so an id, once given, is never given
// again or moved: new words get new numbers, whatever order the lists are in.
const idFile = path.join(CONTENT, 'ids.json');
const ids = fs.existsSync(idFile) ? JSON.parse(fs.readFileSync(idFile, 'utf8')) : { word: {}, root: {}, grammar: {} };
const idOf = (kind, k) => {
  const m = ids[kind];
  if (m[k] === undefined) { const all = Object.values(m); m[k] = all.length ? Math.max(...all) + 1 : 0; }
  return m[k];
};

const rows = JSON.parse(fs.readFileSync(path.join(CACHE, 'rows.json'), 'utf8'));
const dj = JSON.parse(fs.readFileSync(path.join(CACHE, 'dict.json'), 'utf8'));
write('dict/common.json', dj);
dict.use(dj);
const rowOf = new Map(rows.map((r) => [`${r.w}|${r.p}`, r]));
const taught = readWords();
const rec = recordings();

// ---------------------------------------------------------------- words
const lvOf = (t) => t.at.slice(0, 2).toUpperCase();
const pm = (t) => rowOf.get(`${t.w}|${t.p}`).pm || 0;
const ranked = [...taught].sort((a, b) => pm(b) - pm(a));
const rankOf = new Map(ranked.map((t, i) => [t, i + 1]));
const spelled = new Map();
for (const t of taught) spelled.set(t.w, (spelled.get(t.w) || 0) + 1);

/** el or la — and el agua, which is feminine all the same. */
function article(w, g) {
  const syl = syllables(w.split(' ')[0]);
  if (g === 'f') return stressed(syl) === 0 && /^h?[aá]/i.test(syl[0]) ? ['el', ' (f.)'] : ['la', ''];
  if (g === 'b') return ['el · la', ''];
  return ['el', ''];
}

const words = [];
const audio = {};
const conj = {};
for (const lv of LEVELS) {
  let list = taught.filter((t) => lvOf(t) === lv);
  // A1 is in teaching order — greetings, then pronouns, then the home. Above it
  // the commonest word is the most useful one to meet next.
  if (lv !== 'A1') list = list.sort((a, b) => rankOf.get(a) - rankOf.get(b));
  list.forEach((t, ord) => {
    const r = rowOf.get(`${t.w}|${t.p}`);
    const f = r.main || {};
    const fixed = t.p === 'noun' && ARTICLE[t.w];
    const g = t.p !== 'noun' ? '' : fixed ? ({ el: 'm', los: 'm', la: 'f', las: 'f' }[fixed] || 'b') : { m: 'm', f: 'f', mF: 'm', b: 'b' }[r.gen] || '';
    const [art, tail] = fixed ? [fixed, ''] : g ? article(t.w, g) : ['', ''];
    const w = { w: t.w, r: `${art ? `${art} ` : ''}${reading(t.w)}${tail}`, k: [], m: t.m, senses: [{ p: [t.p], x: [], g: t.m.join('; ') }], pos: [t.p], misc: [], cls: t.p, x: [], fq: rankOf.get(t), lv, id: idOf('word', `${t.w}|${t.p}`), ord };
    if (g) w.g = g;
    if (t.p === 'noun' && f.plural && f.plural !== t.w) w.pl = f.plural;
    if ((t.p === 'adjective' || r.gen === 'mF') && f.fem) w.fm = f.fem;
    if (t.p === 'verb' && f.pres_yo) w.pr = f.pres_yo;
    if (t.p === 'verb' && f.pret_yo) w.pt = f.pret_yo;
    if (spelled.get(t.w) > 1) w.amb = 1;
    const forms = KEYS.map((k) => f[k] || '');
    if (forms.some(Boolean)) {
      w.cj = 1;
      conj[w.id] = [t.p === 'verb' ? `-${t.w.replace(/se$/, '').slice(-2)} verb` : t.p, forms.join('|')];
    }
    const a = rec.find(t.w);
    if (a) audio[`${w.w}|${w.r}`] = a;
    w.own = t.x;
    words.push(w);
  });
}
// Two words can be spelled alike (la mañana, mañana): the English tells which.
const byWord = new Map();
for (const w of words) { if (!byWord.has(w.w)) byWord.set(w.w, []); byWord.get(w.w).push(w); }
const wordIn = (base, en) => { const l = byWord.get(base); return l && (l.length === 1 ? l[0] : l.find((w) => names(w, en)) || l.find((w) => fits(w, en)) || l[0]); };

// ---------------------------------------------------------------- sentences
const sentences = {};
const sentWords = {};
const usedBy = new Map(words.map((w) => [w.id, []]));
const lvN = (lv) => LEVELS.indexOf(lv);
function addSentence(sid, es, en) {
  if (sentences[sid]) return;
  const ws = [...new Set(tokenize(es).map((t) => wordIn(t.base, en)).filter(Boolean))];
  sentences[sid] = [es, en];
  sentWords[sid] = ws.map((w) => w.id);
  for (const w of ws) usedBy.get(w.id).push(sid);
}
// Written for the word: always its first example.
const own = new Map();
const give = (w, es, en, n = 0) => {
  const sid = `own-${w.id}${n ? `-${n}` : ''}`;
  addSentence(sid, es, en);
  if (!sentWords[sid].includes(w.id)) sentWords[sid].push(w.id);
  if (!own.has(w.id)) own.set(w.id, []);
  own.get(w.id).push(sid);
};
for (const w of words) w.own.forEach(([es, en], n) => give(w, es, en, n));
for (const f of fs.readdirSync(CONTENT).filter((x) => /^sentences-.*\.txt$/.test(x)).sort()) {
  for (const line of fs.readFileSync(path.join(CONTENT, f), 'utf8').normalize('NFC').split(/\r?\n/)) {
    if (!line.trim() || line.startsWith('#')) continue;
    const [word, es, en] = line.split('|').map((x) => x.trim());
    const [es1, part] = word.split('/');                 // este/noun: two words spelled alike
    const w = byWord.get(es1) && (part ? byWord.get(es1).find((x) => x.cls === part) : wordIn(es1, en || ''));
    if (!w || !en) throw new Error(`${f}: ${line}`);
    give(w, es, en, own.get(w.id)?.length || 0);
  }
}
// The stories and the grammar examples were written for this course, so a
// word without a sentence of its own borrows from them before anything else.
const stories = readStories();
const grammar = new Map(LEVELS.map((lv) => [lv, readGrammar(lv.toLowerCase())]));
const ours = [];
for (const s of stories) s.lines.forEach((l, n) => ours.push({ sid: `story-${s.id}-${n}`, es: l.ja, en: l.en, lv: s.lv }));
for (const [lv, list] of grammar) for (const g of list) g.x.forEach(([es, en], n) => ours.push({ sid: `gram-${g.gid}-${n}`, es, en, lv }));
const borrow = new Map();
for (const o of ours) {
  const toks = tokenize(o.es).filter((t) => t.kind !== 'punct');
  if (toks.length > 14) continue;
  for (const w of new Set(toks.map((t) => wordIn(t.base, o.en)).filter(Boolean))) {
    if (!borrow.has(w.id)) borrow.set(w.id, []);
    borrow.get(w.id).push({ ...o, n: toks.length });
  }
}
const rejects = path.join(CONTENT, 'reject.txt');
const reject = new Set(fs.existsSync(rejects) ? fs.readFileSync(rejects, 'utf8').split(/\s+/).filter((x) => /^\d+$/.test(x)) : []);
const cands = new Map();
for (const line of fs.readFileSync(path.join(CACHE, 'cands.tsv'), 'utf8').split('\n')) {
  const [id, es, en] = line.split('\t');
  if (!en || reject.has(id)) continue;
  const toks = tokenize(es).filter((t) => t.kind !== 'punct');
  const known = toks.map((t) => wordIn(t.base, en)).filter(Boolean);
  cands.set(id, { id, es, en, n: toks.length, known, strange: toks.length - known.length });
}
for (const c of cands.values()) for (const w of new Set(c.known)) (w.can ||= []).push(c);
const taken = new Map();
for (const w of words) {
  if (!own.has(w.id)) {
    const b = (borrow.get(w.id) || []).filter((o) => fits(w, o.en)).sort((x, y) => Math.abs(lvN(x.lv) - lvN(w.lv)) - Math.abs(lvN(y.lv) - lvN(w.lv)) || x.n - y.n)[0];
    if (b) { addSentence(b.sid, b.es, b.en); own.set(w.id, [b.sid]); }
  }
  const want = 3 - (own.get(w.id)?.length || 0);
  const list = (w.can || []).filter((c) => fits(w, c.en))
    .map((c) => ({ c, cost: c.known.filter((k) => k !== w && lvN(k.lv) > lvN(w.lv)).length * 2 + c.strange * 2.5 + Math.abs(c.n - 6) * 0.5 + (taken.get(c.id) || 0) * 2 }))
    .sort((a, b) => a.cost - b.cost);
  const picked = [];
  for (const { c } of list) {
    if (picked.length >= want) break;
    picked.push(c);
    taken.set(c.id, (taken.get(c.id) || 0) + 1);
  }
  for (const c of picked) addSentence(`tatoeba-${c.id}`, c.es, c.en);
  w.sids = [...(own.get(w.id) || []), ...picked.map((c) => `tatoeba-${c.id}`)];
  w.x = w.sids.map((sid) => [...sentences[sid], sid]);
  delete w.can; delete w.own;
}
// Reading practice: sentences in which nothing is harder than the word itself.
const i1 = {};
const levelOfId = new Map(words.map((w) => [w.id, lvN(w.lv)]));
for (const w of words) {
  const ok = usedBy.get(w.id).filter((sid) => w.sids.includes(sid) || !sid.startsWith('own-'))
    .filter((sid) => sentWords[sid].every((id) => levelOfId.get(id) <= lvN(w.lv)));
  if (ok.length) i1[w.id] = ok.slice(0, 4);
  delete w.sids;
}

// ---------------------------------------------------------------- families
const roots = [];
const NEVER = new Set();
for (const line of fs.readFileSync(path.join(CONTENT, 'roots.txt'), 'utf8').normalize('NFC').split(/\r?\n/)) {
  if (!line.trim() || line.startsWith('#')) continue;
  const [c, m, list] = line.split(' | ').map((x) => x.trim());
  const fam = list.split(' ').map((x) => x.replace(/_/g, ' '));
  const ws = fam.map((x) => byWord.get(x)?.[0]).filter(Boolean);
  for (const x of fam) if (!byWord.has(x) && !dict.lookupExact(x).length) NEVER.add(x);
  if (ws.length < 2) continue;                       // a family of one teaches nothing
  const sorted = [...ws].sort((a, b) => lvN(a.lv) - lvN(b.lv) || a.fq - b.fq);
  for (const w of ws) (w.rts ||= []).push(c);
  // Taught as soon as two of its words are: that is when the pattern shows.
  roots.push({ c, lv: sorted[1].lv, fq: 0, m: m.split(/;\s*/), v: sorted.map((w) => w.id), fam: [...sorted.map((w) => w.w), ...fam.filter((x) => !byWord.has(x) && !NEVER.has(x))], weight: ws.reduce((a, w) => a + 1 / w.fq, 0), id: idOf('root', c) });
}
for (const w of words) if (w.rts) { w.rt = w.rts; delete w.rts; }
roots.sort((a, b) => b.weight - a.weight).forEach((x, i) => { x.fq = i + 1; delete x.weight; });

// ---------------------------------------------------------------- write
console.log('');
const index = { generated: new Date().toISOString().slice(0, 10), levels: [] };
for (const lv of LEVELS) {
  const l = lv.toLowerCase();
  const vocab = words.filter((w) => w.lv === lv);
  const rs = roots.filter((r) => r.lv === lv);
  const gr = grammar.get(lv).map((g) => ({ ...g, lv, id: idOf('grammar', g.gid) }));
  write(`levels/${l}/vocab.json`, vocab);
  write(`levels/${l}/roots.json`, rs);
  write(`levels/${l}/grammar.json`, gr);
  index.levels.push({ level: lv, vocab: vocab.length, kanji: rs.length, grammar: gr.length });
}
write('index.json', index);
write('alphabet.json', alphabet());
write('conjugations.json', conj);
write('sentences.json', sentences);
write('sentence-words.json', sentWords);
write('i1.json', i1);
write('audio.json', audio);
write('stories/index.json', stories.map((s) => ({ id: s.id, title: s.title, lv: s.lv, lines: s.lines.length, topic: s.topic })));
for (const s of stories) write(`stories/${s.id}.json`, s);
const t = buildTracks(write);
fs.writeFileSync(idFile, `${JSON.stringify(ids, null, 0).replace(/,"/g, ',\n"')}\n`);

const without = LEVELS.map((lv) => `${lv} ${words.filter((w) => w.lv === lv && !w.x.length).length}/${words.filter((w) => w.lv === lv).length}`).join(', ');
console.log(`\n  ${words.length} words, ${roots.length} families, ${index.levels.reduce((a, l) => a + l.grammar, 0)} grammar points, ${Object.keys(sentences).length} sentences, ${stories.length} stories`);
console.log(`  ${Object.keys(audio).length} words with a recording; without an example: ${without}`);
console.log(`  ${t.tracks} tracks, ${t.items} items, ${t.forms} marked regional forms; ${(bytes / 1048576).toFixed(1)} M characters in all`);
if (process.argv.includes('--missing')) fs.writeFileSync(path.join(CACHE, 'missing.txt'), words.filter((w) => !w.x.length).map((w) => `${w.lv}|${w.w}|${w.m.join('; ')}|${w.cls}`).join('\n'));
console.log(`  voices: ${[...rec.speakers].sort((a, b) => b[1] - a[1]).map(([w, n]) => `${w} ${n}`).join(', ')}`);
if (NEVER.size) console.log(`  left out of the families, in no dictionary: ${[...NEVER].join(' ')}`);
