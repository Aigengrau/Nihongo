// The stage before A1. The letters are familiar; what they say is not always.
// what is written, what it sounds like, name, German name, how to say it, note, words [w, English], mixed up with, what to say
const L = (iso, r, name, nameDe, how, note, x, confuse = [], say = '', more = {}) => ({ iso, r, name, nameDe, how, note, x, confuse, say, ...more });
const twin = { noQuiz: 1 };          // sounds like another one here, so “which is this sound?” has two answers

export const ROWS = [
  ['letter', 'The three dotted vowels', 'The dots change the vowel, and with it the word: “schon” is already, “schön” is beautiful. If you can’t type them, write ae, oe, ue.', [
    L('ä', 'eh', 'a umlaut', 'a-Umlaut', 'As in “bed”; long, like “air” without the r.', 'It turns up in plurals: Apfel, Äpfel.', [['Mädchen', 'girl'], ['spät', 'late']], ['ö', 'ei'], 'spät'),
    L('ö', 'ay with round lips', 'o umlaut', 'o-Umlaut', 'Say “ay”, hold it, and round your lips as if to whistle.', 'Near the vowel of “bird”, with no r.', [['schön', 'beautiful'], ['hören', 'to hear']], ['ü', 'ä'], 'schön'),
    L('ü', 'ee with round lips', 'u umlaut', 'u-Umlaut', 'Say “ee”, hold it, and round your lips.', 'The French u of “tu”.', [['über', 'over; about'], ['fünf', 'five']], ['ö', 'ie'], 'über'),
  ]],
  ['letter', 'Letters that fool English readers', 'The letter is the same, the sound is not.', [
    L('w', 'v', 'w', 'we', 'As in “very”.', 'Never the w of “water”.', [['Wasser', 'water'], ['wo', 'where']], ['v'], 'Wasser'),
    L('v', 'f', 'v', 'vau', 'Usually as in “father”.', 'In borrowed words it is an English v: Vase, Klavier.', [['Vater', 'father'], ['viel', 'much']], ['w'], 'Vater'),
    L('z', 'ts', 'z', 'zett', 'As in “cats”, also at the start of a word.', 'Never the buzzing z of “zoo”.', [['Zeit', 'time'], ['zehn', 'ten']], ['s', 'ß'], 'Zeit'),
    L('s', 'z (before a vowel)', 's', 'es', 'Buzzing, as in “zoo”, when a vowel follows; otherwise a plain s.', 'So “Sie” sounds like “zee”.', [['Sonne', 'sun'], ['lesen', 'to read']], ['z', 'ß'], 'Sonne'),
    L('ß', 'ss', 'sharp s', 'Eszett', 'A plain sharp s.', 'Only after a long vowel or a pair: Straße, heiß. After a short one it is ss: Wasser. Switzerland always writes ss.', [['Straße', 'street'], ['groß', 'big']], ['s', 'z'], 'groß'),
    L('j', 'y', 'j', 'jot', 'As in “yes”.', 'Never the j of “jam”.', [['ja', 'yes'], ['Jahr', 'year']], ['ch (ich)'], 'Jahr'),
    L('r', 'r from the throat', 'r', 'er', 'A soft gargle at the back of the mouth.', 'At the end of a word it fades to a short “uh”: “Mutter” is MU-tuh.', [['rot', 'red'], ['fahren', 'to go; to drive']], ['ch (ach)'], 'rot'),
    L('h', 'h, or silent', 'h', 'ha', 'At the start of a beat as in “house”.', 'After a vowel it is silent and only makes the vowel long: gehen, Uhr.', [['Haus', 'house'], ['Uhr', 'clock']], ['ch (ach)'], 'Haus'),
  ]],
  ['pair', 'Vowels in pairs', 'Two letters, always the same sound. Look at the second letter of ei and ie and say its English name.', [
    L('ei', 'eye', 'e, i', 'ei', 'As in “mine”.', 'Also written ai: Mai.', [['mein', 'my'], ['drei', 'three']], ['ie', 'eu'], 'drei'),
    L('ie', 'ee', 'i, e', 'langes i', 'As in “see”.', '', [['Liebe', 'love'], ['vier', 'four']], ['ei'], 'vier'),
    L('eu', 'oy', 'e, u', 'eu', 'As in “boy”.', '', [['heute', 'today'], ['neu', 'new']], ['ei', 'au'], 'neu'),
    L('äu', 'oy', 'a umlaut, u', 'äu', 'Exactly like eu.', 'It is au with dots: Haus, Häuser.', [['Häuser', 'houses'], ['träumen', 'to dream']], [], 'träumen', twin),
    L('au', 'ow', 'a, u', 'au', 'As in “house”.', '', [['Frau', 'woman'], ['blau', 'blue']], ['eu'], 'blau'),
  ]],
  ['pair', 'Consonants that go together', '', [
    L('ch (ich)', 'a hissed h', 'soft ch', 'ich-Laut', 'Whisper the h of “huge”, tongue high.', 'After e, i, ä, ö, ü, and after l, n, r. Also in -ig at the end of a word: wichtig.', [['ich', 'I'], ['Milch', 'milk']], ['ch (ach)', 'sch'], 'ich'),
    L('ch (ach)', 'ch of “loch”', 'hard ch', 'ach-Laut', 'A scrape at the back of the mouth.', 'After a, o, u and au.', [['Buch', 'book'], ['Nacht', 'night']], ['ch (ich)', 'r'], 'Buch'),
    L('chs', 'x', 'c, h, s', 'chs', 'Like English x.', '', [['sechs', 'six'], ['wachsen', 'to grow']], ['sch'], 'sechs'),
    L('sch', 'sh', 's, c, h', 'sch', 'As in “ship”.', '', [['Schule', 'school'], ['Tisch', 'table']], ['ch (ich)', 'sp'], 'Schule'),
    L('sp', 'shp', 's, p', 'sp', 'Sh and p, at the start of a word or a beat.', 'In the middle it is a plain sp: Wespe.', [['sprechen', 'to speak'], ['spielen', 'to play']], ['st', 'sch'], 'spielen'),
    L('st', 'sht', 's, t', 'st', 'Sh and t, at the start of a word or a beat.', 'Elsewhere a plain st: Fenster.', [['Stadt', 'town'], ['verstehen', 'to understand']], ['sp', 'sch'], 'Stadt'),
    L('pf', 'pf', 'p, f', 'pf', 'Both letters, fast.', '', [['Apfel', 'apple'], ['Kopf', 'head']], ['qu'], 'Apfel'),
    L('qu', 'kv', 'q, u', 'ku, u', 'K and v.', 'Never the kw of “quick”.', [['Quelle', 'source'], ['bequem', 'comfortable']], ['pf'], 'bequem'),
    L('ng', 'ng of “singer”', 'n, g', 'ng', 'One sound, with no g after it.', '“Finger” does not rhyme with English “finger”.', [['lang', 'long'], ['singen', 'to sing']], ['nk'], 'singen'),
    L('nk', 'nk', 'n, k', 'nk', 'As in “think”.', '', [['danke', 'thank you'], ['trinken', 'to drink']], ['ng'], 'danke'),
  ]],
  ['pair', 'The end of a word', 'At the end b, d and g go hard. The spelling stays, because it comes back in the plural: Hund, Hunde.', [
    L('-b', 'p', 'final b', 'b', 'Like p.', '', [['gelb', 'yellow'], ['halb', 'half']], ['-d', '-g'], 'halb'),
    L('-d', 't', 'final d', 'd', 'Like t.', '', [['Hund', 'dog'], ['Kind', 'child']], ['-b', '-g'], 'Hund'),
    L('-g', 'k', 'final g', 'g', 'Like k.', '-ig is the exception: it ends like “ich”.', [['Tag', 'day'], ['Weg', 'way']], ['-b', '-d'], 'Tag'),
    L('-er', 'uh', 'final er', 'er', 'A short, dark “uh”.', 'The same sound ends “butter” in London.', [['Mutter', 'mother'], ['Wetter', 'weather']], ['-e'], 'Mutter'),
    L('-e', 'a quick “e”', 'final e', 'e', 'Always said: weak, like the a of “sofa”.', '“Bitte” has two beats.', [['bitte', 'please'], ['Name', 'name']], ['-er'], 'bitte'),
  ]],
  ['beat', 'The loud beat', 'One beat of every word is louder than the rest. Here it is in capitals.', [
    L('MUT-ter', 'the first beat', 'first', 'erste Silbe', 'German words are loud at the start.', 'This holds for nearly all words that are German by birth.', [['Mutter', 'mother'], ['arbeiten', 'to work']], ['ver-STE-hen', 'Stu-DENT'], 'Mutter'),
    L('ver-STE-hen', 'after be-, ge-, er-, ver-, ent-, zer-', 'weak beginning', 'untrennbare Vorsilbe', 'These openings are never loud: the next beat is.', 'They never come off, either.', [['verstehen', 'to understand'], ['bezahlen', 'to pay']], ['AUF-ste-hen', 'MUT-ter'], 'verstehen'),
    L('AUF-ste-hen', 'on the front piece', 'verb that comes apart', 'trennbare Vorsilbe', 'If the front piece is loud, it comes off: ich stehe auf.', 'Listen for it: the loud beat tells you what the verb will do.', [['aufstehen', 'to get up'], ['einkaufen', 'to go shopping']], ['ver-STE-hen'], 'aufstehen'),
    L('Stu-DENT', 'near the end', 'borrowed word', 'Fremdwort', 'Words from Latin, French and Greek are loud late.', 'So are all in -ieren (stu-DIE-ren), -ion, -tät and -ei.', [['Student', 'student'], ['Information', 'information'], ['Musik', 'music']], ['MUT-ter'], 'Student'),
    L('HAUS-tür', 'the first word', 'compound', 'Kompositum', 'In a word made of words, the first one is loudest.', 'The last word says what it is, the first one gets the voice.', [['Kühlschrank', 'fridge'], ['Krankenhaus', 'hospital']], ['Stu-DENT'], 'Kühlschrank'),
  ]],
];
