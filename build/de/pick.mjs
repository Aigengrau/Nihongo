// Tatoeba sentences worth showing for each taught word.
//
// build/cache/de/pairs.tsv (499 000 German-English pairs) -> cands.tsv: for
// every word of the five levels the handful of short sentences that use it, in
// a sense the English bears out, with as few words above its level as possible.
import fs from 'node:fs';
import path from 'node:path';
import * as dict from '../../app/js/lang/de/dict.js';
import { tokenize } from '../../app/js/lang/de/tokenize.js';
import { key } from '../../app/js/lang/de/text.js';
import { readWords, lines, CACHE } from './lib.mjs';
import { fits } from './match.mjs';

dict.use(JSON.parse(fs.readFileSync(path.join(CACHE, 'dict.json'), 'utf8')));
const words = readWords();
const LV = { a1: 0, a2: 1, b1: 2, b2: 3, c1: 4 };
const same = new Map();                 // spelling -> the words taught with it
for (const w of words) { w.n = LV[w.at.slice(0, 2)]; w.can = []; if (!same.has(w.w)) same.set(w.w, []); same.get(w.w).push(w); }

// Subjects nobody should meet on a flashcard, and the names half of Tatoeba is about.
const NO = /\b(sami|layla|fadil|ziri|yanni|algeria\w*|israel\w*|palestin\w*|hamas|jew\w*|hitler|nazi\w*|isis|allah|jesus|christ|muhammad|islam\w*|muslim\w*|quran|rape\w*|sex\w*|porn\w*|naked|nude|suicid\w*|murder\w*|kill\w*|stab\w*|corpse|blood\w*|drugs?|cocaine|heroin|drunk\w*|whore|slut|bitch|shit|fuck\w*|damn\w*|ass|asshole|crap|piss\w*|fart\w*|penis|vagina|breasts?|virgin\w*|gay|lesbian|terroris\w*|bomb\w*|tortur\w*|slave\w*|trump|bush|obama|putin|beheaded|guns?|shot|shoot\w*|dead|died|dies|dying|idiot\w*|stupid|moron|hell|bastard|hang(ed)? himself|hate you)\b/i;
const NAMES = /\b(Toms?|Marias?|Mary'?s?|Marys|Johannes|Ken|Yumi|Tokyo|Tokio|Boston|Japan\w*|japan\w*|Bob|Bill|John|Jane|Jim|Jack|Nancy|Emily|Taro|Kyoto|Osaka|Muiriel|Esperanto|Tatoeba|Australi\w*|Elke|Markku)\b/;
// The spelling from before 1996 (daß, muß), Switzerland's (Strasse), and slips.
const B = '(?<!\\p{L})'; const E = '(?!\\p{L})';
const SLIP = new RegExp([
  `${B}(?:da|mu|wu|la|fa|pa|ku|schlu|flu|gewi|bewu|ha|na|ru|bi|mi|ri|schlo|gescho|entschlu|proze|kongre|anla|einflu)ß(?:t|te|ten|test|chen|e)?${E}`, `${B}(?:läßt|häßlich|bißchen|müßt\\p{L}*|küßt\\p{L}*|vergißt|ißt|frißt|paßt\\p{L}*|haßt|faßt|wieviel|garnicht|zuhause|aufwiedersehen|heut|gibts|gehts|gabs|wars|ists)${E}`,
  `${B}(?:strasse\\p{L}*|gross\\p{L}*|weiss\\p{L}*|heiss\\p{L}*|fuss|grüss\\p{L}*|draussen|ausser\\p{L}*|spass|süss\\p{L}*|schliess\\p{L}*|dreissig)${E}`,
  `${B}(?:der|die|das|ein|eine) (?:der|die|das|ein|eine)${E}`, `, das (?:ich|du|er|wir|ihr) (?:\\p{L}+ ){0,4}(?:bin|bist|ist|sind|seid|habe|hast|hat|haben|habt)[.]`, '[\\u200b-\\u200f\\ufeff]',
].join('|'), 'iu');
const REJECT = new Set(lines('reject.txt').flatMap((l) => l.split(/\s+/)));
const texts = new Set();
let n = 0;
for (const line of fs.readFileSync(path.join(CACHE, 'pairs.tsv'), 'utf8').split('\n')) {
  let [id, de, en] = line.split('\t');
  if (!en || REJECT.has(id) || NO.test(en) || NAMES.test(de) || NAMES.test(en) || /[0-9"«»“”()\[\]/…\-–—:;'’%$€*&]/.test(de) || /["“”()\[\]]/.test(en)) continue;
  if (SLIP.test(de)) continue;
  de = de.normalize('NFC').replace(/\s+([.,?!])/g, '$1').replace(/\s+/g, ' ').trim();
  if (!/^[A-ZÄÖÜ]/.test(de) || !/[.?!]$/.test(de) || /[A-ZÄÖÜ]{2}/.test(de)) continue;
  if (/[.?!].*\p{L}/u.test(de.slice(0, -1)) || /[.?!].*\w/.test(en.replace(/\b(Mr|Mrs|Dr|a\.m|p\.m)\./g, ''))) continue;   // one sentence, not two
  if (en.endsWith('?') !== de.endsWith('?')) continue;
  const k = key(de).replace(/[^\p{L} ]/gu, '');
  if (texts.has(k)) continue;
  const long = k.split(' ').length;                      // cheap to ask, and it saves reading half of them
  if (long < 3 || long > 11) continue;
  const toks = tokenize(de).filter((t) => t.kind !== 'punct');
  if (toks.length < 3 || toks.length > 11 || toks.some((t) => t.kind === 'unknown')) continue;
  texts.add(k);
  const lv = toks.map((t) => (same.has(t.base) && !t.made ? Math.min(...same.get(t.base).map((w) => w.n)) : 5));
  if (lv.filter((x) => x === 5).length > 1) continue;
  n++;
  toks.forEach((t, i) => {
    // Hausschlüssel is no example of Schlüssel.
    if (t.made) return;
    for (const w of same.get(t.base) || []) {
      if (!fits(w, en)) continue;
      const above = lv.filter((x, j) => j !== i && x > w.n).length;
      w.can.push([above * 2 + lv.filter((x) => x === 5).length * 2 + Math.abs(toks.length - 6) * 0.5, id, de, en.trim()]);
    }
  });
}
const keep = new Map();
const none = [0, 0, 0, 0, 0]; const total = [0, 0, 0, 0, 0];
for (const w of words) {
  total[w.n]++;
  const ok = w.can.sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 12);
  if (!ok.length) none[w.n]++;
  for (const [, id, de, en] of ok) keep.set(id, [de, en]);
}
fs.writeFileSync(path.join(CACHE, 'cands.tsv'), [...keep].map(([id, [de, en]]) => `${id}\t${de}\t${en}`).join('\n'));
console.log(`${n} usable sentences, ${keep.size} kept; words with none: ${none.map((x, i) => `${['A1', 'A2', 'B1', 'B2', 'C1'][i]} ${x}/${total[i]}`).join(', ')}`);
