// Shared UI: escaping, ruby rendering, tappable text, the word sheet, toasts.
import * as store from './store.js';
import * as dict from './dict.js';
import { tokenize } from './tokenize.js';
import { L } from './lang/index.js';
import * as register from './register.js';
import * as data from './data.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const el = (html) => {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
};

/** Render pre-computed furigana segments as ruby. */
export function ruby(segs, fallback = '') {
  if (!segs?.length) return esc(fallback);
  return segs.map(([text, rt]) =>
    rt ? `<ruby>${esc(text)}<rt>${esc(rt)}</rt></ruby>` : esc(text)
  ).join('');
}

// The reading aid over text — furigana, or the vowel marks. Some languages show
// it in running text unless the learner says never (Arabic without its vowels
// cannot be read aloud by a beginner); Japanese shows it only where asked.
let aid = L.marks.start;
store.setting('furigana', L.marks.start).then((v) => { aid = v || L.marks.start; });
/** Prose of ours with words of the language in it, set off by *stars*. */
export const prose = (s) => esc(s).replace(/\*([^*]+)\*/g, (_, w) => `<b class="in-prose" ${L.attr}>${w}</b>`);
export const aidInText = () => !!L.marks.inText && aid !== 'never';
export const setAid = (v) => { aid = v; };

/**
 * A vocabulary word as markup, with or without its reading aid. Two words that
 * look the same without it (`amb`: كَتَبَ and كُتُب are both كتب) always keep it.
 */
export function wordHTML(w, marks = true) {
  // Kana over kanji may stay on a question; pinyin would be the answer to it.
  if (w.f && (marks || w.amb || !L.marks.ruby)) return ruby(w.f, w.w);
  return esc(marks || w.amb ? w.w : L.strip(w.w));
}

/** A word as a question: without its reading aid, unless the learner always wants it. */
export const wordPlain = (w) => (L.marks.ruby && w.f && (w.amb || aid === 'always') ? ruby(w.f, w.w)
  : esc(w.amb || aid === 'always' ? w.w : L.strip(w.w)));

/** What a word is called in the dictionary: its spelling, or — where one
 *  spelling is two words (长 cháng, 长 zhǎng) — the spelling and how it is said. */
export const nameOf = (w) => w.b || w.w;

/**
 * A line of the language as plain markup, not tappable: for buttons, examples
 * and answers. Where the reading goes above the text (pinyin) it carries it;
 * everywhere else this is just the text. Before the dictionary has arrived the
 * line goes up bare and is completed when it has.
 */
const rubyLine = (s) => tokenize(s, dict.lookup).map((t) => (t.r ? ruby(L.furigana(t.s, t.r), t.s) : esc(t.s))).join('');
export function lineHTML(s) {
  if (!L.marks.ruby || !aidInText() || !s) return esc(s);
  return dict.isLoaded() ? rubyLine(s) : `<span data-late="${esc(s)}">${esc(s)}</span>`;
}
if (L.marks.ruby) {
  dict.load().then(() => {
    for (const n of document.querySelectorAll('[data-late]')) {
      n.innerHTML = n.classList.contains('wtext') ? tappable(n.dataset.late) : rubyLine(n.dataset.late);
      n.removeAttribute('data-late');
    }
  }).catch(() => { /* the text is already there without it */ });
}

// ---------- toast ----------
let toastTimer;
export function toast(msg, ms = 2000) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}

// Haptics are Chromium-only; Safari has never shipped the Vibration API,
// so this is decoration and nothing may depend on it.
export const buzz = (ms = 8) => { try { navigator.vibrate?.(ms); } catch { /* ignore */ } };

// ---------- audio ----------
// Words are spoken by a real native speaker wherever a recording exists
// (the language's audio.json: JapanesePod101's dictionary audio for Japanese,
// Wikimedia Commons recordings for Arabic). Text-to-speech is the fallback: sentences, words with no
// recording, and anything while offline — the recordings stream from their CDN
// and are not cached (cross-origin audio would cost ~7MB of quota a file).
let voices = null;
let voicePref = '';   // voiceURI the learner picked in Settings; '' = automatic
store.setting('voiceURI', '').then((v) => { voicePref = v || ''; });

