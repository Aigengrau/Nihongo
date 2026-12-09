// "Beyond the JLPT" tracks and the register index built from them.
//
// Lives apart from build-data.mjs so authored content can be rebuilt on its
// own — `npm run build:tracks` — without the 150 MB corpus download that the
// word, kanji and grammar data need.
import fs from 'node:fs';
import path from 'node:path';

/**
 * Forms that are also ordinary standard Japanese. The tables list them because
 * they are part of a dialect's system, but badging them in running text marks
 * perfectly standard sentences as dialect: や is the particle "and", し lists
 * reasons, ええ is "yes", とる is 取る, こわい is "scary", 投げる is "throw",
 * えらい is "great", じゃ is では. Matching is per token, with no way to tell
 * the two apart, so these are never marked.
 */
export const AMBIGUOUS = new Set([
  'や', 'し', 'ええ', 'とる', 'てる', 'じゃ', 'こん', 'せん', 'ん', 'お金ない',
  'こわい', '投げる', 'えらい', 'いかん', 'あんな', 'うち', '自分', 'なおす', 'おる',
  // Kansai advice forms that standard casual speech also contracts to: やめときます.
  'やめとき', '持っとき',
]);

/**
 * @param {string} ROOT repository root
 * @param {(rel:string, obj:any) => void} write writes app/data/<rel>
 * @returns {{tracks:number, items:number, forms:number, counts:object}}
 */
export function buildTracks(ROOT, write) {
  const dir = path.join(ROOT, 'build', 'content', 'tracks');
  if (!fs.existsSync(dir)) return null;
  const trackFiles = fs.readdirSync(dir).filter((x) => x.endsWith('.json'));
  const tracks = trackFiles.map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));

  const idx = [];
  for (const t of tracks) {
    write(`tracks/${t.id}.json`, t);
    idx.push({
      id: t.id, title: t.title, icon: t.icon,
      blurb: (t.intro || '').split(/(?<=\.)\s/)[0],
      modules: (t.modules || []).length,
      items: (t.modules || []).reduce((a, m) => a + (m.items?.length || 0) + (m.slots?.length || 0), 0),
      from: (t.stages || [])[0]?.after || 'N5',
    });
  }
  const order = ['travel', 'casual', 'expressive', 'dialects', 'business', 'academic'];
  idx.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  write('tracks/index.json', idx);

  // Register index: which forms are casual, which are dialect. Built from the
  // track content so it stays in step with it, and consulted at runtime to
  // mark those forms wherever they appear in text.
  //
  // Tagging is per MODULE, not per column name: `n` means the Kansai 〜ん
  // negative in one table and "number" in the counter tables, so a global
  // key map tagged 1, 2, 3 as Kansai.
  const reg = {};
  const SENTENCE = /[。、？！?!]/;
  // Forms that appear as a BASELINE anywhere (the standard / polite / full
  // column) are not marked forms, whatever else they turn up next to. Without
  // this, です picked up a Kansai tag from one table and every polite sentence
  // in the app would have been badged as dialect.
  const baseline = new Set();
  const parts = (form) => String(form).split(/[・、／/]/).map((p) => p.replace(/^[〜~]/, '').trim()).filter(Boolean);

  const tag = (forms, kind, meta) => {
    for (const k of forms) {
      // Words and short forms only. Whole sentences cannot be marked inline.
      if (k.length > 7 || SENTENCE.test(k)) continue;
      if (!/[぀-ヿ一-鿿]/.test(k)) continue;   // must be Japanese
      if (baseline.has(k) || AMBIGUOUS.has(k)) continue;
      const row = reg[k] || (reg[k] = { t: [], en: '', note: '', src: '' });
      if (!row.t.includes(kind)) row.t.push(kind);
      if (!row.en && meta.en) row.en = meta.en;
      if (!row.note && meta.note) row.note = meta.note;
      if (!row.src) row.src = meta.src;
    }
  };

  // Column keys that name a specific region, wherever they appear.
  const REGION = {
    kansai: 'kansai', hen: 'kansai', tohoku: 'tohoku', hakata: 'hakata',
    kyushu: 'hakata', nagoya: 'nagoya', hiroshima: 'hiroshima', okinawa: 'okinawa',
  };
  // Which tracks contribute, and what their non-baseline columns mean.
  const TRACK_TAG = { dialects: 'kansai', casual: 'casual' };
  // Columns that describe a row rather than holding a Japanese form.
  const META_COLS = new Set(['region', 'where', 'meaning', 'area']);
  // Japanese region name -> tag slug.
  const REGION_NAMES = [
    [/関西|大阪|京都|近畿/, 'kansai'], [/東北/, 'tohoku'], [/北海道/, 'hokkaido'],
    [/博多|福岡|九州/, 'hakata'], [/名古屋|岐阜|東海/, 'nagoya'],
    [/広島|岡山|山口|中国/, 'hiroshima'], [/沖縄/, 'okinawa'],
  ];
  const regionTag = (v) => {
    if (!v) return null;
    for (const [re, slug] of REGION_NAMES) if (re.test(String(v))) return slug;
    return null;
  };

  for (const t of tracks) {
    for (const m of t.modules || []) {
      if (m.kind !== 'transform') continue;
      const first = (m.columns || [])[0];
      if (first) for (const it of m.items || []) if (it[first.key]) parts(it[first.key]).forEach((p) => baseline.add(p));
    }
  }

  for (const t of tracks) {
    const fallback = TRACK_TAG[t.id];
    for (const m of t.modules || []) {
      const src = `${t.id}/${m.id}`;
      // Phrase lists are deliberately NOT tagged: they hold example sentences
      // and ordinary nouns (先輩, 上司), and tagging those marked perfectly
      // standard words as casual. Only the comparison tables, where one
      // column is explicitly the marked form, are trustworthy here.
      if (m.kind !== 'transform') continue;
      const cols = m.columns || [];
      // A "region"/"where" column names where each row's form comes from.
      // Its values are place names (東北, 千葉) and must never be tagged as
      // dialect forms themselves — they say which tag the row's forms get.
      const meta = cols.find((c) => META_COLS.has(c.key));
      const forms = cols.filter((c) => !META_COLS.has(c.key));
      // With a region column every row is already "form + where it's from",
      // so there is no baseline to skip. Otherwise the first column is the
      // standard form being converted FROM.
      const marked = meta ? forms : forms.slice(1);
      for (const c of marked) {
        for (const it of m.items || []) {
          const kind = (meta && regionTag(it[meta.key]))
            || REGION[c.key]
            || (c.key === 'casual' || c.key === 'short' ? 'casual' : fallback);
          if (!kind || !it[c.key] || it[c.key] === '—') continue;
          // `also` lists extra spellings the tokenizer may produce — けったい
          // for a row that reads けったいな — marked but not displayed.
          const extra = c === marked[0] && Array.isArray(it.also) ? it.also : [];
          tag([...parts(it[c.key]), ...extra], kind, { en: it.en, note: it.note || m.note, src });
        }
      }
    }
  }
  write('register.json', reg);
  const counts = {};
  for (const r of Object.values(reg)) for (const k of r.t) counts[k] = (counts[k] || 0) + 1;
  return {
    tracks: idx.length,
    items: idx.reduce((a, t) => a + t.items, 0),
    forms: Object.keys(reg).length,
    counts,
  };
}
