// German in a phone browser: the switch, every screen, and that no language
// can see or touch another's progress.
import { chromium, devices } from 'playwright';
const BASE = process.env.NIHONGO_BASE || 'http://localhost:8099';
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
await page.getByRole('button', { name: 'German', exact: true }).click();
await reload;
await page.waitForFunction(() => document.documentElement.dataset.lang === 'de', null, { timeout: 10000 });
await go('/today', '.tile');
// Wait for the level itself: Today draws its tiles before its numbers are in.
await page.waitForFunction(() => /A1/.test(document.querySelector('main').innerText), null, { timeout: 10000 }).catch(() => {});
{ const t = await text(); check('switches to German from Settings', /A1/.test(t) && !/N5/.test(t), `${page.url()} ${t.slice(0, 300)}`.replace(/\s+/g, ' ')); }

// -------------------------------------------------------------- every screen
const screens = ['/today', '/levels', '/level/A1', '/level/C1', '/words/A1', '/words/A1/list', '/words/B2/cards', '/words/A1/quiz', '/words/A1/match', '/words/A1/listen',
  '/kanji/A1', '/kanji/B1/cards', '/kanji/A1/quiz', '/kanji/A1/match', '/grammar/A1', '/grammar/A1/all', '/learn/A1', '/learn/A2/kanji', '/learn/B1/grammar',
  '/kana', '/kana/quiz', '/conjugate/A1', '/conjugate/B2', '/review', '/produce', '/shorts', '/watch', '/watch/B1', '/read', '/read/C1', '/read/s/the-cat', '/read/s/paste',
  '/listen', '/listen/s/the-letter', '/saved', '/stats', '/settings', '/credits', '/marked', '/tracks', '/track/regions', '/track/regions/greetings', '/track/regions/getting-around', '/track/travel', '/track/business', '/track/numbers', '/track/spoken', '/track/media'];
// One grammar point per level, at the address the app itself links to.
for (const lv of ['A1', 'A2', 'B1', 'B2', 'C1']) {
  await go(`/grammar/${lv}/all`, 'a.wrow');
  screens.push(await page.evaluate(() => document.querySelector('main a.wrow').getAttribute('href').slice(1)));
}
const empty = []; const wide = []; const foreign = []; const shrunk = []; const stars = [];
for (const s of screens) {
  try { await go(s); } catch (e) { empty.push(`${s} (${e.message.split('\n')[0].slice(0, 60)})`); continue; }
  const t = await text();
  const bad = t.match(/something went wrong|not found|undefined|\[object|\bNaN\b/i);
  if (t.trim().length < 12 || bad) empty.push(`${s}: ${bad ? t.slice(Math.max(0, bad.index - 30), bad.index + 30) : t}`.replace(/\s+/g, ' '));
  if (/[\u0621-\u064a\u3040-\u30ff\u4e00-\u9fff]/.test(t)) foreign.push(`${s}: ${t.match(/.{0,12}[\u0621-\u064a\u3040-\u30ff\u4e00-\u9fff].{0,12}/)[0]}`);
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
await go('/read/s/the-cat', '.wchip');
check('the text runs left to right', (await page.evaluate(() => getComputedStyle(document.querySelector('.wchip')).direction)) === 'ltr');
await page.locator('.wchip', { hasText: 'schläft' }).first().click();
await page.waitForSelector('.sheet', { timeout: 5000 });
await page.waitForTimeout(400);
const sheet = await page.evaluate(() => document.querySelector('.sheet').innerText);
check('tapping a form names its verb and what it means', /schlafen/.test(sheet) && /to sleep/.test(sheet) && /he, she|er, sie/.test(sheet), sheet.slice(0, 80));
await page.getByRole('button', { name: /save to my words/i }).click();
await page.waitForTimeout(400);
await page.goto(`${BASE}/#/saved`, { waitUntil: 'load' });
await page.reload({ waitUntil: 'load' });
await page.waitForFunction(() => /schlafen/.test(document.querySelector('main')?.innerText || ''), null, { timeout: 8000 }).catch(() => {});
check('a saved word is there after a reload', /schlafen/.test(await text()));

// ------------------------------------------------------------------- shorts
await go('/shorts', '.fslide');
check('the Shorts feed has German ones', (await page.evaluate(() => document.querySelectorAll('.fslide:not(.fend)').length)) >= 10);
await page.locator('.fslide [data-ja] .wchip').first().click();
await page.waitForSelector('.sheet', { timeout: 5000 });
// The sheet opens with “…” and fills in when the dictionary answers.
check('a word in them can be tapped', await page.waitForFunction(() => /[a-z]{3}/i.test(document.querySelector('.sheet')?.innerText || ''), null, { timeout: 5000 }).then(() => true, () => false));

// --------------------------------------------------------------- one lesson
await go('/learn/A1', '.btn');
await page.getByRole('button', { name: 'Got it' }).click();
await page.waitForTimeout(500);
check('Learn moves on to the next word', /2 \/ 10/.test(await text()));
await go('/words/A1/quiz', 'main button');
check('the quiz asks with four answers', (await page.evaluate(() => [...document.querySelectorAll('main button')].filter((b) => b.dataset.k || b.dataset.a || b.dataset.id).length)) >= 4);

// ----------------------------------------------------- nothing leaked across
const deCards = await cards('nihongo-de');
const after = await cards('nihongo');
check('German cards sit in their own deck', deCards.length > 0 && deCards.every((c) => !/[\u3040-\u30ff\u4e00-\u9fff]/.test(c)));
check('and nothing went into the Arabic one', !(await cards('nihongo-ar'))?.length);
check('the Japanese deck is exactly as it was', JSON.stringify(after) === JSON.stringify(before), `${before.length} → ${after.length}`);
// The app reloads itself for this; a second reload from here would only collide with it.
await page.evaluate(() => { location.hash = '/today?lang=ja'; });
await page.waitForFunction(() => document.documentElement.dataset.lang === 'ja', null, { timeout: 15000 });
await page.waitForSelector('.tile');
check('a Japanese reminder opens Japanese again', (await page.evaluate(() => document.documentElement.dataset.lang)) === 'ja' && /N5/.test(await text()));

check('no errors on the way', !errs.length, [...new Set(errs)].slice(0, 6).join(' | '));
await browser.close();
console.log(`\n=== GERMAN ${fail ? 'FAIL' : 'PASS'} ===`);
process.exit(fail ? 1 : 0);