/** Every voice this device offers for the language, best first. */
export function langVoices() {
  if (voices === null) voices = speechSynthesis?.getVoices?.() || [];
  const lang = (v) => v.lang?.toLowerCase().replace('_', '-') || '';
  const mine = voices.filter((v) => lang(v).startsWith(L.voice) && !L.voiceNot?.test(lang(v)));
  // Network and "enhanced"/"premium" voices are the natural-sounding ones;
  // the compact offline voices are what made words sound synthetic.
  const score = (v) => (/natural|neural|premium|enhanced|online|wavenet/i.test(v.name) ? 4 : 0)
    + (/google/i.test(v.name) ? 2 : 0) + (v.localService === false ? 1 : 0) - (/compact/i.test(v.name) ? 3 : 0);
  return mine.sort((a, b) => score(b) - score(a));
}
export function langVoice() {
  const list = langVoices();
  return (voicePref && list.find((v) => v.voiceURI === voicePref)) || list[0] || null;
}
export const getVoicePref = () => voicePref;
export async function setVoicePref(uri) {
  voicePref = uri || '';
  await store.setSetting('voiceURI', voicePref);
}
if (typeof speechSynthesis !== 'undefined') {
  speechSynthesis.addEventListener?.('voiceschanged', () => { voices = speechSynthesis.getVoices(); });
  voices = speechSynthesis.getVoices();
  if (!voices.length) voices = null;
}

let rec = null;   // { pair: Map('word|reading' -> id), surface: Map, reading: Map }
const recP = fetch(`${L.data}/audio.json`).then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then((obj) => {
  const pair = new Map(Object.entries(obj));
  const surface = new Map();
  const reading = new Map();
  const count = (m, k, id) => m.set(k, m.has(k) && m.get(k) !== id ? 0 : id);  // 0 = ambiguous
  for (const [key, id] of pair) {
    const [w, r] = key.split('|');
    count(surface, w, id);
    count(reading, r, id);
  }
  rec = { pair, surface, reading };
  return rec;
});
export const wordAudioReady = () => recP;

/**
 * The recording for a word, or 0. A bare string is matched as a written form,
 * then as a reading — but only when exactly one word owns it, because はし
 * alone could be 橋 or 箸, and they are said differently.
 */
export function recordingId(word, reading) {
  if (!rec) return 0;
  if (word && reading) {
    const id = rec.pair.get(`${word}|${reading}`);
    if (id) return id;
  }
  const s = String(word || reading || '').trim();
  return rec.surface.get(s) || (reading ? 0 : rec.reading.get(s)) || 0;
}

let player = null;
let playToken = 0;
function stopAll() {
  playToken++;
  try { player?.pause(); } catch { /* ignore */ }
  try { speechSynthesis?.cancel(); } catch { /* ignore */ }
}

// One speech rate for the whole app, so changing it in Settings or on the
// Listen player changes it everywhere — review cards, word sheets, drills.
export const SPEECH_RATES = [0.5, 0.65, 0.8, 1, 1.25, 1.5, 2];
let speechRate = 0.9;
store.setting('speechRate', 0.9).then((r) => { speechRate = Number(r) || 0.9; });

export const getSpeechRate = () => speechRate;
export async function setSpeechRate(r) {
  speechRate = Number(r) || 1;
  await store.setSetting('speechRate', speechRate);
  window.dispatchEvent(new CustomEvent('nihongo:rate', { detail: speechRate }));
  return speechRate;
}
/** Step to the next rate in the list and return it. */
export function cycleSpeechRate(dir = 1) {
  const i = SPEECH_RATES.indexOf(speechRate);
  const next = SPEECH_RATES[((i < 0 ? 3 : i) + dir + SPEECH_RATES.length) % SPEECH_RATES.length];
  setSpeechRate(next);
  return next;
}
export const rateLabel = (r = speechRate) => `${String(r).replace(/\.0$/, '')}×`;

/** Text-to-speech only. */
function tts(text, rate) {
  try {
    if (!window.speechSynthesis || !text) return false;
    const v = langVoice();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = L.tts;
    if (v) u.voice = v;
    u.rate = rate ?? speechRate;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
    return true;
  } catch { return false; }
}

/**
 * Speak the language. Must be called inside the tap handler or iOS ignores it.
 * A word with a native recording plays the recording; anything else is read
 * by the device's voice for the language.
 * @param {string|{w:string,r:string}} what  text, or a word with its reading
 * @param {number} [rate] override the global rate for this utterance
 */
