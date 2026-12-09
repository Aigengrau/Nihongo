// Nihongo push relay.
//
// The app has no server, and a web app cannot set an alarm on a phone. Without
// something outside the phone to knock at the right moment, Chrome wakes the
// app's worker when IT chooses — about twice a day — so a reminder set for
// 08:00 only ever appeared when the app was next opened.
//
// This relay is that knock and nothing more. The phone still writes every
// notification itself (title, body, link) and uploads the next fortnight of
// them with its push subscription. One Durable Object per phone keeps that
// list and sets an alarm for the next one; when it fires, the message is
// encrypted for that phone alone and handed to the phone's push service.
//
//   POST /v1/schedule  { sub, rows, studied? }   replace this phone's queue
//   POST /v1/studied   { endpoint, from, to }    drop "only if not studied" rows
//   POST /v1/forget    { endpoint }              delete everything for a phone
//   GET  /v1/health
import { sendPush } from './webpush.js';

const VERSION = 1;
const GRACE = 2 * 3600e3;        // later than this and the moment has passed
const MAX_ROWS = 200;
const MAX_BODY = 96 * 1024;
const RETRY = 3 * 60e3;

// Only real push services. Anything else would turn this relay into a way to
// make signed POSTs at arbitrary hosts.
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/, /^android\.googleapis\.com$/,
  /(^|\.)push\.services\.mozilla\.com$/,
  /(^|\.)notify\.windows\.com$/,
  /(^|\.)push\.apple\.com$/,
];
export function validEndpoint(endpoint) {
  try {
    const u = new URL(endpoint);
    return u.protocol === 'https:' && PUSH_HOSTS.some((re) => re.test(u.hostname));
  } catch { return false; }
}

const json = (obj, status = 200) => new Response(JSON.stringify(obj), {
  status, headers: { 'Content-Type': 'application/json' },
});

const str = (v, n) => String(v ?? '').slice(0, n);

/** Keep only what a notification needs, and only as much of it as fits. */
export function cleanRows(rows, now = Date.now()) {
  if (!Array.isArray(rows)) return [];
  return rows
    .filter((r) => r && Number.isFinite(r.at) && r.at > now - GRACE && r.at < now + 60 * 86400e3 && r.t)
    .slice(0, MAX_ROWS)
    .map((r) => ({
      k: str(r.k, 80), at: Math.round(r.at), kind: str(r.kind, 16),
      t: str(r.t, 120), b: str(r.b, 300), u: str(r.u, 200), g: str(r.g, 40), s: !!r.s,
    }))
    .sort((a, b) => a.at - b.at);
}

const covered = (studied, at) =>
  Array.isArray(studied) && studied.some((d) => at >= d.from && at < d.to);

async function sha256hex(s) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function vapidFrom(env) {
  return {
    publicKey: env.VAPID_PUBLIC_KEY,
    privateJwk: typeof env.VAPID_PRIVATE_JWK === 'string' ? JSON.parse(env.VAPID_PRIVATE_JWK) : env.VAPID_PRIVATE_JWK,
    subject: env.VAPID_SUBJECT,
  };
}

