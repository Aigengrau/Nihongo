// Tatoeba sentences worth showing for each taught word.
//
// build/cache/es/pairs.tsv (262 000 Spanish-English pairs) -> cands.tsv: for
// every word of the five levels the handful of short sentences that use it, in
// a sense the English bears out, with as few words above its level as possible.
import fs from 'node:fs';
import path from 'node:path';
import * as dict from '../../app/js/lang/es/dict.js';
import { tokenize } from '../../app/js/lang/es/tokenize.js';
import { key } from '../../app/js/lang/es/text.js';
import { readWords, lines, CACHE } from './lib.mjs';
import { fits } from './match.mjs';

dict.use(JSON.parse(fs.readFileSync(path.join(CACHE, 'dict.json'), 'utf8')));
const words = readWords();
const LV = { a1: 0, a2: 1, b1: 2, b2: 3, c1: 4 };
const same = new Map();                 // spelling -> the words taught with it
for (const w of words) { w.n = LV[w.at.slice(0, 2)]; w.can = []; if (!same.has(w.w)) same.set(w.w, []); same.get(w.w).push(w); }

// Subjects nobody should meet on a flashcard, and the names half of Tatoeba is about.
const NO = /\b(sami|layla|fadil|ziri|yanni|algeria\w*|israel\w*|palestin\w*|hamas|jew\w*|hitler|nazi\w*|isis|allah|jesus|christ|muhammad|islam\w*|muslim\w*|quran|rape\w*|sex\w*|porn\w*|naked|nude|suicid\w*|murder\w*|kill\w*|stab\w*|corpse|blood\w*|drugs?|cocaine|heroin|drunk\w*|whore|slut|bitch|shit|fuck\w*|damn\w*|ass|asshole|crap|piss\w*|fart\w*|penis|vagina|breasts?|virgin\w*|gay|lesbian|terroris\w*|bomb\w*|tortur\w*|slave\w*|trump|bush|obama|putin|beheaded|guns?|shot|shoot\w*|dead|died|dies|dying|idiot\w*|stupid|moron|hell|bastard|hang(ed)? himself|hate you)\b/i;
const NAMES = /\b(Tom|Tomás|Mary|María|Mary's|Tom's|Ken|Yumi|Tokyo|Tokio|Boston|Japan\w*|Japón|japon\w*|Bob|Bill|John|Jane|Jim|Jack|Nancy|Emily|Taro|Kyoto|Kioto|Osaka|Muiriel|Esperanto|Tatoeba|Australia)\b/;
// Slips that careful writers do not make: a question word or a más without its
// accent, hecho for echo, and the accents the Academy dropped (sólo, éste).
const B = '(?<!\\p{L})'; const E = '(?!\\p{L})';
const SLIP = new RegExp([
  `¿(?:[^?]* )?(?:donde|cuando|quien|cual|cuanto|porque)${E}`, `¿(?:que|como|por que)${E}`,
  `${B}(?:mas|sólo|haber si|fué|dió|vió|fuí|tí|halla|é(?:st|s)[aeo]s?|aqu[eé]ll[ao]s?(?<=é.*))${E}`,
  `${B}(?:le|lo|la|me|te|nos|yo|no) hecho${E}`, `${B}(?:tu|el) (?:eres|tienes|es|está|puedes|quieres|tiene|va)${E}`,
  `${B}esta (?:muy|bien|mal|aquí|en|lloviendo|enferm[oa]|cansad[oa])${E}`, `${B}(?:el|la|los|las|un|una) (?:el|la|los|las|un|una)${E}`, `${B}(?:de|a) el (?=[a-z])`,
  `${B}sé (?:de|a|con|en|por) que${E}`, '(?<!^)si,',
  // esperandolo, traígame, “No sé quien es”, “Tu deberías”, “El se fue”
  `${B}\\p{L}+(?:ando|iendo|yendo)(?:me|te|se|nos|l[aeo]s?)${E}`, `${B}traíga`, `${B}(?:sé|sabe|sabes|saben|dime|olvidé|olvidó) (?:quien|donde|cuando|cual|cuanto|como)${E}`,
  `${B}tu (?:deber|hab|has|pod|quer|sab)\\p{L}*${E}`, '^el (?:se|no|me|te|le|lo|la|es|era|ya) ', '[\\u200b-\\u200f\\ufeff]',
].join('|'), 'iu');
const REJECT = new Set(lines('reject.txt').flatMap((l) => l.split(/\s+/)));
// Argentina's vos is taught at C1 and in the track on regions, not slipped in at A1.
const voseo = (toks) => toks.some((t, i) => /^vos |\(vos\)/.test(dict.best(t.s, toks[i - 1]?.s || '^')?.how?.join(' ') || ''));
const texts = new Set();
let n = 0;
for (const line of fs.readFileSync(path.join(CACHE, 'pairs.tsv'), 'utf8').split('\n')) {
  let [id, es, en] = line.split('\t');
  if (!en || REJECT.has(id) || NO.test(en) || NAMES.test(es) || NAMES.test(en) || /[0-9"«»“”()\[\]/…\-–—:;'’%$€*&]/.test(es) || /["“”()\[\]]/.test(en)) continue;
  if (SLIP.test(es)) continue;
  es = es.normalize('NFC').replace(/\s+([.,?!])/g, '$1').replace(/\s+/g, ' ').trim();
  if (!/^[¿¡]?[A-ZÁÉÍÓÚÑ]/.test(es) || !/[.?!]$/.test(es) || /[A-Z]{2}/.test(es)) continue;
  if (/[.?!].*\p{L}/u.test(es.slice(0, -1)) || /[.?!].*\w/.test(en.replace(/\b(Mr|Mrs|Dr|a\.m|p\.m)\./g, ''))) continue;   // one sentence, not two
  // A question opens as one, or whoever wrote it did not look at it again.
  if (es.endsWith('?') !== es.includes('¿') || es.endsWith('!') !== es.includes('¡') || en.endsWith('?') !== es.endsWith('?')) continue;
  const k = key(es).replace(/[^\p{L} ]/gu, '');
  if (texts.has(k)) continue;
  const toks = tokenize(es).filter((t) => t.kind !== 'punct');
  if (toks.length < 3 || toks.length > 11 || toks.some((t) => t.kind === 'unknown')) continue;
  if (voseo(toks)) continue;
  texts.add(k);
  const lv = toks.map((t) => (same.has(t.base) ? Math.min(...same.get(t.base).map((w) => w.n)) : 5));
  if (lv.filter((x) => x === 5).length > 1) continue;
  n++;
  toks.forEach((t, i) => {
    for (const w of same.get(t.base) || []) {
      if (!fits(w, en)) continue;
      const above = lv.filter((x, j) => j !== i && x > w.n).length;
      w.can.push([above * 2 + lv.filter((x) => x === 5).length * 2 + Math.abs(toks.length - 6) * 0.5, id, es, en.trim()]);
    }
  });
}
const keep = new Map();
const none = [0, 0, 0, 0, 0]; const total = [0, 0, 0, 0, 0];
for (const w of words) {
  total[w.n]++;
  const ok = w.can.sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 12);
  if (!ok.length) none[w.n]++;
  for (const [, id, es, en] of ok) keep.set(id, [es, en]);
}
fs.writeFileSync(path.join(CACHE, 'cands.tsv'), [...keep].map(([id, [es, en]]) => `${id}\t${es}\t${en}`).join('\n'));
console.log(`${n} usable sentences, ${keep.size} kept; words with none: ${none.map((x, i) => `${['A1', 'A2', 'B1', 'B2', 'C1'][i]} ${x}/${total[i]}`).join(', ')}`);
