// The quiz game, kanji in review, and dialect marking — each the subject of a
// bug report from someone using the app every day:
//   · "ku came up twice in a row"           → no back-to-back, misses come back later
//   · "vibrate and show it when I'm wrong"  → buzz pattern, shake, the answer shown
//   · "three strikes and lose, in progress" → game over, best run kept and shown
//   · "kanji with no translation, just three readings" → kanji review cards
//   · "the 関 badge is distracting"         → the word itself is coloured
import { chromium, devices } from 'playwright';
const BASE = process.env.NIHONGO_BASE || 'http://localhost:8099';
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['Pixel 7'] });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
let fail = 0;
const check = (n, ok, d = '') => { if (!ok) fail++; console.log(`${ok ? 'OK  ' : 'FAIL'} ${n}${d ? '  — ' + d : ''}`); };

await page.addInitScript(() => {
  window.__vib = [];
  Object.defineProperty(Navigator.prototype, 'vibrate', {
    configurable: true, value(p) { window.__vib.push(p); return true; },
  });
});

// ---------------------------------------------------------------- kana chart
await page.goto(`${BASE}/#/kana`, { waitUntil: 'load' });
// A first visit installs the app's worker and then reloads the page, once.
await page.waitForFunction(() => navigator.serviceWorker.controller && performance.getEntriesByType('navigation')[0]?.type === 'reload', null, { timeout: 60000 }).catch(() => {});
await page.waitForTimeout(1200);
const order = await page.evaluate(() => {
  const q = document.getElementById('quiz')?.getBoundingClientRect();
  const cell = document.querySelector('#kanaRows .kana-cell')?.getBoundingClientRect();
  return q && cell ? { quiz: Math.round(q.top), chart: Math.round(cell.top) } : null;
});
check('Quiz me sits above the chart', order && order.quiz < order.chart, JSON.stringify(order));

// ---------------------------------------------------------------- kana quiz
const kana = await page.evaluate(async () => (await (await fetch('./data/kana.json')).json()).flat);
const byGlyph = new Map();
for (const c of kana) { byGlyph.set(c.hira, c); byGlyph.set(c.kata, c); }

/** What is being asked, and the id of the right answer. */
const question = () => page.evaluate(() => {
  const g = document.querySelector('.qz-glyph');
  return g ? { text: g.textContent.trim(), reverse: g.getAttribute('lang') !== 'ja',
    ids: [...document.querySelectorAll('#opts [data-id]')].map((b) => +b.dataset.id) } : null;
});
const rightId = (q) => {
  if (!q) return null;
  if (!q.reverse) return byGlyph.get(q.text)?.id ?? null;
  return q.ids.find((id) => kana.find((c) => c.id === id)?.romaji === q.text) ?? null;
};

await page.goto(`${BASE}/#/kana/quiz`, { waitUntil: 'load' });
await page.waitForTimeout(1000);
check('kana quiz has its own screen', (await page.locator('#opts [data-id]').count()) === 4);
check('three empty strikes to start', (await page.locator('.qz-strike').count()) === 3
  && (await page.locator('.qz-strike.on').count()) === 0);

// 40 correct answers: never the same character twice in a row, nor within 3.
const asked = [];
for (let i = 0; i < 40; i++) {
  const q = await question();
  const id = rightId(q);
  asked.push(id);
  await page.click(`#opts [data-id="${id}"]`);
  await page.waitForTimeout(600);
}
let tooSoon = 0;
for (let i = 1; i < asked.length; i++) {
  if (asked.slice(Math.max(0, i - 3), i).includes(asked[i])) tooSoon++;
}
check('no character repeats within three questions', tooSoon === 0, `${tooSoon} early repeats in ${asked.length}`);
check('score counts the right answers', (await page.locator('.qz-score b').innerText()) === '40');

