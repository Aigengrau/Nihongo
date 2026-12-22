// What Korean hangs on the back of a word: particles on nouns, endings on verbs.
//
// Endings come in layers — 가 + 시 + 었 + 겠 + 어요 — and each ending asks for one
// shape of what stands before it (see shapes() in text.js). They are listed once
// here with what they mean, and suffixes() works out every chain of them.
import { D, ending } from './text.js';

/**
 * kind | endings | what it says.
 *  c after the bare stem · n the same, but ㄹ gives way · e after 으 (ㄹ gives way)
 *  l after 으, ㄹ stays · v only after a vowel or ㄹ · a after 아/어
 * A trailing “~” means 요 may follow and makes it polite.
 */
const TABLE = `
c|고|and
c|고서 고서는 고서도 고서야|and then, after
c|곤|(does) from time to time
c|거니와|and besides
c|거니|(thinking) that
c|고는|and then (stressed)
c|고도|and yet, and even
c|고야|and in the end
c|고요 구요|and … (polite)
c|구|and (spoken)
c|고자|in order to (formal)
c|고말고|of course
c|지~|right?, … you know
c|죠 지요|right? (polite)
c|지|not (goes with 않다, 못하다, 말다)
c|지는 진|not (stressed)
c|지도|not even
c|지를 질|not (stressed)
c|지만~|but, although
c|지마는|but, although
c|지마|don’t!
c|지마요|don’t! (polite)
c|거든~|because, you see
c|거든|if (when)
c|거나|or
c|거늘|though (literary)
c|건|or, whether
c|건대|if I … (I hope, I think)
c|거라|do it! (to a child)
c|게|so that; -ly
c|게끔|so that
c|게도|(how) -ly
c|게~|so …?, so that …
c|기|-ing, the act of
c|기는 긴|as for …-ing
c|기도|also …-ing
c|기만|only …-ing
c|기에|because; for …-ing
c|기로|(decided) to
c|기가|…-ing (is)
c|기를 길|…-ing (object)
c|기엔 기에는|for …-ing
c|기까지|even …-ing
c|기나|at least …-ing
c|기란|the thing called …-ing
c|기보다 기보다는|rather than …-ing
c|기조차 기마저|even …-ing
c|기야|well, … (but)
c|기와|…-ing and
c|기부터|from …-ing
c|길래|because (I saw that)
n|네~|oh, …! (noticing)
n|는|that …-s, …-ing
n|는데~|and, but, so (background)
n|는데도|even though
n|는데다|on top of …-ing
n|는지~|whether; I wonder if
n|는지도|maybe; even whether
n|는지는 는진|whether (stressed)
n|는지를|whether (object)
n|는지에|about whether
n|는가~|is it …?
n|는가를|whether
n|는구나 는구먼|oh, …! (noticing)
n|는군~|oh, I see …
n|는걸~|but … you know
n|는다|plain statement
n|는다고~|says that …
n|는다는|(the fact) that …
n|는다면|if
n|는다며 는다면서|I hear …, right?; saying that
n|는다더니|they said …, and so it was
n|는다던|that they said …
n|는다거나|like … or
n|는다든지|or, whether
n|는다기보다|rather than
n|는다니|to think that …
n|는답니다 는단다|you know, … (telling)
n|는대~|they say …
n|는대서|because they say
n|느냐 냐|is it …? (plain question)
n|느냐고 냐고~|asks whether
n|느냐는 냐는|(the question) whether
n|느냐에|depending on whether
n|느냐가 느냐를|whether
n|냬~|asks whether
n|느라 느라고|because of (being busy) …-ing
n|느니|rather than; saying this and that
n|는바|as
n|는즉|since
n|나|is it …? (wondering)
n|나요|is it …? (gentle question)
n|나보다 나봐 나봐요 나봅니다|it seems
n|니|is it …? (to a friend)
n|노라고|(claiming) that
n|노라면|if one keeps …-ing
c|던|that used to, that was …-ing
c|던데~|I noticed that …
c|던가~|was it …?
c|던지|or; how much …!
c|던걸~|but it was …, you know
c|더니|and then (I saw), since
c|더니만|and then
c|더라~|I saw that …
c|더라고~|I saw that …
c|더라도|even if
c|더라면|if … had
c|더군~|I noticed that …
c|더구나|I noticed that …
c|더래~|they say … was
c|든 든지|or, whichever
c|든가|or
c|듯 듯이|as if, like
c|다|plain form
c|다가~|while; then (changed)
c|다가도|even while
c|다가는|if … goes on
c|다간|if … goes on (said short)
c|다고~|says that …
c|다는|(the fact) that …
c|다는데~|they say …, and
c|다니~|to think that …
c|다니까~|I’m telling you …
c|다면|if
c|다면야|if only
c|다면서 다며|I hear …, right?; saying that
c|다더니|they said …, and so it was
c|다던|that they said …
c|다면서요|I hear …, right? (polite)
c|다시피|as (you know); almost
c|다거나 다든지|like … or
c|다기에|because I heard that
c|다기보다|rather than
c|다 보니|after doing … for a while
c|답니다 단다|you know, … (telling)
c|답시고|(claiming) that
c|대~|they say …
c|대서|because they say
c|댔어 댔어요 댔다|they said …
c|도록|so that; until
c|자|let’s …; as soon as
c|자고~|suggests …-ing
c|자는|(the suggestion) to
c|자마자|as soon as
c|자면|if we are to
c|자니|when I try to
c|자꾸나|let’s …
c|재~|suggests …-ing
c|잖아~|… you know, don’t you see
c|잖니 잖습니까|… you know
c|습니다 슴다|polite, formal
c|습니까|formal question
c|습니다만|but (formal)
c|소|(old-fashioned statement)
c|군~|oh, I see …
c|구나|oh, …! (noticing)
c|구만 구먼|oh, …! (noticing)
c|구려|oh, …! (old-fashioned)
c|세|let’s … (old-fashioned)
c|게나|do it (old-fashioned)
c|으리|will surely (literary)
e|ㄴ|that is …, that …-ed
e|ㄴ데~|and, but, so (background)
e|ㄴ데도|even though
e|ㄴ데다|on top of being
e|ㄴ지~|whether; since
e|ㄴ지도|maybe; even whether
e|ㄴ지는 ㄴ진|whether (stressed)
e|ㄴ지를|whether (object)
e|ㄴ가~|is it …?
e|ㄴ가를|whether
e|ㄴ가봐 ㄴ가봐요 ㄴ가보다|it seems
e|ㄴ걸~|but … you know
e|ㄴ들|even if
e|ㄴ다|plain statement
e|ㄴ다고~|says that …
e|ㄴ다는|(the fact) that …
e|ㄴ다는데~|they say …, and
e|ㄴ다니~|to think that …
e|ㄴ다니까~|I’m telling you …
e|ㄴ다면|if
e|ㄴ다면서 ㄴ다며|I hear …, right?; saying that
e|ㄴ다더니|they said …, and so it was
e|ㄴ다던|that they said …
e|ㄴ다거나 ㄴ다든지|like … or
e|ㄴ다기에|because I heard that
e|ㄴ다기보다|rather than
e|ㄴ답니다 ㄴ단다|you know, … (telling)
e|ㄴ답시고|(claiming) that
e|ㄴ대~|they say …
e|ㄴ대서|because they say
e|ㄴ댔어 ㄴ댔어요 ㄴ댔다|they said …
e|ㄴ바|as
e|ㄴ즉|since
e|ㄴ마|I promise I’ll (to someone younger)
c|마|I promise I’ll (to someone younger)
e|ㄹ|that will …, to …
e|ㄹ게~|I’ll … (promise)
e|ㄹ께 ㄹ께요|I’ll … (promise; written 게)
e|ㄹ까~|shall we …?, I wonder if
e|ㄹ까봐 ㄹ까봐서|for fear that
e|ㄹ까봐요|for fear that (polite)
e|ㄹ래~|want to …?, I’m going to
e|ㄹ걸~|probably; I should have
e|ㄹ수록|the more …, the more
e|ㄹ지~|whether (it will)
e|ㄹ지도|might; whether
e|ㄹ지는 ㄹ진|whether (it will)
e|ㄹ지를|whether (it will, object)
e|ㄹ지라도|even if
e|ㄹ지언정|even if … (rather than)
e|ㄹ텐데 ㄹ텐데요|would, must (and yet)
e|ㄹ테니 ㄹ테니까|since I will, since it will
e|ㄹ테야|I’m going to
e|ㄹ뿐|only
e|ㄹ뿐더러|not only … but
e|ㄹ만큼|enough to
e|ㄹ만한|worth …-ing
e|ㄹ거야 ㄹ꺼야|will, is going to
e|ㄹ거예요 ㄹ거에요 ㄹ꺼예요 ㄹ겁니다|will, is going to (polite)
e|ㄹ건데 ㄹ건데요|will …, and
e|ㄹ거니까|because … will
e|ㄹ라고 ㄹ려고 ㄹ려구|in order to (spoken)
e|ㄹ망정|even if
e|ㄹ쏘냐|as if …!
e|ㄹ진대|since
l|ㅁ|…-ing, the fact that
l|ㅁ으로써|by …-ing
l|ㅁ에도|in spite of …-ing
l|ㅁ직하다 ㅁ직한|worth …-ing
l|면~|if, when
l|면은|if, when
l|면서~|while …-ing
l|면서도|even while
l|며|and; while
l|므로|because (formal)
l|러|in order to (go and) …
l|려|about to, meaning to (literary)
l|려고~|in order to, meaning to
l|려고도|even trying to
l|려는|that is about to
l|려는데~|just as … was about to
l|려면~|if you want to
l|려다 려다가|was about to, but
l|려던|that was about to
l|려니 려니까|when I try to
l|려거든|if you mean to
l|렴 려무나|go on, do it (gently)
l|라|do it! (written, reported)
l|라고~|tells … to
l|라는|(the order) to
l|라면|if told to
l|라니까~|I told you to …!
l|래~|says to …
l|락|(about) to
e|니|so, since; when
e|니까~|because, since; when
e|니깐|because, since
e|나|but (written)
e|나마|though only
e|되|but (on condition)
e|리|will; surely
e|리라|will surely
e|리만큼 리만치|to the extent that
e|세|let’s …
e|세요 셔요|please …; polite, honorific
e|십시오 십시요|please … (formal)
e|시오|do … (on signs)
e|십니다|formal, honorific
e|십니까|formal question, honorific
e|시지요 시죠|please …; right? (honorific)
e|셈|do it (texting)
v|ㅂ니다 ㅁ다|polite, formal
v|ㅂ니까|formal question
v|ㅂ니다만|but (formal)
v|ㅂ시다|let’s … (formal)
v|ㅂ시오|please … (formal)
v|ㅂ디다|I saw that … (old-fashioned)
v|오|(old-fashioned statement)
e|ㅂ시다|let’s … (formal)
a||casual; joins the next verb
a|요|polite
a|서~|because; and then
a|서는 선|and then; if … (it won’t do)
a|서도|even after
a|서야|only after
a|서라도|even by
a|서인지|perhaps because
a|서야말로|precisely by
a|도~|even if, although
a|야|only if, must
a|야~|must (polite)
a|야만|only if, absolutely must
a|야지~|should, had better
a|야죠|should (polite)
a|야겠다 야겠어 야겠어요 야겠네 야겠네요 야겠지 야겠다고 야겠습니다 야겠습니까|I’ll have to
a|야할|that must be …-ed
a|야하는 야한다|must
a|라|do it!
a|라도|even if
a|다|(and take it) …
a|다가|(and take it) …
a|봐야|even if you …
a|야지만|only if
`;

