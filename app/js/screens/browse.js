// Browsing surfaces: word list, kanji, kana, conjugation drill.
// Grammar has its own screen — it is taught, not just listed (screens/grammar.js).
import * as data from '../data.js';
import * as store from '../store.js';
import { esc, ruby, buzz, speak, openWordSheet } from '../ui.js';
import { stage } from '../progress.js';
import { runDrill, modeBar } from './drill.js';
import * as quiz from '../quizgame.js';
import { openKanjiSheet } from '../kanji.js';

// ---------------------------------------------------------------- words
export async function words({ params, view, setChrome, signal }) {
  const lv = params[0];
  const mode = params[1] || 'list';
  setChrome({ title: `${lv} words`, back: true });
  const [list, cards] = await Promise.all([data.vocab(lv), store.all('cards')]);
  const byVocab = new Map(cards.filter((c) => c.vocabId != null).map((c) => [c.vocabId, c]));

  if (mode !== 'list') {
    return runDrill({ mode, kind: 'vocab', items: list, view, signal, lv, base: `/words/${lv}` });
  }

  let q = '';
  const PAGE = 60;
  let shown = PAGE;

  const render = () => {
    const filtered = q
      ? list.filter((w) => w.w.includes(q) || w.r.includes(q) || w.m.some((m) => m.toLowerCase().includes(q.toLowerCase())))
      : list;
    const slice = filtered.slice(0, shown);
    view.querySelector('#list').innerHTML = slice.map((w) => {
      const st = stage(byVocab.get(w.id));
      return `<button class="wrow" data-id="${w.id}">
        <span class="wrow-main">
          <span class="wrow-jp" lang="ja">${w.f ? ruby(w.f, w.w) : esc(w.w)}</span>
          <span class="wrow-en">${esc(w.m.slice(0, 3).join(', '))}</span>
        </span>
        <span class="tile-end small">${st === 'new' ? '' : `<span class="pos-tag">${st}</span>`}</span>
      </button>`;
    }).join('') || `<p class="muted center" style="padding:30px">No matches.</p>`;
    view.querySelector('#more').hidden = filtered.length <= shown;
    view.querySelector('#count').textContent = `${filtered.length} words`;
  };

  view.innerHTML = `
    ${modeBar('list', `/words/${lv}`)}
    <input class="search" id="q" type="search" placeholder="Search Japanese or English"
      autocomplete="off" style="margin-top:12px">
    <p class="small faint" style="margin:10px 2px" id="count"></p>
    <div class="list" id="list"></div>
    <button class="btn btn-block btn-ghost" id="more" style="margin-top:12px">Show more</button>
  `;

  view.querySelector('#q').addEventListener('input', (e) => { q = e.target.value.trim(); shown = PAGE; render(); });
  view.querySelector('#more').addEventListener('click', () => { shown += PAGE; render(); });
  view.querySelector('#list').addEventListener('click', (e) => {
    const row = e.target.closest('[data-id]');
    if (!row) return;
    const w = list.find((x) => x.id === +row.dataset.id);
    if (w) openWordSheet(w.w);
  });
  render();
}

// ---------------------------------------------------------------- kanji
export async function kanjiList({ params, query, view, setChrome, signal }) {
  const lv = params[0];
  const mode = params[1] || 'list';
  setChrome({ title: `${lv} kanji`, back: true });
  const list = await data.kanji(lv);

  if (mode !== 'list') {
    return runDrill({ mode, kind: 'kanji', items: list, view, signal, lv, base: `/kanji/${lv}` });
  }

  const top = await quiz.best(`kanji:${lv}`);
  view.innerHTML = `
    ${modeBar('list', `/kanji/${lv}`)}
    <a class="btn btn-primary btn-block" href="#/kanji/${lv}/quiz" style="margin-top:10px">
      Quiz me on ${lv} kanji${top ? `<span style="opacity:.85;font-weight:600"> · best ${top}</span>` : ''}</a>
    <p class="small faint" style="margin:12px 2px">${list.length} characters, most common first.</p>
    <div class="kana-grid" style="grid-template-columns:repeat(4,minmax(0,1fr))">
      ${list.map((k) => `<button class="kana-cell" data-c="${esc(k.c)}">
        <span class="k" lang="ja" style="font-size:28px">${esc(k.c)}</span>
        <span class="r">${esc((k.m[0] || '').slice(0, 10))}</span>
      </button>`).join('')}
    </div>`;

  view.addEventListener('click', (e) => {
    const cell = e.target.closest('[data-c]');
    if (!cell) return;
    const k = list.find((x) => x.c === cell.dataset.c);
    if (k) openKanjiSheet(k);
  }, { signal });

  // ?k= opens one character's card straight away — where a "kanji of the day"
  // notification lands. Clicking the cell reuses the handler above rather than
  // building the same sheet a second way.
  const wanted = query?.get('k');
  if (wanted) {
    const cell = [...view.querySelectorAll('[data-c]')].find((b) => b.dataset.c === wanted);
    cell?.click();
  }
}

