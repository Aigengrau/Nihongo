/* Nihongo service worker.
 *
 * Three caches with different lifetimes:
 *   shell-<BUILD>  replaced wholesale on every deploy
 *   data-v1        level JSON, cache-first and never revalidated
 *   media-v1       same-origin audio, trimmed LRU-style
 *
 * Deliberate choices, each one load-bearing:
 *  - cross-origin requests are never intercepted (opaque responses are padded
 *    ~7MB each against the origin quota, and YouTube must not be cached)
 *  - install precaches file-by-file, so one 404 cannot abort the whole install
 *  - no skipWaiting() in install: swapping the worker under a live page would
 *    destroy a review in progress. The page offers a Restart button instead.
 *  - Range requests are answered with a real 206, or Safari's <audio> silently
 *    refuses to play.
 */
const BUILD = 'v1.10.0';
const SHELL = `shell-${BUILD}`;
// Versioned with the build: a fixed name meant shipped data corrections
// could never reach anyone who had already installed.
const DATA = `data-${BUILD}`;
const MEDIA = 'media-v1';

const SHELL_FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './js/main.js',
  './js/store.js',
  './js/data.js',
  './js/ui.js',
  './js/dict.js',
  './js/srs.js',
  './js/progress.js',
  './js/tokenize.js',
  './js/lang/index.js',
  './js/lang/ja/pack.js',
  './js/lang/ja/dict.js',
  './js/lang/ja/tokenize.js',
  './js/lang/ja/deinflect.js',
  './js/lang/ja/furigana.js',
  './js/lang/ar/pack.js',
  './js/lang/ar/dict.js',
  './js/lang/ar/tokenize.js',
  './js/lang/ar/text.js',
  './js/lang/ar/conj.js',
  './js/lang/ar/letters.js',
  './js/lang/es/pack.js',
  './js/lang/es/dict.js',
  './js/lang/es/tokenize.js',
  './js/lang/es/text.js',
  './js/lang/es/conj.js',
  './js/lang/es/letters.js',
  './js/lang/zh/pack.js',
  './js/lang/zh/dict.js',
  './js/lang/zh/tokenize.js',
  './js/lang/zh/text.js',
  './js/lang/zh/conj.js',
  './js/lang/zh/letters.js',
  './js/lang/ko/pack.js',
  './js/lang/ko/dict.js',
  './js/lang/ko/tokenize.js',
  './js/lang/ko/text.js',
  './js/lang/ko/conj.js',
  './js/lang/ko/letters.js',
  './js/lang/de/pack.js',
  './js/lang/de/dict.js',
  './js/lang/de/tokenize.js',
  './js/lang/de/text.js',
  './js/lang/de/conj.js',
  './js/lang/de/letters.js',
  './js/screens/home.js',
  './js/screens/browse.js',
  './js/screens/review.js',
  './js/screens/watch.js',
  './js/screens/shorts.js',
  './js/screens/read.js',
  './js/screens/me.js',
  './js/screens/tracks.js',
  './js/register.js',
  './js/screens/produce.js',
  './js/screens/listen.js',
  './js/screens/drill.js',
  './js/screens/grammar.js',
  './js/grammar.js',
  './js/swipe.js',
  './js/update.js',
  './js/notify.js',
  './js/relay.js',
  './js/push-config.js',
  './js/quizgame.js',
  './js/kanji.js',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

