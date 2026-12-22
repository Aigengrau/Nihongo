// The phone's side of the push relay (push/src/index.js).
//
// A web app cannot set an alarm. Left to itself, Chrome wakes the app's
// worker when it chooses — around twice a day — so a reminder set for 08:00
// arrived whenever the app was next opened. The relay is the alarm: the phone
// hands it the fortnight of reminders it has already written, and the relay
// sends each one back as a push at its minute.
//
// What leaves the phone: the push subscription (an address only the relay can
// use) and the reminder texts with their times. Nothing about what you study.
import * as store from './store.js';
import { RELAY_URL, VAPID_PUBLIC_KEY } from './push-config.js';

const KEY = 'relay';
// The relay holds two weeks; a sync this recent means it still has plenty.
const LIVE_FOR = 10 * 86400e3;
const RESYNC_AFTER = 20 * 3600e3;

export const configured = () => !!(RELAY_URL && VAPID_PUBLIC_KEY);
export const supported = () =>
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window;

const keyBytes = () => {
  const s = VAPID_PUBLIC_KEY.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(s + '='.repeat((4 - (s.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};
const sameKey = (buf) => {
  if (!buf) return false;
  const a = new Uint8Array(buf);
  const b = keyBytes();
  return a.length === b.length && a.every((x, i) => x === b[i]);
};

async function registration() {
  try { return (await navigator.serviceWorker.getRegistration()) || null; } catch { return null; }
}

export async function state() {
  return (await store.get('progress', KEY)) || { key: KEY };
}
async function save(patch) {
  const next = { ...(await state()), ...patch, key: KEY };
  await store.put('progress', next);
  // The phone has one address, whatever language is open: every language's
  // database is told, so none of them starts delivering the same reminders again.
  for (const p of await store.peers().catch(() => [])) await p.put('progress', next);
  return next;
}

/** Is the relay the one delivering? Then the page and the worker stand down. */
export async function live(now = Date.now()) {
  if (!configured()) return false;
  const s = await state();
  return !!(s.ok && s.url === RELAY_URL && s.endpoint && now - (s.synced || 0) < LIVE_FOR);
}

/**
 * This browser's push subscription for the relay's key, made if asked to.
 * One made for a different key — the relay was re-keyed — is useless, and is
 * replaced.
 */
export async function subscription({ create = false } = {}) {
  if (!supported() || !configured()) return null;
  const reg = await registration();
  if (!reg?.pushManager) return null;
  let sub = await reg.pushManager.getSubscription().catch(() => null);
  if (sub && !sameKey(sub.options?.applicationServerKey)) {
    await sub.unsubscribe().catch(() => {});
    sub = null;
  }
  if (!sub && create) {
    // On a first visit the worker may still be installing, and push needs it active.
    const ready = reg.active ? reg : await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(() => r(reg), 20000))]);
    sub = await ready.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes() });
  }
  return sub;
}

async function post(path, body) {
  const r = await fetch(`${RELAY_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    // Lie-fi holds a socket open forever; give up and try again later.
    signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined,
  });
  const out = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(out?.error || `relay answered ${r.status}`);
  return out;
}

const hash = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
};

/** The reminder rows, cut down to what the relay needs to send them. */
export const toRelayRows = (rows) => rows.map((r) => ({
  k: r.key, at: r.at, kind: r.kind, t: r.title, b: r.body, u: r.url, g: r.tag, s: !!r.skipIfStudied,
}));

/**
 * Hand the relay the upcoming reminders. Skipped when nothing changed and the
 * last hand-over is recent; `force` sends regardless.
 * @returns {Promise<boolean>} whether the relay now holds the current schedule
 */
export async function sync(rows, { studied = null, force = false, create = true } = {}) {
  if (!configured() || !supported() || Notification.permission !== 'granted') return false;
  let sub;
  try {
    sub = await subscription({ create });
  } catch (e) {
    await save({ ok: false, error: `subscribe: ${e?.message || e}`, url: RELAY_URL });
    return false;
  }
  if (!sub) return false;
  const json = sub.toJSON();
  const payload = toRelayRows(rows);
  const h = hash(JSON.stringify([json.endpoint, payload, studied]));
  const s = await state();
  if (!force && s.ok && s.hash === h && s.url === RELAY_URL && Date.now() - (s.synced || 0) < RESYNC_AFTER) return true;
  try {
    const r = await post('/v1/schedule', { sub: json, rows: payload, studied });
    await save({ ok: true, url: RELAY_URL, endpoint: json.endpoint, hash: h, synced: Date.now(), next: r.next ?? null, error: null });
    return true;
  } catch (e) {
    await save({ ok: false, url: RELAY_URL, endpoint: json.endpoint, error: String(e?.message || e), tried: Date.now() });
    return false;
  }
}

/** Tell the relay today is done, so "only if I haven't studied" reminders stay quiet. */
export async function studied(day, from, to) {
  if (!configured()) return false;
  const s = await state();
  if (!s.endpoint || s.studied === day) return true;
  try {
    await post('/v1/studied', { endpoint: s.endpoint, from, to });
    await save({ studied: day });
    return true;
  } catch { return false; }
}

/** Forget this phone on the relay and drop the subscription. */
export async function forget() {
  const s = await state();
  if (configured() && s.endpoint) await post('/v1/forget', { endpoint: s.endpoint }).catch(() => {});
  const sub = await subscription().catch(() => null);
  await sub?.unsubscribe().catch(() => {});
  await store.del('progress', KEY);
  for (const p of await store.peers().catch(() => [])) await p.del('progress', KEY);
}
