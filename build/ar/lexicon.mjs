// Wiktionary's Arabic -> build/cache/ar/lexicon.json: one row per dictionary
// word, with its meanings, root, inflected forms, and the stems the phone needs
// to recognise every one of those forms (js/lang/ar/dict.js does the recognising).
//   node build/ar/lexicon.mjs
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { strip, key, split } from '../../app/js/lang/ar/text.js';
import { KEYS } from '../../app/js/lang/ar/conj.js';
import { translit, fromWiktionary } from './translit.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const RAW = path.join(ROOT, 'build/cache/raw/ar');
const OUT = path.join(ROOT, 'build/cache/ar/lexicon.json');

const POS = {
  noun: 'noun', verb: 'verb', adj: 'adjective', name: 'name', adv: 'adverb', prep: 'preposition', conj: 'conjunction', pron: 'pronoun',
  particle: 'particle', num: 'numeral', det: 'determiner', intj: 'interjection', phrase: 'phrase', prep_phrase: 'phrase', contraction: 'phrase',
  article: 'particle', postp: 'particle', proverb: null, character: null, symbol: null, prefix: null, suffix: null, root: null, letter: null,
  punct: null, affix: null, interfix: null, infix: null, circumfix: null, combining_form: null,
};
const OLD = new Set(['archaic', 'obsolete', 'rare', 'dated', 'historical', 'Classical', 'Quranic']);
const DIALECT = /Egypt|Levant|Gulf|Morocc|Hijazi|Iraq|Syria|Leban|Jordan|Palestin|Tunisia|Algeri|Libya|Sudan|Maghreb|Najdi|Yemen|dialect|colloquial/i;

const has = (t, ...xs) => xs.every((x) => t.includes(x));
const WHO = { he: ['third-person', 'singular', 'masculine'], she: ['third-person', 'singular', 'feminine'], they: ['third-person', 'plural', 'masculine'],
  you_m: ['second-person', 'singular', 'masculine'], you_f: ['second-person', 'singular', 'feminine'], you_pl: ['second-person', 'plural', 'masculine'],
  i: ['first-person', 'singular'], we: ['first-person', 'plural'] };
// How many letters the person's ending takes, past and present.
const tailPast = (t) => {
  if (has(t, 'third-person')) return has(t, 'singular') ? (has(t, 'feminine') ? 1 : 0) : has(t, 'dual') ? (has(t, 'feminine') ? 2 : 1) : has(t, 'feminine') ? 1 : 2;
  if (has(t, 'second-person')) return has(t, 'singular') ? 1 : has(t, 'dual') ? 3 : 2;
  return has(t, 'singular') ? 1 : 2;
};
const tailPres = (t, form) => {
  const b = strip(form);
  if (has(t, 'dual')) return has(t, 'indicative') ? 2 : 1;
  if (has(t, 'plural') && !has(t, 'first-person')) return has(t, 'feminine') ? 1 : 2;
  if (has(t, 'second-person', 'singular', 'feminine')) return has(t, 'indicative') ? 2 : 1;
  return b ? 0 : 0;
};
const join = (ls) => ls.map(([c, m], i) => (i === ls.length - 1 ? c + m.replace(/[ًٌٍَُِْ]/g, '') : c + m)).join('');
const tidy = (f) => f.normalize('NFC').replace(/[‎‏]/g, '').replace(/ٱ/g, 'ا').trim();
const ok = (f) => f && f !== '-' && f !== '—' && /^[ء-ْٰ ]+$/.test(f);

const PERSON_LABEL = (t) => {
  const who = has(t, 'first-person') ? (has(t, 'singular') ? 'I' : 'we')
    : has(t, 'second-person') ? (has(t, 'dual') ? 'you two' : has(t, 'plural') ? (has(t, 'feminine') ? 'you (f. pl.)' : 'you (pl.)') : has(t, 'feminine') ? 'you (f.)' : 'you (m.)')
      : has(t, 'dual') ? 'they two' : has(t, 'plural') ? (has(t, 'feminine') ? 'they (f.)' : 'they') : has(t, 'feminine') ? 'she' : 'he';
  const pass = has(t, 'passive') ? ' passive' : '';
  if (has(t, 'imperative')) return `command, ${who}`;
  return `${who} · ${has(t, 'past') ? 'past' : 'present'}${pass}`;
};