// Fetched right after the shell so the app is genuinely usable offline on
// first run. Total is a couple of MB — small enough not to need a prompt.
//
// One list per language, and only for the languages this phone has opened: a
// learner of Japanese has no use for the Arabic dictionary. Adding a language
// means adding its list here (and its files above).
const CORE = {
  ja: [
    './data/index.json',
    './data/kana.json',
    './data/dict/common.json',          // the tap-any-word dictionary, 2.8 MB
    './data/register.json',
    './data/tracks/index.json',
    './data/i1.json',
    './data/sentence-words.json',
    './data/stories/index.json',
    './data/videos/index.json',
    './data/audio.json',
    './data/levels/n5/vocab.json',
    './data/levels/n5/kanji.json',
    './data/levels/n5/grammar.json',
  ],
  ar: [
    './data/ar/index.json',
    './data/ar/alphabet.json',
    './data/ar/dict/common.json',
    './data/ar/register.json',
    './data/ar/tracks/index.json',
    './data/ar/i1.json',
    './data/ar/sentence-words.json',
    './data/ar/stories/index.json',
    './data/ar/videos/index.json',
    './data/ar/audio.json',
    './data/ar/levels/a1/vocab.json',
    './data/ar/levels/a1/roots.json',
    './data/ar/levels/a1/grammar.json',
  ],
  es: [
    './data/es/index.json',
    './data/es/alphabet.json',
    './data/es/dict/common.json',
    './data/es/register.json',
    './data/es/tracks/index.json',
    './data/es/i1.json',
    './data/es/sentence-words.json',
    './data/es/stories/index.json',
    './data/es/videos/index.json',
    './data/es/audio.json',
    './data/es/levels/a1/vocab.json',
    './data/es/levels/a1/roots.json',
    './data/es/levels/a1/grammar.json',
  ],
  zh: [
    './data/zh/index.json',
    './data/zh/pinyin.json',
    './data/zh/dict/common.json',
    './data/zh/register.json',
    './data/zh/tracks/index.json',
    './data/zh/i1.json',
    './data/zh/sentence-words.json',
    './data/zh/stories/index.json',
    './data/zh/videos/index.json',
    './data/zh/audio.json',
    './data/zh/levels/hsk1/vocab.json',
    './data/zh/levels/hsk1/hanzi.json',
    './data/zh/levels/hsk1/grammar.json',
  ],
  ko: [
    './data/ko/index.json',
    './data/ko/hangul.json',
    './data/ko/dict/common.json',
    './data/ko/register.json',
    './data/ko/tracks/index.json',
    './data/ko/i1.json',
    './data/ko/sentence-words.json',
    './data/ko/stories/index.json',
    './data/ko/videos/index.json',
    './data/ko/audio.json',
    './data/ko/levels/t1/vocab.json',
    './data/ko/levels/t1/roots.json',
    './data/ko/levels/t1/grammar.json',
  ],
  de: [
    './data/de/index.json',
    './data/de/alphabet.json',
    './data/de/dict/common.json',
    './data/de/register.json',
    './data/de/tracks/index.json',
    './data/de/i1.json',
    './data/de/sentence-words.json',
    './data/de/stories/index.json',
    './data/de/videos/index.json',
    './data/de/audio.json',
    './data/de/levels/a1/vocab.json',
    './data/de/levels/a1/roots.json',
    './data/de/levels/a1/grammar.json',
  ],
};
// Its first file is how a language is recognised as being in use here.
async function languagesInUse(cache) {
  const used = [];
  for (const [id, files] of Object.entries(CORE)) if (await cache.match(files[0])) used.push(id);
  return used.length ? used : ['ja'];
}

// The remaining levels, the sentence corpus and the conjugation tables are
// several megabytes; they cache when visited, or all at once from the
// "Download for offline" button on a level screen.
const heavy = (base) => [`${base}/sentences.json`, `${base}/conjugations.json`];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    // One at a time: addAll is all-or-nothing and a single missing icon
    // would leave the app permanently un-installable.
    for (const url of SHELL_FILES) {
      try { await cache.add(new Request(url, { cache: 'reload' })); }
      catch (err) { console.warn('[sw] precache skipped', url, err.message); }
    }
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    if (self.registration.navigationPreload) {
      try { await self.registration.navigationPreload.enable(); } catch { /* not supported */ }
    }
    await adoptPreviousData();
    const keep = new Set([SHELL, DATA, MEDIA]);
    for (const k of await caches.keys()) if (!keep.has(k)) await caches.delete(k);
    await self.clients.claim();

    // Core data is re-fetched on every build, so a shipped correction reaches
    // everyone. Failures are not fatal — an update applied on the train still
    // leaves a working app.
    const cache = await caches.open(DATA);
    for (const id of await languagesInUse(cache)) await fetchCore(id, cache);
  })());
});

async function fetchCore(id, cache, { missingOnly = false } = {}) {
  for (const url of CORE[id] || []) {
    if (missingOnly && (await cache.match(url))) continue;
    // add(), not put(): it refuses a 404 instead of caching the error page.
    try { await cache.add(new Request(url, { cache: 'reload' })); }
    catch { /* keep whatever was carried over */ }
  }
}

/**
 * Carry the previous build's downloaded data into this build's cache.
 *
 * The data cache is versioned per build so corrections can ship, but throwing
 * it away outright meant every update silently deleted the levels someone had
 * downloaded for offline — turning "update" into "lose the app on the train".
 * The core files above are refreshed regardless; the heavy ones move across,
 * and "Download for offline" re-fetches them whenever the learner wants.
 */