// ---------------------------------------------------------------- kana
const KANA_SETS = {
  base: { label: 'Basic 46', kinds: ['base'] },
  dakuten: { label: '+ が ぱ', kinds: ['base', 'dakuten'] },
  all: { label: 'All 104', kinds: ['base', 'dakuten', 'yoon'] },
};
const SCRIPT_NAME = { hira: 'Hiragana', kata: 'Katakana' };
const kanaQuizId = (script, set) => `kana:${script}:${set}`;

export async function kana({ view, setChrome, signal }) {
  setChrome({ title: 'Kana', back: true });
  const k = await data.kana();
  const progress = (await store.get('progress', 'kana')) || { key: 'kana', known: [] };
  const known = new Set(progress.known);
  let script = await store.setting('kanaScript', 'hira');
  let set = await store.setting('kanaQuizSet', 'base');
  if (!KANA_SETS[set]) set = 'base';

  const render = async () => {
    const top = await quiz.best(kanaQuizId(script, set));
    if (signal?.aborted) return;
    // The quiz is the main thing to do here, so it sits at the top rather
    // than under a hundred-odd cells of chart.
    view.innerHTML = `
      <div class="seg" role="group" aria-label="Script">
        <button data-s="hira" aria-pressed="${script === 'hira'}">ひらがな</button>
        <button data-s="kata" aria-pressed="${script === 'kata'}">カタカナ</button>
      </div>
      <a class="btn btn-primary btn-block" id="quiz" href="#/kana/quiz" style="margin-top:10px">
        Quiz me${top ? `<span style="opacity:.85;font-weight:600"> · best ${top}</span>` : ''}</a>
      <p class="small faint" style="margin:12px 2px">
        ${known.size} of ${k.flat.length} learned. Tap a character to hear it and mark it known.
      </p>
      <div id="kanaRows">
      ${k.rows.map((row) => `
        <div class="kana-grid" style="margin-bottom:6px">
          ${row.cells.map((c) => c
            ? `<button class="kana-cell" data-id="${c.id}" data-known="${known.has(c.id) ? 1 : 0}">
                 <span class="k" lang="ja">${esc(script === 'hira' ? c.hira : c.kata)}</span>
                 <span class="r">${esc(c.romaji)}</span>
               </button>`
            : `<span class="kana-cell empty" aria-hidden="true"></span>`).join('')}
        </div>`).join('')}
      </div>
    `;
    view.querySelectorAll('[data-s]').forEach((b) => b.addEventListener('click', async () => {
      script = b.dataset.s; await store.setSetting('kanaScript', script); render();
    }, { signal }));
    view.querySelector('#kanaRows')?.addEventListener('click', async (e) => {
      const cell = e.target.closest('[data-id]');
      if (!cell) return;
      const c = k.flat.find((x) => x.id === +cell.dataset.id);
      speak(script === 'hira' ? c.hira : c.kata);
      if (known.has(c.id)) known.delete(c.id); else known.add(c.id);
      cell.dataset.known = known.has(c.id) ? 1 : 0;
      await store.put('progress', { key: 'kana', known: [...known] });
    }, { signal });
  };
  await render();
}

/**
 * Kana quiz: read the character, pick the sound — and now and then the other
 * way round. Three strikes and the run is over; the best run per script and
 * set is kept in progress.
 */
