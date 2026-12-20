// Cutting Chinese into words, and giving every character the reading it has here.
//
// There are no spaces, so every way of cutting a stretch of text is weighed and
// the likeliest wins: each word costs more the rarer it is, so fewer, commoner
// words come out on top. Things no dictionary lists are put together by rule:
// numbers (二十三), words said twice (看看, 看一看, 高高兴兴), yes-no questions
// (是不是, 喜不喜欢), words that split (见了面), can and can't (听得懂, 买不到).
//
// Then the readings. 长 is cháng or zhǎng, 得 is de, děi or dé: the words around
// settle it, and the rules below say how.
import { HAN, numberOf, retone } from './text.js';
import { entriesOf, longestWord, partsOf, weightOf, wordOf, pinyinOf, nameOf, isTaught, splits, isSurname, howOf, entryNamed } from './dict.js';

const memo = new Map();
export const resetTokenizerCache = () => memo.clear();

const set = (s) => new Set(s.split(' '));
const NUM = /^[〇零一二两三四五六七八九十百千万亿几半]+$/;
const DIGITS = /^[0-9０-９]+([.:,][0-9]+)*%?$/;
const POINT = set('这 那 哪 每 某 各 几 两 一 半 整 头 上 下 此 该 本 同 另 第');
const PRON = set('我 你 您 他 她 它 我们 你们 他们 她们 它们 咱们 大家 自己 谁 人家 这 那 这里 那里');
const ADV = set('不 没 没有 也 都 就 还 才 又 再 很 太 真 最 更 已经 正在 正 在 常 常常 总 总是 一直 先 刚 刚刚 别 只 必须 一定 可能 应该 要 想 能 会 可以 得 经常 马上 快 一起 从来 到底 终于 突然 其实 当然 好好 必 总得 还得 也得 都得 就得');
const MODAL = set('要 想 能 会 可以 应该 可能 愿意 敢 必须 得 别 不要 快 来 去 请');
const is = (i, p) => partsOf(i).includes(p);
/** Can this be a verb in any of its readings? 下 is “under” first, and still 雪下得很大. */
const acts = (w) => !!entriesOf(w)?.some((i) => partsOf(i).includes('v'));
const verbal = (w) => { const l = entriesOf(w); return !!l && /^[va]/.test(partsOf(l[0])); };

