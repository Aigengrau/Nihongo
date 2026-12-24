// Where Wiktionary's German needs a hand. Keys are `word|part of speech`.

const c = (w, g) => ({ w, p: 'contraction', g: [g] });
/** Entries it lacks, or files under another part of speech. */
const ONES = ['ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun'];
const TENS = [['zwanzig', 'twenty'], ['dreißig', 'thirty'], ['vierzig', 'forty'], ['fünfzig', 'fifty'], ['sechzig', 'sixty'], ['siebzig', 'seventy'], ['achtzig', 'eighty'], ['neunzig', 'ninety']];
const UNITS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
export const EXTRA = [
  ...TENS.flatMap(([t, e]) => ONES.map((o, i) => ({ w: `${o}und${t}`, p: 'numeral', g: [`${e}-${UNITS[i]}`] }))),
  c('im', 'in the (in + dem)'), c('am', 'on the; at the (an + dem); the most … (am besten)'), c('zum', 'to the; for (zu + dem)'), c('zur', 'to the (zu + der)'), c('beim', 'at the; while …-ing (bei + dem)'), c('vom', 'from the; of the (von + dem)'),
  c('ins', 'into the (in + das)'), c('ans', 'to the; onto the (an + das)'), c('aufs', 'onto the (auf + das)'), c('fürs', 'for the (für + das)'), c('ums', 'around the; about the (um + das)'), c('durchs', 'through the (durch + das)'), c('übers', 'over the; about the (über + das)'),
  { w: 'zu', p: 'particle', g: ['to (before a verb: zu lesen, to read)'] }, { w: 'zu', p: 'adverb', g: ['too (zu groß: too big)', 'closed; shut'] },
  { w: 'sich', p: 'pronoun', g: ['oneself; himself, herself, itself, themselves, yourself; each other'] },
  { w: 'der', p: 'pronoun', g: ['who; which; that (one); he'] }, { w: 'die', p: 'pronoun', g: ['who; which; that (one); she, they'] }, { w: 'das', p: 'pronoun', g: ['that; this; which'] },
  { w: 'dessen', p: 'pronoun', g: ['whose (after der, das)'] }, { w: 'deren', p: 'pronoun', g: ['whose (after die)'] }, { w: 'denen', p: 'pronoun', g: ['whom; which; them'] },
  { w: 'ihr', p: 'determiner', g: ['her; their'] }, { w: 'Dr', p: 'noun', gen: 'm', g: ['Dr (Doktor)'] }, { w: 'km', p: 'noun', gen: 'm', g: ['kilometres'] }, { w: 'cm', p: 'noun', gen: 'm', g: ['centimetres'] },
  { w: 'usw', p: 'adverb', g: ['etc.; and so on (und so weiter)'] }, { w: 'KI', p: 'noun', gen: 'f', g: ['AI; artificial intelligence (Künstliche Intelligenz)'] }, { w: 'nen', p: 'determiner', g: ['a (short for einen)'] }, { w: 'ne', p: 'determiner', g: ['a (short for eine)'] }, { w: 'nem', p: 'determiner', g: ['a (short for einem)'] }, { w: 'ner', p: 'determiner', g: ['a (short for einer)'] }, { w: 'n', p: 'determiner', g: ['a (short for ein)'] }, { w: 'ne', p: 'interjection', g: ['right?; no'] },
  { w: 'WG', p: 'noun', gen: 'f', g: ['shared flat (Wohngemeinschaft)'] }, { w: 'DDR', p: 'noun', gen: 'f', g: ['East Germany, the GDR (Deutsche Demokratische Republik)'] }, { w: 'ICE', p: 'noun', gen: 'm', g: ['high-speed train (Intercity-Express)'] },
  { w: 'Gadget', p: 'noun', gen: 'n', pl: 'Gadgets', g: ['gadget'] }, { w: 'Boarding', p: 'noun', gen: 'n', g: ['boarding (of a plane)'] }, { w: 'perplex', p: 'adjective', g: ['baffled; taken aback'] }, { w: 'glückselig', p: 'adjective', g: ['blissful; blissfully happy'] }, { w: 'nonstop', p: 'adverb', g: ['non-stop'] }, { w: 'unplugged', p: 'adjective', g: ['unplugged; offline'] },
  { w: 'Restgeld', p: 'noun', gen: 'n', g: ['change (money left over after paying)'] }, { w: 'befreundet', p: 'adjective', g: ['friends (with someone)'] }, { w: 'Trenddokument', p: 'noun', gen: 'n', pl: 'Trenddokumente', g: ['document that is in fashion'] },
  { w: 'Designerin', p: 'noun', gen: 'f', g: ['designer (a woman)'] }, { w: 'Vorzeigeprojekt', p: 'noun', gen: 'n', g: ['showcase project'] }, { w: 'Mietschulden', p: 'noun', gen: 'p', g: ['rent debts; rent owed'] }, { w: 'Mietschuldenfreiheitsbescheinigung', p: 'noun', gen: 'f', g: ['certificate that a tenant owes no rent'] },
  { w: 'Malediven', p: 'name', g: ['the Maldives'] }, { w: 'Kapverden', p: 'name', g: ['Cape Verde'] }, { w: 'Oman', p: 'name', g: ['Oman'] }, { w: 'USA', p: 'name', g: ['the USA'] }, { w: 'Bayern', p: 'name', g: ['Bavaria'] }, { w: 'Hessen', p: 'name', g: ['Hesse'] },
  { w: 'Dreißigjähriger', p: 'noun', gen: 'm', g: ['thirty-year-old'] }, { w: 'Hirnscan', p: 'noun', gen: 'm', pl: 'Hirnscans', g: ['brain scan'] }, { w: 'Scrollen', p: 'noun', gen: 'n', g: ['scrolling'] }, { w: 'Reviewer', p: 'noun', gen: 'm', g: ['reviewer (of a scientific paper)'] }, { w: 'Papermills', p: 'noun', gen: 'p', g: ['paper mills: firms that sell fake studies'] },
  { w: 'herunterklappen', p: 'verb', g: ['to fold down'] }, { w: 'Hey', p: 'interjection', g: ['hey'] }, { w: 'LG', p: 'interjection', g: ['best wishes (liebe Grüße, at the end of a message)'] }, { w: 'Default', p: 'noun', gen: 'm', g: ['default'] }, { w: 'Network', p: 'noun', gen: 'n', g: ['network (English)'] }, { w: 'Fact', p: 'noun', gen: 'm', g: ['fact (English)'] },
  { w: 'okay', p: 'interjection', g: ['okay'] }, { w: 'ok', p: 'interjection', g: ['okay'] },
];

