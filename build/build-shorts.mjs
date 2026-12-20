#!/usr/bin/env node
// Compile the Shorts feed: build/shorts/scripts/*.txt -> app/data/shorts.json
//
// A script is the subtitle of one Short, written by hand: the Japanese
// corrected against what is actually said, a natural English translation, and
// which words of each translate which. Format:
//
//   # id: X7fW0QTFgbg
//   # lv: N5
//   # title: Coffee from KALDI
//   # topic: shopping
//
//   {1:皆さん}、{2:今}{3:友達}{4:の}{5:お土産}を{6:買いに来た}んですけど、
//   {1:Everyone}, {2:right now} I've {6:come to buy} {5:a souvenir} {4:for} {3:a friend},
//
// One cue is two lines, Japanese then English, and cues are separated by a
// blank line. {n:…} marks a group: the same n on both lines means "this
// translates that", and the app draws both in the same colour. A number may
// appear more than once on a line (全然…ない ↔ not…at all). Text outside braces
// is unpaired — particles, filler, English words Japanese leaves implicit.
// A | in the Japanese forces a word boundary for the tap-to-look-up splitter
// where its guess is wrong (とか|に, not と + かに "crab"), and [..] makes a
// run one word (あと, not あ + と); `node build/build-shorts.mjs --tokens`
// prints every line as the phone will split it.
//
// Timing is not written by hand. YouTube's speech recognition track has a
// timestamp for every word (build/shorts/fetch.mjs downloads it), and the
// script is aligned onto it character by character (longest common
// subsequence), so a corrected word still inherits the right time from its
// neighbours. Each cue gets its start and end, and each character its own
// offset, which the app uses to light up the word being said.
//
// Arabic works the same way from build/ar/shorts/ (--lang ar). Its scripts carry
// the vowels and the speech track does not, so marks count as silent.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { asrWords } from './shorts/asr.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LANG = process.argv.includes('--lang') ? process.argv[process.argv.indexOf('--lang') + 1] : 'ja';
globalThis.NIHONGO_LANG = LANG;
const DATA = LANG === 'ja' ? 'app/data' : `app/data/${LANG}`;
const [SCRIPTS, CATALOG, ASR] = (LANG === 'ja'
  ? ['build/shorts/scripts', 'build/shorts/catalog.json', 'build/cache/shorts-asr']
  : [`build/${LANG}/shorts/scripts`, `build/${LANG}/shorts/catalog.json`, `build/cache/${LANG}/shorts-asr`]).map((p) => path.join(ROOT, p));
const OUT = path.join(ROOT, DATA, 'shorts.json');

const catalog = new Map(JSON.parse(fs.readFileSync(CATALOG, 'utf8')).map((v) => [v.id, v]));

/**
 * "{1:今日}は{2:晴|れ}" -> { text: "今日は晴れ", groups: [[0,2,1],[3,5,2]], breaks: [4] }
 */
function parseMarked(line, where) {
  let text = '';
  const groups = [];
  const breaks = [];
  const whole = [];
  let open = -1;
  const add = (chunk) => {
    for (const ch of chunk) {
      if (ch === '|') { if (text.length && breaks.at(-1) !== text.length) breaks.push(text.length); }
      else if (ch === '[') open = text.length;
      else if (ch === ']') { if (open < 0) throw new Error(`${where}: ] without [`); whole.push([open, text.length]); open = -1; }
      else text += ch;
    }
  };
  const re = /\{(\d+):([^{}]*)\}/g;
  let last = 0;
  let m;
  while ((m = re.exec(line))) {
    add(line.slice(last, m.index));
    const start = text.length;
    add(m[2]);
    groups.push([start, text.length, +m[1]]);
    last = re.lastIndex;
  }
  add(line.slice(last));
  if (/[{}]/.test(text) || open >= 0) throw new Error(`${where}: unbalanced braces or brackets in "${line}"`);
  return { text, groups, breaks, whole };
}

// Characters that carry no sound are skipped when matching against speech.
const SILENT = /[¿¡«»\u064B-\u0652\u0670ـ،؛؟\s、。，．,.!?！？「」『』（）()…・〜~ー—\-:：;；"'“”‘’]/;
const kataToHira = (c) => {
  const n = c.charCodeAt(0);
  return n >= 0x30a1 && n <= 0x30f6 ? String.fromCharCode(n - 0x60) : c;
};
// The Arabic speech track is careless with hamzas and final letters.
const SAME = { أ: 'ا', إ: 'ا', آ: 'ا', ٱ: 'ا', ى: 'ي', ئ: 'ي', ة: 'ه', ؤ: 'و' };
const norm = (c) => { const n = kataToHira(c.normalize('NFKC').toLowerCase()); return SAME[n] || n; };

/** Longest common subsequence: for each index of a, the matched index of b or -1. */
function lcsMatch(a, b) {
  const n = a.length, m = b.length;
  const W = m + 1;
  const dp = new Uint16Array((n + 1) * W);
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i * W + j] = a[i] === b[j] ? dp[(i + 1) * W + j + 1] + 1
        : Math.max(dp[(i + 1) * W + j], dp[i * W + j + 1]);
    }
  }
  const out = new Int32Array(n).fill(-1);
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { out[i] = j; i++; j++; }
    else if (dp[(i + 1) * W + j] >= dp[i * W + j + 1]) i++;
    else j++;
  }
  return out;
}