/** The likeliest reading of a word that has several, by what stands around it. */
const READ = {
  了: ({ p, pp, n }) => (p === '不' || p === '得') && pp && verbal(pp) && n !== '得' ? 'liǎo' : 'le',
  得: ({ p, pt, n, nt }) => {
    if (set('了 到 过 分 奖 第一 冠军 病 癌症 满分 金牌 高分 了不起').has(n) && !(pt && /v/.test(pt) && n === '了不起')) return pt && /^[va]/.test(pt) && n !== '了' && n !== '过' && n !== '到' ? 'de' : 'dé';
    if (p && (/^[va]/.test(pt || '') || p === '玩儿' || (p.length === 1 && acts(p))) && !MODAL.has(p) && !ADV.has(p) && !PRON.has(p)) return 'de';
    if (nt && /[vdpa]|^l/.test(nt) && (!p || PRON.has(p) || ADV.has(p) || /[nrNd]/.test(pt || ''))) return 'děi';
    return 'de';
  },
  // 高兴地说, 慢慢地走 — but 这块地很大, 在地上
  地: ({ p, pt, n, nt }) => (n && /^[大小高低轻]声$/.test(p || '')) || (p && n && [...p].length > 1 && !/^[nrNqmpc]/.test(pt || 'd') && !/^[nNq]/.test(nt || 'n') && !set('上 下 里 面 太 很').has(n)) || (p && n && (p[0] === p[1] || /然$/.test(p))) ? 'de' : 'dì',
  着: ({ p, n }) => (p === '不' || p === '得' || (p === '睡' && (!n || n === '了' || n === '以后' || n === '的')) ? 'zháo' : 'zhe'),
  还: ({ p, n, nt }) => (set('给 钱 书 债 款 车 清 贷款 房贷 伞 东西').has(n) || (set('归 偿 借 要 来 去 忘了 没 记得 再 按时 把').has(p) && (!n || n === '了' || n === '呢')) || (p === '没' && n === '给') ? 'huán' : (n === '了' && /^n/.test(nt || '') ? 'huán' : 'hái')),
  长: ({ p, n, nn }) => (set('大 得 高 着 出 满 胖 成 个 在 好 痘痘 虫 草 肉 身体 错 什么 出来').has(n) || (set('胡子 牙 头发').has(n) && set('没 没有 会 开始 不 刚').has(p)) || (n === '了' && nn && p !== '头发' && p !== '变') ? 'zhǎng' : 'cháng'),
  行: ({ p, n }) => ((/^[第这那哪两三四五六七八九十几每各一]/.test(p || '') || p === '本' || p === '同') && n && !/^[不吗吧了？?，。！!]/.test(n) && n !== '人' ? 'háng' : 'xíng'),
  只: ({ p, pd, n, nt }) => (pd || /^[一两三四五六七八九十百千几半]+$/.test(p || '') || (set('画 买 养 有 抓 像').has(p) && /^n/.test(nt || '')) || ((p === '这' || p === '那' || p === '每' || p === '哪') && n && /^[naN]/.test(nt || '')) ? 'zhī' : 'zhǐ'),
  种: ({ p, pd, n }) => (!pd && !/^[什这那哪各每某几多两一二三四五六七八九十百千此同何]/.test(p || '') && (set('树 花 菜 地 田 草 了 着 下 上 满 在 些 点 粮食 蔬菜 水稻 果树 苹果 的').has(n) || !p) ? 'zhòng' : 'zhǒng'),
  重: ({ n }) => (set('写 做 来 看 说 读 装 印 走 拍 听 游 学 选 开 录 修 新 考 回 算 发').has(n) ? 'chóng' : 'zhòng'),
  过: ({ p, pt }) => (p && /v/.test(pt || '') && (!MODAL.has(p) || p === '来' || p === '去' || p === '想') && !ADV.has(p) ? 'guo' : 'guò'),
  为: ({ p, n, nt, list }) => (/(^[以被有]|[称作视誉分译改变定名合约仅均极最较更颇尤评选任升])$/.test(p || '') || DIGITS.test(n || '') || (NUM.test(n || '') && /^[nd]/.test(entriesOf(p || '') ? partsOf(one(p)) : '')) || (['以', '视', '称', '评', '选', '译', '改'].some((x) => list.includes(x)) && !/^[rv]/.test(nt || '')) ? 'wéi' : 'wèi'),
  干: ({ p, pt, n, nn }) => (set('净 燥 透 毛巾 衣服').has(n) || (n === '了' && !nn && /^n/.test(pt || '') && !/[人爸妈哥姐弟妹师生友们]$/.test(p)) || set('很 太 晒 擦 吹 口 变 烘 喝 烤 有点 有点儿 最 更 特别 晾 拧').has(p) || (p === '的' && !n) ? 'gān' : 'gàn'),
  空: ({ p, n }) => (set('有 没 没有 抽 得 填 有没有').has(p) && n !== '的' && n !== '房间' ? 'kòng' : 'kōng'),
  调: ({ p, n }) => (set('跑 声 语 音 被 工作 抽').has(p) || set('走 来 离 回 派 到').has(n) && p !== '把' ? 'diào' : 'tiáo'),
  倒: ({ p, n, nn }) => (set('摔 滑 病 晕 吹 推 打 撞 累 醉 绊 跌 压 刮 难 卧 不').has(p) || set('时差 下 在 闭 霉 塌 地 班 地铁 车 一趟').has(n) || (n === '了' && !/[给把杯水茶]/.test(p || '') && !/^(一|两|半|几|点|些)/.test(nn || '')) ? 'dǎo' : 'dào'),
  数: ({ p, n }) => (set('数 一 了 到 不 清 钱 着 星星 羊 一下 过').has(n) || (set('你 我 他 她 来 请 开始 从 会 在').has(p) && n !== '是') ? 'shǔ' : 'shù'),
  背: ({ p, n, nn }) => (p !== '把' && (set('着 包 起 书包 背包 一个 行李 孩子').has(n) || (n === '上' && set('书包 背包 包 行李').has(nn))) ? 'bēi' : 'bèi'),
  炸: ({ n }) => (set('鸡 鱼 薯条 薯 酱 虾 油条 着 得 糊 鸡翅').has(n) ? 'zhá' : 'zhà'),
  划: ({ n }) => (set('船 算 破 着 伤 拳').has(n) ? 'huá' : 'huà'),
  吐: ({ n }) => (set('出 痰 舌头 口水 槽').has(n) ? 'tǔ' : 'tù'),
  系: ({ p, n }) => (p === '怎么' || set('鞋带 安全带 领带 上 好 着 紧 了 围巾').has(n) ? 'jì' : 'xì'),
  量: ({ n }) => (set('一下 体温 身高 了 一 尺寸 血压 量').has(n) ? 'liáng' : 'liàng'),
  转: ({ p, n, before }) => (set('圈 一圈 圈圈 来转去 个圈 转').has(n) || p === '转' || /[绕围]着/.test(before) ? 'zhuàn' : 'zhuǎn'),
  好: ({ p, n }) => (p === '爱' || n === '面子' || (p === '不' && n === '学') ? 'hào' : 'hǎo'),
  看: ({ n }) => (set('家 孩子 门 着孩子').has(n) ? 'kān' : 'kàn'),
  觉: ({ before }) => (/[睡午]/.test(before.slice(-8)) ? 'jiào' : 'jué'),
  假: ({ p, n, before }) => ((p === '的' && !n) || /[天周月年个长短寒暑]$/.test(p || '') || /[放请休度寒暑婚产病事]$/.test(before) ? 'jià' : 'jiǎ'),
  尽: ({ n }) => (set('早 快 可能 管').has(n) ? 'jǐn' : 'jìn'),
  发: () => 'fā',
  差: ({ p }) => (p === '出' ? 'chāi' : 'chà'),
  落: ({ n, list }) => (n === '在' && (list.includes('把') || ['手机', '钥匙', '钱包', '雨伞', '伞', '书包', '眼镜', '作业', '护照'].some((x) => list.includes(x))) ? 'là' : 'luò'),
  哦: ({ p, n }) => (p && !n ? 'o' : 'ò'),
  的: () => 'de',
};