/** Wanted, however seldom the lists count them. */
export const KEEP = new Set(['aufhaben|verb', 'Velo|noun', 'Natel|noun', 'Paradeiser|noun', 'Erdapfel|noun', 'Semmel|noun', 'Schrippe|noun', 'Jause|noun']);

/** Points added to (or taken from) how common a word looks. */
export const BOOST = { 'Bayern|name': 45, 'Hessen|name': 45, 'Studie|noun': 25, 'eher|adverb': 45, 'halt|adverb': 38, 'gebraucht|adjective': 60, 'genügend|adjective': 25, 'vereinbar|adjective': 40, 'lost|adjective': 30, 'breiten|verb': -20 };

/** Set phrases Wiktionary lists and the course does not teach. */
export const PHRASE_KEEP = new Set(['zum Glück', 'zu viel', 'zu wenig', 'so viel', 'auf Deutsch', 'noch einmal', 'noch mal', 'und so weiter', 'im Voraus', 'nach und nach', 'ohne weiteres', 'auf keinen Fall', 'bis bald', 'bis dann', 'frohe Weihnachten', 'guten Rutsch', 'gute Besserung', 'gute Reise', 'schönen Tag noch', 'hin und wieder', 'von Zeit zu Zeit', 'mehr oder weniger', 'es war einmal', 'ach so']);

/** Entries that only get in the way: `word` or `word|part`. */
export const DROP = [
  ...'A B C D E F G H I J K L M N O P Q R S T U V W X Y Z'.split(' ').map((x) => `${x}|noun`), 'ä|noun', 'ö|noun', 'ü|noun', 'o|interjection', 'h|noun', 'Bisschen|noun', 'ein|adjective', 'Muss|noun', 'Soll|noun', 'Gros|noun', 'Mare|noun', 'frank|adjective', 'Rum|noun', 'Börsenmantel|noun', 'lass|adjective', 'passiert|verb', 'ihn|pronoun', 'Strass|noun', 'am|particle', 'na|adverb', 'Ach|noun', 'all|pronoun', 'dank|adjective', 'Haus|name', 'Lese|noun',
];

