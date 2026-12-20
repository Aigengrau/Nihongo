// Corrections to the dictionary that comes out of Wiktionary.

// Words it files only as a form of something else, or not at all.
export const EXTRA = [
  // Spoken words whose spelling is also a standard one, so they carry no dialect mark.
  { w: 'تَفَضَّلْ', p: 'interjection', g: ['here you go; please, go ahead; come in'], root: 'ف ض ل' },
  { w: 'تَفَضَّلِي', p: 'interjection', g: ['here you go; please, go ahead; come in (to a woman)'], root: 'ف ض ل' },
  { w: 'آه', p: 'interjection', g: ['yes (spoken: Egypt, the Levant); ah, oh'] },
  { w: 'إِنْتِ', p: 'pronoun', g: ['you (spoken, to a woman)'] },
  { w: 'إِنْتَ', p: 'pronoun', g: ['you (spoken, to a man)'] },
  { w: 'أَوِي', p: 'adverb', g: ['very, really (spoken: Egypt)'] },
  { w: 'شْوَيّ', p: 'adverb', g: ['a little (spoken: the Levant, the Gulf)'] },
  // lead: a word of its own, whatever its letters could also be taken apart into.
  { w: 'سَلَامَة', p: 'noun', g: ['safety; well-being'], root: 'س ل م', lead: true },
  { w: 'وَاللّٰه', p: 'interjection', g: ['honestly, really; by God! (also: and God)'], lead: true },
  { w: 'بِجَدّ', p: 'adverb', lead: true, g: ['really, seriously (spoken: Egypt)'] },
  { w: 'أَكْلَة', p: 'noun', g: ['dish; meal'], root: 'أ ك ل', stems: ['Lأَكَلَات', 'Lأَكْلَات'], lead: true },
  { w: 'بِالطَّبْع', p: 'adverb', g: ['of course'], root: 'ط ب ع', lead: true },
  { w: 'إِذًا', p: 'adverb', g: ['so, then; in that case'], lead: true },
  { w: 'أُولَى', p: 'adjective', g: ['first (feminine of أَوَّل)'], root: 'ء و ل', lead: true },
  { w: 'بَسّ', p: 'adverb', g: ['only; but; enough (spoken)'], lead: true },
  { w: 'فُلّ', p: 'adjective', g: ['full (spoken, from English); as a noun: Arabian jasmine'], lead: true },
  { w: 'تَمَام', p: 'adverb', g: ['perfect, all right; exactly'], root: 'ت م م', lead: true },
  { w: 'خَلَاص', p: 'interjection', g: ['that’s it, done; enough; as a noun: deliverance'], root: 'خ ل ص', lead: true },
  { w: 'خَزَّان', p: 'noun', g: ['tank; reservoir; dam'], root: 'خ ز ن', lead: true },
  { w: 'مُجَرَّد', p: 'adjective', g: ['mere, just; abstract'], root: 'ج ر د', lead: true },
  { w: 'تَحْلِيق', p: 'noun', g: ['flying; soaring'], root: 'ح ل ق', lead: true },
  { w: 'تَفَشٍّ', p: 'noun', g: ['outbreak, spread (of a disease)'], root: 'ف ش و', lead: true },
  { w: 'يَا تُرَى', p: 'phrase', g: ['I wonder…'] },
  { w: 'مَحْشِيّ', p: 'adjective', g: ['stuffed (of food: vine leaves, cabbage…)'], root: 'ح ش و', stems: ['X0:مَحْشِي'], lead: true },
  { w: 'بِصَارَة', p: 'noun', g: ['bissara (Egyptian: broad-bean purée)'], stems: ['X0:بُصَارَة'], lead: true },
  { w: 'بِنْزِين', p: 'noun', g: ['petrol'], lead: true },
  { w: 'مِيَة', p: 'numeral', g: ['hundred (spoken)'], lead: true },
  { w: 'فُورْد', p: 'name', g: ['Ford (a name; a make of car)'] },
  { w: 'لَنْدَن', p: 'name', g: ['London'] },
  { w: 'خُطُورَة', p: 'noun', g: ['danger; seriousness'], root: 'خ ط ر' },
  { w: 'اِمْتَلَأَ', p: 'verb', g: ['to fill up; to be full'], root: 'م ل ء', stems: ['Pاِمْتَلَأ', 'Iمْتَلِئ', 'Nاِمْتِلَاء', 'Aمُمْتَلِئ'] },
  { w: 'تِسْعُمِئَة', p: 'numeral', g: ['nine hundred'], stems: ['X0:تِسْعِمِئَة', 'X0:تِسْعَمِئَة'] },
  { w: 'كِيلُوغْرَام', p: 'noun', g: ['kilogram'] },
  { w: 'مَكَرُونَة', p: 'noun', g: ['pasta; macaroni'] },
  { w: 'بَشَامِيل', p: 'noun', g: ['béchamel sauce'] },
  { w: 'حَوَاوِشِي', p: 'noun', g: ['hawawshi (Egyptian: spiced meat baked in bread)'] },
  { w: 'كُشَرِي', p: 'noun', g: ['koshari (Egyptian: rice, pasta, lentils and tomato sauce)'] },
  { w: 'رُقَاق', p: 'noun', g: ['thin flat bread, often layered with meat'], root: 'ر ق ق' },
  { w: 'تَيْتَانِيك', p: 'name', g: ['Titanic (a ship)'] },
  { w: 'دِيتْرُويْت', p: 'name', g: ['Detroit (a city)'] },
  { w: 'نَعَمْ', p: 'particle', g: ['yes'] },
  ...Object.entries({ 'رِيم': 'Reem (a woman)', 'هُدَى': 'Huda (a woman)', 'سَامِي': 'Sami (a man)', 'نَادِيَة': 'Nadia (a woman)', 'لَيْلَى': 'Layla (a woman)', 'سَارَة': 'Sara (a woman)', 'سَلْمَى': 'Salma (a woman)', 'جُمَانَة': 'Jumana (a woman)', 'عَدْنَان': 'Adnan (a man)', 'مِشْمِش': 'apricots' })
    .map(([w, g]) => ({ w, p: w === 'مِشْمِش' ? 'noun' : 'name', g: [g] })),
  { w: 'هَلَّا', p: 'particle', g: ['won’t you …?; why not …?'] },
  { w: 'كَأَنَّ', p: 'conjunction', g: ['as if; as though'] },
  { w: 'ذَاكَ', p: 'pronoun', g: ['that (over there)'] },
  ...Object.entries({ 'رُوسْيَا': 'Russia', 'أُوكْرَانْيَا': 'Ukraine', 'إِيطَالْيَا': 'Italy', 'أَلْمَانْيَا': 'Germany', 'لِيبْيَا': 'Libya', 'طُوكْيُو': 'Tokyo', 'أُوسَاكَا': 'Osaka', 'بُوسْطُن': 'Boston', 'تَتْوِيبَا': 'Tatoeba (a website of sentences)' }).map(([w, g]) => ({ w, p: 'name', g: [g] })),
  { w: 'كَمَا', p: 'conjunction', g: ['as; just as; like'] },
  { w: 'مَارِي', p: 'name', g: ['Mary (a woman)'] },
  { w: 'سَرِقَة', p: 'noun', g: ['theft; stealing'], root: 'س ر ق', forms: { plural: 'سَرِقَات' } },
  { w: 'عَارَضَ', p: 'verb', g: ['to oppose; to object to'], root: 'ع ر ض', stems: ['Pعَارَض', 'Iعَارِض', 'Mعَارِض', 'pعُورِض', 'iعَارَض', 'Nمُعَارَضَة', 'Aمُعَارِض'] },
  { w: 'شَكَّكَ', p: 'verb', g: ['to cast doubt (on)'], root: 'ش ك ك', stems: ['Pشَكَّك', 'Iشَكِّك', 'Mشَكِّك', 'Nتَشْكِيك', 'Aمُشَكِّك'] },
  { w: 'حَكَم', p: 'noun', g: ['referee; arbiter'], root: 'ح ك م', forms: { plural: 'حُكَّام' }, stems: ['Lحُكَّام'] },
  { w: 'عَائِلِيّ', p: 'adjective', g: ['of the family; domestic'], root: 'ع و ل', forms: { fem: 'عَائِلِيَّة' } },
  { w: 'تَكْلِفَة', p: 'noun', g: ['cost'], root: 'ك ل ف', forms: { plural: 'تَكَالِيف' }, stems: ['Lتَكَالِيف'] },
  { w: 'مُشْتَرَك', p: 'adjective', g: ['joint; shared; common'], root: 'ش ر ك', forms: { fem: 'مُشْتَرَكَة' } },
  ...Object.entries({ 'خَلْدُون': 'Khaldun (a name)', 'بَطُّوطَة': 'Battuta (a name)' }).map(([w, g]) => ({ w, p: 'name', g: [g] })),
  { w: 'أَلَّا', p: 'conjunction', g: ['that … not (أَنْ + لَا)'] },
  { w: 'مِمَّنْ', p: 'preposition', g: ['from those who; of those who (مِنْ + مَنْ)'] },
  { w: 'قَطّ', p: 'adverb', g: ['never (until now); ever'] },
  { w: 'مُسِنّ', p: 'adjective', g: ['elderly'], root: 'س ن ن', forms: { fem: 'مُسِنَّة', plural: 'مُسِنُّون' }, stems: ['Fمُسِنَّة'] },
  { w: 'خَانَة', p: 'noun', g: ['box (on a form); slot; column'] },
  { w: 'قُفْل', p: 'noun', g: ['lock; padlock'], root: 'ق ف ل', forms: { plural: 'أَقْفَال' }, stems: ['Lأَقْفَال'] },
  { w: 'مُتَجَاوِر', p: 'adjective', g: ['adjoining; neighbouring'], root: 'ج و ر', forms: { fem: 'مُتَجَاوِرَة' }, stems: ['Fمُتَجَاوِرَة'] },
  { w: 'أَشْبَهَ', p: 'verb', g: ['to resemble; to look like'], root: 'ش ب ه', stems: ['Pأَشْبَه', 'Iشْبِه'] },
  { w: 'تَنَاسَى', p: 'verb', g: ['to choose to forget; to put out of one\'s mind'], root: 'ن س ي', stems: ['Pتَنَاسَى', 'Iتَنَاسَى'] },
  { w: 'آمَنَ', p: 'verb', g: ['to believe (in)'], root: 'ء م ن', stems: ['Pآمَن', 'Iؤْمِن', 'Mآمِن'] },
  { w: 'دُكْتُور', p: 'noun', g: ['doctor'], forms: { plural: 'دَكَاتِرَة' }, stems: ['Lدَكَاتِرَة'] },
  { w: 'بِئْسَ', p: 'verb', g: ['what a bad …; how wretched is …'], stems: ['Pبِئْس'] },
  { w: 'سِبَاحَة', p: 'noun', g: ['swimming'], root: 'س ب ح' },
  { w: 'هٰذِهِ', p: 'pronoun', g: ['this (feminine); these (of things)'] },
  { w: 'تِلْكَ', p: 'pronoun', g: ['that (feminine); those (of things)'] },
  { w: 'هٰؤُلَاءِ', p: 'pronoun', g: ['these (people)'] },
  { w: 'أُولٰئِكَ', p: 'pronoun', g: ['those (people)'] },
  { w: 'هٰذَانِ', p: 'pronoun', g: ['these two (masculine)'], stems: ['X0:هٰذَيْنِ'] },
  { w: 'هَاتَانِ', p: 'pronoun', g: ['these two (feminine)'], stems: ['X0:هَاتَيْنِ'] },
  { w: 'الَّذِي', p: 'pronoun', g: ['who; which; that (masculine)'] },
  { w: 'الَّتِي', p: 'pronoun', g: ['who; which; that (feminine)'] },
  { w: 'الَّذِينَ', p: 'pronoun', g: ['who; those who (plural)'] },
  { w: 'اللَّوَاتِي', p: 'pronoun', g: ['who; those who (feminine plural)'] },
  { w: 'قَبْلَ', p: 'preposition', g: ['before; ago'] },
  { w: 'الْعَرَبِيَّة', p: 'name', g: ['Arabic (the language)'], root: 'ع ر ب' },
  { w: 'الْإِنْجْلِيزِيَّة', p: 'name', g: ['English (the language)'] },
  { w: 'أَرُزّ', p: 'noun', g: ['rice'], g1: 'm' },
  { w: 'تُفَّاحَة', p: 'noun', g: ['an apple'], root: 'ت ف ح', forms: { plural: 'تُفَّاح' }, stems: ['Lتُفَّاح'], g1: 'f' },
  { w: 'خُضَار', p: 'noun', g: ['vegetables; greens'], root: 'خ ض ر', g1: 'm' },
  { w: 'مَلَابِس', p: 'noun', g: ['clothes'], root: 'ل ب س', g1: 'm' },
  { w: 'مُغْلَق', p: 'adjective', g: ['closed; shut'], root: 'غ ل ق', forms: { fem: 'مُغْلَقَة' } },
  { w: 'اللّٰه', p: 'name', g: ['God; Allah'], root: 'أ ل ه', stems: ['X0:لِلّٰه'] },
  { w: 'لِـ', p: 'preposition', g: ['to; for; belonging to'] },
  { w: 'الْآنَ', p: 'adverb', g: ['now'] },
  { w: 'أَمْسِ', p: 'adverb', g: ['yesterday'] },
  { w: 'قَبْلَ', p: 'preposition', g: ['before; ago'] },
  { w: 'مَنْ', p: 'pronoun', g: ['who; whoever'] },
  { w: 'أَحَد', p: 'noun', g: ['one; someone, anyone'], root: 'ء ح د', stems: ['Fإِحْدَى'] },
  { w: 'أَلَا', p: 'particle', g: ['not…? (a question with “not”)'] },
  { w: 'أَلَيْسَ', p: 'verb', g: ['isn’t it…? aren’t you…?'] },
];