/** What may stand between the stem and the ending. */
const LAYERS = [
  // [what it asks for, how it is written, what it says, the shapes it takes itself]
  ['e', '시', 'honorific', { c: '시', n: '시', e: '시', l: '시', a: ['셔', '시어'] }],
  ['a', 'ㅆ', 'past', { c: 'ㅆ', n: 'ㅆ', e: 'ㅆ으', l: 'ㅆ으', a: ['ㅆ어'] }],
  ['c', '겠', 'will, must be', { c: '겠', n: '겠', e: '겠으', l: '겠으', a: ['겠어'] }],
];

const rows = TABLE.trim().split('\n').flatMap((line) => {
  const [kind, forms, says] = line.split('|');
  return (forms || '~~').split(' ').flatMap((f) => {
    const plain = f === '~~' ? '' : f.replace(/~$/, '');
    const out = [[kind, plain, says]];
    if (f.endsWith('~') && f !== '~~') out.push([kind, `${plain}요`, `${says} (polite)`]);
    return out;
  });
});

let made = null;
/**
 * Every chain: written form (jamo) -> [kind it asks for, [what each layer says]].
 * One spelling can be two endings (네, 지), so each maps to a list.
 */
export function suffixes() {
  if (made) return made;
  made = new Map();
  const add = (text, kind, how) => {
    const k = ending(text);
    const l = made.get(k);
    if (!l) made.set(k, [[kind, how]]);
    else if (!l.some((x) => x[0] === kind && x[1].join() === how.join())) l.push([kind, how]);
  };
  const glue = (base, form) => (D(base) + ending(form)).normalize('NFC');
  const run = (kind, text, how, base) => {
    for (const [k, form, says] of rows) {
      if (!base) { add(form, k, [...how, says]); continue; }
      // After 겠 and 았 nothing is “that …-s” or a command.
      if (/^(겠|ㅆ|았)/.test(how.last) && /^(는다|자$|자고|라$|라고|러$|려|ㅂ시다|십시오|세$)/.test(form)) continue;
      const shapesOf = k === 'v' ? (how.last === '시' ? [base.e] : []) : [].concat(base[k] ?? []);
      for (const b of shapesOf) add(b === '' ? form : joinUp(b, form), kind, [...how.list, says]);
    }
  };
  // Written as text again so that ending() can close the block before it.
  function joinUp(b, form) {
    const lead = /^[ㄱ-ㅎ]/.test(b) ? b[0] : '';
    const body = lead ? b.slice(1) : b;
    const whole = body ? glue(body, form) : null;
    if (whole !== null) return lead + whole;
    return /^[ㄱ-ㅎ]/.test(form) ? null : lead + form;
  }
  run(null, '', [], null);
  const chain = (kind, how, list, at, base) => {
    for (let i = at; i < LAYERS.length; i++) {
      const [asks, , says, sh] = LAYERS[i];
      let next; let k;
      if (!base) { next = sh; k = asks; } else {
        const from = [].concat(base[asks] ?? []);
        next = {};
        for (const key of ['c', 'n', 'e', 'l', 'a']) next[key] = from.flatMap((f) => [].concat(sh[key]).map((x) => joinUp(f, x)));
        k = kind;
      }
      const l = [...list, says];
      const h = { list: l, last: LAYERS[i][1] };
      run(k, '', h, next);
      chain(k, h, l, i + 1, next);
    }
  };
  chain(null, null, [], 0, null);
  made.delete(null);
  return made;
}