/** What a word should say when tapped. A list replaces every sense; a string goes in front. */
export const GLOSS = {};

/** Little words whose forms are listed by hand: [[form, what it is], …]. */
const L = (...x) => x.map((y) => y.split(':'));
export const LISTED = {
  'der|determiner': L('den:the: accusative; or plural after mit, von', 'dem:the: after mit, von, in …', 'des:of the'), 'die|determiner': [], 'das|determiner': [],
  'der|pronoun': L('den:whom, which', 'dem:whom, which'), 'die|pronoun': [], 'das|pronoun': [],
  'ich|pronoun': L('mich:me, myself', 'mir:me, to me'), 'du|pronoun': L('dich:you, yourself', 'dir:you, to you'), 'er|pronoun': L('ihn:him', 'ihm:him, to him'),
  'sie|pronoun': L('ihnen:them, to them'), 'Sie|pronoun': L('Ihnen:you, to you'), 'es|pronoun': [], 'wir|pronoun': L('uns:us, ourselves'), 'ihr|pronoun': L('euch:you all, yourselves'),
  'wer|pronoun': L('wen:whom', 'wem:to whom'), 'man|pronoun': L('einen:one', 'einem:one'), 'jemand|pronoun': L('jemanden:somebody', 'jemandem:to somebody'), 'niemand|pronoun': L('niemanden:nobody', 'niemandem:to nobody'),
  'derselbe|determiner': L('dieselbe:with die', 'dasselbe:with das', 'denselben:the same', 'demselben:the same', 'dieselben:plural', 'desselben:of the same', 'derselben:of the same'),
  'möchten|verb': L('möchte:I; he, she, it · would like', 'möchtest:you · would like', 'möchtet:you all · would like'),
  'was|pronoun': [], 'sein|determiner': [], 'ihr|determiner': [], 'mein|determiner': [], 'dein|determiner': [], 'ein|determiner': [], 'kein|determiner': [], 'Ihr|determiner': [], 'viel|determiner': L('viele:many', 'vielen:many', 'vieler:of many', 'vielem:much', 'vieles:many things'),
};
/** The stem the endings go on, where it is not the word itself. */
export const BASE = {
  'euer|determiner': 'eur', 'dieser|determiner': 'dies', 'jeder|determiner': 'jed', 'welcher|pronoun': 'welch', 'jener|determiner': 'jen', 'alle|determiner': 'all', 'beide|determiner': 'beid', 'einige|determiner': 'einig', 'mehrere|determiner': 'mehrer',
  'erste|adjective': 'erst', 'letzte|adjective': 'letzt', 'nächste|adjective': 'nächst', 'dritte|adjective': 'dritt', 'unser|determiner': 'unsr',
};
/** Gender or plural it does not give, or gives wrongly for what is taught: [gender, plural]. */
export const NOUN = {
  'Mittag|noun': ['m'],
  'Reifen|noun': ['m'],
  'Euro|noun': ['m'],
  'Fall|noun': ['m'],
  'Husten|noun': ['m'],
  'Hut|noun': ['m'],
  'Laden|noun': ['m'],
  'Liter|noun': ['m'],
  'Moment|noun': ['m'],
  'Reis|noun': ['m'],
  'Tee|noun': ['m'],
  'Keks|noun': ['m'],
  'Morgen|noun': ['m'],
  'Teil|noun': ['m'],
  'Monat|noun': ['m'],
  'Ort|noun': ['m'],
  'Koch|noun': ['m'],
  'Flur|noun': ['m'],
  'Kunde|noun': ['m'],
  'Mangel|noun': ['m'],
  'Stift|noun': ['m'],
  'Salat|noun': ['m'],
  'Lebensstandard|noun': ['m'],
  'Orange|noun': ['f'],
  'Post|noun': ['f'],
  'Steuer|noun': ['f'],
  'Alter|noun': ['n'],
  'Messer|noun': ['n'],
  'Schild|noun': ['n'],
  'Foto|noun': ['n'],
  'Plastik|noun': ['n'],
  'Medien|noun': ['p'],
  'Abgase|noun': ['p'],
  'Einbußen|noun': ['p'],
  'Schulden|noun': ['p'],
  'Kopfschmerzen|noun': ['p'],
  'Eltern|noun': ['p'],
  'Großeltern|noun': ['p'],
  'Geschwister|noun': ['p'],
  'Leute|noun': ['p'],
  'Ferien|noun': ['p'],
  'Möbel|noun': ['p'],
  'Pommes|noun': ['p'],
  'Kosten|noun': ['p'],
  'Menschenrechte|noun': ['p'],
  'Daten|noun': ['p'],
  'Band|noun': ['n', 'Bänder'],
  'See|noun': ['m', 'Seen'],
  'Gehalt|noun': ['n', 'Gehälter'],
  'Freundin|noun': ['f', 'Freundinnen'],
  'Kollegin|noun': ['f', 'Kolleginnen'],
  'Kundin|noun': ['f', 'Kundinnen'],
  'Deutsch|noun': ['n'],
  'Englisch|noun': ['n'],
  'Erkenntnis|noun': ['f', 'Erkenntnisse'],
};

