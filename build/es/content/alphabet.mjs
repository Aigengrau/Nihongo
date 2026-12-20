// The stage before A1. The letters are familiar; what they say is not always.
// what is written, what it sounds like, name, Spanish name, how to say it, note, words [w, English], mixed up with, what to say
const L = (iso, r, name, nameEs, how, note, x, confuse = [], say = '', more = {}) => ({ iso, r, name, nameEs, how, note, x, confuse, say, ...more });
const twin = { noQuiz: 1 };          // sounds like another one here, so “which is this sound?” has two answers

export const ROWS = [
  ['letter', 'Five vowels, five sounds', 'One sound each, always, short and clean. English vowels glide (“no” ends in a little w); Spanish ones stop where they start.', [
    L('a', 'ah', 'a', 'a', 'As in “father”, but shorter.', 'Never the a of “cat” or “cake”.', [['casa', 'house'], ['mañana', 'tomorrow; morning']], ['e', 'o'], 'casa'),
    L('e', 'eh', 'e', 'e', 'As in “met”.', 'It is never silent: “nombre” ends in a clear eh.', [['mesa', 'table'], ['leche', 'milk']], ['a', 'i'], 'mesa'),
    L('i', 'ee', 'i', 'i', 'As in “see”, but shorter.', 'Never the i of “bit”.', [['libro', 'book'], ['sí', 'yes']], ['e', 'y'], 'libro'),
    L('o', 'oh', 'o', 'o', 'As in “more”, with no w at the end.', '', [['poco', 'little; not much'], ['ojo', 'eye']], ['u', 'a'], 'poco'),
    L('u', 'oo', 'u', 'u', 'As in “moon”, but shorter.', 'Never the “yoo” of “university”.', [['luna', 'moon'], ['mucho', 'much; a lot']], ['o', 'ue'], 'luna'),
  ]],
  ['letter', 'Letters that fool English readers', 'The letter is the same, the sound is not.', [
    L('h', 'silent', 'h', 'hache', 'Nothing at all.', '“Hola” starts with an o.', [['hola', 'hello'], ['hijo', 'son']], ['j', 'ch'], 'hola'),
    L('j', 'a strong h', 'j', 'jota', 'An h from the back of the mouth: in most of Spain close to the ch of “loch”, in the Caribbean a soft English h.', 'Never the j of “jam”.', [['jugar', 'to play'], ['trabajo', 'work']], ['h', 'll', 'ge · gi'], 'trabajo'),
    L('ñ', 'ny', 'ñ', 'eñe', 'As in “canyon”.', 'A letter of its own, not an n with a decoration: “año” is a year, “ano” is an anus.', [['niño', 'child'], ['año', 'year']], ['ll'], 'niño'),
    L('b', 'b (soft between vowels)', 'b', 'be', 'After a pause or an m, like English b. Between vowels the lips only come close.', 'B and v are one and the same sound.', [['bueno', 'good'], ['saber', 'to know']], ['d'], 'bueno'),
    L('v', 'b (soft between vowels)', 'v', 'uve · ve', 'Exactly like b.', 'No teeth on the lip. People ask “con be o con uve?” because they cannot hear it either.', [['vino', 'wine'], ['vaca', 'cow']], [], 'vino', twin),
    L('d', 'd (like “this” between vowels)', 'd', 'de', 'Tongue on the teeth. Between vowels it melts into the th of “this”.', '“Nada” sounds close to “natha”.', [['nada', 'nothing'], ['dos', 'two']], ['b', 'r'], 'nada'),
    L('r', 'one tap', 'r', 'ere', 'One quick tap of the tongue, like the tt in American “water”.', 'At the start of a word it is rolled, like rr.', [['pero', 'but'], ['caro', 'expensive']], ['rr', 'd'], 'pero'),
    L('z', 's (“th” in Spain)', 'z', 'zeta', 'In Latin America a plain s. In most of Spain the th of “think”.', 'Never the buzzing z of “zoo”.', [['zapato', 'shoe'], ['feliz', 'happy']], ['ch', 'x'], 'zapato'),
    L('x', 'ks', 'x', 'equis', 'As in “taxi”.', 'In México and Oaxaca it is said like j: ME-ji-co.', [['taxi', 'taxi'], ['examen', 'exam']], ['z'], 'taxi'),
    L('y', 'y', 'y', 'ye · i griega', 'As in “yes”, often a little stronger. In Buenos Aires: “sh”.', 'Alone it is the word “and”, said ee.', [['yo', 'I'], ['ayer', 'yesterday']], ['ll', 'ñ'], 'yo'),
  ]],
  ['pair', 'Two letters, one sound', '', [
    L('ll', 'y', 'double l', 'doble ele', 'For most speakers the same as y: “calle” is CA-ye.', 'In Buenos Aires: “sh”. Never an l.', [['calle', 'street'], ['llave', 'key']], ['ñ'], 'calle', twin),
    L('rr', 'a long roll', 'double r', 'doble erre', 'The tongue flutters two or three times.', '“Pero” is but, “perro” is dog.', [['perro', 'dog'], ['tierra', 'earth']], ['r'], 'perro'),
    L('ch', 'ch', 'ch', 'che', 'As in “church”.', '', [['noche', 'night'], ['leche', 'milk']], ['h', 'que · qui'], 'noche'),
    L('que · qui', 'keh · kee', 'qu', 'cu', 'A plain k: the u is not said.', 'Only ever before e and i.', [['queso', 'cheese'], ['aquí', 'here']], ['ce · ci', 'cu'], 'queso'),
    L('cu', 'kw (before a vowel)', 'cu', 'ce, u', 'As in “quick”.', 'This is how Spanish writes the sound of English qu.', [['cuatro', 'four'], ['cuando', 'when']], ['que · qui'], 'cuatro'),
  ]],
  ['pair', 'C and g change with the next letter', 'Hard before a, o, u. Soft before e and i. The same rule explains spellings such as busco → busqué and pagar → pagué.', [
    L('ca · co', 'kah · koh', 'hard c', 'ce', 'Like k.', '', [['casa', 'house'], ['comer', 'to eat']], ['ce · ci', 'ga · go'], 'comer'),
    L('ce · ci', 'seh · see (“th” in Spain)', 'soft c', 'ce', 'Like s; in most of Spain like th in “think”.', 'The same sound as z.', [['cena', 'dinner'], ['cinco', 'five']], ['ca · co', 'que · qui'], 'cinco'),
    L('ga · go', 'gah · goh', 'hard g', 'ge', 'As in “go”.', '', [['gato', 'cat'], ['agua', 'water']], ['ge · gi', 'ca · co'], 'gato'),
    L('ge · gi', 'heh · hee (strong h)', 'soft g', 'ge', 'Exactly the sound of j.', 'Never the g of “gem”.', [['gente', 'people'], ['página', 'page']], ['ga · go', 'gue · gui'], 'gente'),
    L('gue · gui', 'geh · ghee', 'silent u', 'ge, u', 'A hard g: the u only protects it.', '', [['guerra', 'war'], ['seguir', 'to follow']], ['ge · gi', 'güe · güi'], 'seguir'),
    L('güe · güi', 'gweh · gwee', 'two dots', 'diéresis', 'The two dots bring the u back.', 'Rare, and always written.', [['vergüenza', 'shame'], ['bilingüe', 'bilingual']], ['gue · gui'], 'vergüenza'),
  ]],
  ['pair', 'Two vowels in one beat', 'I and u lean on the vowel beside them and the two are said in one breath. An accent on the i or u pulls them apart: día is two beats, DÍ-a.', [
    L('ai · ay', 'eye', 'ai', 'a, i', 'As in “eye”.', '', [['hay', 'there is'], ['aire', 'air']], ['ei · ey', 'au'], 'aire'),
    L('ei · ey', 'ay', 'ei', 'e, i', 'As in “day”.', '', [['seis', 'six'], ['rey', 'king']], ['ai · ay', 'ie'], 'seis'),
    L('oi · oy', 'oy', 'oi', 'o, i', 'As in “boy”.', '', [['hoy', 'today'], ['soy', 'I am']], ['ai · ay'], 'hoy'),
    L('au', 'ow', 'au', 'a, u', 'As in “now”.', '', [['autobús', 'bus'], ['causa', 'cause']], ['ai · ay', 'eu'], 'causa'),
    L('eu', 'eh-oo, in one breath', 'eu', 'e, u', 'No English word has it: eh and oo, quickly.', '', [['Europa', 'Europe'], ['euro', 'euro']], ['au', 'ue'], 'Europa'),
    L('ie', 'yeh', 'ie', 'i, e', 'As in “yes”.', 'Verbs love it: querer → quiero.', [['bien', 'well'], ['tiempo', 'time; weather']], ['ue', 'ei · ey'], 'tiempo'),
    L('ue', 'weh', 'ue', 'u, e', 'As in “wet”.', 'Verbs love this one too: poder → puedo.', [['bueno', 'good'], ['puerta', 'door']], ['ie', 'eu'], 'puerta'),
    L('ia · ío', 'two kinds', 'ia, ío', 'hiato', 'Without an accent one beat, with an accent two: “historia” ends in -ria, “frío” in -í-o.', 'The accent mark is telling you to slow down.', [['frío', 'cold'], ['familia', 'family']], [], 'frío', twin),
  ]],
  ['beat', 'Which beat is loud?', 'Every word of two beats or more has one loud beat, and the spelling tells you which. Ends in a vowel, n or s: the last but one. Ends in anything else: the last. An accent mark overrules both.', [
    L('mesa', 'ME-sa', 'ends in a vowel', 'llana', 'Last but one.', 'The commonest pattern by far.', [['mesa', 'table'], ['hablan', 'they speak']], ['papá'], 'mesa'),
    L('hotel', 'o-TEL', 'ends in a consonant', 'aguda', 'The last one.', 'Every infinitive is like this: ha-BLAR, co-MER, vi-VIR.', [['hotel', 'hotel'], ['ciudad', 'city']], ['mesa'], 'hotel'),
    L('lunes', 'LU-nes', 'ends in -s', 'llana', 'N and s do not count as consonants here, or the plural would move the beat.', '', [['lunes', 'Monday'], ['joven', 'young']], ['jamás'], 'lunes'),
    L('jamás', 'ja-MAS', 'accent on the end', 'aguda', 'The mark says: not the rule, here.', '', [['jamás', 'never'], ['inglés', 'English']], ['lunes'], 'jamás'),
    L('árbol', 'AR-bol', 'accent pulls it back', 'llana', 'By the rule it would be ar-BOL; the mark says no.', '', [['árbol', 'tree'], ['fácil', 'easy']], ['hotel'], 'árbol'),
    L('médico', 'ME-di-co', 'third from the end', 'esdrújula', 'Third from the end always has its accent written.', '', [['médico', 'doctor'], ['teléfono', 'telephone']], ['mesa'], 'médico'),
  ]],
  ['beat', 'The accent changes the word', 'Same letters, another beat, another word.', [
    L('papa', 'PA-pa', 'potato; pope', 'llana', 'Loud at the start.', 'Potato in Latin America, pope everywhere.', [['papa', 'potato']], ['papá'], 'papa'),
    L('papá', 'pa-PA', 'dad', 'aguda', 'Loud at the end.', '', [['papá', 'dad']], ['papa'], 'papá'),
    L('hablo', 'A-blo', 'I speak', 'llana', '', 'Past tense and present often differ in nothing else.', [['hablo', 'I speak']], ['habló'], 'hablo'),
    L('habló', 'a-BLO', 'he, she spoke', 'aguda', '', '', [['habló', 'he, she spoke']], ['hablo'], 'habló'),
    L('esta', 'ES-ta', 'this', 'llana', '', '', [['esta', 'this']], ['está'], 'esta'),
    L('está', 'es-TA', 'is', 'aguda', '', '', [['está', 'is']], ['esta'], 'está'),
  ]],
  ['mark', 'Small marks', 'One-beat words carry an accent only to tell two words apart. The sound is the same.', [
    L('tú · tu', 'you · your', 'tú, tu', 'tilde diacrítica', 'Tú is you, tu is your.', 'Other pairs: él he / el the · sí yes / si if · sé I know / se himself · más more / mas but.', [['tú', 'you'], ['tu', 'your']], [], 'tú', twin),
    L('qué · que', 'what? · that', 'qué, que', 'tilde diacrítica', 'Question words carry the accent, also inside a sentence: No sé qué quiere.', 'The same goes for cómo, cuándo, dónde, quién, cuál, cuánto.', [['qué', 'what'], ['que', 'that']], [], 'qué', twin),
    L('¿ ?', 'question', 'question marks', 'signos de interrogación', 'A question opens with an upside-down mark, so you know from the first word how to say it.', 'It stands where the question starts, not always where the sentence does: Y tú, ¿qué quieres?', [['cómo', 'how']], [], '¿Cómo estás?', twin),
    L('¡ !', 'exclamation', 'exclamation marks', 'signos de exclamación', 'The same for exclamations.', '', [['hola', 'hello']], [], '¡Hola!', twin),
  ]],
];
