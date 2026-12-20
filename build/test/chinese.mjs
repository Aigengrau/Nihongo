// Chinese in a phone browser: the switch, every screen, and that no language
// can see or touch another's progress.
import fs from 'node:fs';
import { chromium, devices } from 'playwright';
const BASE = process.env.NIHONGO_BASE || 'http://localhost:8099';
const D = new URL('../../app/data/zh/', import.meta.url);
const data = (f) => JSON.parse(fs.readFileSync(new URL(f, D), 'utf8'));
const STORY = data('stories/index.json')[0].id;
// Every page of every track: nothing else shows all the kinds of exercise.
const MODULES = data('tracks/index.json').flatMap((t) => [`/track/${t.id}`, ...data(`tracks/${t.id}.json`).modules.map((m) => `/track/${t.id}/${m.id}`)]);
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 780 } });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(`${page.url().split('#')[1]}: ${e.message}`));
page.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith(BASE)) errs.push(`${r.status()} ${r.url().slice(BASE.length)}`); });
let fail = 0;
const check = (n, ok, d = '') => { if (!ok) fail++; console.log(`${ok ? 'OK  ' : 'FAIL'} ${n}${d && !ok ? '  — ' + d : ''}`); };
const go = async (hash, sel = 'main > *') => {
  await page.evaluate((h) => { location.hash = h; }, hash);
  await page.waitForFunction(([h]) => location.hash.startsWith(`#${h}`), [hash]);
  await page.waitForSelector(sel, { timeout: 10000 });
  await page.waitForTimeout(350);
};
const text = () => page.evaluate(() => document.querySelector('main').innerText);
const cards = (db) => page.evaluate((name) => new Promise((res) => {
  const r = indexedDB.open(name);
  r.onsuccess = () => { const d = r.result; if (!d.objectStoreNames.contains('cards')) { d.close(); return res([]); }
    const q = d.transaction('cards').objectStore('cards').getAll(); q.onsuccess = () => { d.close(); res(q.result.map((c) => `${c.key} ${c.word || c.kanji || c.pattern || ''}`)); }; };
  r.onerror = () => res(null);
}), db);

// ------------------------------------------------- Japanese first, as always
await page.goto(`${BASE}/#/today`, { waitUntil: 'load' });
// On a first visit the app installs its worker and then reloads itself, once.
await page.waitForFunction(() => navigator.serviceWorker.controller && performance.getEntriesByType('navigation')[0]?.type === 'reload', null, { timeout: 60000 });
await page.waitForSelector('.tile');
check('opens in Japanese', (await page.evaluate(() => document.documentElement.dataset.lang)) === 'ja');
await go('/learn/N5', '.btn');
await page.waitForTimeout(800);
const before = await cards('nihongo');
check('Japanese has cards in its deck', before.length > 0);

// --------------------------------------------------------------- the switch
await go('/settings', 'main button');
const reload = page.waitForNavigation({ waitUntil: 'load', timeout: 15000 }).catch(() => {});
await page.getByRole('button', { name: 'Chinese', exact: true }).click();
await reload;
await page.waitForFunction(() => document.documentElement.dataset.lang === 'zh', null, { timeout: 10000 });
await go('/today', '.tile');
// Wait for the level itself: Today draws its tiles before its numbers are in.
await page.waitForFunction(() => /HSK1/.test(document.querySelector('main').innerText), null, { timeout: 10000 }).catch(() => {});
{ const t = await text(); check('switches to Chinese from Settings', /HSK1/.test(t) && !/N5/.test(t), `${page.url()} ${t.slice(0, 300)}`.replace(/\s+/g, ' ')); }

// -------------------------------------------------------------- every screen
const screens = ['/today', '/levels', '/level/HSK1', '/level/HSK6', '/words/HSK1', '/words/HSK1/list', '/words/HSK4/cards', '/words/HSK1/quiz', '/words/HSK1/match', '/words/HSK1/listen',
  '/kanji/HSK1', '/kanji/HSK3/cards', '/kanji/HSK1/quiz', '/kanji/HSK1/match', '/grammar/HSK1', '/grammar/HSK1/all', '/learn/HSK1', '/learn/HSK2/kanji', '/learn/HSK3/grammar',
  '/kana', '/kana/quiz', '/conjugate/HSK1', '/conjugate/HSK5', '/review', '/produce', '/shorts', '/watch', '/watch/HSK3', '/read', '/read/HSK6', `/read/s/${STORY}`, '/read/s/paste',
  '/listen', `/listen/s/${STORY}`, '/saved', '/stats', '/settings', '/credits', '/marked', '/tracks', ...MODULES];