const rows = [];
const rl = readline.createInterface({ input: fs.createReadStream(path.join(RAW, 'wikt-trim.jsonl'), 'utf8'), crlfDelay: Infinity });
for await (const line of rl) {
  const d = JSON.parse(line);
  const pos = POS[d.p];
  if (!pos) continue;
  let senses = d.s.filter((s) => !s.fo.length && !s.ao.length && !s.t.includes('form-of') && !s.t.includes('alt-of') && !s.t.includes('misspelling'));
  if (!senses.length) continue;
  const fresh = senses.filter((s) => !s.t.some((t) => OLD.has(t)));
  const stale = !fresh.length;
  if (fresh.length) senses = fresh;
  const misc = [];
  const tagText = senses.map((s) => [...s.t, ...(s.tp || [])].join(' ')).join(' ');
  if (senses.every((s) => DIALECT.test(s.t.join(' ')))) misc.push('dia');
  const glosses = [];
  for (const s of senses) {
    const g = String(s.g[0]).replace(/\s+/g, ' ').replace(/[.;,]$/, '').trim();
    if (!g || g.length > 220 || glosses.includes(g)) continue;
    glosses.push(g);
  }
  if (!glosses.length) continue;

  const canon = d.f.filter((f) => f[1].includes('canonical')).map((f) => tidy(f[0]));
  let w = canon[0] || d.w;
  // "كَتَبَ" for verbs already; nouns come without their case ending. Both as a dictionary prints them.
  w = w.replace(/^ال(?=[^ ]*$)/, (m) => (strip(d.w).startsWith('ال') ? m : ''));
  if (!ok(w)) { w = tidy(d.w); if (!ok(w)) continue; }
  const roman = d.f.find((f) => f[1].includes('romanization'))?.[0];
  const root = (d.rc.map((c) => /^Arabic terms belonging to the root (.+)$/.exec(c)?.[1]).find(Boolean) || d.r.map((r) => r['1'] || r['2']).find((x) => x && /^[ء-ي]( [ء-ي]){2,4}$/.test(x)) || '').trim();

  const forms = {};
  const set = (k, v) => { if (!forms[k] && ok(v)) forms[k] = tidy(v); };
  const all = new Map();            // spelling -> [vowelled, label]
  const note = (f, label) => { f = tidy(f); if (ok(f) && !f.includes(' ') && !all.has(f)) all.set(f, label); };
  const stems = new Set();
  let formNo = '';
  if (pos === 'verb') {
    formNo = (d.f.find((f) => f[1].includes('canonical'))?.[1] || []).find((t) => /^form-/.test(t))?.slice(5).replace(/q$/, 'q') || '';
    for (const [f0, t, ] of d.f) {
      const f = tidy(f0);
      if (!ok(f) || f.includes(' ')) continue;
      if (t.includes('noun-from-verb')) { set('masdar', f); continue; }
      if (has(t, 'participle') && has(t, 'active')) { set('act_part', f); continue; }
      if (has(t, 'participle') && has(t, 'passive')) { set('pass_part', f); continue; }
      const pass = t.includes('passive');
      if (!pass && !t.includes('active')) continue;
      const tense = t.includes('past') ? 'past' : t.includes('imperative') ? 'imp' : t.includes('jussive') ? 'juss' : t.includes('subjunctive') ? 'subj' : t.includes('indicative') ? 'pres' : null;
      if (!tense) continue;
      for (const [id, need] of Object.entries(WHO)) {
        if (!has(t, ...need)) continue;
        if (tense === 'imp') { if (id === 'you_m') set('imp_m', f); if (id === 'you_f') set('imp_f', f); if (id === 'you_pl') set('imp_pl', f); } else if (!pass) set(`${tense}_${id}`, f);
        else if (id === 'he' && (tense === 'past' || tense === 'pres')) set(`pass_${tense}`, f);
      }
      const ls = split(f);
      if (tense === 'past') {
        const st = ls.slice(0, ls.length - tailPast(t));
        if (st.length) stems.add((pass ? 'p' : 'P') + join(st));
      } else if (tense === 'imp') {
        const st = ls.slice(0, ls.length - (has(t, 'plural', 'masculine') ? 2 : has(t, 'singular', 'masculine') ? 0 : 1));
        if (st.length) stems.add(`M${join(st)}`);
      } else {
        const n = tailPres(t, f);
        const st = ls.slice(1, ls.length - n);
        if (st.length) stems.add((pass ? 'i' : 'I') + join(st));
      }
      note(f, PERSON_LABEL(t));
    }
  } else {
    for (const [f0, t] of d.f) {
      const f = tidy(f0);
      if (!ok(f) || f.includes(' ') || t.includes('canonical')) continue;
      const isDef = t.includes('definite');
      if (t.length === 1 && t[0] === 'plural') { set('plural', f); stems.add(`L${f}`); note(f, 'plural'); continue; }
      if (has(t, 'plural') && (has(t, 'common') || (has(t, 'masculine') && t.length === 2))) { set('plural', f); stems.add(`L${f}`); note(f, 'plural'); continue; }
      if (t.length === 2 && has(t, 'feminine', 'plural')) { set('plural_f', f); stems.add(`L${f}`); note(f, 'plural'); continue; }
      if (t.length === 1 && t[0] === 'feminine') { set('fem', f); stems.add(`F${f}`); note(f, 'feminine'); continue; }
      if (t.length === 1 && t[0] === 'elative') { set('elative', f); stems.add(`F${f}`.replace(/^F/, 'E')); note(f, 'more / most'); continue; }
      // القاضي، المستشفى: without the article, what follows it is not what stands alone.
      if (isDef) { if (!t.includes('dual')) note(f.replace(/^الْ?/, '').replace(/^(.[\u064B-\u0650]?)\u0651/, '$1'), ''); continue; }
      if (has(t, 'dual', 'indefinite', 'nominative') && !has(t, 'feminine', 'masculine') && !(pos === 'adjective' && t.includes('feminine'))) set('dual', f);
      if (has(t, 'construct') && has(t, 'singular') && (has(t, 'nominative') || has(t, 'informal'))) set('construct', f);
      // Every written form, so the analyser can be checked against all of them.
      if (has(t, 'informal') || has(t, 'nominative') || has(t, 'accusative') || has(t, 'genitive')) {
        const lab = [t.includes('dual') ? 'two' : t.includes('plural') ? 'plural' : '', t.includes('feminine') && pos !== 'noun' ? 'feminine' : ''].filter(Boolean).join(', ');
        note(f, lab);
      }
    }
    if (forms.construct && key(forms.construct) === key(w)) delete forms.construct;
    if (forms.dual && pos !== 'noun') delete forms.dual;
  }
  if (pos === 'verb') for (const [k, c] of [['masdar', 'N'], ['act_part', 'A'], ['pass_part', 'Q']]) if (forms[k]) stems.add(c + forms[k]);
  for (const s of [...stems]) if (!s.slice(1)) stems.delete(s);
  rows.push({
    w, d: d.w, r: roman ? fromWiktionary(roman) : translit(w), p: pos, g: glosses.slice(0, 6), misc, stale: stale || undefined, dia: misc.includes('dia') || undefined,
    g1: d.f.find((f) => f[1].includes('canonical'))?.[1].filter((t) => t === 'masculine' || t === 'feminine').map((t) => t[0]).join('') || '',
    root, fo: formNo, forms, stems: [...stems], all: [...all], n: d.s.length + (d.rel || []).length,
    ex: d.s.flatMap((s) => s.ex || []).filter((x) => x[1] && x[0].length < 90).slice(0, 2).map(([a, b]) => [a, b]),
    a: d.a,
    fam: senses.some((s) => s.t.includes('form-of')) || undefined,
  });
}

