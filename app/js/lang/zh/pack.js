// Mandarin Chinese: everything the app needs to know about the language.
// See lang/index.js for what a pack is.
//
// Written in simplified characters, as on the mainland and in Singapore; the
// word card shows the traditional form where it differs. Readings are pinyin,
// one syllable per character, each with the tone the dictionary gives it.
import * as dict from './dict.js';
import * as tokenizer from './tokenize.js';
import { HAN, align, fold, retone, tone } from './text.js';
import { BY_LEVEL, CONJ, decode, decoys } from './conj.js';
import { letterSheet } from './letters.js';

const ZH = 'lang="zh-Hans"';
// Not jsDelivr: it refuses a repository this big, except for files it happens to have kept.
const CDN = 'https://raw.githubusercontent.com/hugolpz/audio-cmn/3b48e380c5eb5d23c1d3d815d52c182a812c81c8/64k';

export const zh = {
  id: 'zh',
  name: 'Chinese',
  native: '中文',
  code: 'ZH',
  attr: ZH,
  readingAttr: 'lang="zh-Latn"',
  listReading: false,                     // pinyin stands over the characters already
  mixedAttr: ZH,
  rtl: false,
  tts: 'zh-CN',
  voice: 'zh',
  // zh-HK and zh-MO voices read Cantonese, and a page cannot tell that from the text.
  voiceNot: /^(zh-(hk|mo|yue)|yue)/,
  ttsHelp: 'On Android install <b>Google Text-to-speech</b> and add Chinese (Mandarin) under Settings → System → Languages → Text-to-speech. On an iPhone add one under Settings → Accessibility → Spoken Content → Voices.',
  sample: '我正在学习中文。',

  data: './data/zh',
  db: 'nihongo-zh',

  levels: ['HSK1', 'HSK2', 'HSK3', 'HSK4', 'HSK5', 'HSK6'],
  levelNames: {
    HSK1: 'First words',
    HSK2: 'Getting by',
    HSK3: 'Everyday Chinese',
    HSK4: 'Holding a conversation',
    HSK5: 'News and work',
    HSK6: 'Books and debate',
  },
  levelsIntro: 'Six levels, easiest first, following the HSK word lists in force since 2026. HSK1 is your first 300 words; HSK6 is newspapers and novels. This is standard Mandarin in simplified characters — how Beijing, the south and Taiwan differ is in the tracks below.',
  beyond: {
    title: 'Beyond the HSK',
    short: 'Travel, real talk, numbers, regions, work, media.',
    intro: 'The exam teaches you to pass an exam. These are the things you need around it: travelling, counting things, what people really say, how it changes from Beijing to Taipei, and the language of the office and the news.',
  },

  icon: {
    start: '开', words: '词', char: '字', grammar: '句', shorts: '短', watch: '看', read: '读',
    listen: '听', say: '说', script: 'ā', review: '复', all: '全', browse: '字', conj: '了',
    done: '好', rest: '休', paste: '贴', every: '全', end: '完',
  },

  // ---------------------------------------------------------------- text
  dict,
  tokenizer,
  // 长 is two words; the rarer one is filed as “长 zhǎng” (see dict.js).
  vocabKeys: (w) => [w.b || w.w],
  matches: (w, q) => {
    if (HAN.test(q)) return w.w.includes(q) || (w.t || '').includes(q);
    const f = fold(q);
    return !!f && fold(w.r).includes(f);
  },
  strip: (s) => s,
  hasReadingAid: (s) => HAN.test(s),
  furigana: align,
  /** The voice gets the characters: it cannot read pinyin. */
  sayText: (w, r) => w || r,
  noLineStart: /^[。、，．,.！？!?」』）)\]｝}·…：；:;”’》]+$/,
  sentenceSplit: /(?<=[。！？!?])/,
  sentenceMax: 30,
  blankRun: /[㐀-䶿一-鿿]+/gu,
  // One character is a fair question when it is one of the small words grammar hangs on.
  blankSingle: new Set(['了', '过', '着', '的', '得', '地', '吗', '呢', '吧', '把', '被', '比', '在', '就', '才', '都', '也', '还', '从', '到', '给', '跟', '离', '对', '让', '叫', '不', '没', '别', '再', '又', '更', '最', '太', '很', '真', '会', '能', '要', '是', '有', '和', '以', '将', '所', '而', '则', '却', '并', '与', '及', '由', '于', '为', '个', '些', '每', '几', '多', '用', '往', '向']),
  blankMin: 2,

  // Word recordings are named after the word, syllables after their pinyin
  // ('s/ma3'); 'c/…' is a file on Wikimedia Commons.
  audioUrl: (id) => {
    if (id.startsWith('s/')) return `${CDN}/syllabs/cmn-${id.slice(2)}.mp3`;
    if (id.startsWith('c/')) {
      const path = id.slice(2);
      return `https://upload.wikimedia.org/wikipedia/commons/transcoded/${path.split('/').map(encodeURIComponent).join('/')}/${encodeURIComponent(path.split('/').pop())}.mp3`;
    }
    return `${CDN}/hsk/cmn-${encodeURIComponent(id)}.mp3`;
  },

  // ---------------------------------------------------------------- reading aid
  bake: ['npm run bake:videos:zh', 'npm run build:videos:zh'],   // how tappable video subtitles are made
  marks: {
    title: 'Pinyin', hint: 'How each character is said, above it', feed: 'Pinyin over characters',
    button: 'pīn', start: 'auto',
    inText: true,                         // a character says nothing about its sound
    ruby: true,                           // …and the sound goes above it, not into the text
  },

  // ---------------------------------------------------------------- the script stage
  script: {
    title: 'Pinyin and tones',
    file: 'pinyin',
    tile: 'How Chinese sounds and how it is spelled — before HSK1',
    firstTitle: 'Learn the sounds first',
    firstSub: 'Four tones and the pinyin letters — about three days.',
    levelSub: 'The four tones and the pinyin letters first',
    unit: 'sound',
    cols: 4,
    latin: true,                          // …and so in the screen's own font
    attr: 'lang="zh-Latn"',
    modes: [{ id: 'iso', label: 'Pinyin', name: 'Pinyin' }],
    sets: {
      tones: { label: 'Tones', kinds: ['tone'] },
      sounds: { label: 'Letters', kinds: ['initial', 'final'] },
      twins: { label: 'Mixed up', kinds: ['twin'] },
      pairs: { label: 'In twos', kinds: ['pair'] },
    },
    glyph: (c) => c.iso,
    sound: (c) => c.r,
    confuse: (c) => c.confuse || [],
    say: (c) => c.say,
    ask: 'How does it sound?',
    soundSize: 26,
    /** Tones can only be asked by ear: what is heard is the question. */
    ear: (c) => ['tone', 'twin', 'pair'].includes(c.kind),
    earAsk: (c) => (c.kind === 'pair' ? 'Which two tones do you hear?' : 'Which one do you hear?'),
    earLabel: (c) => (c.kind === 'pair' ? c.r : c.iso),
    sheet: { hint: 'Tap a sound to hear it, in all four tones and in words.', html: letterSheet },
  },

  // ---------------------------------------------------------------- building blocks
  char: {
    file: 'hanzi',
    one: 'character', many: 'characters', Title: 'Character',
    learnSub: 'How it is said, what it is built from, and words that use it',
    browse: 'Browse characters', unit: 'characters',
    cardWords: 'Words that use it', sheetWords: 'Words using it',
    quizAsk: 'What does this character mean?',
    family: 10,                           // its words from every level, the easiest first
    cols: 4, cell: 30,
    // What fits under a character in the grid: its first meaning, whole words only.
    brief: (k) => {
      const m = (k.m[0] || '').replace(/\([^)]*\)/g, '').split(/[,;/]/)[0].replace(/\s+/g, ' ').trim() || (k.m[0] || '').replace(/[()]/g, '');
      return m.length <= 18 ? m : m.slice(0, 19).replace(/\s+\S*$/, '');
    },
    rows: (k) => [
      ['Pinyin', (k?.py || []).join(' · ')],
      ...(k?.t ? [['Traditional', k.t]] : []),
      ...(k?.how ? [['How it is built', k.how]] : []),
    ],
    short: (k) => (k?.py || []).slice(0, 2).join(' · '),
    cardReading: (k) => (k.py || []).slice(0, 3).join(' · '),
    prettyCard: (r) => r,
    say: (k) => ({ w: k.c, r: (k.py || [])[0] || '' }),
    tags: (k) => [k.s ? `${k.s} strokes` : '', k.fq ? `#${k.fq} most used` : ''].filter(Boolean),
    sub: (k) => (k.s ? `${k.s} strokes` : ''),
    notify: (k) => (k.py || []).slice(0, 3).join(' · '),
  },

  // ---------------------------------------------------------------- patterns, in place of conjugation
  conj: {
    title: 'Pattern drill',
    sub: 'Chinese words never change: 去, 没去, 去过, 去不去',
    button: 'In every pattern',
    has: (w) => !!w?.cj,
    decode,
    decoys,
    byLevel: BY_LEVEL,
    labels: CONJ,
  },

  // ---------------------------------------------------------------- production
  produce: {
    /** Built from syllables, tones and all. */
    target: (w) => w.r.split(' '),
    answer: (w) => w.r,
    glue: ' ',
    cols: 4,
    latin: true,
    alphabet: ['shì', 'yī', 'bù', 'de', 'wǒ', 'rén', 'zài', 'yǒu', 'tā', 'zhè', 'dà', 'lái', 'shàng', 'guó', 'hé', 'dào', 'shuō', 'zhōng', 'wèi', 'xué'],
    /** The wrong tiles are the right syllables in another tone: that is the hard part. */
    decoys: (target) => {
      const out = new Set();
      for (const s of target) {
        const t = tone(s);
        const others = [1, 2, 3, 4].filter((x) => x !== t).sort(() => 0.5 - Math.random());
        for (const x of others.slice(0, target.length > 2 ? 1 : 2)) { const o = retone(s, x); if (!target.includes(o)) out.add(o); }
      }
      return [...out];
    },
    hint: 'tap the syllables in order',
  },

  // ---------------------------------------------------------------- word sheet
  sheet: {
    takesApart: true,
    misc: dict.MISC_LABEL,
    /** 看了看 — from 看: said twice … */
    inflection: (surface, info, esc) => `<span ${ZH}>${esc(surface)}</span> — from <b ${ZH}>${esc(info.base.split(' ')[0])}</b>: ${info.inflection.map(esc).join(' + ')}`,
    extra: ({ vocab, entry }, esc) => {
      const word = vocab?.w || entry?.word || '';
      const trad = vocab ? vocab.t : entry?.trad;
      const bits = [];
      if (trad) bits.push(`traditional <b lang="zh-Hant">${esc(trad)}</b>`);
      if (vocab?.mw) bits.push(`counted with <b ${ZH}>${esc(vocab.mw[0])}</b> ${esc(vocab.mw[1])}`);
      if (vocab?.sep || entry?.sep) bits.push(`splits: <b ${ZH}>${esc(word[0])}了${esc(word.slice(1))}</b>`);
      const chars = [...new Set(word)].filter((c) => HAN.test(c)).slice(0, 4)
        .map((c) => `<button class="btn btn-sm" data-char="${esc(c)}" ${ZH}>${esc(c)}</button>`).join('');
      return bits.length || chars ? `<div class="small muted ar-extra">${bits.map((b) => `<span>${b}</span>`).join('')}${chars}</div>` : '';
    },
  },

  // ---------------------------------------------------------------- register
  register: {
    title: 'Regional words',
    kind: 'belonging to one region',
    labels: {
      north: { name: 'Beijing and the north', hint: 'Said in Beijing and around it. Understood elsewhere, but people there say something else.', misc: 'north' },
      south: { name: 'The south', hint: 'Said in the south of the mainland — Shanghai, Guangdong, Sichuan — in their Mandarin.', misc: 'south' },
      taiwan: { name: 'Taiwan', hint: 'Said in Taiwan, where Mandarin has words of its own and is written in traditional characters.', misc: 'taiwan' },
      net: { name: 'Internet slang', hint: 'From chats, comments and short videos. Fine with friends, not in an email to your boss.', misc: 'net' },
    },
    tags: ['north', 'south', 'taiwan', 'net'],
    on: ['north', 'south', 'taiwan', 'net'],
    settings: 'Mark these words wherever they appear, so you can tell at a glance what belongs to one region. Tap a marked word to see what is said elsewhere.',
    pos: (form, en) => [/^to /.test(en) ? 'v' : 'l'],
  },

  // ---------------------------------------------------------------- tracks
  track: {
    icon: (m, t) => m.icon || t.icon,
    title: (s) => s,
    column: 'Chinese',
  },

  // ---------------------------------------------------------------- reading
  paste: {
    tile: 'Paste Chinese text',
    title: 'Paste Chinese',
    placeholder: '把中文粘贴在这里。',
  },

  // ---------------------------------------------------------------- reminders
  notify: {
    marks: { reminder: '今', word: '词', kanji: '字', grammar: '句', phrase: '话', streak: '火' },
    kanjiHint: 'One character, how it is said and what it is built from',
  },

  credits: [
    ['CC-CEDICT', 'MDBG and its contributors — the dictionary', 'CC BY-SA 4.0', 'https://cc-cedict.org/wiki/'],
    ['HSK word lists', 'drkameleon and ivankra — the official lists in machine-readable form', 'MIT', 'https://github.com/drkameleon/complete-hsk-vocabulary'],
    ['Make Me a Hanzi', 'Shaunak Kishore — how characters are built', 'LGPL 3.0', 'https://github.com/skishore/makemeahanzi'],
    ['Audio-CMN', 'Chen Wang, Yue Tan, Nicolas Vion, Hugo Pierre Lopez — recorded words and syllables', 'CC BY-SA 4.0', 'https://github.com/hugolpz/audio-cmn'],
    ['Wikimedia Commons and Lingua Libre', 'Volunteers who recorded more of the words; each file names its speaker', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/Category:Lingua_Libre_pronunciation-cmn'],
    ['Tatoeba', 'Example sentences', 'CC BY 2.0 FR', 'https://tatoeba.org'],
    ['wordfreq', 'Robyn Speer — how common each word is', 'CC BY-SA 4.0', 'https://github.com/rspeer/wordfreq'],
    ['FrequencyWords', 'Hermit Dave — word counts from film subtitles (OpenSubtitles 2018)', 'CC BY-SA 4.0', 'https://github.com/hermitdave/FrequencyWords'],
    ['jieba', 'Sun Junyi — word classes', 'MIT', 'https://github.com/fxsjy/jieba'],
    ['FSRS', 'Open Spaced Repetition — the scheduling algorithm', 'MIT', 'https://github.com/open-spaced-repetition'],
  ],
};
