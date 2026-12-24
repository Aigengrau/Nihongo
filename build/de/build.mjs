// Everything the app loads for German: app/data/de/**.
//
//   node build/de/lexicon.mjs     Wiktionary -> build/cache/de/lexicon.jsonl
//   node build/de/dict.mjs        -> dict.json and rows.json (every word, how common)
//   node build/de/pick.mjs        -> sentences worth showing
//   node build/de/build.mjs       this
//
// What is taught, and what it means, is in build/de/content, written by hand.
import fs from 'node:fs';
import path from 'node:path';
import * as dict from '../../app/js/lang/de/dict.js';
import { tokenize } from '../../app/js/lang/de/tokenize.js';
import { reading, key } from '../../app/js/lang/de/text.js';
import { KEYS } from '../../app/js/lang/de/conj.js';
import { WITH_SEIN, DATIVE_SICH, PASSIVE } from './content/lexicon-fixes.mjs';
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
for (const t of taught) spelled.set(key(t.w), (spelled.get(key(t.w)) || 0) + 1);

/** A word or a phrase in beats, each word with the hint the dictionary keeps for it. */
const hints = new Map(); const loud = new Map();
for (const r of rows) if (!r.w.includes(' ')) { const k = r.w; if (!hints.has(k) || r.fq > loud.get(k)) { hints.set(k, r.said || ''); loud.set(k, r.fq); } }
const say = (text) => String(text).split(' ').map((w) => { const bare = w.replace(/[^\p{L}-]/gu, ''); return reading(w, hints.get(bare) ?? hints.get(key(bare)) ?? ''); }).filter(Boolean).join(' ');