export async function kanaQuiz({ view, setChrome, signal }) {
  setChrome({ title: 'Kana quiz', back: true });
  const k = await data.kana();
  let script = await store.setting('kanaScript', 'hira');
  let set = await store.setting('kanaQuizSet', 'base');
  if (!KANA_SETS[set]) set = 'base';

  // Two correct in a row marks a character known on the chart; a miss takes
  // the mark back off, so "learned" reflects the quiz and not only taps.
  const prog = (await store.get('progress', 'kana')) || { key: 'kana', known: [] };
  const known = new Set(prog.known);
  const streaks = new Map();
  const persist = () => store.put('progress', { key: 'kana', known: [...known] }).catch(() => {});

  const glyph = (c) => (script === 'hira' ? c.hira : c.kata);
  let pool, picker, score, strikes, asked, missed, top, timer, over;
  // The "tap anywhere to continue" listener lives on the screen's root, which
  // outlasts each question, so it gets its own switch: left armed, it would
  // fire on the next question's answer and skip a question.
  let cont = null;
  const disarm = () => { clearTimeout(timer); cont?.abort(); cont = null; };

  const start = async () => {
    pool = k.flat.filter((c) => KANA_SETS[set].kinds.includes(c.kind));
    picker = new quiz.Picker(pool, (c) => c.id);
    score = 0; strikes = 0; asked = 0; missed = []; over = false;
    top = await quiz.best(kanaQuizId(script, set));
    if (!signal?.aborted) ask();
  };

  // ぢ and じ are both "ji", づ and ず both "zu": never offer two buttons that
  // read the same, and never ask "which one is ji" when two answers are right.
  const sameSound = (c) => pool.filter((x) => x.romaji === c.romaji).length > 1;

  const ask = () => {
    if (signal?.aborted || over) return;
    disarm();
    const c = picker.next();
    const reverse = asked >= 3 && !sameSound(c) && Math.random() < 0.3;
    const look = (script === 'hira' ? c.confuseH : c.confuseK)
      .map((ch) => pool.find((x) => glyph(x) === ch)).filter(Boolean);
    const label = (o) => (reverse ? glyph(o) : o.romaji);
    const opts = [c];
    for (const o of [...quiz.shuffle(look), ...quiz.shuffle(pool)]) {
      if (opts.length >= 4) break;
      if (opts.includes(o) || opts.some((x) => label(x) === label(o))) continue;
      opts.push(o);
    }
    const shown = quiz.shuffle(opts);

    view.innerHTML = `
      <div class="seg" role="group" aria-label="Script">
        <button data-s="hira" aria-pressed="${script === 'hira'}">ひらがな</button>
        <button data-s="kata" aria-pressed="${script === 'kata'}">カタカナ</button>
      </div>
      <div class="seg" role="group" aria-label="Which kana" style="margin-top:6px">
        ${Object.entries(KANA_SETS).map(([id, s]) => `<button data-set="${id}" aria-pressed="${id === set}">${esc(s.label)}</button>`).join('')}
      </div>
      <div class="qz-head">
        <span class="qz-score"><span>score <b>${score}</b></span><span>best ${Math.max(top, score)}</span></span>
        ${quiz.strikesHTML(strikes)}
      </div>
      <div class="qz-stage">
        <div class="review-card qz-card" id="card">
          <div class="qz-prompt">${reverse ? 'Which one is this sound?' : 'How do you read this?'}</div>
          ${reverse
            ? `<div class="qz-glyph" style="font-family:var(--ui)">${esc(c.romaji)}</div>`
            : `<div class="qz-glyph" lang="ja">${esc(glyph(c))}</div>`}
          <div class="qz-reveal" id="reveal" hidden></div>
        </div>
      </div>
      <div class="qz-options" id="opts">
        ${shown.map((o) => `<button class="btn qz-opt ${reverse ? 'jp' : ''}" ${reverse ? 'lang="ja"' : ''}
          data-id="${o.id}">${esc(label(o))}</button>`).join('')}
      </div>
      <p class="small faint center" style="margin-top:12px">${known.size} of ${k.flat.length} marked learned on the chart</p>`;

    bindSettings();
    const opts$ = view.querySelector('#opts');
    opts$.addEventListener('click', (e) => {
      const b = e.target.closest('[data-id]');
      if (!b || opts$.getAttribute('aria-disabled') === 'true') return;
      opts$.setAttribute('aria-disabled', 'true');
      asked++;
      const ok = +b.dataset.id === c.id;
      picker.result(c, ok);
      const run = ok ? (streaks.get(c.id) || 0) + 1 : 0;
      streaks.set(c.id, run);
      if (ok && run >= 2) known.add(c.id); else if (!ok) known.delete(c.id);
      persist();
      speak(glyph(c));

      if (ok) {
        score++;
        quiz.rightFx(b);
        const s = view.querySelector('.qz-score b');
        if (s) s.textContent = String(score);
        timer = setTimeout(ask, 520);
        return;
      }
      strikes++;
      if (!missed.includes(c)) missed.push(c);
      const answerBtn = opts$.querySelector(`[data-id="${c.id}"]`);
      quiz.wrongFx({ card: view.querySelector('#card'), picked: b, answer: answerBtn, strikes: view.querySelector('.qz-strikes') });
      const reveal = view.querySelector('#reveal');
      reveal.hidden = false;
      reveal.innerHTML = `<span lang="ja"><b>${esc(glyph(c))}</b></span> is <b>${esc(c.romaji)}</b>`;
      if (strikes >= quiz.STRIKES) { timer = setTimeout(gameOver, 1300); return; }
      // A pause long enough to take the right answer in — tap to skip it.
      view.insertAdjacentHTML('beforeend', '<p class="qz-tapon">tap anywhere to continue</p>');
      timer = setTimeout(ask, 1900);
      const mine = new AbortController();
      cont = mine;
      // Armed a beat late, so the tap that was the wrong answer is not also
      // taken as "continue".
      setTimeout(() => {
        if (!mine.signal.aborted && !signal?.aborted) view.addEventListener('click', ask, { once: true, signal: mine.signal });
      }, 250);
    }, { signal });
  };

  const gameOver = async () => {
    if (signal?.aborted) return;
    over = true;
    disarm();
    quiz.gameOverFx();
    const label = `${SCRIPT_NAME[script]} · ${KANA_SETS[set].label}`;
    const r = await quiz.recordRun(kanaQuizId(script, set), label, { score, asked });
    if (signal?.aborted) return;
    view.innerHTML = `
      <div class="qz-head" style="justify-content:center">${quiz.strikesHTML(quiz.STRIKES)}</div>
      <div class="card qz-over" style="margin-top:12px">
        <div class="small faint">Three strikes — game over</div>
        <div class="qz-over-n" style="margin-top:10px">${score}</div>
        <div class="small muted">${r.isNew ? '<span class="qz-new">NEW BEST</span>' : `best ${r.best}`} · ${esc(label)}</div>
        ${missed.length ? `<div class="small faint" style="margin-top:16px">Missed — tap to hear</div>
          <div class="qz-missed">${missed.map((c) => `<button class="btn" data-say="${esc(glyph(c))}">
            <span lang="ja" style="font-size:20px">${esc(glyph(c))}</span>&nbsp;${esc(c.romaji)}</button>`).join('')}</div>` : ''}
      </div>
      <button class="btn btn-primary btn-block" id="again" style="margin-top:12px">Play again</button>
      <a class="btn btn-block btn-ghost" href="#/kana" style="margin-top:8px">Back to the chart</a>`;
    view.querySelector('#again').addEventListener('click', start, { signal });
    view.querySelector('.qz-missed')?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-say]');
      if (b) speak(b.dataset.say);
    }, { signal });
  };

  // Changing script or set starts a fresh run: a best on 46 is not a best on 104.
  const bindSettings = () => {
    view.querySelectorAll('[data-s]').forEach((b) => b.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (b.dataset.s === script) return;
      script = b.dataset.s;
      await store.setSetting('kanaScript', script);
      start();
    }, { signal }));
    view.querySelectorAll('[data-set]').forEach((b) => b.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (b.dataset.set === set) return;
      set = b.dataset.set;
      await store.setSetting('kanaQuizSet', set);
      start();
    }, { signal }));
  };

  signal?.addEventListener('abort', disarm);
  await start();
}

