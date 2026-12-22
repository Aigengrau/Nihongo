// Everything the app loads for Korean: app/data/ko/**.
//
//   node build/ko/dict.mjs        the learners' dictionary + frequency lists -> build/cache/ko/dict.json
//   node build/ko/pick.mjs        -> Tatoeba sentences worth showing
//   node build/ko/build.mjs       this
//
// What is taught, and what it means, is in build/ko/content, written by hand.
import fs from 'node:fs';
import path from 'node:path';
import * as dict from '../../app/js/lang/ko/dict.js';
import { tokenize } from '../../app/js/lang/ko/tokenize.js';
import { align, romanize, HANGUL } from '../../app/js/lang/ko/text.js';
import { CACHE, CONTENT, LEVELS, OUT, lines, taughtWith } from './lib.mjs';
import { readGrammar } from './grammar.mjs';
import { readStories } from './stories.mjs';
import { hangul } from './hangul.mjs';
import { recordings } from './audio.mjs';
import { families } from './roots.mjs';
import { fits, names } from './match.mjs';
import { buildTracks } from './tracks.mjs';

let bytes = 0;
const say = !process.argv.includes('--quiet');
const write = (rel, obj) => {
  const file = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const s = JSON.stringify(obj);
  fs.writeFileSync(file, s);
  bytes += Buffer.byteLength(s);
  if (say) console.log(`  ${rel.padEnd(30)} ${(Buffer.byteLength(s) / 1024).toFixed(0).padStart(6)} KB`);
};
// A learner's cards are keyed by word id, so an id, once given, is never given
// again or moved: new words get new numbers, whatever order the lists are in.
const idFile = path.join(CONTENT, 'ids.json');
const ids = fs.existsSync(idFile) ? JSON.parse(fs.readFileSync(idFile, 'utf8')) : { word: {}, root: {}, grammar: {} };
const top = {};
const idOf = (kind, k) => {
  const m = ids[kind];
  if (m[k] === undefined) { top[kind] ??= Math.max(-1, ...Object.values(m)); m[k] = ++top[kind]; }
  return m[k];
};
const cut = (l) => l.split(' | ').map((x) => x.trim());

const dictFile = fs.readFileSync(path.join(CACHE, 'dict.json'), 'utf8');
dict.use(JSON.parse(dictFile));
fs.mkdirSync(path.join(OUT, 'dict'), { recursive: true });
fs.writeFileSync(path.join(OUT, 'dict/common.json'), dictFile);
const rows = JSON.parse(fs.readFileSync(path.join(CACHE, 'rows.json'), 'utf8'));
const taught = taughtWith(dict);
const rec = recordings();
const audio = {};
const conj = {};

// ---------------------------------------------------------------- words
// T1 is in teaching order — greetings, people, first verbs. Above it the
// commonest word is the most useful one to meet next.
taught.forEach((t, n) => { t.n = n; t.pm = rows[t.i].pm || 0; });
[...taught].sort((a, b) => b.pm - a.pm || a.n - b.n).forEach((t, i) => { t.rank = i + 1; });
const hint = new Map(lines('hints.txt').map((l) => { const at = l.indexOf(' '); return [+l.slice(0, at), l.slice(at + 1).trim()]; }));
const drillList = (k) => new Set(lines('drill.txt').filter((l) => l.startsWith(`${k}:`)).flatMap((l) => l.slice(k.length + 1).trim().split(/\s+/)));
const happens = drillList('happens'); const skip = drillList('skip');
const NOT_ON_PURPOSE = ['want', 'please', 'may', 'dont', 'shall', 'try', 'favour', 'plan', 'inorder', 'busy', 'now'];
const NEG = { 있다: '없어요', 알다: '몰라요', 재미있다: '재미없어요', 맛있다: '맛없어요', 멋있다: '안 멋있어요' };
/** Spelled the same, said differently (잠자리: a bed, a dragonfly): no telling whose recording it is. */
const oneSound = (w) => new Set(dict.lookupExact(w).map((e) => e.kana[0])).size < 2;
const spelled = new Map();
for (const t of taught) spelled.set(t.w, (spelled.get(t.w) || 0) + 1);