async function adoptPreviousData() {
  const old = (await caches.keys()).filter((k) => k.startsWith('data-') && k !== DATA);
  if (!old.length) return;
  const to = await caches.open(DATA);
  for (const name of old) {
    const from = await caches.open(name);
    for (const req of await from.keys()) {
      try {
        if (await to.match(req)) continue;
        const res = await from.match(req);
        if (res) await to.put(req, res);
      } catch { /* one file failing must not abandon the rest */ }
    }
  }
}

self.addEventListener('message', (e) => {
  if (e.data?.type === 'SKIP_WAITING') self.skipWaiting();
  if (e.data?.type === 'CACHE_LEVEL') e.waitUntil(cacheLevel(e.data, e.source));
  // The page is open in this language: make it work offline too.
  if (e.data?.type === 'USE_LANG') e.waitUntil(caches.open(DATA).then((c) => fetchCore(e.data.lang, c, { missingOnly: true })));
  // So Settings can show which build is actually running.
  if (e.data?.type === 'VERSION') e.ports?.[0]?.postMessage({ version: BUILD });
  if (e.data?.type === 'RUN_REMINDERS') e.waitUntil(runReminders());
});

// `base` is the language's data folder and `char` its building-block file
// (kanji, roots); a page from before there were languages sends neither.
async function cacheLevel({ level, base = './data', char = 'kanji' }, client) {
  const lv = String(level).toLowerCase();
  const stories = await listStories(base, lv);
  const urls = [
    `${base}/levels/${lv}/vocab.json`,
    `${base}/levels/${lv}/${char}.json`,
    `${base}/levels/${lv}/grammar.json`,
    ...heavy(base),
    ...stories,
  ];
  const cache = await caches.open(DATA);
  let done = 0;
  for (const u of urls) {
    try { await cache.add(new Request(u, { cache: 'reload' })); } catch { /* skip */ }
    client?.postMessage({ type: 'LEVEL_PROGRESS', level, done: ++done, total: urls.length });
  }
}

// Which story files belong to a level, so "download this level" gets them too.
async function listStories(base, lv) {
  try {
    const r = await fetch(`${base}/stories/index.json`);
    if (!r.ok) return [];
    const idx = await r.json();
    return idx.filter((s) => String(s.lv).toLowerCase() === lv).map((s) => `${base}/stories/${s.id}.json`);
  } catch { return []; }
}

const isData = (p) => p.includes('/data/');
const isMedia = (p) => /\.(mp3|m4a|ogg|wav)$/i.test(p);

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Never touch cross-origin traffic — YouTube, fonts, anything.
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      const cached = async () =>
        (await caches.match('./index.html')) || (await caches.match('./')) || null;
      // Hard offline rejects instantly, but the common phone failure is lie-fi:
      // the socket opens and nothing ever arrives. Race the cache so a complete
      // offline copy is never held hostage by one bar of signal.
      const net = (async () => {
        const pre = await e.preloadResponse;
        return pre || fetch(req);
      })();
      const timeout = new Promise((r) => setTimeout(() => r(null), 2500));
      try {
        const winner = await Promise.race([net.catch(() => null), timeout]);
        if (winner) return winner;
      } catch { /* fall through to cache */ }
      return (await cached()) ||
        new Response('<h1>Offline</h1>', { headers: { 'Content-Type': 'text/html' } });
    })());
    return;
  }

  if (isMedia(url.pathname)) { e.respondWith(serveMedia(req)); return; }

  if (isData(url.pathname)) {
    // Content is immutable per deploy: serve from cache, fill in on a miss.
    e.respondWith((async () => {
      const cache = await caches.open(DATA);
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      } catch {
        // Tagged so the app can say "this level is not downloaded yet"
        // instead of printing a raw HTTP status at the user.
        return new Response(JSON.stringify({ error: 'offline' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json', 'X-Nihongo-Offline': '1' },
        });
      }
    })());
    return;
  }

  // Shell: cache only, network as a fallback for anything not precached.
  //
  // This used to refresh each file in the background after serving it, which
  // quietly mixed builds: once a new version was deployed, a page that had
  // already loaded the old main.js would import a screen and get the NEW one
  // from the refreshed cache. Two builds in one page is not a stale page, it
  // is a broken one — the new Settings screen called an export yesterday's
  // main.js did not have, and the screen died.
  //
  // A build's shell is immutable. The new build has its own cache, precached
  // whole at install, and switches over in one step when the worker does.
  e.respondWith((async () => {
    const cache = await caches.open(SHELL);
    // A hard reload is the one gesture that means "ignore what you have", and
    // it is how a developer sees an edit without bumping BUILD. Offline it
    // falls through to the cache, so this costs nothing on a train.
    if (req.cache === 'reload' || req.cache === 'no-store') {
      try { return await fetch(req); } catch { /* use the cache */ }
    }
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res.ok) await cache.put(req, res.clone());
      return res;
    } catch {
      return new Response('', { status: 504 });
    }
  })());
});

