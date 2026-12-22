// Quick drills over a whole level's words or kanji.
//
// Distinct from Review on purpose: Review is your SRS deck, scheduled and
// consequential. This is a no-stakes pass over the level — shuffle, quiz
// yourself, match pairs — without touching your scheduling. Getting something
// wrong here just offers to add it to your real deck.
import * as data from '../data.js';
import * as store from '../store.js';
import { esc, wordHTML, wordPlain, nameOf, toast, buzz, speak, canSpeak, openWordSheet, cycleSpeechRate, rateLabel } from '../ui.js';
import { newCard } from '../srs.js';
import { swipeable, swipeHint } from '../swipe.js';
import { Picker, STRIKES, strikesHTML, rightFx, wrongFx, gameOverFx, best, recordRun } from '../quizgame.js';
import { openKanjiSheet, sayable, meaning as kanjiMeaning } from '../kanji.js';
import { L } from '../lang/index.js';

export const MODES = [
  { id: 'list', label: 'List' },
  { id: 'cards', label: 'Flashcards' },
  { id: 'quiz', label: 'Quiz' },
  { id: 'match', label: 'Match' },
  { id: 'listen', label: 'Listen' },
];

const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const sample = (a, n, not) => shuffle(a.filter((x) => x !== not)).slice(0, n);

/** Normalises a word or a kanji into the one shape every drill renders. */
function asCard(x, kind) {
  if (kind === 'kanji') {
    return {
      key: `kanji:${x.c}`,
      front: x.c,
      plain: esc(x.c),        // as a question: no reading aid
      full: esc(x.c),         // as an answer
      reading: L.char.short(x),
      speak: sayable(x),
      meaning: kanjiMeaning(x),
      sub: L.char.sub(x),
      raw: x,
    };
  }
  return {
    key: `vocab:${x.id}`,
    front: x.w,
    // Two words may look the same (배, a ship and a pear): then the question says which.
    plain: wordPlain(x) + (x.h ? `<span class="word-hint">${esc(x.h)}</span>` : ''),
    full: wordHTML(x),
    reading: x.r,
    speak: { w: x.w, r: x.r || x.w },
    meaning: (x.m || []).slice(0, 3).join(', '),
    sub: x.cls || '',
    raw: x,
  };
}

export const modeBar = (mode, base) => `
  <div class="seg modebar" role="group" aria-label="Mode">
    ${MODES.map((m) => `<a href="#${base}/${m.id}" aria-pressed="${m.id === mode}">${m.label}</a>`).join('')}
  </div>`;

/**
 * @param opts.kind 'vocab' | 'kanji'
 * @param opts.items the level's raw list
 */
export function runDrill({ mode, kind, items, view, signal, lv, base }) {
  const cards = items.map((x) => asCard(x, kind));
  const bar = modeBar(mode, base);
  const openDetail = (c) => (kind === 'kanji' ? openKanjiSheet(c.raw) : openWordSheet(nameOf(c.raw)));

  if (mode === 'cards') return flashcards({ bar, cards, view, signal, openDetail, kind, lv });
  if (mode === 'quiz') return quiz({ bar, cards, view, signal, openDetail, kind, lv });
  if (mode === 'match') return match({ bar, cards, view, signal, kind });
  if (mode === 'listen') return listenDrill({ bar, cards, view, signal, openDetail, kind });
  return null;   // 'list' is rendered by the caller
}