const words = [];
let nounsDrilled = 0;
for (const lv of LEVELS) {
  const list = taught.filter((t) => t.lv === lv).sort((a, b) => (lv === 'T1' ? a.n - b.n : a.rank - b.rank));
  list.forEach((t, ord) => {
    const said = dict.saidOf(t.i);
    const row = rows[t.i];
    const w = { w: t.w, r: `${romanize(said, t.w)}${said !== t.w ? ` [${said}]` : ''}`, k: [], m: t.m, senses: [{ p: [t.p], x: [], g: t.m.join('; ') }], pos: [t.p], misc: [], cls: t.p, x: [], fq: t.rank, lv, id: idOf('word', t.id ? String(t.id) : `${t.w}|${t.p}`), ord };
    if (said !== t.w) w.f = align(t.w, said);
    if (t.name !== t.w) w.b = t.name;
    if (hint.has(t.id)) w.h = hint.get(t.id); else if (t.hint) w.h = t.hint;
    if (t.han) w.hj = t.han;
    if (t.id) w.kd = t.id;
    const verb = t.p === 'verb' || t.p === 'adjective';
    if (verb) {
      if (row.irr) w.ir = row.irr;
      const key = `${t.w}#${t.id}`;
      if (!skip.has(t.w) && !skip.has(key)) {
        const x = {};
        const no = [];
        if (happens.has(t.w) || happens.has(key) || (t.p === 'verb' && /^to be (?!in charge|good at)/.test(t.m[0]))) no.push(...NOT_ON_PURPOSE);
        if (NEG[t.w]) x.neg = NEG[t.w];
        if (/^(모르다|없다|못하다)$|없다$/.test(t.w)) no.push('neg');
        const base = t.w.slice(0, -2);
        if (t.p === 'verb' && t.w.endsWith('하다') && [...base].length > 1 && !/[아어여워와해려러]$/.test(base) && dict.lookupExact(base).some((e) => e.senses[0].pos[0] === 'noun')) x.noun = base;
        if (no.length) x.no = [...new Set(no)];
        conj[w.id] = [t.w, row.irr, verb && t.p === 'verb' ? 'v' : 'a', ...(Object.keys(x).length ? [x] : [])];
        w.cj = 1;
      }
    } else if (t.p === 'noun' && lv === 'T1' && nounsDrilled < 110 && ord % 3 === 0) { conj[w.id] = [t.w, '', 'n']; w.cj = 1; nounsDrilled++; }
    const a = oneSound(t.w) && rec.find(t.w);
    if (a) audio[`${t.w}|${w.r}`] = a;
    w.sure = dict.lookupExact(t.w).length < 2;
    w.did = t.id;
    words.push(w);
  });
}
const spoken = Object.keys(audio).length;
const byName = new Map(words.map((w) => [w.b || w.w, w]));
const byDict = new Map(words.filter((w) => w.did).map((w) => [w.did, w]));
const lvN = (lv) => LEVELS.indexOf(lv);
// 약속하다 is taught as 약속.
const wordFor = (base) => byName.get(base) || (/.(하다|되다)$/.test(base) ? byName.get(base.slice(0, -2)) : undefined);