/**
 * Safari's <audio> sends a Range header and silently refuses a cached 200.
 * Key the cache on a Range-less request and slice out a real 206.
 */
async function serveMedia(req) {
  const cache = await caches.open(MEDIA);
  const bare = new Request(req.url, { headers: stripRange(req.headers) });
  let res = await cache.match(bare);

  if (!res) {
    try {
      res = await fetch(bare);
      if (res.ok) await cache.put(bare, res.clone());
    } catch {
      return new Response('', { status: 504 });
    }
  }

  const range = req.headers.get('range');
  if (!range) return res;

  const buf = await res.arrayBuffer();
  const m = /bytes=(\d*)-(\d*)/.exec(range);
  const start = m[1] ? parseInt(m[1], 10) : 0;
  const end = m[2] ? parseInt(m[2], 10) : buf.byteLength - 1;
  if (start >= buf.byteLength) {
    return new Response('', { status: 416, headers: { 'Content-Range': `bytes */${buf.byteLength}` } });
  }
  return new Response(buf.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': res.headers.get('Content-Type') || 'audio/mpeg',
      'Content-Range': `bytes ${start}-${end}/${buf.byteLength}`,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes',
    },
  });
}

function stripRange(headers) {
  const h = new Headers();
  for (const [k, v] of headers) if (k.toLowerCase() !== 'range') h.set(k, v);
  return h;
}

/* ---------------------------------------------------------------- reminders
 *
 * The page writes every notification out in full — title, body, the link to
 * tap — days in advance, into the `progress` store under a `notif:` prefix.
 * See js/notify.js, which is where all of the thinking lives.
 *
 * This end knows no language and loads no data. It wakes up, shows whatever
 * came due, and marks it consumed. That is deliberate: a worker that picked
 * its own word of the day would be a second copy of the app's content logic,
 * and the two would drift.
 */
const NOTIF_TAG = 'nihongo-notify';
const NOTIF_PREFIX = 'notif:';
const NOTIF_GRACE = 2 * 60 * 60 * 1000;
// One database per language (pack.db in js/lang/*/pack.js).
const NOTIF_DBS = { ja: 'nihongo', ar: 'nihongo-ar', es: 'nihongo-es', zh: 'nihongo-zh', ko: 'nihongo-ko', de: 'nihongo-de' };
/** A reminder's link, naming its language so the app opens in the right one. */
const inLang = (url, lang) => (/[?&]lang=/.test(url) ? url : `${url}${url.includes('?') ? '&' : '?'}lang=${lang}`);
const langOf = (url) => /[?&]lang=([a-z]+)/.exec(url || '')?.[1] || 'ja';
const RELAY_LIVE_FOR = 10 * 86400e3;
const ICON = './icons/icon-192.png';

/**
 * Is anyone looking at the app right now? Then nothing needs a notification:
 * a reminder to study, shown to someone who is studying, is just noise — and
 * on opening the app it was worse, because the open itself triggered a
 * catch-up sync that put the morning's reminders on screen at that moment.
 */
async function someoneIsLooking() {
  try {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    return wins.some((c) => c.visibilityState === 'visible');
  } catch { return false; }
}

/** The relay is delivering (see js/relay.js); the worker's own sweep stands down. */
async function relayLive(db) {
  const st = await idbGet(db, 'progress', 'relay');
  return !!(st?.ok && st.endpoint && st.url && Date.now() - (st.synced || 0) < RELAY_LIVE_FOR);
}

async function markShown(db, key) {
  if (!db || !key) return;
  const row = await idbGet(db, 'progress', key);
  if (row && !row.shown) await idbPutAll(db, 'progress', [{ ...row, shown: true }]);
}

async function studiedOn(db, at) {
  const day = await idbGet(db, 'progress', `day:${notifDayKey(at)}`);
  return !!day && ((day.reviews || 0) + (day.new || 0) + (day.newKanji || 0) + (day.newGrammar || 0)) > 0;
}

