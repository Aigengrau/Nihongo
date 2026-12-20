// Today, Levels, and the per-level hub.
import * as data from '../data.js';
import * as store from '../store.js';
import { esc, prose, toast, openSheet, closeSheet } from '../ui.js';
import { inventory, today as todayCounts, streak, newAllowance, remainingNew, enrollLevel, enrollKanji, stage, STAGES } from '../progress.js';
import { readyCount } from './produce.js';
import { L, LANGS, switchLang } from '../lang/index.js';

/** Which language is being studied, and the way to the other one. */
const langChip = () => `<button class="lang-chip" id="langChip" aria-label="Language: ${esc(L.name)}. Change language">
  <span ${L.attr}>${esc(L.native)}</span></button>`;

/** The language picker. Each language keeps its own cards, streak and level. */
function bindLangChip() {
  document.getElementById('langChip')?.addEventListener('click', () => {
    const body = openSheet(`<h2>What are you studying?</h2>
      <p class="small muted" style="margin-top:4px">Each language has its own words, reviews, streak and reminders.</p>
      <div class="stack" style="margin-top:14px">
        ${Object.values(LANGS).map((x) => `<button class="tile" data-lang="${x.id}" aria-pressed="${x.id === L.id}">
          <span class="tile-ico" ${x.attr}>${esc(x.icon.script)}</span>
          <span class="tile-main"><span class="tile-title">${esc(x.name)}</span>
            <span class="tile-sub" ${x.attr} style="text-align:left">${esc(x.native)}</span></span>
          <span class="tile-end small">${x.id === L.id ? 'studying now' : ''}</span></button>`).join('')}
      </div>
      <button class="btn btn-block btn-ghost" style="margin-top:14px" data-close>Close</button>`);
    body.addEventListener('click', (e) => {
      const b = e.target.closest('[data-lang]');
      if (b && !switchLang(b.dataset.lang)) closeSheet();
    });
  });
}

