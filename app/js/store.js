// Persistent storage. Everything the user creates - saved words, review history,
// progress, settings - lives here and must survive app updates and reinstalls.
//
// IndexedDB for the data, localStorage only for trivial per-device preferences.
// Every read is wrapped: a private window or evicted storage must degrade to a
// working (if forgetful) app, never a blank screen.

//
// One database per language (the pack names it), all with the same stores, so
// an Arabic card can never land in a Japanese review. Everything below works on
// the language being studied; the few things that must see the others — backup,
// reminders — go through peers().
import { L, LANGS } from './lang/index.js';

const DB_NAME = L.db;
const DB_VERSION = 1;

/** @type {IDBDatabase|null} */
let db = null;
let memoryFallback = false;
const mem = new Map();

// A counter per store, bumped on every write, so a reader can keep an answer
// for as long as nothing has changed underneath it (see progress.inventory).
const versions = new Map();
const bump = (store) => versions.set(store, (versions.get(store) || 0) + 1);
export const version = (store) => versions.get(store) || 0;

export async function open() {
  if (db) return db;
  if (memoryFallback) return null;
  try {
    db = await openDb(DB_NAME, L);
    db.onversionchange = () => { db.close(); db = null; };
    return db;
  } catch (err) {
    console.warn('IndexedDB unavailable, running in memory only:', err);
    memoryFallback = true;
    return null;
  }
}

function openDb(name, lang) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const d = req.result;
      // cards: one per thing being learned (word, kanji, grammar point, sentence)
      if (!d.objectStoreNames.contains('cards')) {
        const s = d.createObjectStore('cards', { keyPath: 'key' });
        s.createIndex('due', 'due');
        s.createIndex('deck', 'deck');
        s.createIndex('state', 'state');
      }
      // reviews: an append-only log, so the scheduler can be retuned later
      if (!d.objectStoreNames.contains('reviews')) {
        d.createObjectStore('reviews', { keyPath: 'id', autoIncrement: true })
          .createIndex('key', 'key');
      }
      // saved: words the user explicitly starred while reading or watching
      if (!d.objectStoreNames.contains('saved')) {
        const s = d.createObjectStore('saved', { keyPath: 'key' });
        s.createIndex('added', 'added');
      }
      // progress: per-level/lesson completion, streaks, daily counters
      if (!d.objectStoreNames.contains('progress')) d.createObjectStore('progress', { keyPath: 'key' });
      // settings: user preferences that should follow an export/import
      if (!d.objectStoreNames.contains('settings')) d.createObjectStore('settings', { keyPath: 'key' });
      if (e.oldVersion === 0) seedDefaults(req.transaction, lang);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('blocked'));
  });
}

function seedDefaults(tx, lang) {
  const s = tx.objectStore('settings');
  s.put({ key: 'furigana', value: lang.marks.start });       // always | auto | never
  s.put({ key: 'newPerDay', value: 10 });
  s.put({ key: 'reviewCap', value: 120 });
  s.put({ key: 'theme', value: 'system' });
  s.put({ key: 'subtitleSize', value: 'large' });
  s.put({ key: 'showRomaji', value: true });
}

function tx(storeName, mode = 'readonly') {
  if (!db) return null;
  return db.transaction(storeName, mode).objectStore(storeName);
}

const memKey = (store, key) => `${store}\u0000${key}`;

