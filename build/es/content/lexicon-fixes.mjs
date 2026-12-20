// Where Wiktionary's Spanish needs a hand. Keys are `word|part of speech`.

/** Entries it lacks, or files under another part of speech. */
export const EXTRA = [
  { w: 'los', p: 'pronoun', g: ['them'] }, { w: 'las', p: 'pronoun', g: ['them (feminine)'] }, { w: 'la', p: 'pronoun', g: ['her; it'] },
  { w: 'os', p: 'pronoun', g: ['you (all of you, Spain); yourselves'] },
  { w: 'sólo', p: 'adverb', g: ['only; just (now usually written solo)'] },
  { w: 'vídeo', p: 'noun', gen: 'm', g: ['video (Spain; video in Latin America)'] },
  { w: 'Sr', p: 'noun', g: ['Mr (señor)'] }, { w: 'Sra', p: 'noun', g: ['Mrs; Ms (señora)'] },
  { w: 'Dr', p: 'noun', g: ['Dr (doctor)'] }, { w: 'Dra', p: 'noun', g: ['Dr (doctora)'] },
  { w: 'Ud', p: 'pronoun', g: ['you (polite; short for usted)'] }, { w: 'Uds', p: 'pronoun', g: ['you (all of you; short for ustedes)'] },
  { w: 'km', p: 'noun', g: ['kilometres'] }, { w: 'cm', p: 'noun', g: ['centimetres'] }, { w: 'etc', p: 'adverb', g: ['etc.; and so on'] },
  { w: 'ADN', p: 'noun', g: ['DNA'] }, { w: 'IA', p: 'noun', g: ['AI; artificial intelligence'] },
  { w: 'bici', p: 'noun', gen: 'f', g: ['bike (short for bicicleta)'] }, { w: 'peli', p: 'noun', gen: 'f', g: ['film; movie (short for película)'] },
  { w: 'Latinoamérica', p: 'name', g: ['Latin America'] }, { w: 'Colacao', p: 'noun', gen: 'm', g: ['Cola Cao: a chocolate drink powder, a breakfast classic in Spain'] },
  { w: 'hervidor', p: 'noun', gen: 'm', g: ['kettle'] }, { w: 'tomacorriente', p: 'noun', gen: 'm', g: ['socket; power point (Latin America)'] },
  { w: 'pocillo', p: 'noun', gen: 'm', g: ['small cup; coffee cup (Colombia and elsewhere)'] }, { w: 'uve', p: 'noun', gen: 'f', g: ['the letter v (Spain)'] },
  { w: 'érase una vez', p: 'phrase', g: ['once upon a time'] },
  { w: 'sexy', p: 'adjective', g: ['sexy'] }, { w: 'picnic', p: 'noun', gen: 'm', g: ['picnic'] }, { w: 'carnet', p: 'noun', gen: 'm', g: ['card; licence (Spain)'] },
];

/** Wanted, however seldom the lists count them. */
export const KEEP = new Set(['tutear|verb', 'vosear|verb', 'sobremesa|noun', 'estrenar|verb', 'desenredar|verb', 'hervidor|noun', 'tomacorriente|noun', 'pocillo|noun', 'Colacao|noun', 'érase una vez|phrase']);

/** Points added to (or taken from) how common a word looks. */
export const BOOST = {
  'hay|verb': 40, 'ser|verb': 6, 'sentirse|verb': 20, 'como|conjunction': 10, 'solo|adverb': 10, 'hueco|noun': 12, 'limar|verb': -20, 'cuidado|noun': 25, 'público|noun': 12, 'sed|noun': 18, 'vela|noun': 18, 'fuera|adverb': 68, 'venir|verb': 4, 'cepillo|noun': 35, 'gana|noun': 20, 'pinta|noun': 10,
};

/**
 * Set phrases Wiktionary lists and the course does not teach are kept only when
 * they start with a little word (de repente, sin duda) or are named by their
 * verb (tomar el pelo). One that starts like any sentence hides the words in it.
 */
export const PHRASE_FIRST = /^(a|al|ante|bajo|con|contra|de|del|desde|en|entre|hacia|hasta|para|por|según|sin|sobre|tras|más|menos|mientras|tan|tarde|tanto|además|así|aun|aunque|antes|después|acerca|alrededor|dentro|encima|debajo|delante|detrás|enfrente|fuera|frente|cerca|lejos|debido|dado|puesto|siempre|nunca|rara|hoy|pasado|\S+[aeií]r(?:se)?) /i;
export const PHRASE_KEEP = new Set([
  'un poco', 'un montón', 'el uno al otro', 'lo mismo', 'lo cual', 'el cual', 'lo antes posible', 'lo más mínimo', 'todo el mundo', 'todo el tiempo', 'todo el rato', 'no pasa nada', 'no obstante', 'sí mismo',
  'mientras tanto', 'ya no', 'ya que', 'ya era hora', 'ya basta', 'está bien', 'si no', 'para que', 'para siempre', 'para nada', 'para empezar', 'para entonces', 'para llevar', 'algún día', 'cada uno', 'cada vez más', 'cada quien', 'cada cual',
  'ni siquiera', 'ni idea', 'ni hablar', 'feliz cumpleaños', 'feliz navidad', 'feliz año nuevo', 'buena suerte', 'muchas gracias', 'muchísimas gracias', 'había una vez', 'vamos a ver', 'quiero decir', 'como mucho', 'como mínimo', 'como siempre',
  'muy bien', 'es que', 'mal de ojo', 'día a día', 'nadie es perfecto', 'érase una vez', 'qué lástima', 'qué pena', 'qué tal',
]);

