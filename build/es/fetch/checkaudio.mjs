// Is there an MP3 copy of every recording the app links to? Asks the Commons
// API, fifty files at a time, and writes the ones without to
// content/no-audio.txt, which audio.mjs leaves out.
//   node build/es/fetch/checkaudio.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, CONTENT } from '../lib.mjs';

const audio = JSON.parse(fs.readFileSync(path.join(ROOT, 'app/data/es/audio.json'), 'utf8'));
const files = [...new Set(Object.values(audio).map((p) => p.split('/').pop()))];
const gone = [];
let good = 0;
for (let i = 0; i < files.length; i += 50) {
  const part = files.slice(i, i + 50);
  const body = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', prop: 'videoinfo', viprop: 'derivatives|url', titles: part.map((f) => `File:${f}`).join('|') });
  let j;
  for (let n = 0; ; n++) {
    const r = await fetch('https://commons.wikimedia.org/w/api.php', { method: 'POST', body, headers: { 'User-Agent': 'StudyAppBuild/1.0' }, signal: AbortSignal.timeout(30000) });
    if (r.ok) { j = await r.json(); if (j.query) break; }
    if (n === 6) throw new Error(`commons: ${r.status}`);
    // When it says how long to wait, that is how long we wait.
    const wait = Math.max(+(r.headers.get('retry-after') || 0), 30 * (n + 1));
    console.log(`commons says ${r.status}; waiting ${wait} s`);
    await new Promise((s) => setTimeout(s, wait * 1000));
  }
  await new Promise((s) => setTimeout(s, 1500));
  const back = new Map((j.query.normalized || []).map((x) => [x.to, x.from]));
  for (const p of j.query.pages) {
    const asked = (back.get(p.title) || p.title).replace(/^File:/, '');
    const url = p.videoinfo?.[0]?.url || '';
    const mp3 = p.videoinfo?.[0]?.derivatives?.some((d) => /mpeg|mp3/.test(d.type || '') || /\.mp3/.test(d.src || ''));
    // The address the app builds must be the one the file really has.
    const where = Object.values(audio).find((x) => x.endsWith(`/${asked}`));
    const same = decodeURIComponent(url.split('?')[0]).endsWith(where || '?');
    if (mp3 && same) good++; else gone.push(`${asked}\t${p.missing ? 'no such file' : !mp3 ? 'no mp3' : 'moved'}`);
  }
}
if (good + gone.length !== files.length) throw new Error(`asked about ${files.length}, heard back about ${good + gone.length}`);
fs.writeFileSync(path.join(CONTENT, 'no-audio.txt'), `# Commons files without an MP3 copy (fetch/checkaudio.mjs)\n${gone.join('\n')}\n`);
console.log(`${files.length} files: ${good} good, ${gone.length} left out`);
console.log(gone.slice(0, 12).join('\n'));
