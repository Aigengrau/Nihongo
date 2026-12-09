// Register and dialect marking.
//
// Some forms are not wrong, just marked: 食べてる is casual, せや is Kansai. A
// learner reading real Japanese needs to know which is which, because using a
// dialect form in a job interview or a casual contraction with a client lands
// badly. Marked forms are drawn in their register's colour wherever they
// appear — Kansai in amber — with no badge to read around.
//
// The index is built from the Beyond-JLPT track content (build/lib/tracks.mjs)
// so it never drifts from what the app teaches.

import * as store from './store.js';
import * as dict from './dict.js';
import { resetTokenizerCache } from './tokenize.js';

export const LABELS = {
  casual: { name: 'Casual', hint: 'Plain / spoken form — friends, not clients.', misc: 'col' },
  kansai: { name: 'Kansai', hint: 'Kansai dialect 関西弁 — Osaka, Kyoto, Kobe.', misc: 'ksb' },
  tohoku: { name: 'Tohoku', hint: 'Tohoku dialect 東北弁.', misc: 'thb' },
  hokkaido: { name: 'Hokkaido', hint: 'Hokkaido dialect.', misc: 'hob' },
  hakata: { name: 'Hakata', hint: 'Hakata / Kyushu dialect 博多弁.', misc: 'kyu' },
  nagoya: { name: 'Nagoya', hint: 'Nagoya dialect 名古屋弁.', misc: 'dialect' },
  hiroshima: { name: 'Hiroshima', hint: 'Hiroshima dialect 広島弁.', misc: 'dialect' },
  okinawa: { name: 'Okinawa', hint: 'Okinawan / うちなーぐち.', misc: 'rkb' },
};

export const DIALECTS = ['kansai', 'tohoku', 'hokkaido', 'hakata', 'nagoya', 'hiroshima', 'okinawa'];

let index = null;
let enabled = null;

async function loadIndex() {
  if (index) return index;
  try {
    index = await fetch('./data/register.json').then((r) => r.json());
  } catch { index = {}; }
  teachDictionary(index);
  return index;
}

const GODAN = { う: 'v5u', く: 'v5k', ぐ: 'v5g', す: 'v5s', つ: 'v5t', ぬ: 'v5n', ぶ: 'v5b', む: 'v5m', る: 'v5r' };

/**
 * Most dialect words are not in the everyday dictionary the app carries —
 * JMdict's "common" set has no めっちゃ, no ほんま — so Kansai text broke into
 * one-kana fragments: め・っ・ちゃ, nothing to tap, nothing to colour. Every
 * marked form becomes a dictionary word of its own, glossed from the track it
 * came from, and the tokenizer is told to forget what it had already decided.
 */
function teachDictionary(idx) {
  const extra = [];
  for (const [form, row] of Object.entries(idx || {})) {
    if (!row?.en) continue;
    const verb = /^to /.test(row.en) && GODAN[form.slice(-1)];
    const adj = !verb && /い$/.test(form) && !/^to /.test(row.en);
    extra.push({
      form,
      gloss: row.en,
      pos: [verb || (adj ? 'adj-i' : 'exp')],
      misc: [...new Set(row.t.map((t) => LABELS[t]?.misc).filter(Boolean))],
    });
  }
  dict.extend(extra);
  resetTokenizerCache();
}

/** Which tags the learner has asked to see. Defaults to casual + Kansai. */
export async function enabledTags() {
  if (enabled) return enabled;
  const saved = await store.setting('registerTags', null);
  enabled = new Set(saved ?? ['casual', 'kansai']);
  return enabled;
}

export async function setEnabledTags(tags) {
  enabled = new Set(tags);
  await store.setSetting('registerTags', [...enabled]);
  window.dispatchEvent(new CustomEvent('nihongo:register'));
}

export async function ready() {
  await Promise.all([loadIndex(), enabledTags()]);
  return index;
}

/**
 * The marking for one surface form, or null. Checks the surface and the
 * dictionary base, so 食べてた finds 食べてる's entry through its base form.
 * @returns {{tag:string, en:string, note:string, src:string}|null}
 */
export function markOf(surface, base) {
  if (!index || !enabled?.size) return null;
  for (const key of [surface, base]) {
    const row = key && index[key];
    if (!row) continue;
    const tag = row.t.find((t) => enabled.has(t));
    if (tag) return { tag, en: row.en, note: row.note, src: row.src };
  }
  return null;
}

/** Every marked form, for the browse screen. */
export function all() {
  if (!index) return [];
  return Object.entries(index)
    .map(([form, r]) => ({ form, ...r }))
    .sort((a, b) => a.t[0].localeCompare(b.t[0]) || a.form.localeCompare(b.form, 'ja'));
}

/**
 * A small dot in the register's colour, for legends — Settings, the word
 * sheet, the list of marked forms. Running text never gets one: there the word
 * itself is coloured, because a badge after every せや was more to read past
 * than the word it was marking.
 */
export const badge = (tag) => {
  const l = LABELS[tag];
  if (!l) return '';
  return `<span class="reg reg-${tag}" title="${l.name}" aria-hidden="true"></span>`;
};