function wrap(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function get(store, key) {
  await open();
  if (!db) return mem.get(memKey(store, key)) ?? null;
  try { return (await wrap(tx(store).get(key))) ?? null; } catch { return null; }
}

export async function put(store, value) {
  bump(store);
  await open();
  if (!db) { mem.set(memKey(store, value.key), value); return value; }
  try {
    await wrap(tx(store, 'readwrite').put(value));
    // Again on completion: a read that raced this write must not be kept.
    bump(store);
    return value;
  } catch (e) {
    // A swallowed write means the user believes their progress is saved when it
    // is not. Keep it in memory and tell the app.
    console.error('write failed', store, e);
    mem.set(memKey(store, value.key), value);
    window.dispatchEvent(new CustomEvent('nihongo:storage-error', { detail: { store, error: String(e) } }));
    throw e;
  }
}

export async function del(store, key) {
  bump(store);
  await open();
  if (!db) { mem.delete(memKey(store, key)); return; }
  try { await wrap(tx(store, 'readwrite').delete(key)); } catch (e) { console.warn('delete failed', e); }
  bump(store);
}

/**
 * Drop the newest review-log row for one card.
 *
 * Undo needs this: putting the card snapshot back restores the schedule, but
 * the log is append-only, so without this the history would still show a review
 * that the learner took back, and a future scheduler retune would learn from it.
 */
export async function delLastReview(cardKey) {
  bump('reviews');
  await open();
  if (!db) { mem.delete(memKey('reviews', cardKey)); return; }
  try {
    const t = db.transaction('reviews', 'readwrite');
    const s = t.objectStore('reviews');
    await new Promise((resolve, reject) => {
      const req = s.index('key').openCursor(IDBKeyRange.only(cardKey), 'prev');
      req.onsuccess = () => {
        const c = req.result;
        if (c) c.delete();
        resolve();
      };
      req.onerror = () => reject(req.error);
    });
    await new Promise((res, rej) => { t.oncomplete = res; t.onerror = () => rej(t.error); });
  } catch (e) { console.warn('could not undo the review log entry', e); }
}

export async function all(store) {
  await open();
  if (!db) return [...mem.entries()].filter(([k]) => k.startsWith(store + '\u0000')).map(([, v]) => v);
  try { return (await wrap(tx(store).getAll())) || []; } catch { return []; }
}

export async function count(store) {
  await open();
  if (!db) return (await all(store)).length;
  try { return await wrap(tx(store).count()); } catch { return 0; }
}

/** Cards due at or before `when`, oldest first. */
export async function due(when = Date.now(), limit = 500) {
  await open();
  if (!db) return (await all('cards')).filter((c) => c.due <= when).slice(0, limit);
  try {
    const out = [];
    await new Promise((resolve, reject) => {
      const req = tx('cards').index('due').openCursor(IDBKeyRange.upperBound(when));
      req.onsuccess = () => {
        const c = req.result;
        if (!c || out.length >= limit) return resolve();
        out.push(c.value);
        c.continue();
      };
      req.onerror = () => reject(req.error);
    });
    return out;
  } catch { return []; }
}

export async function putMany(store, values) {
  bump(store);
  await open();
  if (!db) { values.forEach((v) => mem.set(memKey(store, v.key), v)); return; }
  try {
    const t = db.transaction(store, 'readwrite');
    const s = t.objectStore(store);
    values.forEach((v) => s.put(v));
    await new Promise((res, rej) => { t.oncomplete = res; t.onerror = () => rej(t.error); });
  } catch (e) { console.warn('putMany failed', e); }
  bump(store);
}

// --- settings ------------------------------------------------------------
const settingsCache = new Map();

// Preferences about the app rather than about a language. They are kept in the
// database like the rest, and mirrored where every language can see them, so
// going from Japanese to Arabic does not also turn the lights on.
const SHARED = new Set(['theme']);
const mirror = {
  get: (k) => { try { return JSON.parse(localStorage.getItem(`nihongo:set:${k}`)); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(`nihongo:set:${k}`, JSON.stringify(v)); } catch { /* optional */ } },
};

export async function setting(key, fallback = null) {
  if (settingsCache.has(key)) return settingsCache.get(key);
  const shared = SHARED.has(key) ? mirror.get(key) : null;
  const row = shared == null ? await get('settings', key) : null;
  const v = shared ?? (row ? row.value : fallback);
  if (shared == null && row && SHARED.has(key)) mirror.set(key, v);
  settingsCache.set(key, v);
  return v;
}

export async function setSetting(key, value) {
  settingsCache.set(key, value);
  if (SHARED.has(key)) mirror.set(key, value);
  await put('settings', { key, value });
}

// --- the other languages -------------------------------------------------
/**
 * The databases of the languages not being studied right now, for the jobs
 * that span all of them. Only ones that already exist: looking must not create
 * an empty Arabic deck on the phone of someone who only studies Japanese.
 * @returns {Promise<{id:string, all:Function, get:Function, put:Function, del:Function}[]>}
 */
let peersP = null;
export function peers() {
  peersP ||= (async () => {
    const out = [];
    for (const lang of Object.values(LANGS)) {
      if (lang.id === L.id || !(await hasDb(lang.db))) continue;
      try { out.push(handle(lang.id, await openDb(lang.db, lang))); } catch { /* leave it out */ }
    }
    return out;
  })();
  return peersP;
}

/** Does a database exist, without making it? */
async function hasDb(name) {
  try {
    if (indexedDB.databases) return (await indexedDB.databases()).some((d) => d.name === name);
    // Older browsers cannot list them: start to open it, and back out of the
    // upgrade that would create it.
    return await new Promise((resolve) => {
      const req = indexedDB.open(name);
      let made = false;
      req.onupgradeneeded = () => { made = true; req.transaction.abort(); };
      req.onsuccess = () => { req.result.close(); resolve(!made); };
      req.onerror = () => resolve(false);
      req.onblocked = () => resolve(false);
    });
  } catch { return false; }
}

function handle(id, d) {
  d.onversionchange = () => { d.close(); peersP = null; };
  const s = (name, mode) => d.transaction(name, mode).objectStore(name);
  return {
    id,
    db: d,
    all: (name) => wrap(s(name).getAll()).catch(() => []),
    get: (name, key) => wrap(s(name).get(key)).then((v) => v ?? null).catch(() => null),
    put: (name, row) => wrap(s(name, 'readwrite').put(row)).catch(() => null),
    del: (name, key) => wrap(s(name, 'readwrite').delete(key)).catch(() => null),
  };
}

// --- durability ----------------------------------------------------------
// iOS evicts unused site data after ~7 days. Asking for persistent storage is
// the only defence, and it only tends to be granted once the app is installed.
export async function requestPersistence() {
  try {
    if (!navigator.storage?.persist) return { supported: false };
    const already = await navigator.storage.persisted();
    const granted = already || (await navigator.storage.persist());
    const est = navigator.storage.estimate ? await navigator.storage.estimate() : {};
    return { supported: true, granted, usage: est.usage, quota: est.quota };
  } catch {
    return { supported: false };
  }
}

// --- backup --------------------------------------------------------------
// The user's saved words are irreplaceable. Export must be one tap, and it must
// hold every language, whichever one happens to be open.
//
// The first language's data stays at the top level of the file, where it has
// been since the first version: backups made before there was a second language
// restore as they always did. The others sit under `langs`.
const STORES = ['cards', 'saved', 'progress', 'settings', 'reviews'];
const FIRST = 'ja';

const dumpOf = async (all_) => Object.fromEntries(
  await Promise.all(STORES.map(async (s) => [s, await all_(s)])));

export async function exportAll() {
  const dumps = { [L.id]: await dumpOf(all) };
  for (const p of await peers()) dumps[p.id] = await dumpOf(p.all);
  const first = dumps[FIRST] || { cards: [], reviews: [], saved: [], progress: [], settings: [] };
  const langs = Object.fromEntries(Object.entries(dumps).filter(([id]) => id !== FIRST));
  const sum = (s) => Object.values(dumps).reduce((n, d) => n + d[s].length, 0);
  return {
    app: 'nihongo',
    version: 1,
    exported: new Date().toISOString(),
    counts: { cards: sum('cards'), reviews: sum('reviews'), saved: sum('saved') },
    cards: first.cards,
    reviews: first.reviews,
    saved: first.saved,
    progress: first.progress,
    settings: first.settings,
    ...(Object.keys(langs).length ? { langs } : {}),
  };
}

/**
 * Merge a backup into the databases it came from.
 * @param {object} data an object produced by exportAll()
 * @param {'merge'|'replace'} mode merge keeps whichever card was reviewed most recently
 */
export async function importAll(data, mode = 'merge') {
  if (!data || data.app !== 'nihongo') throw new Error('Not a nihongo backup file');
  STORES.forEach(bump);
  const parts = { [FIRST]: data, ...(data.langs || {}) };
  for (const [id, part] of Object.entries(parts)) {
    if (!LANGS[id] || !STORES.some((s) => part[s]?.length)) continue;
    if (id === L.id) {
      await open();
      if (db) await importInto(db, part, mode);
      else for (const s of STORES) for (const r of part[s] || []) mem.set(memKey(s, r.key ?? r.id), r);
    } else {
      const other = (await peers()).find((p) => p.id === id);
      if (other) await importInto(other.db, part, mode);
      else {
        // Restoring onto a phone that has not opened this language yet.
        const d = await openDb(LANGS[id].db, LANGS[id]);
        try { await importInto(d, part, mode); } finally { d.close(); }
        peersP = null;
      }
    }
  }
  settingsCache.clear();
  for (const k of SHARED) { try { localStorage.removeItem(`nihongo:set:${k}`); } catch { /* optional */ } }
  return true;
}

const settled = (t) => new Promise((res, rej) => {
  t.oncomplete = res;
  t.onerror = () => rej(t.error);
  t.onabort = () => rej(t.error);
});

async function importInto(d, data, mode) {
  if (mode === 'replace') {
    const t = d.transaction(STORES, 'readwrite');
    STORES.forEach((s) => t.objectStore(s).clear());
    await settled(t);
  }
  const cur = new Map((await wrap(d.transaction('cards').objectStore('cards').getAll())).map((c) => [c.key, c]));
  const t = d.transaction(STORES, 'readwrite');
  for (const s of STORES) {
    const st = t.objectStore(s);
    for (const row of data[s] || []) {
      if (s === 'cards') {
        const mine = cur.get(row.key);
        if (mode === 'merge' && mine && (row.lastReview ?? 0) <= (mine.lastReview ?? 0)) continue;
        st.put(row);
      } else if (s === 'reviews') {
        // The store has keyPath 'id' with autoIncrement. Passing `id: undefined`
        // does NOT trigger the key generator — the property is present, so the
        // key path evaluates to undefined and IndexedDB throws DataError. The
        // property has to be absent entirely.
        const r = { ...row };
        delete r.id;
        st.put(r);
      } else st.put(row);
    }
  }
  await settled(t);
}