// ---------------------------------------------------------------- flashcards
function flashcards({ bar, cards, view, signal, openDetail, kind, lv }) {
  let deck = shuffle(cards);
  let i = 0, shown = false, seen = 0;

  const paint = () => {
    if (signal?.aborted) return;
    const c = deck[i];
    view.innerHTML = `${bar}
      <div class="review-top" style="margin-top:12px">
        <span>${i + 1} / ${deck.length}</span>
        <span class="bar" style="flex:1"><i style="width:${(i / deck.length) * 100}%"></i></span>
        <button class="btn btn-sm" id="reshuffle">Shuffle</button>
      </div>
      <button class="review-card" id="face" style="width:100%;margin-top:10px">
        <div class="jp-lg" ${L.attr}>${shown ? c.full : c.plain}</div>
        ${shown ? `
          <div class="jp-md muted" ${kind === 'kanji' ? L.attr : L.readingAttr}>${esc(c.reading)}</div>
          <div style="font-size:18px;font-weight:650">${esc(c.meaning)}</div>
          ${c.sub ? `<div class="small faint">${esc(c.sub)}</div>` : ''}
        ` : '<div class="small faint">tap to flip</div>'}
      </button>
      <div class="row" style="margin-top:12px;gap:8px">
        <button class="btn" id="prev" ${i === 0 ? 'disabled' : ''}>←</button>
        ${canSpeak() ? '<button class="btn" id="say">🔊</button><button class="btn" id="rate">' + rateLabel() + '</button>' : ''}
        <button class="btn btn-block btn-primary" id="next">${i >= deck.length - 1 ? 'Start over' : 'Next'}</button>
      </div>
      <button class="btn btn-block btn-ghost" style="margin-top:8px" id="detail">Full details</button>
      ${i < 2 ? swipeHint('next', 'previous') : ''}
      <p class="small faint center" style="margin-top:10px">
        A no-pressure pass over ${esc(lv)}. Nothing here changes your review schedule.</p>`;

    view.querySelector('#face').addEventListener('click', () => {
      if (!shown) { shown = true; seen++; paint(); if (c.speak) speak(c.speak); }
      else openDetail(c);
    }, { signal });
    view.querySelector('#say')?.addEventListener('click', () => speak(c.speak), { signal });
    view.querySelector('#rate')?.addEventListener('click', (e) => { e.currentTarget.textContent = rateLabel(cycleSpeechRate()); speak(c.speak); }, { signal });
    view.querySelector('#detail').addEventListener('click', () => openDetail(c), { signal });
    const prev = () => { i = Math.max(0, i - 1); shown = false; paint(); };
    const next = () => {
      if (i >= deck.length - 1) { deck = shuffle(cards); i = 0; } else i++;
      shown = false; paint();
    };
    view.querySelector('#prev').addEventListener('click', prev, { signal });
    view.querySelector('#next').addEventListener('click', next, { signal });
    view.querySelector('#reshuffle').addEventListener('click', () => { deck = shuffle(cards); i = 0; shown = false; paint(); }, { signal });
    swipeable(view.querySelector('#face'), {
      onForward: next, onBack: i > 0 ? prev : null, forwardLabel: 'next', backLabel: 'back', signal,
    });
  };
  paint();
}

// ---------------------------------------------------------------- quiz
/**
 * Four choices, both directions, three strikes — the same game as the kana
 * quiz. Nothing comes back twice in a row, a miss returns a few questions
 * later, and the best run per level is kept in progress.
 */
