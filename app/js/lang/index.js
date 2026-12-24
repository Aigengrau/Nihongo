// Which language is being studied, and everything the app asks of one.
//
// The app is an engine — scheduling, flashcards, quizzes, reading, listening,
// video, reminders, backup — plus one PACK per language. A pack
// (lang/<id>/pack.js) says how that language is written, cut into words,
// looked up, spoken and levelled, where its data lives, and what its screens
// are called. The engine never asks "is this Japanese?"; it asks the pack.
//
// Words the engine uses for everyone, named after the first language it had:
//   `ja`     in a content line: the sentence in the language being learned
//   `kanji`  on a card, a route, a deck: the language's "building block" deck —
//            kanji for Japanese, three-letter roots for Arabic, word families
//            for Spanish and German, characters for Chinese, word roots for Korean (see pack.char)
//   `kana`   the script stage before the first level — kana, the alphabet, or
//            what its letters sound like
//   `furigana` the reading aid over text — furigana, the vowel marks,
//            pinyin or sound hints; a pack without one says so (marks.none)
// They stay because learners' decks and backups are already keyed by them.
//
// Each language has a database of its own (pack.db), so decks, streaks, saved
// words and reminders never mix, and Japanese keeps the one it always had.
//
// Exactly one language is live per page. Switching writes the choice and
// reloads: every module-level cache — dictionary, word lists, voices — belongs
// to one language, and a reload is the only way to be sure none survives.
import { ja } from './ja/pack.js';
import { ar } from './ar/pack.js';
import { es } from './es/pack.js';
import { zh } from './zh/pack.js';
import { ko } from './ko/pack.js';
import { de } from './de/pack.js';

export const LANGS = { ja, ar, es, zh, ko, de };
const KEY = 'nihongo:lang';

function current() {
  // Build scripts and tests run in node, where this picks the pack.
  if (globalThis.NIHONGO_LANG && LANGS[globalThis.NIHONGO_LANG]) return globalThis.NIHONGO_LANG;
  try {
    // A reminder's link names its language: tapping the Arabic word of the day
    // while the app was last left in Japanese must open the Arabic word.
    const asked = new URLSearchParams(location.hash.split('?')[1] || '').get('lang');
    if (asked && LANGS[asked]) {
      try { localStorage.setItem(KEY, asked); } catch { /* this visit only */ }
      return asked;
    }
    const saved = localStorage.getItem(KEY);
    if (saved && LANGS[saved]) return saved;
  } catch { /* node, or storage blocked */ }
  return 'ja';
}

/** The pack being studied. */
export const L = LANGS[current()];

/** Change language and start again on `hash`. */
export function switchLang(id, hash = '#/today') {
  if (!LANGS[id] || id === L.id) return false;
  try { localStorage.setItem(KEY, id); } catch { return false; }
  // replace, not assign: Back must not walk into a screen of the other language.
  history.replaceState(null, '', hash);
  location.reload();
  return true;
}
