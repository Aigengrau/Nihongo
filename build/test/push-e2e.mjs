// Reminders through the push relay, end to end, with a REAL push service:
//
//   app (Edge) ──schedule──▶ relay (its own Worker code, run locally)
//       ▲                         │ alarm at the reminder's minute
//       └── service worker ◀── Windows push service (wns*.notify.windows.com)
//
// Needs Microsoft Edge installed (Playwright channel "msedge"): headless Edge
// will hold a real push subscription once the profile allows notifications,
// which Playwright's permission override alone does not achieve.
//   node build/test/push-e2e.mjs
import { chromium } from 'playwright';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startRelay } from '../../push/test/harness.mjs';
import { generateVapidKeys } from '../../push/src/webpush.js';

const BASE = process.env.NIHONGO_BASE || 'http://localhost:8099';
const PORT = 8787;
let fail = 0;
const check = (n, ok, d = '') => { if (!ok) fail++; console.log(`${ok ? 'OK  ' : 'FAIL'} ${n}${d ? '  — ' + d : ''}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Fresh keys every run: the test never touches the real relay's secret.
const vapid = await generateVapidKeys();
const relay = await startRelay({ port: PORT, vapid });

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nihongo-push-'));
fs.mkdirSync(path.join(dir, 'Default'), { recursive: true });
fs.writeFileSync(path.join(dir, 'Default', 'Preferences'), JSON.stringify({
  profile: { content_settings: { exceptions: { notifications: {
    [`${BASE},*`]: { last_modified: '13350000000000000', setting: 1 },
  } } } },
}));

let ctx;
try {
  ctx = await chromium.launchPersistentContext(dir, { channel: 'msedge', headless: true });
} catch (e) {
  console.log(`SKIP  Edge is not available here (${String(e.message).split('\n')[0]})`);
  await relay.close();
  process.exit(0);
}
// Point the app at the local relay, with this run's key. Routed at the
// context, so the service worker's precache gets the same file.
await ctx.route('**/js/push-config.js', (route) => route.fulfill({
  contentType: 'text/javascript',
  body: `export const RELAY_URL = 'http://localhost:${PORT}';\nexport const VAPID_PUBLIC_KEY = '${vapid.publicKey}';\n`,
}));
const page = ctx.pages()[0] || await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));

await page.goto(`${BASE}/#/settings`, { waitUntil: 'load' });
// A first visit installs the app's worker and then reloads the page, once.
await page.waitForFunction(() => navigator.serviceWorker.controller && performance.getEntriesByType('navigation')[0]?.type === 'reload', null, { timeout: 60000 }).catch(() => {});
await page.waitForTimeout(1500);
await page.click('#notifyOn');
// Windows takes its own time to hand out a push address.
for (let i = 0; i < 60 && !relay.requests.some((r) => r.path === '/v1/schedule'); i++) await page.waitForTimeout(500);
await page.waitForFunction(() => /on time, even with/.test(document.querySelector('#notifyNext')?.innerText || ''), null, { timeout: 10000 }).catch(() => {});

const schedule = relay.requests.find((r) => r.path === '/v1/schedule');
const sent = schedule ? JSON.parse(schedule.body) : null;
check('turning reminders on hands the relay a schedule', !!sent, `${relay.requests.map((r) => r.path).join(' ')}`);
check('…for a real push subscription', /notify\.windows\.com/.test(sent?.sub?.endpoint || ''), sent?.sub?.endpoint?.slice(0, 50));
check('…with the reminders already written', sent?.rows?.length > 0 && sent.rows.every((r) => r.t && r.at > Date.now()),
  `${sent?.rows?.length} rows, first "${sent?.rows?.[0]?.t}"`);
const [inbox] = await relay.dump();
check('the relay armed an alarm for the first one', inbox?.alarm === sent?.rows?.[0]?.at);

await page.waitForTimeout(500);
const how = await page.locator('#notifyNext').innerText();
check('Settings says they arrive on time with the app closed', /on time, even with Nihongo closed/.test(how), how.split('\n').pop());

const notes = async () => {
  const sw = ctx.serviceWorkers()[0];
  return sw ? sw.evaluate(() => self.registration.getNotifications().then((l) => l.map((n) => ({ t: n.title, tag: n.tag })))) : [];
};

// 1. Someone is looking at the app: a push arrives and nothing is shown.
await page.evaluate(async () => {
  const r = await import('./js/relay.js');
  await r.sync([{ key: 'notif:e2e-looking', at: Date.now() + 3000, kind: 'word', title: '語 見ている', body: 'you are here', url: '#/today', tag: 'nihongo-e2e-looking' }], { force: true });
});
await wait(9000);
check('no notification for someone already in the app', !(await notes()).some((n) => n.tag === 'nihongo-e2e-looking'), JSON.stringify(await notes()));

// 2. The app is closed: the push arrives at its minute and is shown.
await page.evaluate(async () => {
  const r = await import('./js/relay.js');
  await r.sync([{ key: 'notif:e2e-closed', at: Date.now() + 4000, kind: 'word', title: '語 水・みず', body: 'water', url: '#/words/N5?w=水', tag: 'nihongo-e2e-closed' }], { force: true });
});
await page.goto('about:blank');
const t0 = Date.now();
let got = null;
while (Date.now() - t0 < 30000 && !got) {
  await wait(1000);
  got = (await notes()).find((n) => n.tag === 'nihongo-e2e-closed') || null;
}
check('with the app closed, the reminder arrives through the push service', !!got, got ? `"${got.t}" after ${((Date.now() - t0) / 1000).toFixed(0)}s` : 'nothing within 30s');
check('…as the text the phone wrote, decrypted intact', got?.t === '語 水・みず', got?.t);

// 3. Studying today tells the relay, which drops "only if not studied" ones.
await page.goto(`${BASE}/#/today`, { waitUntil: 'load' });
await page.waitForTimeout(2000);
await page.evaluate(async () => {
  const r = await import('./js/relay.js');
  // Today, whatever the hour: an hour from 23:25 is tomorrow, which studying today does not cover.
  const at = Math.min(Date.now() + 3600e3, new Date().setHours(23, 58, 0, 0));
  await r.sync([
    { key: 'notif:e2e-nag', at, kind: 'streak', title: '火 nag', body: '', url: '#/today', tag: 'nihongo-e2e-nag', skipIfStudied: true },
    { key: 'notif:e2e-word', at: at + 60e3, kind: 'word', title: '語 word', body: '', url: '#/today', tag: 'nihongo-e2e-word' },
  ], { force: true });
  const p = await import('./js/progress.js');
  await p.bumpToday({ reviews: 1 });
});
await page.waitForTimeout(3500);
check('studying today is reported to the relay', relay.requests.some((r) => r.path === '/v1/studied'));
const after = (await relay.dump())[0];
check('…which drops the streak nag but keeps the word', after.rows.length === 1 && after.rows[0].k === 'notif:e2e-word',
  after.rows.map((r) => r.k).join(', '));

// 4. Off means off: the relay forgets the phone.
await page.goto(`${BASE}/#/settings`, { waitUntil: 'load' });
await page.waitForTimeout(2000);
await page.click('#notifyOff');
await page.waitForTimeout(2500);
check('turning reminders off tells the relay to forget this phone', relay.requests.some((r) => r.path === '/v1/forget'));
const gone = (await relay.dump())[0];
check('…and it holds nothing for it any more', !gone.sub && !gone.rows?.length && gone.alarm == null);

console.log(`\nerrors: ${errs.length ? [...new Set(errs)].join(' | ') : 'none'}`);
console.log(`\n=== push relay e2e ${fail === 0 && errs.length === 0 ? 'PASS' : `FAIL (${fail})`} ===`);
await ctx.close();
await relay.close();
fs.rmSync(dir, { recursive: true, force: true });