const CHEV = `<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 5l7 7-7 7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/**
 * The "learn new X" tile. Shows the same number the learn screen will honour —
 * these used to disagree, so the tile offered ten words and the screen then
 * said they were paused. A finished daily goal stays tappable, because the cap
 * is a recommendation, not a lock.
 */
function learnTile(icon, noun, href, rem, sub) {
  if (rem.left > 0) {
    return `<a class="tile" href="${href}">
      <span class="tile-ico">${icon}</span>
      <span class="tile-main"><span class="tile-title">Learn ${rem.left} new ${noun}</span>
        <span class="tile-sub">${sub}</span></span>
      <span class="tile-end">${CHEV}</span></a>`;
  }
  if (rem.reason === 'backlog') {
    return `<div class="tile" style="opacity:.6">
      <span class="tile-ico">${icon}</span>
      <span class="tile-main"><span class="tile-title">New ${noun} paused</span>
        <span class="tile-sub">${rem.due} review${rem.due === 1 ? '' : 's'} waiting — clear those first</span></span></div>`;
  }
  return `<a class="tile" href="${href}">
    <span class="tile-ico">${icon}</span>
    <span class="tile-main"><span class="tile-title">Today's ${noun} done ✓</span>
      <span class="tile-sub">${rem.doneToday} of ${rem.cap} · tap to carry on anyway</span></span>
    <span class="tile-end">${CHEV}</span></a>`;
}

// ---------------------------------------------------------------- Today
export async function today({ view, setChrome }) {
  setChrome({
    title: 'Today',
    actions: `${langChip()}<a class="appbar-icon" href="#/settings" aria-label="Settings">
      <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 8a4 4 0 100 8 4 4 0 000-8zm8.9 4a7 7 0 00-.1-1l2-1.6-2-3.4-2.4 1a7 7 0 00-1.7-1l-.4-2.5h-4l-.4 2.6a7 7 0 00-1.7 1l-2.4-1-2 3.4L7.2 11a7 7 0 000 2l-2 1.6 2 3.4 2.4-1a7 7 0 001.7 1l.4 2.5h4l.4-2.6a7 7 0 001.7-1l2.4 1 2-3.4-2-1.6c0-.3.1-.6.1-1z"/></svg>
    </a>`,
  });
  bindLangChip();

  const [inv, counts, st, lstats, remWords, remKanji, remGrammar] = await Promise.all([
    inventory(), todayCounts(), streak(), data.levelStats(),
    remainingNew('vocab'), remainingNew('kanji'), remainingNew('grammar'),
  ]);
  const prodReady = readyCount(inv.cards);
  const base = await store.setting('newPerDay', 10);
  const allowance = newAllowance(inv.due, base);
  const level = (await store.setting('level', L.levels[0]));
  const kanjiKnown = inv.cards.filter((c) => c.kanji && c.state !== 0).length;

  const goal = inv.due + allowance;
  const done = counts.reviews + counts.new;
  const pct = goal + done ? Math.min(100, Math.round((done / Math.max(1, goal + done)) * 100)) : 0;

  const firstRun = inv.total === 0;

  view.innerHTML = `
    <div class="spread" style="margin-bottom:14px">
      <div>
        <div style="font-size:26px;font-weight:800">${st.current}<span class="muted" style="font-size:15px;font-weight:600"> day streak</span></div>
        <div class="small faint">${st.freezes} freeze${st.freezes === 1 ? '' : 's'} · best ${st.best}</div>
      </div>
      <div class="ring" style="--p:${pct}"><span>${pct}%</span></div>
    </div>

    ${firstRun ? `
      <button class="cta" id="start">
        <span class="cta-n" ${L.attr}>${L.icon.start}</span>
        <span><span class="cta-t">Start learning</span><br><span class="cta-s">Set up your ${esc(level)} deck — takes a second</span></span>
      </button>
      <a class="tile" href="#/kana" style="margin-top:10px">
        <span class="tile-ico">${L.icon.script}</span>
        <span class="tile-main"><span class="tile-title">${esc(L.script.firstTitle)}</span>
          <span class="tile-sub">${esc(L.script.firstSub)}</span></span>
        <span class="tile-end">${CHEV}</span>
      </a>
    ` : `
      ${inv.due > 0 ? `
        <a class="cta" href="#/review">
          <span class="cta-n">${inv.due}</span>
          <span><span class="cta-t">Reviews due</span><br><span class="cta-s">Clear these first — then new words unlock</span></span>
        </a>` : `
        <div class="card center" style="padding:20px">
          <div style="font-size:30px">✓</div>
          <div style="font-weight:700;margin-top:4px">Reviews all clear</div>
          <div class="small muted">${counts.reviews} done today</div>
        </div>`}

      <div class="tiles" style="margin-top:10px">
        ${learnTile(L.icon.words, 'words', `#/learn/${esc(level)}`, remWords,
          `${esc(level)} · ${counts.new} learned today`)}
        ${learnTile(L.icon.char, L.char.many, `#/learn/${esc(level)}/kanji`, remKanji,
          `${esc(level)} · ${kanjiKnown} of ${lstats[level]?.kanji ?? 0} met`)}

        ${learnTile(L.icon.grammar, 'grammar points', `#/learn/${esc(level)}/grammar`, remGrammar,
          `${esc(level)} · explained, then practised in real sentences`)}

        <a class="tile tile-shorts" href="#/shorts">
          <span class="tile-ico">${L.icon.shorts}</span>
          <span class="tile-main"><span class="tile-title">Shorts</span>
            <span class="tile-sub">Swipe short ${L.name} videos · colour-matched ${L.code} + EN subtitles</span></span>
          <span class="tile-end">${CHEV}</span></a>

        <a class="tile" href="#/watch/${esc(level)}">
          <span class="tile-ico">${L.icon.watch}</span>
          <span class="tile-main"><span class="tile-title">Watch with subtitles</span>
            <span class="tile-sub">Tap any word to look it up</span></span>
          <span class="tile-end">${CHEV}</span></a>

        <a class="tile" href="#/read/${esc(level)}">
          <span class="tile-ico">${L.icon.read}</span>
          <span class="tile-main"><span class="tile-title">Read a short story</span>
            <span class="tile-sub">Built from words you already know</span></span>
          <span class="tile-end">${CHEV}</span></a>

        <a class="tile" href="#/listen/${esc(level)}">
          <span class="tile-ico">${L.icon.listen}</span>
          <span class="tile-main"><span class="tile-title">Listen</span>
            <span class="tile-sub">${L.name} audio, big ${L.code} + EN subtitles, tap any word</span></span>
          <span class="tile-end">${CHEV}</span></a>

        ${prodReady ? `<a class="tile" href="#/produce">
          <span class="tile-ico">${L.icon.say}</span>
          <span class="tile-main"><span class="tile-title">Say it yourself</span>
            <span class="tile-sub">${prodReady} words you know well enough to produce, not just recognise</span></span>
          <span class="tile-end">${CHEV}</span></a>` : ''}
      </div>
    `}

    <h2 class="section-title">Your level</h2>
    <div class="seg" role="group" aria-label="Current level">
      ${data.LEVELS.map((l) => `<button data-lv="${l}" aria-pressed="${l === level}">${l}</button>`).join('')}
    </div>

    <h2 class="section-title">Where you are</h2>
    <div class="stat-grid">
      <div class="stat"><div class="stat-n">${inv.review + inv.learning}</div><div class="stat-l">words in progress</div></div>
      <div class="stat"><div class="stat-n">${inv.cards.filter((c) => stage(c) === 'burned').length}</div><div class="stat-l">mastered</div></div>
    </div>
  `;

  view.querySelectorAll('[data-lv]').forEach((b) => b.addEventListener('click', async () => {
    await store.setSetting('level', b.dataset.lv);
    today({ view, setChrome });
  }));

  view.querySelector('#start')?.addEventListener('click', async () => {
    const list = await data.vocab(level);
    const n = await enrollLevel(level, list);
    toast(`${n} ${level} words ready`);
    window.dispatchEvent(new CustomEvent('nihongo:progress'));
    today({ view, setChrome });
  });
}