// One grammar point per level, at the address the app itself links to.
for (const lv of ['HSK1', 'HSK2', 'HSK3', 'HSK4', 'HSK5', 'HSK6']) {
  await go(`/grammar/${lv}/all`, 'a.wrow');
  screens.push(await page.evaluate(() => document.querySelector('main a.wrow').getAttribute('href').slice(1)));
}
const empty = []; const wide = []; const foreign = []; const shrunk = []; const stars = [];
for (const s of screens) {
  try { await go(s); } catch (e) { empty.push(`${s} (${e.message.split('\n')[0].slice(0, 60)})`); continue; }
  const t = await text();
  const bad = t.match(/something went wrong|not found|undefined|\[object/i) || t.match(/\bNaN\b/);
  if (t.trim().length < 12 || bad) empty.push(`${s}: ${bad ? t.slice(Math.max(0, bad.index - 30), bad.index + 30) : t}`.replace(/\s+/g, ' '));
  if (/[\u0621-\u064a\u3040-\u30fa]/.test(t)) foreign.push(`${s}: ${t.match(/.{0,12}[\u0621-\u064a\u3040-\u30fa].{0,12}/)[0]}`);
  if (/\*\p{L}/u.test(t)) stars.push(`${s}: ${t.match(/.{0,12}\*\p{L}.{0,12}/u)[0]}`);
  const w = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (w > 1) wide.push(`${s} +${w}px`);
  const cut = await page.evaluate(() => [...document.querySelectorAll('main button, main .tile-ico')].filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 2).map((e) => e.innerText.slice(0, 20)).slice(0, 3));
  if (cut.length) shrunk.push(`${s}: ${cut.join(', ')}`);
}
check(`${screens.length} screens all show something`, !empty.length, empty.join(' | '));
check('none is wider than the phone', !wide.length, wide.join(' | '));
check('no Japanese or Arabic is left on any of them', !foreign.length, foreign.join(' | '));
check('no note shows its asterisks', !stars.length, stars.join(' | '));
check('no label is cut off', !shrunk.length, shrunk.join(' | '));

// ---------------------------------------------------------- a word is a word
await go('/read/s/zh-late-bus', '.wchip rt');
check('pinyin stands over the text', /wǎn/.test(await page.evaluate(() => document.querySelector('.wchip rt').closest('main').innerText)));
// Pinyin sits between the characters in the page's text, so a word is found without it.
const tap = (word, at = '.wchip') => page.evaluate(([w, sel]) => {
  const bare = (n) => { const c = n.cloneNode(true); c.querySelectorAll('rt, rp').forEach((x) => x.remove()); return c.textContent; };
  [...document.querySelectorAll(sel)].find((n) => bare(n) === w).click();
}, [word, at]);
await tap('上班');
await page.waitForSelector('.sheet', { timeout: 5000 });
await page.waitForTimeout(400);
const sheet = await page.evaluate(() => document.querySelector('.sheet').innerText);
check('tapping a word gives its meaning and its characters', /to work|go to work/.test(sheet) && /班/.test(sheet), sheet.slice(0, 160));
await page.getByRole('button', { name: /save to my words/i }).click();
await page.waitForTimeout(400);
await page.goto(`${BASE}/#/saved`, { waitUntil: 'load' });
await page.reload({ waitUntil: 'load' });
await page.waitForSelector('main [data-word="上班"]', { timeout: 8000 }).catch(() => {});
check('a saved word is there after a reload', await page.locator('main [data-word="上班"]').count() > 0);

