// Tatoeba sentences worth showing for each taught word.
//
// build/cache/zh/pairs.tsv (66 000 Chinese-English pairs) -> cands.tsv: for every
// word of the six levels the handful of short sentences that use it, in a sense
// the English bears out, with as few words above its level as possible.
//   node build/zh/pick.mjs
import fs from 'node:fs';
import path from 'node:path';
import * as dict from '../../app/js/lang/zh/dict.js';
import { tokenize } from '../../app/js/lang/zh/tokenize.js';
import { lines, cedict, CACHE, OUT } from './lib.mjs';
import { fits } from './match.mjs';

dict.use(JSON.parse(fs.readFileSync(path.join(OUT, 'dict/common.json'), 'utf8')));
const words = JSON.parse(fs.readFileSync(path.join(CACHE, 'taught.json'), 'utf8'));
const same = new Map();
for (const w of words) { w.cls = w.p; w.can = []; const i = dict.entriesOf(w.w)?.find((x) => dict.pinyinOf(x) === w.r); same.set(dict.nameOf(i), w); }

// Characters only traditional text uses.
const simple = new Set(); const full = new Set();
for (const [t, s] of cedict()) { for (const c of s) simple.add(c); for (const c of t) full.add(c); }
// A third of Tatoeba's Chinese is in traditional characters, and its words are
// the same: written over, character by character, where that leaves no doubt.
const over = new Map();
for (const [t, s] of cedict()) { const [a, b] = [[...t], [...s]]; if (a.length === b.length) a.forEach((c, i) => { if (c !== b[i]) { if (!over.has(c)) over.set(c, new Map()); const m = over.get(c); m.set(b[i], (m.get(b[i]) || 0) + 1); } }); }
const simplify = (s) => [...s.replace(/(?<![名原专專巨鉅昭论論土编編译譯遗遺显顯卓])著(?![名作称稱述者录錄])/g, '着').replace(/妳/g, '你').replace(/[牠祂]/g, '它').replace(/[裡裏]/g, '里')]
  .map((c) => (full.has(c) && !simple.has(c) && over.has(c) ? [...over.get(c)].sort((x, y) => y[1] - x[1])[0][0] : c)).join('').replace(/乾(?![坤隆])/g, '干').replace(/瞭解/g, '了解').replace(/於/g, '于').replace(/閒/g, '闲').replace(/徵/g, '征').replace(/夥/g, '伙').replace(/蒐/g, '搜').replace(/甚么/g, '什么');
const traditional = (s) => [...s].some((c) => full.has(c) && !simple.has(c)) || /[佔麽]/.test(s);

