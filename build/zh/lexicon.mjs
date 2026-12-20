// The raw sources -> build/cache/zh/taught.json (the words of the six levels)
// and entries.json (every word the phone can look up).
//   node build/zh/lexicon.mjs [--show 3]    print level 3 as `word pinyin part = meaning`
import fs from 'node:fs';
import path from 'node:path';
import { fold, hasHan } from '../../app/js/lang/zh/text.js';
import { CACHE, CONTENT, RAW, cedict, jieba, syllabus, lines, cut, LEVELS } from './lib.mjs';

const PART = { N: 'noun', V: 'verb', Adj: 'adjective', Adv: 'adverb', Pron: 'pronoun', Pr: 'pronoun', Num: 'number', M: 'measure word', Prep: 'preposition', Conj: 'conjunction', Aux: 'particle', Intj: 'interjection', Prefix: 'prefix', Suffix: 'suffix', Ono: 'sound' };
const JIEBA = { n: 'noun', nr: 'name', ns: 'place', nt: 'name', nz: 'name', s: 'noun', f: 'noun', t: 'noun', v: 'verb', vd: 'verb', vn: 'verb', vi: 'verb', vq: 'verb', a: 'adjective', ad: 'adjective', an: 'adjective', b: 'adjective', z: 'adjective', d: 'adverb', r: 'pronoun', m: 'number', mq: 'number', q: 'measure word', p: 'preposition', c: 'conjunction', u: 'particle', y: 'particle', e: 'interjection', o: 'sound', i: 'idiom', l: 'phrase', j: 'noun', h: 'prefix', k: 'suffix' };

const SHORT = { n: 'noun', v: 'verb', adj: 'adjective', adv: 'adverb', pron: 'pronoun', num: 'number', m: 'measure word', prep: 'preposition', conj: 'conjunction', pt: 'particle', int: 'interjection', phr: 'phrase', pre: 'prefix', suf: 'suffix', idiom: 'idiom', name: 'name' };

// ------------------------------------------------------------------ meanings
const DULL = /^(?:surname |CL:|variant of|old variant|erhua variant|see |see also|also written|also pr\.|also transliterated|Taiwan pr\.|abbr\. (?:for|of)|used in |Kangxi radical|\(Tw\) |\(old\)|\(archaic\)|\(literary\)|\(dialect\)|\(classical\)|old name|one of|classifier for .*\(old)/i;
const SOFT = /^\((?:bound form|coll\.|slang|fig\.|loanword|onom\.|math\.|computing|physics|chemistry|sports|Internet slang|neologism[^)]*|Cantonese|law|linguistics|grammar|music|military|finance|medicine|also )/i;
const clean = (s) => s.replace(/[㐀-鿿]+\|([㐀-鿿]+)/g, '$1').replace(/\s*\[[^\]]*\]/g, '').replace(/^\(bound form\) /, '').replace(/\s+/g, ' ').trim();
export function sensesOf(list, capital) {
  const all = [];
  for (const [, , , ss] of list) for (const s of ss) if (!DULL.test(s)) all.push(s);
  const ranked = [...all.filter((s) => !SOFT.test(s)), ...all.filter((s) => SOFT.test(s))];
  const out = [...new Set((ranked.length ? ranked : list.flatMap(([, , , ss]) => ss.filter((s) => !/^CL:/.test(s)))).map(clean))].filter(Boolean);
  return out;
}
export const short = (senses, max = 46) => {
  const parts = senses.flatMap((s) => s.split(/;\s*/)).map((s) => s.replace(/^to be /, 'be ').trim());
  const out = [];
  for (const p of parts) { if (out.length && out.join('; ').length + p.length > max) break; if (!out.some((o) => o.toLowerCase() === p.toLowerCase())) out.push(p); if (out.length === 4) break; }
  return out.join('; ');
};

