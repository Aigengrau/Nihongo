#!/usr/bin/env node
// Download the timing source for every Short in build/shorts/catalog.json.
//
// Shorts almost never carry a human-written Japanese caption track, but every
// one with Japanese speech has YouTube's speech recognition track (ja-orig),
// and in json3 form that carries a timestamp for every word. The subtitles the
// app shows are NOT that text: each Short has a hand-corrected script in
// build/shorts/scripts/, and build-shorts.mjs only borrows the word timings,
// aligning the corrected script onto them character by character.
//
// Also writes a plain-text draft per Short (build/cache/shorts-draft/) — the
// starting point for writing its script.
//
//   node build/shorts/fetch.mjs            # fetch whatever is missing
//   node build/shorts/fetch.mjs --lang ar  # the same for Arabic
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { asrWords } from './asr.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const LANG = process.argv.includes('--lang') ? process.argv[process.argv.indexOf('--lang') + 1] : 'ja';
const at = LANG === 'ja' ? ['build', 'build/cache'] : [`build/${LANG}`, `build/cache/${LANG}`];
const CATALOG = path.join(ROOT, at[0], 'shorts/catalog.json');
const ASR = path.join(ROOT, at[1], 'shorts-asr');
const DRAFT = path.join(ROOT, at[1], 'shorts-draft');
const YTDLP = path.join(ROOT, 'build/bin', process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp');

fs.mkdirSync(ASR, { recursive: true });
fs.mkdirSync(DRAFT, { recursive: true });
const catalog = JSON.parse(fs.readFileSync(CATALOG, 'utf8'));

let fetched = 0;
for (const v of catalog) {
  const out = path.join(ASR, `${v.id}.json3`);
  if (!fs.existsSync(out)) {
    const r = spawnSync(YTDLP, ['--no-update', '--skip-download', '--write-auto-subs', '--sub-langs', `${LANG}-orig`,
      '--sub-format', 'json3', '-o', path.join(ASR, '%(id)s.%(ext)s'), `https://www.youtube.com/shorts/${v.id}`],
    { encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
    const got = path.join(ASR, `${v.id}.${LANG}-orig.json3`);
    if (fs.existsSync(got)) { fs.renameSync(got, out); fetched++; }
    else { console.log(`${v.id}: no ${LANG} speech track (${(r.stderr || '').trim().split('\n').pop()})`); continue; }
  }
  // Draft: one line per pause in the speech, with its time.
  const words = asrWords(out);
  const lines = [];
  let cur = null;
  for (const w of words) {
    if (!cur || w.t - cur.end > 0.7 || /[。？！?!]$/.test(cur.text)) { cur = { t: w.t, text: '' }; lines.push(cur); }
    cur.text += w.text;
    cur.end = w.t;
  }
  fs.writeFileSync(path.join(DRAFT, `${v.id}.txt`),
    `# ${v.id} ${v.lv} ${v.title}\n` + lines.map((l) => `${l.t.toFixed(1).padStart(5)}  ${l.text}`).join('\n') + '\n');
}
console.log(`${catalog.length} Shorts in the catalogue, ${fetched} newly fetched.`);