// ---------------------------------------------------------------- conjugation drill
export async function conjugate({ params, view, setChrome, signal }) {
  const lv = params[0];
  setChrome({ title: `${lv} conjugation`, back: true });
  const [list, table] = await Promise.all([data.vocab(lv), data.conjugations()]);
  const drillable = list.filter((w) => table[w.id]);

  if (!drillable.length) {
    view.innerHTML = `<div class="empty"><div class="empty-mark">活</div><p>No conjugation tables at this level.</p></div>`;
    return;
  }

  // Only drill forms the learner has actually met at this level. Asking an N5
  // beginner for the causative is not a hard question, it is an unfair one.
  const BY_LEVEL = {
    N5: [['polite_nonpast', 'polite (ます)'], ['polite_past', 'polite past (ました)'],
         ['nai_form', 'negative (ない)'], ['ta_form', 'past (た)'], ['te_form', 'て-form']],
    N4: [['potential', 'potential'], ['volitional', 'volitional'],
         ['conditional_ba', 'conditional (ば)'], ['nakatta_form', 'past negative (なかった)']],
    N3: [['passive', 'passive'], ['causative', 'causative']],
    N2: [['conditional_tara', 'conditional (たら)']],
    N1: [],
  };
  const order = ['N5', 'N4', 'N3', 'N2', 'N1'];
  const FORMS = order.slice(0, order.indexOf(lv) + 1).flatMap((l) => BY_LEVEL[l]);
  let asked = 0, right = 0;

  const ask = () => {
    const w = drillable[Math.floor(Math.random() * drillable.length)];
    const t = table[w.id];
    const avail = FORMS.filter(([k]) => t.forms[k]);
    if (!avail.length) return ask();
    const [key, label] = avail[Math.floor(Math.random() * avail.length)];
    const answer = t.forms[key];

    const wrong = new Set();
    while (wrong.size < 3) {
      const o = drillable[Math.floor(Math.random() * drillable.length)];
      const v = table[o.id]?.forms[key];
      if (v && v !== answer) wrong.add(v);
      if (wrong.size < 3) {
        const other = avail[Math.floor(Math.random() * avail.length)][0];
        if (t.forms[other] && t.forms[other] !== answer) wrong.add(t.forms[other]);
      }
    }
    const opts = [answer, ...wrong].sort(() => 0.5 - Math.random());

    view.innerHTML = `
      <div class="review-top"><span>${asked} asked</span>
        <span class="bar" style="flex:1"><i style="width:${asked ? (right / asked) * 100 : 0}%"></i></span>
        <span>${right} right</span></div>
      <div class="review-card" style="margin-top:12px">
        <div class="jp-lg" lang="ja">${w.f ? ruby(w.f, w.w) : esc(w.w)}</div>
        <div class="muted">${esc(w.m[0] || '')} · <b>${esc(t.cls)}</b></div>
        <div style="font-size:17px;font-weight:650;margin-top:8px">→ ${esc(label)}</div>
      </div>
      <div class="stack" style="margin-top:12px" id="opts">
        ${opts.map((o) => `<button class="btn btn-block jp-sm" lang="ja" data-a="${esc(o)}" style="min-height:54px">${esc(o)}</button>`).join('')}
      </div>`;

    view.querySelector('#opts').addEventListener('click', (e) => {
      const b = e.target.closest('[data-a]');
      if (!b) return;
      asked++;
      const ok = b.dataset.a === answer;
      if (ok) right++;
      b.style.borderColor = ok ? 'var(--green)' : 'var(--accent)';
      if (!ok) view.querySelector(`[data-a="${CSS.escape(answer)}"]`).style.borderColor = 'var(--green)';
      buzz(ok ? 8 : 20);
      speak(t.kana?.[key] || answer);
      setTimeout(() => { if (!signal?.aborted) ask(); }, ok ? 500 : 1400);
    }, { once: true, signal });
  };
  ask();
}