// Spellings in Wiktionary that the app writes another way.
export const RENAME = {
  'عُمُر|noun': 'عُمْر', 'أُغْنِيَّة|noun': 'أُغْنِيَة', 'الْجُمُعَة|name': 'الْجُمْعَة', 'جاهِز|adjective': 'جَاهِز', 'الاِثْنَيْن|name': 'الِاثْنَيْن',
  'اَلَّذِي|pronoun': 'الَّذِي', 'السَّبْت|noun': 'السَّبْت',
};

// Whole forms no rule reaches: prepositions that double their ن before ي and نا.
export const FORMS = {
  'مِنْ|preposition': [['مِنِّي', 'me'], ['مِنَّا', 'us']],
  'عَنْ|preposition': [['عَنِّي', 'me'], ['عَنَّا', 'us']],
  'إِنَّ|particle': [['إِنِّي', 'I'], ['إِنَّا', 'we']],
  'إِلَى|preposition': [['إِلَيَّ', 'me'], ['إِلَيْكَ', 'you'], ['إِلَيْهِ', 'him / it'], ['إِلَيْهَا', 'her / it'], ['إِلَيْنَا', 'us'], ['إِلَيْهِمْ', 'them'], ['إِلَيْكُمْ', 'you (pl.)']],
  'عَلَى|preposition': [['عَلَيَّ', 'me'], ['عَلَيْكَ', 'you'], ['عَلَيْهِ', 'him / it'], ['عَلَيْهَا', 'her / it'], ['عَلَيْنَا', 'us'], ['عَلَيْهِمْ', 'them'], ['عَلَيْكُمْ', 'you (pl.)']],
  'لَدَى|preposition': [['لَدَيَّ', 'me'], ['لَدَيْكَ', 'you'], ['لَدَيْهِ', 'him / it'], ['لَدَيْهَا', 'her / it'], ['لَدَيْنَا', 'us'], ['لَدَيْهِمْ', 'them'], ['لَدَيْكُمْ', 'you (pl.)']],
  'لِـ|preposition': [['لِي', 'me'], ['لَكَ', 'you'], ['لَكِ', 'you (f.)'], ['لَهُ', 'him / it'], ['لَهَا', 'her / it'], ['لَنَا', 'us'], ['لَهُمْ', 'them'], ['لَكُمْ', 'you (pl.)']],
};

