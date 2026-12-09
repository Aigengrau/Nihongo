// No screen may be wider than the phone.
//
// On Android, Chrome answers a page wider than the screen by widening the
// LAYOUT viewport to fit it. The fixed tab bar is anchored to that bigger box,
// so it slides partly off the bottom of the screen, and the page wobbles
// sideways under a vertical swipe. The kana chart did exactly that.
//
// This test used to compare the page's scrollWidth with innerWidth — but
// innerWidth IS the widened layout viewport, so the two always agreed and the
// check could never fail. It now compares against the screen itself
// (documentElement.clientWidth), and asserts the layout viewport was never
// widened at all.
import { chromium, devices } from 'playwright';
const BASE = process.env.NIHONGO_BASE || 'http://localhost:8099';
const browser = await chromium.launch();
let fails = 0;

const ROUTES = [
  '/today', '/levels', '/level/N5', '/kana', '/kana/quiz',
  '/words/N5', '/words/N5/cards', '/words/N5/quiz', '/words/N5/match', '/words/N5/listen',
  '/kanji/N5', '/kanji/N5/cards', '/kanji/N5/quiz', '/kanji/N5/match', '/kanji/N5/listen',
  '/grammar/N5', '/grammar/N5/all', '/learn/N5', '/learn/N5/kanji', '/learn/N5/grammar',
  '/review', '/conjugate/N5', '/produce', '/read/N5', '/read/s/n5-white-cat',
  '/listen/N5', '/listen/s/n5-white-cat', '/watch/N5', '/saved', '/stats', '/settings',
  '/marked', '/tracks', '/track/dialects', '/track/dialects/osaka-words',
  '/track/dialects/osaka-home', '/track/dialects/kansai-negative', '/business/keigo-irregulars', '/credits',
];

const measure = (page) => page.evaluate(() => {
  const cw = document.documentElement.clientWidth;
  const bar = document.getElementById('tabbar').getBoundingClientRect();
  const wide = [];
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (!r.width || r.right <= cw + 1) continue;
    // Inside a horizontal scroller (the mode bar) is fine: it scrolls there.
    let p = el.parentElement, scrolled = false;
    while (p && p !== document.body) {
      const ox = getComputedStyle(p).overflowX;
      if (ox === 'auto' || ox === 'scroll' || ox === 'hidden' || ox === 'clip') { scrolled = true; break; }
      p = p.parentElement;
    }
    if (!scrolled) wide.push(`${el.tagName.toLowerCase()}.${[...el.classList].join('.')} R${r.right.toFixed(0)}`);
  }
  return {
    cw, iw: innerWidth, sw: document.documentElement.scrollWidth,
    barBottom: Math.round(bar.bottom), ih: innerHeight,
    vvTop: window.visualViewport ? Math.round(window.visualViewport.offsetTop) : 0,
    wide: wide.slice(0, 4),
  };
});

async function swipeUp(page, width) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: width / 2, y: 560 }] });
  for (let y = 560; y >= 180; y -= 40) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: width / 2 - 12, y }] });
    await page.waitForTimeout(12);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(450);
  await cdp.detach();
}

for (const width of [412, 360, 320]) {
  const ctx = await browser.newContext({ ...devices['Pixel 7'], viewport: { width, height: 760 } });
  const page = await ctx.newPage();
  console.log(`\n=== ${width}px ===`);
  // A deck, so the study screens have something on them.
  await page.goto(`${BASE}/#/today`, { waitUntil: 'load' });
  await page.waitForTimeout(900);
  if (await page.locator('#start').count()) { await page.click('#start'); await page.waitForTimeout(900); }

  for (const hash of ROUTES) {
    await page.goto(`${BASE}/#${hash}`, { waitUntil: 'load' });
    await page.waitForTimeout(700);
    const a = await measure(page);
    await swipeUp(page, width);
    const b = await measure(page);
    const ok = a.iw === a.cw && a.sw <= a.cw + 1 && !a.wide.length
      && b.iw === b.cw && b.barBottom <= b.ih && b.vvTop === 0;
    if (!ok) fails++;
    console.log(`${ok ? 'OK  ' : 'FAIL'} ${hash.padEnd(34)} screen=${a.cw} layout=${a.iw}/${b.iw} page=${a.sw} bar=${b.barBottom}/${b.ih}${b.vvTop ? ` vv+${b.vvTop}` : ''}${a.wide.length ? `  wide: ${a.wide.join(', ')}` : ''}`);
  }

  // The kana quiz after a wrong answer: the card shakes sideways, and that
  // transform must not widen the page either.
  await page.goto(`${BASE}/#/kana/quiz`, { waitUntil: 'load' });
  await page.waitForTimeout(700);
  const wrongId = await page.evaluate(async () => {
    const k = await (await fetch('./data/kana.json')).json();
    const glyph = document.querySelector('.qz-glyph')?.textContent.trim();
    const right = k.flat.find((c) => c.hira === glyph || c.kata === glyph || c.romaji === glyph);
    const b = [...document.querySelectorAll('#opts [data-id]')].find((x) => +x.dataset.id !== right?.id);
    return b?.dataset.id;
  });
  if (wrongId) await page.click(`#opts [data-id="${wrongId}"]`);
  await page.waitForTimeout(150);
  const s = await measure(page);
  const shakeOk = s.iw === s.cw && s.sw <= s.cw + 1;
  if (!shakeOk) fails++;
  console.log(`${shakeOk ? 'OK  ' : 'FAIL'} ${'kana quiz, mid-shake'.padEnd(34)} layout=${s.iw} page=${s.sw}`);

  // The safety net: even a deliberately oversized element must not widen it.
  await page.goto(`${BASE}/#/kana`, { waitUntil: 'load' });
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    const d = document.createElement('div');
    d.style.cssText = 'width:1500px;height:20px;background:red';
    document.getElementById('view').appendChild(d);
  });
  await page.waitForTimeout(200);
  const n = await measure(page);
  const netOk = n.iw === n.cw && n.sw <= n.cw + 1;
  if (!netOk) fails++;
  console.log(`${netOk ? 'OK  ' : 'FAIL'} ${'a 1500px element is contained'.padEnd(34)} layout=${n.iw} page=${n.sw}`);

  // The grade buttons must be above the tab bar on the first learn card.
  await page.goto(`${BASE}/#/learn/N5`, { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  const fold = await page.evaluate(() => {
    const btn = document.querySelector('#next, #reveal, .grade');
    if (!btn) return null;
    const b = btn.getBoundingClientRect();
    const bar = document.getElementById('tabbar').getBoundingClientRect();
    return { btnBottom: Math.round(b.bottom), barTop: Math.round(bar.top) };
  });
  if (fold) {
    const ok = fold.btnBottom <= fold.barTop;
    if (!ok) fails++;
    console.log(`${ok ? 'OK  ' : 'FAIL'} ${'primary action above tab bar'.padEnd(34)} btnBottom=${fold.btnBottom} barTop=${fold.barTop}`);
  }
  await ctx.close();
}
console.log(`\n=== layout ${fails === 0 ? 'PASS' : `FAIL (${fails})`} ===`);
await browser.close();
