// entries.json + taught.json -> app/data/zh/dict/common.json, the dictionary behind every tap.
//   node build/zh/dict.mjs
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { HAN, hasHan } from '../../app/js/lang/zh/text.js';
import { CACHE, CONTENT, OUT, lines, cut, jieba, syllabus } from './lib.mjs';

const read = (f) => JSON.parse(fs.readFileSync(path.join(CACHE, f), 'utf8'));
const taught = read('taught.json'); const entries = read('entries.json');
const freq = new Map(fs.readFileSync(path.join(CACHE, 'freq.tsv'), 'utf8').split('\n').map((l) => l.split('\t')).map(([w, a, b]) => [w, [+a, +b]]));
const jb = jieba(); const total = [...jb.values()].reduce((a, [n]) => a + n, 0);
const LETTER = { noun: 'n', verb: 'v', adjective: 'a', adverb: 'd', pronoun: 'r', number: 'm', 'measure word': 'q', preposition: 'p', conjunction: 'c', particle: 'u', interjection: 'e', sound: 'o', idiom: 'i', phrase: 'l', prefix: 'h', suffix: 'k', name: 'N' };
const FOLD = { n: 'n', nr: 'N', ns: 'N', nt: 'N', nz: 'N', s: 'n', f: 'n', t: 'n', v: 'v', vd: 'v', vn: 'vn', vi: 'v', vq: 'v', a: 'a', ad: 'ad', an: 'an', b: 'a', z: 'a', d: 'd', r: 'r', m: 'm', mq: 'm', q: 'q', p: 'p', c: 'c', u: 'u', uj: 'u', ul: 'u', uv: 'u', ud: 'u', uz: 'u', ug: 'u', y: 'u', e: 'e', o: 'o', i: 'i', l: 'l', j: 'n', h: 'h', k: 'k' };

/** How common for cutting sentences: the corpora agree, or the word is doubted a little. */
export const weight = (w) => {
  const j = jb.get(w) ? Math.log10((jb.get(w)[0] / total) * 1e9) : 0; const [a] = freq.get(w) || [0];
  return j && a ? (Math.max(j, 1) + a) / 2 : Math.max(0, (j || a) - 0.6);
};
// Words the corpora cut in two, so that their own count says too little: at least this.
const HOLD = new Map(Object.entries({ 不客气: 5, 有的: 4.5, 要不: 3.5, 得了: 3, 倒是: 5, 后年: 4.3, 中年: 4.6, 老年: 4.6, 老是: 5, 路人: 4.7, 后人: 4.2, 由来: 4.6, 千克: 4.2, 报到: 4.5, 转交: 4.2, 本科: 4.8, 看中: 4.4 }));
const drop = new Set(lines('dict-drop.txt').flatMap((l) => l.split(/\s+/)));
const KNOWN = new Set(taught.map((t) => t.w));
// Other readings worth knowing of a character that is taught; the rest (说 shuì) are for scholars.
const ALSO = new Set('觉 jiào,假 jià,都 dū,发 fà,血 xuè,更 gēng,教 jiào,曲 qū,差 chā,差 chāi,弹 dàn,传 zhuàn,系 jì,露 lòu,薄 bó,落 là,分 fèn,称 chèn,难 nàn,朝 zhāo,处 chǔ,刺 cì,间 jiàn,结 jiē,率 shuài,切 qiè,强 qiǎng,塞 sài,散 sǎn,省 xǐng,盛 chéng,相 xiàng,应 yìng,折 shé,正 zhēng,中 zhòng,子 zi,把 bà,参 shēn,藏 zàng,冲 chòng,答 dā,降 xiáng,角 jué,据 jū,卡 qiǎ,令 lǐng,没 mò,宁 nìng,泊 pō,铺 pù,曾 zēng,占 zhān,涨 zhàng,便 pián,背 bēi,过去 guò qu,圈 juàn,漂 piào,漂 piǎo,扇 shān,吓 hè,要 yāo,晕 yùn,着 zhuó,钻 zuàn,挑 tiǎo,恶心 è xīn,言语 yán yu,盖 gài,头 tou'.split(','));
const LATIN = /^[A-Za-z]+$/;

// Everything written for the app must be tappable, however rare the word.
const own = new Set();
{
  const texts = [];
  const walk = (d) => { for (const f of fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }) : []) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (/\.txt$/.test(f.name) && !/^(gloss|dict|words|readings|trad)/.test(f.name)) texts.push(fs.readFileSync(p, 'utf8')); } };
  walk(CONTENT); walk(path.resolve(CONTENT, '../shorts'));
  for (const f of ['examples.json']) if (fs.existsSync(path.join(CACHE, f))) texts.push(fs.readFileSync(path.join(CACHE, f), 'utf8'));
  const all = new Set(entries.map((e) => e.w)); const longest = 8;
  for (const run of texts.join('\n').match(/[㐀-鿿]+/g) || []) for (let i = 0; i < run.length; i++) for (let n = 2; n <= longest && i + n <= run.length; n++) { const s = run.slice(i, i + n); if (all.has(s)) own.add(s); }
}