// The same word under two etymologies (عَيْن eye, spring) is one entry to a reader.
const byKey = new Map();
for (const r of rows) {
  const k = `${r.w}|${r.p}`;
  const b = byKey.get(k);
  if (!b) { byKey.set(k, r); continue; }
  for (const g of r.g) if (!b.g.includes(g) && b.g.length < 7) b.g.push(g);
  b.stems = [...new Set([...b.stems, ...r.stems])];
  for (const [f, l] of r.all) if (!b.all.some(([x]) => x === f)) b.all.push([f, l]);
  for (const [f, v] of Object.entries(r.forms)) b.forms[f] ??= v;
  b.n += r.n;
  b.root ||= r.root;
  b.stale = b.stale && r.stale;
  b.dia = b.dia && r.dia;
  if (!b.a.length) b.a = r.a;
}
const out = [...byKey.values()];
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out));
let same = 0; const diff = [];
for (const r of out) { const t = translit(r.w); if (t === r.r) same++; else if (diff.length < 40 && Math.random() < 0.02) diff.push(`${r.w} ours ${t} wikt ${r.r}`); }
console.log(`${out.length} words, ${out.filter((r) => r.root).length} with a root, ${KEYS.length} form names`);
console.log(`transliteration agrees with Wiktionary on ${same} of ${out.length}`);
console.log(diff.join('\n'));