// ------------------------------------------------------------------ one phone
export class Inbox {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }

  async fetch(request) {
    const { pathname } = new URL(request.url);
    const body = await request.json().catch(() => ({}));
    if (pathname === '/schedule') return this.schedule(body);
    if (pathname === '/studied') return this.studied(body);
    if (pathname === '/forget') {
      await this.ctx.storage.deleteAlarm();
      await this.ctx.storage.deleteAll();
      return json({ ok: true });
    }
    return json({ error: 'not found' }, 404);
  }

  async schedule({ sub, rows, studied }) {
    const now = Date.now();
    const clean = cleanRows(rows, now);
    const days = (Array.isArray(studied) ? studied : studied ? [studied] : [])
      .filter((d) => Number.isFinite(d?.from) && Number.isFinite(d?.to) && d.to > now - 2 * 86400e3)
      .slice(-4);
    await this.ctx.storage.put({
      sub: { endpoint: sub.endpoint, keys: { p256dh: str(sub.keys?.p256dh, 200), auth: str(sub.keys?.auth, 64) } },
      rows: clean,
      studied: days,
      updated: now,
    });
    const next = await this.arm(clean);
    console.log(`schedule: ${clean.length} rows, alarm ${next ? new Date(Math.max(next, now + 500)).toISOString() : 'none'}`);
    return json({ ok: true, rows: clean.length, next });
  }

  async studied({ from, to }) {
    if (!Number.isFinite(from) || !Number.isFinite(to)) return json({ error: 'from/to' }, 400);
    const now = Date.now();
    const list = ((await this.ctx.storage.get('studied')) || []).filter((d) => d.to > now - 2 * 86400e3);
    list.push({ from, to });
    const rows = ((await this.ctx.storage.get('rows')) || []).filter((r) => !(r.s && r.at >= from && r.at < to));
    await this.ctx.storage.put({ studied: list.slice(-4), rows });
    return json({ ok: true, next: await this.arm(rows) });
  }

  /** Set the alarm for the soonest row, or clear it when there is nothing left. */
  async arm(rows) {
    const list = rows || (await this.ctx.storage.get('rows')) || [];
    const next = list.length ? list[0].at : null;
    if (next == null) await this.ctx.storage.deleteAlarm();
    else await this.ctx.storage.setAlarm(Math.max(next, Date.now() + 500));
    return next;
  }

  async alarm() {
    const [sub, rows = [], studied = []] = await Promise.all([
      this.ctx.storage.get('sub'), this.ctx.storage.get('rows'), this.ctx.storage.get('studied'),
    ]);
    if (!sub) { await this.ctx.storage.deleteAll(); return; }
    const now = Date.now();
    const due = rows.filter((r) => r.at <= now + 1000);
    const later = rows.filter((r) => r.at > now + 1000);
    // Missed ones are dropped rather than sent in a heap: a phone that was off
    // for a day should hear about today, not the whole backlog at once.
    const send = due.filter((r) => r.at > now - GRACE && !(r.s && covered(studied, r.at))).slice(-2);
    const keep = [];
    console.log(`alarm: ${due.length} due, sending ${send.length}, ${later.length} later`);

    for (const r of send) {
      let res;
      try {
        res = await sendPush(sub, { k: r.k, t: r.t, b: r.b, u: r.u, g: r.g, kind: r.kind, at: r.at, s: r.s }, {
          vapid: vapidFrom(this.env), topic: r.kind,
          // Worth delivering until the moment has passed, and not after.
          ttl: Math.max(60, Math.round((r.at + GRACE - now) / 1000)),
        });
      } catch (e) {
        console.log('push threw', String(e));
        res = null;
      }
      if (res && (res.status === 404 || res.status === 410)) {
        // The phone unsubscribed or the browser was reset. Nothing will ever
        // reach it again, so there is nothing left to keep.
        await this.ctx.storage.deleteAlarm();
        await this.ctx.storage.deleteAll();
        return;
      }
      if (!res || res.status === 429 || res.status >= 500) {
        if (now + RETRY < r.at + GRACE) keep.push({ ...r, at: now + RETRY });
        console.log('push deferred', res?.status ?? 'network');
      } else if (!res.ok) {
        console.log('push refused', res.status, await res.text().catch(() => ''));
      }
    }
    const next = [...keep, ...later].sort((a, b) => a.at - b.at);
    await this.ctx.storage.put('rows', next);
    await this.arm(next);
  }
}

// ------------------------------------------------------------------ the front door
function corsHeaders(origin, env) {
  const allowed = String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  const ok = allowed.includes(origin) || (env.ALLOW_LOCALHOST === '1' && /^http:\/\/localhost(:\d+)?$/.test(origin));
  return ok ? {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  } : null;
}

const withHeaders = (res, headers) => {
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(headers || {})) out.headers.set(k, v);
  return out;
};

const ROUTES = { '/v1/schedule': '/schedule', '/v1/studied': '/studied', '/v1/forget': '/forget' };

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';
    const cors = corsHeaders(origin, env);

    if (request.method === 'OPTIONS') return new Response(null, { status: cors ? 204 : 403, headers: cors || {} });
    if (url.pathname === '/v1/health') {
      return withHeaders(json({ ok: true, v: VERSION, key: env.VAPID_PUBLIC_KEY || null }), cors);
    }
    const route = ROUTES[url.pathname];
    if (!route) return withHeaders(json({ error: 'not found' }, 404), cors);
    if (request.method !== 'POST') return withHeaders(json({ error: 'method' }, 405), cors);
    // Browsers always send Origin on these; anything else is not the app.
    if (!cors) return json({ error: 'origin' }, 403);
    if (Number(request.headers.get('Content-Length') || 0) > MAX_BODY) return withHeaders(json({ error: 'too large' }, 413), cors);

    const text = await request.text();
    if (text.length > MAX_BODY) return withHeaders(json({ error: 'too large' }, 413), cors);
    let body;
    try { body = JSON.parse(text); } catch { return withHeaders(json({ error: 'json' }, 400), cors); }
    const endpoint = body?.sub?.endpoint || body?.endpoint;
    if (!validEndpoint(endpoint)) return withHeaders(json({ error: 'endpoint' }, 400), cors);
    if (route === '/schedule' && !(body.sub?.keys?.p256dh && body.sub?.keys?.auth)) {
      return withHeaders(json({ error: 'keys' }, 400), cors);
    }

    const stub = env.INBOX.get(env.INBOX.idFromName(await sha256hex(endpoint)));
    const res = await stub.fetch(`https://inbox${route}`, { method: 'POST', body: JSON.stringify(body) });
    return withHeaders(res, cors);
  },
};
