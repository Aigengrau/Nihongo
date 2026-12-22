# Korean: where it stands (2026-12-22)

First built for v1.9.0.

`npm run build:ko` rebuilds the course, `npm run build:shorts:ko` the Shorts,
`npm run test:ko` checks both. `node build/cache/ko/t.mjs 갔어요 "한 문장"` (git-ignored, a
scratch tool) prints every way the lookup can read a stretch and what it chose.

Decisions:
- **Standard Seoul Korean**, polite 해요 first, then the formal 합니다 and casual 해. Busan,
  Jeolla, Chungcheong, Jeju, the North and online Korean have a track of their own
  (`content/tracks/regions.txt`), and their words a mark.
- **The levels** stand for TOPIK 1 to 6. There is no open, machine-readable TOPIK word list,
  so they come from the learners' dictionary (krdict): its beginner words are T1 and T2,
  split by hand by topic, intermediate T3 and T4, advanced T5 and T6, split by how common a
  word is (`content/words-t*.txt`).
- **Word roots stand where kanji do**: the Chinese-made syllables (학 學 in 학교, 학생, 대학)
  and a few native pieces (들어-, 올라-), `content/roots.txt`.
- **Sound hints are the reading aid**: where a word is said differently from its spelling
  (국물 → [궁물]), Hangul in brackets, on every answer and word card; over running text only
  if Settings → Sound hints says so.
- **The endings drill** makes every form on the spot from how the stem bends
  (`app/js/lang/ko/text.js` shapes, `conj.js`); the data only says which words.
- **The dictionary's voice recordings and pictures are not used**: krdict's licence covers its
  text only. The word card links to the entry.

Known gaps:
- **Recordings.** 612 of 5,198 words have one (Lingua Libre and Commons; T1 271 of 729).
  The rest, and every sentence, use the phone's Korean voice. Few people have recorded
  Korean words under a free licence.
- **Tatoeba sentences.** The 2,655 first chosen were read by eye and 157 turned down
  (`content/reject.txt`), about 6 in a hundred; the ones that took their place were not all
  read again. The learners' dictionary's examples have an English written for this app.
- **Glosses** come from the learners' dictionary. Its English often just spells a word out in
  our letters (“sipda”); for small words the gloss is now cut from its explanation, and about
  110 helping verbs, bound nouns and counters were written by hand (`GLOSS` in
  `content/lexicon-fixes.mjs`). Nouns keep the spelled-out name with its explanation:
  “gayageum (a traditional Korean 12-string instrument …)”.
- **The lookup** (`app/js/lang/ko/dict.js`) weighs every way of taking a stretch apart; on
  the course's own sentences it finds the right word 96.5 % of the time (`build/ko/recall.mjs`).
  Regional and online spellings are read from the tracks at run time.
- **A reader.** Nobody who speaks Korean natively has read the content through.
- **Shorts.** 21 Shorts, 294 lines (T1 5, T2 6, T3 5, T4 2, T5 1, T6 2) from six channels:
  Korean Daily by Summer, Korean with Mina, 최수수 ChoiSusu, 1분요리 뚝딱이형, 세바시 and SBS
  News. The Korean was written from YouTube's automatic speech track (`npm run fetch:shorts:ko`)
  and corrected by hand; every Short matches 96–100 % of its characters back to that track.
  31 lines in the 16 Shorts that show Korean in the picture were compared with it on a paused
  frame, and 5 were changed: 필라테스 → 폴댄스, 수연 → 수현, 눈물이 나요 → 눈물 나요,
  얘기하는 건 → 얘기하는 거는, 않으시면 → 않으셔도. The two recipes carry English-only captions,
  and the listening quiz and the two weather reports carry none, so those five rest on the speech
  track alone (살살 in the tuna stew may be 살살살). Left out: Storytime in Korean (no speech
  track), shouting or crude ones, long overlapping panel talk, and a narrator that may be
  generated. The highlight follows the speech track's own timing.
- **Watch.** The 43 videos play with YouTube's own captions, like those in the other
  languages; `npm run bake:videos:ko` has not been tried. T5 and T6 have the fewest (5 and 4):
  few videos above beginner level carry a human-written Korean track. Each was checked for
  an embeddable player, Korean speech and a human-written Korean caption track; whether a
  speaker is a person was judged from the channel, not by listening.

YouTube answers this computer with 429 and a bot check after too many requests. Don't work
around it: `fetch/ytscan.py`, `fetch/ytshorts.py` and `fetch/ytdraft.py` ask for one thing at a
time, with pauses, and stop the first time it says no.