export function speak(what, rate) {
  const word = typeof what === 'object' && what ? what.w : what;
  const reading = typeof what === 'object' && what ? what.r : '';
  const fallback = L.sayText(word, reading);
  const id = navigator.onLine === false ? 0 : recordingId(word, reading);
  stopAll();
  if (!id) return tts(fallback, rate);

  const mine = playToken;
  try {
    player = player || new Audio();
    player.src = L.audioUrl(id);
    // Recordings are natural speed; only the slow settings slow them down.
    const r = rate ?? speechRate;
    player.playbackRate = r < 0.8 ? r : 1;
    player.preservesPitch = true;
    // A stalled or failed stream falls back to the voice, never to silence.
    let started = false;
    const fail = () => {
      if (started || mine !== playToken) return;
      started = true;
      try { player.pause(); } catch { /* ignore */ }
      tts(fallback, rate);
    };
    player.onplaying = () => { started = true; };
    player.onerror = fail;
    setTimeout(fail, 2500);
    player.play().catch(fail);
    return true;
  } catch { return tts(fallback, rate); }
}
export const canSpeak = () => typeof speechSynthesis !== 'undefined';

// ---------- tappable text ----------
/**
 * Turn a sentence into tappable word chips.
 * Tokens can be supplied (baked at build time) or computed here — the runtime
 * tokenizer costs about 4ms a sentence, which is fine for a subtitle line.
 */
// Verified furigana for the JLPT vocabulary, filled in once the level data is
// loaded. Until then furigana falls back to the cautious dictionary path.
let furiVocab = null;
export async function loadFurigana() {
  if (furiVocab) return furiVocab;
  try {
    const { byWord } = await data.allVocab();
    furiVocab = byWord;
  } catch { furiVocab = new Map(); }
  return furiVocab;
}

/**
 * Map of surface form -> 'known' | 'learning' | 'new', so reading text can show
 * at a glance what you already have. Underlining only the words you have not
 * learned is the single clearest progress signal a reader can give.
 */
export async function knownWords() {
  try {
    const [{ byId }, cards] = await Promise.all([data.allVocab(), store.all('cards')]);
    const m = new Map();
    for (const c of cards) {
      if (c.vocabId == null) continue;
      const w = byId.get(c.vocabId);
      if (!w) continue;
      // Stable for more than two weeks counts as known; anything in the deck
      // but not yet stable is "learning".
      const state = c.state === 2 && c.S > 14 ? 'known' : c.state === 0 ? 'new' : 'learning';
      for (const k of L.vocabKeys(w)) if (k) m.set(k, state);
    }
    for (const s of await store.all('saved')) if (!m.has(s.key || s.word)) m.set(s.key || s.word, 'learning');
    return m;
  } catch { return new Map(); }
}

export function tappable(text, { tokens = null, knownMap = null, furigana = aidInText() } = {}) {
  const toks = tokens || (dict.isLoaded() ? tokenize(text, dict.lookup) : null);
  if (!toks) return `<span class="wtext"${L.marks.ruby && furigana ? ` data-late="${esc(text)}"` : ''}>${esc(furigana ? text : L.strip(text))}</span>`;

  const chip = (t) => {
    const state = knownMap?.get(t.base || t.s) || 'new';
    let inner = esc(furigana ? t.s : L.strip(t.s));
    if (furigana && L.marks.ruby) {
      if (t.r) inner = ruby(L.furigana(t.s, t.r), t.s);       // said by the sentence itself
    } else if (furigana && L.hasReadingAid(t.s)) {
      // Prefer the JLPT entry's segmentation: those readings are verified and
      // come pre-aligned from JmdictFurigana. Falling back to "first kana form
      // in the dictionary" guesses badly on names — 中山 is なかやま, not ちゅうやま —
      // so only do that for a common, single-reading entry.
      const known = furiVocab?.get(t.s);
      if (known?.f) inner = ruby(known.f, t.s);
      else if (!t.chain?.length && t.entry?.common && t.entry.kana?.length === 1 && t.entry.kanji?.includes(t.s)) {
        inner = ruby(L.furigana(t.s, t.entry.kana[0]), t.s);
      }
    }
    // A marked form is drawn in its register's colour — no badge after it.
    const mark = register.markOf(t.s, t.base);
    return `<button class="wchip" data-w="${esc(t.base || t.s)}" data-s="${esc(t.s)}" data-known="${state}"${
      mark ? ` data-reg="${mark.tag}" title="${esc(register.LABELS[mark.tag]?.name || mark.tag)}"` : ''}>${inner}</button>`;
  };

  // A line must not start with closing punctuation (。、」 or ،). Each token is its own
  // inline element, which hands the browser a break opportunity right before
  // them, so bind trailing punctuation to the word it follows.
  const out = [];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (t.kind === 'punct') { out.push(`<span class="wpunct">${esc(t.s)}</span>`); continue; }
    let html = chip(t);
    while (i + 1 < toks.length && toks[i + 1].kind === 'punct' && L.noLineStart.test(toks[i + 1].s)) {
      html += `<span class="wpunct">${esc(toks[i + 1].s)}</span>`;
      i++;
    }
    out.push(`<span class="wgroup">${html}</span>`);
  }
  return `<span class="wtext">${out.join('')}</span>`;
}