// ------------------------------------------------------------------ sources
const ced = new Map();
for (const e of cedict()) { if (!ced.has(e[1])) ced.set(e[1], []); ced.get(e[1]).push(e); }
const jb = jieba();
const total = [...jb.values()].reduce((a, [n]) => a + n, 0);
/** How common, as a Zipf number: 3 is once in a million words, 6 once in a thousand. */
export const zipf = (w) => { const n = jb.get(w)?.[0]; return n ? Math.max(1, Math.log10((n / total) * 1e9)) : 0; };
const old = new Map();
{
  const [head, ...rows] = fs.readFileSync(path.join(RAW, 'hsk30.csv'), 'utf8').split(/\r?\n/).filter(Boolean).map((l) => (l.match(/("([^"]|"")*"|[^,]*)(,|$)/g) || []).map((x) => x.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"')));
  const at = (k) => head.indexOf(k);
  for (const r of rows) { const w = r[at('Simplified')]; if (!old.has(w)) old.set(w, []); old.get(w).push({ py: r[at('Pinyin')], pos: r[at('POS')], lv: r[at('Level')], web: r[at('WebPinyin')] }); }
}
const readings = new Map();
for (const l of lines('readings.txt')) { const [w, py, lv] = cut(l); if (!readings.has(w)) readings.set(w, []); readings.get(w).push([py, +lv]); }
const gloss = new Map(); const part = new Map();
for (const f of fs.readdirSync(CONTENT).filter((x) => /^gloss-.*\.txt$/.test(x)).sort()) {
  for (const l of lines(f)) {
    const [k, m, p] = cut(l);
    if (!m) throw new Error(`${f}: ${l}`);
    if (m !== '=') gloss.set(k, m);
    if (p) { if (!SHORT[p]) throw new Error(`${f}: part “${p}” in ${l}`); part.set(k, SHORT[p]); }
  }
}
const trad = new Map(lines('trad.txt').map(cut).map(([w, py, t]) => [py ? `${w} ${py}` : w, t === '=' ? '' : t]));
const same = (a, b) => fold(a) === fold(b);

// ------------------------------------------------------------------ the levels
const taught = [];
const extra = lines('words-extra.txt').map(cut);                     // word | pinyin | level | meaning | part
const leave = new Set(lines('words-leave.txt').flatMap((l) => l.split(/\s+/)));
const unused = new Set(gloss.keys());
const add = (w, py, lv, src) => {
  const forms = (ced.get(w) || []).filter((e) => e[2] === py || same(e[2], py));
  const exact = forms.filter((e) => e[2] === py);
  const use = exact.length ? exact : forms.filter((e) => /^\p{Ll}/u.test(e[2])).length ? forms.filter((e) => /^\p{Ll}/u.test(e[2])) : forms;
  const key = gloss.has(`${w} ${py}`) ? `${w} ${py}` : gloss.has(w) && !(readings.get(w)?.length > 1 && readings.get(w)[0][0] !== py) ? w : '';
  if (key) unused.delete(key);
  const row = (old.get(w) || []).find((r) => same(r.py, py) && r.py.replace(/ /g, '') === py.replace(/ /g, '')) || (old.get(w) || [])[0];
  const pos = part.get(key) || part.get(`${w} ${py}`) || (row?.pos ? row.pos.split('/').map((p) => PART[p]).filter(Boolean)[0] : '') || JIEBA[jb.get(w)?.[1]] || 'phrase';
  const m = key ? gloss.get(key) : short(sensesOf(use));
  const own = use.some((e) => e[0] === w);
  const guess = own ? '' : [...new Set(use.map((e) => e[0]))][0] || '';
  const t = trad.get(`${w} ${py}`) ?? trad.get(w) ?? guess;
  taught.push({ w, r: py, lv, m: m.split(/;\s*/), p: pos, z: +zipf(w).toFixed(2), ...(t && t !== w ? { t } : {}), sep: !!old.get(w)?.some((r) => r.web.includes('∥')), src, reviewed: !!key });
};
for (const x of syllabus()) {
  const t = x.l.map((l) => /^t([1-6])$/.exec(l)?.[1]).find(Boolean);
  if (!t || leave.has(x.s)) continue;
  const fixed = readings.get(x.s);
  if (fixed) { for (const [py, lv] of fixed) add(x.s, py, Math.max(+t, lv), 'list'); continue; }
  const forms = (ced.get(x.s) || []);
  const official = old.get(x.s)?.[0]?.py;
  const pick = forms.find((e) => official && e[2].replace(/[ ']/g, '') === official.replace(/[ '\-]/g, '')) || forms.find((e) => official && same(e[2], official.replace(/-/g, '')) && /^\p{Ll}/u.test(e[2])) || forms.find((e) => /^\p{Ll}/u.test(e[2])) || forms[0];
  if (!pick) throw new Error(`no dictionary entry for ${x.s}`);
  add(x.s, pick[2], +t, 'list');
}
for (const [w, py, lv, m, p] of extra) { gloss.set(`${w} ${py}`, m); if (p) part.set(`${w} ${py}`, SHORT[p]); add(w, py, +lv, 'extra'); }
for (const k of gloss.keys()) if (extra.some(([w, py]) => k === `${w} ${py}`)) unused.delete(k);
fs.mkdirSync(CACHE, { recursive: true });
fs.writeFileSync(path.join(CACHE, 'taught.json'), JSON.stringify(taught));

// ------------------------------------------------------------------ every word the phone looks up
const known = new Set(taught.map((t) => t.w));
const entries = [];
const dropped = new Set(lines('dict-drop.txt').flatMap((l) => l.split(/\s+/)));
for (const [w, list] of ced) {
  if (!hasHan(w) || /[A-Za-z0-9，·]/.test(w) || [...w].length > 8 || (dropped.has(w) && !known.has(w))) continue;
  const z = zipf(w);
  if (!known.has(w) && [...w].length > 1 && z < 1.75) continue;       // a word nobody meets
  const by = new Map();
  for (const e of list) { if (!by.has(e[2])) by.set(e[2], []); by.get(e[2]).push(e); }
  for (const [py, es] of by) {
    const ss = sensesOf(es);
    const dull = es.every((e) => e[3].every((s) => DULL.test(s)));
    if (dull && (by.size > 1 || known.has(w))) continue;               // only a surname, or only “see …”
    const trads = [...new Set(es.map((e) => e[0]))].filter((x) => x !== w);
    entries.push({ w, py, t: trads[0] || '', ss, z, p: JIEBA[jb.get(w)?.[1]] || JIEBA[jb.get(w)?.[1]?.[0]] || '' });
  }
}
fs.writeFileSync(path.join(CACHE, 'entries.json'), JSON.stringify(entries));
const n = LEVELS.map((l, i) => `${l} ${taught.filter((t) => t.lv === i + 1).length}`);
console.log(`${taught.length} taught (${n.join(', ')}), ${taught.filter((t) => t.reviewed).length} with a meaning written by hand; ${entries.length} entries`);
if (unused.size) console.log(`meanings for words that are not taught: ${[...unused].join(' · ')}`);
const show = process.argv.indexOf('--show');
if (show > 0) {
  const lv = +process.argv[show + 1];
  if (process.argv.includes('--words')) console.log(taught.filter((t) => t.lv === lv && !t.reviewed).sort((a, b) => b.z - a.z).map((t) => (readings.get(t.w)?.length > 1 ? `${t.w} ${t.r}` : t.w)).join(' '));
  else console.log(taught.filter((t) => t.lv === lv && (process.argv.includes('--all') || !t.reviewed)).sort((a, b) => b.z - a.z).map((t) => `${t.w} ${t.r.replace(/ /g, '')} ${t.p.slice(0, 4)}=${t.m.join('; ')}`).join('\n'));
}
