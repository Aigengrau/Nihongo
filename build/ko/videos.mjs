// The Korean videos: content/videos.txt says which and at what level, YouTube
// says what they are called, and app/data/ko/videos/ gets the list the Watch
// screen reads. A video whose captions were downloaded on this computer
// (node build/bake-videos.mjs --lang ko) comes with tappable subtitles.
//   node build/ko/videos.mjs            # rebuild the list
//   node build/ko/videos.mjs --check    # ask YouTube about every video again
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, CONTENT, OUT } from './lib.mjs';

const LEVELS = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6'];

const CAT = path.join(CONTENT, 'videos.json');
const BAKED = path.join(CONTENT, 'videos');
const YTDLP = path.join(ROOT, 'build/bin', process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp');
const check = process.argv.includes('--check');
const known = new Map((fs.existsSync(CAT) ? JSON.parse(fs.readFileSync(CAT, 'utf8')) : []).map((v) => [v.id, v]));
// What fetch/ytscan.py already learned, so that a new video needs no second request.
const SCAN = path.join(ROOT, 'build/cache/ko/yt/scan.json');
const scanned = fs.existsSync(SCAN) ? JSON.parse(fs.readFileSync(SCAN, 'utf8')) : {};

const list = [];
for (const line of fs.readFileSync(path.join(CONTENT, 'videos.txt'), 'utf8').split(/\r?\n/)) {
  if (!line.trim() || line.startsWith('#')) continue;
  const [id, level, topic, why] = line.split('|').map((x) => x.trim());
  if (!why || !LEVELS.includes(level)) throw new Error(`videos.txt: ${line}`);
  let v = known.get(id);
  const sc = scanned[id];
  if (!v && !check && sc?.title && sc.embed && sc.subs.some((x) => /^ko\b/.test(x))) {
    v = { id, title: sc.title.trim(), channel: (sc.channel || '').trim(), durationSec: sc.dur, jaTrack: 'manual', cc: 'ko', enTrack: sc.subs.some((x) => /^en\b/.test(x)) };
  }
  if (!v || check) {
    const r = spawnSync(YTDLP, ['--no-update', '--skip-download', '--ignore-no-formats-error', '--print',
      '%(.{title,channel,duration,playable_in_embed,subtitles})j', `https://www.youtube.com/watch?v=${id}`], { encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf-8' }, maxBuffer: 1 << 26 });
    if (r.status || !r.stdout) throw new Error(`${id}: ${(r.stderr || '').trim().split('\n').pop()}`);
    const d = JSON.parse(r.stdout);
    const subs = Object.keys(d.subtitles || {});
    if (d.playable_in_embed === false) throw new Error(`${id} may no longer be embedded`);
    if (!subs.some((s) => /^ko\b/.test(s))) throw new Error(`${id} has no Korean captions any more`);
    v = { id, title: d.title.trim(), channel: (d.channel || '').trim(), durationSec: d.duration, jaTrack: 'manual', cc: 'ko', enTrack: subs.some((s) => /^en\b/.test(s)) };
  }
  list.push({ ...v, level, topic, why });
}
fs.writeFileSync(CAT, `${JSON.stringify(list, null, 1)}\n`);

const dir = path.join(OUT, 'videos');
fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(dir, { recursive: true });
const idx = list.map(({ level, ...v }) => {
  const f = path.join(BAKED, `${v.id}.json`);
  const doc = fs.existsSync(f) && JSON.parse(fs.readFileSync(f, 'utf8'));
  if (doc) fs.writeFileSync(path.join(dir, `${v.id}.json`), JSON.stringify(doc));
  return { id: v.id, title: v.title, channel: v.channel, lv: level, durationSec: v.durationSec, topic: v.topic, why: v.why, jaTrack: v.jaTrack, cc: v.cc, enTrack: v.enTrack, cues: doc ? doc.cues.length : 0, subs: !!doc };
});
idx.sort((a, b) => LEVELS.indexOf(a.lv) - LEVELS.indexOf(b.lv) || b.subs - a.subs || b.enTrack - a.enTrack || a.durationSec - b.durationSec);
fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify(idx));
console.log(`${idx.length} videos: ${LEVELS.map((l) => `${l} ${idx.filter((v) => v.lv === l).length}`).join(', ')}; ${idx.filter((v) => v.enTrack).length} with English`);