// Subjects nobody should meet on a flashcard, and the people half of Tatoeba is about.
const NO = /\b(sami|layla|fadil|ziri|yanni|algeria\w*|israel\w*|palestin\w*|hamas|jew\w*|hitler|nazi\w*|isis|allah|jesus|christ\w*|muhammad|islam\w*|muslim\w*|quran|bible|rape\w*|sex\w*|porn\w*|naked|nude|suicid\w*|murder\w*|kill\w*|stab\w*|corpse|drugs?|cocaine|heroin|whore|slut|bitch|shit|fuck\w*|damn\w*|ass|asshole|crap|piss\w*|fart\w*|penis|vagina|breasts?|virgin\w*|gay|lesbian|terroris\w*|bomb\w*|tortur\w*|slave\w*|trump|bush|obama|putin|beheaded|guns?|shot|dead|died|dies|dying|idiot\w*|stupid|moron|hell|bastard|hate you|taiwan\w*|tibet\w*|mao|communis\w*|falun|tiananmen|xi jinping)\b/i;
const NAMES = /汤姆|玛丽|玛莉|约翰|比尔|鲍勃|杰克|吉姆|南希|艾米丽|肯|露西|麦克|迈克|彼得|罗伯特|简[^单直]|由美|太郎|东京|波士顿|日本|京都|大阪|世界语|澳大利亚|澳洲|田中|佐藤|铃木|山田|杨威利|史密斯|布朗|琼斯|丽莎|贝蒂|凯特|海伦|艾丽丝|爱丽丝|保罗|大卫|乔治|亨利|弗雷德|托尼|戴维|迪克|本[·]/;
// Slips Tatoeba's volunteers make again and again: 的 for 得, 您们, the Hong Kong clock, 我狗.
const SLIP = /[学玩说做跑看听写画长变走睡过吃唱打]的(很|真|太|非常|特别|怎么样)|您们|[一二三四五六七八九十]时(半|正)|在[^，]{0,2}戴着|我[狗猫](?!粮)|正在[^，的]{1,4}得|大小声|西方之乱/;
const REJECT = new Set(lines('reject.txt').flatMap((l) => l.split(/\s+/)));
const texts = new Set();
let n = 0;
for (const line of fs.readFileSync(path.join(CACHE, 'pairs.tsv'), 'utf8').split('\n')) {
  let [id, zh, en] = line.split('\t');
  if (!en || REJECT.has(id) || NO.test(en) || /[A-Za-z0-9０-９"“”«»「」『』()（）\[\]/…—\-–:：;；%$€*&·、~～]/.test(zh) || /["“”()\[\]]/.test(en) || /[^\x00-\x7f]/.test(en)) continue;
  zh = simplify(zh.normalize('NFC').replace(/[\u200b-\u200f\u2060\ufeff]/g, '')).replace(/\s+/g, '').replace(/,/g, '，').replace(/\?/g, '？').replace(/!/g, '！').replace(/\.$/, '。').trim();
  if (traditional(zh) || SLIP.test(zh)) continue;
  if (!/[。？！]$/.test(zh) || /[。？！]./.test(zh) || /[.?!].*\w/.test(en.replace(/\b(Mr|Mrs|Dr|a\.m|p\.m)\./g, ''))) continue;   // one sentence, not two
  if (zh.endsWith('？') !== en.endsWith('?')) continue;
  const k = zh.replace(/[，。？！]/g, '');
  if (texts.has(k)) continue;
  const toks = tokenize(zh).filter((t) => t.kind !== 'punct');
  if (toks.length < 3 || toks.length > 16 || toks.some((t) => t.kind === 'unknown')) continue;
  texts.add(k);
  const lv = toks.map((t) => same.get(t.base)?.lv ?? (/^[一二三四五六七八九十百千万零两]+$/.test(t.s) ? 1 : 7));
  const named = NAMES.test(zh) ? 8 : 0;           // Tom, again: only where nobody else says it
  if (lv.filter((x) => x === 7).length > (named ? 2 : 1)) continue;
  n++;
  toks.forEach((t, i) => {
    const w = same.get(t.base);
    if (!w || !fits(w, en)) return;
    const above = lv.filter((x, j) => j !== i && x > w.lv).length;
    w.can.push([above * 2 + lv.filter((x) => x === 7).length * 2 + named + Math.abs(toks.length - 6) * 0.5, id, zh, en.trim()]);
  });
}
const keep = new Map();
const none = [0, 0, 0, 0, 0, 0]; const total = [0, 0, 0, 0, 0, 0];
for (const w of words) {
  total[w.lv - 1]++;
  const ok = w.can.sort((a, b) => a[0] - b[0] || a[1] - b[1]).filter((c, n) => c[0] < 8 + 8 || n < 2).slice(0, 12);
  if (!ok.length) none[w.lv - 1]++;
  for (const [, id, zh, en] of ok) keep.set(id, [zh, en]);
}
fs.writeFileSync(path.join(CACHE, 'cands.tsv'), [...keep].map(([id, [zh, en]]) => `${id}\t${zh}\t${en}`).join('\n'));
console.log(`${n} usable sentences, ${keep.size} kept; words with none: ${none.map((x, i) => `HSK${i + 1} ${x}/${total[i]}`).join(', ')}`);