// A wrong answer has to be felt and seen.
const q1 = await question();
const right1 = rightId(q1);
const wrong1 = q1.ids.find((id) => id !== right1);
await page.evaluate(() => { window.__vib.length = 0; });
await page.click(`#opts [data-id="${wrong1}"]`);
await page.waitForTimeout(150);
const fx = await page.evaluate(() => ({
  vib: window.__vib.slice(),
  shake: document.getElementById('card')?.classList.contains('qz-shake'),
  strikes: document.querySelectorAll('.qz-strike.on').length,
  answer: !!document.querySelector('#opts .qz-answer'),
  wrong: !!document.querySelector('#opts .qz-wrong'),
  reveal: !document.getElementById('reveal')?.hidden,
}));
check('a miss vibrates with a pattern, not a tick', Array.isArray(fx.vib[0]) && fx.vib[0].length >= 3, JSON.stringify(fx.vib));
check('the card shakes', fx.shake);
check('one strike is lit', fx.strikes === 1, `${fx.strikes}`);
check('the wrong pick and the right answer are both marked', fx.answer && fx.wrong);
check('the answer is spelled out', fx.reveal);
await page.waitForTimeout(900);
check('there is a pause before moving on', (await question())?.text === q1.text);
await page.waitForTimeout(1300);

// The missed character comes back — but not straight away.
const after = [];
for (let i = 0; i < 12; i++) {
  const q = await question();
  const id = rightId(q);
  after.push(id);
  await page.click(`#opts [data-id="${id}"]`);
  await page.waitForTimeout(600);
}
const back = after.indexOf(right1);
check('the miss is not asked again straight away', back === -1 || back >= 3, `came back after ${back + 1}`);
check('…but it does come back', back !== -1, `in the next ${after.length}`);

// Two more misses: game over.
for (let n = 0; n < 2; n++) {
  const q = await question();
  const r = rightId(q);
  await page.click(`#opts [data-id="${q.ids.find((id) => id !== r)}"]`);
  await page.waitForTimeout(n === 0 ? 2300 : 1800);
}
const over = await page.locator('#view').innerText();
check('three strikes ends the run', /Three strikes/.test(over), over.split('\n').slice(0, 3).join(' | '));
check('the final score is shown', /\b52\b/.test(over));
check('missed characters are listed to hear again', (await page.locator('.qz-missed .btn').count()) >= 1);
const saved = await page.evaluate(async () => (await import('./js/store.js')).get('progress', 'quiz:kana:hira:base'));
check('the run is kept in progress', saved?.best === 52 && saved.games === 1, JSON.stringify(saved && { best: saved.best, games: saved.games }));
await page.goto(`${BASE}/#/kana`, { waitUntil: 'load' });
await page.waitForTimeout(900);
check('the chart shows the best run on Quiz me', /best 52/.test(await page.locator('#quiz').innerText()));

// ---------------------------------------------------------------- kanji quiz
await page.goto(`${BASE}/#/kanji/N5`, { waitUntil: 'load' });
await page.waitForTimeout(1000);
check('the kanji list has Quiz me at the top', (await page.locator('a[href="#/kanji/N5/quiz"].btn-primary').count()) === 1);
await page.click('a[href="#/kanji/N5/quiz"].btn-primary');
await page.waitForTimeout(1000);
check('kanji quiz: four options, three strikes', (await page.locator('#opts [data-k]').count()) === 4
  && (await page.locator('.qz-strike').count()) === 3);
for (let n = 0; n < 3; n++) {
  const wrong = await page.evaluate(() => {
    const card = document.getElementById('card').innerText;
    // The right answer is whichever option names the card; pick another.
    const opts = [...document.querySelectorAll('#opts [data-k]')];
    return opts.map((b) => b.dataset.k);
  });
  // Ask the page which key is right by reading the quiz's own question.
  const right = await page.evaluate(async () => {
    const kanji = await (await fetch('./data/levels/n5/kanji.json')).json();
    const glyph = document.querySelector('#card .qz-glyph')?.textContent.trim();
    if (glyph) return `kanji:${glyph}`;
    const meaning = document.querySelector('#card div[style]')?.textContent.trim();
    const k = kanji.find((x) => (x.m || []).slice(0, 3).join(', ') === meaning);
    return k ? `kanji:${k.c}` : null;
  });
  await page.click(`#opts [data-k="${wrong.find((k) => k !== right)}"]`);
  await page.waitForTimeout(n < 2 ? 2600 : 2000);
}
check('kanji quiz: three strikes ends it', /Three strikes/.test(await page.locator('#view').innerText()));
check('kanji quiz: missed kanji can be added to reviews', (await page.locator('#addMissed').count()) === 1);
const ksaved = await page.evaluate(async () => (await import('./js/store.js')).get('progress', 'quiz:kanji:N5'));
check('kanji quiz: the run is kept', ksaved?.games === 1, JSON.stringify(ksaved && { best: ksaved.best, games: ksaved.games }));
await page.goto(`${BASE}/#/stats`, { waitUntil: 'load' });
await page.waitForTimeout(1000);
const stats = await page.locator('#view').innerText();
check('Stats lists the quiz best runs', /Quiz best runs/i.test(stats) && /Hiragana/.test(stats) && /N5 kanji/.test(stats));

