// Japanese: everything the app needs to know about the language.
// See lang/index.js for what a pack is.
import * as dict from './dict.js';
import * as tokenizer from './tokenize.js';
import { furigana } from './furigana.js';

const JA_RUN = /[ぁ-ゟ゠-ヿ々-〇一-鿿]+/g;
const HAS_KANJI = /[一-鿿㐀-䶿]/;
const GODAN = { う: 'v5u', く: 'v5k', ぐ: 'v5g', す: 'v5s', つ: 'v5t', ぬ: 'v5n', ぶ: 'v5b', む: 'v5m', る: 'v5r' };

/**
 * KANJIDIC marks okurigana with a dot and affixes with a dash: あ.く, -び.
 * A learner reads those as あ(く) and 〜び.
 */
const prettyReading = (r) => String(r ?? '')
  .replace(/^-/, '〜').replace(/-$/, '〜').replace(/\.(.+)$/, '($1)');

export const ja = {
  id: 'ja',
  name: 'Japanese',
  native: '日本語',
  code: 'JP',                    // "JP + EN subtitles"
  attr: 'lang="ja"',             // goes on every element holding Japanese
  readingAttr: 'lang="ja"',      // …and on its reading, which is kana
  rtl: false,
  tts: 'ja-JP',
  voice: 'ja',
  ttsHelp: 'On Android install <b>Google Text-to-speech</b> and add Japanese under Settings → System → Languages → Text-to-speech. iPhones have one built in.',
  sample: '日本語を勉強しています',

  // Japanese was the app's only language, so its data sits at the root of
  // data/ and its database has the app's own name. Both stay: moving them
  // would strand every phone that has not taken the update yet.
  data: './data',
  db: 'nihongo',

  levels: ['N5', 'N4', 'N3', 'N2', 'N1'],
  levelNames: {
    N5: 'Absolute beginner',
    N4: 'Basic conversation',
    N3: 'The bridge',
    N2: 'Work-ready',
    N1: 'Full fluency',
  },
  levelsIntro: 'Five JLPT levels, easiest first. N5 is your first words; N1 is newspaper and novel Japanese.',
  beyond: {
    title: 'Beyond the JLPT',
    short: 'The parts the exam does not cover.',
    intro: 'The JLPT teaches you to pass an exam. These are the things you need in order to actually use Japanese — ordered roughly by how soon they become useful.',
  },

  icon: {
    start: '始', words: '新', char: '漢', grammar: '文', shorts: '縦', watch: '見', read: '読',
    listen: '聴', say: '話', script: 'あ', review: '復', all: '語', browse: '字', conj: '活',
    done: '完', rest: '休', paste: '貼', every: '覧', end: '終',
  },

  // ---------------------------------------------------------------- text
  dict,
  tokenizer,
  /** Every string that should find this word in the vocabulary index. */
  vocabKeys: (w) => [w.w, w.r],
  matches: (w, q) => w.w.includes(q) || w.r.includes(q),
  /** Text without its reading aid. Japanese readings are markup, not text. */
  strip: (s) => s,
  hasReadingAid: (s) => HAS_KANJI.test(s),
  furigana,
  /** What to hand the voice for a word: its reading, so 行った is not read いった. */
  sayText: (w, r) => r || w,
  noLineStart: /^[。、，．,.！？!?」』）)\]｝}・…ー〜:;]+$/,
  sentenceSplit: /(?<=[。！？!?])/,
  sentenceMax: 34,
  blankRun: JA_RUN,
  // A one-character answer is only fair when the character is a particle: that
  // is the classic "which particle goes here" question. 毎 or な alone are not.
  blankSingle: new Set(['は', 'が', 'を', 'に', 'で', 'と', 'へ', 'も', 'や', 'の', 'か', 'ね', 'よ']),
  blankMin: 2,

  audioUrl: (id) => `https://cdn.innovativelanguage.com/japanesepod101/learningcenter/audio/assets/${id}.mp3`,

  // ---------------------------------------------------------------- reading aid
  bake: ['npm run bake:videos', 'npm run build'],   // how tappable video subtitles are made
  marks: {
    title: 'Furigana', hint: 'Reading hints above kanji', feed: 'Furigana over kanji',
    button: 'ふり', start: 'auto',
  },

  // ---------------------------------------------------------------- the script stage
  script: {
    title: 'Kana',
    file: 'kana',
    tile: 'Hiragana + katakana — before N5',
    firstTitle: 'Learn kana first',
    firstSub: 'Never read hiragana? Start here — 3 days.',
    levelSub: 'Hiragana and katakana first',
    unit: 'character',
    cols: 5,
    modes: [{ id: 'hira', label: 'ひらがな', name: 'Hiragana' }, { id: 'kata', label: 'カタカナ', name: 'Katakana' }],
    sets: {
      base: { label: 'Basic 46', kinds: ['base'] },
      dakuten: { label: '+ が ぱ', kinds: ['base', 'dakuten'] },
      all: { label: 'All 104', kinds: ['base', 'dakuten', 'yoon'] },
    },
    glyph: (c, mode) => (mode === 'hira' ? c.hira : c.kata),
    sound: (c) => c.romaji,
    confuse: (c, mode) => (mode === 'hira' ? c.confuseH : c.confuseK),
    say: (c, mode) => (mode === 'hira' ? c.hira : c.kata),
    sheet: null,
  },

  // ---------------------------------------------------------------- building blocks
  char: {
    file: 'kanji',
    one: 'kanji', many: 'kanji', Title: 'Kanji',
    learnSub: 'Readings, components, and words that use it',
    browse: 'Browse kanji', unit: 'characters',
    cardWords: 'Words that use it', sheetWords: 'Words using it',
    quizAsk: 'What does this kanji mean?',
    /** On'yomi and kun'yomi, as the two labelled rows every kanji card has. */
    rows: (k, n = 6) => [
      ["On'yomi", (k?.on || []).slice(0, n).map(prettyReading).join('、')],
      ["Kun'yomi", (k?.kun || []).slice(0, n).map(prettyReading).join('、')],
    ],
    short: (k) => [...(k?.on || []).slice(0, 2), ...(k?.kun || []).slice(0, 2)].map(prettyReading).join('・'),
    cardReading: (k) => [...(k.on || []), ...(k.kun || [])].slice(0, 3).join('・'),
    prettyCard: (r) => r.split('・').map(prettyReading).join('・'),
    /** What to speak for a kanji on its own: its first word, else a reading. */
    say: (k, words = []) => String(words[0]?.r || (k?.kun || [])[0] || (k?.on || [])[0] || k?.c || '').replace(/[-.]/g, ''),
    tags: (k) => [k.s ? `${k.s} strokes` : '', k.g ? `grade ${k.g}` : '', k.fq ? `#${k.fq} most used` : ''].filter(Boolean),
    sub: (k) => (k.s ? `${k.s} strokes` : ''),
    notify: (k) => [
      (k.on || []).length ? `音 ${k.on.slice(0, 3).join('・')}` : '',
      (k.kun || []).length ? `訓 ${k.kun.slice(0, 3).join('・')}` : '',
    ].filter(Boolean).join('   '),
  },

  // ---------------------------------------------------------------- conjugation
  conj: {
    sub: 'Verbs and adjectives, all forms',
    has: (w) => ['godan', 'ichidan', 'suru', 'kuru', 'i-adj', 'na-adj'].includes(w?.cls),
    decode: (table) => table,
    // Only drill forms the learner has actually met at this level. Asking an N5
    // beginner for the causative is not a hard question, it is an unfair one.
    byLevel: {
      N5: [['polite_nonpast', 'polite (ます)'], ['polite_past', 'polite past (ました)'],
        ['nai_form', 'negative (ない)'], ['ta_form', 'past (た)'], ['te_form', 'て-form']],
      N4: [['potential', 'potential'], ['volitional', 'volitional'],
        ['conditional_ba', 'conditional (ば)'], ['nakatta_form', 'past negative (なかった)']],
      N3: [['passive', 'passive'], ['causative', 'causative']],
      N2: [['conditional_tara', 'conditional (たら)']],
      N1: [],
    },
    labels: {
      dictionary: 'Dictionary', polite_nonpast: 'Polite', polite_past: 'Polite past',
      polite_negative: 'Polite neg.', polite_past_negative: 'Polite past neg.',
      te_form: 'て-form', ta_form: 'Past', nai_form: 'Negative', nakatta_form: 'Past negative',
      potential: 'Potential', passive: 'Passive', causative: 'Causative',
      imperative: 'Imperative', volitional: 'Volitional',
      conditional_ba: 'Conditional ば', conditional_tara: 'Conditional たら', attributive: 'Attributive',
    },
  },

  // ---------------------------------------------------------------- production
  produce: {
    /** The tiles an answer is built from, in order. */
    target: (w) => [...w.r],
    answer: (w) => w.r,
    alphabet: 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんがぎぐげござじずぜぞだでどばびぶべぼぱぴぷぺぽっゃゅょー',
    hint: 'tap the kana in order',
  },

  // ---------------------------------------------------------------- word sheet
  sheet: {
    misc: { hon: 'honorific 尊敬語', hum: 'humble 謙譲語', pol: 'polite 丁寧語' },
    inflection: (surface, info, esc) => `${esc(surface)} → <b lang="ja">${esc(info.base)}</b> · ${info.inflection.map(esc).join(' ← ')}`,
    extra: () => '',
  },

  // ---------------------------------------------------------------- register
  register: {
    labels: {
      casual: { name: 'Casual', hint: 'Plain / spoken form — friends, not clients.', misc: 'col' },
      kansai: { name: 'Kansai', hint: 'Kansai dialect 関西弁 — Osaka, Kyoto, Kobe.', misc: 'ksb' },
      tohoku: { name: 'Tohoku', hint: 'Tohoku dialect 東北弁.', misc: 'thb' },
      hokkaido: { name: 'Hokkaido', hint: 'Hokkaido dialect.', misc: 'hob' },
      hakata: { name: 'Hakata', hint: 'Hakata / Kyushu dialect 博多弁.', misc: 'kyu' },
      nagoya: { name: 'Nagoya', hint: 'Nagoya dialect 名古屋弁.', misc: 'dialect' },
      hiroshima: { name: 'Hiroshima', hint: 'Hiroshima dialect 広島弁.', misc: 'dialect' },
      okinawa: { name: 'Okinawa', hint: 'Okinawan / うちなーぐち.', misc: 'rkb' },
    },
    tags: ['casual', 'kansai', 'tohoku', 'hokkaido', 'hakata', 'nagoya', 'hiroshima', 'okinawa'],
    on: ['casual', 'kansai'],
    settings: 'Mark these forms wherever they appear, so you can tell at a glance what not to say at work. Tap a marked word for the explanation.',
    /** Part of speech for a taught word, guessed from its gloss and ending. */
    pos(form, en) {
      const verb = /^to /.test(en) && GODAN[form.slice(-1)];
      const adj = !verb && /い$/.test(form) && !/^to /.test(en);
      return [verb || (adj ? 'adj-i' : 'exp')];
    },
  },

  // ---------------------------------------------------------------- tracks
  track: {
    /** A module's tile icon: the first kanji in its title. */
    icon: (m, t) => (m.title.match(/[一-鿿]/) || [t.icon])[0],
    title: (s) => s.replace(/\s*[぀-鿿].*$/, '') || s,
    column: 'Japanese',
  },

  // ---------------------------------------------------------------- reading
  paste: {
    tile: 'Paste Japanese text',
    title: 'Paste Japanese',
    placeholder: 'ここに日本語を貼り付けてください。',
  },

  // ---------------------------------------------------------------- reminders
  notify: {
    marks: { reminder: '今', word: '語', kanji: '漢', grammar: '文', phrase: '例', streak: '火' },
    kanjiHint: 'One character and its readings',
  },

  credits: [
    ['JMdict / JMnedict', 'Electronic Dictionary Research and Development Group', 'CC BY-SA 4.0', 'https://www.edrdg.org/jmdict/j_jmdict.html'],
    ['KANJIDIC2', 'EDRDG', 'CC BY-SA 4.0', 'https://www.edrdg.org/wiki/index.php/KANJIDIC_Project'],
    ['jmdict-simplified', 'scriptin', 'CC BY-SA 4.0', 'https://github.com/scriptin/jmdict-simplified'],
    ['japanese-language-data', 'jkindrix — grammar, furigana, frequency, radicals, cross-references', 'CC BY-SA 4.0', 'https://github.com/jkindrix/japanese-language-data'],
    ['OpenJLPT', 'evanclan — vocabulary and example pairs', 'CC BY-SA 4.0', 'https://github.com/evanclan/OpenJLPT'],
    ['JLPT level lists', 'Jonathan Waller, tanos.co.uk', 'CC BY 4.0', 'https://www.tanos.co.uk/jlpt/'],
    ['Tatoeba', 'Example sentences', 'CC BY 2.0 FR', 'https://tatoeba.org'],
    ['JmdictFurigana', 'Doublevil — ruby segmentation', 'CC BY-SA 4.0', 'https://github.com/Doublevil/JmdictFurigana'],
    ['Kanjium', 'Pitch accent data', 'CC BY-SA 4.0', 'https://github.com/mifunetoshiro/kanjium'],
    ['KanjiVG', 'Stroke order', 'CC BY-SA 3.0', 'https://kanjivg.tagaini.net/'],
    ['FSRS', 'Open Spaced Repetition — the scheduling algorithm', 'MIT', 'https://github.com/open-spaced-repetition'],
  ],
};