/** Entries that only get in the way: `word` or `word|part`. */
export const DROP = [
  ...('de la|a la|a la de|de una|más que|es más|a casa|en casa|de esta|de todo|a ti|a lo|al día|a punto|por mí|en la cama|de cabeza|por todo|caso de|favor de|en dos|en eso|cuando no|en dónde|en donde|verdad es que|supuesto que|por mucho|con todo|entre nosotros|a poco|'
    + 'del mismo|de más|de mañana|a matar|los más|en ello|en clase|al cabo|por ti mismo|en el armario|en nada|de miedo|por algo|ser como|en el aire|por horas|al aire|por nada|en su vida|a que no|a saber|camino de|de arriba|cara a|al pie|a la cabeza|al frente|'
    + 'de corazón|a muerte|a la sombra|en el día|de los nervios|tiempo ha|del brazo|de ley|en poco|en tiempos|a ellas|cosa de|a mandar|a cero|de punta|detrás de la puerta|de lo más|al dinero|asunto de|al exterior|a la altura|de fondo|al cien|caso que|de malas|'
    + 'de perfil|con dios|sin cuidado|a cien|tal que|sin pensar|sin palabras|por el día|en el trabajo|de la mano|de espalda|de lado|en alto|a la última|al carajo|de hoy|de él|de ella|de antes|de momento|a ver|en esto|en aquello|en algo|por la mañana|en tanto|en pie|'
    + 'nada que ver|nada de eso|me llamo|de piedra|a medias|con ganas|en cama|en cuero|a la mierda|de una vez|por exceso|mal que|bien que|bien como|abajo de|atrás de|igual que|igual a|junto con|lo de|en común de').split('|'),
  'puto|noun', 'lindar|verb', 'ELA|noun', 'ela|noun', 'parir|verb', 'tenia|noun', 'jam|noun', 'ñ|interjection', 'to|interjection', 'uh|interjection', 'r|noun', 'x|pronoun', 'x|determiner', 'sé|interjection', 've|noun', 'una vez', 'vera|noun', 'franco|noun', 'abarca|noun', 'ojalar|verb', 'perpetua|noun', 'con mucho', 'eleno|adjective', 'eleno|noun', 'marta|noun', 'maría|noun', 'carmen|noun',
];

/** What a word should say when tapped. A list replaces every sense; a string goes in front. */
export const GLOSS = {
  'sobremesa|noun': ['the time spent talking at the table after a meal', 'tabletop; desktop'],
  'madrugada|noun': ['the small hours; early morning, before dawn'],
  'despacho|noun': ['office; study', 'dispatch'],
  'cual|pronoun': ['which; who (el cual, la cual)'],
  'hueco|noun': ['gap; hole; space'],
  'diminuto|adjective': ['tiny; minute'],
  'harto|adjective': ['fed up; sick and tired'],
  'quieto|adjective': ['still; motionless'],
  'tortilla|noun': ['potato omelette (Spain)', 'tortilla: flat maize or wheat bread (Mexico, Central America)'],
  'delicadeza|noun': ['delicacy; tact'],
  'por lo que|phrase': ['so; which is why'],
  'por lo que|conjunction': ['so; which is why'],
  'hasta ahora|adverb': ['so far; until now'],
  'hasta ahora|phrase': ['so far; until now', 'see you in a moment (Spain)'],
  'hasta ahora|interjection': ['so far; until now', 'see you in a moment (Spain)'],
  'a cambio de|preposition': ['in exchange for; in return for'],
  'de lejos|adverb': ['from far away; from a distance', 'by far'],
  'vos|pronoun': ['you (to a friend; Argentina, Uruguay, Central America)'],
  'gana|noun': ['desire; wish (tener ganas de: to feel like)'],
  'cepillar|verb': ['to brush'],
  'es que|phrase': ['it’s just that; the thing is; is it that …?'],
};

/** Where its list of forms mixes in other words: the whole list, instead. */
export const ONLY = {
  'este|determiner': [['esta', ['fem']], ['estos', ['plural']], ['estas', ['plural_f']]],
  'ese|determiner': [['esa', ['fem']], ['esos', ['plural']], ['esas', ['plural_f']]],
  'aquel|determiner': [['aquella', ['fem']], ['aquellos', ['plural']], ['aquellas', ['plural_f']]],
  'el|determiner': [], 'la|determiner': [], 'lo|pronoun': [], 'la|pronoun': [], 'un|determiner': [['unos', ['plural']]], 'una|determiner': [['unas', ['plural']]],
};

/** Forms it leaves out: [[form, code], …]. */
export const FORMS = {
  'bueno|adjective': [['buen', 'before a noun']],
  'grande|adjective': [['gran', 'before a noun: great']],
  'primero|adjective': [['primer', 'before a noun']],
  'tercero|adjective': [['tercer', 'before a noun']],
  'santo|adjective': [['san', 'before a name: Saint']],
  // Written without their accent since 2010, and with it everywhere else.
  'reír|verb': [['rió', 'pret_el']], 'criar|verb': [['crié', 'pret_yo'], ['crió', 'pret_el']], 'guiar|verb': [['guié', 'pret_yo'], ['guió', 'pret_el']],
};

/** The article of nouns Wiktionary files under another word or as plural only. */
export const ARTICLE = {
  amiga: 'la', profesora: 'la', Navidad: 'la', Estado: 'el', médico: 'el', presidente: 'el', soldado: 'el · la', juez: 'el · la', poeta: 'el · la',
  padres: 'los', vacaciones: 'las', tijeras: 'las', tinieblas: 'las',
};