// ------------------------------------------- the drills only Chinese has
await go('/kana/quiz', '#replay');
check('a tone is asked by ear, in four tones', (await page.evaluate(() => {
  const o = [...document.querySelectorAll('.qz-opt')].map((b) => b.innerText.trim());
  return o.length === 4 && new Set(o.map((x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))).size === 1;
})));
await go('/conjugate/HSK2', '[data-a]');
check('the pattern drill offers four different answers', (await page.evaluate(() => new Set([...document.querySelectorAll('[data-a]')].map((b) => b.dataset.a)).size)) === 4);
// Building a word from its syllables: a card old enough to be asked that way.
const target = await page.evaluate(async () => {
  const s = await import('./js/store.js'); const d = await import('./js/data.js');
  const w = (await d.vocab('HSK1')).find((x) => x.w === '朋友');
  await s.put('cards', { key: `vocab:${w.id}:rec`, deck: 'level:HSK1', state: 2, S: 40, D: 5, due: Date.now() + 86400000, lastReview: Date.now() - 86400000,
    reps: 8, lapses: 0, learnReps: 0, suspended: false, word: w.w, reading: w.r, vocabId: w.id, ord: w.ord, lv: 'HSK1' });
  return w.r;
});
await page.goto(`${BASE}/#/today`, { waitUntil: 'load' });
await go('/produce', '#tiles .kana-cell');
check('the tiles are syllables, wrong tones among them', await page.evaluate(() => [...document.querySelectorAll('#tiles .kana-cell')].filter((b) => /^p[eéèě]ng$/i.test(b.innerText.trim().normalize('NFC')) || /^p.ng$/.test(b.innerText.trim())).length > 1));
for (const syl of target.split(' ')) await page.locator('#tiles .kana-cell:not([disabled])').filter({ hasText: new RegExp(`^\\s*${syl}\\s*$`) }).first().click();
check('what is built reads as pinyin', (await page.locator('#built').innerText()).trim() === target, await page.locator('#built').innerText());
await page.click('#check');
await page.waitForTimeout(500);
check('and is marked right', !/you built/i.test(await text()), (await text()).slice(0, 120));

// ------------------------------------------------------------------- shorts
await go('/shorts', '.fslide');
check('the Shorts feed has Chinese ones', (await page.evaluate(() => document.querySelectorAll('.fslide:not(.fend)').length)) >= 10);
await page.locator('.fslide [data-ja] .wchip').first().click();
await page.waitForSelector('.sheet', { timeout: 5000 });
// The sheet opens with “…” and fills in when the dictionary answers.
check('a word in them can be tapped', await page.waitForFunction(() => /[a-z]{3}/i.test(document.querySelector('.sheet')?.innerText || ''), null, { timeout: 5000 }).then(() => true, () => false));

// --------------------------------------------------------------- one lesson
await go('/learn/HSK1', '.btn');
await page.getByRole('button', { name: 'Got it' }).click();
await page.waitForTimeout(500);
check('Learn moves on to the next word', /2 \/ 10/.test(await text()));
await go('/words/HSK1/quiz', 'main button');
check('the quiz asks with four answers', (await page.evaluate(() => [...document.querySelectorAll('main button')].filter((b) => b.dataset.k || b.dataset.a || b.dataset.id).length)) >= 4);

// ----------------------------------------------------- nothing leaked across
const zhCards = await cards('nihongo-zh');
const after = await cards('nihongo');
check('Chinese cards sit in their own deck', zhCards.length > 0 && zhCards.every((c) => !/[\u3040-\u30fa]/.test(c)));
check('and nothing went into the Arabic or Spanish one', !(await cards('nihongo-ar'))?.length && !(await cards('nihongo-es'))?.length);
check('the Japanese deck is exactly as it was', JSON.stringify(after) === JSON.stringify(before), `${before.length} → ${after.length}`);
// The app reloads itself for this; a second reload from here would only collide with it.
await page.evaluate(() => { location.hash = '/today?lang=ja'; });
await page.waitForFunction(() => document.documentElement.dataset.lang === 'ja', null, { timeout: 15000 });
await page.waitForSelector('.tile');
check('a Japanese reminder opens Japanese again', (await page.evaluate(() => document.documentElement.dataset.lang)) === 'ja' && /N5/.test(await text()));

check('no errors on the way', !errs.length, [...new Set(errs)].slice(0, 6).join(' | '));
await browser.close();
console.log(`\n=== CHINESE ${fail ? 'FAIL' : 'PASS'} ===`);
process.exit(fail ? 1 : 0);