/* ---------------------------------------------------------------- push
 * A push from the relay carries the notification itself — written by the
 * page, encrypted for this phone — so there is nothing to look up first and
 * nothing that can go missing between the relay and the lock screen.
 */
self.addEventListener('push', (e) => { e.waitUntil(onPush(e)); });

async function onPush(e) {
  let m = null;
  try { m = e.data ? e.data.json() : null; } catch { m = null; }
  // The link says whose reminder it is. One written before there were
  // languages says nothing, and is Japanese.
  const lang = langOf(m?.u);
  const db = await notifDB(lang);
  try {
    if (await someoneIsLooking()) { await markShown(db, m?.k); return; }
    if (!m?.t) {
      // Never sent by the relay, but a push must show something.
      await self.registration.showNotification('⏰ Time for today’s study', {
        body: 'Your reviews are waiting.', tag: 'nihongo-reminder', icon: ICON, badge: ICON,
        data: { url: '#/today', kind: 'reminder' },
      });
      return;
    }
    if (m.s && db && await studiedOn(db, m.at || Date.now())) {
      // Already studied, and the relay had not heard yet (it is told as soon
      // as the phone is online). A push must still show something, so make it
      // a quiet well-done rather than the nag — and rather than leave the
      // browser to show its own "updated in the background" note.
      await self.registration.showNotification('✓ Today’s study is done', {
        body: 'Nice work. See you tomorrow.', tag: 'nihongo-done', silent: true,
        icon: ICON, badge: ICON, data: { url: inLang('#/today', lang), kind: 'done' },
      });
      await markShown(db, m.k);
      return;
    }
    await self.registration.showNotification(m.t, {
      body: m.b || '',
      tag: m.g || `nihongo-${m.kind || 'reminder'}`,
      renotify: true,
      icon: ICON,
      badge: ICON,
      lang,
      data: { url: m.u || '#/today', kind: m.kind },
    });
    await markShown(db, m.k);
  } finally {
    db?.close();
  }
}

/**
 * The browser may replace a push subscription at any time (it expired, keys
 * rotated). The relay only knows the old address, so hand it the new one with
 * the same queue — otherwise reminders would quietly stop until the app was
 * next opened.
 */
