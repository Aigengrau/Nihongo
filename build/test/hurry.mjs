// Tapping on before a screen has finished drawing. Screens wait for the deck or
// the network and then paint; the one left behind must never paint over the one
// you went to. (It did: Settings could come back under Today's address.)
//   OLD_MAIN=file  serves that file as js/main.js, to see the test catch it
import { chromium, devices } from 'playwright';
import fs from 'node:fs';
const BASE = process.env.NIHONGO_BASE || 'http://localhost:8099';
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block' });
if (process.env.OLD_MAIN) await ctx.route('**/js/main.js', (r) => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(process.env.OLD_MAIN, 'utf8') }));
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
let fail = 0;
const check = (n, ok, d = '') => { if (!ok) fail++; console.log(`${ok ? 'OK  ' : 'FAIL'} ${n}${d && !ok ? '  — ' + d : ''}`); };

await page.goto(`${BASE}/#/today`, { waitUntil: 'load' });
await page.waitForSelector('.tile');
// What each screen alone has on it.
const END = { '/today': '.tile', '/saved': null };
const FROM = ['/settings', '/stats', '/levels', '/level/N5', '/words/N5/list', '/grammar/N5', '/read', '/tracks', '/review', '/watch', '/listen', '/conjugate/N5'];
const look = () => page.evaluate(() => ({ title: document.getElementById('appbarTitle').textContent, text: document.querySelector('main').innerText, mains: document.querySelectorAll('main#view').length }));
const want = {};
for (const to of Object.keys(END)) {
  await page.evaluate((h) => { location.hash = h; }, to);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(400);
  want[to] = await look();
}
for (const to of Object.keys(END)) {
  const bad = [];
  for (const from of FROM) {
    for (const wait of [0, 5, 15, 40, 90]) {
      await page.evaluate(async ([a, b, ms]) => {
        location.hash = a;
        await new Promise((r) => setTimeout(r, ms));
        location.hash = b;
      }, [from, to, wait]);
      await page.waitForTimeout(350);
      const got = await look();
      if (got.title !== want[to].title || got.text !== want[to].text || got.mains !== 1) bad.push(`${from} left after ${wait} ms: “${got.title}” / ${got.text.slice(0, 40).replace(/\s+/g, ' ')}`);
    }
  }
  check(`${to} stays ${to}, whatever was left half drawn (${FROM.length * 5} tries)`, !bad.length, `${bad.length} wrong, first: ${bad.slice(0, 3).join(' | ')}`);
}
check('no errors on the way', !errs.length, errs.join(' | '));
console.log(`\n=== hurry ${fail ? 'FAIL' : 'PASS'} ===`);
await browser.close();
process.exit(fail ? 1 : 0);
