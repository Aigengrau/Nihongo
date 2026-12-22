// Korean text: taking syllable blocks apart, how a word is really said, and the
// shapes a verb's stem takes before its endings.
//
// Everything below works on conjoining jamo (NFD), where a consonant that opens
// a syllable and the same consonant closing one are different characters. That
// is exactly the difference Korean endings hang on: 가 + ㅂ니다 closes the block.

export const HANGUL = /[가-힣]/;
export const D = (s) => String(s ?? '').normalize('NFD');
export const C = (s) => String(s ?? '').normalize('NFC');

const LEAD = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
const VOWEL = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'];
const TAIL = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];

/** 학 -> ['ㅎ', 'ㅏ', 'ㄱ'] */
export function split(ch) {
  const n = ch ? ch.charCodeAt(0) - 0xac00 : -1;
  if (n < 0 || n > 11171) return null;
  return [LEAD[(n / 588) | 0], VOWEL[((n % 588) / 28) | 0], TAIL[n % 28]];
}
export const join = (l, v, t = '') => String.fromCharCode(0xac00 + LEAD.indexOf(l) * 588 + VOWEL.indexOf(v) * 28 + TAIL.indexOf(t));
/** 'ㄴ데' written in an endings table: its first letter closes the block before it. */
export const ending = (s) => (/^[ㄱ-ㅎ]/.test(s) ? String.fromCharCode(0x11a7 + TAIL.indexOf(s[0])) + D(s.slice(1)) : D(s));
export const hasTail = (s) => { const x = split(s.slice(-1)); return !!x?.[2]; };
export const tailOf = (s) => split(s.slice(-1))?.[2] || '';

