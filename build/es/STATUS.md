# Spanish: where it stands (2026-12-20)

First built for v1.7.0.

`npm run build:es` rebuilds the course, `npm run build:shorts:es` the Shorts,
`npm run test:es` checks both. `node build/es/look.mjs "una frase"` prints what a tap
says on each word.

Decisions:
- **Which Spanish.** The course is the Spanish understood everywhere: *tú* and *usted*,
  *ustedes* for a group. Spain's *vosotros* is in every table and marked as Spain's;
  *vos* is in the tables and in the track on regions.
- **Word families stand where kanji do.** `content/roots.txt`; false relatives were
  taken out by hand.
- **No reading marks.** Spanish spelling says the sound, so the furigana switch is hidden.
  The word card sounds the word out once: *la CA-sa*.

Known gaps:
- **Recordings.** 2,393 of 2,677 words have one; the rest, and every sentence, use the
  phone's Spanish voice. Two volunteers (AdrianAbdulBaha, Marreromarco) recorded most of
  them, and their pages do not say where they are from.
- **Tatoeba sentences.** Those for A1 and A2 (about 2,250) were read by eye and about 75 turned
  down, listed in `content/reject.txt`; that is 3 or 4 in a hundred, so expect as many from B1 up,
  where only a sample was read. `pick.mjs` filters the slips it knows.
- **Ambiguous words.** A tap shows the likeliest word first; *tarde* opens on
  “afternoon” in *es tarde* (it's late), *como* on “like” in *como pan* (I eat bread).
- **A reader.** Nobody who speaks Spanish natively has read the content through.

- **Shorts.** 21 of them, 221 lines, matched against each video's speech track. Only about 40
  lines, at least one per Short, were compared with the captions burned into the picture.
- **Watch.** The 39 videos play with YouTube's own captions, like those in the other two
  languages; `npm run bake:videos:es` has not been tried.

YouTube answers this computer with 429 and a bot check after too many requests. Don't work
around it: `fetch/ytscan.py`, `fetch/ytshorts.py` and `fetch/ytdraft.py` ask for one thing at a time, with
pauses, and stop the first time it says no.