/** The entry of `w` that fits where it stands. */
function choose(w, at) {
  const l = entriesOf(w);
  if (!l) return -1;
  if (l.length === 1 || !READ[w]) return l[0];
  const r = READ[w](at);
  return l.find((i) => pinyinOf(i) === r) ?? l[0];
}

// ---------------------------------------------------------------- putting words together
const LOG = 9.2;                                         // the cost of a word seen once in a billion
const cost = (i) => LOG - weightOf(i) - (isTaught(i) ? 0.25 : 0);
const one = (w) => entriesOf(w)?.[0] ?? -1;
const isVerb = (i) => i >= 0 && /v/.test(partsOf(i));
const firstVerb = (i) => i >= 0 && /^[va]/.test(partsOf(i));
const isAdj = (i) => i >= 0 && /a/.test(partsOf(i));
const INSIDE = /^(了|着|过|完|个|不了|得了|了个|过个|了一个|一个|一下|点儿?|了点儿?|不成|了一会儿?|一会儿?|了几个|什么|他的|你的|我的|了半天|个热水|了两次|过一次|过几次|了一次|一次|了一天|不上|得上|了一|我一|你一|几个)$/;

/** Words made by rule that start at `at` in `s`: [length, entry, cost, reading]. */
function made(s, at, out) {
  const a = s[at];
  const add = (len, i, c, r) => out.push([len, i, c, r]);
  const A = one(a);
  const py = (i) => pinyinOf(i);
  // --- 二十三, 一百五, 二〇二六
  let k = at;
  while (k < s.length && /[〇零一二两三四五六七八九十百千万亿]/.test(s[k])) k++;
  for (let e = k; e > at + 1; e--) {
    const w = s.slice(at, e);
    if (w.at(-1) === '千' && /^[克米瓦]/.test(s.slice(e))) continue;   // 一千克: one kilogram
    if (numberOf(w) !== null && !(entriesOf(w) && isTaught(one(w)))) { add(e - at, -2, 3.2, [...w].map((c) => py(one(c))).join(' ')); break; }
  }
  // --- 小王, 老李
  if ((a === '小' || a === '老') && isSurname(s[at + 1]) && !entriesOf(s.slice(at, at + 2)) && !entriesOf(s.slice(at + 1, at + 3))) add(2, -3, 4.6, `${a === '小' ? 'Xiǎo' : 'Lǎo'} ${cap(py(one(s[at + 1])))}`);
  if (A >= 0) {
    const two = s[at + 1] === a;
    if (isVerb(A)) {
      if (two && s[at + 2] !== a && !entriesOf(a + a)) add(2, A, cost(A) + 1.6, `${py(A)} ${retone(py(A), 5)}`);                       // 看看
      if (s[at + 1] === '一' && s[at + 2] === a) add(3, A, cost(A) + 1.2, `${py(A)} yi ${py(A)}`);                  // 看一看
      if (s[at + 1] === '了' && s[at + 2] === a) add(3, A, cost(A) + 1.2, `${py(A)} le ${py(A)}`);                  // 看了看
      if (s.startsWith('了一', at + 1) && s[at + 3] === a) add(4, A, cost(A) + 1.2, `${py(A)} le yi ${py(A)}`);
    } else if (two && isAdj(A) && s[at + 2] !== a && !entriesOf(a + a)) add(2, A, cost(A) + 1.8, `${py(A)} ${py(A)}`);   // 红红(的)
    // --- 是不是, 有没有, 好不好; 喜不喜欢, 可不可以
    const no = s[at + 1];
    if ((no === '不' || no === '没') && s[at + 2] === a) {
      const r = no === '不' ? 'bu' : 'méi';
      if (firstVerb(A)) add(3, A, cost(A) + 0.9, `${py(A)} ${r} ${py(A)}`);
      const AB = s.slice(at + 2, at + 4); const i = one(AB);
      if (AB.length === 2 && i >= 0 && (isVerb(i) || isAdj(i)) && AB[1] !== no) add(4, i, cost(i) + 0.6, `${py(A)} ${r} ${py(i)}`);
    }
  }
  for (let n = 2; n <= 3; n++) {
    const w = s.slice(at, at + n);
    const i = w.length === n ? one(w) : -1;
    if (i < 0) continue;
    const next = s.slice(at + n);
    if (n === 2) {
      // --- 休息休息
      if (isVerb(i) && next.startsWith(w)) add(4, i, cost(i) + 1.6, `${py(i)} ${py(i)}`);
      // --- 喜欢不喜欢
      if ((isVerb(i) || isAdj(i)) && next[0] === '不' && next.startsWith(w, 1)) add(5, i, cost(i) + 0.9, `${py(i)} bù ${py(i)}`);
    }
    // --- 花儿, 这会儿
    if (n < 3 && next[0] === '儿' && !/^儿[子童女]/.test(next) && !entriesOf(`${w}儿`)) add(n + 1, i, cost(i) + 0.9, `${py(i)}r`);
    // --- 老师们
    if (next[0] === '们' && /n/.test(partsOf(i))) add(n + 1, i, cost(i) + 0.7, `${py(i)} men`);
  }
  if (A >= 0 && s[at + 1] === '儿' && /n/.test(partsOf(A)) && !/^[子童女]/.test(s.slice(at + 2)) && !'这那哪女'.includes(a)) add(2, A, cost(A) + 1.2, `${py(A)}r`);
  // --- 高高兴兴
  const aabb = s.slice(at, at + 4);
  if (aabb.length === 4 && aabb[0] === aabb[1] && aabb[2] === aabb[3] && aabb[0] !== aabb[2] && !entriesOf(aabb)) {
    const i = one(aabb[0] + aabb[2]);
    if (i >= 0) { const [x, y] = py(i).split(' '); add(4, i, cost(i) + 1, `${x} ${x} ${y} ${y}`); }
  }
  // --- 散散步, 帮帮忙
  const aab = s.slice(at, at + 3);
  if (aab.length === 3 && aab[0] === aab[1] && splits(aab[0] + aab[2])) { const i = one(aab[0] + aab[2]); const [x, y] = py(i).split(' '); add(3, i, cost(i) + 0.8, `${x} ${retone(x, 5)} ${y}`); }
  // --- 听不懂, 听得懂, 买不到 — where the whole is a word: 听懂, 买到
  if ((s[at + 1] === '不' || s[at + 1] === '得') && s[at + 2] && !entriesOf(s.slice(at, at + 3))) {
    for (const n of [2, 1]) {
      const tail = s.slice(at + 2, at + 2 + n); const w = a + tail; const i = tail.length === n ? one(w) : -1;
      if (i >= 0 && isVerb(i) && A >= 0 && acts(a) && !/^[是在有给对和跟把被为更很太最还配]/.test(tail) && !/^[要想会能可得觉记]/.test(a)) { const [x, ...y] = py(i).split(' '); add(2 + n, i, cost(i) + 1.4, `${x} ${s[at + 1] === '不' ? 'bu' : 'de'} ${y.join(' ')}`); break; }
    }
  }
  // --- 见了面, 睡了一觉, 洗个澡: the word splits around what is inside
  for (let len = 3; len <= 6 && at + len <= s.length; len++) {
    const head = a; const inside = s.slice(at + 1, at + len - 1);
    if (!INSIDE.test(inside)) continue;
    const w = head + s[at + len - 1];
    if (!splits(w) || entriesOf(s.slice(at, at + len)) || (a === '上' && /[关锁带爱追赶]/.test(s[at - 1] || ''))) continue;
    const i = one(w); const [x, y] = py(i).split(' ');
    add(len, i, cost(i) + 0.8, [x, ...read(inside), y].join(' '));
  }
}
const cap = (p) => p[0].toUpperCase() + p.slice(1);
/** A plain reading of something short, for what stands inside a split word. */
function read(s) { return cutRun(s).map((t) => t.r || t.s); }