// ---------------------------------------------------------------- sentences
const sentences = {};
const sentWords = {};
const usedBy = new Map(words.map((w) => [w.id, []]));
const unreadable = new Set();
function wordsOf(ko, note = true) {
  const toks = tokenize(ko).filter((t) => t.kind !== 'punct');
  if (note) for (const t of toks) if (t.kind === 'unknown' && HANGUL.test(t.s)) unreadable.add(`${t.s} in ${ko}`);
  return toks;
}
const taughtIn = (toks) => [...new Set(toks.map((t) => wordFor(t.base)).filter(Boolean))];
function addSentence(sid, ko, en) {
  if (sentences[sid]) return;
  const ws = taughtIn(wordsOf(ko));
  sentences[sid] = [ko, en];
  sentWords[sid] = ws.map((w) => w.id);
  for (const w of ws) usedBy.get(w.id).push(sid);
}
// Written, or translated, for the word: always its first example.
const own = new Map();
const notSeen = [];
const pool = [];                       // the same sentences, for any other word that stands in them
for (const f of fs.readdirSync(CONTENT).filter((x) => /^sentences-\d+\.txt$/.test(x)).sort()) {
  for (const line of lines(f)) {
    // One sentence may have been written for several words: `first, second | …`.
    const [names_, ko, en] = cut(line);
    if (!en) throw new Error(`${f}: ${line}`);
    const targets = /^\d+\./.test(names_) ? [byDict.get(parseInt(names_, 10))] : names_.split(/\s*,\s*/).map((x) => { const [n, id] = x.split('#'); return id ? byDict.get(+id) : byName.get(n) || words.find((y) => y.w === n); });
    if (targets.some((x) => !x)) throw new Error(`${f}: not taught: ${line}`);
    const first = targets[0];
    const n = own.get(first.id)?.length || 0;
    const sid = `own-${first.id}${n ? `-${n}` : ''}`;
    const seen = taughtIn(wordsOf(ko));
    addSentence(sid, ko, en);
    pool.push({ sid, ko, en, seen });
    for (const w of targets) {
      if (!seen.includes(w)) notSeen.push(`${w.w}: ${ko}`);
      if (!sentWords[sid].includes(w.id)) { sentWords[sid].push(w.id); usedBy.get(w.id).push(sid); }
      if (!own.has(w.id)) own.set(w.id, []);
      own.get(w.id).push(sid);
    }
  }
}
// The stories and the grammar examples were written for this course, so a
// word without a sentence of its own borrows from them before anything else.
const stories = readStories();
const grammar = new Map(LEVELS.map((lv) => [lv, readGrammar(lv.toLowerCase())]));
const borrow = new Map();
const lend = (o, seen, n, weight) => { for (const w of seen) { if (!borrow.has(w.id)) borrow.set(w.id, []); borrow.get(w.id).push({ ...o, n, weight }); } };
for (const s of stories) s.lines.forEach((l, n) => { const t = wordsOf(l.ja); if (t.length <= 16) lend({ sid: `story-${s.id}-${n}`, ko: l.ja, en: l.en }, taughtIn(t), t.length, Math.abs(lvN(s.lv))); });
for (const [lv, list] of grammar) for (const g of list) g.x.forEach(([ko, en], n) => { const t = wordsOf(ko); if (t.length <= 16) lend({ sid: `gram-${g.gid}-${n}`, ko, en }, taughtIn(t), t.length, lvN(lv)); });
for (const p of pool) lend(p, p.seen, wordsOf(p.ko, false).length, 0);
/** Common slips of spelling and spacing: a learner should not copy them. */
const L = '[' + Array.from({ length: 11172 }, (_, i) => i).filter((i) => i % 28 === 8).map((i) => String.fromCharCode(0xac00 + i)).join('') + ']';
const SLIPS = [/너가/, /(?<![이니])에요/, /[가-힣]지마(?=[ .!,?]|$)/, new RegExp(`${L}(거(야|예요|다|지|니|에요)|텐데|께)`), new RegExp(`${L} 지(도|는|를)?(?=[ .,?]|$)`),
  /고있|몇(년|시간|살|명)|[가-힣] ?십시요/, /(^| )안(하|해|돼|된|되|보이)/, /(개|명|것|번|생각) 밖에/, /때 마다/, /[^이그저]는것|는걸|할것|할수|을수/, /(다섯|여섯|두|세)(권|살|명|조각)/,
  /(운전|거짓말|결정|오해|이야기|축하|공부|설거지|확인|시작|도망|전화|연락) (하|합|해|했|할|한|치|친|쳤)/, /내친구|우리회사|그사람|해야할|사야할/, /업서|종아/];
const misspelled = (ko) => SLIPS.some((r) => r.test(ko));
const reject = new Set(lines('reject.txt').flatMap((l) => l.split(/\s+/)).filter((x) => /^\d+$/.test(x)));
for (const line of fs.readFileSync(path.join(CACHE, 'cands.tsv'), 'utf8').split('\n')) {
  const [id, ko, en] = line.split('\t');
  if (!en || reject.has(id) || misspelled(ko)) continue;
  const toks = wordsOf(ko, false);
  const known = toks.map((t) => wordFor(t.base)).filter(Boolean);
  const c = { id, ko, en, n: toks.length, known, strange: toks.filter((t) => t.kind !== 'particle' && t.base !== '이다').length - known.length };
  for (const w of new Set(known)) (w.can ||= []).push(c);
}
const taken = new Map();
const byId = new Map(words.map((w) => [w.id, w]));
for (const w of words) {
  const mine = own.get(w.id) || [];
  const b = (borrow.get(w.id) || []).filter((o) => !mine.includes(o.sid) && (fits(w, o.en) || (w.sure && !mine.length)))
    .sort((x, y) => names(w, y.en) - names(w, x.en) || Math.abs(x.weight - lvN(w.lv)) - Math.abs(y.weight - lvN(w.lv)) || x.n - y.n);
  if (!mine.length && b.length) { addSentence(b[0].sid, b[0].ko, b[0].en); mine.push(b.shift().sid); }
  const picked = (w.can || []).filter((c) => fits(w, c.en))
    .map((c) => ({ c, cost: c.known.filter((k) => k !== w && lvN(k.lv) > lvN(w.lv)).length * 2 + c.strange * 2.5 + Math.abs(c.n - 6) * 0.5 + (taken.get(c.id) || 0) * 2 }))
    .sort((a, b2) => a.cost - b2.cost).slice(0, Math.max(0, 3 - mine.length)).map((x) => x.c);
  for (const c of picked) { taken.set(c.id, (taken.get(c.id) || 0) + 1); addSentence(`tatoeba-${c.id}`, c.ko, c.en); }
  w.sids = [...mine, ...picked.map((c) => `tatoeba-${c.id}`)];
  while (w.sids.length < 2 && b.length) { const o = b.shift(); addSentence(o.sid, o.ko, o.en); w.sids.push(o.sid); }
  // Its own sentence first, then the easiest: short, with no word from a later level.
  const mineOwn = new Set(own.get(w.id) || []);
  const hard = (sid) => (mineOwn.has(sid) ? -100 : 0) + sentences[sid][0].length * 0.1 + Math.max(0, ...sentWords[sid].map((id) => lvN(byId.get(id).lv) - lvN(w.lv))) * 3;
  w.sids.sort((x, y) => hard(x) - hard(y));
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
}