// Out: abbreviations, letters, vulgar or plainly wrong entries that a common
// spelling would otherwise lead to.
export const DROP = ['أَعْرَف|adjective', 'ذِي|pronoun', 'ذِي|determiner'];

// Rare words that happen to be spelled like very common ones. Counting
// spellings cannot tell them apart; this can.
const RARE = ['مَنَّ', 'آنَ', 'لَانَ', 'أَنَّى', 'لَاكَ', 'أَلَّ', 'لَيَّنَ', 'حَبَا', 'حَبَّ', 'مُرّ', 'جَبَّ', 'دَانَ', 'مَانَ', 'فَقَّطَ', 'بَانَ', 'وَجَنَ', 'وَدَى', 'مَنّ', 'لَمَّ',
  'كَمّ', 'كَمَّ', 'كِمّ', 'رَجِل', 'رَجِلَ', 'بَالَ', 'لَامَ', 'هَا', 'نَعَمَ', 'نَعُمَ', 'نَعَّمَ', 'نَعَم', 'أَنَّ|verb', 'عَلَّ', 'قَلَّ', 'قَلَى', 'قَلَا', 'أَلَذّ', 'أَلَدّ', 'لَهَا', 'لَهَى', 'هَمَّ|verb', 'عَلَا',
  'كَلَّ', 'أَيَّ', 'مَعَّ', 'أَبَى', 'فِيل|x', 'أَثْنَى', 'هَنَا', 'ذَاتَ', 'حَدَّ', 'عَدَّ', 'حَلَّ', 'حَقَّ', 'شَكَّلَ', 'سِنّ', 'يَمّ', 'قَدَّ', 'فَعَّلَ', 'أَفَادَ', 'كَانَّ', 'لَبَّى', 'كُنَّ', 'أَمَّ', 'أُمّ|x', 'أَبّ', 'سَأَلَ|x', 'بَيَّتَ', 'بَاتَ', 'لَمَا', 'أَلَمَ',
  'فَهَّمَ', 'عَرَّفَ', 'كَتَّبَ', 'ذَهَّبَ', 'قَرَأَ|x', 'خَرَّجَ', 'دَخَّلَ', 'وَقَّفَ', 'شَرَّبَ', 'نَوَّمَ', 'حَبِنَ', 'وَحَّدَ', 'بَنَّ', 'رَأَّى', 'عَنَّ', 'مَعَنَ', 'ثَمَّ', 'ثُمَّ|x', 'لِبْن', 'قُدّ', 'غَرَّ', 'أَذَّنَ', 'جَدَّ', 'مِلْك', 'هَيَّ', 'مَيَّ'];
