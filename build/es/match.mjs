// Does this English sentence use the word in the sense we teach?
const STOP = new Set('to a an the of in on at for with by be is are was were and or not it its as from up out one some any do does have has had get got make made go put take someone something somebody person thing that this who which very more most'.split(' '));
const stem = (t) => t.toLowerCase().replace(/[^a-z]/g, '').replace(/(?:ies|ied)$/, 'y').replace(/(?:ing|ed|es|s|er|ly|d|e)$/, '');
const IRR = { went: 'go', gone: 'go', bought: 'buy', thought: 'think', brought: 'bring', ate: 'eat', eaten: 'eat', drank: 'drink', wrote: 'write', written: 'write', spoke: 'speak', spoken: 'speak', said: 'say', told: 'tell', knew: 'know', known: 'know', saw: 'see', seen: 'see', came: 'come', gave: 'give', given: 'give', took: 'take', taken: 'take', left: 'leave', felt: 'feel', found: 'find', lost: 'lose', met: 'meet', paid: 'pay', sold: 'sell', sent: 'send', slept: 'sleep', sat: 'sit', stood: 'stand', taught: 'teach', understood: 'understand', woke: 'wake', won: 'win', wore: 'wear', broke: 'break', broken: 'break', chose: 'choose', fell: 'fall', forgot: 'forget', forgotten: 'forget', flew: 'fly', grew: 'grow', heard: 'hear', held: 'hold', hid: 'hide', kept: 'keep', led: 'lead', ran: 'run', rose: 'rise', stole: 'steal', stolen: 'steal', swam: 'swim', threw: 'throw', children: 'child', men: 'man', women: 'woman', people: 'person', feet: 'foot', teeth: 'tooth', wives: 'wife', lives: 'life', better: 'good', best: 'good', worse: 'bad', worst: 'bad', mice: 'mouse', sheep: 'sheep', built: 'build', caught: 'catch', drove: 'drive', fought: 'fight', spent: 'spend', began: 'begin', begun: 'begin', sang: 'sing', became: 'become', meant: 'mean', asleep: 'sleep' };
const stems = (s) => new Set((s.toLowerCase().match(/[a-z']+/g) || []).flatMap((t) => [stem(t), IRR[t] ? stem(IRR[t]) : null]).filter(Boolean));
const wanted = new Map();
// “you're welcome” is about welcome, not about you — but tú is about you.
const SELF = new Set(['i', 'you', 'your', 'youre', 'he', 'she', 'we', 'they', 'me', 'my', 'him', 'her', 'his', 'their', 'our'].flatMap((x) => [x, stem(x)]));
const want = (w) => {
  if (!wanted.has(w)) {
    const all = w.m.flatMap((g) => (g.replace(/\([^)]*\)/g, ' ').match(/[a-zA-Z']+/g) || []).filter((t) => !STOP.has(t.toLowerCase())).map(stem)).filter((x) => x.length > 1);
    const about = all.filter((x) => !SELF.has(x));
    wanted.set(w, new Set(about.length ? about : all));
  }
  return wanted.get(w);
};
/** The English says one of its meanings outright — not just nothing against it. */
export const names = (w, en) => want(w).size > 0 && fits(w, en);
/** @param {{m:string[]}} w @param {string} en */
export function fits(w, en) {
  const need = want(w);
  if (!need.size) return true;
  const have = stems(en);
  return [...need].some((g) => have.has(g));
}
