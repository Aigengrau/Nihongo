// Is the Korean side whole? The data the phone gets, the word lookup, the sound
// hints, the endings, and that the Korean pack answers everything the Japanese one does.
//   node build/ko/test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, CONTENT, OUT as D } from './lib.mjs';

globalThis.NIHONGO_LANG = 'ko';
const read = (f) => JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'));
globalThis.fetch = async (u) => ({ ok: true, status: 200, json: async () => read(String(u).replace('./data/ko/', '')) });

const { LANGS, L } = await import('../../app/js/lang/index.js');
const dict = await import('../../app/js/dict.js');
const { tokenize, splitAt } = await import('../../app/js/tokenize.js');
const { pronounce, romanize } = await import('../../app/js/lang/ko/text.js');
const { formsOf, KEYS } = await import('../../app/js/lang/ko/conj.js');
await dict.load();

let bad = 0;
const check = (name, ok, why = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !why ? '' : `  — ${why}`}`); };
const none = (name, list) => check(name, !list.length, `${list.length}: ${list.slice(0, 6).join(' · ')}`);
const HAN = /[가-힣]/;

// ----------------------------------------------------------------- the packs
check('Korean is the live pack', L.id === 'ko' && L.db === 'nihongo-ko' && new Set(Object.values(LANGS).map((x) => x.db)).size === Object.keys(LANGS).length);
const shape = (o, at = '', out = new Map()) => {
  for (const [k, v] of Object.entries(o)) { out.set(at + k, typeof v); if (v && typeof v === 'object' && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype && !at) shape(v, `${k}.`, out); }
  return out;
};
const ja = shape(LANGS.ja); const ko = shape(LANGS.ko);
none('the Korean pack has every field the Japanese one has', [...ja.keys()].filter((k) => !ko.has(k) && !/^(forms|levelNames|marks)\./.test(k)));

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
none('every word is read and translated', words.filter((w) => !/^[a-z' -]+( \[[가-힣 ː:]+\])?$/i.test(w.r) || !w.m?.[0] || /^[^(]*[가-힣]/.test(w.m[0])).map((w) => `${w.w} ${w.r} ${w.m?.[0]}`));
none('the hint over a word is its own spelling', words.filter((w) => w.f && w.f.map((p) => p[0]).join('') !== w.w).map((w) => `${w.w} ${JSON.stringify(w.f)}`));
none('the hint and the reading agree', words.filter((w) => !!w.f !== /\[/.test(w.r) || (w.f && w.f.map(([a, b]) => b || a).join('') !== w.r.match(/\[(.*)\]/)[1])).map((w) => `${w.w} ${w.r}`));
// Two words that look the same must say which one is asked for.
const twins = new Map(); for (const w of words) twins.set(w.w, [...(twins.get(w.w) || []), w]);
none('words that look the same are told apart on the question', [...twins.values()].filter((t) => t.length > 1 && (t.some((w) => !w.h) || new Set(t.map((w) => w.h)).size < t.length)).map((t) => t.map((w) => `${nameOf(w)}(${w.h || '?'})`).join('/')));
const known = read('sentences.json'); const i1 = read('i1.json');
none('every word has an example', words.filter((w) => !w.x?.length).map((w) => w.w));
none('no example points at a sentence that is not there', Object.values(i1).flat().filter((s) => !known[s]));
none('every sentence has both languages', Object.entries(known).filter(([, [a, e]]) => !HAN.test(a) || !/[a-z]/i.test(e)).map(([id]) => id));
none('turned-down sentences stay out', fs.readFileSync(path.join(CONTENT, 'reject.txt'), 'utf8').split('\n').filter((l) => !l.startsWith('#')).flatMap((l) => l.split(/\s+/)).filter((id) => /^\d+$/.test(id) && known[`tatoeba-${id}`]));
const audio = read('audio.json');
const chart = read('hangul.json');
const said = new Set(words.map((w) => `${w.w}|${w.r}`));
none('every recording belongs to a word of the course', Object.keys(audio).filter((k) => k.includes('|') && !said.has(k)));
check(`recordings: ${Object.keys(audio).length}`, Object.keys(audio).length > 550);
none('no recording for a word its twin says differently', Object.keys(audio).filter((k) => { const t = twins.get(k.split('|')[0]) || []; return new Set(t.map((w) => w.r)).size > 1; }));
check(`the chart has its sounds: ${chart.flat.length}`, chart.flat.length >= 110 && chart.flat.every((c) => c.iso && c.r && c.say));
none('the words on the chart are in the dictionary', chart.flat.flatMap((c) => c.x || []).filter(([w]) => !dict.lookupExact(w).length).map(([w]) => w));
none('every wrong way of saying it is wrong, and there are three', chart.flat.filter((c) => c.kind === 'rule' && (c.traps?.length !== 3 || c.traps.includes(c.r))).map((c) => c.iso));
const conj = read('conjugations.json');
none('every table belongs to a word', Object.entries(conj).filter(([id, t]) => byId.get(+id)?.w !== t[0]).map(([id]) => id));
const deck = new Map(levels.flatMap((lv) => at(lv, L.char.file).map((h) => [h.c, h])));
none('every root is translated and names two words or more', [...deck.values()].filter((h) => !h.m?.[0] || h.v.length < 2 || h.v.some((id) => !byId.has(id))).map((h) => h.c));
none('every root on a word has its card', [...new Set(words.flatMap((w) => (w.rt || []).filter((c) => !deck.has(c))))]);
for (const lv of levels) none(`${lv} grammar: pattern, meaning and two examples each`, at(lv, 'grammar').filter((p) => !p.pattern || !p.meaning || (p.x || []).length < 2).map((p) => p.pattern));
for (const s of read('stories/index.json')) {
  const st = read(`stories/${s.id}.json`);
  if (!levels.includes(st.lv) || !st.lines?.length || st.lines.some((l) => !l.ja || !l.en)) check(`story ${s.id}`, false);
}
const tracks = read('tracks/index.json');
check('tracks open', tracks.length >= 6 && tracks.every((t) => fs.existsSync(path.join(D, `tracks/${t.id}.json`))));
const videos = fs.existsSync(path.join(D, 'videos/index.json')) ? read('videos/index.json') : [];
none('videos: a level, a length, a human Korean track', videos.filter((v) => !levels.includes(v.lv) || !(v.durationSec > 0) || v.jaTrack !== 'manual' || (v.subs && !fs.existsSync(path.join(D, `videos/${v.id}.json`)))).map((v) => v.id));
check(`videos: ${videos.length}`, videos.length > 0);

// ------------------------------------------------- how it is cut and explained
// One per trap: particles, endings, helping verbs, contractions, look-alikes.
const line = (s) => tokenize(s).filter((t) => t.kind !== 'punct').map((t) => `${t.s}${t.base && t.base !== t.s ? `=${t.base}` : ''}`).join(' ');
for (const [text, want] of [
  ['저는 학생이에요.', '저 는=-는 학생 이에요=이다'],
  ['어제 친구를 만났어요.', '어제 친구 를=-를 만났어요=만나다'],
  ['도와주셔서 감사합니다.', null],
  ['물 좀 주세요.', '물 좀 주세요=주다'],
  ['음악을 듣고 있어요.', '음악 을=-을 듣고=듣다 있어요=있다'],
  ['여기서 기다릴게요.', '여기 서=-서 기다릴게요=기다리다'],
  ['뭐 드시겠어요?', '뭐 드시겠어요=드시다'],
]) { const got = line(text); if (want) check(`cuts “${text}”`, got === want, got); }
const baseOf = (s, w) => tokenize(s).find((t) => t.s === w)?.base;
for (const [text, word, want] of [
  ['집에 갔어요.', '갔어요', '가다'], ['날씨가 추워요.', '추워요', '춥다'], ['노래를 불러요.', '불러요', '부르다'],
  ['길이 멀어요.', '멀어요', '멀다'], ['서울에 사는 친구', '사는', '살다'], ['머리가 하얘요.', '하얘요', '하얗다'],
  ['손을 씻으세요.', '씻으세요', '씻다'], ['병이 나았어요.', '나았어요', '낫다'], ['짐을 실었어요.', '실었어요', '싣다'],
  ['할머니께서 주무세요.', '주무세요', '주무시다'], ['옷이 예쁘네요.', '예쁘네요', '예쁘다'], ['그 사람이 의사래요.', '의사', '의사'],
]) check(`${word} comes from ${want}`, dict.lookupExact(baseOf(text, word))[0]?.word === want, baseOf(text, word));
for (const [w, want] of [['갔어요', 'past'], ['가고 싶어요', null], ['먹으면', 'if'], ['춥지만', 'but']]) {
  if (want) check(`explains ${w}`, dict.explain(w)?.inflection?.join(' ').includes(want), JSON.stringify(dict.explain(w)?.inflection));
}
// Sound: the rules of the script stage, each one the other way round too.
for (const [w, want] of [['국물', '궁물'], ['음악', '으막'], ['좋다', '조타'], ['많아요', '마나요'], ['읽다', '익따'], ['설날', '설랄'], ['같이', '가치'], ['합니다', '함니다'], ['독립', '동닙'], ['앉아요', '안자요'], ['꽃이', '꼬치'], ['없어요', '업써요'], ['백화점', '배콰점'], ['학교', '학꾜']]) check(`${w} is said ${want}`, pronounce(w) === want, pronounce(w));
for (const [w, s, want] of [['한국어', '한구거', 'hangugeo'], ['학교', '학꾜', 'hakgyo'], ['안녕', '안녕', 'annyeong'], ['설날', '설랄', 'seollal'], ['좋다', '조타', 'jota'], ['김치', '김치', 'gimchi']]) check(`${w} is written ${want} in our letters`, romanize(s, w) === want, romanize(s, w));
for (const [w, irr, kind, k, want] of [
  ['가다', '', 'verb', 'pres', '가요'], ['먹다', '', 'verb', 'past', '먹었어요'], ['듣다', 'd', 'verb', 'if', '들으면'], ['돕다', 'b', 'verb', 'pres', '도와요'], ['춥다', 'b', 'adjective', 'desc', '추운'],
  ['살다', '', 'verb', 'formal', '삽니다'], ['살다', '', 'verb', 'desc', '사는'], ['짓다', 's', 'verb', 'pres', '지어요'], ['모르다', 'r', 'verb', 'pres', '몰라요'], ['쓰다', '', 'verb', 'pres', '써요'],
  ['그렇다', 'h', 'adjective', 'pres', '그래요'], ['예쁘다', '', 'adjective', 'past', '예뻤어요'], ['마시다', '', 'verb', 'pres', '마셔요'], ['공부하다', '', 'verb', 'past', '공부했어요'], ['책', '', 'noun', 'subj', '책이'], ['친구', '', 'noun', 'is', '친구예요'],
]) check(`${w}: ${k} is ${want}`, formsOf(w, irr, kind)[k] === want, formsOf(w, irr, kind)[k]);
const table = Object.values(L.conj.decode(conj));
none('every form of every drilled word is whole Hangul', table.flatMap((t) => Object.entries(t.forms).filter(([k, f]) => !KEYS.includes(k) || !/^[가-힣 ]+\??$/.test(f)).map(([k, f]) => `${t.w} ${k} ${f}`)));
// …and leads back to its word when it is tapped.
let forms = 0; const lost = [];
for (const t of table) for (const k of ['pres', 'past', 'if', 'desc', 'todo', 'since', 'subj', 'topic']) {
  const f = t.forms[k]; if (!f) continue;
  forms++;
  if (!tokenize(f).some((x) => dict.lookupExact(x.base || x.s)[0]?.word === t.w)) lost.push(`${f}<${t.w}`);
}
check(`forms lead back to their word (${forms - lost.length} of ${forms})`, lost.length / forms < 0.02, lost.slice(0, 20).join(' '));
const thin = table.flatMap((t) => Object.entries(t.forms).filter(([k]) => ['pres', 'past', 'if', 'desc', 'subj'].includes(k)).filter(([k, f]) => L.conj.decoys(f, k, t).some((x) => x === f || !x)).map(([k]) => `${t.w} ${k}`));
none('no wrong answer is the right one', thin);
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

// -------------------------------------------------------------------- shorts
const reg = read('register.json');
const extra = Object.entries(reg).map(([k, row]) => ({ form: row.form || k, gloss: row.en, pos: L.register.pos(row.form || k, row.en), misc: [] }));
dict.extend(extra);
none('every regional word can be tapped, in one piece where it has no spaces', extra.filter((x) => !/ /.test(x.form)).filter((x) => { const t = tokenize(x.form); return t.length !== 1 || t[0].kind === 'unknown'; }).map((x) => x.form));
none('every regional word belongs to a region', Object.values(reg).filter((x) => !x.t?.length || x.t.some((t) => !L.register.labels[t])).map((x) => x.form));
const shorts = fs.existsSync(path.join(D, 'shorts.json')) ? read('shorts.json').items : [];
check(`Shorts: ${shorts.length}, each with a channel`, shorts.length > 0 && shorts.every((v) => v.channel));
none('Shorts: a level, lines in order, both languages', shorts.filter((v) => !levels.includes(v.lv) || !v.cues.length || v.cues.some((c, i) => !c.ja || !c.en || c.e <= c.t || (i && c.t < v.cues[i - 1].t))).map((v) => v.id));
none('every subtitle starts inside the video', shorts.filter((v) => v.cues.some((c) => c.t > v.dur)).map((v) => v.id));
none('every colour in the Korean has its partner in the English', shorts.flatMap((v) => v.cues.filter((c) => {
  const a = new Set(c.jg.map((g) => g[2])); const b = new Set(c.eg.map((g) => g[2]));
  return a.size !== b.size || [...a].some((g) => !b.has(g));
}).map((c) => `${v.id} ${c.ja}`)));
const NO_ENTRY = new Set([]);
// Split as the phone splits them, with the breaks the scripts mark.
none('every word in the Shorts can be tapped', shorts.flatMap((v) => v.cues.flatMap((c) => splitAt(c.ja, c.b, dict.lookup, c.w).filter((t) => t.kind === 'unknown' && !NO_ENTRY.has(t.s.toLowerCase())).map((t) => `${v.id} ${t.s}`))));

console.log(bad ? `\n${bad} FAILED` : '\nKorean: all good');
process.exit(bad ? 1 : 0);
