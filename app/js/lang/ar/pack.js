// Arabic: everything the app needs to know about the language.
// See lang/index.js for what a pack is.
//
// What is taught is Modern Standard Arabic — the written language, and the
// spoken one of news, books and formal talk — with the dialects people speak at
// home as tracks beside it, marked wherever they appear.
import * as dict from './dict.js';
import * as tokenizer from './tokenize.js';
import { strip, LETTER } from './text.js';
import { CONJ, decode } from './conj.js';
import { letterSheet } from './letters.js';

const AR = 'lang="ar" dir="rtl"';
const PERSON = [['he', 'he'], ['she', 'she'], ['they', 'they'], ['you_m', 'you (m.)'], ['you_f', 'you (f.)'], ['you_pl', 'you (pl.)'], ['i', 'I'], ['we', 'we']];
const forms = (tense, label, who) => PERSON.filter(([id]) => who.includes(id)).map(([id, name]) => [`${tense}_${id}`, `${label}, ${name}`]);

export const ar = {
  id: 'ar',
  name: 'Arabic',
  native: 'العربية',
  code: 'AR',
  attr: AR,
  readingAttr: 'lang="ar-Latn" dir="ltr"',   // readings are in Latin letters
  listReading: true,                   // no furigana over the word, so the list shows it beside
  mixedAttr: 'lang="ar" dir="auto"',         // a formula in English with Arabic in it
  rtl: true,
  tts: 'ar-SA',
  voice: 'ar',
  ttsHelp: 'On Android install <b>Google Text-to-speech</b> and add Arabic under Settings → System → Languages → Text-to-speech. On an iPhone add one under Settings → Accessibility → Spoken Content → Voices.',
  sample: 'أَتَعَلَّمُ اللُّغَةَ الْعَرَبِيَّةَ',

  data: './data/ar',
  db: 'nihongo-ar',

  levels: ['A1', 'A2', 'B1', 'B2', 'C1'],
  levelNames: {
    A1: 'First words',
    A2: 'Everyday Arabic',
    B1: 'Holding a conversation',
    B2: 'News and work',
    C1: 'Books and debate',
  },
  levelsIntro: 'Five levels, easiest first. A1 is your first words; C1 is newspaper and literary Arabic. This is Modern Standard Arabic — how people speak at home is in the tracks below.',
  beyond: {
    title: 'Beyond the textbook',
    short: 'Spoken dialects, travel, numbers, work.',
    intro: 'Modern Standard Arabic is what you read and what the news speaks. These are the things you need around it — above all the spoken dialects, which is what people will actually say to you.',
  },

  icon: {
    start: 'ابدأ', words: 'كلمة', char: 'جذر', grammar: 'نحو', shorts: 'قصير', watch: 'شاهد', read: 'اقرأ',
    listen: 'اسمع', say: 'قل', script: 'أ ب', review: 'راجع', all: 'كلمات', browse: 'جذور', conj: 'صرف',
    done: 'تمّ', rest: 'راحة', paste: 'لصق', every: 'الكل', end: 'النهاية',
  },

  // ---------------------------------------------------------------- text
  dict,
  tokenizer,
  vocabKeys: (w) => [w.w, strip(w.w)],
  matches: (w, q) => strip(w.w).includes(strip(q)) || w.w.includes(q) || (w.r || '').toLowerCase().includes(q.toLowerCase()),
  strip,
  hasReadingAid: () => false,          // the vowels are in the text itself
  furigana: () => [],
  // The voice reads the Arabic; the reading is only how it looks in Latin.
  sayText: (w, r) => w || r,
  noLineStart: /^[.,،؛؟!?…:»)\]”"']+$/,
  sentenceSplit: /(?<=[.؟!?…])\s+/,
  sentenceMax: 60,
  blankRun: /[ء-ٰٟٱ]+/g,
  blankSingle: new Set(),
  blankMin: 2,

  // A Commons file, as 'b/b8/Ar-كتب.ogg': its MP3 copy, streamed from Wikimedia.
  audioUrl: (path) => `https://upload.wikimedia.org/wikipedia/commons/transcoded/${path.split('/').map(encodeURIComponent).join('/')}/${encodeURIComponent(path.split('/').pop())}.mp3`,

  // ---------------------------------------------------------------- reading aid
  bake: ['npm run bake:videos:ar', 'npm run build:videos:ar'],   // how tappable video subtitles are made
  marks: {
    title: 'Vowel marks', hint: 'Short vowels on words: كَتَبَ rather than كتب', feed: 'Vowel marks',
    button: 'ـَـ', start: 'auto', inText: true,
  },

  // ---------------------------------------------------------------- the script stage
  script: {
    title: 'Alphabet',
    file: 'alphabet',
    tile: '28 letters, their joined shapes and the vowel marks — before A1',
    firstTitle: 'Learn the alphabet first',
    firstSub: 'Never read Arabic? Start here — about a week.',
    levelSub: 'The letters, their shapes and the vowel marks first',
    unit: 'letter',
    cols: 5,
    modes: [{ id: 'iso', label: 'Alone', name: 'Letters' }, { id: 'join', label: 'Joined', name: 'Joined letters' }],
    sets: {
      base: { label: '28 letters', kinds: ['letter'] },
      marks: { label: '+ vowel marks', kinds: ['letter', 'mark'] },
      all: { label: 'Everything', kinds: ['letter', 'mark', 'extra'] },
    },
    glyph: (c, mode) => (mode === 'join' ? c.join : c.iso),
    sound: (c) => c.r,
    confuse: (c) => c.confuse || [],
    say: (c) => c.say,
    ask: 'Which letter is this?',
    soundSize: 56,
    sheet: { hint: 'Tap a letter for its sound and its four shapes.', html: letterSheet },
  },

  // ---------------------------------------------------------------- building blocks
  char: {
    file: 'roots',
    one: 'root', many: 'roots', Title: 'Root',
    learnSub: 'Three letters, one idea, and the family of words built on it',
    browse: 'Browse roots', unit: 'roots',
    cardWords: 'Words built on it', sheetWords: 'Words built on it',
    quizAsk: 'What is this root about?',
    family: 14,                         // show the whole family, up to this many
    size: 54, cell: 22, cols: 3, cellMeaning: 22,
    rows: (k) => [['Family', (k?.fam || []).join(' · ')]],
    short: (k) => (k?.fam || []).slice(0, 3).join(' · '),
    cardReading: (k) => (k.fam || []).slice(0, 3).join(' · '),
    prettyCard: (r) => r,
    /** A root has no pronunciation of its own; its first word stands for it. */
    say: (k, words = []) => (words[0] ? { w: words[0].w, r: words[0].r } : (k?.fam || [])[0] || ''),
    tags: (k) => [k.v?.length ? `${k.v.length} word${k.v.length === 1 ? '' : 's'} here` : ''].filter(Boolean),
    sub: (k) => (k.v?.length ? `${k.v.length} words` : ''),
    notify: (k) => (k.fam || []).slice(0, 4).join(' ، '),
  },

  // ---------------------------------------------------------------- conjugation
  conj: {
    sub: 'Verbs by person and tense; plurals and feminines',
    button: 'All its forms',
    has: (w) => !!w?.cj,
    decode,
    byLevel: {
      A1: [...forms('pres', 'present', ['he', 'she', 'you_m', 'you_f', 'i', 'we']), ...forms('past', 'past', ['he', 'she', 'i']),
        ['plural', 'plural'], ['fem', 'feminine']],
      A2: [...forms('past', 'past', ['you_m', 'you_f', 'we', 'they', 'you_pl']), ...forms('pres', 'present', ['they', 'you_pl']),
        ['imp_m', 'command, to a man'], ['imp_f', 'command, to a woman'], ['dual', 'two of them']],
      B1: [...forms('juss', 'after لَمْ (did not)', ['he', 'she', 'i', 'we', 'they']), ...forms('subj', 'after أَنْ (to)', ['he', 'i', 'they']),
        ['masdar', 'verbal noun (the act of …)'], ['elative', 'more / most']],
      B2: [['act_part', 'active participle (one who …)'], ['pass_part', 'passive participle (…ed)'], ['pass_past', 'passive past'], ['pass_pres', 'passive present']],
      C1: [],
    },
    labels: CONJ,
  },

  // ---------------------------------------------------------------- production
  produce: {
    // Letter by letter, without the vowels: that is how it is written and typed.
    target: (w) => [...strip(w.w)].map((c) => (c === ' ' ? '␣' : c)),
    answer: (w) => [...strip(w.w)].map((c) => (c === ' ' ? '␣' : c)).join(''),
    alphabet: LETTER,
    hint: 'tap the letters in order',
  },

  // ---------------------------------------------------------------- word sheet
  sheet: {
    takesApart: true,
    misc: { egy: 'Egyptian', lev: 'Levantine', glf: 'Gulf', mag: 'Maghrebi' },
    /** وَكِتَابُهُمْ — and + book + their: what is glued onto the word, in order. */
    inflection: (surface, info, esc) => `<span ${AR}>${esc(surface)}</span> = ${info.inflection.map(esc).join(' + ')}`,
    extra: ({ vocab }, esc) => {
      if (!vocab) return '';
      const bits = [];
      if (vocab.pl) bits.push(`plural <b ${AR}>${esc(vocab.pl)}</b>`);
      if (vocab.fm) bits.push(`feminine <b ${AR}>${esc(vocab.fm)}</b>`);
      if (vocab.pr) bits.push(`present <b ${AR}>${esc(vocab.pr)}</b>`);
      if (vocab.g) bits.push(vocab.g === 'f' ? 'feminine noun' : 'masculine noun');
      if (vocab.fo) bits.push(`form ${esc(vocab.fo)}`);
      const root = vocab.rt ? `<button class="btn btn-sm" data-char="${esc(vocab.rt)}">root&nbsp;<b ${AR}>${esc(vocab.rt)}</b></button>` : '';
      return bits.length || root ? `<div class="small muted ar-extra">${bits.map((b) => `<span>${b}</span>`).join('')}${root}</div>` : '';
    },
  },

  // ---------------------------------------------------------------- register
  register: {
    title: 'Spoken Arabic and dialects',
    key: strip,
    labels: {
      egyptian: { name: 'Egyptian', hint: 'Egyptian — Cairo, and the films and songs everyone grew up with.', misc: 'egy' },
      levantine: { name: 'Levantine', hint: 'Levantine — Lebanon, Syria, Jordan, Palestine.', misc: 'lev' },
      gulf: { name: 'Gulf', hint: 'Gulf — the Emirates, Saudi Arabia, Kuwait, Qatar, Bahrain, Oman.', misc: 'glf' },
      maghrebi: { name: 'Maghrebi', hint: 'Maghrebi — Morocco, Algeria, Tunisia.', misc: 'mag' },
    },
    tags: ['egyptian', 'levantine', 'gulf', 'maghrebi'],
    on: ['egyptian', 'levantine', 'gulf', 'maghrebi'],
    settings: 'Mark these forms wherever they appear, so you can tell at a glance what is spoken dialect and not standard Arabic. Tap a marked word for the explanation.',
    pos: (form, en) => [/^to /.test(en) ? 'verb' : 'phrase'],
  },

  // ---------------------------------------------------------------- tracks
  track: {
    icon: (m, t) => m.icon || t.icon,
    title: (s) => s,
    column: 'Arabic',
  },

  // ---------------------------------------------------------------- reading
  paste: {
    tile: 'Paste Arabic text',
    title: 'Paste Arabic',
    placeholder: 'الصق النص العربي هنا',
  },

  // ---------------------------------------------------------------- reminders
  notify: {
    marks: { reminder: '⏰', word: '📖', kanji: '🌱', grammar: '✏️', phrase: '💬', streak: '🔥' },
    kanjiHint: 'Three letters and the words built on them',
  },

  credits: [
    ['Wiktionary', 'Its contributors — words, meanings, vowelling and inflection tables', 'CC BY-SA 4.0', 'https://en.wiktionary.org/wiki/Category:Arabic_language'],
    ['Wiktextract / kaikki.org', 'Tatu Ylonen — the machine-readable Wiktionary', 'CC BY-SA 4.0', 'https://kaikki.org/dictionary/Arabic/'],
    ['wordfreq', 'Robyn Speer — how common each word is', 'CC BY-SA 4.0', 'https://github.com/rspeer/wordfreq'],
    ['Tatoeba', 'Example sentences', 'CC BY 2.0 FR', 'https://tatoeba.org'],
    ['Wikimedia Commons and Lingua Libre', 'Volunteers who recorded the words; each file names its speaker', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/Category:Lingua_Libre_pronunciation-ara'],
    ['CATT', 'Abjad AI — the model that wrote the vowels on the Tatoeba sentences', 'Apache 2.0', 'https://github.com/abjadai/catt'],
    ['FSRS', 'Open Spaced Repetition — the scheduling algorithm', 'MIT', 'https://github.com/open-spaced-repetition'],
  ],
};
