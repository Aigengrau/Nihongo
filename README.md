# Nihongo

An offline language-learning app for your phone, with six languages in it:

- **Japanese** — kana → JLPT N5–N1 → business keigo
- **Arabic** — the alphabet → A1–C1 Standard Arabic → the spoken dialects
- **Spanish** — the sounds → A1–C1 → how Spain, Mexico, Colombia and Argentina differ
- **Chinese** (Mandarin) — pinyin and tones → HSK 1–6 → from Beijing to Taipei
- **Korean** — Hangul → six TOPIK levels → from Seoul to Busan and Jeju
- **German** — the sounds and umlauts → A1–C1 → how Austria, Switzerland, Bavaria and the North differ

All six use the same screens, the same scheduler and the same games. Switch under
Settings → Language, or with the button at the top of Today. Each language keeps
its own words, reviews, streak, reminders and settings; switching loses nothing.

Install it to your home screen and it behaves like a native app: no account, no
server, no network needed. Everything you save lives on your phone.

---

## Run it right now

```bash
cd nihongo
npm start
```

Then open **http://localhost:8080**.

That is all — there is no build step to run first. The data is already built into
`app/data/`, and the app is plain HTML, CSS and ES modules with no framework.

---

## Put it on your phone

A PWA can only be installed from **https** (or localhost). Your laptop's LAN
address over plain http will render the app but will *not* offer to install it.
Pick one:

**A. Quick test over a tunnel** — works for iPhone and Android, nothing to set up:

```bash
npm start                                    # terminal 1
npx cloudflared tunnel --url http://localhost:8080   # terminal 2
```

Open the `https://….trycloudflare.com` URL it prints, on your phone.

**B. Android over USB** — fastest for repeated testing:

1. Enable USB debugging on the phone, plug it in.
2. In desktop Chrome open `chrome://inspect` → **Port forwarding** → add
   `8080` → `localhost:8080`.
3. On the phone open `http://localhost:8080`. That counts as a secure context.

**C. Host it permanently** (recommended — then it is just an app you have):

- **GitHub Pages.** Two ways, both work:
  - *Settings → Pages → Source: **GitHub Actions*** — the included workflow at
    `.github/workflows/pages.yml` publishes `app/` as the site root, so the app
    is at `https://<user>.github.io/<repo>/`. This is the tidier one.
  - *Settings → Pages → Source: **Deploy from a branch**, `main` / `/ (root)`* —
    publishes the whole repo. The root `index.html` redirects to `app/`, so the
    same URL works; the app itself sits at `/<repo>/app/`.
- **Cloudflare Pages / Netlify.** Point them at this repo with publish
  directory `app` and no build command. Or one-off:
  `npx wrangler pages deploy ./app --project-name nihongo`

### Then install it

- **Android / Chrome:** a banner appears, or menu → *Install app*. Settings in
  the app also has an Install button.
- **iPhone / Safari:** Share → **Add to Home Screen**. Do this — iOS can clear
  a website's stored data after about a week of not visiting, but home-screen
  apps are protected. The app asks iOS for persistent storage on every launch,
  and iOS only grants it once you have installed.

---

## What is in it

### Japanese

**Per level, N5 through N1**

