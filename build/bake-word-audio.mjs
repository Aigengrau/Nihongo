// Find a native-speaker recording for every JLPT word.
//
// The app used to read every word with the phone's text-to-speech voice, and
// how good that sounds depends entirely on the phone. JapanesePod101's
// dictionary has human recordings for most of the JLPT list (it is the same
// source Yomitan and Anki's Japanese add-ons use). Its lookup endpoint answers
// a hit with a redirect to the MP3 on their CDN and a miss with one fixed
// "not available yet" clip, so a build-time pass can resolve each word to the
// CDN file once. The app then plays the file straight from the CDN, and only
// falls back to text-to-speech for words without a recording or when offline.
//
// Output: app/data/audio.json  —  { "<word>|<reading>": <asset id>, ... }
// The MP3 for an id is CDN + id + '.mp3' (see AUDIO_CDN in app/js/ui.js).
//
// Resumable: re-running only looks up the pairs not yet resolved.
//   node build/bake-word-audio.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(root, 'app/data/audio.json');
const CACHE = join(root, 'build/cache/word-audio.json');   // includes the misses
const LOOKUP = 'https://assets.languagepod101.com/dictionary/japanese/audiomp3.php';
const ASSET = /\/audio\/assets\/(\d+)\.mp3$/;
const MISSING_LENGTH = '52288';   // the "not available" clip

const LEVELS = ['n5', 'n4', 'n3', 'n2', 'n1'];
const words = LEVELS.flatMap((l) => JSON.parse(readFileSync(join(root, `app/data/levels/${l}/vocab.json`), 'utf8')));

const cache = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : {};

/** One lookup: the asset id, 0 for a known miss, or throws on a network problem. */
async function lookup(kanji, kana) {
  const url = `${LOOKUP}?kanji=${encodeURIComponent(kanji)}&kana=${encodeURIComponent(kana)}`;
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, { method: 'HEAD', redirect: 'manual' });
      if (res.status >= 300 && res.status < 400) {
        const m = ASSET.exec(res.headers.get('location') || '');
        return m ? +m[1] : 0;
      }
      if (res.status === 200 && res.headers.get('content-length') === MISSING_LENGTH) return 0;
      if (res.status === 200) return 0;   // an unexpected inline file: treat as unknown
      throw new Error(`HTTP ${res.status}`);
    } catch (e) {
      if (attempt >= 3) throw e;
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
    }
  }
}

/** Try the headword, then its other kanji spellings, then the bare reading. */
async function resolve(w) {
  const tries = [[w.w, w.r]];
  for (const k of w.k || []) if (k !== w.w) tries.push([k, w.r]);
  if (w.w !== w.r) tries.push([w.r, w.r]);
  for (const [k, r] of tries) {
    const id = await lookup(k, r);
    if (id) return id;
  }
  return 0;
}

const pairs = new Map();
for (const w of words) {
  const key = `${w.w}|${w.r}`;
  if (!pairs.has(key)) pairs.set(key, w);
}
const todo = [...pairs].filter(([key]) => !(key in cache));
console.log(`${pairs.size} word/reading pairs, ${todo.length} to look up`);

let done = 0;
let saveTimer = 0;
const save = () => {
  writeFileSync(CACHE, JSON.stringify(cache));
  const out = {};
  for (const key of [...pairs.keys()].sort()) if (cache[key]) out[key] = cache[key];
  writeFileSync(OUT, JSON.stringify(out));
  return Object.keys(out).length;
};

// Six at a time is gentle on their server and still finishes in minutes.
const queue = todo.slice();
await Promise.all(Array.from({ length: 6 }, async () => {
  while (queue.length) {
    const [key, w] = queue.shift();
    try { cache[key] = await resolve(w); } catch (e) { console.warn(`skip ${key}: ${e.message}`); }
    done++;
    if (done % 250 === 0) { console.log(`${done}/${todo.length}`); if (++saveTimer % 4 === 0) save(); }
  }
}));

const found = save();
console.log(`recordings for ${found} of ${pairs.size} pairs (${Math.round((found / pairs.size) * 100)}%) -> app/data/audio.json`);