// ---------------------------------------------------------------- how it is said
/** What a closing consonant sounds like when nothing follows. */
const CLOSE = { ㄱ: 'ㄱ', ㄲ: 'ㄱ', ㅋ: 'ㄱ', ㄳ: 'ㄱ', ㄺ: 'ㄱ', ㄴ: 'ㄴ', ㄵ: 'ㄴ', ㄶ: 'ㄴ', ㄷ: 'ㄷ', ㅅ: 'ㄷ', ㅆ: 'ㄷ', ㅈ: 'ㄷ', ㅊ: 'ㄷ', ㅌ: 'ㄷ', ㅎ: 'ㄷ', ㄹ: 'ㄹ', ㄼ: 'ㄹ', ㄽ: 'ㄹ', ㄾ: 'ㄹ', ㅀ: 'ㄹ', ㅁ: 'ㅁ', ㄻ: 'ㅁ', ㅂ: 'ㅂ', ㅍ: 'ㅂ', ㅄ: 'ㅂ', ㄿ: 'ㅂ', ㅇ: 'ㅇ', '': '' };
const PAIR = { ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ' };
const TENSE = { ㄱ: 'ㄲ', ㄷ: 'ㄸ', ㅂ: 'ㅃ', ㅅ: 'ㅆ', ㅈ: 'ㅉ' };
const PUFF = { ㄱ: 'ㅋ', ㄷ: 'ㅌ', ㅂ: 'ㅍ', ㅈ: 'ㅊ' };
const NASAL = { ㄱ: 'ㅇ', ㄷ: 'ㄴ', ㅂ: 'ㅁ' };

/**
 * How a written word is said, block by block: 국물 -> 궁물, 좋아요 -> 조아요,
 * 같이 -> 가치. What spelling cannot tell (문법 -> 문뻡, 꽃잎 -> 꼰닙) the
 * dictionary file lists. Always as many blocks as were written.
 * `stem`: how many blocks at the front are a verb's stem, whose ㄴ and ㅁ make
 * what follows tense (참다 -> 참따, but 침대 stays); `han`: a word from Chinese
 * characters, where ㄹ does the same to ㄷ, ㅅ and ㅈ (갈등 -> 갈뜽).
 */
export function pronounce(word, { stem = 0, han = false } = {}) {
  const s = [...word].map((c) => split(c) || c);
  for (let i = 0; i < s.length; i++) {
    if (typeof s[i] === 'string') continue;
    const a = s[i]; const b = Array.isArray(s[i + 1]) ? s[i + 1] : null;
    const t = a[2];
    if (t && b) {
      const next = b[0];
      const two = PAIR[t];
      if (next === 'ㅇ') {
        if (t === 'ㅇ') { /* 강아지 */ } else if (t === 'ㅎ' || t === 'ㄶ' || t === 'ㅀ') {          // 좋아, 많아: the ㅎ is gone
          a[2] = '';
          if (two) b[0] = two[0];
        } else if (b[1] === 'ㅣ' && (t === 'ㄷ' || t === 'ㅌ' || t === 'ㄾ')) {                     // 굳이, 같이, 핥이다
          a[2] = t === 'ㄾ' ? 'ㄹ' : '';
          b[0] = t === 'ㄷ' ? 'ㅈ' : 'ㅊ';
        } else if (two) { a[2] = two[0]; b[0] = two[1] === 'ㅅ' ? 'ㅆ' : two[1]; } else { a[2] = ''; b[0] = t; }
      } else if (next === 'ㅎ' && /[ㄱㄷㅂㅈㄲㅋㅅㅆㅊㅌㅍㄺㄼㄵ]/.test(t)) {                       // 축하, 못해, 앉히다
        if (two) { a[2] = two[0]; b[0] = PUFF[two[1]]; } else {
          b[0] = t === 'ㅈ' ? 'ㅊ' : (t === 'ㄷ') && b[1] === 'ㅕ' ? 'ㅊ' : t === 'ㄷ' && b[1] === 'ㅣ' ? 'ㅊ' : PUFF[CLOSE[t]];
          a[2] = '';
        }
      } else if (/[ㅎㄶㅀ]/.test(t) && PUFF[next]) { a[2] = two ? two[0] : ''; b[0] = PUFF[next]; }    // 좋다, 많다
      else if (/[ㅎㄶㅀ]/.test(t) && next === 'ㅅ') { a[2] = two ? two[0] : ''; b[0] = 'ㅆ'; }          // 좋습니다
      else {
        let c = CLOSE[t];
        // 읽고 is 일꼬, 밟다 is 밥따; 넓다 stays 널따.
        if (t === 'ㄺ' && next === 'ㄱ') c = 'ㄹ';
        if (t === 'ㄼ' && a[0] === 'ㅂ' && a[1] === 'ㅏ') c = 'ㅂ';
        // After a stop the next consonant comes out tense; so after these two pairs.
        if ((/[ㄱㄷㅂ]/.test(c) || t === 'ㄵ' || t === 'ㄻ' || t === 'ㄼ' || t === 'ㄾ' || t === 'ㄺ') && TENSE[next]) b[0] = TENSE[next];
        else if (stem === i + 1 && /[ㄴㅁ]/.test(t) && /[ㄱㄷㅅㅈ]/.test(next)) b[0] = TENSE[next];
        else if (han && t === 'ㄹ' && /[ㄷㅅㅈ]/.test(next)) b[0] = TENSE[next];
        if (/[ㄴㅁ]/.test(next) && NASAL[c]) c = NASAL[c];                                              // 국물, 합니다
        if (next === 'ㄹ') {
          if (c === 'ㄴ') c = 'ㄹ';                                                                      // 연락
          else if (c === 'ㅁ' || c === 'ㅇ') b[0] = 'ㄴ';                                                // 종로
          else if (NASAL[c]) { c = NASAL[c]; b[0] = 'ㄴ'; }                                              // 독립
        } else if (next === 'ㄴ' && c === 'ㄹ') b[0] = 'ㄹ';                                             // 설날
        a[2] = c;
      }
    } else a[2] = CLOSE[t];
    // 의 is 이 behind a consonant and inside most words; 져 is 저.
    if (a[1] === 'ㅢ' && a[0] !== 'ㅇ') a[1] = 'ㅣ';
    if (a[1] === 'ㅕ' && /[ㅈㅉㅊ]/.test(a[0])) a[1] = 'ㅓ';
  }
  return s.map((x) => (typeof x === 'string' ? x : join(...x))).join('');
}

/** Pairs for the page: only the blocks that sound different from how they look. */
export function align(written, said) {
  const a = [...written]; const b = [...String(said || '')];
  if (a.length !== b.length) return [[written, '']];
  const out = [];
  for (let i = 0; i < a.length; i++) {
    const r = a[i] === b[i] ? '' : b[i];
    const last = out[out.length - 1];
    if (last && !!last[1] === !!r) { last[0] += a[i]; last[1] += r; } else out.push([a[i], r]);
  }
  return out;
}

// ---------------------------------------------------------------- in our letters
const RL = { ㄱ: 'g', ㄲ: 'kk', ㄴ: 'n', ㄷ: 'd', ㄸ: 'tt', ㄹ: 'r', ㅁ: 'm', ㅂ: 'b', ㅃ: 'pp', ㅅ: 's', ㅆ: 'ss', ㅇ: '', ㅈ: 'j', ㅉ: 'jj', ㅊ: 'ch', ㅋ: 'k', ㅌ: 't', ㅍ: 'p', ㅎ: 'h' };
const RV = { ㅏ: 'a', ㅐ: 'ae', ㅑ: 'ya', ㅒ: 'yae', ㅓ: 'eo', ㅔ: 'e', ㅕ: 'yeo', ㅖ: 'ye', ㅗ: 'o', ㅘ: 'wa', ㅙ: 'wae', ㅚ: 'oe', ㅛ: 'yo', ㅜ: 'u', ㅝ: 'wo', ㅞ: 'we', ㅟ: 'wi', ㅠ: 'yu', ㅡ: 'eu', ㅢ: 'ui', ㅣ: 'i' };
const RT = { ㄱ: 'k', ㄴ: 'n', ㄷ: 't', ㄹ: 'l', ㅁ: 'm', ㅂ: 'p', ㅇ: 'ng', '': '' };
/** Revised romanisation, from how the word is said: 국물 gungmul, 설날 seollal. */
export function romanize(said, written = said) {
  const w = [...written].map(split);
  const s = [...said].map((c) => split(c) || c);
  let out = '';
  s.forEach((x, i) => {
    if (typeof x === 'string') { out += x; return; }
    const prev = Array.isArray(s[i - 1]) ? s[i - 1][2] : '';
    // The official spelling does not write down a consonant that only came out tense.
    const lead = w[i] && TENSE[w[i][0]] === x[0] ? w[i][0] : x[0];
    out += (x[0] === 'ㄹ' && prev === 'ㄹ' ? 'l' : RL[lead]) + RV[x[1]] + RT[CLOSE[x[2]] ?? x[2]];
  });
  return out;
}

// ---------------------------------------------------------------- stems
const BRIGHT = /[ㅏㅗㅑ]/;
const put = (stem, l, v, t) => stem.slice(0, -1) + join(l, v, t);

/**
 * The shapes a verb or adjective takes before its endings, as blocks:
 *   c  before 고, 지, 네 …            듣      살     춥
 *   n  the same before ㄴ, ㅅ, 오     듣      사     춥      (ㄹ gives way)
 *   e  before 면, ㄴ, ㄹ, 세요 …      들으    사     추우
 *   l  e, where ㄹ stays: 면, 러, 며   들으    살     추우
 *   a  before 요, 서, ㅆ …            들어    살아   추워
 * `irr` is how it bends: d ㄷ, b ㅂ, s ㅅ, h ㅎ, r 르→ㄹ라, R 러, x 그러다→그래,
 * u 푸다→퍼, A a real 하- that is not “do”; '' for regular.
 */
export function shapes(lemma, irr = '') {
  const c = lemma.endsWith('다') ? lemma.slice(0, -1) : lemma;
  const last = split(c.slice(-1));
  if (!last) return null;
  const [l, v, t] = last;
  if (irr === 'x') return { c, n: c, e: c, l: c, a: [put(c, l, v === 'ㅓ' || v === 'ㅏ' ? 'ㅐ' : v, '')] };   // 그러다 -> 그래
  const all = (n, e, k, a) => ({ c, n, e, l: k, a: Array.isArray(a) ? a : [a] });
  if (/하$/.test(c) && irr !== 'A') return all(c, c, c, [put(c, 'ㅎ', 'ㅐ', ''), `${c}여`]);
  if (irr === 'd') { const x = put(c, l, v, 'ㄹ'); return all(c, `${x}으`, `${x}으`, x + (BRIGHT.test(v) ? '아' : '어')); }
  if (irr === 'b') { const x = put(c, l, v, ''); return all(c, `${x}우`, `${x}우`, x + (/^(돕|곱)$/.test(c) ? '와' : '워')); }
  if (irr === 's') { const x = put(c, l, v, ''); return all(c, `${x}으`, `${x}으`, x + (BRIGHT.test(v) ? '아' : '어')); }
  if (irr === 'h') {
    const x = put(c, l, v, '');
    // 그렇다 -> 그래, but 퍼렇다 -> 퍼레.
    const a = { ㅏ: 'ㅐ', ㅓ: /떻$|무렇$|(^|[^둥덩])[이그저요고조]렇$/.test(c) ? 'ㅐ' : 'ㅔ', ㅑ: 'ㅒ', ㅕ: 'ㅖ' }[v];
    return { ...all(x, x, x, put(c, l, a, '')), h: 1 };
  }
  if (irr === 'r') {
    const before = c.slice(-2, -1); const b = split(before);
    return all(c, c, c, c.slice(0, -2) + join(b[0], b[1], 'ㄹ') + (BRIGHT.test(b[1]) ? '라' : '러'));
  }
  if (irr === 'R') return all(c, c, c, `${c}러`);
  if (irr === 'u') return all(c, c, c, put(c, l, 'ㅓ', ''));                                   // 푸다 -> 퍼
  if (t === 'ㄹ') { const x = put(c, l, v, ''); return all(x, x, c, c + (BRIGHT.test(v) ? '아' : '어')); }
  if (t === 'ㅎ' && l === 'ㄴ' && v === 'ㅗ') return all(c, `${c}으`, `${c}으`, [`${c}아`, put(c, l, 'ㅘ', '')]);   // 놓아 -> 놔, 내려놓아 -> 내려놔
  if (t) return all(c, `${c}으`, `${c}으`, c + (BRIGHT.test(v) ? '아' : '어'));
  switch (v) {
    case 'ㅏ': case 'ㅓ': case 'ㅐ': case 'ㅔ': case 'ㅕ': return all(c, c, c, v === 'ㅐ' || v === 'ㅔ' ? [c, `${c}어`] : c);
    case 'ㅑ': return all(c, c, c, c);
    case 'ㅗ': return all(c, c, c, l === 'ㅇ' || !c ? put(c, l, 'ㅘ', '') : [put(c, l, 'ㅘ', ''), `${c}아`]);
    case 'ㅜ': return all(c, c, c, l === 'ㅇ' ? put(c, l, 'ㅝ', '') : [put(c, l, 'ㅝ', ''), `${c}어`]);
    case 'ㅡ': {
      const b = split(c.slice(-2, -1));
      // 바쁘 -> 바빠; but 쓰, 뜨, 트, 크 are words of their own inside others: 본뜨 -> 본떠.
      return all(c, c, c, put(c, l, b && BRIGHT.test(b[1]) && !/[ㅆㄸㅌㅋ]/.test(l) ? 'ㅏ' : 'ㅓ', ''));
    }
    case 'ㅣ': return all(c, c, c, [put(c, l, 'ㅕ', ''), `${c}어`]);
    case 'ㅚ': return all(c, c, c, [put(c, l, 'ㅙ', ''), `${c}어`]);
    default: return all(c, c, c, `${c}어`);                                                      // 쉬어, 띄어
  }
}
