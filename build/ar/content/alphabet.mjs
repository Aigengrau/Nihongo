// The script stage: 28 letters, the vowel marks, and the extra signs.
// id, letter, joins to the left?, Latin, name, Arabic name, how to say it, note, words [w, reading, English], looks like
const L = (iso, two, r, name, nameAr, how, note, x, confuse = []) => ({ iso, two, r, name, nameAr, how, note, x, confuse });

export const LETTERS = [
  ['Start here: one shape, dots tell them apart', [
    L('ا', false, 'ā', 'alif', 'أَلِف', 'A long “aa”, as in “father”. At the start of a word it only carries a short vowel.', 'Never joins to the letter after it. Five others behave the same: د ذ ر ز و.', [['بَاب', 'bāb', 'door'], ['أَب', 'ʾab', 'father']], ['ل']),
    L('ب', true, 'b', 'bāʾ', 'بَاء', 'Like English b.', 'One dot below.', [['بَيْت', 'bayt', 'house'], ['بَاب', 'bāb', 'door']], ['ت', 'ث', 'ن', 'ي']),
    L('ت', true, 't', 'tāʾ', 'تَاء', 'Like English t, with the tongue on the teeth.', 'Two dots above.', [['بِنْت', 'bint', 'girl'], ['تَحْتَ', 'taḥta', 'under']], ['ب', 'ث', 'ن', 'ة']),
    L('ث', true, 'th', 'thāʾ', 'ثَاء', 'Like th in “think” — never the th of “this”.', 'Three dots above.', [['ثَلَاثَة', 'thalātha', 'three'], ['ثَلْج', 'thalj', 'snow']], ['ب', 'ت', 'ن', 'ش']),
  ]],
  ['One hook, three letters', [
    L('ج', true, 'j', 'jīm', 'جِيم', 'Like j in “jam”. In Cairo it is a hard g, as in “go”.', 'Dot in the belly.', [['جَمِيل', 'jamīl', 'beautiful'], ['شَجَرَة', 'shajara', 'tree']], ['ح', 'خ']),
    L('ح', true, 'ḥ', 'ḥāʾ', 'حَاء', 'A breathy h from deep in the throat, like breathing on a cold window. No voice, no scrape.', 'No dot. English has no such sound; it is not ه and not خ.', [['حَلِيب', 'ḥalīb', 'milk'], ['صَبَاح', 'ṣabāḥ', 'morning']], ['ج', 'خ', 'ه']),
    L('خ', true, 'kh', 'khāʾ', 'خَاء', 'A scrape at the back of the mouth: the ch of Scottish “loch”.', 'Dot above.', [['خُبْز', 'khubz', 'bread'], ['أَخ', 'ʾakh', 'brother']], ['ج', 'ح']),
  ]],
  ['The ones that will not join on', [
    L('د', false, 'd', 'dāl', 'دَال', 'Like English d, tongue on the teeth.', 'Does not join to the next letter. It sits on the line.', [['دَرْس', 'dars', 'lesson'], ['وَلَد', 'walad', 'boy']], ['ذ', 'ر']),
    L('ذ', false, 'dh', 'dhāl', 'ذَال', 'Like th in “this”.', 'د with a dot. Does not join to the next letter.', [['ذَهَبَ', 'dhahaba', 'to go'], ['لَذِيذ', 'ladhīdh', 'delicious']], ['د', 'ز']),
    L('ر', false, 'r', 'rāʾ', 'رَاء', 'A tapped or rolled r, as in Spanish “pero”.', 'Dips below the line, unlike د. Does not join to the next letter.', [['رَجُل', 'rajul', 'man'], ['كَبِير', 'kabīr', 'big']], ['ز', 'د', 'و']),
    L('ز', false, 'z', 'zāy', 'زَاي', 'Like English z.', 'ر with a dot. Does not join to the next letter.', [['زَيْت', 'zayt', 'oil'], ['خُبْز', 'khubz', 'bread']], ['ر', 'ذ']),
    L('و', false, 'w, ū', 'wāw', 'وَاو', 'w as in “we”; as a long vowel, “oo” as in “moon”.', 'Does not join to the next letter. On its own, وَ is the word “and”.', [['وَلَد', 'walad', 'boy'], ['سُوق', 'sūq', 'market']], ['ر', 'ف', 'ق']),
  ]],
  ['Teeth and hooks', [
    L('س', true, 's', 'sīn', 'سِين', 'Like English s.', 'Three small teeth, no dots.', [['سَمَك', 'samak', 'fish'], ['دَرْس', 'dars', 'lesson']], ['ش', 'ص']),
    L('ش', true, 'sh', 'shīn', 'شِين', 'Like sh in “ship”.', 'س with three dots.', [['شَمْس', 'shams', 'sun'], ['شَاي', 'shāy', 'tea']], ['س', 'ث']),
    L('ص', true, 'ṣ', 'ṣād', 'صَاد', 'A heavy s: say s with the back of the tongue raised, and the vowels beside it go dark.', 'One of four heavy letters — ص ض ط ظ. سَيْف is a sword, صَيْف is summer.', [['صَبَاح', 'ṣabāḥ', 'morning'], ['صَدِيق', 'ṣadīq', 'friend']], ['ض', 'س', 'ط']),
    L('ض', true, 'ḍ', 'ḍād', 'ضَاد', 'A heavy d. Arabic calls itself “the language of the ḍād”, so rare is this sound.', 'ص with a dot.', [['بَيْضَة', 'bayḍa', 'egg'], ['أَرْض', 'ʾarḍ', 'earth']], ['ص', 'ظ', 'د']),
    L('ط', true, 'ṭ', 'ṭāʾ', 'طَاء', 'A heavy t.', 'A loop with a tall stroke. تِين is figs, طِين is mud.', [['طَالِب', 'ṭālib', 'student'], ['قِطَّة', 'qiṭṭa', 'cat']], ['ظ', 'ت', 'ص']),
    L('ظ', true, 'ẓ', 'ẓāʾ', 'ظَاء', 'A heavy “this” sound; many people say a heavy z.', 'ط with a dot.', [['نَظِيف', 'naẓīf', 'clean'], ['ظُهْر', 'ẓuhr', 'noon']], ['ط', 'ض']),
  ]],
  ['From the throat and the back of the mouth', [
    L('ع', true, 'ʿ', 'ʿayn', 'عَيْن', 'A squeeze deep in the throat, with the voice on. Say “aah” and tighten as if lifting something heavy.', 'Four quite different shapes. It is a full consonant: leave it out and you have said another word.', [['عَيْن', 'ʿayn', 'eye'], ['سَبْعَة', 'sabʿa', 'seven']], ['غ', 'ء']),
    L('غ', true, 'gh', 'ghayn', 'غَيْن', 'The French r, or a soft gargle.', 'ع with a dot.', [['غُرْفَة', 'ghurfa', 'room'], ['صَغِير', 'ṣaghīr', 'small']], ['ع', 'خ', 'ف']),
    L('ف', true, 'f', 'fāʾ', 'فَاء', 'Like English f.', 'One dot above, and it sits on the line.', [['فِيل', 'fīl', 'elephant'], ['صَيْف', 'ṣayf', 'summer']], ['ق', 'غ']),
    L('ق', true, 'q', 'qāf', 'قَاف', 'A k made as far back as you can. In Cairo and Beirut it often becomes a catch in the throat, in the Gulf a hard g.', 'Two dots above, and it dips below the line. قَلْب is a heart, كَلْب is a dog.', [['قَلْب', 'qalb', 'heart'], ['قَهْوَة', 'qahwa', 'coffee']], ['ف', 'ك']),
    L('ك', true, 'k', 'kāf', 'كَاف', 'Like English k.', 'At the end of a word it loses its slanting arm and holds a small hamza-like sign.', [['كِتَاب', 'kitāb', 'book'], ['سَمَك', 'samak', 'fish']], ['ل', 'ق']),
  ]],
  ['The last five', [
    L('ل', true, 'l', 'lām', 'لَام', 'Like the l in “leaf”, light and clear.', 'With alif after it the two become one sign: لا.', [['لَيْل', 'layl', 'night'], ['جَمَل', 'jamal', 'camel']], ['ا', 'ك']),
    L('م', true, 'm', 'mīm', 'مِيم', 'Like English m.', 'A small closed loop.', [['مَاء', 'māʾ', 'water'], ['قَلَم', 'qalam', 'pen']], ['ه', 'ف']),
    L('ن', true, 'n', 'nūn', 'نُون', 'Like English n.', 'One dot above. Alone and at the end it is a deep bowl; in the middle it looks like ب with its dot on top.', [['نُور', 'nūr', 'light'], ['عَيْن', 'ʿayn', 'eye']], ['ب', 'ت']),
    L('ه', true, 'h', 'hāʾ', 'هَاء', 'Like English h — and it is said wherever it is written, even at the end.', 'Four shapes that hardly resemble each other.', [['هُوَ', 'huwa', 'he'], ['وَجْه', 'wajh', 'face']], ['ة', 'م', 'ح']),
    L('ي', true, 'y, ī', 'yāʾ', 'يَاء', 'y as in “yes”; as a long vowel, “ee” as in “see”.', 'Two dots below.', [['يَد', 'yad', 'hand'], ['كَبِير', 'kabīr', 'big']], ['ب', 'ى']),
  ]],
];

