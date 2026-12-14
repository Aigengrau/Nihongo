// Reading YouTube's json3 speech-recognition track: one entry per word, with
// the time in seconds at which it starts.
import fs from 'node:fs';

export function asrWords(file) {
  const j = JSON.parse(fs.readFileSync(file, 'utf8'));
  const words = [];
  for (const e of j.events || []) {
    for (const s of e.segs || []) {
      const text = s.utf8.replace(/\n/g, '');
      if (!text.trim()) continue;
      words.push({ t: (e.tStartMs + (s.tOffsetMs || 0)) / 1000, text });
    }
  }
  return words;
}