const ART = { m: 'der', f: 'die', n: 'das', p: 'die' };
const PRON = { ich: ['mich', 'mir'], du: ['dich', 'dir'], er: ['sich', 'sich'], wir: ['uns', 'uns'], ihr: ['euch', 'euch'], sie: ['sich', 'sich'] };
/** Every form the drill can ask for, in the order of KEYS. */
function formsOf(t, r) {
  const m = r.main || {};
  const f = {};
  if (t.p === 'verb' && t.w === 'möchten') return { pres_ich: 'möchte', pres_du: 'möchtest', pres_er: 'möchte', pres_wir: 'möchten', pres_ihr: 'möchtet', pres_sie: 'möchten' };
  if (t.p === 'verb' && m.pres_ich) {
    const self = /^sich /.test(t.w);
    const bare = t.w.replace(/^sich /, '');
    // ich ziehe mich an: the pronoun goes behind the verb and before the front piece.
    const put = (form, who) => { if (!self || !form) return form; const [a, ...rest] = form.split(' '); return [a, PRON[who][DATIVE_SICH.has(t.w) ? 1 : 0], ...rest].join(' '); };
    for (const w of ['ich', 'du', 'er', 'wir', 'ihr', 'sie']) for (const k of ['pres', 'pret']) f[`${k}_${w}`] = put(m[`${k}_${w}`], w);
    // würde gehen is what people say; only the short everyday ones are drilled as one word.
    if (/^(?:sein|haben|werden|können|müssen|dürfen|sollen|wollen|wissen|geben|gehen|kommen|lassen|finden|brauchen|bleiben|tun)$/.test(bare)) for (const w of ['ich', 'du', 'er', 'wir', 'ihr', 'sie']) f[`k2_${w}`] = put(m[`k2_${w}`], w);
    f.part = m.part;
    const sein = !self && (r.aux === 'sein' || WITH_SEIN.has(bare));
    if (m.part) f.perf = `${sein ? 'ist' : 'hat'} ${self ? 'sich ' : ''}${m.part}`;
    const modal = /^(?:können|müssen|dürfen|sollen|wollen|mögen)$/.test(bare);
    if (m.cmd_du && !modal) {
      f.cmd_du = put(m.cmd_du, 'du'); f.cmd_ihr = put(m.cmd_ihr, 'ihr');
      const [a, ...rest] = (bare === 'sein' ? 'seien' : m.pres_sie).split(' ');
      f.cmd_sie = [a, 'Sie', ...(self ? ['sich'] : []), ...rest].join(' ');
    }
    f.zu = `${self ? 'sich ' : ''}${m.zu && !m.zu.includes(' ') ? m.zu : `zu ${bare}`}`;
    if (!self && PASSIVE.has(bare) && m.part) f.pass = `wird ${m.part}`;
    f.k1_er = put(m.k1_er, 'er');
    f.ger = m.ger;
    if (/^(?:regnen|schneien|geschehen|passieren|gelingen|sich ereignen|stattfinden|klappen)$/.test(t.w)) for (const k of Object.keys(f)) if (/_(?:ich|du|wir|ihr|sie)$/.test(k) || k.startsWith('cmd')) delete f[k];
  }
  if (t.p === 'noun' && r.gen !== 'p') {
    if (m.plural && m.plural !== t.w) f.plural = m.plural;
    if (/[mn]/.test(r.gen) && m.gen && !r.adjn) f.gen = `des ${m.gen}`;
    if (m.plural && m.datpl && m.datpl !== m.plural) f.datpl = m.datpl;
    if (r.gen === 'm' && !r.adjn && m.dat && m.dat !== t.w && m.dat === m.acc) f.dat = m.dat;
  }
  if (t.p === 'adjective') {
    const stem = m.adj_m?.replace(/er$/, '');
    if (stem && !/^(?:lila|rosa|orange)$/.test(t.w)) { f.adj_m = `${stem}er`; f.adj_f = `${stem}e`; f.adj_n = `${stem}es`; f.adj_acc = `${stem}en`; }
    if (m.comp && m.sup) { f.comp = m.comp; f.sup = m.sup; }
  }
  return f;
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
    const f = formsOf(t, r);
    const g = t.p === 'noun' ? r.gen : '';
    const art = !g ? '' : r.adjn ? 'ein' : ART[g];
    if (t.p === 'noun' && !art) throw new Error(`${t.w}: which gender? (${g})`);
    const beats = t.w.includes(' ') ? say(t.w) : reading(t.w, r.said || '');
    const w = { w: t.w, r: `${art ? `${art} ` : ''}${beats}`, k: [], m: t.m, senses: [{ p: [t.p], x: [], g: t.m.join('; ') }], pos: [t.p], misc: [], cls: t.p, x: [], fq: rankOf.get(t), lv, id: idOf('word', `${t.w}|${t.p}`), ord };
    if (g) w.g = g;
    if (f.plural) w.pl = f.plural;
    if (f.pres_er) w.pr = f.pres_er;
    if (f.pret_er) w.pt = f.pret_er;
    if (f.perf) w.pf = f.perf;
    if (f.comp && f.comp !== `${t.w}er`) w.cm = `${f.comp}, ${f.sup}`;
    if (spelled.get(key(t.w)) > 1) w.amb = 1;
    const list2 = KEYS.map((k) => f[k] || '');
    if (list2.some(Boolean)) {
      w.cj = 1;
      const kind = t.p !== 'verb' ? t.p : /^sich /.test(t.w) ? 'verb with sich' : r.sep ? 'verb that comes apart' : f.pret_er && !/te$/.test(f.pret_er) ? 'strong verb' : 'verb';
      conj[w.id] = [kind, list2.join('|')];
    }
    const a = rec.find(t.w, r.a || (/^sich \S+$/.test(t.w) ? rowOf.get(`${t.w.slice(5)}|verb`)?.a : []) || []);
    if (a) audio[`${w.w}|${w.r}`] = a;
    w.own = t.x;
    words.push(w);
  });
}
// Two words can be spelled alike (sein: to be, his): the English tells which.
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
  const ws = [...new Set(tokenize(es).map((t) => !t.made && wordIn(t.base, en)).filter(Boolean))];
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
    const [es1, part] = word.split('/');                 // sein/determiner: two words spelled alike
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
  for (const w of new Set(toks.map((t) => !t.made && wordIn(t.base, o.en)).filter(Boolean))) {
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
  const known = toks.map((t) => !t.made && wordIn(t.base, en)).filter(Boolean);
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
  // “Ich habe ein Haus gebaut” and “Er hat ein Haus gebaut” teach one thing, not
  // two: a near-twin of an example already chosen waits until nothing else is left.
  const twin = (c, d) => { const a = new Set(c.known); const b = new Set(d.known); a.delete(w); b.delete(w);
    const both = [...a].filter((x) => b.has(x)).length; return both / Math.max(1, Math.min(a.size, b.size)) > 0.6; };
  const late = [];
  for (const { c } of list) if (late.length < 40 && picked.length < want) { if (picked.some((d) => twin(c, d))) late.push(c); else picked.push(c); }
  if (picked.length < 2) picked.push(...late.slice(0, 2 - picked.length));
  for (const c of picked.splice(0)) {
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
write('alphabet.json', alphabet(say));
write('conjugations.json', conj);
write('sentences.json', sentences);
write('sentence-words.json', sentWords);
write('i1.json', i1);
write('audio.json', audio);
write('stories/index.json', stories.map((s) => ({ id: s.id, title: s.title, lv: s.lv, lines: s.lines.length, topic: s.topic })));
for (const s of stories) write(`stories/${s.id}.json`, s);
const t = buildTracks(write, say);
fs.writeFileSync(idFile, `${JSON.stringify(ids, null, 0).replace(/,"/g, ',\n"')}\n`);

const without = LEVELS.map((lv) => `${lv} ${words.filter((w) => w.lv === lv && !w.x.length).length}/${words.filter((w) => w.lv === lv).length}`).join(', ');
console.log(`\n  ${words.length} words, ${roots.length} families, ${index.levels.reduce((a, l) => a + l.grammar, 0)} grammar points, ${Object.keys(sentences).length} sentences, ${stories.length} stories`);
console.log(`  ${Object.keys(audio).length} words with a recording; without an example: ${without}`);
console.log(`  ${t.tracks} tracks, ${t.items} items, ${t.forms} marked regional forms; ${(bytes / 1048576).toFixed(1)} M characters in all`);
if (process.argv.includes('--missing')) fs.writeFileSync(path.join(CACHE, 'missing.txt'), words.filter((w) => !w.x.length).map((w) => `${w.lv}|${w.w}|${w.m.join('; ')}|${w.cls}`).join('\n'));
console.log(`  voices: ${[...rec.speakers].sort((a, b) => b[1] - a[1]).map(([w, n]) => `${w} ${n}`).join(', ')}`);
if (NEVER.size) console.log(`  left out of the families, in no dictionary: ${[...NEVER].join(' ')}`);
