// Shorts: a vertical feed of short videos to swipe through, with hand-made
// subtitles in the language and in English under each one.
//
// Every subtitle line was written for that Short (build/shorts/scripts/): the
// Japanese corrected against what is said, a natural English translation, and
// which words translate which. The app paints a Japanese word and the English
// it became in the same colour, so the reordering between the two languages
// is visible at a glance. Tapping a Japanese word pauses the video and opens
// the word sheet with what it means in this line; tapping a coloured English
// word pauses and points at the Japanese it came from. Each word lights up as
// it is said — the timings come from aligning the script onto the speech.
//
// The subtitles sit below the video, never on it: YouTube's Required Minimum
// Functionality terms forbid overlaying an embedded player.
import * as data from '../data.js';
import * as store from '../store.js';
import * as dict from '../dict.js';
import { splitAt } from '../tokenize.js';
import { esc, tappable, bindWordTaps, toast, buzz, knownWords, loadFurigana, openSheet, closeSheet } from '../ui.js';
import { L } from '../lang/index.js';

const PALETTE = 8;   // group colours; .g1 … .g8 in app.css
const PLAY = '<path d="M8 5v14l11-7z"/>';
const PAUSE = '<path d="M6 5h4v14H6zm8 0h4v14h-4z"/>';
const SPEEDS = [1, 0.75, 0.5];

let ytReady = null;
function loadYT() {
  if (ytReady) return ytReady;
  ytReady = new Promise((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); resolve(window.YT); };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.async = true;
    s.onerror = () => reject(new Error('offline'));
    document.head.appendChild(s);
    setTimeout(() => reject(new Error('timeout')), 10000);
  }).catch((e) => { ytReady = null; throw e; });
  return ytReady;
}

const LV_ORDER = L.levels;

/** Unseen first, nearest your level first, shuffled within that. */
function order(items, level, seen) {
  const lvl = Math.max(0, LV_ORDER.indexOf(level));
  const rnd = new Map(items.map((v) => [v.id, Math.random()]));
  const dist = (v) => Math.abs(LV_ORDER.indexOf(v.lv) - lvl);
  return items.slice().sort((a, b) =>
    (seen.has(a.id) - seen.has(b.id)) || (dist(a) - dist(b)) || (rnd.get(a.id) - rnd.get(b.id)));
}

const gClass = (g) => (g ? `g${((g - 1) % PALETTE) + 1}` : '');

/** The group a character offset belongs to, or 0. */
function groupAt(ranges, i) {
  for (const [s, e, g] of ranges) if (i >= s && i < e) return g;
  return 0;
}

/** English line with each group wrapped in its colour. */
function englishHtml(cue) {
  let out = '';
  let at = 0;
  for (const [s, e, g] of cue.eg.slice().sort((a, b) => a[0] - b[0])) {
    out += esc(cue.en.slice(at, s));
    out += `<span class="eg ${gClass(g)}" data-g="${g}">${esc(cue.en.slice(s, e))}</span>`;
    at = e;
  }
  return out + esc(cue.en.slice(at));
}

/** What a group means in this line, for the word sheet. */
function englishFor(cue, g) {
  return cue.eg.filter((r) => r[2] === g).sort((a, b) => a[0] - b[0])
    .map(([s, e]) => cue.en.slice(s, e)).join(' … ');
}

