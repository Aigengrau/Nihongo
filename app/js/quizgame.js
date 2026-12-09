// The quiz you can lose — kana, kanji and words all play by the same rules:
//
//   · nothing comes up twice in a row, or again within the next few questions;
//   · a miss comes back, but only after several others, once you have had
//     time to forget the answer you were just shown;
//   · three strikes and the run is over. The score is how far you got, and
//     the best run is kept, per quiz, in your progress.
//
// No stakes beyond that: none of this touches the review schedule.
import * as store from './store.js';
import { buzz } from './ui.js';

export const STRIKES = 3;

const rand = (n) => Math.floor(Math.random() * n);
export const shuffle = (a) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = rand(i + 1); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
};

/**
 * Chooses what to ask next.
 * @template T
 */
export class Picker {
  /**
   * @param {T[]} items
   * @param {(x:T) => string|number} key
   * @param {object} [o]
   * @param {number} [o.gap]       how many questions before an item may return
   * @param {[number, number]} [o.retry]  a miss returns after this many others (min, max)
   * @param {() => number} [o.random]
   */
  constructor(items, key, { gap, retry = [4, 7], random = Math.random } = {}) {
    this.items = items;
    this.key = key;
    this.random = random;
    this.gap = gap ?? Math.max(1, Math.min(8, Math.floor(items.length / 3)));
    this.retry = retry;
    this.recent = [];
    this.again = [];     // [{ item, at }]: misses waiting for their turn
    this.asked = 0;
    this.stats = new Map();
  }

  next() {
    const isRecent = (x) => this.recent.includes(this.key(x));
    const waiting = new Set(this.again.map((a) => this.key(a.item)));
    let pick = null;

    const ready = this.again.findIndex((a) => a.at <= this.asked && !isRecent(a.item));
    if (ready >= 0) pick = this.again.splice(ready, 1)[0].item;

    if (!pick) {
      let pool = this.items.filter((x) => !isRecent(x) && !waiting.has(this.key(x)));
      if (!pool.length) pool = this.items.filter((x) => this.key(x) !== this.recent[this.recent.length - 1]);
      if (!pool.length) pool = this.items;
      // Lean towards what has not come up yet and what has been missed before.
      const weight = (x) => {
        const s = this.stats.get(this.key(x));
        if (!s) return 3;
        return s.wrong ? 2.5 : 1;
      };
      const total = pool.reduce((a, x) => a + weight(x), 0);
      let r = this.random() * total;
      for (const x of pool) { r -= weight(x); if (r <= 0) { pick = x; break; } }
      pick ||= pool[pool.length - 1];
    }

    this.asked++;
    this.recent.push(this.key(pick));
    while (this.recent.length > this.gap) this.recent.shift();
    return pick;
  }

  /** Record an answer. A miss is queued to come back a few questions later. */
  result(item, ok) {
    const k = this.key(item);
    const s = this.stats.get(k) || { right: 0, wrong: 0 };
    if (ok) s.right++; else s.wrong++;
    this.stats.set(k, s);
    if (!ok && !this.again.some((a) => this.key(a.item) === k)) {
      const [lo, hi] = this.retry;
      this.again.push({ item, at: this.asked + lo + Math.floor(this.random() * (hi - lo + 1)) });
    }
  }
}

// ------------------------------------------------------------------ feedback
const reduced = () => matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Re-trigger a one-shot CSS animation class. */
function flash(el, cls) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;   // restart the animation if it is already applied
  el.classList.add(cls);
}

export function rightFx(btn) {
  buzz(12);
  flash(btn, 'qz-right');
}

/** A miss has to be felt: a double buzz, the card shakes, the answer shows. */
export function wrongFx({ card, picked, answer, strikes }) {
  try { navigator.vibrate?.([90, 60, 140]); } catch { /* haptics are a bonus */ }
  if (!reduced()) flash(card, 'qz-shake');
  flash(picked, 'qz-wrong');
  flash(answer, 'qz-answer');
  const marks = strikes?.querySelectorAll('.qz-strike');
  const hit = marks ? [...marks].find((m) => !m.classList.contains('on')) : null;
  if (hit) { hit.classList.add('on'); flash(hit, 'qz-pop'); }
}

export function gameOverFx() {
  try { navigator.vibrate?.([120, 70, 120, 70, 260]); } catch { /* ignore */ }
}

/** The three ✕ marks. `used` of them are lit. */
export const strikesHTML = (used) => `<span class="qz-strikes" aria-label="${used} of ${STRIKES} strikes">
  ${Array.from({ length: STRIKES }, (_, i) => `<span class="qz-strike${i < used ? ' on' : ''}">✕</span>`).join('')}
</span>`;

// ------------------------------------------------------------------ best runs
const KEY = (id) => `quiz:${id}`;

export async function best(id) {
  const row = await store.get('progress', KEY(id));
  return row?.best || 0;
}

/**
 * File a finished run. Returns the best before this run and whether it was beaten.
 * @param {string} id     e.g. kana:hira, kanji:N5
 * @param {string} label  how Stats names it
 */
export async function recordRun(id, label, { score, asked }) {
  const row = (await store.get('progress', KEY(id))) || { key: KEY(id), best: 0, games: 0, right: 0, asked: 0 };
  const before = row.best || 0;
  const next = {
    ...row,
    label,
    best: Math.max(before, score),
    games: (row.games || 0) + 1,
    right: (row.right || 0) + score,
    asked: (row.asked || 0) + asked,
    last: score,
    at: Date.now(),
  };
  await store.put('progress', next);
  return { before, best: next.best, isNew: score > before && score > 0, games: next.games };
}

/** Every quiz played, best first, for the Stats screen. */
export async function allRuns() {
  const rows = await store.all('progress');
  return rows
    .filter((r) => typeof r?.key === 'string' && r.key.startsWith('quiz:') && r.games)
    .sort((a, b) => (b.at || 0) - (a.at || 0));
}
