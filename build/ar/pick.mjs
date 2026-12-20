// Tatoeba sentences worth showing for each taught word.
//
// build/cache/ar/pairs.tsv (48 000 Arabic-English pairs) -> cands.tsv: for every
// word of the five levels the handful of short sentences that use it, in a
// sense the English bears out, with as few words above its level as possible.
// fetch/vowel.py then vowels them and build.mjs chooses.
import fs from 'node:fs';
import path from 'node:path';
import * as dict from '../../app/js/lang/ar/dict.js';
import { tokenize } from '../../app/js/lang/ar/tokenize.js';
import { strip } from '../../app/js/lang/ar/text.js';
import { readWords, CACHE } from './lib.mjs';
import { fits } from './match.mjs';

dict.use(JSON.parse(fs.readFileSync(path.join(CACHE, 'dict.json'), 'utf8')));
const words = readWords(/^[abc][12]-/);
const LV = { a1: 0, a2: 1, b1: 2, b2: 3, c1: 4 };
const level = new Map();
const word = new Map();
for (const w of words) if (!level.has(w.w)) { level.set(w.w, LV[w.at.slice(0, 2)]); word.set(w.w, w); }

// Names one contributor wrote thousands of near-identical sentences around,
// and subjects nobody should meet on a flashcard.
const NO = /\b(sami|layla|fadil|ziri|yanni|skura|mennad|rima|dania|farid|jamal|lidia|yidir|nuja|salima|kabyl\w*|berber\w*|algeria\w*|israel\w*|palestin\w*|hamas|jew\w*|hitler|nazi\w*|isis|allah|god|jesus|muhammad|islam\w*|muslim\w*|christian\w*|quran|rape\w*|sex\w*|porn\w*|naked|nude|suicid\w*|murder\w*|kill\w*|stab\w*|corpse|blood\w*|drugs?|cocaine|heroin|drunk|whore|slut|bitch|shit|fuck\w*|damn|ass|penis|vagina|virgin\w*|gay|lesbian|terroris\w*|bomb\w*|tortur\w*|slave\w*|trump|bush|obama|putin|erdogan|beheaded|gun|shot|shoot|dead|died|idiot|stupid|hell)\b/i;
const by = new Map(words.map((w) => [w.w, []]));
const texts = new Map();
let n = 0;
for (const line of fs.readFileSync(path.join(CACHE, 'pairs.tsv'), 'utf8').split('\n')) {
  let [id, ar, en] = line.split('\t');
  if (!en || NO.test(en) || /[A-Za-z0-9٠-٩"«»“”()\[\]/…\-–:;]/.test(ar) || /["()\[\]]/.test(en)) continue;
  ar = ar.normalize('NFC').replace(/ـ/g, '').replace(/\s+([.،؟!,?])/g, '$1').replace(/\?/g, '؟').replace(/,\s*/g, '، ').replace(/\s+/g, ' ').trim();
  if (/[.؟!].*\p{L}/u.test(ar)) continue;                 // one sentence, not two
  if (!/[.؟!]$/.test(ar)) ar += en.trim().endsWith('?') ? '؟' : '.';
  const toks = tokenize(ar).filter((t) => t.kind !== 'punct');
  if (toks.length < 3 || toks.length > 12) continue;
  const lv = toks.map((t) => (t.base && level.has(t.base) ? level.get(t.base) : t.base ? 5 : 9));
  if (lv.filter((x) => x === 9).length > 1) continue;      // a name, at most
  if (texts.has(strip(ar))) continue;
  texts.set(strip(ar), id);
  n++;
  toks.forEach((t, i) => {
    if (!by.has(t.base)) return;
    const said = fits(word.get(t.base), en);
    const own = level.get(t.base);
    const above = lv.filter((x, j) => j !== i && x > own).length;
    const far = lv.filter((x, j) => j !== i && x >= 5).length;
    const cost = above * 2 + far * 3 + Math.abs(toks.length - 6) * 0.5 + (said ? 0 : 50);
    by.get(t.base).push([cost, id, ar, en.trim()]);
  });
}
const keep = new Map();
let none = [0, 0, 0, 0, 0];
const total = [0, 0, 0, 0, 0];
for (const [w, list] of by) {
  total[level.get(w)]++;
  const ok = list.filter((x) => x[0] < 50).sort((a, b) => a[0] - b[0]).slice(0, 8);
  if (!ok.length) none[level.get(w)]++;
  for (const [, id, ar, en] of ok) keep.set(id, [ar, en]);
}
fs.writeFileSync(path.join(CACHE, 'cands.tsv'), [...keep].map(([id, [ar, en]]) => `${id}\t${ar}\t${en}`).join('\n'));
console.log(`${n} usable sentences, ${keep.size} kept; words with none: ${none.map((x, i) => `${['A1', 'A2', 'B1', 'B2', 'C1'][i]} ${x}/${total[i]}`).join(', ')}`);