function quiz({ bar, cards, view, signal, openDetail, kind, lv }) {
  const usable = cards.filter((c) => c.front && c.meaning);
  if (usable.length < 4) { view.innerHTML = `${bar}<div class="empty"><p>Not enough items to quiz.</p></div>`; return; }
  const id = `${kind === 'kanji' ? 'kanji' : 'words'}:${lv}`;
  const label = `${lv} ${kind === 'kanji' ? L.char.many : 'words'}`;
  let picker, score, strikes, asked, missed, top, timer, over, cont;
  const disarm = () => { clearTimeout(timer); cont?.abort(); cont = null; };

  const start = async () => {
    picker = new Picker(usable, (c) => c.key);
    score = 0; strikes = 0; asked = 0; missed = []; over = false;
    top = await best(id);
    if (!signal?.aborted) ask();
  };

  /** Three wrong answers that cannot be confused with the right one by their label. */
  const distractors = (c, toJa) => {
    let pool = usable.filter((x) => x !== c);
    // "Which kanji means X?" is only a test of reading the glyph if the wrong
    // ones look about as busy as the right one.
    if (kind === 'kanji' && toJa && c.raw.s) {
      const near = pool.filter((x) => Math.abs((x.raw.s || 0) - c.raw.s) <= 2);
      if (near.length >= 8) pool = near;
    }
    const text = (x) => (toJa ? x.front : x.meaning);
    const out = [];
    for (const o of shuffle(pool)) {
      if (out.length >= 3) break;
      if (text(o) === text(c) || out.some((y) => text(y) === text(o))) continue;
      out.push(o);
    }
    return out;
  };

  const ask = () => {
    if (signal?.aborted || over) return;
    disarm();
    const c = picker.next();
    // Mostly recognition, sometimes recall.
    const toJa = Math.random() < 0.4;
    const opts = shuffle([c, ...distractors(c, toJa)]);

    view.innerHTML = `${bar}
      <div class="qz-head">
        <span class="qz-score"><span>score <b>${score}</b></span><span>best ${Math.max(top, score)}</span></span>
        ${strikesHTML(strikes)}
      </div>
      <div class="qz-stage">
        <div class="review-card qz-card" id="card">
          <div class="qz-prompt">${toJa ? 'Which one means this?' : (kind === 'kanji' ? L.char.quizAsk : 'What does this mean?')}</div>
          ${toJa
            ? `<div style="font-size:21px;font-weight:650">${esc(c.meaning)}</div>`
            : `<div class="${kind === 'kanji' ? 'qz-glyph' : 'jp-lg'}" ${L.attr}>${c.plain}</div>`}
          <div class="qz-reveal" id="reveal" hidden></div>
        </div>
      </div>
      <div class="qz-options ${toJa ? '' : 'qz-one-col'}" id="opts">
        ${opts.map((o) => `<button class="btn qz-opt ${toJa ? 'jp' : ''}" ${toJa ? L.attr : ''}
          data-k="${esc(o.key)}">${toJa ? esc(o.front) : esc(o.meaning)}</button>`).join('')}
      </div>`;

    const opts$ = view.querySelector('#opts');
    opts$.addEventListener('click', (e) => {
      const b = e.target.closest('[data-k]');
      if (!b || opts$.getAttribute('aria-disabled') === 'true') return;
      opts$.setAttribute('aria-disabled', 'true');
      asked++;
      const ok = b.dataset.k === c.key;
      picker.result(c, ok);
      if (c.speak) speak(c.speak);
      if (ok) {
        score++;
        rightFx(b);
        const s = view.querySelector('.qz-score b');
        if (s) s.textContent = String(score);
        timer = setTimeout(ask, 600);
        return;
      }
      strikes++;
      if (!missed.includes(c)) missed.push(c);
      wrongFx({
        card: view.querySelector('#card'), picked: b,
        answer: opts$.querySelector(`[data-k="${CSS.escape(c.key)}"]`),
        strikes: view.querySelector('.qz-strikes'),
      });
      const reveal = view.querySelector('#reveal');
      reveal.hidden = false;
      reveal.innerHTML = `<b ${L.attr}>${esc(c.front)}</b>${c.reading && c.reading !== c.front ? ` <span ${kind === 'kanji' ? L.attr : L.readingAttr}>${esc(c.reading)}</span>` : ''} — ${esc(c.meaning)}`;
      if (strikes >= STRIKES) { timer = setTimeout(gameOver, 1500); return; }
      view.insertAdjacentHTML('beforeend', '<p class="qz-tapon">tap anywhere to continue</p>');
      timer = setTimeout(ask, 2300);
      const mine = new AbortController();
      cont = mine;
      setTimeout(() => {
        if (!mine.signal.aborted && !signal?.aborted) view.addEventListener('click', ask, { once: true, signal: mine.signal });
      }, 250);
    }, { signal });
  };

  const gameOver = async () => {
    if (signal?.aborted) return;
    over = true;
    disarm();
    gameOverFx();
    const r = await recordRun(id, label, { score, asked });
    if (signal?.aborted) return;
    view.innerHTML = `${bar}
      <div class="qz-head" style="justify-content:center">${strikesHTML(STRIKES)}</div>
      <div class="card qz-over" style="margin-top:12px">
        <div class="small faint">Three strikes — game over</div>
        <div class="qz-over-n" style="margin-top:10px">${score}</div>
        <div class="small muted">${r.isNew ? '<span class="qz-new">NEW BEST</span>' : `best ${r.best}`} · ${esc(label)}</div>
        ${missed.length ? `<div class="small faint" style="margin-top:16px">Missed — tap for details</div>
          <div class="qz-missed">${missed.map((c) => `<button class="btn" data-k="${esc(c.key)}">
            <span ${L.attr}>${esc(c.front)}</span>&nbsp;<span class="small muted">${esc(c.meaning.split(',')[0])}</span></button>`).join('')}</div>` : ''}
      </div>
      ${missed.length ? `<button class="btn btn-block" id="addMissed" style="margin-top:12px">
        Add the ${missed.length} I missed to my reviews</button>` : ''}
      <button class="btn btn-primary btn-block" id="again" style="margin-top:8px">Play again</button>`;
    view.querySelector('#again').addEventListener('click', start, { signal });
    view.querySelector('.qz-missed')?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-k]');
      const c = b && missed.find((m) => m.key === b.dataset.k);
      if (c) openDetail(c);
    }, { signal });
    view.querySelector('#addMissed')?.addEventListener('click', async (e) => {
      e.currentTarget.disabled = true;
      const n = await addToDeck(missed, kind, lv);
      toast(n ? `${n} added to your reviews` : 'Already in your reviews');
    }, { signal });
  };

  signal?.addEventListener('abort', disarm);
  start();
}