function parseScript(file) {
  const src = fs.readFileSync(file, 'utf8').replace(/\r/g, '');
  const meta = {};
  const blocks = [];
  let cur = [];
  for (const raw of src.split('\n')) {
    const line = raw.trimEnd();
    const h = /^#\s*(\w+):\s*(.*)$/.exec(line);
    if (h) { meta[h[1]] = h[2].trim(); continue; }
    if (line.startsWith('#')) continue;
    if (!line.trim()) { if (cur.length) blocks.push(cur); cur = []; continue; }
    cur.push(line.trim());
  }
  if (cur.length) blocks.push(cur);
  const where = path.basename(file);
  const cues = blocks.map((b, n) => {
    if (b.length !== 2) throw new Error(`${where}: cue ${n + 1} has ${b.length} lines, needs Japanese + English:\n${b.join('\n')}`);
    const ja = parseMarked(b[0], `${where} cue ${n + 1}`);
    const en = parseMarked(b[1], `${where} cue ${n + 1}`);
    const jg = new Set(ja.groups.map((g) => g[2]));
    const eg = new Set(en.groups.map((g) => g[2]));
    for (const g of jg) if (!eg.has(g)) console.warn(`  ${where} cue ${n + 1}: group ${g} only in Japanese`);
    for (const g of eg) if (!jg.has(g)) console.warn(`  ${where} cue ${n + 1}: group ${g} only in English`);
    return { ja, en };
  });
  return { meta, cues };
}

function timeScript(id, cues, cut) {
  const asrFile = path.join(ASR, `${id}.json3`);
  if (!fs.existsSync(asrFile)) throw new Error(`${id}: no timing track — run node build/shorts/fetch.mjs`);
  const words = asrWords(asrFile).filter((w) => !cut || w.t < cut);

  // The speech as a character stream, each character with its time.
  const sChars = [];
  const sTimes = [];
  words.forEach((w, i) => {
    const next = words[i + 1]?.t ?? w.t + 0.4;
    const chars = [...w.text].filter((c) => !SILENT.test(c));
    const step = Math.min(0.25, (next - w.t) / Math.max(1, chars.length));
    chars.forEach((c, k) => { sChars.push(norm(c)); sTimes.push(w.t + k * step); });
  });

  // The script as a character stream, remembering where each came from.
  const pChars = [];
  const pAt = [];
  cues.forEach((c, ci) => {
    [...c.ja.text].forEach((ch, k) => {
      if (SILENT.test(ch)) return;
      pChars.push(norm(ch));
      pAt.push([ci, k]);
    });
  });

  const match = lcsMatch(pChars, sChars);
  const times = new Array(pChars.length).fill(null);
  let matched = 0;
  for (let i = 0; i < pChars.length; i++) if (match[i] >= 0) { times[i] = sTimes[match[i]]; matched++; }
  // Fill the unmatched characters by interpolating between matched neighbours.
  for (let i = 0; i < times.length; i++) {
    if (times[i] != null) continue;
    let a = i - 1; while (a >= 0 && times[a] == null) a--;
    let b = i + 1; while (b < times.length && times[b] == null) b++;
    const ta = a >= 0 ? times[a] : (b < times.length ? times[b] - 0.3 : 0);
    const tb = b < times.length ? times[b] : ta + 0.3 * (i - a);
    const span = b - a;
    times[i] = ta + (tb - ta) * ((i - a) / span);
  }
  // Keep time monotonic: a stray match must never make a word go backwards.
  for (let i = 1; i < times.length; i++) if (times[i] < times[i - 1]) times[i] = times[i - 1];

  const perCue = cues.map(() => []);
  pAt.forEach(([ci, k], i) => perCue[ci].push([k, times[i]]));
  const out = cues.map((c, ci) => {
    const list = perCue[ci];
    const start = list.length ? list[0][1] : null;
    const last = list.length ? list[list.length - 1][1] : null;
    return { start, last, list };
  });
  for (let ci = 0; ci < out.length; ci++) {
    if (out[ci].start == null) out[ci].start = out[ci - 1]?.last ?? 0;
    if (out[ci].last == null) out[ci].last = out[ci].start;
  }
  return { cueTimes: out, coverage: pChars.length ? matched / pChars.length : 0, end: words.at(-1)?.t ?? 0 };
}

// The app's own splitter, run here exactly as the phone will run it.
const SHOW_TOKENS = process.argv.includes('--tokens');
globalThis.fetch = async () => ({ ok: true, status: 200,
  json: async () => JSON.parse(fs.readFileSync(path.join(ROOT, DATA, 'dict/common.json'), 'utf8')) });