/** Delegate taps on .wchip inside a container to the word sheet. */
export function bindWordTaps(container, onOpen, sheetOpts) {
  container.addEventListener('click', (e) => {
    const chip = e.target.closest('.wchip');
    if (!chip || !container.contains(chip)) return;
    e.preventDefault();
    e.stopPropagation();
    onOpen?.(chip);
    buzz();
    openWordSheet(chip.dataset.s, chip.dataset.w, typeof sheetOpts === 'function' ? sheetOpts(chip) : sheetOpts);
  });
}

// ---------- bottom sheet ----------
const sheetEl = () => document.getElementById('sheet');
let sheetOnClose = null;

export function closeSheet() {
  const s = sheetEl();
  if (s.hidden) return;
  s.hidden = true;
  document.body.style.overflow = '';
  sheetOnClose?.();
  sheetOnClose = null;
}

/**
 * Open the bottom sheet with fresh content. The body element is replaced, not
 * refilled: callers attach click handlers to what this returns, and on a
 * reused element every opening stacked one more — after five kanji, one tap
 * on a word opened five sheets. A slow caller still holding the old element
 * now writes into a detached node instead of over the sheet opened after it.
 */
export function openSheet(html, onClose) {
  const s = sheetEl();
  const old = document.getElementById('sheetBody');
  const body = old.cloneNode(false);
  body.innerHTML = html;
  old.replaceWith(body);
  s.hidden = false;
  document.body.style.overflow = 'hidden';
  sheetOnClose = onClose;
  return body;
}