// ---------------------------------------------------------------- kanji in review
// A kanji card made by an older build: no meaning stored on it, readings run
// together. It must still come up with its English.
await page.evaluate(async () => {
  const s = await import('./js/store.js');
  const { newCard } = await import('./js/srs.js');
  const c = newCard('kanji:日:rec', 'kanji:N5', { word: '日', kanji: '日', kanjiId: 0, lv: 'N5', reading: 'ニチ・ジツ・ひ' });
  await s.put('cards', { ...c, state: 2, S: 3, D: 5, due: Date.now() - 1000, lastReview: Date.now() - 3 * 86400e3, reps: 2 });
});
await page.goto(`${BASE}/#/review/kanji:N5`, { waitUntil: 'load' });
await page.waitForTimeout(1500);
check('a kanji card shows the character', (await page.locator('#face .qz-glyph').innerText()).trim() === '日');
await page.click('#reveal');
await page.waitForTimeout(500);
const face = await page.locator('#face').innerText();
check('…and after reveal, what it means', /\bday\b/i.test(face) && /\bsun\b/i.test(face), face.replace(/\s+/g, ' ').slice(0, 80));
check('…with its readings labelled, not run together', /On'yomi/.test(face) && /Kun'yomi/.test(face));
check('…and the dash markers made readable', !/(^|[^〜])-[ぁ-ん]/.test(face), face.match(/[〜\-][ぁ-ん]+/g)?.join(' ') || '');

// ---------------------------------------------------------------- dialect marking
await page.goto(`${BASE}/#/track/dialects/osaka-home`, { waitUntil: 'load' });
await page.waitForTimeout(1500);
const reg = await page.evaluate(() => {
  const chips = [...document.querySelectorAll('.wchip[data-reg="kansai"]')];
  const amber = getComputedStyle(document.documentElement).getPropertyValue('--reg-kansai').trim();
  const c = chips[0] ? getComputedStyle(chips[0]).color : '';
  return {
    n: chips.length, badges: document.querySelectorAll('.wchip .reg').length,
    sample: chips.slice(0, 8).map((x) => x.dataset.s).join(' '), color: c, amber,
  };
});
check('Osaka phrases are marked as Kansai', reg.n >= 25, `${reg.n} marked: ${reg.sample}`);
check('no badge is stuck after the words', reg.badges === 0, `${reg.badges} badges`);
// The theme decides the shade (a darker amber on a light background), so
// compare with the theme's own variable rather than a fixed colour.
const hexToRgb = (h) => { const n = parseInt(h.replace('#', ''), 16); return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`; };
check('the marked words are drawn in the Kansai colour', reg.amber && reg.color === hexToRgb(reg.amber), `${reg.color} vs ${reg.amber}`);

await page.goto(`${BASE}/#/read/s/n5-white-cat`, { waitUntil: 'load' });
await page.waitForTimeout(1800);
const std = await page.evaluate(() => [...document.querySelectorAll('.wchip[data-reg]')].map((x) => x.dataset.s));
check('a standard Japanese story has nothing marked as dialect', std.length === 0, std.join(' '));

console.log(`\nerrors: ${errs.length ? [...new Set(errs)].join(' | ') : 'none'}`);
console.log(`\n=== quiz & fixes ${fail === 0 && errs.length === 0 ? 'PASS' : `FAIL (${fail})`} ===`);
await browser.close();