// ---------------------------------------------------------------- word families
const fam = families(taught);
const wordOfTaught = new Map(taught.map((t) => [t, words.find((w) => w.id === idOf('word', t.id ? String(t.id) : `${t.w}|${t.p}`))]));
const roots = []; const never = [];
for (const l of lines('roots.txt')) {
  const [c, m, list] = cut(l);
  const ws = []; const also = [];
  if (list) for (const x of list.split(/\s+/)) { const w = wordFor(x) || words.find((y) => y.w === x); if (w) ws.push(w); else if (dict.lookupExact(x).length) also.push(x); else never.push(x); }
  else for (const t of fam.get(c) || []) { const w = wordOfTaught.get(t); if (!ws.some((y) => y.w === w.w.replace(/(하다|되다)$/, '') || w.w === y.w.replace(/(하다|되다)$/, ''))) ws.push(w); }
  if (ws.length < 2) { never.push(`(${c})`); continue; }          // a family of one teaches nothing
  const sorted = [...new Set(ws)].sort((a, b) => lvN(a.lv) - lvN(b.lv) || a.fq - b.fq);
  for (const w of sorted) (w.rt ||= []).push(c);
  // Taught as soon as three of its words are: that is when the pattern shows.
  roots.push({ c, lv: sorted[Math.min(2, sorted.length - 1)].lv, fq: 0, m: m.split(/;\s*/), v: sorted.map((w) => w.id), fam: [...sorted.map((w) => w.w), ...also], weight: sorted.reduce((a, w) => a + 1 / (w.fq + 20), 0), id: idOf('root', c) });
}
roots.sort((a, b) => b.weight - a.weight).forEach((x, i) => { x.fq = i + 1; delete x.weight; });
for (const w of words) { delete w.sids; delete w.sure; delete w.did; if (w.rt?.length > 4) w.rt = w.rt.slice(0, 4); }

// ---------------------------------------------------------------- write
if (say) console.log('');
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
write('hangul.json', hangul());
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
console.log(`\n  ${words.length} words, ${roots.length} families, ${index.levels.reduce((a, l) => a + l.grammar, 0)} grammar points, ${Object.keys(sentences).length} sentences (${Object.keys(sentences).filter((s) => s.startsWith('tatoeba')).length} from Tatoeba), ${stories.length} stories`);
console.log(`  ${spoken} words with a recording; without an example: ${without}`);
console.log(`  ${Object.keys(conj).length} words in the drill; ${t.tracks} tracks, ${t.items} items, ${t.forms} marked regional forms; ${(bytes / 1048576).toFixed(1)} MB`);
console.log(`  voices: ${[...rec.speakers].sort((a, b) => b[1] - a[1]).map(([w, n]) => `${w} ${n}`).join(', ')}`);
if (never.length) console.log(`  left out of the families: ${never.join(' ')}`);
if (unreadable.size) console.log(`  cannot read (${unreadable.size}): ${[...unreadable].slice(0, 60).join(' · ')}`);
if (notSeen.length) console.log(`  example does not show its word (${notSeen.length}): ${notSeen.slice(0, 60).join(' · ')}`);
if (process.argv.includes('--missing')) console.log(words.filter((w) => !w.x.length).map((w) => `${w.lv} ${w.b || w.w} ${w.m.join('; ')}`).join('\n'));
if (process.argv.includes('--tatoeba')) fs.writeFileSync(path.join(CACHE, 'chosen.txt'), Object.entries(sentences).filter(([s]) => s.startsWith('tatoeba')).map(([s, [k, e]]) => `${s.slice(8)} ${k} | ${e}`).join('\n'));
