// Runs the relay's own Worker code (src/index.js) under Node, with in-memory
// Durable Objects whose alarms are real timers. Lets the browser tests drive
// the whole path — app → relay → real push service → service worker — without
// deploying anything.
//
//   const relay = await startRelay({ port: 8787, vapid });
//   ...  relay.inboxes, relay.requests
//   await relay.close();
import http from 'node:http';
import worker, { Inbox } from '../src/index.js';

class FakeStorage {
  constructor(onAlarm) { this.map = new Map(); this.alarmAt = null; this.timer = null; this.onAlarm = onAlarm; }
  async get(k) { const v = this.map.get(k); return v === undefined ? undefined : structuredClone(v); }
  async put(k, v) {
    if (k && typeof k === 'object') for (const [kk, vv] of Object.entries(k)) this.map.set(kk, structuredClone(vv));
    else this.map.set(k, structuredClone(v));
  }
  async deleteAll() { this.map.clear(); }
  async setAlarm(t) {
    this.alarmAt = t;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.alarmAt = null; this.onAlarm(); }, Math.max(0, t - Date.now()));
  }
  async getAlarm() { return this.alarmAt; }
  async deleteAlarm() { this.alarmAt = null; clearTimeout(this.timer); }
}

export async function startRelay({ port = 8787, vapid, origins = '' } = {}) {
  const inboxes = new Map();
  const requests = [];
  const env = {
    VAPID_PUBLIC_KEY: vapid.publicKey,
    VAPID_PRIVATE_JWK: JSON.stringify(vapid.privateJwk),
    VAPID_SUBJECT: 'https://example.invalid/nihongo-test',
    ALLOWED_ORIGINS: origins,
    ALLOW_LOCALHOST: '1',
  };
  env.INBOX = {
    idFromName: (name) => name,
    get: (id) => {
      if (!inboxes.has(id)) {
        const ctx = { storage: null };
        const inbox = new Inbox(ctx, env);
        ctx.storage = new FakeStorage(() => inbox.alarm().catch((e) => console.error('[relay] alarm failed', e)));
        inboxes.set(id, inbox);
      }
      const inbox = inboxes.get(id);
      return { fetch: (url, init) => inbox.fetch(new Request(url, init)) };
    },
  };

  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = chunks.length ? Buffer.concat(chunks) : null;
    const request = new Request(`http://localhost:${port}${req.url}`, {
      method: req.method,
      headers: Object.fromEntries(Object.entries(req.headers).filter(([, v]) => typeof v === 'string')),
      body: req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS' ? undefined : body,
    });
    requests.push({ method: req.method, path: req.url, body: body ? body.toString() : '' });
    const out = await worker.fetch(request, env);
    res.writeHead(out.status, Object.fromEntries(out.headers));
    res.end(Buffer.from(await out.arrayBuffer()));
  });
  await new Promise((r) => server.listen(port, r));
  return {
    url: `http://localhost:${port}`,
    inboxes,
    requests,
    /** Every inbox's stored state, for assertions. */
    dump: async () => Promise.all([...inboxes.values()].map(async (i) => ({
      rows: await i.ctx.storage.get('rows'), studied: await i.ctx.storage.get('studied'),
      alarm: i.ctx.storage.alarmAt, sub: !!(await i.ctx.storage.get('sub')),
    }))),
    close: () => {
      for (const i of inboxes.values()) clearTimeout(i.ctx.storage.timer);
      return new Promise((r) => server.close(r));
    },
  };
}
