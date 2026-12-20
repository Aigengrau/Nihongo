// Is the Chinese side whole? The data the phone gets, the word lookup, the readings,
// the patterns, and that the Chinese pack answers everything the Japanese one does.
//   node build/zh/test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, CONTENT, OUT as D } from './lib.mjs';

globalThis.NIHONGO_LANG = 'zh';
const read = (f) => JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'));
globalThis.fetch = async (u) => ({ ok: true, status: 200, json: async () => read(String(u).replace('./data/zh/', '')) });

const { LANGS, L } = await import('../../app/js/lang/index.js');
const dict = await import('../../app/js/dict.js');
const { tokenize } = await import('../../app/js/tokenize.js');
await dict.load();

let bad = 0;
const check = (name, ok, why = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !why ? '' : `  — ${why}`}`); };
const none = (name, list) => check(name, !list.length, `${list.length}: ${list.slice(0, 6).join(' · ')}`);

// ----------------------------------------------------------------- the packs
check('Chinese is the live pack', L.id === 'zh' && L.db === 'nihongo-zh' && new Set(Object.values(LANGS).map((x) => x.db)).size === Object.keys(LANGS).length);
const shape = (o, at = '', out = new Map()) => {
  for (const [k, v] of Object.entries(o)) { out.set(at + k, typeof v); if (v && typeof v === 'object' && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype && !at) shape(v, `${k}.`, out); }
  return out;
};
const ja = shape(LANGS.ja); const zh = shape(LANGS.zh);
none('the Chinese pack has every field the Japanese one has', [...ja.keys()].filter((k) => !zh.has(k) && !/^(forms|levelNames|marks)\./.test(k)));

// ------------------------------------------------------------------ the data
const levels = L.levels;
const at = (lv, f) => read(`levels/${lv.toLowerCase()}/${f}.json`);
const vocab = Object.fromEntries(levels.map((lv) => [lv, at(lv, 'vocab')]));
const words = Object.values(vocab).flat();
const byId = new Map(words.map((w) => [w.id, w]));
const nameOf = (w) => w.b || w.w;
const index = read('index.json');
check('every word has its own id', byId.size === words.length);
check('every word has its own name', new Set(words.map(nameOf)).size === words.length);
none('the totals on the Levels screen are right', index.levels.filter((l) => l.vocab !== vocab[l.level].length
  || l.kanji !== at(l.level, L.char.file).length || l.grammar !== at(l.level, 'grammar').length).map((l) => l.level));
// One syllable of pinyin to a character (花儿 huār is one to two), every one of them real.
const SYL = /^[a-zü\u0101-\u01dc\u00e0-\u00fcńňǹḿê]+$/i;
const chars = (w) => [...w].filter((c) => /[\u3400-\u9fff〇]/.test(c)).length;
none('every word is read and translated', words.filter((w) => !w.r || !w.m?.[0] || w.r.split(' ').some((p) => !SYL.test(p))).map((w) => `${w.w} ${w.r}`));
none('a syllable to a character', words.filter((w) => { const n = w.r.split(' ').length; const c = chars(w.w); return n !== c && !(/儿/.test(w.w) && n === c - 1) && !/[A-Za-z]/.test(w.w); }).map((w) => `${w.w} ${w.r}`));
none('the pinyin over a word is its own spelling', words.filter((w) => !w.f || w.f.map((p) => (Array.isArray(p) ? p[0] : p)).join('') !== w.w).map((w) => `${w.w} ${JSON.stringify(w.f)}`));
const known = read('sentences.json'); const i1 = read('i1.json');
const without = words.filter((w) => !w.x?.length);
check(`words with no example: ${without.length}`, without.length < 45 && !without.some((w) => /HSK[12]/.test(w.lv)), without.map((w) => w.w).join(' '));
none('no example points at a sentence that is not there', Object.values(i1).flat().filter((s) => !known[s]));
none('every sentence has both languages', Object.entries(known).filter(([, [a, e]]) => !/[\u4e00-\u9fff]/.test(a) || !/[a-z]/i.test(e)).map(([id]) => id));
// Characters a simplified text never has; 於 and 著 are the two that slip through a converter.
none('every sentence is in simplified characters', Object.values(known).filter(([a]) => /[這個們來時說會學國沒對還過後點樣麼讓開車長門問間見覺聽話謝請誰買賣錢書電視機場飛魚鳥馬貓閒於夥裡裏妳祂牠佔徵蒐臺檯]|(?<![名显卓专土编译论原昭遗巨])著(?![名作称述者录])|(^|[^沉执衣附])着名/.test(a)).map(([a]) => a));
none('turned-down sentences stay out', fs.readFileSync(path.join(CONTENT, 'reject.txt'), 'utf8').split('\n').filter((l) => !l.startsWith('#')).flatMap((l) => l.split(/\s+/)).filter((id) => id && known[`tatoeba-${id}`]));
const audio = read('audio.json');
const chart = read('pinyin.json');
const said = new Set([...words.map((w) => `${w.w}|${w.r}`), ...levels.flatMap((lv) => at(lv, L.char.file).flatMap((h) => h.py.map((p) => `${h.c}|${p}`))), ...chart.flat.flatMap((c) => [`${c.say.w}|${c.say.r}`, ...(c.tones || []).map(([r, w]) => `${w}|${r}`), ...(c.x || []).map(([w, r]) => `${w}|${r}`)])]);
const stray = Object.keys(audio).filter((k) => k.includes('|') && !said.has(k));
check(`every recording belongs to something that is said (${stray.length} stray)`, stray.length < Object.keys(audio).length * 0.02, stray.slice(0, 8).join(' · '));
check(`the chart has its sounds: ${chart.flat.length}`, chart.flat.length >= 120 && chart.flat.every((c) => c.iso && c.r && c.say?.r));
const conj = read('conjugations.json');
none('every table belongs to a word', Object.keys(conj).filter((id) => !byId.has(+id)));
const deck = new Map(levels.flatMap((lv) => at(lv, L.char.file).map((h) => [h.c, h])));
none('every character of every word has its card', [...new Set(words.flatMap((w) => [...w.w].filter((c) => /[\u4e00-\u9fff]/.test(c) && !deck.has(c))))]);
none('every character is read and translated', [...deck.values()].filter((h) => !h.py?.length || !h.m?.[0]).map((h) => h.c));
none('every character names words that have it', [...deck.values()].filter((h) => !h.v.length || h.v.some((id) => !byId.get(id)?.w.includes(h.c))).map((h) => h.c));
for (const lv of levels) none(`${lv} grammar: pattern, meaning and two examples each`, at(lv, 'grammar').filter((p) => !p.pattern || !p.meaning || (p.x || []).length < 2).map((p) => p.pattern));
for (const s of read('stories/index.json')) {
  const st = read(`stories/${s.id}.json`);
  if (!levels.includes(st.lv) || !st.lines?.length || st.lines.some((l) => !l.ja || !l.en)) check(`story ${s.id}`, false);
}
const tracks = read('tracks/index.json');
check('tracks open', tracks.length >= 6 && tracks.every((t) => fs.existsSync(path.join(D, `tracks/${t.id}.json`))));
const videos = read('videos/index.json');
none('videos: a level, a length, a human Chinese track', videos.filter((v) => !levels.includes(v.lv) || !(v.durationSec > 0) || v.jaTrack !== 'manual' || (v.subs && !fs.existsSync(path.join(D, `videos/${v.id}.json`)))).map((v) => v.id));
check(`videos: ${videos.length}`, videos.length > 0);

// ------------------------------------------------- how it is cut, how it is said
// One per trap. A word | its reading; what the sentence says decides both.
const cut = (s) => tokenize(s).filter((t) => t.kind !== 'punct').map((t) => t.s).join(' ');
for (const [text, want] of [
  ['我不会再见他了。', '我 不 会 再 见 他 了'],
  ['老师，再见！', '老师 再见'],
  ['那是我该说的话。', '那 是 我 该 说 的 话'],
  ['明天下雨的话，我们就不去了。', '明天 下雨 的话 我们 就 不 去 了'],
  ['跟我一起来唱吧。', '跟 我 一起 来 唱 吧'],
  ['今天比昨天好多了。', '今天 比 昨天 好 多 了'],
  ['有的人喜欢猫，有的人喜欢狗。', '有的 人 喜欢 猫 有的 人 喜欢 狗'],
  ['他买了一千克苹果。', '他 买 了 一 千克 苹果'],
  ['我听不懂你的话。', '我 听不懂 你 的 话'],
  ['你喜不喜欢猫？', '你 喜不喜欢 猫'],
  ['我们见了面再说。', '我们 见了面 再说'],
  ['你好！', '你好'],
  ['他对你好。', '他 对 你 好'],
]) check(`cuts “${text}”`, cut(text) === want, cut(text));
const said1 = (s, w) => tokenize(s).find((t) => t.s === w)?.r;
for (const [text, word, want] of [
  ['这条路很长。', '长', 'cháng'], ['孩子长大了。', '长大', 'zhǎng dà'], ['他长得很高。', '长', 'zhǎng'],
  ['他跑得很快。', '得', 'de'], ['我得走了。', '得', 'děi'], ['他得了第一。', '得', 'dé'],
  ['他高兴地笑了。', '地', 'de'], ['这块地很大。', '地', 'dì'],
  ['你还钱了吗？', '还', 'huán'], ['他还在睡。', '还', 'hái'],
  ['门前有一只猫。', '只', 'zhī'], ['我只有十块钱。', '只有', 'zhǐ yǒu'],
  ['我去过北京。', '过', 'guo'], ['过马路要小心。', '过', 'guò'],
  ['他把衣服晒干了。', '干', 'gān'], ['他在这儿干了两年。', '干', 'gàn'],
  ['请再写一遍，重写。', '重', 'chóng'], ['这个箱子很重。', '重', 'zhòng'],
  ['我们在银行见。', '银行', 'yín háng'], ['这样行不行？', '行不行', 'xíng bu xíng'],
  ['他睡着了。', '睡着', 'shuì zháo'], ['门开着。', '着', 'zhe'],
]) check(`reads ${word} ${want} in “${text}”`, said1(text, word) === want, `${cut(text)} · ${said1(text, word)}`);
let seen = 0; const miss = [];
for (const w of words) {
  const own = w.x?.find(([, , id]) => id?.startsWith('own-'));
  if (!own) continue;
  seen++;
  if (!tokenize(own[0]).some((t) => t.base === nameOf(w) || t.s.includes(w.w))) miss.push(`${nameOf(w)}: ${own[0]}`);
}
check(`the word can be tapped in its own example (${seen - miss.length} of ${seen})`, miss.length / seen < 0.02, miss.slice(0, 12).join(' · '));
const toks = Object.values(known).flatMap(([a]) => tokenize(a).filter((t) => t.kind !== 'punct'));
const unknown = toks.filter((t) => t.kind === 'unknown');
check(`words in the examples that nothing explains: ${unknown.length} of ${toks.length}`, unknown.length / toks.length < 0.002, [...new Set(unknown.map((t) => t.s))].slice(0, 20).join(' '));
none('every word in them has its pinyin', [...new Set(toks.filter((t) => t.kind === 'word' && !t.r).map((t) => t.s))]);

// -------------------------------------------------------------------- shorts
const reg = read('register.json');
dict.extend(Object.entries(reg).map(([k, row]) => ({ form: row.form || k, gloss: row.en, pos: L.register.pos(row.form || k, row.en), misc: [] })));
const shorts = fs.existsSync(path.join(D, 'shorts.json')) ? read('shorts.json').items : [];
check(`Shorts: ${shorts.length}, each with a channel`, shorts.length > 0 && shorts.every((v) => v.channel));
none('Shorts: a level, lines in order, both languages', shorts.filter((v) => !levels.includes(v.lv) || !v.cues.length || v.cues.some((c, i) => !c.ja || !c.en || c.e <= c.t || (i && c.t < v.cues[i - 1].t))).map((v) => v.id));
none('every subtitle starts inside the video', shorts.filter((v) => v.cues.some((c) => c.t > v.dur)).map((v) => v.id));
none('every colour in the Chinese has its partner in the English', shorts.flatMap((v) => v.cues.filter((c) => {
  const a = new Set(c.jg.map((g) => g[2])); const b = new Set(c.eg.map((g) => g[2]));
  return a.size !== b.size || [...a].some((g) => !b.has(g));
}).map((c) => `${v.id} ${c.ja}`)));
const NO_ENTRY = new Set([]);
none('every word in the Shorts can be tapped', shorts.flatMap((v) => v.cues.flatMap((c) => tokenize(c.ja).filter((t) => t.kind === 'unknown' && !NO_ENTRY.has(t.s.toLowerCase())).map((t) => `${v.id} ${t.s}`))));

console.log(bad ? `\n${bad} FAILED` : '\nChinese: all good');
process.exit(bad ? 1 : 0);