// ---------------------------------------------------------------- match
function match({ bar, cards, view, signal, kind }) {
  const SIZE = 5;
  let round = 0, solved = 0;
  let pool = shuffle(cards);
  let picked = null;
  let done = new Set();
  let current = [];

  const deal = () => {
    current = pool.slice(round * SIZE, round * SIZE + SIZE);
    if (current.length < SIZE) { pool = shuffle(cards); round = 0; current = pool.slice(0, SIZE); }
    done = new Set();
    picked = null;
    paint();
  };

  const paint = () => {
    if (signal?.aborted) return;
    const left = current;
    const rightCol = shuffle(current);
    view.innerHTML = `${bar}
      <p class="small faint" style="margin:12px 2px">Tap a word, then its meaning. ${solved} pairs matched.</p>
      <div class="match-grid">
        <div class="stack">
          ${left.map((c) => `<button class="btn match-cell jp-sm" ${L.attr} data-side="l" data-k="${esc(c.key)}"
            ${done.has(c.key) ? 'data-done="1"' : ''}>${esc(c.front)}</button>`).join('')}
        </div>
        <div class="stack">
          ${rightCol.map((c) => `<button class="btn match-cell" data-side="r" data-k="${esc(c.key)}"
            ${done.has(c.key) ? 'data-done="1"' : ''}>${esc(c.meaning.split(',')[0])}</button>`).join('')}
        </div>
      </div>
      ${done.size === current.length ? `<button class="btn btn-block btn-primary" style="margin-top:14px" id="more">Next five</button>` : ''}`;

    view.querySelectorAll('.match-cell').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.done) return;
      if (!picked) { picked = b; b.style.borderColor = 'var(--indigo)'; return; }
      if (picked === b) { picked.style.borderColor = ''; picked = null; return; }
      if (picked.dataset.side === b.dataset.side) { picked.style.borderColor = ''; picked = b; b.style.borderColor = 'var(--indigo)'; return; }
      const ok = picked.dataset.k === b.dataset.k;
      if (ok) {
        done.add(b.dataset.k); solved++;
        [picked, b].forEach((x) => { x.dataset.done = '1'; x.style.borderColor = 'var(--green)'; });
        buzz(8);
        const c = current.find((x) => x.key === b.dataset.k);
        if (c?.speak) speak(c.speak);
        picked = null;
        if (done.size === current.length) setTimeout(() => { if (!signal?.aborted) { round++; paint(); } }, 500);
      } else {
        b.style.borderColor = 'var(--accent)';
        const p = picked;
        buzz(20);
        setTimeout(() => { b.style.borderColor = ''; p.style.borderColor = ''; }, 500);
        picked = null;
      }
    }, { signal }));

    view.querySelector('#more')?.addEventListener('click', () => { round++; deal(); }, { signal });
  };
  deal();
}

