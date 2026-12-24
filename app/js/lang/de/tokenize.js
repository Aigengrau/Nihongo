// Cutting German into words. Spaces do most of it. What is left is putting back
// together what German takes apart — “ich stehe um sechs auf” is aufstehen —
// and telling each word what its clause expects: after “hat” a participle at the
// end, after “kann” an infinitive.
import { best, analyse, phraseAt, wordOf, partOf, resetMemo, isFront, joined, selfOf, HAVE, BE, MODAL, BECOME } from './dict.js';
import { key } from './text.js';

const W = 'A-Za-zÀ-ÖØ-öø-ÿẞ';
const CUT = new RegExp(`([${W}]+(?:[-'’][${W}]+)*['’]?)|([0-9]+(?:[.:,][0-9]+)*(?:er|[.%])?(?![${W}]))|(\\s+)|([^\\s${W}0-9]+)`, 'g');
const set = (s) => new Set(s.split(' '));
const DET = set('der die das den dem des ein eine einen einem einer eines kein keine keinen keinem keiner keines mein meine meinen meinem meiner meines dein deine deinen deinem deiner sein seine seinen seinem seiner seines ihr ihre ihren ihrem ihrer ihres unser unsere unseren unserem unserer euer eure euren eurem dieser diese dieses diesen diesem jeder jede jedes jeden jedem jener jene im am zum zur beim vom ins ans mit von zu bei nach aus für ohne durch gegen um in an auf über unter vor hinter neben zwischen');
const PREP = set('mit von zu bei nach aus für ohne durch gegen um in an auf über unter vor hinter neben zwischen im am zum zur beim vom ins ans seit wegen trotz während');
const LINKS = set('und oder aber sondern denn als wie bis');
const SUB = set('dass weil wenn ob als obwohl damit bevor nachdem während bis da falls sobald solange indem sodass der die das den dem denen dessen deren was wer wo wie warum wann woher wohin welche welcher welches');
const SELF = { ich: ['mich', 'mir'], du: ['dich', 'dir'], wir: ['uns'], ihr: ['euch'] };
const STOP = /[.!?;:,–—…()„“”"«»]/;

export const resetTokenizerCache = () => resetMemo();

/** The words of one clause, in the order they stand -> their readings. */
function readClause(ws, opens) {
  const low = ws.map((w) => key(w.s));
  const n = ws.length;
  // The end of the clause, or of the half before “und”.
  const last = (i) => i === n - 1 || LINKS.has(low[i + 1]) || (low[i + 1] === 'zu' && i + 2 < n && !/^\p{Lu}/u.test(ws[i + 2].s) && low[i + 2].endsWith('n'));
  const cap = (i) => i < n && /^\p{Lu}/u.test(ws[i].s);
  const sub = opens !== '^' && SUB.has(low[0]) || (opens === '^' && /^(?:dass|weil|wenn|ob|obwohl|bevor|nachdem|falls|sobald|solange|als|während|damit)$/.test(low[0]) && low[0] !== 'während');
  let part = -1; let inf = -1;             // where a helper stood
  const out = ws.map((w, i) => {
    let c = '';
    if (i === 0) c += opens;
    if (last(i)) c += 'E';
    const after = i ? low[i - 1] : '';
    // The noun a word stands before, at most one describing word away.
    if (cap(i + 1) || (cap(i + 2) && !DET.has(low[i + 1]) && /(?:e|en|er|es|em)$/.test(low[i + 1] || ''))) c += 'N';
    if (DET.has(after) && !(i === 1 && /^(?:das|der|die)$/.test(after) && !c.includes('N'))) c += 'D';
    if (after === 'ich' || low[i + 1] === 'ich') c += 'I';
    const next = low[i + 1];
    if ((last(i) && part >= 0) || (next && (HAVE.has(next) || BE.has(next) || BECOME.has(next)) && i === n - 2) || (after && next === 'worden')) c += part >= 0 && HAVE.has(low[part]) || HAVE.has(next) ? 'PH' : 'PB';
    else if ((last(i) && inf >= 0) || (after === 'zu' && !cap(i) && !w.s.endsWith('e')) || (next && MODAL.has(next) && i === n - 2)) c += 'F';
    // Second place in a statement, last in a clause that opens with weil or dass.
    else if ((i === 1 && !sub && !PREP.has(low[0]) && (!DET.has(low[0]) || (/^(?:das|der|die|es)$/.test(low[0]) && !c.includes('N')))) || (sub && last(i)) || /^(?:ich|du|er|sie|es|wir|ihr|man|wer)$/.test(after)) c += 'V';
    if (HAVE.has(low[i]) || BE.has(low[i]) || BECOME.has(low[i])) part = i;
    if (MODAL.has(low[i])) inf = i;
    if (LINKS.has(low[i])) { part = -1; inf = -1; }
    return { ctx: c || '.', b: best(w.s, c || '.') };
  });
  // ---- a front piece at the end finds its verb
  for (let i = 1; i < n; i++) {
    if (!last(i) || cap(i) || !isFront(low[i])) continue;
    for (let v = i - 1; v >= 0; v--) {
      if (LINKS.has(low[v]) && low[v] !== 'als' && low[v] !== 'wie' && v !== 0) break;
      if (out[v].done) continue;
      let verb;
      for (const c of analyse(ws[v].s, out[v].ctx)) {
        if (partOf(c.i) !== 'verb' || !c.codes?.some((x) => /^(?:pres|pret|k1|k2|cmd|inf)/.test(x))) continue;
        verb = joined(low[i], c.i);
        // “Mach das Fenster auf” — but not a noun, and not a word the clause knows better.
        if (verb !== undefined && (!out[v].b || partOf(out[v].b.i) === 'verb' || v === 0)) break;
        verb = undefined;
      }
      if (verb === undefined) continue;
      out[v] = { ...out[v], b: { i: verb }, done: 1 };
      out[i] = { ...out[i], b: { i: verb }, done: 1 };
      break;
    }
  }
  // ---- sich: ich freue mich
  const own = low.includes('sich') || Object.entries(SELF).some(([who, me]) => low.includes(who) && me.some((x) => low.includes(x)));
  if (own || low.some((x) => /^(?:dich|euch)$/.test(x))) {
    for (const o of out) if (o.b && partOf(o.b.i) === 'verb') { const s = selfOf(o.b.i); if (s !== undefined) o.b = { i: s }; }
  }
  return out.map((o) => o.b);
}

/** @returns {{s:string, i:number, kind:string, base?:string, made?:number}[]} */
export function tokenize(text) {
  const src = String(text ?? '');
  const runs = [...src.matchAll(CUT)].map((m) => ({ s: m[0], i: m.index, word: !!m[1], space: !!m[3] }));
  const out = [];
  let ws = [];
  let opens = '^';
  let held = [];                           // everything of the clause so far, words and spaces
  const flush = () => {
    const read = ws.length ? readClause(ws, opens) : [];
    let n = 0;
    for (const h of held) {
      if (h.phrase !== undefined) { out.push({ s: h.s, i: h.i, kind: 'word', base: wordOf(h.phrase) }); continue; }
      if (!h.word) { out.push({ s: h.s, i: h.i, kind: 'punct' }); continue; }
      const b = read[n++];
      out.push(b ? { s: h.s, i: h.i, kind: 'word', base: wordOf(b.i), ...(b.made ? { made: 1 } : {}) } : { s: h.s, i: h.i, kind: 'unknown' });
    }
    ws = []; held = [];
  };
  for (let n = 0; n < runs.length; n++) {
    const r = runs[n];
    if (!r.word) {
      held.push(r);
      if (!r.space && STOP.test(r.s)) { const had = ws.length; flush(); opens = /[.!?:…„“"»«]/.test(r.s) ? '^' : had || opens !== '^' ? ',' : opens; }
      continue;
    }
    const run = [r];
    for (let m = n + 1; m + 1 < runs.length && run.length < 7 && runs[m].space && runs[m + 1].word; m += 2) run.push(runs[m + 1]);
    const ph = run.length > 1 ? phraseAt(run.map((x) => x.s), 0) : null;
    if (ph) {
      const last = run[ph.n - 1];
      held.push({ s: src.slice(r.i, last.i + last.s.length), i: r.i, phrase: ph.i });
      n += (ph.n - 1) * 2;
      if (!ws.length && opens === '^') opens = '.';
      continue;
    }
    held.push(r); ws.push(r);
  }
  flush();
  return out;
}

/** The same, cut at the given places as well, with some stretches kept whole
 *  (the Shorts subtitles say where). */
export function splitAt(text, breaks, lookup, keep = null) {
  if (!breaks?.length && !keep?.length) return tokenize(text);
  const cuts = [...new Set([...(breaks || []), ...(keep || []).flat(), text.length])].sort((x, y) => x - y);
  const out = [];
  let from = 0;
  for (const c of cuts) {
    if (c <= from) continue;
    const s = text.slice(from, c);
    if (keep?.some(([a, b]) => a === from && b === c)) {
      const b = best(s);
      out.push({ s, i: from, kind: 'word', base: b ? wordOf(b.i) : s });
    } else for (const t of tokenize(s)) out.push({ ...t, i: t.i + from });
    from = c;
  }
  return out;
}