// ---------------------------------------------------------------- Levels
export async function levels({ view, setChrome }) {
  setChrome({ title: 'Levels' });
  const [lstats, cards, tracks] = await Promise.all([
    data.levelStats(), store.all('cards'),
    data.trackIndex().catch(() => []),
  ]);

  // Vocabulary only: kanji and grammar cards carry the same `lv` but live in
  // their own decks, and counting them here made the words bar claim progress
  // against a word total they are not part of.
  const perLevel = {};
  for (const c of cards) {
    if (!c.deck?.startsWith('level:')) continue;
    const lv = c.deck.slice(6) || c.lv;
    if (!lv) continue;
    perLevel[lv] = perLevel[lv] || { started: 0, known: 0 };
    perLevel[lv].started++;
    if (['master', 'enlightened', 'burned'].includes(stage(c))) perLevel[lv].known++;
  }

  view.innerHTML = `
    <p class="muted small" style="margin-bottom:14px">
      ${esc(L.levelsIntro)}
    </p>

    <a class="tile" href="#/kana" style="margin-bottom:14px">
      <span class="tile-ico">${L.icon.script}</span>
      <span class="tile-main"><span class="tile-title">${esc(L.script.title)}</span>
        <span class="tile-sub">${esc(L.script.tile)}</span></span>
      <span class="tile-end">${CHEV}</span>
    </a>

    <div class="stack">
      ${data.LEVELS.map((l) => {
        const s = lstats[l] || {};
        const p = perLevel[l] || { started: 0, known: 0 };
        const pct = s.vocab ? Math.round((p.known / s.vocab) * 100) : 0;
        return `<a class="level-card lv-${l}" href="#/level/${l}">
          <span class="level-big">${l}</span>
          <span class="tile-main">
            <span class="tile-title">${esc(data.LEVEL_NAMES[l])}</span>
            <span class="tile-sub">${s.vocab ?? 0} words · ${s.kanji ?? 0} ${L.char.many} · ${s.grammar ?? 0} grammar</span>
            <span class="bar" style="margin-top:8px"><i style="width:${pct}%"></i></span>
          </span>
          <span class="tile-end">${pct}%</span>
        </a>`;
      }).join('')}
    </div>

    <h2 class="section-title">${esc(L.beyond.title)}</h2>
    <p class="small faint" style="margin:0 2px 8px">${esc(L.beyond.short)}</p>
    <div class="stack">
      ${tracks.map((t) => `<a class="tile" href="#/track/${esc(t.id)}">
        <span class="tile-ico">${esc(t.icon)}</span>
        <span class="tile-main"><span class="tile-title">${esc(t.title)}</span>
          <span class="tile-sub">${prose(t.blurb)}</span></span>
        <span class="tile-end">${CHEV}</span></a>`).join('')}
    </div>
  `;
}

