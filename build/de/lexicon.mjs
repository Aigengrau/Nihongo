// The raw sources -> build/cache/de: lexicon.jsonl (Wiktionary's German words,
// each with its meanings and its forms) and freq.tsv (how often a spelling
// turns up on the web and in film subtitles).
//   node build/de/lexicon.mjs
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import zlib from 'node:zlib';
import { CACHE, RAW } from './lib.mjs';

const POS = {
  noun: 'noun', verb: 'verb', adj: 'adjective', name: 'name', adv: 'adverb', prep: 'preposition', conj: 'conjunction', pron: 'pronoun', postp: 'preposition',
  particle: 'particle', num: 'numeral', det: 'determiner', intj: 'interjection', phrase: 'phrase', prep_phrase: 'phrase', contraction: 'contraction', article: 'determiner',
};
const OLD = new Set(['archaic', 'obsolete', 'rare', 'dated', 'historical', 'nonstandard', 'misspelling', 'proscribed', 'uncommon', 'dialectal']);
// Where a word lives, by Wiktionary's labels.
const REGION = [['aut', /^(Austria|Vienna|Austrian)/], ['sui', /^(Switzerland|Swiss|Liechtenstein)/], ['sou', /^(Bavaria|Southern|Swabia|Franconia|Baden)/], ['nor', /^(Northern|Low|Hamburg|Berlin|Ruhr)/]];
const NAME = { aut: 'Austria', sui: 'Switzerland', sou: 'the South', nor: 'the North' };
const regionOf = (t) => REGION.find(([, re]) => re.test(t))?.[0];
const CLEAN = /^[a-zäöüßéèêàâ]+(?:-[a-zäöüßé]+)*$/i;
const PHRASE = /^[a-zäöüß]+(?: [a-zäöüß]+){1,5}$/i;
const SKIP = new Set(['table-tags', 'inflection-template', 'class', 'multiword-construction', 'obsolete', 'archaic', 'misspelling', 'alternative', 'romanization', 'diminutive', 'augmentative', 'abbreviation', 'auxiliary', 'rare', 'dated', 'error-unrecognized-form', 'subordinate-clause']);

const who = (t) => (t.includes('plural') ? (t.includes('first-person') ? 'wir' : t.includes('second-person') ? 'ihr' : 'sie') : t.includes('first-person') ? 'ich' : t.includes('second-person') ? 'du' : t.includes('third-person') ? 'er' : null);
function codeOf(t) {
  if (t.includes('infinitive-zu')) return 'zu';
  if (t.includes('infinitive')) return null;
  if (t.includes('participle')) return t.includes('present') ? 'ger' : 'part';
  const w = who(t);
  if (!w) return null;
  if (t.includes('imperative')) return w === 'du' ? 'cmd_du' : w === 'ihr' ? 'cmd_ihr' : null;
  if (t.includes('subjunctive-i')) return `k1_${w}`;
  if (t.includes('subjunctive-ii')) return `k2_${w}`;
  if (t.includes('preterite')) return `pret_${w}`;
  if (t.includes('present')) return `pres_${w}`;
  return null;
}

