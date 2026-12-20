// Chinese words do not change; what changes is what is put around them.
//
// Where other languages drill endings, this drills patterns: 去 -> 没去, 去过,
// 去不去. Each word carries only the patterns it sounds natural in (build/zh/
// content/drill.txt). As for the other languages the data file keeps a word's
// forms as one string in the order of KEYS.
export const LABELS = [
  ['not', 'don’t, won’t'], ['notyet', 'didn’t, haven’t'], ['done', 'did it: it’s done'], ['ask', '… or not? (a question)'],
  ['ever', 'have done it before'], ['never', 'have never done it'], ['now', 'doing it right now'], ['dont', 'don’t do it!'],
  ['try', 'just a bit, have a go'], ['stay', 'and it stays that way'], ['can', 'can, manage to'], ['cant', 'can’t, not manage to'],
  ['once', 'as soon as …'], ['nonstop', '… and won’t stop'], ['must', 'absolutely must'],
  ['very', 'plain statement, “very”'], ['plainnot', 'not …'], ['which', '… or not? (a question)'], ['too', 'too …!'],
  ['more', 'more, even more'], ['most', 'the most'], ['bit', 'a bit too … (a complaint)'], ['now_is', 'has become …'],
  ['growing', 'more and more …'], ['extreme', 'extremely …'], ['however', 'however … it is'],
  ['one', 'one of them'], ['this', 'this one'], ['whichone', 'which one?'], ['several', 'several, a few'], ['every', 'every one'],
];
export const KEYS = LABELS.map(([k]) => k);
export const CONJ = Object.fromEntries(LABELS);

/** When each pattern is drilled for the first time. */
const pick = (...keys) => keys.map((k) => [k, CONJ[k]]);
export const BY_LEVEL = {
  HSK1: pick('not', 'notyet', 'done', 'ask', 'very', 'plainnot', 'which', 'too', 'one'),
  HSK2: pick('ever', 'now', 'dont', 'more', 'most', 'this', 'whichone'),
  HSK3: pick('never', 'try', 'stay', 'can', 'cant', 'now_is', 'growing', 'several'),
  HSK4: pick('bit', 'extreme', 'every'),
  HSK5: pick('once', 'nonstop', 'however'),
  HSK6: pick('must'),
};

/** @param {{[id:string]: [string, string]}} packed word id -> [class, forms joined by |] */
export function decode(packed) {
  const out = {};
  for (const [id, [cls, joined]] of Object.entries(packed || {})) {
    const forms = {};
    joined.split('|').forEach((f, i) => { if (f) forms[KEYS[i]] = f; });
    out[id] = { cls, forms };
  }
  return out;
}

const COUNT = ['个', '本', '张', '条', '只', '件', '把', '辆', '家', '台', '双', '杯', '块', '支', '座', '位', '朵', '间', '棵', '封'];
/** Wrong answers that are worth thinking about: 一张书 and 一个书 against 一本书. */
export function decoys(answer, key, t) {
  if (!['one', 'this', 'whichone', 'several', 'every'].includes(key)) return [];
  const m = t.cls.split(' ').pop();
  const head = answer.slice(0, 1); const tail = answer.slice(1 + m.length);
  return COUNT.filter((c) => c !== m && c !== '个').sort(() => 0.5 - Math.random()).slice(0, 3).map((c) => head + c + tail);
}