/** How it is said, where neither the rules nor Wiktionary tell: cuts, and the loud beat counted from 0. */
export const SAID = {
  herausfinden: 'her-aus-fin-den 1', heraus: 'her-aus 1', hinaus: 'hin-aus 1', hierher: 'hier-her 1', vorhanden: 'vor-han-den 1', überheblich: 'ü-ber-heb-lich 2', daran: 'da-ran 1', seither: 'seit-her 1', hervorheben: 'her-vor-he-ben 1', durchaus: 'durch-aus 1', mithin: 'mit-hin 1', Mithilfe: 'Mit-hil-fe 1', mithilfe: 'mit-hil-fe 1', mitunter: 'mit-un-ter 1', Benzin: 'Ben-zin 1', egoistisch: 'e-go-is-tisch 2', anstatt: 'an-statt 1', gegenüber: 'ge-gen-ü-ber 2', Zusammenarbeit: 'Zu-sam-men-ar-beit 1', voraussetzen: 'vo-raus-set-zen 1', entstehen: 'ent-ste-hen 1', verringern: 'ver-rin-gern 1', Herausforderung: 'He-raus-for-de-rung 1', international: 'in-ter-na-ti-o-nal 4',
  Restaurant: 'Res-tau-rant 2', Adresse: '1', Orange: 'O-ran-ge 1', elektrisch: '1', Asyl: '1', Team: 'Team', Katastrophe: '2', Hypothese: '2', sozial: '2', Tourist: 'Tou-rist 1', Formular: '2', Abitur: '2', Apotheke: '2', Tablette: '1', Kompromiss: '2', Ticket: '0', infolge: '1', sofern: '1', auseinandersetzen: 'aus-ei-nan-der-set-zen 2', Auseinandersetzung: 'Aus-ei-nan-der-set-zung 2', hervorragend: '1', dadurch: '1', seitdem: '1', Übersetzung: 'Ü-ber-set-zung 2', Überschwemmung: 'Ü-ber-schwem-mung 2', Überraschung: 'Ü-ber-ra-schung 2', Zusammenhang: '1', Orientierung: '2', überzeugt: 'ü-ber-zeugt 2', Ingenieur: 'In-ge-nieur 2', Muse: '0', Tankstelle: 'Tank-stel-le', Geschmack: 'Ge-schmack 1', Gespräch: 'Ge-spräch 1', Verstand: 'Ver-stand 1', Verständnis: 'Ver-ständ-nis 1', verständlich: 'ver-ständ-lich 1', Bestandteil: 'Be-stand-teil 1', Fabrik: 'Fa-brik 1', Zeitgeist: '0', Mutter: '0', Wüste: 'Wüs-te', Orangen: '1', Freundin: '0', Museum: 'Mu-se-um 1', Demonstration: 'De-mons-tra-tion 3', geeignet: 'ge-eig-net 1', umstritten: 'um-strit-ten 1', bestimmt: 'be-stimmt 1', inzwischen: 'in-zwi-schen 1', selbstverständlich: 'selbst-ver-ständ-lich 0', geschlossen: 'ge-schlos-sen 1', Rezession: 'Re-zes-sion 2', Universität: 'U-ni-ver-si-tät 4', Übersetzer: '2',
  Instrument: 'In-stru-ment 2', beibringen: 'bei-brin-gen 0', beitragen: 'bei-tra-gen 0', irgendein: 'ir-gend-ein 2', Umstand: 'Um-stand 0', beanspruchen: 'be-an-spru-chen 1', beanstanden: 'be-an-stan-den 1', Umständen: 'Um-stän-den 0', Umstände: 'Um-stän-de 0',
};