/** The endings that turn a verb into a thing: particles may follow them. */
export const NOUNY = /(기|ㅁ|지|가|나|냐|까)$/;

/**
 * Particles. `after`: C only after a consonant, V only after a vowel (or ㄹ for
 * 로), blank for either. What each means is what the sheet says.
 */
export const PARTICLES = `
은/C 는/V|topic: “as for …”
이/C 가/V 께서|subject: who or what does it
을/C 를/V|object: what it is done to
의|’s, of
에|at, in, on; to (a place, a time)
에서|at, in (where it happens); from
에게 한테|to, for (a person)
께|to, for (someone respected)
에게서 한테서|from (a person)
서|at, in (short for 에서); as one, two … together (혼자서, 둘이서)
으로/C 로/V|by, with; towards; as
으로서/C 로서/V|as, in the role of
으로써/C 로써/V|by means of
으로부터/C 로부터/V|from
과/C 와/V 하고|and; with
이랑/C 랑/V|and; with (spoken)
도|too, also; even
만|only
까지|until, up to; even
부터|from, since
보다|than
처럼 같이|like, as
만큼|as much as
마다|every, each
씩|each, at a time
밖에|only, nothing but (with a negative)
조차|even
마저|even, (the last one) too
이나/C 나/V|or; as many as
이라도/C 라도/V|even, at least
이란/C 란/V|what is called …
이라는/C 라는/V|called
이라고/C 라고/V|called, (says) it is
이라고는/C 라고는/V|so much as (a …)
이야/C 야/V|as for … (stressed)
이야말로/C 야말로/V|precisely, truly
이든/C 든/V 이든지/C 든지/V 이든가/C 든가/V|whichever, no matter
이며/C 며/V 이고/C 고/V|and, as well as
아/C 야/V|hey, … (calling)
이여/C 여/V|O …
요 이요/C|(polite)
들|(plural)
뿐|only, nothing but
대로|as, according to
치고 치고는|for (a …)
커녕 는커녕/V 은커녕/C|far from, let alone
더러 보고|to (telling someone)
이서|(so many people) together
끼리|among, just … together
마냥|like (spoken)
에다 에다가|to, onto, in addition to
한테다|to (a person)
이나마/C 나마/V|though only
깨나|quite some
따라|(this day) of all days
`.trim().split('\n').flatMap((line) => {
  const [forms, says] = line.split('|');
  return forms.split(' ').map((f) => { const [w, after = ''] = f.split('/'); return { w, after, says }; });
});

