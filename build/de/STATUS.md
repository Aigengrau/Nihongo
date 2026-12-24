# German: where it stands (2026-12-24)

First built for v1.10.0.

`npm run build:de` rebuilds the course, `npm run build:shorts:de` the Shorts,
`npm run test:de` checks both.

Decisions:
- **Standard German of Germany** is taught. Austria, Switzerland, Bavaria and the North have a
  track of their own (`content/tracks/regions.txt`), and their words a mark.
- **Levels A1 to C1** were chosen by topic and by how common a word is (`content/a1-1.txt` …);
  they follow the usual course order, not one official list.
- **Word families stand where kanji do** (`content/roots.txt`).
- **The stressed syllable is the reading aid** (HAL-lo), with the gender on every noun.
- **The drill's wrong answers** are the learner's own mistakes on the same word
  (`decoys` in `app/js/lang/de/conj.js`). Words with two right plurals, participles or
  comparatives are listed there, so that neither is offered as wrong.

Known gaps:
- **Recordings.** 2,698 of 2,815 words have one (German Wiktionary's on Commons, Lingua Libre);
  all 2,697 files were found with an MP3 copy on 2026-12-24. The other 117, and every
  sentence, use the phone's German voice.
- **Example sentences.** 7,094 of 7,571 are Tatoeba's, filtered by rule. Only about 185 were
  read by eye (45 of A1, 35 of each other level); slips are likely among the rest. Put a bad
  one's number in `content/reject.txt`.
- **A reader.** Nobody who speaks German natively has read the content through.
- **The lookup** still takes "Folgendes" for *folgen*, and "Ihr" at the start of a sentence
  can be read as the wrong *ihr*.
- **Shorts.** 28 Shorts, 382 lines (A1 4, A2 10, B1 6, B2 4, C1 4): Deutsch lernen mit der DW 18,
  Easy German 5, Deutsch mit Marija 2, Quarks, tagesschau and DW Deutsch 1 each. The German was
  written from YouTube's automatic speech track and corrected by hand. All 268 lines of the 21
  that show German in the picture were compared with it on paused frames, and about 17 changed
  (Eve → Yves, über Ecken → über drei Ecken, Standarddokument → Trenddokument …). Not compared,
  since nothing is shown: Quarks and the six DW scenes without captions (3zmBKimtmaA, 87OXWLelti8,
  8qPJQLh3e6M, Hl1yjP07vRs, LT7u0LOifGk, fCY1VehDdmA; two of the six were looked at).
  In 7JljNjdhIKE the speaker seems to say "Trinkgeld" and her own caption corrects it to
  "Restgeld"; the subtitle follows the caption.
- **Watch.** The 38 videos play with YouTube's own captions. Whether a speaker is a person was
  judged from the channel, not by listening.

YouTube answers this computer with 429 and a bot check after too many requests. Don't work
around it: the scripts in `fetch/` ask for one thing at a time, with pauses, and stop the first
time it says no.