// ---------------------------------------------------------------- listen
function listenDrill({ bar, cards, view, signal, openDetail, kind }) {
  if (!canSpeak()) {
    view.innerHTML = `${bar}<div class="empty"><div class="empty-mark">${L.icon.listen}</div>
      <p><b>No ${L.name} voice on this device.</b></p>
      <p class="small" style="margin-top:8px">${L.ttsHelp}</p></div>`;
    return;
  }
  let asked = 0, right = 0;
  const ask = () => {
    if (signal?.aborted) return;
    const c = cards[Math.floor(Math.random() * cards.length)];
    const opts = shuffle([c, ...sample(cards, 3, c)]);
    view.innerHTML = `${bar}
      <div class="review-top" style="margin-top:12px">
        <span>${right}/${asked}</span>
        <span class="bar" style="flex:1"><i style="width:${asked ? (right / asked) * 100 : 0}%"></i></span>
      </div>
      <div class="review-card" style="margin-top:10px">
        <div class="small faint">Listen and pick what you heard</div>
        <button class="vbar-btn listen-play" id="replay" aria-label="Play again" style="margin:6px auto">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 9v6h4l5 4V5L8 9H4zm12.5 3a4.5 4.5 0 00-2.5-4v8a4.5 4.5 0 002.5-4z"/></svg>
        </button>
      </div>
      <div class="stack" style="margin-top:12px" id="opts">
        ${opts.map((o) => `<button class="btn btn-block jp-sm" ${L.attr} data-k="${esc(o.key)}"
          style="min-height:54px">${esc(o.front)}<span class="small faint" style="display:block;font-family:var(--ui)">${esc(o.meaning.split(',')[0])}</span></button>`).join('')}
      </div>`;
    speak(c.speak);
    view.querySelector('#replay').addEventListener('click', () => speak(c.speak), { signal });
    view.querySelector('#opts').addEventListener('click', (e) => {
      const b = e.target.closest('[data-k]');
      if (!b) return;
      asked++;
      const ok = b.dataset.k === c.key;
      if (ok) right++;
      b.style.borderColor = ok ? 'var(--green)' : 'var(--accent)';
      if (!ok) view.querySelector(`[data-k="${CSS.escape(c.key)}"]`).style.borderColor = 'var(--green)';
      buzz(ok ? 8 : 20);
      setTimeout(() => { if (!signal?.aborted) ask(); }, ok ? 600 : 1600);
    }, { once: true, signal });
  };
  ask();
}

/** Put the things you got wrong into the real SRS deck. */
async function addToDeck(list, kind, lv) {
  const existing = new Set((await store.all('cards')).map((c) => c.key));
  const add = [];
  for (const c of list) {
    const key = kind === 'kanji' ? `kanji:${c.raw.c}:rec` : `vocab:${c.raw.id}:rec`;
    if (existing.has(key)) continue;
    add.push(kind === 'kanji'
      ? newCard(key, `kanji:${lv}`, {
        word: c.raw.c, reading: c.reading, meaning: c.meaning, kanji: c.raw.c, kanjiId: c.raw.id, lv, ord: -Date.now(),
      })
      : newCard(key, `level:${lv}`, { word: c.raw.w, reading: c.raw.r, vocabId: c.raw.id, lv, ord: -Date.now() }));
  }
  if (add.length) await store.putMany('cards', add);
  if (add.length) window.dispatchEvent(new CustomEvent('nihongo:progress'));
  return add.length;
}