// iso, join (on a letter), Latin, name, Arabic name, how, note, words, look-alikes, what to say
const M = (iso, join, r, name, nameAr, how, note, x, confuse, say) => ({ iso, join, r, name, nameAr, how, note, x, confuse, say });
export const MARKS = [
  ['The vowel marks', 'Small signs over and under the letters. Books for children and learners print them; newspapers, menus and messages do not. This app shows them everywhere, and you can switch them off.', [
    M('بَ', 'كَتَبَ', 'a', 'fatḥa', 'فَتْحَة', 'A short a: a small stroke above.', 'بَ is ba.', [['كَتَبَ', 'kataba', 'to write']], ['بِ', 'بُ', 'بً'], 'بَ'),
    M('بِ', 'بِنْت', 'i', 'kasra', 'كَسْرَة', 'A short i: the same stroke, below.', 'بِ is bi.', [['بِنْت', 'bint', 'girl']], ['بَ', 'بُ', 'بٍ'], 'بِ'),
    M('بُ', 'كُتُب', 'u', 'ḍamma', 'ضَمَّة', 'A short u: a tiny و above.', 'بُ is bu.', [['كُتُب', 'kutub', 'books']], ['بَ', 'بِ', 'بٌ'], 'بُ'),
    M('بْ', 'شَمْس', '—', 'sukūn', 'سُكُون', 'No vowel here: the letter closes the syllable.', 'بْ is just b.', [['شَمْس', 'shams', 'sun']], ['بُ', 'بّ'], 'أَبْ'),
    M('بّ', 'قِطَّة', '×2', 'shadda', 'شَدَّة', 'Say the letter twice, or hold it twice as long.', 'It changes meaning: دَرَسَ he studied, دَرَّسَ he taught.', [['قِطَّة', 'qiṭṭa', 'cat'], ['حَمَّام', 'ḥammām', 'bathroom']], ['بْ', 'بٌّ'], 'أَبَّ'),
    M('بًا', 'شُكْرًا', 'an', 'tanwīn fatḥ', 'تَنْوِين الْفَتْح', 'Two strokes above: “-an”. Usually written on a spare alif.', 'The ending of a great many adverbs: شُكْرًا thanks, جِدًّا very.', [['شُكْرًا', 'shukran', 'thank you']], ['بَ', 'بٌ', 'بٍ'], 'شُكْرًا'),
    M('بٌ', 'كِتَابٌ', 'un', 'tanwīn ḍamm', 'تَنْوِين الضَّمّ', '“-un”: “a book”, when it is the subject.', 'Careful speech and books only. At a pause nobody says it.', [['كِتَاب', 'kitāb', 'book']], ['بُ', 'بٍ'], 'كِتَابٌ'),
    M('بٍ', 'كِتَابٍ', 'in', 'tanwīn kasr', 'تَنْوِين الْكَسْر', '“-in”: “a book”, after a preposition.', 'Dropped at a pause, like the one above.', [['كِتَاب', 'kitāb', 'book']], ['بِ', 'بٌ'], 'كِتَابٍ'),
  ]],
];
export const EXTRAS = [
  ['Long vowels', 'A long vowel is a short one with its letter after it. Length matters: كَتَبَ kataba is “he wrote”, كَاتَبَ kātaba is “he corresponded with”.', [
    M('بَا', 'بَاب', 'ā', 'long a', 'أَلِف الْمَدّ', 'a + ا: hold it twice as long.', '', [['بَاب', 'bāb', 'door']], ['بَ', 'لا'], 'بَا'),
    M('بِي', 'كَبِير', 'ī', 'long i', 'يَاء الْمَدّ', 'i + ي: “ee”.', '', [['كَبِير', 'kabīr', 'big']], ['بِ', 'بَيْ'], 'بِي'),
    M('بُو', 'سُوق', 'ū', 'long u', 'وَاو الْمَدّ', 'u + و: “oo”.', '', [['سُوق', 'sūq', 'market']], ['بُ', 'بَوْ'], 'بُو'),
    M('بَيْ', 'بَيْت', 'ay', 'ay', 'يَاء سَاكِنَة', 'a + ي: “ay” as in “say” to “eye”.', 'In the dialects this becomes ē: bēt.', [['بَيْت', 'bayt', 'house']], ['بِي', 'بَوْ'], 'بَيْ'),
    M('بَوْ', 'يَوْم', 'aw', 'aw', 'وَاو سَاكِنَة', 'a + و: “ow” as in “now”.', 'In the dialects this becomes ō: yōm.', [['يَوْم', 'yawm', 'day']], ['بُو', 'بَيْ'], 'بَوْ'),
  ]],
  ['Hamza, and the signs that are not in the alphabet song', 'The hamza is the catch in the middle of “uh-oh”. It is a real consonant, but it sits on other letters.', [
    M('ء', 'مَاء', 'ʾ', 'hamza', 'هَمْزَة', 'A catch in the throat, the break in “uh-oh”.', 'On its own after a long vowel: مَاء.', [['مَاء', 'māʾ', 'water']], ['ع'], 'ءَ'),
    M('أ', 'أَب', 'ʾa, ʾu', 'hamza on alif', 'أَلِف هَمْزَة', 'Starts a word with a or u.', 'Very often written as a bare ا.', [['أَب', 'ʾab', 'father'], ['أُمّ', 'ʾumm', 'mother']], ['إ', 'ا', 'آ'], 'أَ'),
    M('إ', 'إِلَى', 'ʾi', 'hamza under alif', 'أَلِف هَمْزَة مَكْسُورَة', 'Starts a word with i.', '', [['إِلَى', 'ʾilā', 'to']], ['أ', 'ا'], 'إِ'),
    M('آ', 'آكُلُ', 'ʾā', 'madda', 'مَدَّة', 'Hamza and a long a together.', '', [['الْآن', 'al-ʾān', 'now']], ['أ', 'ا'], 'آ'),
    M('ؤ', 'سُؤَال', 'ʾ', 'hamza on wāw', 'هَمْزَة عَلَى وَاو', 'The same catch; the seat only follows the vowels around it.', '', [['سُؤَال', 'suʾāl', 'question']], ['ئ', 'و'], 'سُؤَال'),
    M('ئ', 'بِئْر', 'ʾ', 'hamza on yāʾ', 'هَمْزَة عَلَى يَاء', 'The same catch, seated on a dotless ي.', '', [['عَائِلَة', 'ʿāʾila', 'family']], ['ؤ', 'ي'], 'بِئْر'),
    M('ة', 'مَدْرَسَة', 'a', 'tāʾ marbūṭa', 'تَاء مَرْبُوطَة', 'The feminine ending: say -a. When another word leans on it, the hidden t is heard: madrasat al-bint.', 'Only ever the last letter. ه with the two dots of ت.', [['مَدْرَسَة', 'madrasa', 'school']], ['ه', 'ت'], 'مَدْرَسَة'),
    M('ى', 'إِلَى', 'ā', 'alif maqṣūra', 'أَلِف مَقْصُورَة', 'A long a at the end of a word, written as ي without dots.', 'Egyptian print also writes a real final ي this way.', [['عَلَى', 'ʿalā', 'on']], ['ي', 'ا'], 'إِلَى'),
    M('لا', 'لَا', 'lā', 'lām-alif', 'لَام أَلِف', 'ل and ا always fuse into this one sign.', 'On its own it is the word “no”.', [['لَا', 'lā', 'no']], ['ا', 'ل'], 'لَا'),
    M('ال', 'الْبَيْت', 'al-', 'the article', 'الـ', '“The”, glued onto the word.', 'Before fourteen “sun letters” the l is not said and the letter doubles: الشَّمْس ash-shams. The sun letters: ت ث د ذ ر ز س ش ص ض ط ظ ل ن.', [['الْبَيْت', 'al-bayt', 'the house'], ['الشَّمْس', 'ash-shams', 'the sun']], ['لا'], 'الْبَيْت'),
  ]],
];
