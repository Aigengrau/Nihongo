// Everything the app loads for Arabic: app/data/ar/**.
//
//   node build/ar/lexicon.mjs     Wiktionary -> build/cache/ar/lexicon.json
//   node build/ar/dict.mjs        -> dict.json and rows.json (every word, how common)
//   node build/ar/pick.mjs        -> sentences worth showing
//   python build/ar/fetch/vowel.py   vowels proposed for them
//   node build/ar/build.mjs       this
//
// What is taught, and what it means, is in build/ar/content, written by hand.
import fs from 'node:fs';
import path from 'node:path';
import * as dict from '../../app/js/lang/ar/dict.js';
import { tokenize } from '../../app/js/lang/ar/tokenize.js';
import { strip, key, split } from '../../app/js/lang/ar/text.js';
import { KEYS } from '../../app/js/lang/ar/conj.js';
import { translit } from './translit.mjs';
import { CACHE, CONTENT, OUT, readWords } from './lib.mjs';
import { readGrammar } from './grammar.mjs';
import { readStories } from './stories.mjs';
import { alphabet } from './alphabet.mjs';
import { recordings } from './audio.mjs';
import { fits } from './match.mjs';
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
const taught = readWords(/^[abc][12]-/);
const rec = recordings(rows);

// ---------------------------------------------------------------- words
const FORM = { i: 'I', ii: 'II', iii: 'III', iv: 'IV', v: 'V', vi: 'VI', vii: 'VII', viii: 'VIII', ix: 'IX', x: 'X' };
const lvOf = (t) => t.at.slice(0, 2).toUpperCase();
const ranked = [...taught].sort((a, b) => (rowOf.get(`${b.w}|${b.p}`).pm || 0) - (rowOf.get(`${a.w}|${a.p}`).pm || 0));
const rankOf = new Map(ranked.map((t, i) => [t, i + 1]));
const bareCount = new Map();
for (const t of taught) bareCount.set(key(t.w), (bareCount.get(key(t.w)) || 0) + 1);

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
    const f = r.forms || {};
    const w = { w: t.w, r: r.r, k: [], m: t.m, senses: [{ p: [t.p], x: [], g: t.m.join('; ') }], pos: [t.p], misc: [], cls: t.p, x: [], fq: rankOf.get(t), lv, id: idOf('word', `${t.w}|${t.p}`), ord };
    if (r.root) w.rt = r.root;
    if (t.p !== 'verb' && f.plural) w.pl = f.plural;
    if (t.p === 'adjective' && f.fem) w.fm = f.fem;
    if (t.p === 'verb' && f.pres_he) w.pr = f.pres_he;
    if (t.p === 'noun') { const g = r.g1 || (/ة$/.test(t.w) ? 'f' : ''); if (g === 'm' || g === 'f') w.g = g; }
    if (t.p === 'verb' && FORM[r.fo]) w.fo = FORM[r.fo];
    if (bareCount.get(key(t.w)) > 1) w.amb = 1;
    const forms = KEYS.map((k) => f[k] || '');
    if (forms.some(Boolean)) {
      w.cj = 1;
      conj[w.id] = [t.p === 'verb' ? `verb${w.fo ? `, form ${w.fo}` : ''}` : t.p, forms.join('|')];
    }
    const a = rec.find(r);
    if (a) audio[`${w.w}|${w.r}`] = a;
    w.own = t.x;
    words.push(w);
  });
}
const byWord = new Map();
for (const w of words) if (!byWord.has(w.w)) byWord.set(w.w, w);

// ---------------------------------------------------------------- sentences
/**
 * Vowels for a sentence that came without them. The model's are kept on a word
 * only where the dictionary has a word that reads exactly so; the last vowel —
 * case, which nobody says at a pause — is left off; and where the two disagree
 * the word stays bare, the way Arabic is normally printed.
 */
