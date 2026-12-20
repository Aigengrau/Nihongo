// Spanish: everything the app needs to know about the language.
// See lang/index.js for what a pack is.
//
// What is taught is the Spanish that is understood everywhere. Where the
// countries part ways — coche, carro, auto — the word is marked wherever it
// appears, and the regions track sets them side by side.
import * as dict from './dict.js';
import * as tokenizer from './tokenize.js';
import { fold, key, reading, LETTER } from './text.js';
import { CONJ, WHO, decode } from './conj.js';
import { letterSheet } from './letters.js';

const ES = 'lang="es"';
const forms = (tense, label, who = WHO.map(([id]) => id)) => WHO.filter(([id]) => who.includes(id)).map(([id, name]) => [`${tense}_${id}`, `${label}, ${name.replace(/, (usted|ustedes)$/, '')}`]);

export const es = {
  id: 'es',
  name: 'Spanish',
  native: 'español',
  code: 'ES',
  attr: ES,
  readingAttr: 'lang="es-x-beats"',        // readings are the word in beats: ma-ÑA-na
  listReading: true,
  mixedAttr: 'lang="es"',
  rtl: false,
  tts: 'es-ES',
  voice: 'es',
  ttsHelp: 'On Android install <b>Google Text-to-speech</b> and add Spanish under Settings → System → Languages → Text-to-speech. On an iPhone add one under Settings → Accessibility → Spoken Content → Voices.',
  sample: 'Estoy aprendiendo español.',

  data: './data/es',
  db: 'nihongo-es',

  levels: ['A1', 'A2', 'B1', 'B2', 'C1'],
  levelNames: {
    A1: 'First words',
    A2: 'Everyday Spanish',
    B1: 'Holding a conversation',
    B2: 'News and work',
    C1: 'Books and debate',
  },
  levelsIntro: 'Five levels, easiest first. A1 is your first words; C1 is novels and debate. This is Spanish that is understood everywhere — how Spain, Mexico, Colombia and Argentina differ is in the tracks below.',
  beyond: {
    title: 'Beyond the textbook',
    short: 'Country by country, travel, real talk, numbers, work.',
    intro: 'The levels teach the Spanish that every country shares. These are the things you need around it: travelling, numbers at full speed, what people say to fill a silence, and how the words change from one country to the next.',
  },

  icon: {
    start: 'ya', words: 'voz', char: 'raíz', grammar: 'gram', shorts: 'clip', watch: 'ver', read: 'leer',
    listen: 'oír', say: 'di', script: 'ñ á', review: 'otra', all: 'A–Z', browse: 'raíz', conj: '-ar',
    done: '¡bien!', rest: 'pausa', paste: 'pega', every: 'todo', end: 'fin',
  },

  // ---------------------------------------------------------------- text
  dict,
  tokenizer,
  vocabKeys: (w) => [w.w],
  // Typed on a phone, accents are usually missing: “manana” finds mañana.
  matches: (w, q) => fold(w.w).includes(fold(q)),
  strip: (s) => s,
  hasReadingAid: () => false,          // the spelling says it all
  furigana: () => [],
  /** The reading carries the article and the loud beat; the voice gets the word. */
  sayText: (w, r) => (/^(el|la|los|las) /.test(r || '') && !String(w).includes(' ') ? `${r.split(' ')[0]} ${w}` : w || r),
  noLineStart: /^[.,;:!?…)\]”"'»]+$/,
  sentenceSplit: /(?<=[.?!…])\s+/,
  sentenceMax: 90,
  blankRun: /[\p{L}]+/gu,
  blankSingle: new Set(),
  blankMin: 3,

  // A Commons file, as '1/1f/LL-Q1321_(spa)-…-casa.wav': its MP3 copy, streamed from Wikimedia.
  audioUrl: (path) => `https://upload.wikimedia.org/wikipedia/commons/transcoded/${path.split('/').map(encodeURIComponent).join('/')}/${encodeURIComponent(path.split('/').pop())}.mp3`,

  // ---------------------------------------------------------------- reading aid
  bake: ['npm run bake:videos:es', 'npm run build:videos:es'],   // how tappable video subtitles are made
  // Spanish is printed the way it is said, so there is nothing to switch on or off.
  marks: { none: true, title: '', hint: '', feed: '', button: '', start: 'never', inText: false },

  // ---------------------------------------------------------------- the script stage
  script: {
    title: 'Sounds and accents',
    file: 'alphabet',
    tile: 'What each letter says, and which beat is loud — before A1',
    firstTitle: 'Learn the sounds first',
    firstSub: 'An hour here and you can read any Spanish word aloud.',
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
    sub: 'Verbs by person and tense; plurals and feminines',
    button: 'All its forms',
    has: (w) => !!w?.cj,
    decode,
    byLevel: {
      A1: [...forms('pres', 'present'), ['plural', 'plural'], ['fem', 'feminine']],
      A2: [...forms('pret', 'past'), ...forms('impf', 'was / used to'), ['ger', '-ing form'], ['part', 'past participle']],
      B1: [...forms('fut', 'future'), ...forms('cond', 'would'), ...forms('subj', 'subjunctive'),
        ['cmd_tu', 'command, to a friend'], ['cmd_usted', 'command, to usted']],
      B2: [...forms('subjp', 'past subjunctive'), ['cmd_nos', 'let’s …'], ['cmd_ustedes', 'command, to several people']],
      C1: [['cmd_vosotros', 'command, to friends (Spain)'], ['pres_voseo', 'present, vos (Argentina)']],
    },
    labels: CONJ,
  },

  // ---------------------------------------------------------------- production
  produce: {
    target: (w) => [...key(w.w)].map((c) => (c === ' ' ? '␣' : c)),
    answer: (w) => [...key(w.w)].map((c) => (c === ' ' ? '␣' : c)).join(''),
    alphabet: LETTER,
    hint: 'tap the letters in order',
  },

  // ---------------------------------------------------------------- word sheet
  sheet: {
    takesApart: true,
    misc: dict.MISC_LABEL,
    /** dámelo — from dar: command, to a friend + me + it. */
    inflection: (surface, info, esc) => `<span ${ES}>${esc(surface)}</span> — from <b ${ES}>${esc(info.base)}</b>: ${info.inflection.map(esc).join(' + ')}`,
    extra: ({ vocab }, esc) => {
      if (!vocab) return '';
      const bits = [];
      if (vocab.g) bits.push({ m: 'masculine', f: 'feminine', b: 'masculine or feminine' }[vocab.g] || '');
      if (vocab.pl) bits.push(`plural <b ${ES}>${esc(vocab.pl)}</b>`);
      if (vocab.fm) bits.push(`feminine <b ${ES}>${esc(vocab.fm)}</b>`);
      if (vocab.pr) bits.push(`I: <b ${ES}>${esc(vocab.pr)}</b>${vocab.pt ? `, past <b ${ES}>${esc(vocab.pt)}</b>` : ''}`);
      const fam = (vocab.rt || []).map((c) => `<button class="btn btn-sm" data-char="${esc(c)}">family&nbsp;<b ${ES}>${esc(c)}</b></button>`).join('');
      return bits.length || fam ? `<div class="small muted ar-extra">${bits.filter(Boolean).map((b) => `<span>${b}</span>`).join('')}${fam}</div>` : '';
    },
  },

  // ---------------------------------------------------------------- register
  register: {
    title: 'Regional words',
    kind: 'belonging to one country',
    key,
    labels: {
      spain: { name: 'Spain', hint: 'Said in Spain. Elsewhere people understand it and say something else.', misc: 'spa' },
      mexico: { name: 'Mexico', hint: 'Said in Mexico, and often in Central America.', misc: 'mex' },
      colombia: { name: 'Colombia', hint: 'Said in Colombia; neighbours such as Venezuela and Ecuador share much of it.', misc: 'col' },
      argentina: { name: 'Argentina', hint: 'Said in Argentina and Uruguay; Chile shares some of it.', misc: 'arg' },
    },
    tags: ['spain', 'mexico', 'colombia', 'argentina'],
    on: ['spain', 'mexico', 'colombia', 'argentina'],
    settings: 'Mark these words wherever they appear, so you can tell at a glance what belongs to one country. Tap a marked word to see what the others say.',
    pos: (form, en) => [/^to /.test(en) ? 'verb' : 'phrase'],
  },

  // ---------------------------------------------------------------- tracks
  track: {
    icon: (m, t) => m.icon || t.icon,
    title: (s) => s,
    column: 'Spanish',
  },

  // ---------------------------------------------------------------- reading
  paste: {
    tile: 'Paste Spanish text',
    title: 'Paste Spanish',
    placeholder: 'Pega aquí el texto en español',
  },

  // ---------------------------------------------------------------- reminders
  notify: {
    marks: { reminder: '⏰', word: '📖', kanji: '🌱', grammar: '✏️', phrase: '💬', streak: '🔥' },
    kanjiHint: 'One stem and the words built on it',
  },

  credits: [
    ['Wiktionary', 'Its contributors — words, meanings and inflection tables', 'CC BY-SA 4.0', 'https://en.wiktionary.org/wiki/Category:Spanish_language'],
    ['Wiktextract / kaikki.org', 'Tatu Ylonen — the machine-readable Wiktionary', 'CC BY-SA 4.0', 'https://kaikki.org/dictionary/Spanish/'],
    ['wordfreq', 'Robyn Speer — how common each word is', 'CC BY-SA 4.0', 'https://github.com/rspeer/wordfreq'],
    ['FrequencyWords', 'Hermit Dave — word counts from film subtitles (OpenSubtitles 2018)', 'CC BY-SA 4.0', 'https://github.com/hermitdave/FrequencyWords'],
    ['Tatoeba', 'Example sentences', 'CC BY 2.0 FR', 'https://tatoeba.org'],
    ['Wikimedia Commons and Lingua Libre', 'Volunteers who recorded the words; each file names its speaker', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/Category:Lingua_Libre_pronunciation-spa'],
    ['FSRS', 'Open Spaced Repetition — the scheduling algorithm', 'MIT', 'https://github.com/open-spaced-repetition'],
  ],
};

export { reading };