export const BOOST = Object.fromEntries(RARE.filter((x) => !x.endsWith('|x')).map((x) => [x, -18]));
Object.assign(BOOST, { 'آه|interjection': 60, 'سَلَامَة': 40, 'أَكْثَرَ|adverb': 45, 'مَوْجَة': 40, 'بَشَر': 30, 'فَكَّكَ': 30, 'وَدَعَ': 20, 'هَيَّا': 35, 'هَلَّا': 35, 'سَامِي': 50, 'كَمَا': 45, 'مَارِي': 40, 'أَغْرَى': 25, 'عَار': 15, 'طَرِيق': 6, 'أَمَّا|conjunction': 45, 'دَرَى': 14, 'طَوَى': 10, 'قَاعَة': 10, 'أَحَبَّ': 10, 'كَتَبَ': 5, 'قَالَ': 6, 'أَنَّ|conjunction': 6, 'الْآنَ': 25, 'أَحَد': 10, 'رَجُل': 8 });

// Verbs Wiktionary has no table for, conjugated after one of the same shape:
// [model, the model's root letters, this verb's]. None of the letters swapped
// may occur in a prefix or an ending, or those would change too.
export const LIKE = {
  'تَدَرَّبَ': ['تَجَوَّلَ', 'جول', 'درب'], 'تَعَوَّدَ': ['تَكَلَّمَ', 'كلم', 'عود'], 'جَنَّدَ': ['صَدَّقَ', 'صدق', 'جند'], 'وَطَّدَ': ['صَدَّقَ', 'صدق', 'وطد'],
  'اِحْتَدَمَ': ['اِحْتَرَقَ', 'رق', 'دم'], 'اِشْتَبَهَ': ['اِحْتَرَقَ', 'حرق', 'شبه'], 'تَضَافَرَ': ['تَبَادَلَ', 'بدل', 'ضفر'], 'كَمَنَ': ['دَخَلَ', 'دخل', 'كمن'],
  'أَدْلَى': ['أَعْطَى', 'عط', 'دل'],
};