// 三个人 is three people, not three “individuals”; 一把手 …
const REGROUP = { 个人: 1, 个子: 1, 把手: 1, 本书: 1, 张口: 1, 句话: 1, 件事: 1 };

// Two words that only look like one: 再 见他 (never see him again), 他说 的 话 (what
// he said), 一起 来. Asked with what follows, the character before, the word before.
const APART = {
  再见: (after) => /^[他她它你您我谁面到过]/.test(after),
  你好: (after, _, before) => !/^([吗啊呀]|$)/.test(after) || /^(对|给|跟|和|比|让|为|祝|希望|是|爱)$/.test(before),
  起来: (_, prev) => prev === '一',
  的话: (_, prev, before, all) => /[说讲]/.test(prev) || (PRON.has(before) && !/[是果]/.test(all)),
  常见: (after) => after[0] === '到',
  有关: (after) => /^[门灯系心]/.test(after),
  科学: (after, prev) => prev === '本' && after[0] === '的',   // 他本科学的是历史
  好多: (after) => after[0] === '了',
  个人: (after, prev) => prev === '有' && !/^[特原隐风意爱观信经]/.test(after),   // 有个人说, somebody said
};

function cutRun(s) {
  // best[i]: the cheapest way to have cut everything before i
  const N = s.length;
  const best = new Array(N + 1).fill(null);
  best[0] = { c: 0 };
  for (let at = 0; at < N; at++) {
    if (!best[at]) continue;
    const from = best[at].c;
    const go = (len, c, t) => { const e = at + len; if (!best[e] || from + c < best[e].c - 1e-9) best[e] = { c: from + c, at, t }; };
    if (!HAN.test(s[at])) {
      // Latin letters and digits travel together: APP, 2026, 3.5; some are words here (T恤).
      let e = at; while (e < N && !HAN.test(s[e])) e++;
      go(e - at, 1, { s: s.slice(at, e), kind: 'punct' });
    } else go(1, LOG + 3, { s: s[at], kind: 'unknown' });
    const before = best[at].t?.s || '';
    for (let len = 1; len <= longestWord() && at + len <= N; len++) {
      const w = s.slice(at, at + len); const l = entriesOf(w);
      if (!l || (len === 1 && !HAN.test(w))) continue;
      let c = cost(l[0]);
      if (REGROUP[w] && (NUM.test(before) || POINT.has(before) || DIGITS.test(before))) c += 8;
      if (w === '不了') c += best[at].t && verbal(before) ? -3.4 : 6;
      if (w === '才能' && before !== '的' && before !== '有' && !/^([，。！？]|$|和|的)/.test(s.slice(at + len))) c += 5;
      if (w === '上吊' && s[at + 2] === '着') c += 6;                                  // 天花板上 吊着
      if ((w === '要不' || w === '得了') && !before) c -= /^[，！。]|^$/.test(s.slice(at + 2)) || w === '要不' ? 3 : 0;
      if (w === '有的' && !before && !/^是/.test(s.slice(at + 2))) c -= 3;              // 有的人…，有的人…
      if (len === 2 && APART[w]?.(s.slice(at + 2), s[at - 1] || '', before, s.slice(0, at))) c += 8;
      if (w === '将来' && /^\S*(访|到)/.test(s.slice(at + 2))) c += 3;
      go(len, c, { s: w, kind: 'word', i: l[0] });
    }
    if (HAN.test(s[at])) { const list = []; made(s, at, list); for (const [len, i, c, r] of list) go(len, c, { s: s.slice(at, at + len), kind: 'word', i, r }); }
  }
  const out = [];
  for (let e = N; e > 0; e = best[e].at) out.unshift({ ...best[e].t, at: best[e].at });
  // --- what each character says here
  for (let n = 0; n < out.length; n++) {
    const t = out[n];
    if (t.kind !== 'word' || t.r || t.i < 0) continue;
    const l = entriesOf(t.s);
    if (l.length > 1 && READ[t.s]) {
      const p = out[n - 1]; const q = out[n + 1];
      const pos = (x) => (x?.i >= 0 ? partsOf(x.i) : x?.i === -2 ? 'm' : '');
      const word = (x) => (x ? x.s : '');
      t.i = choose(t.s, { p: word(p), pp: word(out[n - 2]), pt: pos(p), pd: !!p && DIGITS.test(p.s), n: word(q), nn: word(out[n + 2]), nt: pos(q), before: s.slice(0, t.at), list: out.slice(Math.max(0, n - 8), n).map((x) => x.s) });
    }
    t.r = pinyinOf(t.i);
  }
  return out;
}

