// One building block — a kanji, or an Arabic root — shown the same way
// everywhere: review, the level list, drills. What its readings are called and
// how they look is the language's business (pack.char); the layout is here.
//
// Kanji cards in the review deck used to carry only a word-shaped record —
// the character, and up to three readings joined into one string — and the
// review screen looked the meaning up as if it were a word. It found none, so
// a card came up as a bare character, then "ニチ・ジツ・ひ" and no English at
// all. Everything kanji-shaped now goes through here.
import * as data from './data.js';
import { esc, wordHTML, nameOf, openSheet, openWordSheet } from './ui.js';
import { L } from './lang/index.js';

export const meaning = (k, n = 3) => (k?.m || []).slice(0, n).join(', ');

/** What to speak for one on its own. */
export const sayable = (k, words = []) => L.char.say(k, words);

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

/**
 * Words that use it. A kanji shows words from its own level; a root's family
 * runs across every level, and seeing all of it is the point of the card.
 */
export async function wordsFor(k, max = L.char.family || 8) {
  if (!k?.v?.length) return [];
  const byId = L.char.family
    ? await data.allVocab().then((a) => a.byId).catch(() => new Map())
    : new Map((await data.vocab(k.lv).catch(() => [])).map((w) => [w.id, w]));
  return k.v.map((id) => byId.get(id)).filter(Boolean).slice(0, max);
}

/** The readings as labelled rows. */
export const readingsHTML = (k) => L.char.rows(k).map(([label, text], n) => `
  <div class="spread" style="padding:5px 0${n ? ';border-top:1px solid var(--line)' : ''}"><span class="small muted">${esc(label)}</span>
    <span class="jp-sm" ${L.attr}>${esc(text || '—')}</span></div>`).join('');

/** Open the card of one character or root, whatever level it belongs to. */
export async function openChar(c) {
  const all = await kanjiByChar(data.LEVELS);
  if (all.has(c)) openKanjiSheet(all.get(c));
  return all.has(c);
}

/** The full card for one character, as a bottom sheet. */
export async function openKanjiSheet(k) {
  if (!k) return;
  const examples = await wordsFor(k);
  const body = openSheet(`
    <div class="center">
      <div class="jp-lg char-big" ${L.attr} style="font-size:${L.char.size || 72}px;line-height:1.15">${esc(k.c)}</div>
      <div style="font-size:18px;font-weight:650">${esc((k.m || []).join(', '))}</div>
    </div>
    <div class="row" style="justify-content:center;gap:8px;margin:12px 0;flex-wrap:wrap">
      ${k.lv ? `<span class="lv-chip lv-${k.lv}">${k.lv}</span>` : ''}
      ${L.char.tags(k).map((t) => `<span class="pos-tag">${esc(t)}</span>`).join('')}
    </div>
    <div class="card">${readingsHTML(k)}</div>
    ${k.comp?.length ? `<h3 class="section-title">Built from</h3>
      <div class="row" style="flex-wrap:wrap;gap:6px">
        ${k.comp.map((c) => `<span class="pos-tag" ${L.attr} style="font-size:14px">${esc(c.r)}${c.m ? ` <span class="faint">${esc(c.m)}</span>` : ''}</span>`).join('')}
      </div>` : ''}
    ${examples.length ? `<h3 class="section-title">${esc(L.char.sheetWords)}</h3>
      <div class="list">
        ${examples.map((w) => `<button class="wrow" data-word="${esc(nameOf(w))}">
          <span class="wrow-main"><span class="wrow-jp" ${L.attr}>${wordHTML(w)}</span>
          <span class="wrow-en">${esc((w.m || []).slice(0, 2).join(', '))}</span></span></button>`).join('')}
      </div>` : ''}
    <button class="btn btn-block btn-ghost" style="margin-top:14px" data-close>Close</button>`);
  body.addEventListener('click', (e) => {
    const w = e.target.closest('[data-word]');
    if (w) openWordSheet(w.dataset.word);
  });
}
