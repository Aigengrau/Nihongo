// Dialect and casual marking, on real text. Two ways to get this wrong, both
// of which shipped:
//   · marking standard Japanese as dialect — や (and), し, ええ (yes), とる,
//     こわい (scary) and 投げる (throw) were all in the index;
//   · not marking dialect at all, because the dictionary did not know the
//     word and split it into fragments — め・っ・ちゃ.
//   node build/test/register.mjs
import fs from 'node:fs';
const files = { 'dict/common.json': 'app/data/dict/common.json', 'register.json': 'app/data/register.json' };
globalThis.fetch = async (u) => {
  const k = Object.keys(files).find((x) => String(u).endsWith(x));
  return { ok: true, status: 200, json: async () => JSON.parse(fs.readFileSync(files[k], 'utf8')) };
};
globalThis.window = { dispatchEvent() {} };
globalThis.CustomEvent = class { constructor(n) { this.type = n; } };
const warn = console.warn;
console.warn = () => {};   // no IndexedDB under Node: the store says so, loudly
const dict = await import('../../app/js/dict.js');
const { tokenize } = await import('../../app/js/tokenize.js');
const register = await import('../../app/js/register.js');
await dict.load();
await register.ready();
await register.setEnabledTags(['casual', ...register.DIALECTS]);
console.warn = warn;

let fails = 0;
const check = (name, ok, detail = '') => {
  if (!ok) fails++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${!ok && detail ? `  — ${detail}` : ''}`);
};
const marked = (s) => tokenize(s, dict.lookup)
  .map((t) => ({ s: t.s, m: register.markOf(t.s, t.base)?.tag }))
  .filter((t) => t.m);

const STANDARD = [
  'りんごやバナナを買いました。', '雨も降るし、寒いし、家にいます。', 'ええ、そうです。',
  '写真をとる。', 'ボールを投げる。', 'こわい夢を見た。', 'えらい人に会った。', 'じゃあ、また明日。',
  '自分で作りました。', 'うちに帰ります。', 'あんな人は初めてだ。', '時計をなおす。',
  '先生がおられます。', '違う意見もある。', 'だめだよ。', '本当にありがとう。', '五千円です。',
  '宿題をやめときます。', 'ケーキを食べちゃう。', 'ほかの人に聞いて。', 'この辺に住んでいます。',
  'お母さんに電話した。', 'たくさん食べた。', '寒くないですか。', 'とても面白い映画でした。',
];
for (const s of STANDARD) {
  const m = marked(s);
  check(`standard, unmarked: ${s}`, m.length === 0, m.map((x) => `${x.s}⟨${x.m}⟩`).join(' '));
}

const KANSAI = [
  ['めっちゃ好きやねん。', 'めっちゃ'], ['それ、ほんま？', 'ほんま'], ['あかん、遅れる。', 'あかん'],
  ['これ、なんぼ？', 'なんぼ'], ['マクド行かへん？', 'マクド'], ['帰りに豚まん買うてきて。', '豚まん'],
  ['めばちこできてもうた。', 'めばちこ'], ['ほな、行こか。', 'ほな'], ['めっちゃ寒ない？', '寒ない'],
  ['これ、ほかしといて。', 'ほかしといて'], ['あほちゃうか。', 'あほ'], ['飴ちゃんいる？', '飴ちゃん'],
  ['明日は行かれへんねん。', '行かれへん'], ['なんでやねん。', 'なんでやねん'], ['おおきに。', 'おおきに'],
  ['うそやん！', 'うそやん'], ['これ、ええやん！', 'ええやん'],
];
for (const [s, want] of KANSAI) {
  const m = marked(s);
  check(`Kansai, marked: ${s} → ${want}`, m.some((x) => x.s === want && x.m === 'kansai'),
    tokenize(s, dict.lookup).map((t) => t.s).join('|'));
}

const e = dict.explain('ほかした');
check('a dialect verb deinflects: ほかした → ほかす', e?.base === 'ほかす', JSON.stringify(e?.base));
const g = dict.explain('めっちゃ')?.entries?.[0]?.senses?.[0];
check('a dialect word has a definition to tap', g?.gloss === 'very' && g.miscLabels.includes('Kansai dialect'), JSON.stringify(g));

console.log(fails ? `\n${fails} FAILED` : '\nregister: all good');
process.exit(fails ? 1 : 0);