const dict = await import('../app/js/dict.js');
const { tokenize, splitAt } = await import('../app/js/tokenize.js');
await dict.load();
// The app teaches the dictionary every casual and dialect form at startup
// (app/js/register.js), so めっちゃ and ほんま are words there; do the same.
if (LANG === 'ja') {
  const GODAN = { う: 'v5u', く: 'v5k', ぐ: 'v5g', す: 'v5s', つ: 'v5t', ぬ: 'v5n', ぶ: 'v5b', む: 'v5m', る: 'v5r' };
  const idx = JSON.parse(fs.readFileSync(path.join(ROOT, 'app/data/register.json'), 'utf8'));
  dict.extend(Object.entries(idx).filter(([, row]) => row?.en).map(([form, row]) => {
    const verb = /^to /.test(row.en) && GODAN[form.slice(-1)];
    const adj = !verb && /い$/.test(form) && !/^to /.test(row.en);
    return { form, gloss: row.en, pos: [verb || (adj ? 'adj-i' : 'exp')], misc: [] };
  }));
} else {
  const { L } = await import('../app/js/lang/index.js');
  const idx = JSON.parse(fs.readFileSync(path.join(ROOT, DATA, 'register.json'), 'utf8'));
  dict.extend(Object.entries(idx).filter(([, row]) => row?.en)
    .map(([k, row]) => ({ form: row.form || k, gloss: row.en, reading: row.r || '', pos: L.register.pos(row.form || k, row.en), misc: [] })));
}

const files = fs.existsSync(SCRIPTS) ? fs.readdirSync(SCRIPTS).filter((f) => f.endsWith('.txt')).sort() : [];
const items = [];
let problems = 0;
for (const f of files) {
  const { meta, cues } = parseScript(path.join(SCRIPTS, f));
  const id = meta.id || f.replace(/\.txt$/, '');
  const cat = catalog.get(id) || {};
  const cut = meta.cut ? +meta.cut : null;
  const { cueTimes, coverage, end } = timeScript(id, cues, cut);
  const flag = coverage < 0.75 ? '  <-- LOW: check the script matches the video' : '';
  if (flag) problems++;
  console.log(`${id} ${meta.lv || cat.lv || '?'}  ${cues.length} cues, ${Math.round(coverage * 100)}% of characters matched to speech${flag}`);

  if (SHOW_TOKENS) console.log(`# ${id} ${meta.title || ''}`);
  cues.forEach((c, ci) => {
    const toks = splitAt(c.ja.text, c.ja.breaks, dict.lookup, c.ja.whole);
    const words = [];
    let at = 0;
    for (const t of toks) {
      const pos = c.ja.text.indexOf(t.s, at);
      at = pos + t.s.length;
      if (t.kind === 'punct') continue;
      // A word that straddles two colour groups is almost always a bad split.
      const gs = new Set();
      for (let k = pos; k < at; k++) { const g = c.ja.groups.find(([s, e]) => k >= s && k < e)?.[2]; if (g) gs.add(g); }
      if (gs.size > 1) console.warn(`  ${id} cue ${ci + 1}: 「${t.s}」 spans groups ${[...gs].join('+')} — add a | ?`);
      words.push(t.kind === 'unknown' ? `?${t.s}` : t.base && t.base !== t.s ? `${t.s}=${t.base}` : t.s);
    }
    if (SHOW_TOKENS) console.log(`  ${ci + 1}. ${words.join(' / ')}`);
  });

  const out = cues.map((c, ci) => {
    const { start, last, list } = cueTimes[ci];
    const nextStart = cueTimes[ci + 1]?.start;
    // A cue stays up until the next one starts, unless there is a long gap.
    const endT = nextStart != null && nextStart - last < 2 ? nextStart : last + 0.9;
    // Per-character offset from the cue start, in hundredths of a second.
    const k = new Array(c.ja.text.length).fill(null);
    for (const [idx, t] of list) k[idx] = Math.max(0, Math.round((t - start) * 100));
    for (let i = 0; i < k.length; i++) if (k[i] == null) k[i] = i ? k[i - 1] : 0;
    return {
      t: +start.toFixed(2),
      e: +Math.max(start + 0.5, endT).toFixed(2),
      ja: c.ja.text, jg: c.ja.groups,
      ...(c.ja.breaks.length ? { b: c.ja.breaks } : {}),
      ...(c.ja.whole.length ? { w: c.ja.whole } : {}),
      en: c.en.text, eg: c.en.groups,
      k,
    };
  });
  items.push({
    id,
    lv: meta.lv || cat.lv || (LANG === 'ja' ? 'N5' : 'A1'),
    title: meta.title || cat.title || id,
    channel: meta.channel || cat.channel || '',
    topic: meta.topic || cat.topic || '',
    dur: Math.round(cat.dur || end),
    cues: out,
  });
}

fs.writeFileSync(OUT, JSON.stringify({ v: 1, built: new Date().toISOString().slice(0, 10), items }));
console.log(`\n${items.length} Shorts, ${items.reduce((n, v) => n + v.cues.length, 0)} subtitle lines -> ${DATA}/shorts.json`);
if (problems) { console.log(`${problems} with low speech coverage — see above.`); process.exitCode = 1; }