export async function feed({ view, setChrome, signal }) {
  setChrome({
    title: 'Shorts',
    back: true,
    actions: `<button class="appbar-icon" id="feedOpts" aria-label="Subtitle options">
      <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="M3 6h18v2H3zm0 5h12v2H3zm0 5h18v2H3z"/></svg></button>`,
  });

  let all = [];
  try { all = (await data.shorts()).items || []; } catch { /* handled below */ }
  if (signal?.aborted) return;
  if (!all.length) {
    view.innerHTML = `<div class="empty"><div class="empty-mark">${L.icon.shorts}</div><p><b>No Shorts here yet.</b></p>
      <p class="small" style="margin-top:8px">Run <code>npm run build:shorts</code> to compile them.</p></div>`;
    return;
  }

  const [level, seenArr, opts] = await Promise.all([
    store.setting('level', L.levels[0]),
    store.setting('shortsSeen', []),
    store.setting('shortsOpts', {}),
  ]);
  const seen = new Set(seenArr || []);
  const o = { en: true, furi: !!L.marks.inText && L.marks.start !== 'never', speed: 1, linePause: false, autoNext: false, levels: [], ...(opts || {}) };
  const saveOpts = () => store.setSetting('shortsOpts', o);
  const [, , known] = await Promise.all([dict.ready(), loadFurigana(), knownWords()]);
  if (signal?.aborted) return;

  const pick = () => {
    const pool = o.levels.length ? all.filter((v) => o.levels.includes(v.lv)) : all;
    return order(pool.length ? pool : all, level, seen);
  };
  let items = pick();

  // A feed hides the tab bar and takes the whole screen below the app bar.
  document.body.classList.add('feed-mode');
  signal?.addEventListener('abort', () => document.body.classList.remove('feed-mode'));

  view.innerHTML = `<div class="feed" id="feed"></div>`;
  const feedEl = view.querySelector('#feed');

  const slideHtml = (v, i) => `
    <section class="fslide" data-i="${i}" aria-label="${esc(v.title)}">
      <div class="fvid"><div class="fbox" id="fbox${i}">
        <img class="fthumb" alt="" loading="lazy" decoding="async"
          src="https://i.ytimg.com/vi/${esc(v.id)}/oar2.jpg"
          onerror="this.onerror=null;this.src='https://i.ytimg.com/vi/${esc(v.id)}/hqdefault.jpg'">
      </div></div>
      <div class="fpanel">
        <div class="fmeta">
          <span class="lv-chip lv-${esc(v.lv)}">${esc(v.lv)}</span>
          <span class="fmeta-t">${esc(v.title)}</span>
          <span class="fmeta-n" data-n></span>
        </div>
        <div class="fja" ${L.attr} data-ja></div>
        <div class="fen" data-en></div>
        <div class="fctl">
          <button class="vbar-btn" data-act="prev" aria-label="Previous line"><svg viewBox="0 0 24 24"><path d="M6 6h2v12H6zm3.5 6l8.5 6V6z"/></svg></button>
          <button class="vbar-btn fplay" data-act="play" aria-label="Play or pause"><svg viewBox="0 0 24 24" data-icon>${PLAY}</svg></button>
          <button class="vbar-btn" data-act="repeat" aria-label="Repeat this line"><svg viewBox="0 0 24 24"><path d="M12 5V1L7 6l5 5V7a6 6 0 11-6 6H4a8 8 0 108-8z"/></svg></button>
          <button class="vbar-btn" data-act="next" aria-label="Next line"><svg viewBox="0 0 24 24"><path d="M16 6h2v12h-2zM6 18l8.5-6L6 6z"/></svg></button>
          <button class="fspeed" data-act="speed" aria-label="Playback speed">${o.speed}×</button>
        </div>
      </div>
    </section>`;

  const render = () => {
    feedEl.innerHTML = items.map(slideHtml).join('')
      + `<section class="fslide fend"><div class="empty"><div class="empty-mark">${L.icon.end}</div>
          <p><b>That is every Short for now.</b></p>
          <p class="small" style="margin-top:8px">Swipe back up to watch any again — the second time through is when it sinks in.</p>
          <button class="btn" style="margin-top:14px" id="reshuffle">Shuffle and start again</button></div></section>`;
  };
  render();

  // ------------------------------------------------------------ one slide
  let cur = -1;          // index of the live slide
  let yt = null;         // its player
  let timer = null;
  let line = -1;         // index of the cue on screen
  let pausedAt = -1;     // cue that pause-after-each-line already stopped at
  let soundTried = false;

  const slide = (i) => feedEl.querySelector(`.fslide[data-i="${i}"]`);
  const cuesOf = (i) => items[i]?.cues || [];

  const cueAt = (cues, t) => {
    let n = -1;
    for (let k = 0; k < cues.length; k++) { if (cues[k].t <= t + 0.05) n = k; else break; }
    return n;
  };

  /** Paint cue n of slide i into its panel. */
  const paintLine = (i, n) => {
    const s = slide(i);
    if (!s) return;
    const cues = cuesOf(i);
    const cue = cues[Math.max(0, n)];
    const jaEl = s.querySelector('[data-ja]');
    const enEl = s.querySelector('[data-en]');
    s.querySelector('[data-n]').textContent = `${Math.max(0, n) + 1}/${cues.length}`;
    if (!cue) { jaEl.innerHTML = ''; enEl.innerHTML = ''; return; }
    const toks = dict.isLoaded() ? splitAt(cue.ja, cue.b, dict.lookup, cue.w) : null;
    jaEl.innerHTML = tappable(cue.ja, { tokens: toks, knownMap: known, furigana: o.furi });
    jaEl.classList.toggle('no-furi', !o.furi);
    // Give each word chip its colour group and the moment it is said.
    if (toks) {
      const chips = jaEl.querySelectorAll('.wchip');
      let at = 0;
      let c = 0;
      for (const t of toks) {
        const pos = cue.ja.indexOf(t.s, at);
        if (pos < 0) continue;
        at = pos + t.s.length;
        if (t.kind === 'punct') continue;
        const chip = chips[c++];
        if (!chip) break;
        let g = 0;
        for (let k = pos; k < at && !g; k++) g = groupAt(cue.jg, k);
        if (g) { chip.dataset.g = g; chip.classList.add(gClass(g)); }
        chip.dataset.t = (cue.t + (cue.k[pos] || 0) / 100).toFixed(2);
      }
    }
    enEl.innerHTML = englishHtml(cue);
    enEl.hidden = !o.en;
    s.dataset.n = n;
  };

  /** Light up the words already said in the current line. */
  const karaoke = (i, t) => {
    const s = slide(i);
    if (!s) return;
    let last = null;
    for (const chip of s.querySelectorAll('[data-ja] .wchip')) {
      const said = +chip.dataset.t <= t + 0.05;
      chip.dataset.said = said ? 'true' : 'false';
      if (said) last = chip;
      chip.classList.remove('now');
    }
    last?.classList.add('now');
  };

  const setIcon = (playing) => {
    const ic = slide(cur)?.querySelector('[data-icon]');
    if (ic) ic.innerHTML = playing ? PAUSE : PLAY;
  };

  const stopTimer = () => { clearInterval(timer); timer = null; };

  const tick = () => {
    if (!yt?.getCurrentTime) return;
    let t = 0;
    try { t = yt.getCurrentTime(); } catch { return; }
    const cues = cuesOf(cur);
    const n = cueAt(cues, t);
    if (n !== line) { line = n; paintLine(cur, n); }
    karaoke(cur, t);
    // Pause after each line: stop at the end of the line, once.
    const c = cues[line];
    if (o.linePause && c && t >= c.e - 0.12 && pausedAt !== line && yt.getPlayerState?.() === 1) {
      pausedAt = line;
      yt.pauseVideo();
    }
    // Watched most of it: it counts as seen.
    const v = items[cur];
    if (v && !seen.has(v.id) && t > (v.dur || 60) * 0.6) {
      seen.add(v.id);
      store.setSetting('shortsSeen', [...seen]);
    }
  };

  const teardown = () => {
    stopTimer();
    try { yt?.destroy?.(); } catch { /* ignore */ }
    yt = null;
    if (cur >= 0) {
      const box = feedEl.querySelector(`#fbox${cur}`);
      const v = items[cur];
      if (box && v && !box.querySelector('.fthumb')) {
        box.innerHTML = `<img class="fthumb" alt="" src="https://i.ytimg.com/vi/${esc(v.id)}/oar2.jpg"
          onerror="this.onerror=null;this.src='https://i.ytimg.com/vi/${esc(v.id)}/hqdefault.jpg'">`;
      }
      setIcon(false);
    }
  };

  const activate = async (i) => {
    if (i === cur || i < 0 || i >= items.length) return;
    teardown();
    cur = i;
    line = -1;
    pausedAt = -1;
    paintLine(i, 0);
    const v = items[i];
    const box = feedEl.querySelector(`#fbox${i}`);
    let YT;
    try { YT = await loadYT(); } catch {
      if (cur === i) box.insertAdjacentHTML('beforeend', '<div class="foffline">Video needs a connection — the subtitles below still work.</div>');
      return;
    }
    if (cur !== i || signal?.aborted) return;
    box.innerHTML = '<div></div>';
    const mine = new YT.Player(box.firstElementChild, {
      videoId: v.id,
      width: '100%',
      height: '100%',
      playerVars: {
        playsinline: 1, autoplay: 1, rel: 0, modestbranding: 1, iv_load_policy: 3,
        cc_load_policy: 0, controls: 1, fs: 0, loop: 0,
      },
      events: {
        onReady: (e) => {
          if (cur !== i) return;
          try { e.target.setPlaybackRate(o.speed); } catch { /* ignore */ }
          try { e.target.playVideo(); } catch { /* ignore */ }
          stopTimer();
          timer = setInterval(tick, 100);
          // Autoplay with sound is only allowed after the page has been
          // touched; if the browser refused, start muted and say so.
          setTimeout(() => {
            if (cur !== i || !yt) return;
            const st = yt.getPlayerState?.();
            if (st !== 1 && st !== 3 && !soundTried) {
              soundTried = true;
              try { yt.mute(); yt.playVideo(); } catch { /* ignore */ }
              toast('Muted by the browser — tap the video for sound', 2600);
            }
          }, 1500);
        },
        onStateChange: (e) => {
          if (cur !== i) return;
          setIcon(e.data === YT.PlayerState.PLAYING);
          if (e.data === YT.PlayerState.PLAYING) { pausedAt = o.linePause ? pausedAt : -1; }
          if (e.data === YT.PlayerState.ENDED) {
            if (o.autoNext) goTo(i + 1);
            else { try { yt.seekTo(0, true); yt.playVideo(); } catch { /* ignore */ } }
          }
        },
      },
    });
    yt = mine;
  };

  const goTo = (i) => {
    const s = slide(Math.max(0, Math.min(items.length - 1, i))) || feedEl.querySelector('.fend');
    s?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // The slide that fills most of the screen is the live one.
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (!en.isIntersecting || en.intersectionRatio < 0.6) continue;
      const i = +en.target.dataset.i;
      if (Number.isFinite(i)) activate(i);
      else teardown(), (cur = -1);
    }
  }, { root: feedEl, threshold: [0.6] });
  const observeAll = () => feedEl.querySelectorAll('.fslide').forEach((s) => io.observe(s));
  observeAll();

  // ------------------------------------------------------------ controls
  const seekLine = (n) => {
    const cues = cuesOf(cur);
    if (!cues.length) return;
    const k = Math.max(0, Math.min(cues.length - 1, n));
    pausedAt = -1;
    line = k;
    paintLine(cur, k);
    try { yt?.seekTo(cues[k].t, true); yt?.playVideo(); } catch { /* not ready */ }
  };

  feedEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (b) {
      const s = b.closest('.fslide');
      if (+s.dataset.i !== cur) return;
      const act = b.dataset.act;
      if (act === 'play') {
        const st = yt?.getPlayerState?.();
        if (st === 1) yt.pauseVideo();
        else { try { yt?.unMute?.(); } catch { /* ignore */ } yt?.playVideo?.(); }
      } else if (act === 'prev') seekLine((line < 0 ? 0 : line) - 1);
      else if (act === 'next') seekLine((line < 0 ? 0 : line) + 1);
      else if (act === 'repeat') seekLine(line < 0 ? 0 : line);
      else if (act === 'speed') {
        o.speed = SPEEDS[(SPEEDS.indexOf(o.speed) + 1) % SPEEDS.length];
        try { yt?.setPlaybackRate(o.speed); } catch { /* ignore */ }
        feedEl.querySelectorAll('.fspeed').forEach((x) => { x.textContent = `${o.speed}×`; });
        saveOpts();
      }
      buzz();
      return;
    }
    // A coloured English word: pause and point at the Japanese it came from.
    const eg = e.target.closest('.eg');
    if (eg) {
      try { yt?.pauseVideo(); } catch { /* ignore */ }
      const s = eg.closest('.fslide');
      const g = eg.dataset.g;
      const hits = [...s.querySelectorAll(`[data-ja] .wchip[data-g="${g}"]`), ...s.querySelectorAll(`.eg[data-g="${g}"]`)];
      hits.forEach((x) => { x.classList.remove('pulse'); void x.offsetWidth; x.classList.add('pulse'); });
      buzz();
    }
    if (e.target.id === 'reshuffle') {
      items = order(pick(), level, new Set());
      teardown(); cur = -1;
      render(); observeAll();
      feedEl.scrollTo({ top: 0 });
    }
  }, { signal });

  // Tapping a Japanese word pauses and opens it, with its meaning in this line.
  let resumeAfter = false;
  bindWordTaps(feedEl, (chip) => {
    resumeAfter = yt?.getPlayerState?.() === 1;
    try { yt?.pauseVideo(); } catch { /* ignore */ }
    chip.classList.add('picked');
  }, (chip) => {
    const s = chip.closest('.fslide');
    const cue = cuesOf(+s.dataset.i)[Math.max(0, +s.dataset.n || 0)];
    return {
      here: cue && chip.dataset.g ? englishFor(cue, +chip.dataset.g) : '',
      onClose: () => {
        chip.classList.remove('picked');
        if (resumeAfter && !signal?.aborted) { try { yt?.playVideo(); } catch { /* ignore */ } }
      },
    };
  });

  // Keyboard, for a laptop: ↑/↓ or j/k between Shorts, space to pause.
  document.addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, textarea, select') || !document.getElementById('sheet').hidden) return;
    if (e.key === 'ArrowDown' || e.key === 'j') { e.preventDefault(); goTo(cur + 1); }
    else if (e.key === 'ArrowUp' || e.key === 'k') { e.preventDefault(); goTo(cur - 1); }
    else if (e.key === ' ') {
      e.preventDefault();
      const st = yt?.getPlayerState?.();
      if (st === 1) yt.pauseVideo(); else yt?.playVideo?.();
    } else if (e.key === 'ArrowLeft') seekLine((line < 0 ? 0 : line) - 1);
    else if (e.key === 'ArrowRight') seekLine((line < 0 ? 0 : line) + 1);
  }, { signal });

  // ------------------------------------------------------------ options
  document.getElementById('feedOpts')?.addEventListener('click', () => {
    const lvBtns = LV_ORDER.filter((l) => all.some((v) => v.lv === l));
    const body = openSheet(`
      <h2>Subtitles</h2>
      <div class="card" style="margin-top:12px">
        <label class="switch"><span>English translation</span><input type="checkbox" data-o="en" ${o.en ? 'checked' : ''}></label>
        ${L.marks.none ? '' : `<label class="switch"><span>${esc(L.marks.feed)}</span><input type="checkbox" data-o="furi" ${o.furi ? 'checked' : ''}></label>`}
        <label class="switch"><span>Pause after each line</span><input type="checkbox" data-o="linePause" ${o.linePause ? 'checked' : ''}></label>
        <label class="switch"><span>Go to the next Short when one ends</span><input type="checkbox" data-o="autoNext" ${o.autoNext ? 'checked' : ''}></label>
      </div>
      <h3 class="section-title">Levels in the feed</h3>
      <div class="seg" role="group" aria-label="Levels">
        <button data-lv="" aria-pressed="${!o.levels.length}">All</button>
        ${lvBtns.map((l) => `<button data-lv="${l}" aria-pressed="${o.levels.includes(l)}">${l}</button>`).join('')}
      </div>
      <p class="small faint" style="margin-top:12px">${all.length} Shorts · a word and its translation share a colour ·
        tap ${/^[AEIOU]/.test(L.name) ? 'an' : 'a'} ${L.name} word to look it up, an English one to see where it came from.</p>
      <button class="btn btn-block btn-ghost" style="margin-top:14px" data-close>Done</button>`);
    body.addEventListener('change', (e) => {
      const k = e.target.dataset.o;
      if (!k) return;
      o[k] = e.target.checked;
      saveOpts();
      feedEl.querySelectorAll('[data-en]').forEach((x) => { x.hidden = !o.en; });
      if (k === 'furi' && cur >= 0) paintLine(cur, Math.max(0, line));
    });
    body.addEventListener('click', (e) => {
      const b = e.target.closest('[data-lv]');
      if (!b) return;
      const l = b.dataset.lv;
      o.levels = !l ? [] : o.levels.includes(l) ? o.levels.filter((x) => x !== l) : [...o.levels, l];
      saveOpts();
      body.querySelectorAll('[data-lv]').forEach((x) => x.setAttribute('aria-pressed',
        String(x.dataset.lv ? o.levels.includes(x.dataset.lv) : !o.levels.length)));
      items = pick();
      teardown(); cur = -1;
      render(); observeAll();
      feedEl.scrollTo({ top: 0 });
    });
  });

  signal?.addEventListener('abort', () => {
    io.disconnect();
    teardown();
    closeSheet();
  });
}
