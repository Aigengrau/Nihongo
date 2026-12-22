// Korean: everything the app needs to know about the language.
// See lang/index.js for what a pack is.
//
// Standard Seoul Korean. Hangul says how a word sounds, block by block — but
// not what happens where two blocks meet (국물 is said 궁물), so the reading
// aid here is how a word is really said, in Hangul, over the blocks that change.
import * as dict from './dict.js';
import * as tokenizer from './tokenize.js';
import { HANGUL, align, hasTail, join, split } from './text.js';
import { BY_LEVEL, CONJ, decode, decoys, formsOf } from './conj.js';
import { letterSheet } from './letters.js';

const KO = 'lang="ko"';
const latin = (s) => String(s || '').toLowerCase().replace(/[^a-z]/g, '');
/** Consonants and vowels a learner takes for one another. */
const NEAR = [['ㄱ', 'ㅋ', 'ㄲ'], ['ㄷ', 'ㅌ', 'ㄸ'], ['ㅂ', 'ㅍ', 'ㅃ'], ['ㅈ', 'ㅊ', 'ㅉ'], ['ㅅ', 'ㅆ'], ['ㅏ', 'ㅑ'], ['ㅓ', 'ㅗ', 'ㅕ'], ['ㅜ', 'ㅡ', 'ㅠ'], ['ㅐ', 'ㅔ'], ['ㅖ', 'ㅔ'], ['ㅙ', 'ㅚ', 'ㅞ'], ['ㅢ', 'ㅣ'], ['ㅘ', 'ㅝ'], ['ㅟ', 'ㅢ']];
const others = (x) => NEAR.filter((g) => g.includes(x)).flat().filter((y) => y !== x);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

/** A block that looks or sounds like this one: 가 -> 카, 책 -> 첵, 은 -> 음. */
function nearBlock(b) {
  const x = split(b);
  if (!x) return null;
  const [l, v, t] = x;
  const ways = [];
  for (const y of others(l)) ways.push([y, v, t]);
  for (const y of others(v)) ways.push([l, y, t]);
  const tail = { ㄴ: ['ㅇ', 'ㅁ'], ㅇ: ['ㄴ'], ㅁ: ['ㄴ'], ㄱ: ['ㅋ', 'ㅂ'], ㅅ: ['ㅈ', 'ㅆ'], ㅂ: ['ㅍ'], ㄹ: ['ㄴ'], ㅆ: ['ㅅ'], ㅌ: ['ㄷ', 'ㅅ'], ㅊ: ['ㅈ', 'ㅅ'], ㅈ: ['ㅅ'], ㅎ: ['ㅅ'], ㄷ: ['ㅅ'], ㅍ: ['ㅂ'] }[t] || [];
  for (const y of tail) ways.push([l, v, y]);
  return ways.length ? join(...pick(ways)) : null;
}