/**
 * @returns {{s:string, i:number, kind:string, base?:string, r?:string}[]}
 * `base` names the dictionary entry (dict.js), `r` is the pinyin in this sentence.
 */
export function tokenize(text) {
  text = String(text ?? '');
  const hit = memo.get(text);
  if (hit) return hit;
  const out = [];
  for (const m of text.matchAll(/([A-Za-z0-9０-９.:%]*[㐀-䶿一-鿿〇][A-Za-z0-9㐀-䶿一-鿿〇]*)|([^㐀-䶿一-鿿〇]+)/g)) {
    if (m[2]) { for (const x of m[2].matchAll(/\s+|[A-Za-z0-9０-９]+(?:[.:,'’-][A-Za-z0-9]+)*%?|[^\sA-Za-z0-9０-９]+/g)) out.push({ s: x[0], i: m.index + x.index, kind: 'punct' }); continue; }
    for (const t of cutRun(m[1])) {
      const i = m.index + t.at;
      if (t.kind !== 'word') out.push({ s: t.s, i, kind: t.kind });
      else if (t.i === -2) out.push({ s: t.s, i, kind: 'word', base: t.s, r: t.r });
      else if (t.i === -3) out.push({ s: t.s, i, kind: 'word', base: t.s[1], r: t.r });
      else out.push({ s: t.s, i, kind: 'word', base: nameOf(t.i), r: t.r });
    }
  }
  if (memo.size > 4000) memo.clear();
  memo.set(text, out);
  return out;
}

/** The same, cut at the given places as well, with some stretches kept whole
 *  (the Shorts subtitles say where). */
export function splitAt(text, breaks, lookup, keep = null) {
  if (!breaks?.length && !keep?.length) return tokenize(text);
  const cuts = [...new Set([...(breaks || []), ...(keep || []).flat(), text.length])].sort((x, y) => x - y);
  const out = [];
  let from = 0;
  for (const c of cuts) {
    if (c <= from) continue;
    const s = text.slice(from, c);
    if (keep?.some(([a, b]) => a === from && b === c)) {
      const i = one(s);
      out.push({ s, i: from, kind: 'word', base: i >= 0 ? nameOf(i) : s, r: i >= 0 ? pinyinOf(i) : read(s).join(' ') });
    } else for (const t of tokenize(s)) out.push({ ...t, i: t.i + from });
    from = c;
  }
  return out;
}
export { howOf, entryNamed };