| | |
|---|---|
| **Words** | 8,052 JLPT words ordered by how often they actually turn up in speech, not alphabetically. Each with readings, furigana, part of speech, and real example sentences. |
| **Kanji** | 2,211 characters with readings, stroke counts, the components they are built from, and the words that use them. |
| **Grammar** | 695 grammar points, taught rather than listed: the level hands you the next few in teaching order, each one explained — formation, nuance, "watch out" notes, worked examples — before you practise it by rebuilding it inside its own example sentences. How the practice goes is the grade, and the point then joins the same review deck as everything else. The full list is still one tap away for looking things up. |
| **Flashcards** | FSRS-5 spaced repetition — the algorithm Anki now ships by default. Four grade buttons, each showing when you will next see the card. Swipe left to skip a card you knew, right to go back — which undoes the grade, the log entry and the day's count, not just the display. |
| **Reading** | 15 original graded short stories (3 per level, 418 sentences) written to each level's exact kanji and grammar list and independently checked, plus i+1 sentence practice from Tatoeba and a paste-anything reader. |
| **Listen** | Japanese audio with big Japanese + English subtitles, at every level. Tap any word and it pauses while you read. Works offline. |
| **Watch** | 131 verified YouTube videos with big Japanese + English subtitles below the player. Tap any word. (Subtitle tracks need one build step — see below.) |
| **Shorts** | A swipe-up feed of 32 Japanese YouTube Shorts, N5 to N2, for comprehensible input in small doses. Every line has hand-corrected Japanese and English subtitles below the video (how far they were checked: [Shorts subtitles](#shorts-subtitles)), colour-matched so each English word shares a colour with the Japanese it translates. Tap a Japanese word and the video pauses on its meaning; tap an English word to see where it came from. |
| **Conjugation drill** | 1,848 verbs and adjectives, drilled only in forms you have reached at your level. |
| **Five ways through a list** | Both the word list and the kanji list have a mode bar: **List**, **Flashcards** (shuffled, tap to flip), **Quiz** (four-choice, both directions, three strikes and you are out — see below), **Match** (pair five at a time), **Listen** (hear it, pick it). None of these touch your review schedule. |
| **Quizzes you can lose** | Kana, kanji and words all play by the same rules: nothing comes up twice in a row, a miss comes back a few questions later rather than straight away, a wrong answer buzzes, shakes and shows you the answer before moving on, and three strikes ends the run. Your best run per quiz is kept and shown on Stats. Missed words and kanji can be sent to your real reviews in one tap. |
| **Say it yourself** | Production practice — English in, Japanese out, built from kana tiles. Unlocks per word once you can reliably recognise it. |
| **Reminders** | A nudge when the day's target is still waiting, plus a word, a kanji, a grammar point or a real phrase delivered through the day. Six kinds, each with its own time and its own switch, on the days you choose. |

**Before N5** — hiragana and katakana, 104 characters with a quiz that knows
which pairs learners actually confuse (ね/れ/わ, シ/ツ, ソ/ン): the basic 46, or
with が/ぱ, or all 104, sometimes asking the other way round (which one is *ne*?).

**Beyond the JLPT** — six tracks for the things an exam does not test, 55
modules and 680 items, each written and then independently checked by a second
pass:

| | |
|---|---|
| 旅 **Travel** | From N5 — the one track usable on day one. Weighted toward what staff *say to you*, because that is the half that actually goes wrong. |
| 話 **Real casual Japanese** | Plain form and when switching down is welcome rather than presumptuous, contractions, sentence-final particles, 相槌, LINE Japanese. |
| 音 **Sounds and counting** | Onomatopoeia (擬音語・擬態語) and counters, including the readings that change irregularly — 一本 いっぽん, 三本 さんぼん, 六本 ろっぽん laid out in a row. |
| 方 **Dialects** | Mostly 関西弁 — the systematic differences, then Osaka's everyday words (ほんま, めっちゃ, なんぼ, ほかす, マクド, 豚まん, めばちこ…) and the sentences Osaka families actually say at home — then a tour of 東北, 博多, 名古屋, 広島, 沖縄. |
| 仕 **Business** | Keigo as a transformation drill, email as block assembly, phone, meetings, 報連相, and 社内 vs 社外. |
| 学 **Academic** | Seminar register, である体 vs ですます体, academic connectives, hedging, presenting research. |

Every comparison table (keigo, Kansai, counters, register) doubles as a
multiple-choice drill generated from the table itself.

**Casual and dialect marking** — forms that are casual (食べてる, わかんない) or
dialect (せや, ばり速か, めんそーれ) are drawn in their register's colour wherever
they appear — Kansai in amber — so you can see at a glance what not to say to a
client. Tap one for the explanation and a link to the module it comes from. 118
forms across casual plus seven regions; choose which to mark in Settings, or
browse them all under Settings → *See every marked form*. Forms that are also
ordinary standard Japanese (や the particle, ええ "yes", 取る) are never marked,
and the dialect words are taught to the tap-a-word dictionary, so めっちゃ is one
tappable word rather than three fragments.

### Arabic

The same structure, level by level, A1 through C1:

| | |
|---|---|
| **Alphabet** | The letters with their four shapes, then the vowel marks, each with a quiz that mixes up the ones learners mix up. |
| **Words** | 2,469 words, each with its vowels, its sound in Latin letters, its meaning, its root, plural or present tense, and an example sentence. 1,059 of them play a person's recording; the rest use the phone's Arabic voice. |
| **Roots** | 521 three-letter roots, in the place kanji have in Japanese: learn ك ت ب once and كِتَاب, كَاتِب, مَكْتَبَة and مَكْتُوب stop being four separate words. |
| **Grammar** | 117 points, taught and practised the same way. |
| **Reading and Listen** | 15 graded stories written for the app, plus sentence practice. |
| **Watch** | 30 videos with a human-written Arabic caption track, 14 of them with English too. |
| **Shorts** | 20 YouTube Shorts with corrected, colour-linked Arabic and English subtitles: 17 in Standard Arabic, two Egyptian, one Gulf. |
| **Conjugation drill** | Verbs by person, past, present and command; nouns and adjectives by plural and gender. |
| **Beyond the levels** | Six tracks: travel, dialects (Egyptian, Levantine, Gulf, Maghrebi), everyday spoken Arabic, numbers, business, and news and media. |

Vowel marks can be shown always, only after you answer, or never. Words that are
dialect and not Standard Arabic are drawn in their own colour, as Osaka's are in
Japanese.

**How far the Arabic was checked.** The word lists, grammar, stories, tracks and
about 1,140 example sentences were written for this app and run through its own
dictionary, which finds misspellings and wrong vowels but is no native speaker.
For 19 of the 20 Shorts, the subtitles were compared with the captions shown in
the video itself, at one or more points in most lines, and corrected where they
differed. The petrol-station one shows no captions, so its text rests on the
speech track alone. The vowels in all of them were added for the app. The other
example sentences come from Tatoeba; a model added their vowels, and a word keeps
them only where the dictionary or the English agrees. Nobody who speaks Arabic
has read it all through yet.

### Spanish

The same structure again, A1 through C1:

| | |
|---|---|
| **Sounds and accents** | What each letter says, the pairs English readers mix up, and which beat of a word is loud, each with a quiz. |
| **Words** | 2,677 words, each sounded out with its loud beat (*la CA-sa*), with its article, meaning, plural or “I” forms, and an example sentence. 2,393 of them play a person's recording; the rest use the phone's Spanish voice. |
| **Word families** | 214 stems, in the place kanji have in Japanese: learn *hac-* once and hacer, hecho, satisfacer and difícil hang together. |
| **Grammar** | 117 points, taught and practised the same way. |
| **Reading and Listen** | 15 graded stories written for the app, plus sentence practice. |
| **Watch** | 39 videos with a human-written Spanish caption track, 20 of them with English too. They play with YouTube's own captions. |
| **Shorts** | 21 YouTube Shorts, A1 to C1, with colour-linked Spanish and English subtitles: 18 from channels in Spain, three from Colombia. |
| **Conjugation drill** | From the present (A1) to the past subjunctive, the vosotros commands and vos (C1). |
| **Beyond the levels** | Six tracks: travel, how people really talk, Spanish from place to place, numbers, business, and news and media. |

The course teaches Spanish that is understood everywhere. Words that belong to one
country (*coche*, *carro*, *auto*) are drawn in that country's colour.

**How far the Spanish was checked.** The word lists, grammar, stories and tracks
were written for this app and run through its own dictionary, which finds
misspellings and wrong forms but is no native speaker. Most example sentences come
from Tatoeba: those for the A1 and A2 words, about 2,250, were read through by eye
and the weak ones dropped; from B1 up only a sample was read, the rest filtered for
common slips. The Shorts' subtitles were matched against the speech track of each
video; about 40 of their 221 lines, at least one in every Short, were also compared
with the captions shown in the video. The recordings come from many volunteers,
and for the two who recorded the most words the pages do not say which country they
are from. Nobody who speaks Spanish natively has read it all through yet.

### Chinese

Mandarin, the same structure again, HSK 1 through 6:

| | |
|---|---|
| **Pinyin and tones** | The four tones, every initial and final, the pairs that sound alike, the spelling rules and tones in twos. The tone quiz is asked by ear. |
| **Words** | 5,208 words, each with its pinyin, meaning, measure word, traditional form and example sentences. 4,533 of them play a person's recording, as a word or syllable by syllable; the rest use the phone's Chinese voice. |
| **Characters** | 1,928 of them: how each is said, what it is built from, and the words that use it. |
| **Grammar** | 131 points, taught and practised the same way. |
| **Reading and Listen** | 18 graded stories written for the app, plus sentence practice. |
| **Watch** | 56 videos with a human-written Chinese caption track, 41 of them with English too. They play with YouTube's own captions. |
| **Shorts** | 19 short videos, HSK 1 to 6, with colour-linked Chinese and English subtitles and pinyin: little stories, dialogues and one science clip. |
| **Pattern drill** | Chinese words do not change, so this drills what is put around them: 了, 过, 在, 得, 不 and 没, measure words, words said twice. |
| **Beyond the levels** | Six tracks: travel, what people really say, north, south, Taiwan and online, numbers and counting, work, and news and media. |

Text is in simplified characters, with pinyin above them. Settings → Pinyin hides it
again, for all words or only for the ones you know.

**How far the Chinese was checked.** The word list, grammar, stories and tracks were
written for this app and run through its own dictionary, which finds wrong characters
and readings but is no native speaker. Most example sentences come from Tatoeba: those
for HSK 1 to 3, about 2,240, were read through by eye and about 130 turned down; from
HSK 4 up only samples were read, the rest filtered for common slips. The pinyin over
running text is worked out on the phone, and a character with several readings can
come out wrong. The Shorts' subtitles are the
makers' own Chinese captions with a new translation; about 35 of their 304 lines, in the
16 videos that show Chinese in the picture, were compared with it. Each line is timed by
its maker, and the highlight moves through it at an even pace rather than word for word. Nobody who speaks Chinese natively has read it
all through yet.

### Korean

Standard Seoul Korean, the same structure again, in six levels made to match the TOPIK exam's:

| | |
|---|---|
| **Hangul** | Every letter, how they stack into blocks, the seven sounds a block can close with, and twelve rules for what happens where two blocks meet (국물 is said 궁물). |
| **Words** | 5,198 words, each with its meaning, how it is said, the characters it comes from, its ending forms and example sentences. 612 of them play a person's recording; the rest use the phone's Korean voice. |
| **Word roots** | 396 syllables and endings that build words — 학 (學) in 학교, 학생, 방학 — and the family of each. |
| **Grammar** | 159 points, taught and practised the same way. |
| **Reading and Listen** | 18 graded stories written for the app, plus sentence practice. |
| **Watch** | 43 videos with a human-written Korean caption track, 34 of them with English too. They play with YouTube's own captions. |
| **Shorts** | 21 YouTube Shorts, T1 to T6, with colour-linked Korean and English subtitles: vlogs, little animated dialogues, two quick recipes, a talk and two weather reports. |
| **Endings drill** | 1,365 verbs, describing words and nouns in 61 forms: 듣다 → 들어요, 춥다 → 추운, 책이 but 학교가. |
| **Beyond the levels** | Six tracks: travel, what people really say, Busan, Jeolla, Chungcheong, Jeju, the North and online, the two sets of numbers, work, and news and media. |

A word that is said differently from its spelling shows how, in Hangul, on every answer and
word card. Settings → Sound hints puts the same over running text.

**How far the Korean was checked.** There is no open, machine-readable list of TOPIK's words
level by level, so the levels were made from the official learners' dictionary (beginner,
intermediate, advanced), each split in two by topic and by how common a word is. The word
list, grammar, stories and tracks were written for this app and run through its own
dictionary, which finds wrong spellings and endings but is no native speaker. About half of the
example sentences come from Tatoeba: the 2,655 first chosen were read by eye and 157 turned
down, and the few that took their place were not all read again. Most of the rest are the
learners' dictionary's own examples, with an English written for this app. The Shorts' subtitles
were written from each video's speech track and matched back against it; 31 of their 294
lines, in the 16 Shorts that show Korean in the picture, were compared with that text, and 5
were changed (two misheard words, three small differences of wording). The other five show
no Korean on screen, so their lines rest on the speech track alone. Few people
have recorded single Korean words under a free licence, which is why only one word in
eight has a person's voice. Nobody who speaks Korean natively has read it all through yet.

### German

Standard German as it is spoken in Germany, the same structure again:

| | |
|---|---|
| **Sounds** | 36 sounds, umlauts and letter pairs that fool English readers, each in a word. |
| **Words** | 2,815 words, A1 to C1, each with its gender and plural, which syllable is stressed, its forms and example sentences. 2,698 of them play a person's recording; the other 117 use the phone's German voice. |
| **Word families** | 261 roots and the family of each. |
| **Grammar** | 120 points, taught and practised the same way. |
| **Reading and Listen** | 15 graded stories written for the app, plus sentence practice. |
| **Watch** | 38 videos with a human-written German caption track, 7 of them with English too. They play with YouTube's own captions. |
| **Shorts** | 28 YouTube Shorts, A1 to C1, with colour-linked German and English subtitles: short scenes, street interviews, explainers and stories. |
| **Conjugation drill** | 2,352 verbs, nouns and describing words. The wrong answers are the mistakes learners make: *gegeht* for *gegangen*, *Wander* for *Wände*. |
| **Beyond the levels** | Six tracks: travel, what people really say, regions, numbers, business, and news and media. |

**How far the German was checked.** The word lists, grammar, stories and tracks were
written for this app and run through its own dictionary, which finds misspellings and wrong
forms but is no native speaker. Most example sentences come from Tatoeba; they were filtered by
rule for common slips, and only about 185 of the 7,571 were read by eye. The Shorts' subtitles were written from
each video's speech track and matched back against it. 21 of the 28 show German in the
picture, and those 268 lines were compared with that text; about 17 were changed. The
other seven show none, so their 114 lines rest on the speech track alone. Nobody who speaks
German natively has read it all through yet.

### In all of them

**Everywhere** — tap any word, anywhere in the app, and a sheet tells
you what it means, what its dictionary form is, *how it was conjugated to get
there*, its politeness register, and lets you save it. Saved words join your
reviews automatically.

---

## Tap-any-word, offline

Japanese has no spaces and words conjugate heavily, so looking up a word in
running text is the hard part. This app does it on device, with no server and
no 17 MB morphological analyser:

- a 22,640-entry JMdict index, 1.1 MB gzipped
- a deinflection engine that unwinds stacked conjugations —
  `食べさせられなかった` → `食べる`, `見せてもらえますか` → `見せる`
- longest-match tokenisation over the result, about 4 ms per sentence

Arabic puts spaces between words but glues the small ones on: وَلِكِتَابِهِمْ is
*and + for + book + their*, and most text leaves the vowels out. Its lookup
(`app/js/lang/ar/dict.js`) takes a word apart against a 26,000-entry index, 1.5 MB
gzipped, and ranks the readings by how common each word is and by whichever
vowels are written.

Spanish hides its words in endings: *dámelo* is *give + me + it*, and one verb has
some sixty forms. Its lookup (`app/js/lang/es/dict.js`) works out the verb, the form
and the pronouns stuck to the end, and uses the word before to tell *la salida* (the
exit) from *ha salido* (has left). 28,671 entries, 0.7 MB gzipped.

Chinese has neither spaces nor endings: the work is in where one word stops and the
next begins, and in which of its readings a character has here (长 is *cháng*, long, or
*zhǎng*, to grow). Its lookup (`app/js/lang/zh/tokenize.js`) weighs every way of cutting
a sentence by how common the words are, puts numbers, doubled words and split words
(见了面) together by rule, and then settles the readings from the words around.
43,121 entries, 1.3 MB gzipped.

Korean puts spaces between phrases, not words: 학교에서는 is *school + at + as for*, and a verb
carries everything that is said about it in its ending — 드시겠어요 is *eat + respectful + would +
polite*. Its lookup (`app/js/lang/ko/dict.js`) tries every way of taking a stretch apart against
the ways each stem can bend, and weighs them by how common the words are and by the words
next to it, which is how 배 turns out to be a ship, a pear or a belly. 48,465 entries, 1.3 MB
gzipped.

German glues words together and pulls verbs apart: *Mietschulden* is *rent + debts*, and in
*ich rufe dich morgen an* the verb is *anrufen*. Its lookup (`app/js/lang/de/dict.js`) finds
the far half of a split verb, takes compounds apart, and uses capitals and the words around
to tell *sein* (to be) from *sein* (his). 34,571 entries, 1.0 MB gzipped.

About the Japanese side:

It handles keigo correctly, including the honorific prefixes (`お忙しい`,
`ご確認`) that trip up the standard IPADIC tokenisers.

### Hearing a word

The speaker button on a word plays a native speaker's recording — JapanesePod101's
dictionary audio — for 99% of the vocabulary (7,807 of 7,858 word/reading pairs).
`app/data/audio.json` maps each word and reading to a recording id, so homophones
get their own audio (橋 and 箸 are different files). The recordings stream from
their CDN, which sends no CORS headers, so they cannot be cached: offline, or for
the 1% without a recording, the device's text-to-speech voice reads the word
instead. Sentences always use text-to-speech; Settings → Speech → Voice picks
which of the phone's Japanese voices that is.

```bash
npm run bake:audio   # re-resolve the recordings after the word lists change (resumable)
```

---

## Offline

The shell, the dictionary and all of N5 are cached the first time you open the
app, so it works on a train immediately. Other levels cache as you visit them,
or all at once: open a level and tap **Download &lt;level&gt; for offline**, which
also pulls that level's stories, the sentence corpus and the conjugation tables.

The only part that needs a connection is the YouTube player itself. Everything
else — words, kanji, grammar, stories, reviews, tap-any-word lookup — works with
the phone in aeroplane mode.

---

## Reminders

Settings → **Reminders** turns on six kinds of notification, each with its own
time, its own switch and a shared choice of weekdays:

| | |
|---|---|
| 今 **Daily target** | Your reviews and today's new words are waiting. |
| 語 **Word of the day** | One word from your level, with its reading. Tapping it opens that word. |
| 漢 **Kanji of the day** | One character, its on and kun readings and what it means. Tapping it opens that character's card. |
| 文 **Grammar of the day** | One pattern. Tapping it opens the full explanation. |
| 例 **Phrase of the day** | A real example sentence, Japanese and English. |
| 火 **Streak rescue** | Late in the day, and only if you have not studied yet. |

*Stay quiet once I have studied* silences the daily nudge for the rest of a day
you have already done, and the streak rescue always obeys it.

The page bakes a fortnight of **fully written** notifications — title, body,
and the link to tap — into IndexedDB. A service worker cannot load the
dictionary or pick a word, and one that tried would be a second copy of half
the app, drifting out of step with the first; by the time a row reaches the
queue it is only text.

**What wakes the phone at the right minute.** A web app cannot set an alarm.
Left to itself, Chrome wakes an installed app's worker when *it* chooses —
about twice a day, at times of its own — so a reminder set for 08:00 used to
appear only when the app was next opened. The fix is a small **push relay**
(`push/`, a Cloudflare Worker on the free plan): the phone hands it the
fortnight of reminders along with a push subscription, one Durable Object per
phone sets an alarm for the next one, and at its minute the relay encrypts that
reminder for that phone alone (RFC 8291) and sends it through the phone's own
push service. The relay never sees anything else, and a reminder marked "only
if I have not studied" is dropped as soon as the phone reports a study session.

| | |
|---|---|
| With the relay (any browser with Web Push, iOS 16.4+ from the Home Screen) | On time, with the app closed. |
| Without it | The browser's own wake-ups plus the page's timers: delivered while the app is open or recently backgrounded. |

Settings says which one is running, and offers *Try again* if the relay cannot
be reached. Nothing ever pops up at someone who is looking at the app (that
includes the moment of opening it), nothing fires twice, and a phone that spent
the day in a bag gets the most recent couple of reminders rather than the whole
backlog. A word of the day walks the level list with a stride coprime to its
length, so a year of them is a year of different words rather than a dice roll
that offers 水 three times in a week.

What leaves the phone: the push subscription and the reminder texts with their
times, to the relay, and nothing else about what you study. Turning reminders
off tells the relay to forget the phone. Deploying it is two commands — see
`push/README.md`.

---

## Updating

You install it once. After that the app looks for a new version on launch, when
it comes back to the foreground, and once an hour while it is open; a new build
downloads in the background and a bar then offers to restart into it. **Update**
applies it, **Later** keeps it for next time — the bar only exists while a
version is actually waiting, and the swap never happens under a review in
progress. Settings shows the running build and has a *Check for updates* button
for when you cannot wait.

An update never costs you anything you had: your words and history are in
IndexedDB, untouched by it, and the levels you downloaded for offline are
carried across to the new build's cache rather than re-fetched.

A build's cached shell is immutable: an installed version keeps serving its own
files until its worker is replaced in one step. The worker used to refresh each
file in the background as it served it, which meant that after a deploy a page
could be running yesterday's `main.js` and today's screens at the same time —
two releases in one page, which is not a stale page but a broken one. While
developing, a hard reload still goes straight to the network.

---

## Your data

Saved words, review history and progress live in IndexedDB on your device and
are never sent anywhere. **Back them up**: Settings → *Download a backup* gives
you a single JSON file, and *Restore* merges it back. There is no cloud copy —
if you lose the phone without a backup, the words are gone.

---

## Adding a language

The app is an engine plus one *pack* per language. The engine never asks which
language it is showing; it asks the pack (`app/js/lang/<id>/pack.js`) how the
language is written, cut into words, looked up, spoken and levelled, where its
data is, and what its screens are called.

1. Copy `app/js/lang/ar/pack.js` and fill in every field.
2. Write its `dict.js` (look a word up) and `tokenize.js` (cut a line into words).
3. Build `app/data/<id>/` in the shape of `app/data/ar/`.
4. Add it to `LANGS` in `app/js/lang/index.js`, and its files to `app/sw.js`.

Give it a database name of its own (`db` in the pack). Japanese keeps `nihongo`,
so nobody's existing progress moves.

---

## Rebuilding the data

**Arabic.** Everything written by hand is in `build/ar/content/`.

```bash
npm run build:ar          # dictionary, then app/data/ar/  (needs build/cache/, see build/ar/fetch/)
npm run build:videos:ar   # content/videos.txt → the Watch list
npm run fetch:shorts:ar   # timing tracks for build/ar/shorts/catalog.json
npm run build:shorts:ar   # build/ar/shorts/scripts/ → the Shorts feed
npm run test:ar           # is it whole?
```

**Spanish.** Everything written by hand is in `build/es/content/`.

```bash
npm run build:es          # dictionary, then app/data/es/  (needs build/cache/, see build/es/fetch/)
npm run build:videos:es   # content/videos.txt → the Watch list
npm run fetch:shorts:es   # timing tracks for build/es/shorts/catalog.json
npm run build:shorts:es   # build/es/shorts/scripts/ → the Shorts feed
npm run test:es           # is it whole?
```

**Chinese.** Everything written by hand is in `build/zh/content/`.

```bash
npm run build:zh          # dictionary, then app/data/zh/  (needs build/cache/, see build/zh/STATUS.md)
npm run build:videos:zh   # content/videos.txt → the Watch list
npm run fetch:shorts:zh   # the makers' captions for build/zh/shorts/catalog.json
npm run build:shorts:zh   # build/zh/shorts/scripts/ → the Shorts feed
npm run test:zh           # is it whole?
```

**Korean.** Everything written by hand is in `build/ko/content/`.

```bash
npm run build:ko          # dictionary, then app/data/ko/  (needs build/cache/, see build/ko/STATUS.md)
npm run build:videos:ko   # content/videos.txt → the Watch list
npm run fetch:shorts:ko   # timing tracks and captions for build/ko/shorts/catalog.json
npm run build:shorts:ko   # build/ko/shorts/scripts/ → the Shorts feed
npm run test:ko           # is it whole?
```

**German.** Everything written by hand is in `build/de/content/`.

```bash
npm run build:de          # dictionary, then app/data/de/  (needs build/cache/, see build/de/STATUS.md)
npm run build:videos:de   # content/videos.txt → the Watch list
npm run fetch:shorts:de   # timing tracks for build/de/shorts/catalog.json
npm run build:shorts:de   # build/de/shorts/scripts/ → the Shorts feed
npm run test:de           # is it whole?
```

**Japanese.**

Only needed if you want fresher upstream data. `app/data/` is already built.
After editing a track in `build/content/tracks/`, `npm run build:tracks`
rebuilds just the tracks and the register index, with no download.

```bash
npm run fetch     # download the source corpora into build/cache/  (~150 MB)
npm run build     # rebuild app/data/                              (~10 MB)
```

### Why Listen mode exists

The request was video with Japanese audio and both Japanese and English
subtitles. YouTube has exactly that and will not let anything fetch the caption
tracks (see below). The obvious alternatives were checked and none of them
carry Japanese-audio material with bilingual subtitles:

| Source | Finding |
|---|---|
| TED (`graphql.ted.com` + `/talks/subtitles/id/<id>/lang/<lang>`) | The API works well and returns clean timed cues in both languages — but every one of the 50 talks sampled is **English audio** with translated subtitles. Wrong direction for listening practice. |
| Wikimedia Commons | Zero Japanese TimedText pages, zero video hits. |
| archive.org | 3,455 Japanese items, 198 with subtitles — nearly all auto-generated English ASR, no bilingual pairs. |
| Vimeo | oembed 404s; the API needs an account token. |

So the app speaks the material itself, using the device's Japanese
text-to-speech voice over the graded stories and sentences. Because the app
drives the speech, the subtitles are synced by construction rather than by
matching timestamps, pausing is instant, and it works offline at every level
from N5 to N1 — which the video route never would have.

It needs a Japanese TTS voice. iPhones have one. On Android, install *Google
Text-to-speech* and add Japanese under Settings → System → Languages →
Text-to-speech. Without a voice the screen still works as a reader.

### Video subtitles

The Watch screen needs each video's caption track baked in at build time —
browsers cannot fetch them at runtime (CORS), and the URLs are signed and
expire in about seven hours.

```bash
npm run bake:videos              # all 131 catalogued videos
node build/bake-videos.mjs --limit 20 --level N5
```

It is deliberately slow and serial, and it is **resumable** — run it again and
it skips whatever it already has, so nothing is ever lost or repeated.

**As of this build the bake does not succeed.** YouTube is currently refusing
caption downloads with HTTP 429 across the board — not just from one IP. That
was verified against a direct fetch, `yt-dlp`, and three independent
third-party transcript services, all of which fail the same way. This is a
change on YouTube's side, not a bug here, and it may well clear on its own.
Re-run the command occasionally; the moment it succeeds, run `npm run build`
and the Watch screen switches from YouTube's own captions to the big tappable
version with no other changes.

(On 2026-12-14 `yt-dlp` could download auto-generated `ja-orig` caption tracks
again — that is what the Shorts below are built from. The Watch bake has not been
re-run since.)

Until then the Watch screen still lists all 131 videos, plays them with
YouTube's own captions turned on, and points at **Read → Paste Japanese text**,
which gives the identical tap-any-word experience on any text you paste in.

The catalogue in `build/research/videos-verified.json` lists 131 videos that
were each confirmed to have a human-written Japanese caption track, 63 of them
with English as well.

### Shorts subtitles

No Japanese Short has a human-written caption track, and auto-captions are too
rough to learn from. So each Short has a script in `build/shorts/scripts/`,
written by correcting the speech-recognition track, then translated with colour
groups. The correcting was done by reading, not by ear. The 8 YUYU scripts were
compared with the captions burned into the video, in frames covering most of
each one; of the 24 *with Shun* scripts, only doubtful lines in 7 were, and the
rest were corrected from context. A wrong word can still be in there.

```
{1:今日}は{2:曇り}ですから、{3:暑くない}ですね。
{1:Today} it's {2:cloudy}, so {3:it's not hot}.
```

`{n:…}` links a Japanese span to its English, `|` forces a word break and
`[…]` keeps a name or colloquial word in one piece. The build lines every
character up with the speech track's word timings, so each line and each word
lights up when it is said.

```bash
npm run fetch:shorts               # speech tracks + a rough draft per Short (build/cache/)
npm run build:shorts               # scripts → app/data/shorts.json
node build/build-shorts.mjs --tokens  # also print how the app splits every line
```

The build warns when a colour group appears on only one side, when one word
spans two groups, and when less than 75% of a script matches the speech — which
means the script and the video have drifted apart. Shorts come from *Japanese
with Shun* (N5–N4, all in Japanese) and *YUYUの日本語Podcast* (N3–N2); channels
whose Shorts are mostly English were left out. The catalogue is
`build/shorts/catalog.json`.

---

## Layout

```
app/                 the app — this is the whole deployable
  index.html         shell
  css/app.css        one stylesheet
  js/                ES modules, no bundler
    srs.js           FSRS-5 scheduler
    lang/index.js    which language is live
    lang/ja/, lang/ar/  one pack each: pack.js, dict.js, tokenize.js and what they need
    dict.js, tokenize.js  hand the engine the live language's own
    store.js         IndexedDB + backup/restore
    grammar.js       grammar syllabus + question generation (no DOM)
    swipe.js         the one swipe gesture, used by every card screen
    notify.js        reminder scheduling and the word/kanji of the day
    relay.js         the phone's side of the push relay
    push-config.js   where the relay lives, and its public key
    quizgame.js      the three-strike quiz shared by kana, kanji and words
    kanji.js         one kanji, shown the same way everywhere
    screens/         one module per screen
  data/              generated — do not edit by hand
  sw.js              service worker (offline, reminders, push)
push/                the push relay — a Cloudflare Worker, deployed separately
  src/index.js       one Durable Object per phone, woken by its own alarm
  src/webpush.js     Web Push: VAPID (RFC 8292) + aes128gcm (RFC 8291), WebCrypto only
build/               build-time only, never shipped
  fetch-sources.mjs  download upstream corpora
  build-data.mjs     corpora → app/data
  build-tracks.mjs   just the authored tracks and the register index
  bake-videos.mjs    YouTube captions → app/data/videos
  bake-word-audio.mjs  word → native recording id → app/data/audio.json
  build-shorts.mjs   Shorts scripts → app/data/shorts.json
  shorts/            Shorts catalogue, hand-written scripts, caption fetcher
  ar/                everything that builds app/data/ar (content/ is written by hand)
  es/                the same for app/data/es
  zh/                the same for app/data/zh
  ko/                the same for app/data/ko
  de/                the same for app/data/de
  lib/               shared build helpers
  test/              SRS tests and a Playwright pass over every screen
serve.mjs            zero-dependency local server
```

## Tests

```bash
npm test            # scheduler, deinflection, tokenizer, grammar syllabus, reminder schedule,
                    # dialect marking on real text, Web Push crypto vs RFC 8291, the relay's per-phone logic,
                    # and the Arabic, Spanish, Chinese, Korean and German data and word lookup
npm run test:e2e    # every screen in a headless phone browser
node build/test/layout.mjs        # no screen wider than the phone, at 412/360/320px, before and after a swipe
node build/test/quiz.mjs          # kana/kanji quiz: no repeats, strikes, best runs; kanji in review; dialect colour
node build/test/push-e2e.mjs      # reminders through the relay and a real push service (needs Microsoft Edge)
node build/test/blockers.mjs      # save->review, backup restore, offline video fallback
node build/test/offline.mjs       # install, go offline, still works
node build/test/offline-level.mjs # per-level download then offline
node build/test/produce.mjs       # production practice
node build/test/grammar-ui.mjs    # explain -> practise -> scheduled -> reviewed
node build/test/swipe.mjs         # buttons reachable without scrolling, swipe + undo
node build/test/update.mjs        # install v1, deploy v2, update in place, keep your data
node build/test/hurry.mjs         # tapping away before a screen has loaded never brings it back
node build/test/arabic.mjs        # every Arabic screen, and that the languages never mix
node build/test/spanish.mjs       # the same for Spanish
node build/test/chinese.mjs       # and for Chinese
node build/test/korean.mjs        # and for Korean
node build/test/german.mjs        # and for German
node build/test/upgrade.mjs      # upgrade from the real previous commit, mixed-build safety
node build/test/notify-ui.mjs     # reminders: settings, scheduling, delivery, the worker's own path
```

The browser tests need a server on port 8099 (`node serve.mjs 8099`; `node build/test/run.mjs <suites>`
starts one itself, and `NIHONGO_PORT` picks another port so groups can run side by side) and
`npm --prefix build install` once for Playwright.

---

## Licences

Built entirely on openly licensed data — JMdict and KANJIDIC2 (EDRDG),
Jonathan Waller's JLPT lists, Tatoeba, JmdictFurigana, Kanjium, KanjiVG,
OpenJLPT and jkindrix/japanese-language-data. Derived data is redistributed
under **CC BY-SA 4.0**, as those licences require. Full attribution is in the
app under Settings → Credits.

The Arabic side is built on Wiktionary (through Wiktextract), wordfreq by Robyn
Speer and Tatoeba; recordings come from Wikimedia Commons and Lingua Libre
volunteers; the vowels on Tatoeba's sentences were added with Abjad AI's CATT.

The Spanish side is built on Wiktionary (through Wiktextract), wordfreq, Hermit Dave's
FrequencyWords and Tatoeba; recordings come from Wikimedia Commons and Lingua Libre
volunteers.

Videos are embedded from YouTube and belong to their creators; subtitles come
from each video's own caption track, and the Shorts subtitles are hand-corrected
transcripts of what is said in each one. Word recordings are streamed from
JapanesePod101's dictionary audio; only their ids are stored here.
