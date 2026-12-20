// content/drill.txt and content/measure.txt -> the patterns each word is drilled in.
import { KEYS } from '../../app/js/lang/zh/conj.js';
import { lines, cut } from './lib.mjs';

export function measures() {
  const of = new Map();
  for (const l of lines('measure.txt')) {
    const [m, py, , nouns] = cut(l);
    for (const n of nouns.split(/\s+/)) if (!of.has(n)) of.set(n, [m, py]);
  }
  return of;
}

// Splitting verbs that do not sit well with 在… or with doubling.
const NOT_NOW = /毕业|堵车|生气|住院|点头|上当|排名|出国|留学|结婚|干杯|冒险/;
const DOUBLES = /见面|跳舞|跑步|游泳|洗澡|聊天儿|散步|拍照|照相|上网|帮忙|睡觉|请客|打工|握手|化妆|理发|排队/;

/** @returns pack: a word -> [its class, its forms joined by |], or null */
export function driller() {
  const sets = {};
  for (const l of lines('drill.txt')) {
    const at = l.indexOf(':');
    const k = l.slice(0, at);
    sets[k] ||= new Set();
    for (const w of l.slice(at + 1).trim().split(/\s+/)) sets[k].add(w);
  }
  const mw = measures();
  const seen = new Set();
  const forms = (w, part) => {
    const f = {};
    const a = w[0]; const b = w.slice(1);
    const ask = b ? `${a}不${w}？` : `${w}不${w}？`;
    let cls = '';
    if (part === 'noun') {
      const m = mw.get(w);
      if (!m) return null;
      seen.add(w);
      return [`counted with ${m[0]}`, { one: `一${m[0]}${w}`, this: `这${m[0]}${w}`, whichone: `哪${m[0]}${w}？`, several: `几${m[0]}${w}`, every: `每${m[0]}${w}` }];
    }
    if (part === 'adjective') {
      if (!sets.adj.has(w)) return null;
      seen.add(w);
      return ['describing word', { very: `很${w}`, plainnot: `不${w}`, which: ask, too: `太${w}了！`, more: `更${w}`, most: `最${w}`, bit: `有点儿${w}`, now_is: `${w}了`, growing: `越来越${w}`, extreme: `${w}极了`, however: `再${w}也……` }];
    }
    if (sets.split.has(w)) {
      cls = 'verb that splits';
      Object.assign(f, { not: `不${w}`, notyet: `没${w}`, done: `${a}了${b}`, ask, ever: `${a}过${b}`, never: `没${a}过${b}`, dont: `别${w}`, once: `一${w}就……` });
      if (!NOT_NOW.test(w)) f.now = `在${w}`;
      if (DOUBLES.test(w)) f.try = `${a}${a}${b}`;
    } else if (sets.result.has(w)) {
      cls = 'verb + result';
      Object.assign(f, /得/.test(w) && w.length === 3 ? { can: w, cant: w.replace('得', '不') } : { notyet: `没${w}`, done: `${w}了`, can: `${a}得${b}`, cant: `${a}不${b}` });
    } else if (sets.feel.has(w)) {
      cls = 'verb of state';
      Object.assign(f, { not: `不${w}`, ask });
    } else if (sets.act.has(w) || sets.go.has(w)) {
      cls = 'verb';
      Object.assign(f, { not: `不${w}`, notyet: `没${w}`, done: `${w}了`, ask, ever: `${w}过`, never: `没${w}过`, dont: `别${w}`, once: `一${w}就……` });
      if (sets.act.has(w)) { f.now = `在${w}`; f.try = b ? `${w}${w}` : `${w}一${w}`; }
    } else return null;
    seen.add(w);
    if (sets.stay.has(w)) f.stay = `${w}着`;
    if (sets.nonstop.has(w)) f.nonstop = `${w}个不停`;
    if (sets.must.has(w)) f.must = `非${w}不可`;
    return [cls, f];
  };
  const pack = (w) => {
    const got = forms(w.w, w.p);
    return got && [got[0], KEYS.map((k) => got[1][k] || '').join('|')];
  };
  /** Words in the lists that no taught word answered to. */
  const left = () => [...new Set([...mw.keys(), ...Object.values(sets).flatMap((s) => [...s])])].filter((w) => !seen.has(w));
  return { pack, left, mw };
}
