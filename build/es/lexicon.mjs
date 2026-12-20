// The raw sources -> build/cache/es: lexicon.jsonl (Wiktionary's Spanish words,
// each with its meanings and every one of its forms) and freq.tsv (how often a
// spelling turns up on the web and in film subtitles).
//   node build/es/lexicon.mjs
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import zlib from 'node:zlib';
import { CACHE, RAW } from './lib.mjs';

const POS = {
  noun: 'noun', verb: 'verb', adj: 'adjective', name: 'name', adv: 'adverb', prep: 'preposition', conj: 'conjunction', pron: 'pronoun',
  particle: 'particle', num: 'numeral', det: 'determiner', intj: 'interjection', phrase: 'phrase', prep_phrase: 'phrase', contraction: 'contraction', article: 'determiner',
};
const OLD = new Set(['archaic', 'obsolete', 'rare', 'dated', 'historical', 'nonstandard', 'misspelling', 'proscribed']);
// Where a word lives, by Wiktionary's labels.
const REGION = [
  ['spa', /^(Spain|Peninsular|Andalusia|Castil|Canar|Murcia|Aragon|Asturias|Galicia|Navarre|Extremadura|Basque)/], ['mex', /^Mexic/], ['arg', /^(Argentina|Uruguay|Rioplatense|River Plate|Lunfardo|Paraguay|Buenos)/],
  ['chl', /^Chile/], ['and', /^(Colombia|Peru|Ecuador|Bolivia|Andes)/], ['car', /^(Cuba|Puerto|Dominican|Venezuela|Caribbean|Panama)/], ['cam', /^(Central America|Costa|Guatemala|Honduras|El-Salvador|Salvador|Nicaragua)/],
  ['lat', /^(Latin|South America|Southern Cone|Philippin|US|Louisiana|New-Mexico)/],
];
const regionOf = (t) => REGION.find(([, re]) => re.test(t))?.[0];
const CLEAN = /^[a-záéíóúüñ]+$/i;
const PHRASE = /^[a-záéíóúüñ]+(?: [a-záéíóúüñ]+){1,5}$/i;
const SKIP = ['table-tags', 'inflection-template', 'class', 'negative', 'combined-form', 'obsolete', 'archaic', 'misspelling', 'alternative', 'clipping', 'romanization', 'diminutive', 'augmentative', 'superlative', 'abbreviation'];

const PERSON = (t) => {
  const plural = t.includes('plural');
  if (t.includes('first-person')) return plural ? 'nos' : 'yo';
  if (t.includes('vos-form')) return 'voseo';
  if (t.includes('second-person') && !t.includes('formal') && !t.includes('third-person')) return plural ? 'vos' : 'tu';
  if (t.includes('third-person') || t.includes('formal')) return plural ? 'ellos' : 'el';
  return null;
};
const CMD = { tu: 'cmd_tu', voseo: 'cmd_voseo', el: 'cmd_usted', nos: 'cmd_nos', vos: 'cmd_vosotros', ellos: 'cmd_ustedes' };
function codeOf(t) {
  if (t.includes('gerund')) return 'ger';
  if (t.includes('participle')) return 'part';
  const who = PERSON(t);
  if (!who) return null;
  if (t.includes('imperative')) return CMD[who] || null;
  const tense = t.includes('conditional') ? 'cond'
    : t.includes('subjunctive') ? (t.includes('future') ? null : t.includes('imperfect') ? 'subjp' : 'subj')
      : t.includes('future') ? 'fut' : t.includes('imperfect') ? 'impf' : t.includes('preterite') ? 'pret' : t.includes('present') ? 'pres' : null;
  if (!tense || (who === 'voseo' && tense !== 'pres')) return null;
  return `${tense}_${who}`;
}

