#!/usr/bin/env node
// Rebuild only the authored tracks and the register index from
// build/content/tracks — no corpus download needed.
//   npm run build:tracks
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildTracks } from './lib/tracks.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'app', 'data');

const write = (rel, obj) => {
  const file = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const s = JSON.stringify(obj);
  fs.writeFileSync(file, s);
  console.log(`  ${rel.padEnd(32)} ${(s.length / 1024).toFixed(0).padStart(6)} KB`);
};

const t = buildTracks(ROOT, write);
if (!t) throw new Error('no build/content/tracks');
console.log(`\n  register index: ${t.forms} forms — ${Object.entries(t.counts).map(([k, v]) => `${k} ${v}`).join(', ')}`);
console.log(`  ${t.tracks} beyond-JLPT tracks, ${t.items} items\n`);
