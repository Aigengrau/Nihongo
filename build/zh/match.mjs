// Does the English translation bear out what a word is said to mean?
// Chinese words bend little and mean much, so a loose test is enough: one
// content word of the meaning, or a form of it, stands in the translation.
const SMALL = new Set('to a an the of in on at for with by and or not be is are am was were it its this that one some any sth sb somebody something very so as from up down out off over into about who which how what when where why make made do does did have has had get got go goes went used using use time thing things person people etc after before verb word way kind than too more most'.split(' '));
const IRREG = { buy: 'bought', sell: 'sold', eat: 'ate eaten', drink: 'drank drunk', see: 'saw seen', say: 'said', speak: 'spoke spoken', tell: 'told', go: 'went gone', come: 'came', think: 'thought', know: 'knew known', give: 'gave given', take: 'took taken', find: 'found', write: 'wrote written', read: 'read', sleep: 'slept asleep', run: 'ran', swim: 'swam', sing: 'sang sung', teach: 'taught', bring: 'brought', leave: 'left', lose: 'lost', win: 'won', meet: 'met', feel: 'felt', hear: 'heard', fly: 'flew flown', forget: 'forgot forgotten', understand: 'understood', begin: 'began begun', break: 'broke broken', choose: 'chose chosen', wear: 'wore worn', child: 'children kid kids', man: 'men', woman: 'women', foot: 'feet', tooth: 'teeth', good: 'better best well', bad: 'worse worst', hold: 'held', stand: 'stood', sit: 'sat', send: 'sent', build: 'built', catch: 'caught', keep: 'kept', fall: 'fell fallen', grow: 'grew grown', draw: 'drew drawn', drive: 'drove driven', ride: 'rode ridden', throw: 'threw thrown', wake: 'woke awake', hide: 'hid hidden', steal: 'stole stolen', fight: 'fought', lie: 'lay lain lying', rise: 'rose risen', shake: 'shook', spend: 'spent', lend: 'lent', mum: 'mom mother', mother: 'mom', father: 'dad', film: 'movie movies films', autumn: 'fall', holiday: 'vacation holidays', rubbish: 'garbage trash', flat: 'apartment', football: 'soccer', mobile: 'cell', phone: 'telephone', shop: 'store stores', colour: 'color colors', favourite: 'favorite', centre: 'center', metre: 'meter meters', kilometre: 'kilometer kilometers', neighbour: 'neighbor neighbors', theatre: 'theater', grey: 'gray', bike: 'bicycle', bicycle: 'bike', doctor: 'doctors', maths: 'math mathematics', fridge: 'refrigerator', lift: 'elevator', trousers: 'pants', petrol: 'gas gasoline', queue: 'line', post: 'mail', aeroplane: 'plane airplane', underground: 'subway', must: 'have must need', may: 'can might' };
const stem = (w) => w.replace(/(?:ies)$/, 'y').replace(/(?:ing|ed|es|s|ly|er|est|e)$/, '').replace(/(.)\1$/, '$1');
const list = (s) => s.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) || [];
const memo = new Map();
function forms(w) {
  const k = w.m.join(';');
  if (!memo.has(k)) {
    const out = new Set();
    for (const x of list(k.replace(/\([^)]*\)/g, ''))) { if (SMALL.has(x)) continue; out.add(stem(x)); for (const y of (IRREG[x] || '').split(' ')) if (y) out.add(stem(y)); }
    memo.set(k, out);
  }
  return memo.get(k);
}
/** A content word of its meaning stands in the translation. */
export function names(w, en) { const f = forms(w); return list(en).some((x) => f.has(stem(x))); }
// Words whose meaning never shows up word for word: measure words, particles, 就, 才 …
const LOOSE = new Set(['measure word', 'particle', 'adverb', 'preposition', 'conjunction', 'suffix', 'prefix', 'pronoun', 'number', 'interjection', 'phrase']);
export function fits(w, en) { return !forms(w).size || names(w, en) || LOOSE.has(w.cls); }