fs.mkdirSync(CACHE, { recursive: true });
const out = fs.createWriteStream(path.join(CACHE, 'lexicon.jsonl'));
const count = {};
let formOnly = 0;
const rl = readline.createInterface({ input: fs.createReadStream(path.join(RAW, 'wikt-es.jsonl.gz')).pipe(zlib.createGunzip()), crlfDelay: Infinity });
for await (const line of rl) {
  const d = JSON.parse(line);
  const pos = POS[d.pos];
  if (!pos || d.source === 'thesaurus') continue;
  const w = String(d.word).normalize('NFC');
  if (!CLEAN.test(w) && !PHRASE.test(w)) continue;
  let senses = (d.senses || []).filter((s) => (s.glosses || s.raw_glosses) && !s.form_of?.length && !s.alt_of?.length && !(s.tags || []).some((t) => t === 'form-of' || t === 'alt-of' || t === 'misspelling'));
  if (!senses.length) { formOnly++; continue; }
  const fresh = senses.filter((s) => !(s.tags || []).some((t) => OLD.has(t)));
  const stale = !fresh.length;
  if (!stale) senses = fresh;
  // What everybody says first, what one country says after it.
  const regions = senses.map((s) => [...new Set((s.tags || []).map(regionOf).filter(Boolean))]);
  const order = senses.map((s, i) => [s, regions[i]]).sort((a, b) => (a[1].length > 0) - (b[1].length > 0));
  const g = [];
  for (const [s, r] of order) {
    let x = String((s.glosses || s.raw_glosses).slice(-1)[0]).replace(/\s+/g, ' ').replace(/[.;,:]$/, '').trim();
    if (!x || x.length > 200) continue;
    if (r.length && order.some(([, q]) => !q.length)) x += ` (${r.map((c) => ({ spa: 'Spain', lat: 'Latin America', mex: 'Mexico', arg: 'Argentina', and: 'the Andes', car: 'the Caribbean', chl: 'Chile', cam: 'Central America' }[c])).join(', ')})`;
    if (!g.includes(x)) g.push(x);
  }
  if (!g.length) continue;
  const misc = [];
  if (regions.every((r) => r.length)) misc.push(...new Set(regions.flat()));
  const all = (t) => senses.every((s) => (s.tags || []).includes(t));
  if (all('vulgar') || all('offensive') || all('slur')) misc.push('vul');
  else if (all('colloquial') || all('slang') || all('informal')) misc.push('col');
  if (all('literary') || all('poetic')) misc.push('lit');

  const tags = new Set([...(d.head_templates || []).map((h) => h.args?.['1'] || ''), ...senses.flatMap((s) => s.tags || [])]);
  const forms = new Map();              // spelling -> codes
  const note = (f, c) => { f = f.normalize('NFC').toLowerCase(); if (!CLEAN.test(f)) return; if (!forms.has(f)) forms.set(f, []); if (!forms.get(f).includes(c)) forms.get(f).push(c); };
  const main = {};                      // code -> the form to teach
  let fem = false;
  for (const f of d.forms || []) {
    const t = f.tags || [];
    if (!f.form || t.some((x) => SKIP.includes(x))) continue;
    // Reflexive tables print the pronoun: “me levanto”, “levántate”.
    const form = pos === 'verb' ? f.form.replace(/^(?:no )?(?:me|te|se|nos|os) /, '') : f.form;
    if (form.includes(' ') || !CLEAN.test(form)) continue;
    if (pos === 'verb') {
      const c = codeOf(t);
      if (!c) continue;
      if (c === 'part' && (t.includes('feminine') || t.includes('plural'))) { note(form, 'part'); continue; }
      note(form, c);
      if (!main[c] && f.source === 'conjugation' && !(c === 'subjp' && /(se|ses|semos|seis|sen)$/.test(form))) main[c] = form.toLowerCase();
    } else {
      const pl = t.includes('plural'); const fe = t.includes('feminine') && !t.includes('masculine');
      if (!pl && !fe) continue;
      const c = fe ? (pl ? 'plural_f' : 'fem') : 'plural';
      if (fe) fem = true;
      note(form, c);
      main[c] ||= form;
    }
  }
  const gender = pos === 'noun' || pos === 'name' ? (/^mf/.test([...tags].find((x) => /^(m|f|mf|mfbysense|mfequiv)(-|$)/.test(x)) || '') ? 'b' : tags.has('feminine') && tags.has('masculine') ? 'b' : tags.has('feminine') || tags.has('f') ? 'f' : tags.has('masculine') || tags.has('m') ? 'm' : '') + (fem ? 'F' : '') : '';
  const audio = (d.sounds || []).filter((s) => s.audio).map((s) => [s.audio, (s.tags || []).join(' ')]);
  const ipa = (d.sounds || []).map((s) => s.ipa).find((x) => x?.startsWith('/')) || '';
  out.write(`${JSON.stringify({
    w, p: pos, g: g.slice(0, 6), misc, stale: stale || undefined, gen: gender, main, f: [...forms], a: audio, n: (d.senses || []).length, hy: (d.hyphenations?.[0]?.parts || []).join('-') || undefined, ipa: ipa || undefined,
  })}\n`);
  count[pos] = (count[pos] || 0) + 1;
}
await new Promise((r) => out.end(r));
console.log('words', JSON.stringify(count), `; ${formOnly} entries that are only a form of another`);

// ---------------------------------------------------------------- frequency
/** Just enough MessagePack to read wordfreq's lists. */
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
// A list of lists: the words at place n are 10^(-n/100) of all words.
const bins = unpack(zlib.gunzipSync(fs.readFileSync(path.join(RAW, 'large_es.msgpack.gz')))).slice(1);
const web = new Map();
bins.forEach((list, n) => { for (const w of list || []) web.set(w, 10 ** (-n / 100) * 1e6); });
const subs = fs.readFileSync(path.join(RAW, 'os2018_es_50k.txt'), 'utf8').split('\n').map((l) => l.trim().split(' ')).filter((x) => x.length === 2);
const total = subs.reduce((a, [, n]) => a + +n, 0);
const sub = new Map(subs.map(([w, n]) => [w, (+n / total) * 1e6]));
const spell = [...new Set([...web.keys(), ...sub.keys()])].filter((w) => CLEAN.test(w));
fs.writeFileSync(path.join(CACHE, 'freq.tsv'), spell.map((w) => `${w}\t${(web.get(w) || 0).toFixed(3)}\t${(sub.get(w) || 0).toFixed(3)}`).join('\n'));
console.log(`${spell.length} spellings with a count; most common: ${spell.slice(0, 12).join(' ')}`);