self.addEventListener('pushsubscriptionchange', (e) => {
  e.waitUntil((async () => {
    const books = await allNotifDBs();
    try {
      let st = null;
      for (const b of books) st ||= await idbGet(b.db, 'progress', 'relay');
      if (!st?.url) return;
      let sub = e.newSubscription || null;
      const key = e.oldSubscription?.options?.applicationServerKey;
      if (!sub && key) sub = await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      if (!sub) return;
      const json = sub.toJSON();
      const now = Date.now();
      const all = [];
      for (const b of books) all.push(...(await idbAll(b.db, 'progress')).map((r) => ({ ...r, url: inLang(r.url || '#/today', b.lang) })));
      const rows = all
        .filter((r) => typeof r?.key === 'string' && r.key.startsWith(NOTIF_PREFIX) && !r.shown && r.at > now)
        .sort((a, b) => a.at - b.at)
        .map((r) => ({ k: r.key, at: r.at, kind: r.kind, t: r.title, b: r.body, u: r.url, g: r.tag, s: !!r.skipIfStudied }));
      const post = (path, body) => fetch(`${st.url}${path}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      const r = await post('/v1/schedule', { sub: json, rows });
      if (st.endpoint && st.endpoint !== json.endpoint) await post('/v1/forget', { endpoint: st.endpoint }).catch(() => {});
      for (const b of books) await idbPutAll(b.db, 'progress', [{ ...st, endpoint: json.endpoint, ok: r.ok, synced: r.ok ? now : st.synced, hash: null }]);
    } catch (err) {
      console.warn('[sw] could not move the push subscription', err);
    } finally {
      for (const b of books) b.db.close();
    }
  })());
});

self.addEventListener('periodicsync', (e) => {
  if (e.tag === NOTIF_TAG) e.waitUntil(runReminders());
});

// A one-off sync is not a timer, but it is one more moment the browser is
// willing to wake us, and a reminder delivered late beats one never delivered.
self.addEventListener('sync', (e) => {
  if (e.tag === NOTIF_TAG) e.waitUntil(runReminders());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const hash = String(e.notification.data?.url || '#/today').replace(/^#?/, '#');
  e.waitUntil((async () => {
    const target = new URL(`./index.html${hash}`, self.location.href);
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of windows) {
      if (new URL(c.url).origin !== target.origin) continue;
      try { await c.focus(); } catch { /* a focus the OS refused is not fatal */ }
      // A hash change is all this needs. navigate() would reload the app and
      // throw away a review in progress to show someone a word of the day.
      c.postMessage({ type: 'NAVIGATE', url: hash });
      return;
    }
    await self.clients.openWindow(target.href);
  })());
});

/**
 * Open a language's database WITHOUT a version, so this can never run an upgrade
 * of its own and race the page's.
 */
function notifDB(lang = 'ja') {
  const name = NOTIF_DBS[lang] || NOTIF_DBS.ja;
  return new Promise((resolve) => {
    let req;
    try { req = indexedDB.open(name); } catch { return resolve(null); }
    req.onerror = () => resolve(null);
    req.onblocked = () => resolve(null);
    req.onsuccess = () => {
      const db = req.result;
      if (db.objectStoreNames.contains('progress')) return resolve(db);
      // The app has never run on this device, so open() just conjured an empty
      // database. Leaving it behind would be worse than useless: the app opens
      // at version 1, would find the version already matching, and so would
      // never get the upgrade that creates its stores. A database with no
      // stores at all can only be this one, so it is safe to take back.
      const conjured = db.objectStoreNames.length === 0;
      db.close();
      if (conjured) { try { indexedDB.deleteDatabase(name); } catch { /* nothing to undo */ } }
      resolve(null);
    };
  });
}

/** Every language's database that exists on this phone. */
async function allNotifDBs() {
  const out = [];
  for (const lang of Object.keys(NOTIF_DBS)) {
    const db = await notifDB(lang);
    if (db) out.push({ lang, db });
  }
  return out;
}

const idbGet = (db, name, key) => new Promise((resolve) => {
  try {
    const req = db.transaction(name).objectStore(name).get(key);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => resolve(null);
  } catch { resolve(null); }
});

const idbAll = (db, name) => new Promise((resolve) => {
  try {
    const req = db.transaction(name).objectStore(name).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => resolve([]);
  } catch { resolve([]); }
});

const idbPutAll = (db, name, rows) => new Promise((resolve) => {
  if (!rows.length) return resolve();
  try {
    const t = db.transaction(name, 'readwrite');
    for (const r of rows) t.objectStore(name).put(r);
    t.oncomplete = () => resolve();
    t.onerror = () => resolve();
    t.onabort = () => resolve();
  } catch { resolve(); }
});

// Mirrors dayKey() in js/progress.js. The two have to agree, or "have they
// studied today" reads the wrong row and the evening nudge fires at someone
// who has already done their reviews.
function notifDayKey(t = Date.now()) {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function runReminders() {
  // Not every engine exposes Notification inside a worker. Only bail when it
  // is there AND says no — otherwise let showNotification have its go.
  if (self.Notification && self.Notification.permission !== 'granted') return;
  for (const { lang, db } of await allNotifDBs()) await remindersOf(lang, db);
}

async function remindersOf(lang, db) {
  try {
    const settings = await idbGet(db, 'settings', 'notify');
    if (!settings?.value?.enabled) return;

    const now = Date.now();
    const due = (await idbAll(db, 'progress'))
      .filter((r) => typeof r?.key === 'string' && r.key.startsWith(NOTIF_PREFIX) && !r.shown && r.at <= now)
      .sort((a, b) => a.at - b.at);
    if (!due.length) return;

    const studied = await studiedOn(db, now);

    // Everything that has passed is consumed, shown or not. A phone that spent
    // the week in a drawer must not empty five days of reminders onto the lock
    // screen the moment it comes back. Nor is anything shown while the app is
    // on screen, or while the relay is the one delivering on time.
    const quiet = (await someoneIsLooking()) || (await relayLive(db));
    const fresh = quiet ? [] : due.filter((r) => r.at > now - NOTIF_GRACE && !(r.skipIfStudied && studied));
    for (const r of fresh.slice(-2)) {
      try {
        await self.registration.showNotification(r.title, {
          body: r.body,
          tag: r.tag || `nihongo-${r.kind}`,
          renotify: true,
          icon: './icons/icon-192.png',
          badge: './icons/icon-192.png',
          lang: r.lang || lang,
          data: { url: inLang(r.url || '#/today', lang), kind: r.kind },
        });
      } catch (err) { console.warn('[sw] notification refused', err); }
    }
    await idbPutAll(db, 'progress', due.map((r) => ({ ...r, shown: true })));
  } finally {
    db.close();
  }
}
