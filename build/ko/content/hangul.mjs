// The stage before T1: Hangul. Twenty-four letters, stacked into blocks, and
// what happens to them at the end of a block and where two blocks meet.
// what is written, what it sounds like, how to say it, note, words [w, English], mixed up with, what to say
const L = (iso, r, how, note, x, confuse = [], say = '', more = {}) => ({ iso, r, how, note, x, confuse, say, ...more });
const twin = { noQuiz: 1 };          // sounds like another one here, so “which is this sound?” has two answers

export const ROWS = [
  ['vowel', 'Six vowels to start with', 'Every vowel is a long line with a short one on it, or just the line. Which side the short one sits on is all that changes.', [
    L('ㅏ', 'a', 'As in “father”, but short.', 'The short stroke points right, away from the consonant: 가.', [['나', 'I, me'], ['바다', 'sea']], ['ㅓ', 'ㅑ'], '아'),
    L('ㅓ', 'eo', 'Between the o of “long” and the u of “cup”. Lips relaxed, not round.', 'Written eo in our letters, which misleads everyone: it is one sound.', [['너', 'you'], ['머리', 'head; hair']], ['ㅏ', 'ㅗ', 'ㅕ'], '어'),
    L('ㅗ', 'o', 'As in “more”, lips round and pushed forward.', 'The short stroke points up.', [['오', 'five'], ['소', 'cow']], ['ㅜ', 'ㅓ', 'ㅛ'], '오'),
    L('ㅜ', 'u', 'As in “moon”, lips round.', 'The short stroke points down.', [['구', 'nine'], ['우유', 'milk']], ['ㅗ', 'ㅡ', 'ㅠ'], '우'),
    L('ㅡ', 'eu', 'Say “oo” and pull your lips flat, as if smiling.', 'No English word has it. Foreign words are full of it: 버스, 크리스마스.', [['그림', 'picture'], ['기쁘다', 'glad']], ['ㅜ', 'ㅣ'], '으'),
    L('ㅣ', 'i', 'As in “see”, but short.', '', [['이', 'this; two; tooth'], ['비', 'rain']], ['ㅡ', 'ㅏ'], '이'),
  ]],
  ['vowel', 'One more stroke puts a y in front', 'ㅏ is a, ㅑ is ya. It works for all four.', [
    L('ㅑ', 'ya', 'As in “yard”.', '', [['야구', 'baseball'], ['이야기', 'story, talk']], ['ㅏ', 'ㅕ'], '야'),
    L('ㅕ', 'yeo', 'A y in front of ㅓ: near “yaw”.', '', [['여자', 'woman'], ['여름', 'summer']], ['ㅓ', 'ㅑ', 'ㅛ'], '여'),
    L('ㅛ', 'yo', 'As in “yo-yo”.', 'You will hear it at the end of nearly every polite sentence: -요.', [['요리', 'cooking'], ['교실', 'classroom']], ['ㅗ', 'ㅠ'], '요'),
    L('ㅠ', 'yu', 'As in “you”.', '', [['우유', 'milk'], ['휴지', 'tissue']], ['ㅜ', 'ㅛ'], '유'),
  ]],
  ['vowel', 'Two that sound the same', 'In Seoul today ㅐ and ㅔ are one sound, the e of “bed”. Only the spelling tells 개 (dog) from 게 (crab), and Koreans ask each other which one it is.', [
    L('ㅐ', 'ae', 'As in “bed”.', 'ㅏ and ㅣ pushed together.', [['개', 'dog'], ['배', 'pear; ship; belly']], ['ㅔ'], '애'),
    L('ㅔ', 'e', 'As in “bed”.', 'ㅓ and ㅣ pushed together.', [['네', 'yes'], ['어제', 'yesterday']], ['ㅐ'], '에', twin),
    L('ㅒ', 'yae', 'As in “yes”. Rare.', 'Mostly in 얘기, the short form of 이야기.', [['얘기', 'talk']], ['ㅖ'], '얘'),
    L('ㅖ', 'ye', 'As in “yes”.', 'Behind a consonant it is usually said as a plain e: 시계 sounds like 시게.', [['예', 'yes'], ['시계', 'clock, watch']], ['ㅒ'], '예', twin),
  ]],
  ['consonant', 'Ten plain consonants', 'At the start of a word ㄱ ㄷ ㅂ ㅈ sound close to k, t, p, ch said softly. Between vowels they turn into g, d, b, j.', [
    L('ㄱ', 'g / k', 'Softer than k at the start, g between vowels.', 'The shape is the tongue raised at the back of the mouth.', [['가방', 'bag'], ['고기', 'meat']], ['ㅋ', 'ㄴ'], '가'),
    L('ㄴ', 'n', 'As in “no”.', 'The tongue touching behind the teeth.', [['나무', 'tree'], ['누나', 'older sister (of a man)']], ['ㄱ', 'ㄹ'], '나'),
    L('ㄷ', 'd / t', 'Softer than t at the start, d between vowels.', 'ㄴ with a lid on.', [['다리', 'leg; bridge'], ['바다', 'sea']], ['ㅌ', 'ㄹ'], '다'),
    L('ㄹ', 'r / l', 'One tap, like the tt in American “water”. At the end of a block, an l.', 'Never the English r.', [['라디오', 'radio'], ['거리', 'street']], ['ㄷ', 'ㄴ'], '라'),
    L('ㅁ', 'm', 'As in “me”.', 'A closed mouth.', [['모자', 'hat'], ['어머니', 'mother']], ['ㅂ', 'ㅇ'], '마'),
    L('ㅂ', 'b / p', 'Softer than p at the start, b between vowels.', '', [['바람', 'wind'], ['비', 'rain']], ['ㅍ', 'ㅁ'], '바'),
    L('ㅅ', 's', 'A light s. Before i it is “sh”: 시 is said shi.', '', [['사다', 'to buy'], ['시계', 'clock, watch']], ['ㅈ', 'ㅆ'], '사'),
    L('ㅇ', 'silent', 'At the start of a block it is silent: it only fills the space, so that 아 is just a. At the end of a block it is ng.', 'Every block must open with a consonant, and this is the one that says nothing.', [['아이', 'child'], ['오이', 'cucumber']], ['ㅎ', 'ㅁ'], '아'),
    L('ㅈ', 'j / ch', 'Softer than ch at the start, j between vowels.', '', [['자다', 'to sleep'], ['모자', 'hat']], ['ㅊ', 'ㅅ'], '자'),
    L('ㅎ', 'h', 'As in “he”. Between vowels almost nothing is left of it.', '', [['하나', 'one'], ['호수', 'lake']], ['ㅇ', 'ㅊ'], '하'),
  ]],
  ['consonant', 'Four with a puff of air', 'One more line, one more puff. Hold a sheet of paper in front of your mouth: it moves for these and hardly for the plain ones.', [
    L('ㅋ', 'k', 'As in “key”, with a strong puff.', 'ㄱ with a line.', [['커피', 'coffee'], ['코', 'nose']], ['ㄱ', 'ㄲ'], '카'),
    L('ㅌ', 't', 'As in “tea”, with a strong puff.', 'ㄷ with a line.', [['타다', 'to ride'], ['토끼', 'rabbit']], ['ㄷ', 'ㄸ'], '타'),
    L('ㅍ', 'p', 'As in “pie”, with a strong puff.', '', [['포도', 'grapes'], ['피아노', 'piano']], ['ㅂ', 'ㅃ'], '파'),
    L('ㅊ', 'ch', 'As in “cheese”, with a strong puff.', 'ㅈ with a line on top.', [['차', 'tea; car'], ['친구', 'friend']], ['ㅈ', 'ㅉ'], '차'),
  ]],
  ['consonant', 'Five tight ones', 'Written double. No air at all: tighten the throat as if lifting something, and let the sound pop.', [
    L('ㄲ', 'kk', 'The k of “sky”, tighter.', '', [['토끼', 'rabbit'], ['꼬리', 'tail']], ['ㄱ', 'ㅋ'], '까'),
    L('ㄸ', 'tt', 'The t of “stay”, tighter.', '', [['딸기', 'strawberry'], ['또', 'again']], ['ㄷ', 'ㅌ'], '따'),
    L('ㅃ', 'pp', 'The p of “spy”, tighter.', '', [['아빠', 'dad'], ['오빠', 'older brother (of a woman)']], ['ㅂ', 'ㅍ'], '빠'),
    L('ㅆ', 'ss', 'A hissed, tight s.', '', [['쓰다', 'to write; to use'], ['씨', 'Mr, Ms (after a name)']], ['ㅅ', 'ㅉ'], '싸'),
    L('ㅉ', 'jj', 'A tight j with no air.', '', [['짜다', 'salty'], ['진짜', 'really']], ['ㅈ', 'ㅊ'], '짜'),
  ]],
  ['vowel2', 'Vowels made of two', 'ㅗ or ㅜ first, then another vowel, said in one breath with a w. ㅙ, ㅚ and ㅞ are all “we” today.', [
    L('ㅘ', 'wa', 'ㅗ + ㅏ: as in “wander”.', '', [['과자', 'biscuits, snacks'], ['사과', 'apple']], ['ㅝ'], '와'),
    L('ㅝ', 'wo', 'ㅜ + ㅓ: as in “wonder”.', '', [['월요일', 'Monday'], ['병원', 'hospital']], ['ㅘ'], '워'),
    L('ㅙ', 'wae', 'ㅗ + ㅐ: as in “wet”.', '', [['왜', 'why'], ['돼지', 'pig']], ['ㅞ', 'ㅚ'], '왜'),
    L('ㅚ', 'oe', 'ㅗ + ㅣ, but said “we”.', '', [['회사', 'company'], ['외국', 'foreign country']], ['ㅙ', 'ㅟ'], '외', twin),
    L('ㅞ', 'we', 'ㅜ + ㅔ: as in “wet”. Rare.', '', [['웨이터', 'waiter']], ['ㅙ'], '웨', twin),
    L('ㅟ', 'wi', 'ㅜ + ㅣ: as in “we”.', '', [['귀', 'ear'], ['가위', 'scissors']], ['ㅢ', 'ㅚ'], '위'),
    L('ㅢ', 'ui', 'ㅡ then ㅣ, sliding quickly from one to the other.', 'Behind a consonant it is just i: 희 is hi. As the word “of”, 의 is usually said 에.', [['의사', 'doctor'], ['의자', 'chair']], ['ㅟ'], '의'),
  ]],
  ['block', 'Letters stack into blocks', 'One block is one beat. Tall vowels (ㅏ ㅓ ㅣ) stand beside the consonant, flat ones (ㅗ ㅜ ㅡ) lie under it. Read these aloud.', [
    ...'나 너 노 누 가 거 고 구 다 더 도 두 라 러 로 루 마 머 모 무 바 버 보 부 사 서 소 수 자 저 조 주 하 허 호 후 비 기 시 지 그 스 크 트 차 초 카 코 타 토 파 포'.split(' ').map((s) => L(s, null, '', '', [], [], s)),
  ]],
  ['final', 'The consonant underneath', 'A block may end in a consonant, written at the bottom. However it is spelled, only seven sounds are ever heard there, and none is let go: the mouth closes and stays closed.', [
    L('악', 'ak', 'The k of “book” with the end cut off.', 'Spelled ㄱ ㅋ ㄲ, and the pairs ㄳ ㄺ.', [['책', 'book'], ['부엌', 'kitchen']], ['앋', '앙'], '악'),
    L('안', 'an', 'n, as in “sun”.', 'Spelled ㄴ, and the pairs ㄵ ㄶ.', [['산', 'mountain'], ['눈', 'eye; snow']], ['암', '앙'], '안'),
    L('앋', 'at', 'The t of “cat”, not let go.', 'Six letters end up here: ㄷ ㅌ ㅅ ㅆ ㅈ ㅊ. 옷, 꽃 and 끝 all close with the same sound.', [['옷', 'clothes'], ['꽃', 'flower']], ['악', '압'], '앋'),
    L('알', 'al', 'A clear l, tongue on the roof of the mouth.', 'Spelled ㄹ, and most pairs that begin with it: ㄼ ㄾ ㅀ.', [['달', 'moon'], ['물', 'water']], ['안'], '알'),
    L('암', 'am', 'm, as in “sum”.', 'Spelled ㅁ, and the pair ㄻ.', [['봄', 'spring'], ['밤', 'night; chestnut']], ['안', '앙'], '암'),
    L('압', 'ap', 'The p of “cup”, lips closed and kept closed.', 'Spelled ㅂ ㅍ, and the pair ㅄ.', [['밥', 'rice, a meal'], ['앞', 'front']], ['앋', '암'], '압'),
    L('앙', 'ang', 'ng, as in “song”.', 'Here ㅇ is heard at last.', [['강', 'river'], ['빵', 'bread']], ['안', '암'], '앙'),
  ]],
  ['rule', 'Where two blocks meet', 'Korean is spelled word by word and said in one flow, so the written block and the heard one part ways. Read the word, then choose how it is said.', [
    L('음악', '으막', 'A closing consonant moves over to a silent ㅇ.', 'The rule you will use in every sentence: 옷이 is 오시, 책을 is 채글.', [['음악', 'music'], ['한국어', 'Korean']], [], '음악'),
    L('읽어요', '일거요', 'Of a pair, only the second letter moves over.', '', [['읽다', 'to read'], ['앉다', 'to sit']], [], '읽어요'),
    L('좋아요', '조아요', 'ㅎ in front of a vowel is not said.', 'Of ㄶ and ㅀ only ㄴ and ㄹ are left: 많아요 is 마나요.', [['좋다', 'good'], ['많다', 'many']], [], '좋아요'),
    L('좋다', '조타', 'ㅎ next to ㄱ ㄷ ㅂ ㅈ makes them puff.', 'Either way round: 축하 is 추카.', [['좋다', 'good'], ['축하하다', 'to congratulate']], [], '좋다'),
    L('합니다', '함니다', 'ㅂ ㄷ ㄱ in front of ㄴ or ㅁ turn into ㅁ ㄴ ㅇ.', 'Every formal sentence ends like this.', [['감사합니다', 'thank you']], [], '합니다'),
    L('한국말', '한궁말', 'The same thing with ㄱ: it turns into ng.', '', [['국물', 'broth'], ['작년', 'last year']], [], '한국말'),
    L('학교', '학꾜', 'After ㄱ ㄷ ㅂ the next consonant comes out tight.', 'It is never written.', [['학교', 'school'], ['식당', 'restaurant']], [], '학교'),
    L('설날', '설랄', 'ㄴ beside ㄹ turns into ㄹ.', 'Both ways round: 연락 is 열락.', [['연락하다', 'to get in touch'], ['설날', 'Lunar New Year']], [], '설날'),
    L('독립', '동닙', 'ㄹ behind any other consonant turns into ㄴ, and then the first one changes too.', '', [['종로', 'Jongno, a street in Seoul']], [], '독립'),
    L('같이', '가치', 'ㅌ and ㄷ in front of 이 turn into ch and j.', '굳이 is 구지.', [['같이', 'together']], [], '같이'),
    L('못해요', '모태요', '못 closes with a t, and the ㅎ makes it puff.', '', [['못하다', 'cannot do']], [], '못해요'),
    L('꽃잎', '꼰닙', 'In some joined words an n slips in between.', 'There is no telling from the spelling; the word sheet shows how each word is said.', [['꽃잎', 'petal']], [], '꽃잎'),
  ]],
];

// How a learner says them: as they are spelled, or with the wrong rule.
export const TRAPS = {
  음악: ['음악', '음막', '으악'],
  읽어요: ['익어요', '이러요', '읽거요'],
  좋아요: ['조하요', '조사요', '조차요'],
  좋다: ['조다', '조따', '존타'],
  합니다: ['합니다', '한니다', '하니다'],
  한국말: ['한국말', '한굼말', '한구말'],
  학교: ['하교', '항교', '학쿄'],
  설날: ['설날', '선날', '설달'],
  독립: ['독립', '도립', '돈립'],
  같이: ['가티', '가시', '간니'],
  못해요: ['못해요', '모새요', '몬내요'],
  꽃잎: ['꼬칩', '꼬싶', '꼳칩'],
};