fs.mkdirSync(CACHE, { recursive: true });
const out = fs.createWriteStream(path.join(CACHE, 'lexicon.jsonl'));
const count = {};
let formOnly = 0;
const rl = readline.createInterface({ input: fs.createReadStream(path.join(RAW, 'wikt-de.jsonl.gz')).pipe(zlib.createGunzip()), crlfDelay: Infinity });
for await (const line of rl) {
  const d = JSON.parse(line);
  const pos = POS[d.pos];
  if (!pos || d.source === 'thesaurus') continue;
  const w = String(d.word).normalize('NFC');
  if (!CLEAN.test(w) && !PHRASE.test(w)) continue;
  // “female equivalent of Lehrer” is a word of its own; “plural of Haus” is not.
  const pointer = (s) => (s.form_of?.length || s.alt_of?.length || (s.tags || []).some((t) => t === 'form-of' || t === 'alt-of' || t === 'misspelling')) && !/^(?:(?:female|male) equivalent|(?:agent|verbal) noun|gerund|diminutive|nominalization)\b.*[:;,(]/.test(s.glosses?.slice(-1)[0] || '');
  let senses = (d.senses || []).filter((s) => (s.glosses || s.raw_glosses) && !pointer(s));
  if (!senses.length) { formOnly++; continue; }
  const fresh = senses.filter((s) => !(s.tags || []).some((t) => OLD.has(t)));
  const stale = !fresh.length;
  if (!stale) senses = fresh;
  const regions = senses.map((s) => [...new Set((s.tags || []).map(regionOf).filter(Boolean))]);
  const order = senses.map((s, i) => [s, regions[i]]).sort((a, b) => (a[1].length > 0) - (b[1].length > 0));
  const g = [];
  for (const [s, r] of order) {
    let x = String((s.glosses || s.raw_glosses).slice(-1)[0]).replace(/\s+/g, ' ').replace(/[.;,:]$/, '').trim();
    if (!x || x.length > 200) continue;
    if (r.length && order.some(([, q]) => !q.length)) x += ` (${r.map((c) => NAME[c]).join(', ')})`;
    if (!g.includes(x)) g.push(x);
  }
  if (!g.length) continue;
  const misc = [];
  if (regions.every((r) => r.length)) misc.push(...new Set(regions.flat()));
  const all = (t) => senses.every((s) => (s.tags || []).includes(t));
  if (all('vulgar') || all('offensive') || all('slur')) misc.push('vul');
  else if (all('colloquial') || all('slang') || all('informal')) misc.push('col');
  if (all('literary') || all('poetic')) misc.push('lit');

  const forms = new Map();              // spelling (as German writes it) -> codes
  const note = (f, c) => { if (!CLEAN.test(f)) return; if (!forms.has(f)) forms.set(f, []); if (!forms.get(f).includes(c)) forms.get(f).push(c); };
  const main = {};                      // code -> the form to teach
  let sep = '';
  for (const f of d.forms || []) {
    const t = f.tags || [];
    if (!f.form || t.some((x) => SKIP.has(x))) continue;
    let form = f.form.normalize('NFC');
    if (pos === 'verb') {
      const c = codeOf(t);
      if (!c || f.source !== 'conjugation') { if (t.includes('participle') && t.includes('past') && !main.part) main.part = form; continue; }
      main[c] ||= form;
      // “stehe auf” belongs to stehen; the app puts the two halves together again.
      if (form.includes(' ')) { sep = form.split(' ').pop(); continue; }
      note(form, c);
    } else if (pos === 'noun' || pos === 'name') {
      if (form.includes(' ')) continue;
      const pl = t.includes('plural');
      const c = pl ? (t.includes('dative') ? 'datpl' : 'plural') : t.includes('genitive') ? 'gen' : t.includes('dative') ? 'dat' : t.includes('accusative') ? 'acc' : null;
      if (!c || t.includes('mixed') || t.includes('strong')) continue;
      if (form !== w) note(form, c);
      main[c] ||= form;
    } else {
      const bare = form.replace(/^am /, '');
      if (bare.includes(' ')) continue;
      if (t.includes('comparative')) { note(bare, 'comp'); main.comp ||= bare; } else if (t.includes('superlative')) { note(bare, 'sup'); main.sup ||= form; }
      else if (t.includes('strong') && t.includes('nominative') && bare !== w) { note(bare, 'bent'); if (t.includes('masculine')) main.adj_m ||= bare; }
    }
  }
  const ht = (d.head_templates || []).map((h) => h.expansion || '').join(' ');
  const tags = new Set(senses.flatMap((s) => s.tags || []));
  let gender = '';
  if (pos === 'noun' || pos === 'name') {
    const m = /^\S+(?: \S+)? ((?:[mfn](?: (?:or|and) | ?, ?)?)+)(?= |$)/.exec(ht);
    gender = m ? [...new Set(m[1].match(/[mfn]/g))].join('') : ['masculine', 'feminine', 'neuter'].filter((x) => tags.has(x)).map((x) => x[0]).join('');
    if (/\bpl\b|plural only/.test(ht.slice(0, 90)) && !gender) gender = 'p';
  }
  const aux = /auxiliary (haben or sein|sein or haben|sein|haben)/.exec(ht)?.[1] || '';
  const audio = (d.sounds || []).filter((s) => s.audio && s.mp3_url).map((s) => [s.audio, (s.tags || []).join(' ')]);
  const ipa = (d.sounds || []).map((s) => s.ipa).filter((x) => x && /^[/[]/.test(x)).slice(0, 4);
  out.write(`${JSON.stringify({
    w, p: pos, g: g.slice(0, 6), misc, stale: stale || undefined, gen: gender, main, f: [...forms], a: audio, n: (d.senses || []).length, sep: sep || undefined, aux: aux || undefined,
    adjn: /adjectival/.test(ht) || undefined, hy: (d.hyphenations?.[0]?.parts || []).join('-') || undefined, ipa: ipa.length ? ipa : undefined,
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
const bins = unpack(zlib.gunzipSync(fs.readFileSync(path.join(RAW, 'large_de.msgpack.gz')))).slice(1);
const web = new Map();
bins.forEach((list, n) => { for (const w of list || []) web.set(w, 10 ** (-n / 100) * 1e6); });
const subs = fs.readFileSync(path.join(RAW, 'os2018_de_50k.txt'), 'utf8').split('\n').map((l) => l.trim().split(' ')).filter((x) => x.length === 2);
const total = subs.reduce((a, [, n]) => a + +n, 0);
const sub = new Map(subs.map(([w, n]) => [w, (+n / total) * 1e6]));
const spell = [...new Set([...web.keys(), ...sub.keys()])].filter((w) => CLEAN.test(w));
fs.writeFileSync(path.join(CACHE, 'freq.tsv'), spell.map((w) => `${w}\t${(web.get(w) || 0).toFixed(3)}\t${(sub.get(w) || 0).toFixed(3)}`).join('\n'));
console.log(`${spell.length} spellings with a count; most common: ${spell.slice(0, 12).join(' ')}`);
