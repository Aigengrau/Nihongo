// Chinese text: characters, pinyin, and numbers written in characters.

export const HAN = /[㐀-䶿一-鿿〇]/;
export const hasHan = (s) => HAN.test(String(s ?? ''));

const MARKS = { a: 'āáǎà', e: 'ēéěè', i: 'īíǐì', o: 'ōóǒò', u: 'ūúǔù', ü: 'ǖǘǚǜ' };
const PLAIN = new Map(Object.entries(MARKS).flatMap(([v, four]) => [...four].map((c, n) => [c, [v, n + 1]])));

/** One syllable as dictionaries type it: ni3 -> nǐ, lu:4 -> lǜ, de5 -> de. */
export function mark(syl) {
  const m = /^([A-Za-zü:]+)([1-5])$/.exec(syl);
  if (!m) return syl.replace(/u:/g, 'ü').replace(/U:/g, 'Ü');
  const s = m[1].replace(/u:/g, 'ü').replace(/U:/g, 'Ü').replace(/v/g, 'ü');
  const t = +m[2];
  if (t === 5) return s;
  // The mark goes on a or e, on the o of ou, and otherwise on the last vowel.
  const low = s.toLowerCase();
  let at = low.search(/[ae]/);
  if (at < 0) at = low.indexOf('ou');
  if (at < 0) for (let i = low.length - 1; i >= 0; i--) if (MARKS[low[i]]) { at = i; break; }
  if (at < 0) return s;
  const c = MARKS[low[at]][t - 1];
  return s.slice(0, at) + (s[at] === low[at] ? c : c.toUpperCase()) + s.slice(at + 1);
}
export const pinyin = (numbered) => String(numbered ?? '').split(/\s+/).map(mark).join(' ');

/** The tone of one syllable, 1–5 (5 is the light one). */
export function tone(syl) {
  for (const c of String(syl).normalize('NFC').toLowerCase()) if (PLAIN.has(c)) return PLAIN.get(c)[1];
  return 5;
}
/** Without its tones, as people type on a phone: “nǐ hǎo” -> “nihao”, “lǜ” -> “lv” or “lu”. */
export const fold = (s) => [...String(s ?? '').normalize('NFC').toLowerCase()].map((c) => (PLAIN.has(c) ? PLAIN.get(c)[0] : c)).join('')
  .replace(/ü/g, 'v').replace(/[\s'’·-]+/g, '');
/** The same syllable in another tone: hǎo, 4 -> hào. */
export const retone = (syl, t) => mark([...syl.normalize('NFC')].map((c) => (PLAIN.has(c.toLowerCase()) ? PLAIN.get(c.toLowerCase())[0] : c)).join('') + t);

/** Pinyin over characters: 你好 + “nǐ hǎo” -> [["你","nǐ"],["好","hǎo"]]; 玩儿 + “wánr” is one syllable. */
export function align(word, reading) {
  if (!word) return [];
  if (!reading || !hasHan(word)) return [[word, null]];
  const chars = [...word];
  const syl = reading.split(/\s+/).filter(Boolean);
  const out = [];
  let n = 0;
  for (let i = 0; i < chars.length; i++) {
    if (!HAN.test(chars[i])) { if (syl[n] === chars[i]) n++; out.push([chars[i], null]); continue; }
    const one = syl[n++];
    if (!one) return [[word, reading]];
    if (chars[i + 1] === '儿' && /[^e]r$/.test(one)) out.push([chars[i] + chars[++i], one]);
    else out.push([chars[i], one]);
  }
  return n === syl.length ? out : [[word, reading]];
}

const DIGIT = { 〇: 0, 零: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
const UNIT = { 十: 10, 百: 100, 千: 1000 };
/** What a number written in characters comes to: 二十三 -> 23, 一万五千 -> 15000, 二〇二六 -> 2026. */
export function numberOf(s) {
  if (!/^[〇零一二两三四五六七八九十百千万亿]{2,}$/.test(s)) return null;
  if (!/[十百千万亿]/.test(s)) return s.length >= 3 ? +[...s].map((c) => DIGIT[c]).join('') : null;
  let total = 0; let section = 0; let digit = null; let last = 1;
  for (const c of s) {
    if (c in DIGIT) {
      if (digit) return null;                                       // 一二十 is “ten or twenty”
      digit = DIGIT[c]; if (!digit) last = 1;
    } else if (UNIT[c]) {
      if (digit === null && c !== '十') return null;
      section += (digit || 1) * UNIT[c]; last = UNIT[c]; digit = null;
    } else {
      const big = c === '万' ? 1e4 : 1e8;
      section += digit || 0; if (!section) return null;
      total = big === 1e8 ? (total + section) * big : total + section * big;
      section = 0; digit = null; last = big;
    }
  }
  // 一百五 is 150, 三万二 is 32000: a bare digit at the end takes the next unit down.
  if (digit) section += last > 10 ? digit * (last / 10) : digit;
  return total + section;
}
