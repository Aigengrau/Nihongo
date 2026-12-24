// German: everything the app needs to know about the language.
// See lang/index.js for what a pack is.
//
// What is taught is the standard German of Germany, which is read and
// understood in Austria and Switzerland too. Where a place has its own word —
// Brötchen, Semmel, Brötli — the word is marked wherever it appears, and the
// regions track sets them side by side.
import * as dict from './dict.js';
import * as tokenizer from './tokenize.js';
import { fold, key, reading, LETTER } from './text.js';
import { CONJ, WHO, decode, decoys } from './conj.js';
import { letterSheet } from './letters.js';

const DE = 'lang="de"';
const forms = (tense, label, who = WHO.map(([id]) => id)) => WHO.filter(([id]) => who.includes(id)).map(([id, name]) => [`${tense}_${id}`, `${label}, ${name}`]);

export const de = {
  id: 'de',
  name: 'German',
  native: 'Deutsch',
  code: 'DE',
  attr: DE,
  readingAttr: 'lang="de-x-beats"',        // readings are the word in beats: ver-STE-hen
  listReading: true,
  mixedAttr: 'lang="de"',
  rtl: false,
  tts: 'de-DE',
  voice: 'de',
  ttsHelp: 'On Android install <b>Google Text-to-speech</b> and add German under Settings → System → Languages → Text-to-speech. On an iPhone add one under Settings → Accessibility → Spoken Content → Voices.',
  sample: 'Ich lerne Deutsch.',

  data: './data/de',
  db: 'nihongo-de',

  levels: ['A1', 'A2', 'B1', 'B2', 'C1'],
  levelNames: {
    A1: 'First words',
    A2: 'Everyday German',
    B1: 'Holding a conversation',
    B2: 'News and work',
    C1: 'Books and debate',
  },
  levelsIntro: 'Five levels, easiest first. A1 is your first words; C1 is novels and debate. This is the standard German of news and books — how Austria, Switzerland, Bavaria and the north differ is in the tracks below.',
  beyond: {
    title: 'Beyond the textbook',
    short: 'Austria, Switzerland, travel, real talk, numbers, work.',
    intro: 'The levels teach the German that everyone shares. These are the things you need around it: travelling, numbers said back to front, the small words that carry the mood, and how the words change from Hamburg to Vienna and Zurich.',
  },

  icon: {
    start: 'ja', words: 'Wort', char: 'Stamm', grammar: 'der', shorts: 'Clip', watch: 'seh', read: 'lies',
    listen: 'hör', say: 'sag', script: 'ä ß', review: 'neu', all: 'A–Z', browse: 'Stamm', conj: '-en',
    done: 'gut!', rest: 'Pause', paste: 'Text', every: 'alle', end: 'Ende',
  },

  // ---------------------------------------------------------------- text
  dict,
  tokenizer,
  vocabKeys: (w) => [w.w],
  // Typed without a German keyboard: “schon”, “schoen” and “schön” all find schön.
  matches: (w, q) => fold(w.w).includes(fold(q)),
  strip: (s) => s,
  hasReadingAid: () => false,          // the spelling says nearly all
  furigana: () => [],
  /** The reading carries the article and the loud beat; the voice gets the word. */
  sayText: (w, r) => (/^(der|die|das|ein) /.test(r || '') && !String(w).includes(' ') ? `${r.split(' ')[0]} ${w}` : w || r),
  noLineStart: /^[.,;:!?…)\]”"'»]+$/,
  sentenceSplit: /(?<=[.?!…])\s+/,
  sentenceMax: 90,
  blankRun: /[\p{L}]+/gu,
  blankSingle: new Set(),
  blankMin: 3,

  // A Commons file, as 'a/ab/De-Haus.ogg': its MP3 copy, streamed from Wikimedia.
  audioUrl: (path) => `https://upload.wikimedia.org/wikipedia/commons/transcoded/${path.split('/').map(encodeURIComponent).join('/')}/${encodeURIComponent(path.split('/').pop())}.mp3`,

  // ---------------------------------------------------------------- reading aid
  bake: ['npm run bake:videos:de', 'npm run build:videos:de'],   // how tappable video subtitles are made
  // German is printed the way it is said, more or less, so there is nothing to switch on or off.
  marks: { none: true, title: '', hint: '', feed: '', button: '', start: 'never', inText: false },

  // ---------------------------------------------------------------- the script stage
  script: {
    title: 'Sounds and umlauts',
    file: 'alphabet',
    tile: 'ä, ö, ü, ß, ch — and which beat is loud. Before A1',
    firstTitle: 'Learn the sounds first',
    firstSub: 'An hour here and you can read nearly any German word aloud.',
    levelSub: 'What each letter says, and which beat is loud',
    unit: 'sound',
    cols: 4,
    modes: [{ id: 'iso', label: 'Sounds', name: 'Sounds' }],
    sets: {
      base: { label: 'Letters', kinds: ['letter'] },
      pairs: { label: '+ pairs', kinds: ['letter', 'pair'] },
      beats: { label: 'Loud beat', kinds: ['beat'] },
      all: { label: 'Everything', kinds: ['letter', 'pair', 'beat'] },
    },
    glyph: (c) => c.iso,
    sound: (c) => c.r,
    confuse: (c) => c.confuse || [],
    say: (c) => c.say,
    ask: 'How does it sound?',
    soundSize: 30,
    sheet: { hint: 'Tap a sound to hear it in a word.', html: letterSheet },
  },

  // ---------------------------------------------------------------- building blocks
  char: {
    file: 'roots',
    one: 'word family', many: 'word families', Title: 'Word family',
    learnSub: 'One stem or ending, and the family of words built on it',
    browse: 'Browse word families', unit: 'families',
    cardWords: 'Words built on it', sheetWords: 'Words built on it',
    quizAsk: 'What is this family about?',
    family: 14,                         // show the whole family, up to this many
    size: 46, cell: 18, cols: 3, cellMeaning: 24,
    rows: (k) => [['Family', (k?.fam || []).join(' · ')]],
    short: (k) => (k?.fam || []).slice(0, 3).join(' · '),
    cardReading: (k) => (k.fam || []).slice(0, 3).join(' · '),
    prettyCard: (r) => r,
    /** A stem is not said on its own; its first word stands for it. */
    say: (k, words = []) => (words[0] ? { w: words[0].w, r: words[0].r } : (k?.fam || [])[0] || ''),
    tags: (k) => [k.v?.length ? `${k.v.length} word${k.v.length === 1 ? '' : 's'} here` : ''].filter(Boolean),
    sub: (k) => (k.v?.length ? `${k.v.length} words` : ''),
    notify: (k) => (k.fam || []).slice(0, 4).join(', '),
  },

  // ---------------------------------------------------------------- conjugation
  conj: {
    sub: 'Verbs by person and tense; plurals and endings',
    button: 'All its forms',
    has: (w) => !!w?.cj,
    decoys,
    decode,
    byLevel: {
      A1: [...forms('pres', 'present'), ['plural', 'plural']],
      A2: [['perf', 'he, she, it has done it: perfect'], ['cmd_du', 'command, to a friend'], ['cmd_sie', 'command, to Sie'],
        ['adj_m', 'ein … Mann'], ['adj_f', 'eine … Frau'], ['adj_n', 'ein … Kind'], ['adj_acc', 'einen … Mann'], ['comp', 'more: comparative'], ['sup', 'most: superlative']],
      B1: [...forms('pret', 'written past'), ...forms('k2', 'would'), ['cmd_ihr', 'command, to several friends'], ['zu', 'with zu'], ['datpl', 'mit den …: plural']],
      B2: [['gen', 'of the …: genitive'], ['pass', 'it is being done: passive'], ['dat', 'mit dem …: weak noun']],
      C1: [['k1_er', 'reported: he says he …'], ['ger', '-ing form']],
    },
    labels: CONJ,
  },

  // ---------------------------------------------------------------- production
  produce: {
    /** A noun keeps its capital: it is part of the spelling. */
    target: (w) => [...w.w].map((c) => (c === ' ' ? '␣' : c)),
    answer: (w) => [...w.w].map((c) => (c === ' ' ? '␣' : c)).join(''),
    alphabet: LETTER,
    hint: 'tap the letters in order',
  },

  // ---------------------------------------------------------------- word sheet
  sheet: {
    takesApart: true,
    misc: dict.MISC_LABEL,
    /** gibst — from geben: you · present. */
    inflection: (surface, info, esc) => `<span ${DE}>${esc(surface)}</span> — from <b ${DE}>${esc(info.base)}</b>: ${info.inflection.map(esc).join(' + ')}`,
    extra: ({ vocab }, esc) => {
      if (!vocab) return '';
      const b = (s) => `<b ${DE}>${esc(s)}</b>`;
      const bits = [];
      if (vocab.g) bits.push({ m: 'masculine', f: 'feminine', n: 'neuter', p: 'only plural' }[vocab.g] || '');
      if (vocab.pl) bits.push(`plural ${b(`die ${vocab.pl}`)}`);
      if (vocab.pr) bits.push(`er ${b(vocab.pr)}`);
      if (vocab.pt) bits.push(b(vocab.pt));
      if (vocab.pf) bits.push(b(vocab.pf));
      if (vocab.cm) bits.push(b(vocab.cm));
      const fam = (vocab.rt || []).map((c) => `<button class="btn btn-sm" data-char="${esc(c)}">family&nbsp;<b ${DE}>${esc(c)}</b></button>`).join('');
      return bits.length || fam ? `<div class="small muted ar-extra">${bits.filter(Boolean).map((x) => `<span>${x}</span>`).join('')}${fam}</div>` : '';
    },
  },

  // ---------------------------------------------------------------- register
  register: {
    title: 'Regional words',
    kind: 'belonging to one place',
    key,
    labels: {
      austria: { name: 'Austria', hint: 'Said in Austria. In Germany people usually understand it and say something else.', misc: 'aut' },
      switzerland: { name: 'Switzerland', hint: 'Said and written in Switzerland. Some of these words need explaining in Germany.', misc: 'sui' },
      south: { name: 'Bavaria', hint: 'Said in Bavaria and in the south of Germany generally.', misc: 'sou' },
      north: { name: 'the north', hint: 'Said in the north of Germany.', misc: 'nor' },
    },
    tags: ['austria', 'switzerland', 'south', 'north'],
    on: ['austria', 'switzerland', 'south', 'north'],
    settings: 'Mark these words wherever they appear, so you can tell at a glance what belongs to one place. Tap a marked word to see what the rest of Germany says.',
    pos: (form, en) => [/^to /.test(en) ? 'verb' : 'phrase'],
  },

  // ---------------------------------------------------------------- tracks
  track: {
    icon: (m, t) => m.icon || t.icon,
    title: (s) => s,
    column: 'German',
  },

  // ---------------------------------------------------------------- reading
  paste: {
    tile: 'Paste German text',
    title: 'Paste German',
    placeholder: 'Deutschen Text hier einfügen',
  },

  // ---------------------------------------------------------------- reminders
  notify: {
    marks: { reminder: '⏰', word: '📖', kanji: '🌱', grammar: '✏️', phrase: '💬', streak: '🔥' },
    kanjiHint: 'One stem and the words built on it',
  },

  credits: [
    ['Wiktionary', 'Its contributors — words, meanings and inflection tables', 'CC BY-SA 4.0', 'https://en.wiktionary.org/wiki/Category:German_language'],
    ['Wiktextract / kaikki.org', 'Tatu Ylonen — the machine-readable Wiktionary', 'CC BY-SA 4.0', 'https://kaikki.org/dictionary/German/'],
    ['wordfreq', 'Robyn Speer — how common each word is', 'CC BY-SA 4.0', 'https://github.com/rspeer/wordfreq'],
    ['FrequencyWords', 'Hermit Dave — word counts from film subtitles (OpenSubtitles 2018)', 'CC BY-SA 4.0', 'https://github.com/hermitdave/FrequencyWords'],
    ['Tatoeba', 'Example sentences', 'CC BY 2.0 FR', 'https://tatoeba.org'],
    ['Wikimedia Commons and Lingua Libre', 'Volunteers who recorded the words; each file names its speaker', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/Category:German_pronunciation'],
    ['FSRS', 'Open Spaced Repetition — the scheduling algorithm', 'MIT', 'https://github.com/open-spaced-repetition'],
  ],
};

export { reading };