/** Two or more together: 에서는, 까지도, 에게만은. First list × second. */
const FIRST = ['에', '에서', '에게', '한테', '께', '께서', '으로/C', '로/V', '과/C', '와/V', '하고', '까지', '부터', '만', '보다', '처럼', '끼리', '에게서', '한테서', '이랑/C', '랑/V', '만큼', '마다', '뿐', '대로', '밖에', '으로부터/C', '로부터/V', '으로서/C', '로서/V', '으로써/C', '로써/V', '들', '조차', '마저', '씩', '하고는', '만으로', '에까지', '에서부터', '까지만', '서'];
const SECOND = ['는', '도', '만', '의', '나', '라도', '까지', '부터', '이', '을', '은', '만은', '만이', '만을', '로', '가', '를', '요', '이라도', '이나', '조차', '마저', '에', '에서', '으로', '와', '과', '처럼', '보다', '이란', '이라는', '밖에', '에게', '한테', '께서', '께서는', '께서도', '마다', '든지', '이든', '든', '야', '야말로', '나마'];
let parts = null;
/** text -> {after, list: [the particles in it]} */
export function particles() {
  if (parts) return parts;
  parts = new Map();
  const by = new Map(PARTICLES.map((p) => [p.w, p]));
  for (const p of PARTICLES) parts.set(p.w, { after: p.after, list: [p.w] });
  for (const f of FIRST) {
    const [a, after = ''] = f.split('/');
    const list = by.has(a) ? [a] : parts.get(a)?.list || (a === '하고는' ? ['하고', '는'] : a === '만으로' ? ['만', '으로'] : a === '에까지' ? ['에', '까지'] : a === '에서부터' ? ['에서', '부터'] : a === '까지만' ? ['까지', '만'] : [a]);
    for (const b of SECOND) {
      const closed = (D(a).slice(-1) >= '\u11a8');
      const want = by.get(b)?.after || ({ 이: 'C', 을: 'C', 은: 'C', 과: 'C', 으로: 'C', 가: 'V', 를: 'V', 는: 'V', 와: 'V', 로: 'V', 나: 'V', 라도: 'V', 야: 'V', 든지: 'V', 든: 'V', 야말로: 'V' }[b] || '');
      if ((want === 'C' && !closed) || (want === 'V' && closed)) continue;
      if (/^(으?로|서)$/.test(a) && /^[가를]$/.test(b)) continue;                    // 위로가 is 위로 “comfort”, never “up” and 가
      if (!parts.has(a + b)) parts.set(a + b, { after, list: [...list, ...(b === '만은' ? ['만', '은'] : b === '만이' ? ['만', '이'] : b === '만을' ? ['만', '을'] : b === '께서는' ? ['께서', '는'] : b === '께서도' ? ['께서', '도'] : [b])] });
    }
  }
  // Said short: 에는 -> 엔, 에서는 -> 에선, 한테는 -> 한텐, 으로는 -> 으론.
  for (const [short, after, list] of [['엔', '', ['에', '는']], ['에선', '', ['에서', '는']], ['에겐', '', ['에게', '는']], ['한텐', '', ['한테', '는']], ['께선', '', ['께서', '는']], ['으론', 'C', ['으로', '는']], ['론', 'V', ['로', '는']], ['까진', '', ['까지', '는']], ['부턴', '', ['부터', '는']], ['보단', '', ['보다', '는']], ['하곤', '', ['하고', '는']], ['이랑은', 'C', ['이랑', '은']], ['랑은', 'V', ['랑', '은']]]) parts.set(short, { after, list });
  // 들 before any of them (친구들하고, 가족들한테는); 들 ends in ㄹ, so 들로, never 들으로.
  for (const [k, v] of [...parts]) {
    if (v.list[0] === '들' || (v.after === 'C' && /^으로/.test(k)) || (v.after === 'V' && !/^로/.test(k))) continue;
    if (!parts.has(`들${k}`)) parts.set(`들${k}`, { after: '', list: ['들', ...v.list] });
  }
  // The polite 요 after them: 저는요?, 씨는요?, 학교에서요.
  for (const [k, v] of [...parts]) {
    if (/(는|은|도|만|에서|한테|에게|께|까지|부터|하고|이랑|랑|처럼|보다|로|께서|들|엔|에선|한텐|에겐)$/.test(k) && !parts.has(`${k}요`)) parts.set(`${k}요`, { after: v.after, list: [...v.list, '요'] });
  }
  return parts;
}
export const PARTICLE_OF = new Map(PARTICLES.map((p) => [p.w, p.says]));
