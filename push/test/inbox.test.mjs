// The relay's per-phone logic, with a fake push service.
//   node push/test/inbox.test.mjs
import { Inbox, cleanRows, validEndpoint } from '../src/index.js';
import { generateVapidKeys } from '../src/webpush.js';
import crypto from 'node:crypto';

let fails = 0;
const check = (name, ok, detail = '') => {
  if (!ok) fails++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${!ok && detail ? `  — ${detail}` : ''}`);
};

class Storage {
  constructor() { this.map = new Map(); this.alarm = null; }
  async get(k) { return structuredClone(this.map.get(k)); }
  async put(k, v) {
    if (typeof k === 'object') for (const [a, b] of Object.entries(k)) this.map.set(a, structuredClone(b));
    else this.map.set(k, structuredClone(v));
  }
  async deleteAll() { this.map.clear(); }
  async setAlarm(t) { this.alarm = t; }
  async deleteAlarm() { this.alarm = null; }
}

const vapid = await generateVapidKeys();
const env = { VAPID_PUBLIC_KEY: vapid.publicKey, VAPID_PRIVATE_JWK: JSON.stringify(vapid.privateJwk), VAPID_SUBJECT: 'https://x.invalid/' };
const ua = crypto.createECDH('prime256v1');
ua.generateKeys();
const sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: ua.getPublicKey('base64url'), auth: crypto.randomBytes(16).toString('base64url') } };

// Every push goes through this; `answer` decides what the push service says.
let answer = 201;
const pushes = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  if (String(url).startsWith('https://fcm.googleapis.com/')) {
    pushes.push({ url, topic: init.headers.Topic, ttl: +init.headers.TTL });
    return new Response(null, { status: typeof answer === 'function' ? answer() : answer });
  }
  return realFetch(url, init);
};

const make = () => {
  const ctx = { storage: new Storage() };
  return { ctx, inbox: new Inbox(ctx, env) };
};
const post = (inbox, path, body) => inbox.fetch(new Request(`https://inbox${path}`, { method: 'POST', body: JSON.stringify(body) }));
const row = (at, extra = {}) => ({ k: `notif:${at}`, at, kind: 'word', t: '語 test', b: 'body', u: '#/today', g: 'nihongo-word', ...extra });

// ---- endpoints
check('FCM endpoints are accepted', validEndpoint('https://fcm.googleapis.com/fcm/send/x'));
check('Windows push endpoints are accepted', validEndpoint('https://wns2-pn1p.notify.windows.com/w/?token=x'));
check('Apple push endpoints are accepted', validEndpoint('https://web.push.apple.com/abc'));
check('Mozilla push endpoints are accepted', validEndpoint('https://updates.push.services.mozilla.com/wpush/v2/x'));
check('arbitrary hosts are refused', !validEndpoint('https://evil.example.com/fcm.googleapis.com'));
check('plain http is refused', !validEndpoint('http://fcm.googleapis.com/fcm/send/x'));
check('look-alike hosts are refused', !validEndpoint('https://fcm.googleapis.com.evil.com/x'));

// ---- rows
const now = Date.now();
const cleaned = cleanRows([row(now + 5000), row(now - 3 * 3600e3), row(now + 90 * 86400e3), { at: now + 1000 }, row(now + 1000)], now);
check('rows are sorted, and stale, far-future and empty ones dropped', cleaned.length === 2 && cleaned[0].at === now + 1000);
check('text is clipped to what a notification can hold', cleanRows([row(now + 1, { t: 'x'.repeat(500) })], now)[0].t.length === 120);
check('at most 200 rows are kept', cleanRows(Array.from({ length: 400 }, (_, i) => row(now + 1000 + i)), now).length === 200);

// ---- schedule arms the soonest alarm
{
  const { ctx, inbox } = make();
  const r = await (await post(inbox, '/schedule', { sub, rows: [row(now + 60e3), row(now + 30e3)] })).json();
  check('a schedule arms the alarm for the soonest row', ctx.storage.alarm === now + 30e3 && r.next === now + 30e3);
}

// ---- the alarm sends what is due, and re-arms
{
  const { ctx, inbox } = make();
  await post(inbox, '/schedule', { sub, rows: [row(Date.now() + 50), row(Date.now() + 60e3)] });
  await new Promise((r) => setTimeout(r, 80));
  pushes.length = 0;
  await inbox.alarm();
  check('the alarm sends the row that came due', pushes.length === 1);
  check('…with its kind as the push topic', pushes[0]?.topic === 'word');
  check('…and a TTL that ends when the moment has passed', pushes[0]?.ttl > 0 && pushes[0]?.ttl <= 2 * 3600);
  const left = await ctx.storage.get('rows');
  check('…removes it, keeps the rest, and re-arms for the next', left.length === 1 && ctx.storage.alarm === left[0].at);
}

// ---- a backlog does not empty onto the lock screen
{
  const { inbox, ctx } = make();
  const t = Date.now();
  await ctx.storage.put({ sub, rows: [row(t - 3600e3 - 3), row(t - 3600e3 - 2), row(t - 3600e3 - 1), row(t - 3 * 3600e3)], studied: [] });
  pushes.length = 0;
  await inbox.alarm();
  check('a backlog sends only the latest two', pushes.length === 2);
  check('…and nothing older than two hours', (await ctx.storage.get('rows')).length === 0);
}

// ---- studied today: the nag is dropped
{
  const { ctx, inbox } = make();
  const t = Date.now();
  await post(inbox, '/schedule', { sub, rows: [row(t + 3600e3, { s: true, kind: 'streak' }), row(t + 7200e3)] });
  await post(inbox, '/studied', { from: t - 3600e3, to: t + 86400e3 });
  const left = await ctx.storage.get('rows');
  check('studying drops the "only if not studied" reminders', left.length === 1 && !left[0].s);
  await ctx.storage.put('rows', [row(Date.now() - 10, { s: true })]);
  pushes.length = 0;
  await inbox.alarm();
  check('…including one already due when the news arrives', pushes.length === 0);
}

// ---- the push service says the subscription is gone
{
  const { ctx, inbox } = make();
  await post(inbox, '/schedule', { sub, rows: [row(Date.now() - 10), row(Date.now() + 60e3)] });
  answer = 410;
  await inbox.alarm();
  answer = 201;
  check('a 410 forgets the phone entirely', ctx.storage.map.size === 0 && ctx.storage.alarm === null);
}

// ---- a push service hiccup is retried, within the moment
{
  const { ctx, inbox } = make();
  await post(inbox, '/schedule', { sub, rows: [row(Date.now() - 10)] });
  answer = 503;
  await inbox.alarm();
  answer = 201;
  const left = await ctx.storage.get('rows');
  check('a 503 is retried a few minutes later', left.length === 1 && left[0].at > Date.now() && ctx.storage.alarm === left[0].at);
}

// ---- forget
{
  const { ctx, inbox } = make();
  await post(inbox, '/schedule', { sub, rows: [row(Date.now() + 60e3)] });
  await post(inbox, '/forget', {});
  check('forget clears everything and the alarm', ctx.storage.map.size === 0 && ctx.storage.alarm === null);
}

globalThis.fetch = realFetch;
console.log(fails ? `\n${fails} FAILED` : '\ninbox: all good');
process.exit(fails ? 1 : 0);
