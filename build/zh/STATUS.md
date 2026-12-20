# Chinese: where it stands (2026-12-20)

First built for v1.8.0.

`npm run build:zh` rebuilds the course, `npm run build:shorts:zh` the Shorts,
`npm run test:zh` checks both. `node build/zh/look.mjs "一句话"` prints how a sentence
is cut and read.

Decisions:
- **Mandarin, in simplified characters.** The traditional form stands on the word card.
  Cantonese and the other Chinese languages are not in it. Beijing, the south and Taiwan
  have a track of their own (`content/tracks/regions.txt`), and their words a mark.
- **The levels** are HSK 1 to 6 of the new syllabus. Words it lists twice, or that are only
  a piece of a word, were merged or left out (`lexicon.mjs`).
- **Pinyin is a reading aid, like furigana**: above every character, hidden for known words or
  altogether under Settings. On a question it is the answer, so it is not shown there.
- **A word is its spelling and its reading.** 长 cháng and 长 zhǎng are two entries; the second is
  called `长 zhǎng` inside the app (`w.b`, `nameOf` in `ui.js`).
- **The pattern drill** takes the place of conjugation (`app/js/lang/zh/conj.js`, `content/drill.txt`).

Known gaps:
- **Recordings.** 4,533 of 5,208 words have one: 3,368 as a whole word, 1,024 syllables that are
  shared by the one-syllable words, 141 from Lingua Libre. The rest, and every sentence, use
  the phone's Chinese voice. They are played from GitHub itself: jsDelivr refuses repositories over
  50 MB and only serves the files it happens to have kept.
- **Tatoeba sentences.** Those for HSK 1 to 3 (about 2,240) were read by eye and about 130 turned
  down, listed in `content/reject.txt`; that is 6 in a hundred, so expect as many from HSK 4 up,
  where only samples were read. `pick.mjs` filters the slips it knows.
- **About 33 words have no example**, none of them in HSK 1 or 2.
- **Readings in running text** are worked out from the words around (`tokenize.js`). It gets the common
  cases right; names, verse and slips of the pen it can get wrong.
- **A reader.** Nobody who speaks Chinese natively has read the content through.
- **Shorts.** 19 of them, 304 lines. YouTube had no speech track for the Mandarin ones tried, so words
  and times come from the captions their makers wrote (`fetch/ytdraft.py`), and the characters
  are spread evenly over each line. Few makers of Shorts write captions: 12 are from one channel,
  *Storytime in Chinese* (drawn pictures; whether its narrator is a person or a machine is not known),
  3 from *Chatty Chinese*, 2 from *GoEast Mandarin*. About 35 lines in the 16 that show Chinese in the
  picture were compared with it; the 3 from Chatty Chinese show none. HSK 1, 2, 5 and 6 have one or two each.
- **Watch.** The 56 videos play with YouTube's own captions, like those in the other
  languages; `npm run bake:videos:zh` has not been tried.

YouTube answers this computer with 429 and a bot check after too many requests. Don't work
around it: `fetch/ytscan.py` (videos), `fetch/ytcaptioned.py` (short videos that have captions) and
`fetch/ytdraft.py` (the captions themselves) ask for one thing at a time, with pauses, and stop the
first time it says no.
