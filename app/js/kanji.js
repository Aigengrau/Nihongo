// One kanji, shown the same way everywhere: review, the level list, drills.
//
// Kanji cards in the review deck used to carry only a word-shaped record —
// the character, and up to three readings joined into one string — and the
// review screen looked the meaning up as if it were a word. It found none, so
// a card came up as a bare character, then "ニチ・ジツ・ひ" and no English at
// all. Everything kanji-shaped now goes through here.
import * as data from './data.js';
import { esc, ruby, openSheet, openWordSheet } from './ui.js';

/**
 * KANJIDIC marks okurigana with a dot and affixes with a dash: あ.く, -び.
 * A learner reads those as あ(く) and 〜び.
 */
export const prettyReading = (r) => String(r ?? '')
  .replace(/^-/, '〜').replace(/-$/, '〜').replace(/\.(.+)$/, '($1)');

export const onyomi = (k, n = 3) => (k?.on || []).slice(0, n).map(prettyReading);
export const kunyomi = (k, n = 3) => (k?.kun || []).slice(0, n).map(prettyReading);
export const meaning = (k, n = 3) => (k?.m || []).slice(0, n).join(', ');

/** The reading to speak for a kanji on its own: its first word, else a reading. */
export function sayable(k, words = []) {
  const r = words[0]?.r || (k?.kun || [])[0] || (k?.on || [])[0] || k?.c || '';
  return String(r).replace(/[-.]/g, '');
}

const levelCache = new Map();
/** Kanji entries by character, for the given levels. Levels not downloaded are skipped. */
export async function kanjiByChar(levels) {
  const out = new Map();
  for (const lv of new Set(levels.filter(Boolean))) {
    if (!levelCache.has(lv)) levelCache.set(lv, data.kanji(lv).catch(() => { levelCache.delete(lv); return []; }));
    for (const k of await levelCache.get(lv)) out.set(k.c, k);
  }
  return out;
}

/** Words that use a kanji, from its own level's word list. */
export async function wordsFor(k, max = 8) {
  if (!k?.v?.length) return [];
  const list = await data.vocab(k.lv).catch(() => []);
  const byId = new Map(list.map((w) => [w.id, w]));
  return k.v.map((id) => byId.get(id)).filter(Boolean).slice(0, max);
}

/** The readings as two labelled rows. */
export const readingsHTML = (k) => `
  <div class="spread" style="padding:5px 0"><span class="small muted">On'yomi</span>
    <span class="jp-sm" lang="ja">${esc(onyomi(k, 6).join('、') || '—')}</span></div>
  <div class="spread" style="padding:5px 0;border-top:1px solid var(--line)"><span class="small muted">Kun'yomi</span>
    <span class="jp-sm" lang="ja">${esc(kunyomi(k, 6).join('、') || '—')}</span></div>`;

/** The full card for one character, as a bottom sheet. */
export async function openKanjiSheet(k) {
  if (!k) return;
  const examples = await wordsFor(k);
  const body = openSheet(`
    <div class="center">
      <div class="jp-lg" lang="ja" style="font-size:72px;line-height:1.15">${esc(k.c)}</div>
      <div style="font-size:18px;font-weight:650">${esc((k.m || []).join(', '))}</div>
    </div>
    <div class="row" style="justify-content:center;gap:8px;margin:12px 0;flex-wrap:wrap">
      ${k.lv ? `<span class="lv-chip lv-${k.lv}">${k.lv}</span>` : ''}
      ${k.s ? `<span class="pos-tag">${k.s} strokes</span>` : ''}
      ${k.g ? `<span class="pos-tag">grade ${k.g}</span>` : ''}
      ${k.fq ? `<span class="pos-tag">#${k.fq} most used</span>` : ''}
    </div>
    <div class="card">${readingsHTML(k)}</div>
    ${k.comp?.length ? `<h3 class="section-title">Built from</h3>
      <div class="row" style="flex-wrap:wrap;gap:6px">
        ${k.comp.map((c) => `<span class="pos-tag" lang="ja" style="font-size:14px">${esc(c.r)}${c.m ? ` <span class="faint">${esc(c.m)}</span>` : ''}</span>`).join('')}
      </div>` : ''}
    ${examples.length ? `<h3 class="section-title">Words using it</h3>
      <div class="list">
        ${examples.map((w) => `<button class="wrow" data-word="${esc(w.w)}">
          <span class="wrow-main"><span class="wrow-jp" lang="ja">${w.f ? ruby(w.f, w.w) : esc(w.w)}</span>
          <span class="wrow-en">${esc((w.m || []).slice(0, 2).join(', '))}</span></span></button>`).join('')}
      </div>` : ''}
    <button class="btn btn-block btn-ghost" style="margin-top:14px" data-close>Close</button>`);
  body.addEventListener('click', (e) => {
    const w = e.target.closest('[data-word]');
    if (w) openWordSheet(w.dataset.word);
  });
}
