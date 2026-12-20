// content/tracks/*.txt -> tracks/<id>.json, tracks/index.json, register.json
//
// @@ id | title | icon | intro                     a track
// STAGE id | name | after level | note
// @ id | stage | phrases/transform/template | title | blurb
// NOTE …
// - Arabic | English | note | reading               phrases (reading: made from
//                                                   the vowels unless given)
// COLS key:label | key:label                        transform
// - cell | cell | … | English | note
// SLOT Arabic | English | note || option || option  template
// CUSHION Arabic | English | reading
import fs from 'node:fs';
import path from 'node:path';
import * as dict from '../../app/js/lang/ar/dict.js';
import { strip, key } from '../../app/js/lang/ar/text.js';
import { CONTENT } from './lib.mjs';

const DIALECTS = ['egyptian', 'levantine', 'gulf', 'maghrebi'];
// Dialect words spelled like an everyday standard one: marking them would colour
// “men”, “six” and “in it” in every newspaper.
const AMBIGUOUS = new Set(['رجال', 'ست', 'فيه', 'الحين', 'بكم', 'عربية', 'حرمة', 'العفو', 'تكرم', 'كذا', 'زادة', 'مرا', 'شي', 'حقي', 'كاين', 'مشكور',
  'لو سمحت', 'أهلا وسهلا', 'ياهل', 'بدي', 'تما', 'بركا', 'مال', 'حق', 'عم', 'راح', 'قاعد', 'هاي', 'زين', 'أبي', 'في', 'تاع', 'عمل معروف', 'بلا جميل', 'غير', 'بجد']);
// Phrases are marked only where they are set ones; elsewhere a cell of several
// words is an example sentence.
const EXAMPLES = new Set(['hello']);
const ORDER = ['travel', 'spoken', 'dialects', 'numbers', 'business', 'media'];

export function readTracks() {
  const dir = path.join(CONTENT, 'tracks');
  const out = [];
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.txt')).sort()) {
    let t = null; let m = null;
    fs.readFileSync(path.join(dir, f), 'utf8').normalize('NFC').split(/\r?\n/).forEach((raw, n) => {
      const line = raw.trim().replace(/(?:\s*\|)+$/, '');
      if (!line || line.startsWith('#')) return;
      const bad = (why) => { throw new Error(`${f}:${n + 1} ${why}: ${line}`); };
      const cut = (s) => s.split(' | ').map((x) => x.trim());
      if (line.startsWith('@@ ')) {
        const [id, title, icon, intro] = cut(line.slice(3));
        if (!intro) bad('a track needs four parts');
        t = { id, title, icon, intro, stages: [], modules: [] }; out.push(t);
      } else if (line.startsWith('STAGE ')) {
        const [id, name, after, note] = cut(line.slice(6));
        t.stages.push({ id, name, after, note });
      } else if (line.startsWith('@ ')) {
        const [id, stage, kind, title, blurb] = cut(line.slice(2));
        if (!blurb || !['phrases', 'transform', 'template'].includes(kind)) bad('a module needs five parts');
        m = { id, stage, kind, title, blurb };
        if (kind === 'template') { m.slots = []; m.cushions = []; } else m.items = [];
        t.modules.push(m);
      } else if (line.startsWith('NOTE ')) m.note = line.slice(5);
      else if (line.startsWith('COLS ')) m.columns = cut(line.slice(5)).map((c) => { const at = c.indexOf(':'); return { key: c.slice(0, at), label: c.slice(at + 1) }; });
      else if (line.startsWith('- ') && m.kind === 'phrases') {
        const [ja, en, note, r] = cut(line.slice(2));
        if (!en) bad('a phrase needs its English');
        m.items.push({ ja, ...(r ? { r } : {}), en, ...(note ? { note } : {}) });
      } else if (line.startsWith('- ') && m.kind === 'transform') {
        const c = cut(line.slice(2));
        if (c.length < m.columns.length + 1) bad('too few cells');
        const it = {};
        m.columns.forEach((col, i) => { it[col.key] = c[i] || '—'; });
        it.en = c[m.columns.length];
        if (c[m.columns.length + 1]) it.note = c[m.columns.length + 1];
        m.items.push(it);
      } else if (line.startsWith('SLOT ')) {
        const [head, ...options] = line.slice(5).split(' || ').map((x) => x.trim());
        const [slot, en, note] = cut(head);
        m.slots.push({ slot, en, options, ...(note ? { note } : {}) });
      } else if (line.startsWith('CUSHION ')) {
        const [ja, en, r] = cut(line.slice(8));
        m.cushions.push({ ja, ...(r ? { r } : {}), en });
      } else bad('not understood');
    });
  }
  return out.sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
}

export function buildTracks(write, { translit }) {
  const tracks = readTracks();
  const idx = [];
  const reg = {};
  for (const t of tracks) {
    for (const m of t.modules) {
      if (!t.stages.some((s) => s.id === m.stage)) throw new Error(`${t.id}/${m.id}: no stage ${m.stage}`);
      for (const it of [...(m.kind === 'phrases' ? m.items : []), ...(m.cushions || [])]) if (!it.r) it.r = translit(it.ja);
      if (m.kind !== 'transform') continue;
      // Marked forms: the dialect columns of the comparison tables.
      for (const col of m.columns.filter((c) => DIALECTS.includes(c.key))) {
        for (const it of m.items) {
          for (const cell of String(it[col.key]).split(/\s*[·/]\s*/)) {
            const form = cell.replace(/[؟!]$/, '');           // إِزَّيَّك؟ is marked as إزّيّك
            if (!form || form === '—' || /[؟!.،ـ]/.test(form)) continue;
            const k = strip(form);
            if (k.includes(' ') && !EXAMPLES.has(m.id)) continue;
            if (AMBIGUOUS.has(k) || k === strip(it[m.columns[0].key])) continue;
            // Spelled like an everyday standard word, it cannot be marked: كيف.
            if (dict.lookupExact(k).some((e) => e.common && !e.senses[0].misc.length) || k.length < 2) continue;
            const row = reg[k] || (reg[k] = { form, t: [], en: it.en, note: it.note || '', src: `${t.id}/${m.id}` });
            if (!row.t.includes(col.key)) row.t.push(col.key);
            // إيه is “what?” in Cairo and “yes” in Kuwait: say which is which.
            const said = row.said || (row.said = []);
            const same = said.find((x) => x.en === it.en);
            if (same) { if (!same.t.includes(col.key)) same.t.push(col.key); } else said.push({ en: it.en, t: [col.key] });
          }
        }
      }
    }
    write(`tracks/${t.id}.json`, t);
    idx.push({
      id: t.id, title: t.title, icon: t.icon,
      blurb: t.intro.split(/(?<=\.)\s/)[0],
      modules: t.modules.length,
      items: t.modules.reduce((a, m) => a + (m.items?.length || 0) + (m.slots?.length || 0), 0),
      from: t.stages[0]?.after || 'A1',
    });
  }
  const NAME = { egyptian: 'Egypt', levantine: 'Levant', gulf: 'Gulf', maghrebi: 'Maghreb' };
  for (const row of Object.values(reg)) {
    if (row.said.length > 1) row.en = row.said.map((x) => `${x.en} (${x.t.map((d) => NAME[d]).join(', ')})`).join('; ');
    delete row.said;
  }
  write('tracks/index.json', idx);
  write('register.json', reg);
  return { tracks: idx.length, items: idx.reduce((a, t) => a + t.items, 0), forms: Object.keys(reg).length };
}
export { key };
