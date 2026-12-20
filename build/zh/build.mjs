// Everything the app loads for Chinese: app/data/zh/**.
//
//   node build/zh/lexicon.mjs     HSK lists + CC-CEDICT + content/gloss-* -> taught.json, entries.json
//   node build/zh/dict.mjs        -> dict/common.json (every word, how common, which are taught)
//   node build/zh/pick.mjs        -> sentences worth showing
//   node build/zh/build.mjs       this
//
// What is taught, and what it means, is in build/zh/content, written by hand.
import fs from 'node:fs';
import path from 'node:path';
import * as dict from '../../app/js/lang/zh/dict.js';
import { tokenize } from '../../app/js/lang/zh/tokenize.js';
import { align, hasHan } from '../../app/js/lang/zh/text.js';
import { CACHE, CONTENT, LEVELS, OUT, lines, cut } from './lib.mjs';
import { readGrammar } from './grammar.mjs';
import { readStories } from './stories.mjs';
import { pinyinChart } from './pinyin.mjs';
import { recordings } from './audio.mjs';
import { driller } from './drill.mjs';
import { hanziDeck } from './hanzi.mjs';
import { fits, names } from './match.mjs';
import { buildTracks } from './tracks.mjs';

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
const ids = fs.existsSync(idFile) ? JSON.parse(fs.readFileSync(idFile, 'utf8')) : { word: {}, char: {}, grammar: {} };
const top = {};
const idOf = (kind, k) => {
  const m = ids[kind];
  if (m[k] === undefined) { top[kind] ??= Math.max(-1, ...Object.values(m)); m[k] = ++top[kind]; }
  return m[k];
};

dict.use(JSON.parse(fs.readFileSync(path.join(OUT, 'dict/common.json'), 'utf8')));
const taught = JSON.parse(fs.readFileSync(path.join(CACHE, 'taught.json'), 'utf8'));
const rec = recordings();
const drill = driller();
const audio = {};
const conj = {};

// ---------------------------------------------------------------- words
// HSK1 is in teaching order — greetings, people, first verbs. Above it the
// commonest word is the most useful one to meet next.
const first = new Map();
for (const l of lines('gloss-hsk1.txt')) {
  const [w, ...r] = cut(l)[0].split(' ');
  first.set(r.length ? `${w}|${r.join('')}` : w, first.size);
}
const at = (t) => first.get(`${t.w}|${t.r.replace(/ /g, '')}`) ?? first.get(t.w) ?? 999;
[...taught].sort((a, b) => b.z - a.z).forEach((t, i) => { t.fq = i + 1; });
const spelled = new Map();
for (const t of taught) spelled.set(t.w, (spelled.get(t.w) || 0) + 1);

const words = [];
for (let lv = 1; lv <= LEVELS.length; lv++) {
  const list = taught.filter((t) => t.lv === lv).sort((a, b) => (lv === 1 ? at(a) - at(b) : a.fq - b.fq));
  list.forEach((t, ord) => {
    const entries = dict.entriesOf(t.w).filter((i) => dict.wordOf(i) === t.w);
    const entry = entries.find((i) => dict.pinyinOf(i) === t.r);
    if (entry === undefined) throw new Error(`${t.w} ${t.r} is not in the dictionary`);
    const name = dict.nameOf(entry);
    const w = { w: t.w, r: t.r, f: align(t.w, t.r), k: [], m: t.m, senses: [{ p: [t.p], x: [], g: t.m.join('; ') }], pos: [t.p], misc: [], cls: t.p, x: [], fq: t.fq, lv: LEVELS[lv - 1], id: idOf('word', `${t.w}|${t.r}`), ord };
    if (name !== t.w) w.b = name;
    if (spelled.get(t.w) > 1) w.amb = 1;
    if (t.t) w.t = t.t;
    if (t.sep) w.sep = 1;
    if (t.p === 'noun' && drill.mw.has(t.w)) w.mw = drill.mw.get(t.w);
    const d = drill.pack(t);
    if (d) { w.cj = 1; conj[w.id] = d; }
    // 东西 is dōngxi to everyone who records it; 得 could be any of three words.
    const a = rec.find(t.w, t.r, spelled.get(t.w) === 1 && name === t.w);
    if (a) audio[`${t.w}|${t.r}`] = a;
    words.push(w);
  });
}
const spoken = Object.keys(audio).length;
const byName = new Map(words.map((w) => [w.b || w.w, w]));
const lvN = (lv) => LEVELS.indexOf(lv);