// Root and plural for taught words Wiktionary does not carry.
export const MORE = `
مُمَرِّضَة|م ر ض|مُمَرِّضَات
جِيرَان|ج و ر|
مَخْبَز|خ ب ز|مَخَابِز
حُدُود|ح د د|
كَعْكَة||كَعْكَات
قَوَاعِد|ق ع د|
شَمْعَة|ش م ع|شُمُوع
بَهَارَات||
تَدَرَّبَ|د ر ب|
تَعَوَّدَ|ع و د|
مُهَذَّب|ه ذ ب|
مُحْتَاج|ح و ج|
مُحْرَج|ح ر ج|
غَالِبًا|غ ل ب|
مُفَاوَضَات|ف و ض|
مُخَدِّرَات|خ د ر|
إِضْرَاب|ض ر ب|إِضْرَابَات
صَادِرَات|ص د ر|
وَارِدَات|و ر د|
مَوَارِد|و ر د|
أَحْيَاء|ح ي ي|
نَفْسِيّ|ن ف س|
تَسَامُح|س م ح|
تَضْحِيَة|ض ح ي|تَضْحِيَات
مُؤَكَّد|ء ك د|
مُتَكَرِّر|ك ر ر|
مُتَطَوِّر|ط و ر|
أَثَرِيّ|ء ث ر|
جَمَاعِيّ|ج م ع|
مُعَاق|ع و ق|
مُتَفَائِل|ف ء ل|
مُتَشَائِم|ش ء م|
مُحْبَط|ح ب ط|
مُحَاصَر|ح ص ر|
مُؤَهَّل|ء ه ل|
مُلْتَزِم|ل ز م|
مُلْفِت|ل ف ت|
جَذْرِيّ|ج ذ ر|
شَامِل|ش م ل|
أَدْلَى|د ل و|
اِحْتَدَمَ|ح د م|
اِشْتَبَهَ|ش ب ه|
تَضَافَرَ|ض ف ر|
جَنَّدَ|ج ن د|
كَمَنَ|ك م ن|
هَيْمَنَ|ه ي م ن|
وَطَّدَ|و ط د|
اِزْدِوَاجِيَّة|ز و ج|
عَوَاقِب|ع ق ب|
تَدَاعِيَات|د ع و|
جُذُور|ج ذ ر|
حَدَاثَة|ح د ث|
عَوْلَمَة|ع ل م|
حَصَانَة|ح ص ن|
عُقُوبَات|ع ق ب|
تَعْذِيب|ع ذ ب|
تَجْنِيد|ج ن د|
مُسَاءَلَة|س ء ل|
خَصْخَصَة|خ ص ص|
مُنَاقَصَة|ن ق ص|مُنَاقَصَات
اِنْبِعَاثَات|ب ع ث|
طَفْرَة|ط ف ر|طَفَرَات
أَعْرَاض|ع ر ض|
سَرْد|س ر د|
حَبْكَة|ح ب ك|
مُفْرَدَات|ف ر د|
وَحْشَة|و ح ش|
مَهَانَة|ه و ن|
أَطْلَال|ط ل ل|
حَتْمِيّ|ح ت م|
مُلْتَبِس|ل ب س|
مُتَمَاسِك|م س ك|
مُتَرَابِط|ر ب ط|
مَنْهَجِيّ|ن ه ج|
جَدَلِيّ|ج د ل|
فَتَّاك|ف ت ك|
فَادِح|ف د ح|
مُتَحَفِّظ|ح ف ظ|
مَاكِر|م ك ر|
عَبُوس|ع ب س|
كَئِيب|ك ء ب|
يَائِس|ي ء س|
مَذْهُول|ذ ه ل|
لَاحِقًا|ل ح ق|
مُؤَخَّرًا|ء خ ر|
`.trim().split('\n').map((l) => { const [w, root, pl] = l.split('|'); return { w, root, pl }; });