export const ko = {
  id: 'ko',
  name: 'Korean',
  native: '한국어',
  code: 'KO',
  attr: KO,
  readingAttr: 'lang="ko-Latn"',
  listReading: true,
  mixedAttr: KO,
  rtl: false,
  tts: 'ko-KR',
  voice: 'ko',
  ttsHelp: 'On Android install <b>Google Text-to-speech</b> and add Korean under Settings → System → Languages → Text-to-speech. On an iPhone add one under Settings → Accessibility → Spoken Content → Voices.',
  sample: '한국어를 배우고 있어요.',

  data: './data/ko',
  db: 'nihongo-ko',

  levels: ['T1', 'T2', 'T3', 'T4', 'T5', 'T6'],
  levelNames: {
    T1: 'First words',
    T2: 'Getting by',
    T3: 'Everyday Korean',
    T4: 'Holding a conversation',
    T5: 'News and work',
    T6: 'Books and debate',
  },
  levelsIntro: 'Six levels, easiest first, built to match the six of the TOPIK exam. T1 is your first words; T6 is editorials and novels. This is standard Seoul Korean — how Busan, Jeolla, Jeju and the North differ is in the tracks below.',
  beyond: {
    title: 'Beyond the TOPIK',
    short: 'Travel, real talk, two sets of numbers, regions, work, media.',
    intro: 'The exam teaches you to pass an exam. These are the things you need around it: travelling, the two sets of numbers, what people really say, how it changes from Seoul to Busan and Jeju, and the language of the office and the news.',
  },

  icon: {
    start: '시작', words: '말', char: '뿌리', grammar: '문법', shorts: '짧게', watch: '보기', read: '읽기',
    listen: '듣기', say: '말해', script: 'ㄱㅏ', review: '복습', all: '모두', browse: '뿌리', conj: '-요',
    done: '좋아요', rest: '쉼', paste: '붙임', every: '모두', end: '끝',
  },

  // ---------------------------------------------------------------- text
  dict,
  tokenizer,
  // 배 is three words: ship, pear and belly, filed as 배, 배² and 배³ (see dict.js).
  vocabKeys: (w) => [w.b || w.w],
  matches: (w, q) => {
    if (HANGUL.test(q)) return w.w.includes(q.trim());
    const f = latin(q);
    return !!f && latin(w.r.split(' [')[0]).includes(f);
  },
  strip: (s) => s,
  hasReadingAid: (s) => HANGUL.test(s),
  furigana: align,
  /** The voice gets the spelling and works out the sound for itself. */
  sayText: (w, r) => w || r,
  noLineStart: /^[.,;:!?…)\]”"'’»」』]+$/,
  sentenceSplit: /(?<=[.?!…])\s+/,
  sentenceMax: 60,
  blankRun: /[가-힣]+/gu,
  // One block is a fair question when it is one of the small words sentences hang on.
  blankSingle: new Set(['안', '못', '더', '잘', '또', '꼭', '다', '왜', '곧', '수', '것', '때', '중', '후', '전', '뿐', '줄', '채', '및']),
  blankMin: 2,

  // A Commons file, as 'b/b3/LL-Q9176_(kor)-…-일어나다.wav': its MP3 copy, streamed from Wikimedia.
  audioUrl: (path) => `https://upload.wikimedia.org/wikipedia/commons/transcoded/${path.split('/').map(encodeURIComponent).join('/')}/${encodeURIComponent(path.split('/').pop())}.mp3`,

  // ---------------------------------------------------------------- reading aid
  bake: ['npm run bake:videos:ko', 'npm run build:videos:ko'],   // how tappable video subtitles are made
  marks: {
    title: 'Sound hints', hint: 'Over a word that is said differently from its spelling, how it is said', feed: 'Sound hints over the words',
    button: '소리', start: 'never',
    inText: true,                         // over running text for whoever wants it; on answers always
    ruby: true,
  },

  // ---------------------------------------------------------------- the script stage
  script: {
    title: 'Hangul',
    file: 'hangul',
    tile: 'The letters, the blocks, and how they run together — before T1',
    firstTitle: 'Learn Hangul first',
    firstSub: 'An afternoon for the letters, a week to read them easily.',
    levelSub: 'The letters, the blocks, and how they run together',
    unit: 'sound',
    cols: 4,
    modes: [{ id: 'iso', label: 'Hangul', name: 'Hangul' }],
    sets: {
      base: { label: 'Letters', kinds: ['vowel', 'consonant'] },
      all: { label: '+ joined', kinds: ['vowel', 'consonant', 'vowel2'] },
      blocks: { label: 'Blocks', kinds: ['block', 'final'] },
      rules: { label: 'Run together', kinds: ['rule'] },
    },
    glyph: (c) => c.iso,
    sound: (c) => c.r,
    confuse: (c) => c.confuse || [],
    /** Wrong ways of saying it, where the others on the chart would give the answer away. */
    traps: (c) => c.traps || null,
    say: (c) => c.say,
    ask: 'How is it said?',
    soundSize: 30,
    sheet: { hint: 'Tap one to hear it and see it in words.', html: letterSheet },
  },

  // ---------------------------------------------------------------- building blocks
  char: {
    file: 'roots',
    one: 'word root', many: 'word roots', Title: 'Word root',
    learnSub: 'One syllable or ending, and the family of words built on it',
    browse: 'Browse word roots', unit: 'roots',
    cardWords: 'Words built on it', sheetWords: 'Words built on it',
    quizAsk: 'What does this root mean?',
    family: 14,                         // show the whole family, up to this many
    size: 54, cell: 21, cols: 3, cellMeaning: 24,
    rows: (k) => [['Family', (k?.fam || []).slice(0, 24).join(' · ')]],
    short: (k) => (k?.fam || []).slice(0, 3).join(' · '),
    cardReading: (k) => (k.fam || []).slice(0, 3).join(' · '),
    prettyCard: (r) => r,
    /** A root is a piece of a word; its first word stands for it. */
    say: (k, words = []) => (words[0] ? { w: words[0].w, r: words[0].r } : (k?.fam || [])[0] || ''),
    tags: (k) => [k.v?.length ? `${k.v.length} word${k.v.length === 1 ? '' : 's'} here` : ''].filter(Boolean),
    sub: (k) => (k.v?.length ? `${k.v.length} words` : ''),
    notify: (k) => (k.fam || []).slice(0, 4).join(', '),
  },

  // ---------------------------------------------------------------- endings
  conj: {
    title: 'Endings drill',
    sub: 'Verbs and describing words with their endings, nouns with their particles',
    button: 'All its forms',
    has: (w) => !!w?.cj,
    decode,
    decoys,
    byLevel: BY_LEVEL,
    labels: CONJ,
  },

  // ---------------------------------------------------------------- production
  produce: {
    /** Built block by block. */
    target: (w) => [...w.w].map((c) => (c === ' ' ? '␣' : c)),
    answer: (w) => [...w.w].map((c) => (c === ' ' ? '␣' : c)).join(''),
    cols: 5,
    alphabet: [...'가나다라마바사아자하기니디리미비시이지구두무부수우주고노도로모보소오조그느드르스으어서저머너더러버'],
    /** The wrong tiles are blocks that sound like the right ones: that is the hard part. */
    decoys: (target) => {
      const out = new Set();
      for (const b of target) for (let i = 0; i < (target.length > 2 ? 1 : 2); i++) { const n = nearBlock(b); if (n && !target.includes(n)) out.add(n); }
      return [...out];
    },
    hint: 'tap the blocks in order',
  },

  // ---------------------------------------------------------------- word sheet
  sheet: {
    takesApart: true,
    misc: dict.MISC_LABEL,
    /** 갔어요 — from 가다: past + polite. */
    inflection: (surface, info, esc) => `<span ${KO}>${esc(surface)}</span> — from <b ${KO}>${esc(info.base)}</b>: ${info.inflection.map(esc).join(' + ')}`,
    extra: ({ vocab, entry }, esc) => {
      const bits = [];
      const roman = vocab ? (vocab.f ? vocab.r.split(' [')[0] : '') : entry?.latin;
      if (roman) bits.push(`<span lang="ko-Latn">${esc(roman)}</span>`);
      const han = vocab?.hj || entry?.han;
      if (han) bits.push(`from Chinese <b lang="ko-Hani">${esc(han)}</b>`);
      if (vocab?.h) bits.push(`this one: ${esc(vocab.h)}`);
      if (vocab?.cj && (vocab.cls === 'verb' || vocab.cls === 'adjective')) {
        const f = formsOf(vocab.w, vocab.ir || '', vocab.cls);
        bits.push(`now <b ${KO}>${esc(f.pres)}</b>, past <b ${KO}>${esc(f.past)}</b>`);
      } else if (vocab?.cls === 'noun') bits.push(`as subject <b ${KO}>${esc(vocab.w)}${hasTail(vocab.w) ? '이' : '가'}</b>`);
      const roots = (vocab?.rt || []).map((c) => `<button class="btn btn-sm" data-char="${esc(c)}">root&nbsp;<b ${KO}>${esc(c)}</b></button>`).join('');
      const link = vocab?.kd ? `<a class="btn btn-sm btn-ghost" target="_blank" rel="noopener" href="https://krdict.korean.go.kr/eng/dicSearch/SearchView?ParaWordNo=${vocab.kd}&amp;nation=eng">Learners’ dictionary ↗</a>` : '';
      return bits.length || roots || link ? `<div class="small muted ar-extra">${bits.map((b) => `<span>${b}</span>`).join('')}${roots}${link}</div>` : '';
    },
  },

  // ---------------------------------------------------------------- register
  register: {
    title: 'Regional words',
    kind: 'belonging to one region',
    labels: {
      gyeongsang: { name: 'Busan and Gyeongsang', hint: 'Said in the southeast — Busan, Daegu, Ulsan — with a melody of its own. Everyone in Korea knows it from films.', misc: 'gs' },
      jeolla: { name: 'Jeolla', hint: 'Said in the southwest — Gwangju, Jeonju, Mokpo.', misc: 'jl' },
      chungcheong: { name: 'Chungcheong', hint: 'Said in the middle of the country — Daejeon, Cheongju — slowly, with -유 at the end.', misc: 'cc' },
      jeju: { name: 'Jeju', hint: 'Said on the island of Jeju, so far from the rest that many call it a language. Few young people speak it.', misc: 'jj' },
      north: { name: 'North Korea', hint: 'The standard language of the North. In the South it is heard in the news and in films.', misc: 'nk' },
      net: { name: 'Internet slang', hint: 'From chats, comments and short videos. Fine with friends, not in an email to your boss.', misc: 'net' },
    },
    tags: ['gyeongsang', 'jeolla', 'chungcheong', 'jeju', 'north', 'net'],
    on: ['gyeongsang', 'jeolla', 'chungcheong', 'jeju', 'north', 'net'],
    settings: 'Mark these words wherever they appear, so you can tell at a glance what belongs to one region. Tap a marked word to see what is said in Seoul.',
    pos: (form, en) => [/^to /.test(en) ? 'verb' : 'phrase'],
  },

  // ---------------------------------------------------------------- tracks
  track: {
    icon: (m, t) => m.icon || t.icon,
    title: (s) => s,
    column: 'Korean',
  },

  // ---------------------------------------------------------------- reading
  paste: {
    tile: 'Paste Korean text',
    title: 'Paste Korean',
    placeholder: '한국어 글을 여기에 붙여 넣으세요.',
  },

  // ---------------------------------------------------------------- reminders
  notify: {
    marks: { reminder: '⏰', word: '📖', kanji: '🌱', grammar: '✏️', phrase: '💬', streak: '🔥' },
    kanjiHint: 'One root and the words built on it',
  },

  credits: [
    ['Korean Learners’ Dictionary', 'National Institute of Korean Language — words, English meanings, levels and pronunciation', 'CC BY-SA 2.0 KR', 'https://krdict.korean.go.kr/eng'],
    ['Wiktionary', 'Its contributors — more words and their origins', 'CC BY-SA 4.0', 'https://en.wiktionary.org/wiki/Category:Korean_language'],
    ['Wiktextract / kaikki.org', 'Tatu Ylonen — the machine-readable Wiktionary', 'CC BY-SA 4.0', 'https://kaikki.org/dictionary/Korean/'],
    ['Tatoeba', 'Example sentences', 'CC BY 2.0 FR', 'https://tatoeba.org'],
    ['Wikimedia Commons and Lingua Libre', 'Volunteers who recorded the words; each file names its speaker', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/Category:Lingua_Libre_pronunciation-kor'],
    ['wordfreq', 'Robyn Speer — how common each word is', 'CC BY-SA 4.0', 'https://github.com/rspeer/wordfreq'],
    ['FrequencyWords', 'Hermit Dave — word counts from film subtitles (OpenSubtitles 2018)', 'CC BY-SA 4.0', 'https://github.com/hermitdave/FrequencyWords'],
    ['FSRS', 'Open Spaced Repetition — the scheduling algorithm', 'MIT', 'https://github.com/open-spaced-repetition'],
  ],
};