// ---------------------------------------------------------------- One level
export async function level({ params, view, setChrome }) {
  const lv = params[0];
  setChrome({ title: lv, back: true });

  const [lstats, list, cards] = await Promise.all([data.levelStats(), data.vocab(lv), store.all('cards')]);
  const s = lstats[lv] || {};
  const mine = cards.filter((c) => c.deck === `level:${lv}`);   // words; kanji and grammar have their own decks
  const enrolled = mine.length > 0;
  const byStage = Object.fromEntries(STAGES.map((x) => [x, 0]));
  for (const c of mine) byStage[stage(c)]++;
  const known = byStage.master + byStage.enlightened + byStage.burned;
  const pct = s.vocab ? Math.round((known / s.vocab) * 100) : 0;

  const tile = (href, ico, title, sub) => `
    <a class="tile" href="${href}">
      <span class="tile-ico">${ico}</span>
      <span class="tile-main"><span class="tile-title">${esc(title)}</span><span class="tile-sub">${esc(sub)}</span></span>
      <span class="tile-end">${CHEV}</span>
    </a>`;

  view.innerHTML = `
    <div class="card lv-${lv}" style="border-left:4px solid var(--lv)">
      <div class="spread">
        <div>
          <div style="font-size:22px;font-weight:800;color:var(--lv)">${lv}</div>
          <div class="small muted">${esc(data.LEVEL_NAMES[lv])}</div>
        </div>
        <div class="ring lv-${lv}" style="--p:${pct}"><span>${pct}%</span></div>
      </div>
      <div class="bar" style="margin-top:12px"><i style="width:${pct}%"></i></div>
      <div class="small faint" style="margin-top:7px">
        ${known} of ${s.vocab ?? 0} words known · ${byStage.apprentice + byStage.guru} in progress
      </div>
    </div>

    ${enrolled ? '' : `<button class="cta" id="enroll" style="margin-top:12px">
      <span class="cta-n">+</span>
      <span><span class="cta-t">Add ${lv} to my studies</span><br>
      <span class="cta-s">${s.vocab ?? 0} words, most useful first</span></span>
    </button>`}

    <h2 class="section-title">Study</h2>
    <div class="tiles">
      ${lv === L.levels[0] ? tile('#/kana', L.icon.script, L.script.title, L.script.levelSub) : ''}
      ${tile(`#/learn/${lv}`, L.icon.words, 'Learn new words', 'First exposure, with audio and a sentence')}
      ${tile(`#/learn/${lv}/kanji`, L.icon.char, `Learn new ${L.char.many}`, L.char.learnSub)}
      ${tile(`#/review/level:${lv}`, L.icon.review, 'Flashcards', `${mine.filter((c) => c.due <= Date.now() && c.state !== 0).length} due now`)}
      ${tile(`#/words/${lv}`, L.icon.all, 'All words', `${s.vocab ?? 0} words · flashcards, quiz, match, listen`)}
      ${tile(`#/kanji/${lv}`, L.icon.browse, L.char.browse, `${s.kanji ?? 0} ${L.char.unit} · flashcards, quiz, match`)}
      ${tile(`#/grammar/${lv}`, L.icon.grammar, 'Grammar', `${s.grammar ?? 0} points — learn, practise, review`)}
      ${tile(`#/conjugate/${lv}`, L.icon.conj, L.conj.title || 'Conjugation drill', L.conj.sub)}
      ${tile('#/produce', L.icon.say, 'Say it yourself', `English in, ${L.name} out — unlocks as you master words`)}
      ${tile(`#/read/${lv}`, L.icon.read, 'Short stories', 'Reading with tap-to-look-up')}
      ${tile(`#/listen/${lv}`, L.icon.listen, 'Listen', `${L.name} audio with big ${L.code} + EN subtitles`)}
      ${tile('#/shorts', L.icon.shorts, 'Shorts', 'Swipe short videos with colour-matched subtitles')}
      ${tile(`#/watch/${lv}`, L.icon.watch, 'Watch video', `Big ${L.name} + English subtitles`)}
    </div>

    <h2 class="section-title">Progress by stage</h2>
    <div class="card">
      ${STAGES.filter((x) => x !== 'new').map((x) => `
        <div class="spread" style="padding:6px 0">
          <span class="small" style="text-transform:capitalize">${x}</span>
          <span class="small muted">${byStage[x]}</span>
        </div>`).join('')}
    </div>

    <h2 class="section-title">Offline</h2>
    <div class="card">
      <p class="small muted">Keep every ${lv} word, ${L.char.one}, grammar point and story on your
      phone so this level works with no signal at all.</p>
      <button class="btn btn-block" id="dl" style="margin-top:10px">Download ${lv} for offline</button>
      <div class="bar" id="dlbar" hidden style="margin-top:10px"><i style="width:0%"></i></div>
    </div>
  `;

  const dl = view.querySelector('#dl');
  dl?.addEventListener('click', () => {
    const sw = navigator.serviceWorker?.controller;
    if (!sw) { toast('Offline download needs the app to be installed or reloaded once'); return; }
    const bar = view.querySelector('#dlbar');
    bar.hidden = false;
    dl.disabled = true;
    dl.textContent = 'Downloading…';
    const onMsg = (e) => {
      if (e.data?.type !== 'LEVEL_PROGRESS' || e.data.level !== lv) return;
      bar.querySelector('i').style.width = `${(e.data.done / e.data.total) * 100}%`;
      if (e.data.done >= e.data.total) {
        navigator.serviceWorker.removeEventListener('message', onMsg);
        dl.textContent = `${lv} saved for offline`;
        toast(`${lv} is available offline`);
      }
    };
    navigator.serviceWorker.addEventListener('message', onMsg);
    // Which files a level is made of is the page's knowledge, not the worker's.
    sw.postMessage({ type: 'CACHE_LEVEL', level: lv, base: L.data, char: L.char.file });
  });

  view.querySelector('#enroll')?.addEventListener('click', async () => {
    const n = await enrollLevel(lv, list);
    await store.setSetting('level', lv);
    toast(`${n} words added`);
    window.dispatchEvent(new CustomEvent('nihongo:progress'));
    level({ params, view, setChrome });
  });
}