// ---------------------------------------------------------------- sentences
const sentences = {};
const sentWords = {};
const usedBy = new Map(words.map((w) => [w.id, []]));
const unreadable = new Set();
function wordsOf(zh) {
  const toks = tokenize(zh).filter((t) => t.kind !== 'punct');
  for (const t of toks) if (t.kind === 'unknown' && hasHan(t.s)) unreadable.add(`${t.s} in ${zh}`);
  return toks;
}
const taughtIn = (toks) => [...new Set(toks.map((t) => byName.get(t.base)).filter(Boolean))];
function addSentence(sid, zh, en) {
  if (sentences[sid]) return;
  const ws = taughtIn(wordsOf(zh));
  sentences[sid] = [zh, en];
  sentWords[sid] = ws.map((w) => w.id);
  for (const w of ws) usedBy.get(w.id).push(sid);
}
// Written for the word: always its first example.
const own = new Map();
const give = (w, zh, en) => {
  const n = own.get(w.id)?.length || 0;
  const sid = `own-${w.id}${n ? `-${n}` : ''}`;
  addSentence(sid, zh, en);
  if (!sentWords[sid].includes(w.id)) sentWords[sid].push(w.id);
  if (!own.has(w.id)) own.set(w.id, []);
  own.get(w.id).push(sid);
};
const notCut = [];
let shared = '';
for (const f of fs.readdirSync(CONTENT).filter((x) => /^sentences-.*\.txt$/.test(x)).sort()) {
  for (const line of lines(f)) {
    // One sentence may have been written for several words: `first, second | …`.
    const [names_, zh, en] = cut(line);
    const cutInto = wordsOf(zh);
    names_.split(/\s*,\s*/).forEach((word, n) => {
      const w = byName.get(word) || words.find((x) => x.w === word || `${x.w} ${x.r}` === word);
      if (!w || !en) throw new Error(`${f}: ${word}: ${line}`);
      if (!cutInto.some((t) => t.base === (w.b || w.w))) notCut.push(`${word}: ${tokenize(zh).map((t) => t.s).join('/')}`);
      if (!n) { give(w, zh, en); shared = own.get(w.id).at(-1); return; }
      if (!sentWords[shared].includes(w.id)) sentWords[shared].push(w.id);
      own.set(w.id, [...(own.get(w.id) || []), shared]);
    });
  }
}
// The stories and the grammar examples were written for this course, so a
// word without a sentence of its own borrows from them before anything else.
const stories = readStories();
const grammar = new Map(LEVELS.map((lv) => [lv, readGrammar(lv.toLowerCase())]));
const ours = [];
for (const s of stories) s.lines.forEach((l, n) => ours.push({ sid: `story-${s.id}-${n}`, zh: l.ja, en: l.en, lv: s.lv }));
for (const [lv, list] of grammar) for (const g of list) g.x.forEach(([zh, en], n) => ours.push({ sid: `gram-${g.gid}-${n}`, zh, en, lv }));
const borrow = new Map();
for (const o of ours) {
  const toks = wordsOf(o.zh);
  if (toks.length > 16) continue;
  for (const w of taughtIn(toks)) {
    if (!borrow.has(w.id)) borrow.set(w.id, []);
    borrow.get(w.id).push({ ...o, n: toks.length });
  }
}
const reject = new Set(lines('reject.txt').flatMap((l) => l.split(/\s+/)).filter((x) => /^\d+$/.test(x)));
for (const line of fs.readFileSync(path.join(CACHE, 'cands.tsv'), 'utf8').split('\n')) {
  const [id, zh, en] = line.split('\t');
  if (!en || reject.has(id)) continue;
  const toks = tokenize(zh).filter((t) => t.kind !== 'punct');
  const known = toks.map((t) => byName.get(t.base)).filter(Boolean);
  const c = { id, zh, en, n: toks.length, known, strange: toks.length - known.length };
  for (const w of new Set(known)) (w.can ||= []).push(c);
}
const taken = new Map();
for (const w of words) {
  if (!own.has(w.id)) {
    const b = (borrow.get(w.id) || []).filter((o) => fits(w, o.en))
      .sort((x, y) => names(w, y.en) - names(w, x.en) || Math.abs(lvN(x.lv) - lvN(w.lv)) - Math.abs(lvN(y.lv) - lvN(w.lv)) || x.n - y.n)[0];
    if (b) { addSentence(b.sid, b.zh, b.en); own.set(w.id, [b.sid]); }
  }
  const want = Math.max(0, 3 - (own.get(w.id)?.length || 0));
  const picked = (w.can || []).filter((c) => fits(w, c.en))
    .map((c) => ({ c, cost: c.known.filter((k) => k !== w && lvN(k.lv) > lvN(w.lv)).length * 2 + c.strange * 2.5 + Math.abs(c.n - 6) * 0.5 + (taken.get(c.id) || 0) * 2 }))
    .sort((a, b) => a.cost - b.cost).slice(0, want).map((x) => x.c);
  for (const c of picked) { taken.set(c.id, (taken.get(c.id) || 0) + 1); addSentence(`tatoeba-${c.id}`, c.zh, c.en); }
  w.sids = [...(own.get(w.id) || []), ...picked.map((c) => `tatoeba-${c.id}`)];
  w.x = w.sids.map((sid) => [...sentences[sid], sid]);
  delete w.can;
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

// ---------------------------------------------------------------- characters, sounds
const deck = hanziDeck(words.map((w) => ({ ...w, lv: lvN(w.lv) + 1 })), idOf, LEVELS);
const record = (w, r) => {
  if (audio[`${w}|${r}`]) return;
  const a = r.includes(' ') ? rec.find(w, r) : rec.syllable(r);
  if (a) audio[`${w}|${r}`] = a;
};
for (const k of deck.rows) if (k.py[0]) record(k.c, k.py[0]);
const chart = pinyinChart(record, (r) => !!rec.syllable(r));

// ---------------------------------------------------------------- write
console.log('');
const index = { generated: new Date().toISOString().slice(0, 10), levels: [] };
for (const lv of LEVELS) {
  const l = lv.toLowerCase();
  const vocab = words.filter((w) => w.lv === lv);
  const hs = deck.rows.filter((r) => r.lv === lv);
  const gr = grammar.get(lv).map((g) => ({ ...g, lv, id: idOf('grammar', g.gid) }));
  write(`levels/${l}/vocab.json`, vocab);
  write(`levels/${l}/hanzi.json`, hs);
  write(`levels/${l}/grammar.json`, gr);
  index.levels.push({ level: lv, vocab: vocab.length, kanji: hs.length, grammar: gr.length });
}
write('index.json', index);
write('pinyin.json', chart);
write('conjugations.json', conj);
write('sentences.json', sentences);
write('sentence-words.json', sentWords);
write('i1.json', i1);
write('audio.json', audio);
write('stories/index.json', stories.map((s) => ({ id: s.id, title: s.title, lv: s.lv, lines: s.lines.length, topic: s.topic })));
for (const s of stories) write(`stories/${s.id}.json`, s);
const t = buildTracks(write, wordsOf);
fs.writeFileSync(idFile, `${JSON.stringify(ids, null, 0).replace(/,"/g, ',\n"')}\n`);

const without = LEVELS.map((lv) => `${lv} ${words.filter((w) => w.lv === lv && !w.x.length).length}/${words.filter((w) => w.lv === lv).length}`).join(', ');
console.log(`\n  ${words.length} words, ${deck.rows.length} characters, ${index.levels.reduce((a, l) => a + l.grammar, 0)} grammar points, ${Object.keys(sentences).length} sentences, ${stories.length} stories`);
console.log(`  ${spoken} words with a recording (${rec.count.word} word files, ${rec.count.syllable} syllables, ${rec.count.commons} from Commons); without an example: ${without}`);
console.log(`  ${Object.keys(conj).length} words in the pattern drill; ${t.tracks} tracks, ${t.items} items, ${t.forms} marked regional forms; ${(bytes / 1048576).toFixed(1)} M characters in all`);
if (drill.left().length) console.log(`  in the drill or measure lists but not taught: ${drill.left().join(' ')}`);
if (unreadable.size) console.log(`  cannot read: ${[...unreadable].slice(0, 60).join(' · ')}`);
if (notCut.length) console.log(`  example does not show its word (${notCut.length}): ${notCut.slice(0, 80).join(' · ')}`);
if (process.argv.includes('--missing')) fs.writeFileSync(path.join(CACHE, 'missing.txt'), words.filter((w) => !w.x.length).map((w) => `${w.lv}|${w.b || w.w}|${w.m.join('; ')}|${w.cls}`).join('\n'));
if (process.argv.includes('--hanzi')) fs.writeFileSync(path.join(CACHE, 'guessed.txt'), deck.guessed.sort((a, b) => a[0] - b[0]).map((g) => g.join(' | ')).join('\n'));