/** Verbs that Wiktionary gives both haben and sein: these take sein in the sense that is taught. */
export const WITH_SEIN = new Set('landen rennen fahren aufstehen fliehen abfahren fliegen schwimmen schmelzen passieren starten umziehen stürzen unterliegen eingehen treten'.split(' '));
/** A dative sich: ich leiste mir etwas. */
export const DATIVE_SICH = new Set(['sich leisten', 'sich aneignen']);
/** Verbs worth showing in the passive: something is done to something. */
export const PASSIVE = new Set(`bitten übersetzen zahlen backen zerstören bringen nehmen würdigen fangen laden beenden lieben mieten verstehen essen trinken sprechen entdecken sparen schneiden öffnen
  schreiben unterschreiben bauen braten lassen stellen verlassen nennen finden machen schicken fragen aufmachen lesen heben verbringen bestellen tauschen richten verringern erzählen werfen
  vermeiden waschen messen schildern töten beschränken schlagen verbessern binden graben bewegen verdienen sagen hören halten beobachten hinzufügen vergessen suchen genießen gießen grüßen schließen tragen
  kaufen schaffen retten fürchten verfolgen betreiben erklären ändern drehen holen bilden erkennen leihen verändern nähen leisten pflegen löschen drücken fordern fördern führen zeichnen melden sammeln schieben
  schützen abholen senden spülen stören treffen wecken brauchen vergleichen streichen entwickeln bewundern beleidigen warnen empfangen vermuten bedienen ermöglichen verbinden begrenzen unterbrechen verteidigen
  täuschen begrüßen beschädigen informieren planen annehmen erobern überraschen verteilen verstecken betrügen erfüllen ersetzen unterscheiden entschuldigen erwarten einführen vorstellen feiern zulassen lösen
  bezeichnen ernennen besuchen zwingen einstellen befreien aufräumen anrufen abgeben ablehnen beschreiben überzeugen aussprechen verkaufen erzeugen verletzen packen vorbereiten kontrollieren befehlen beurteilen
  entfernen wiederholen anmachen liefern verlangen eröffnen empfehlen verhindern einschränken ausführen erreichen vertreten überprüfen anpassen regeln erfinden aufnehmen einladen beheben erwähnen feststellen
  verbreiten ergänzen nutzen verursachen ausbilden ausgeben gründen begründen putzen überweisen anklagen übernehmen verbrauchen durchführen vernachlässigen aufhalten ermitteln gefährden veranstalten
  geben sehen legen wiegen zählen zeigen spielen bestrafen erleichtern unterstützen überwachen behandeln malen fotografieren unterrichten übertragen stehlen drucken buchen singen kochen leiten rufen verbieten
  anerkennen begleiten auflösen prüfen schenken erlauben wählen anbieten mischen trennen beeinflussen versprechen umtauschen untersuchen angreifen ausüben bezahlen genehmigen kritisieren erweitern beschleunigen
  herstellen bestimmen reservieren steigern erhöhen kündigen vorlesen auswählen widerlegen anhalten verschieben beschließen produzieren gestalten wechseln vermieten zubereiten bedrohen abschließen behaupten
  korrigieren verurteilen versorgen unterdrücken bestätigen entscheiden abschaffen vorschlagen zusammenfassen beraten speichern vermitteln einsetzen probieren entlassen verhaften darstellen vereinbaren
  verwechseln beseitigen ankündigen verarbeiten auslösen organisieren abbauen verwalten ausschließen zurückgeben aufheben reparieren benutzen verwenden erörtern anstellen zumachen anwenden erledigen verlängern
  vernichten belohnen beantworten erziehen einrichten ausfüllen operieren entwerfen veröffentlichen beachten berücksichtigen nachweisen umsetzen auffordern verabschieden beauftragen verfassen prägen senken
  bezwingen teilen gewinnen lernen aufhängen ziehen brechen abbrechen reißen diskutieren feiern tadeln einräumen ausbeuten beanstanden hinterfragen erläutern anfechten befürworten`.split(/\s+/));