// Roots the dictionary has wrong or that would mislead a learner ('' = none).
export const ROOTS = {
  'زَبُون': '', 'حَمَى': 'ح م ي', 'زَادَ': 'ز ي د', 'هُوِيَّة': '', 'اِتَّهَمَ': 'و ه م', 'سُلَحْفَاة': '', 'عَلَى الْأَقَلّ': '', 'حُقُوقُ الْإِنْسَان': '', 'جَوَازُ سَفَر': '',
  'مَادَّة': 'م د د', 'خَلِيَّة': '', 'أَنْ': '', 'صَارُوخ': '', 'إِنْسَان': 'ء ن س', 'حِوَار': 'ح و ر', 'لُبْنَان': '', 'لُبْنَانِيّ': '', 'خَرُوف': '', 'عَجُوز': 'ع ج ز',
};

// Stems added to words that are there already.
export const STEMS = {
  'طَابَق|noun': ['X0:طَابِق'],
  'مُتَجَاوِر|adjective': ['X0:مُتَجَاوِرَتَيْنِ', 'X0:مُتَجَاوِرَيْنِ'],
  'الْإِنْجْلِيزِيَّة|name': ['X0:الْإِنْجِلِيزِيَّة', 'X0:إِنْجِلِيزِيَّة'],
  'رَبَطَ|verb': ['Iرْبِط'], 'سِينَمَا|noun': ['X0:سِينِمَا'],
  'لٰكِنْ|conjunction': ['X0:لٰكِنَّ'],
  'عَيْن|noun': ['X0:عَيْنَا', 'X0:عَيْنَاي'], 'وُلِدَ|verb': ['Pوُلِد', 'Iولَد'], 'شُفِيَ|verb': ['Pشُفِي', 'Iشْفَى'], 'اِضْطُرَّ|verb': ['Pاُضْطُرّ', 'Pاُضْطُرِر', 'Iضْطَرّ'],
  'خَطَفَ|verb': ['Pخَطَف', 'Iخْطَف', 'Iخْطِف'], 'هَيْمَنَ|verb': ['Pهَيْمَن', 'Iهَيْمِن'],
  ...Object.fromEntries(['عِشْر', 'ثَلَاث', 'أَرْبَع', 'خَمْس', 'سِتّ', 'سَبْع'].map((x) => [`${x}ُونَ|numeral`, [`X0:${x}ِينَ`]])),
  'ثَمَانُون|numeral': ['X0:ثَمَانِين'], 'تِسْعُون|numeral': ['X0:تِسْعِين'],
  'أَب|noun': ['X0:أَبِي', 'X0:أَبَا', 'X0:أَبُو'], 'أَخ|noun': ['X0:أَخِي', 'X0:أَخَا', 'X0:أَخُو'],
  'الْجُمْعَة|name': ['X0:جُمْعَة'], 'إِلَى|preposition': ['X0:إِلَيَّ'], 'عَلَى|preposition': ['X0:عَلَيَّ'], 'لَدَى|preposition': ['X0:لَدَيَّ'],
  'يَد|noun': ['X0:يَدَاي', 'X0:يَدَيَّ', 'X0:يَدَا', 'Lأَيْدِي', 'Lأَيْدٍ'], 'مَوْعِد|noun': ['Lمَوَاعِيد'], 'كُلّ|noun': [],
};