const PLAIN = { 'هذا': 'هٰذَا', 'هذه': 'هٰذِهِ', 'ذلك': 'ذٰلِكَ', 'هؤلاء': 'هٰؤُلَاءِ', 'لكن': 'لٰكِنْ', 'لكنه': 'لٰكِنَّهُ', 'لكنها': 'لٰكِنَّهَا', 'لكني': 'لٰكِنِّي', 'لكنني': 'لٰكِنَّنِي', 'أولئك': 'أُولٰئِكَ', 'هكذا': 'هٰكَذَا', 'الله': 'اللّٰه' };
const agrees = (some, full) => {
  const a = split(some.normalize('NFC')); const b = split(full.normalize('NFC'));
  return a.length === b.length && a.every(([c, m], i) => c === b[i][0] && [...m].every((x) => b[i][1].includes(x) || i === a.length - 1 || (x === 'ْ' && !b[i][1])));
};
const said = (i, en) => { const w = byWord.get(dj.e[i][0]); return !!w && fits(w, en); };
const NOMINAL = new Set(['noun', 'adjective', 'name', 'numeral']);
const SUN = /[تثدذرزسشصضطظلن]/;
/** Our own vowels for a word that stands there as listed, behind its little words. */
function fromDict(word, hit) {
  const stem = split(hit.stem);
  const front = word.slice(0, word.length - stem.length);
  if (hit.after.length || !hit.whole || !NOMINAL.has(dj.pos[dj.e[hit.i][2]])) return null;
  const m = /^([وف]?)([بلك]?)(ال|ل)?$/.exec(front);
  if (!m || (m[3] === 'ل' && m[2] !== 'ل')) return null;
  const l = stem.map(([c, v]) => [c, v]);
  let pre = (m[1] ? `${m[1]}َ` : '') + (m[2] ? m[2] + (m[2] === 'ك' ? 'َ' : 'ِ') : '');
  if (m[3]) {
    const sun = SUN.test(l[0][0]);
    pre += (m[3] === 'ال' ? 'ال' : 'ل') + (sun ? '' : 'ْ');
    if (sun) l[0][1] = `ّ${l[0][1]}`;
  }
  l[l.length - 1][1] = l[l.length - 1][1].replace(/[\u064B-\u0650]/g, '');
  return (pre + l.map(([c, v]) => c + v).join('')).normalize('NFC');
}
const BARE = new Map();
const left = (word, why) => { const k = `${word} ${why}`; BARE.set(k, (BARE.get(k) || 0) + 1); return word; };
function vowelled(bare, proposal, en) {
  const want = proposal.split(/\s+/);
  let n = 0;
  const out = bare.normalize('NFC').replace(/[ء-ْٰٱ]+/g, (word) => {
    const v = want[n++];
    const naked = strip(word);
    if (PLAIN[naked]) return PLAIN[naked];
    const p = /^([وف]?)([بلك]?)(.+)$/.exec(naked);
    if (p && PLAIN[p[3]] && p[3] !== 'الله') return `${p[1] ? `${p[1]}َ` : ''}${p[2] ? p[2] + (p[2] === 'ك' ? 'َ' : 'ِ') : ''}${PLAIN[p[3]]}`;
    const plain = dict.analyse(naked);
    const right = !!v && strip(v) === naked && (word === naked || agrees(word, v));
    const hits = right ? dict.analyse(v.normalize('NFC')) : [];
    // Which word it is, the English knows best: السلطة is “salad” or “power”.
    const named = plain.filter((c) => c.whole && said(c.i, en));
    if (word === naked && named.length && !(hits[0] && said(hits[0].i, en)) && new Set(named.map((c) => c.i)).size === 1) {
      const ours = fromDict(naked, named[0]);
      if (ours) return ours;
    }
    if (!hits.length) return right ? left(word, v) : word;
    // Otherwise it must be the word a reader would pick, or a clearly likely one.
    const gap = plain.length ? plain[0].score - (plain.find((c) => c.i === hits[0].i)?.score ?? -99) : 0;
    if (plain.length && plain[0].i !== hits[0].i && gap > 30 && !said(hits[0].i, en) && !hits.some((c) => c.i === plain[0].i)) return left(word, `${v} ${dj.e[hits[0].i][0]}≠${dj.e[plain[0].i][0]}`);
    const l = split(v.normalize('NFC'));
    const last = l[l.length - 1];
    const fixed = ['preposition', 'conjunction', 'pronoun', 'particle', 'adverb'].includes(dj.pos[dj.e[hits[0].i][2]]);
    // كَتَبْتُ and كَتَبْتَ differ in nothing else, so where the English agrees who
    // it is, that vowel stays.
    const who = last[0] === 'ت' && l.length > 2 && l[l.length - 2][1] === 'ْ' && { 'ُ': /\bI\b|\bI'/, 'َ': /\byou\b/i, 'ِ': /\byou\b/i }[last[1]];
    if (who && dj.pos[dj.e[hits[0].i][2]] === 'verb' && who.test(en)) return v.normalize('NFC');
    if (!fixed && !/[اى]/.test(last[0])) last[1] = last[1].replace(/[\u064B-\u0650]/g, '');
    return l.map(([c, m]) => c + m).join('').normalize('NFC');
  });
  // “and” is part of the next word; many writers leave a space after it.
  return out.replace(/(^|\s)(وَ?)\s+(?=[ء-ي])/g, '$1$2');
}

const sentences = {};
const sentWords = {};
const usedBy = new Map(words.map((w) => [w.id, []]));
const lvN = (lv) => LEVELS.indexOf(lv);
function addSentence(sid, ar, en) {
  if (sentences[sid]) return;
  const ws = [...new Set(tokenize(ar).map((t) => byWord.get(t.base)).filter(Boolean))];
  sentences[sid] = [ar, en];
  sentWords[sid] = ws.map((w) => w.id);
  for (const w of ws) usedBy.get(w.id).push(sid);
}
// Written for the word: always its first example.
const own = new Map();
const give = (w, ar, en, n = 0) => {
  const sid = `own-${w.id}${n ? `-${n}` : ''}`;
  addSentence(sid, ar, en);
  if (!sentWords[sid].includes(w.id)) sentWords[sid].push(w.id);
  if (!own.has(w.id)) own.set(w.id, []);
  own.get(w.id).push(sid);
};
for (const w of words) w.own.forEach(([ar, en], n) => give(w, ar, en, n));
for (const f of fs.readdirSync(CONTENT).filter((x) => /^sentences-.*\.txt$/.test(x)).sort()) {
  for (const line of fs.readFileSync(path.join(CONTENT, f), 'utf8').normalize('NFC').split(/\r?\n/)) {
    if (!line.trim() || line.startsWith('#')) continue;
    const [word, ar, en] = line.split('|').map((x) => x.trim());
    const w = byWord.get(word);
    if (!w || !en) throw new Error(`${f}: ${line}`);
    give(w, ar, en, own.get(w.id)?.length || 0);
  }
}
// The stories and the grammar examples are fully vowelled and checked, so a
// word without a sentence of its own borrows from them before anything else.
const stories = readStories();
const grammar = new Map(LEVELS.map((lv) => [lv, readGrammar(lv.toLowerCase())]));
const ours = [];
for (const s of stories) s.lines.forEach((l, n) => ours.push({ sid: `story-${s.id}-${n}`, ar: l.ja, en: l.en, lv: s.lv }));
for (const [lv, list] of grammar) for (const g of list) g.x.forEach(([ar, en], n) => ours.push({ sid: `gram-${g.gid}-${n}`, ar, en, lv }));
const borrow = new Map();
for (const o of ours) {
  const toks = tokenize(o.ar).filter((t) => t.kind !== 'punct');
  for (const w of new Set(toks.map((t) => byWord.get(t.base)).filter(Boolean))) {
    if (!borrow.has(w.id)) borrow.set(w.id, []);
    borrow.get(w.id).push({ ...o, n: toks.length });
  }
}
const proposal = new Map(fs.readFileSync(path.join(CACHE, 'vowelled.tsv'), 'utf8').split('\n').map((l) => l.split('\t')));
const reject = new Set(fs.readFileSync(path.join(CONTENT, 'reject.txt'), 'utf8').split(/\s+/).filter((x) => /^\d+$/.test(x)));
const cands = new Map();
let slips = 0;
for (const line of fs.readFileSync(path.join(CACHE, 'cands.tsv'), 'utf8').split('\n')) {
  const [id, bare, en] = line.split('\t');
  if (!en || reject.has(id)) continue;
  const ar = proposal.has(id) ? vowelled(bare, proposal.get(id), en) : bare;
  const toks = tokenize(ar).filter((t) => t.kind !== 'punct');
  // A word nobody has ever listed is a foreign name or a slip of the keyboard.
  // Names show in the English; the rest of these sentences stay out.
  if (toks.some((t) => t.kind === 'unknown') && !/[a-z,'’"“] ?["“]?[A-Z][a-z]/.test(en.replace(/\bI\b/g, '')) && !/^(Tom|Mary|[A-Z][a-z]+ (is|was|has|had))\b/.test(en)) { slips++; continue; }
  const known = toks.map((t) => byWord.get(t.base)).filter(Boolean);
  cands.set(id, { id, ar, en, n: toks.length, known, strange: toks.length - known.length, marks: (ar.match(/[\u064B-\u0652]/g) || []).length / ar.length });
}
for (const c of cands.values()) for (const w of new Set(c.known)) (w.can ||= []).push(c);
const taken = new Map();
for (const w of words) {
  if (!own.has(w.id)) {
    const b = (borrow.get(w.id) || []).filter((o) => fits(w, o.en)).sort((x, y) => Math.abs(lvN(x.lv) - lvN(w.lv)) - Math.abs(lvN(y.lv) - lvN(w.lv)) || x.n - y.n)[0];
    if (b) { addSentence(b.sid, b.ar, b.en); own.set(w.id, [b.sid]); }
  }
  const want = 3 - (own.get(w.id)?.length || 0);
  const list = (w.can || []).filter((c) => fits(w, c.en))
    .map((c) => ({ c, cost: c.known.filter((k) => k !== w && lvN(k.lv) > lvN(w.lv)).length * 2 + c.strange * 2.5 + Math.abs(c.n - 6) * 0.5 - c.marks * 6 + (taken.get(c.id) || 0) * 2 }))
    .sort((a, b) => a.cost - b.cost);
  const picked = [];
  for (const { c } of list) {
    if (picked.length >= want) break;
    picked.push(c);
    taken.set(c.id, (taken.get(c.id) || 0) + 1);
  }
  for (const c of picked) addSentence(`tatoeba-${c.id}`, c.ar, c.en);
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

// ---------------------------------------------------------------- roots
const glosses = new Map(fs.readFileSync(path.join(CONTENT, 'roots.txt'), 'utf8').split(/\r?\n/).filter((l) => l && !l.startsWith('#')).map((l) => { const [c, m] = l.split('|'); return [[...c].join(' '), m.split(/;\s*/)]; }));
const families = new Map();
for (const w of words) if (w.rt) { if (!families.has(w.rt)) families.set(w.rt, []); families.get(w.rt).push(w); }
const roots = [];
for (const [c, ws] of families) {
  const m = glosses.get(c);
  if (ws.length < 2) continue;                       // a family of one teaches nothing
  if (!m) { console.warn(`no meaning for the root ${c}: ${ws.map((w) => w.w).join(' ')}`); continue; }
  const sorted = [...ws].sort((a, b) => lvN(a.lv) - lvN(b.lv) || a.fq - b.fq);
  // Taught as soon as two of its words are: that is when the pattern shows.
  roots.push({ c, lv: sorted[1].lv, fq: 0, m, v: sorted.map((w) => w.id), fam: sorted.map((w) => w.w), weight: ws.reduce((a, w) => a + 1 / w.fq, 0), id: idOf('root', c) });
}
roots.sort((a, b) => b.weight - a.weight).forEach((r, i) => { r.fq = i + 1; delete r.weight; });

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
const t = buildTracks(write, { translit });
fs.writeFileSync(idFile, `${JSON.stringify(ids, null, 0).replace(/,"/g, ',\n"')}\n`);

const without = LEVELS.map((lv) => `${lv} ${words.filter((w) => w.lv === lv && !w.x.length).length}/${words.filter((w) => w.lv === lv).length}`).join(', ');
console.log(`\n  ${words.length} words, ${roots.length} roots, ${index.levels.reduce((a, l) => a + l.grammar, 0)} grammar points, ${Object.keys(sentences).length} sentences, ${stories.length} stories`);
console.log(`  ${Object.keys(audio).length} words with a recording; without an example: ${without}`);
console.log(`  ${t.tracks} tracks, ${t.items} items, ${t.forms} marked dialect forms; ${(bytes / 1048576).toFixed(1)} M characters in all`);
if (process.argv.includes('--missing')) fs.writeFileSync(path.join(CACHE, 'missing.txt'), words.filter((w) => !w.x.length).map((w) => `${w.lv}|${w.w}|${w.m.join('; ')}|${w.cls}`).join('\n'));
console.log(`  ${slips} outside sentences left out for a word in no dictionary`);
if (process.argv.includes('--bare')) console.log([...BARE].sort((a, b) => b[1] - a[1]).slice(0, 260).map(([k, n]) => `${k} ×${n}`).join(' | '));