document.addEventListener('click', (e) => {
  if (e.target.closest('[data-close]')) closeSheet();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

const MISC = L.sheet.misc;   // misc codes worth a tag of their own: keigo, dialects

/**
 * The word detail sheet. Reachable from everywhere — subtitles, stories,
 * word lists, review — and never navigates, so reading position is kept.
 * `here` is what the word means in the line it was tapped in (the Shorts
 * subtitles know this exactly); `onClose` runs when the sheet is dismissed.
 */
export async function openWordSheet(surface, base = null, { here = '', onClose = null } = {}) {
  const body = openSheet(`<div class="center muted" style="padding:32px">…</div>`, onClose);
  const hereRow = here ? `<p class="sheet-here"><span class="sheet-here-k">In this line</span> ${esc(here)}</p>` : '';

  // Where things are glued onto a word, the sheet takes apart the one tapped;
  // otherwise the dictionary form is all there is to explain.
  const info = (base && L.sheet.takesApart && dict.explain(surface, base)) || dict.explain(base || surface) || dict.explain(surface);
  const { byWord } = await data.allVocab().catch(() => ({ byWord: new Map() }));
  const known = byWord.get(info?.base || base || surface) || byWord.get(surface) || null;

  if (!info && !known) {
    body.innerHTML = `
      <h2 class="jp-lg" ${L.attr}>${esc(surface)}</h2>
      ${hereRow}
      <p class="muted" style="margin-top:12px">${here ? 'Not in the dictionary as a single word.' : 'No dictionary entry found for this.'}</p>
      <button class="btn btn-block" style="margin-top:16px" data-close>Close</button>`;
    return;
  }

  const entry = info?.entries?.[0];

  // The level row and the dictionary entry are looked up separately, and for a kana
  // surface with kanji homophones they disagree: は would show the headword 歯
  // ("tooth") above the gloss "indicates sentence topic". Only trust the JLPT
  // row when it actually names the same word as the entry we are about to show.
  // Match on the WRITTEN form only. Matching on the reading is too loose: 歯
  // ("tooth") is an N5 word read は, so it would be accepted as the headword
  // for the particle は and the sheet would read "歯 — indicates sentence topic".
  const coherent = !entry || !known
    || entry.kanji?.includes(nameOf(known)) || entry.kana?.includes(known.w);
  const vocab = coherent ? known : null;

  const headword = vocab?.w || entry?.word || entry?.kanji?.[0] || entry?.kana?.[0] || surface;
  // What it is saved under: the same, except where one spelling is two words.
  const name = vocab ? nameOf(vocab) : (entry?.word && entry.kanji?.[0]) || headword;
  const reading = vocab?.r || entry?.kana?.[0] || '';
  const segs = vocab?.f || null;

  let isSaved = !!(await store.get('saved', name));
  const inflected = info?.inflection?.length
    ? `<p class="small muted" style="margin-top:6px">${L.sheet.inflection(surface, info, esc)}</p>`
    : '';

  const senses = (entry?.senses || (vocab ? vocab.senses.map((s) => ({
    gloss: s.g, posLabels: s.p, miscLabels: (s.x || []).map((m) => MISC[m]).filter(Boolean),
  })) : [])).slice(0, 5);

  const tags = [];
  if (vocab) tags.push(`<span class="lv-chip lv-${vocab.lv}">${vocab.lv}</span>`);
  if (vocab?.cls) tags.push(`<span class="pos-tag">${esc(vocab.cls)}</span>`);
  if (vocab?.fq) tags.push(`<span class="pos-tag">#${vocab.fq} common</span>`);
  for (const m of new Set((vocab?.misc || entry?.senses?.flatMap((s) => s.misc) || []))) {
    if (MISC[m]) tags.push(`<span class="pos-tag keigo">${MISC[m]}</span>`);
  }

  const examples = (vocab?.x || []).slice(0, 2);
  const mark = register.markOf(surface, info?.base || base);

  body.innerHTML = `
    <div class="spread" style="align-items:flex-start">
      <div style="min-width:0">
        <h2 class="jp-lg" ${L.attr}>${segs ? ruby(segs, headword) : esc(headword)}</h2>
        ${reading && !segs ? `<p class="muted jp-sm" ${L.readingAttr}>${esc(reading)}</p>` : ''}
        ${inflected}
        ${hereRow}
      </div>
      ${canSpeak() ? `<button class="appbar-icon" id="sheetSpeak" aria-label="Pronounce">
        <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><path d="M4 9v6h4l5 4V5L8 9H4zm12.5 3a4.5 4.5 0 00-2.5-4v8a4.5 4.5 0 002.5-4z"/></svg>
      </button>` : ''}
    </div>

    <div style="margin:10px 0 2px">${tags.join('')}</div>
    ${L.sheet.extra({ vocab, entry }, esc)}

    ${mark ? `<div class="card reg-card reg-${mark.tag}" style="margin-top:8px">
      <div class="row" style="gap:8px">${register.badge(mark.tag)}
        <b class="reg-name">${esc(register.LABELS[mark.tag]?.name || mark.tag)}</b></div>
      <p class="small muted" style="margin-top:6px">${esc(register.LABELS[mark.tag]?.hint || '')}</p>
      ${mark.en ? `<p class="small" style="margin-top:4px">${esc(mark.en)}</p>` : ''}
      ${mark.note ? `<p class="small" style="margin-top:6px;color:var(--indigo)">${prose(mark.note)}</p>` : ''}
      ${mark.src ? `<a class="btn btn-sm" style="margin-top:8px" href="#/track/${esc(mark.src.split('/')[0])}/${esc(mark.src.split('/')[1])}">Where this comes from</a>` : ''}
    </div>` : ''}

    <div style="margin-top:8px">
      ${senses.map((s, i) => `
        <div class="sense">
          <span class="sense-n">${i + 1}</span>
          <div>
            <div>${esc(s.gloss)}</div>
            ${(s.posLabels || []).length ? `<div style="margin-top:4px">${s.posLabels.slice(0, 4).map((p) => `<span class="pos-tag">${esc(p)}</span>`).join('')}</div>` : ''}
            ${(s.miscLabels || []).length ? `<div>${s.miscLabels.map((p) => `<span class="pos-tag keigo">${esc(p)}</span>`).join('')}</div>` : ''}
          </div>
        </div>`).join('')}
    </div>

    ${examples.length ? `<h3 class="section-title">Examples</h3>
      ${examples.map(([ja, en]) => `<div class="ex">
        <div class="jp-sm" ${L.attr}>${lineHTML(ja)}</div>
        <div class="ex-en">${esc(en)}</div>
      </div>`).join('')}` : ''}

    ${L.conj.has(vocab)
      ? `<button class="btn btn-block btn-ghost" style="margin-top:12px" id="sheetConj">${L.conj.button || 'Conjugations'}</button>` : ''}

    <div class="row" style="margin-top:16px;gap:8px">
      <button class="btn btn-block ${isSaved ? '' : 'btn-primary'}" id="sheetSave">
        ${isSaved ? '★ Saved — remove' : '☆ Save to my words'}
      </button>
    </div>
    <button class="btn btn-block btn-ghost" style="margin-top:8px" data-close>Close</button>
  `;

  body.querySelector('#sheetSpeak')?.addEventListener('click', () => speak({ w: headword, r: reading }));
  // A root, a kanji or a character named in the sheet opens its own card.
  for (const b of body.querySelectorAll('[data-char]')) {
    b.addEventListener('click', async () => {
      const { openChar } = await import('./kanji.js');
      if (!(await openChar(b.dataset.char))) toast(`${L.char.Title} ${b.dataset.char}: no card of its own`);
    });
  }

  body.querySelector('#sheetSave')?.addEventListener('click', async (ev) => {
    const btn = ev.currentTarget;
    btn.disabled = true;
    if (isSaved) {
      await store.del('saved', name);
      await store.del('cards', `saved:${name}:rec`);
      isSaved = false;
      toast('Removed from your words');
      btn.textContent = '☆ Save to my words';
      btn.classList.add('btn-primary');
    } else {
      await store.put('saved', {
        key: name, word: headword, reading,
        meaning: senses[0]?.gloss || '', lv: vocab?.lv || null,
        vocabId: vocab?.id ?? null, added: Date.now(),
      });
      // If this word is already in a level deck, or was saved before, keep the
      // existing card — re-saving must never wipe its stability and due date.
      const key = `saved:${name}:rec`;
      const existing = await store.get('cards', key);
      const levelCard = vocab ? await store.get('cards', `vocab:${vocab.id}:rec`) : null;
      if (levelCard) {
        // Already in a level deck: promote it rather than create a duplicate.
        // Saving a word is an explicit "teach me this", so it should not wait
        // behind several hundred words it happens to sit after in the list.
        if (levelCard.state === 0 && (levelCard.ord ?? 0) >= 0) {
          await store.put('cards', { ...levelCard, ord: -Date.now() });
        }
      } else if (!existing) {
        const { newCard } = await import('./srs.js');
        // Negative ord puts an explicitly saved word at the FRONT of the new
        // queue. A timestamp would have parked it behind all 8,050 level words.
        await store.put('cards', newCard(key, 'saved', {
          word: headword, reading, vocabId: vocab?.id ?? null, lv: vocab?.lv ?? null, ord: -Date.now(),
          ...(name === headword ? {} : { name }),
        }));
      }
      isSaved = true;
      toast(levelCard ? 'Saved — moved to the front of your reviews' : 'Saved — it is next up in your reviews');
      buzz(12);
      btn.textContent = '★ Saved — remove';
      btn.classList.remove('btn-primary');
    }
    btn.disabled = false;
    window.dispatchEvent(new CustomEvent('nihongo:saved-changed'));
  });

  body.querySelector('#sheetConj')?.addEventListener('click', async () => {
    const table = await data.conjugations();
    const rows = table[vocab.id];
    if (!rows) return toast('No conjugation table for this word');
    const labels = L.conj.labels;
    openSheet(`
      <h2 style="margin-bottom:4px"><span ${L.attr}>${esc(headword)}</span> <span class="muted small">${esc(rows.cls)}</span></h2>
      <div style="margin-top:10px">
        ${Object.entries(rows.forms).map(([k, v]) => `
          <div class="spread" style="padding:9px 0;border-top:1px solid var(--line)">
            <span class="small muted">${esc(labels[k] || k)}</span>
            <span class="jp-sm" ${L.attr}>${lineHTML(v)}</span>
          </div>`).join('')}
      </div>
      <button class="btn btn-block btn-ghost" style="margin-top:14px" data-close>Close</button>`);
  });
}
