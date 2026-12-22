// Tatoeba sentences worth showing for each taught word.
//
// build/cache/ko/pairs.tsv (Korean-English pairs) -> cands.tsv: for every word
// of the six levels the handful of short sentences that use it, in a sense the
// English bears out, with as few words above its level as possible.
//   node build/ko/pick.mjs
import fs from 'node:fs';
import path from 'node:path';
import * as dict from '../../app/js/lang/ko/dict.js';
import { tokenize } from '../../app/js/lang/ko/tokenize.js';
import { CACHE, LEVELS, lines, taughtWith } from './lib.mjs';
import { fits } from './match.mjs';

dict.use(JSON.parse(fs.readFileSync(path.join(CACHE, 'dict.json'), 'utf8')));
const words = taughtWith(dict);
const lvN = (w) => LEVELS.indexOf(w.lv);
const byName = new Map();
for (const w of words) { w.cls = w.p; w.can = []; if (!byName.has(w.name)) byName.set(w.name, w); }

// 약속하다 is taught as 약속.
const baseOf = (b) => (!byName.has(b) && /.(하다|되다)$/.test(b) && byName.has(b.slice(0, -2)) ? b.slice(0, -2) : b);

// Subjects nobody should meet on a flashcard, and the people half of Tatoeba is about.
const NO = /\b(sami|layla|fadil|ziri|yanni|mennad|skura|algeria\w*|israel\w*|palestin\w*|hamas|jew\w*|hitler|nazi\w*|isis|allah|jesus|christ\w*|muhammad|islam\w*|muslim\w*|quran|bible|rape\w*|sex\w*|porn\w*|naked|nude|suicid\w*|murder\w*|kill\w*|stab\w*|corpse|drugs?|cocaine|heroin|whore|slut|bitch|shit|fuck\w*|damn\w*|ass|asshole|crap|piss\w*|fart\w*|penis|vagina|breasts?|virgin\w*|gay|lesbian|terroris\w*|bomb\w*|tortur\w*|slave\w*|trump|bush|obama|putin|beheaded|guns?|shot|dead|died|dies|dying|idiot\w*|stupid|moron|hell|bastard|hate you|dokdo|takeshima|kim jong\w*)\b/i;
const NAMES = /톰|메리|마리아|존|메일리|미국인|보스턴|도쿄|일본인|에스페란토|켄|밥은|제인|짐은|앨리스|메리는|야니|사미|나라 현|오스트레일리아/;
// Volunteers' slips: spacing that joins or splits the wrong things, spellings of the ear.
const SLIP = /[가-힣] (은|는|이|가|을|를|에|에서|도|만|의|로|으로|까지|부터)(?= |[.?!])|할께|거에요|꺼야|되요|안되[요.]|몇일|왠만|어떻해|않되|않해|읍니다|구요[.?]|그닥|틀려요[.]/;
const REJECT = new Set(lines('reject.txt').flatMap((l) => l.split(/\s+/)));
const texts = new Set();
let n = 0;
for (const line of fs.readFileSync(path.join(CACHE, 'pairs.tsv'), 'utf8').split('\n')) {
  let [id, ko, en] = line.split('\t');
  if (!en || REJECT.has(id) || NO.test(en) || /[A-Za-z0-9“”«»「」『』()[\]/…—–:;%$€*&·~～"“”]/.test(ko) || /["“”()[\]]/.test(en) || /[^\x00-\x7f]/.test(en)) continue;
  ko = ko.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (SLIP.test(ko)) continue;
  if (!/[.?!]$/.test(ko) || /[.?!]./.test(ko) || /[.?!].*\w/.test(en.replace(/\b(Mr|Mrs|Dr|a\.m|p\.m)\./g, ''))) continue;   // one sentence, not two
  if (ko.endsWith('?') !== en.endsWith('?')) continue;
  const k = ko.replace(/[,.?! ]/g, '');
  if (texts.has(k)) continue;
  const toks = tokenize(ko).filter((t) => t.kind !== 'punct').map((t) => ({ ...t, base: baseOf(t.base) }));
  const real = toks.filter((t) => t.kind !== 'particle');
  if (real.length < 2 || real.length > 11 || toks.some((t) => t.kind === 'unknown')) continue;
  texts.add(k);
  const lv = real.map((t) => (t.base === '이다' ? 0 : byName.has(t.base) ? lvN(byName.get(t.base)) : 6));
  const named = NAMES.test(ko) ? 8 : 0;           // Tom, again: only where nobody else says it
  if (lv.filter((x) => x === 6).length > (named ? 2 : 1)) continue;
  n++;
  real.forEach((t, i) => {
    const w = byName.get(t.base);
    if (!w || !fits(w, en)) return;
    const above = lv.filter((x, j) => j !== i && x > lvN(w)).length;
    w.can.push([above * 2 + lv.filter((x) => x === 6).length * 2 + named + Math.abs(real.length - 5) * 0.5, id, ko, en.trim()]);
  });
}
const keep = new Map();
const none = LEVELS.map(() => 0); const total = LEVELS.map(() => 0);
const bare = [];
for (const w of words) {
  total[lvN(w)]++;
  const ok = w.can.sort((a, b) => a[0] - b[0] || a[1] - b[1]).filter((c, i) => c[0] < 14 || i < 2).slice(0, 12);
  if (!ok.length) { none[lvN(w)]++; bare.push(w); }
  for (const [, id, ko, en] of ok) keep.set(id, [ko, en]);
}
fs.writeFileSync(path.join(CACHE, 'cands.tsv'), [...keep].map(([id, [ko, en]]) => `${id}\t${ko}\t${en}`).join('\n'));
console.log(`${n} usable sentences, ${keep.size} kept; words with none: ${none.map((x, i) => `${LEVELS[i]} ${x}/${total[i]}`).join(', ')}`);