const rows = [];
const tidy = (s) => s.replace(/\|/g, '/');
const seen = new Set();
const push = (r) => { const k = `${r.w} ${r.py}`; if (seen.has(k)) return; seen.add(k); rows.push(r); };
const hsk = new Map(syllabus().map((x) => [x.s, x.p]));
const byKey = new Map(entries.map((e) => [`${e.w} ${e.py}`, e]));
for (const t of taught) {
  const e = byKey.get(`${t.w} ${t.r}`);
  const mine = t.m.join('; ');
  const said = new Set(mine.toLowerCase().match(/[a-z]{3,}/g) || []);
  const other = (e?.ss || []).filter((g) => !/^(CL:|surname)/.test(g) && !(g.toLowerCase().replace(/\([^)]*\)/g, '').match(/[a-z]{3,}/g) || []).every((x) => said.has(x))).slice(0, 4);
  const first = LETTER[t.p] || 'l';
  // What else it can be, from the syllabus's own list of parts.
  const more = (hsk.get(t.w) || []).map((p) => FOLD[p] || '').join('');
  push({ w: t.w, py: t.r, p: [...new Set(first + (jb.get(t.w) ? FOLD[jb.get(t.w)[1]] || '' : '') + more)].filter((c) => 'nvadrmqpcu'.includes(c) || c === first).slice(0, 3).join(''), g: [mine, ...other].map(tidy), z: Math.max(weight(t.w), HOLD.get(t.w) || 0), t: t.t || '', lv: t.lv, sep: t.sep });
}
for (const l of lines('dict-extra.txt')) { const [w, py, p, g, z] = cut(l); push({ w, py, p, g: [g], z: +z, t: '' }); }
const extra = new Set(rows.map((r) => r.w));
for (const e of entries) {
  if (extra.has(e.w) && !ALSO.has(`${e.w} ${e.py}`)) continue;
  if (drop.has(e.w) && !KNOWN.has(e.w)) continue;
  const z = weight(e.w); const one = [...e.w].length === 1;
  if (one ? z < 1.8 && !own.has(e.w) : z < 2.75 && !own.has(e.w)) continue;
  const cap = /^\p{Lu}/u.test(e.py);
  const p = cap ? 'N' : (FOLD[jb.get(e.w)?.[1]] || (/^to /.test(e.ss[0]) ? 'v' : 'n'));
  push({ w: e.w, py: e.py, p: p === 'N' && !cap ? 'n' : p, g: e.ss.slice(0, 4).map((s) => tidy(s.length > 110 ? `${s.slice(0, 106).replace(/\s\S*$/, '')} …` : s)), z: cap ? z - 0.3 : z, t: e.t });
}
// 王 is a king, and more often the person in front of you.
const NAMES = '王李张刘陈杨赵黄周吴徐孙胡朱高林何郭马罗梁宋郑谢韩唐冯于董萧程曹袁邓许傅沈曾彭吕苏卢蒋蔡贾丁魏薛叶阎余潘杜戴夏钟汪田任姜范方石姚谭廖邹熊金陆郝孔白崔康毛邱秦江史顾侯邵孟龙万段雷钱汤尹黎易常武乔贺赖龚文';
const heads = new Map();
for (const r of rows) if (!heads.has(r.w)) heads.set(r.w, r);
for (const c of NAMES) { const r = heads.get(c); const cap = r && r.py[0].toUpperCase() + r.py.slice(1); if (r && !r.g.some((g) => g.startsWith('surname'))) r.g.push(`surname ${c === '曾' ? 'Zēng' : c === '任' ? 'Rén' : cap}`); }

const posList = [...new Set(rows.map((r) => r.p))];
const json = { v: 1, pos: posList, t: rows.flatMap((r, i) => (r.lv ? [i] : [])), sep: rows.flatMap((r, i) => (r.sep ? [i] : [])), names: NAMES, e: rows.map((r) => [r.w, r.py, posList.indexOf(r.p), r.g.join('|'), Math.round(r.z * 10), r.t]) };
fs.mkdirSync(path.join(OUT, 'dict'), { recursive: true });
const text = JSON.stringify(json);
fs.writeFileSync(path.join(OUT, 'dict', 'common.json'), text);
console.log(`${rows.length} entries (${json.t.length} taught, ${json.sep.length} that split), ${new Set(rows.filter((r) => [...r.w].length === 1 && HAN.test(r.w)).map((r) => r.w)).size} characters, ${(text.length / 1e6).toFixed(1)}M characters, ${(gzipSync(text).length / 1024).toFixed(0)} KB compressed`);
