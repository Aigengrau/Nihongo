// content/tracks/*.txt -> tracks/<id>.json, tracks/index.json, register.json
//
// @@ id | title | icon | intro                     a track
// STAGE id | name | after level | note
// @ id | stage | phrases/transform/template | title | blurb
// NOTE …
// - Spanish | English | note | reading              phrases (reading: in beats,
//                                                   made from the spelling)
// COLS key:label | key:label                        transform
// - cell | cell | … | English | note
// SLOT Spanish | English | note || option || option  template
// CUSHION Spanish | English
import fs from 'node:fs';
import path from 'node:path';
import * as dict from '../../app/js/lang/es/dict.js';
import { key, reading } from '../../app/js/lang/es/text.js';
import { CONTENT } from './lib.mjs';

const REGIONS = ['spain', 'mexico', 'colombia', 'argentina'];
const NAME = { spain: 'Spain', mexico: 'Mexico', colombia: 'Colombia', argentina: 'Argentina' };
// Regional words spelled like an everyday one: marking them would colour every
// lorry, apple and key in every text.
const AMBIGUOUS = new Set(['camión', 'manzana', 'bomba', 'pasaje', 'piso', 'departamento', 'habitación', 'pieza', 'cuarto', 'tina', 'llave', 'foco', 'manta',
  'saco', 'medias', 'pluma', 'torta', 'plátano', 'tarta', 'pastel', 'tío', 'pasta', 'lana', 'plata', 'camello', 'listo', 'sale', 'dale', 'vale', 'adiós', 'querido',
  'cruda', 'pelado', 'pitillo', 'manteca', 'ducha', 'grifo', 'armario', 'andén', 'anteojos', 'billete', 'tomar', 'coger', 'nevera', 'señor', 'cómo', 'qué tal',
  'qué onda', 'mande', 'apartamento', 'refrigerador', 'mazorca', 'lentes', 'calcetines', 'cómo andás', 'mozo', 'joda', 'concha', 'acera', 'bus', 'auto', 'chaqueta', 'resaca', 'jugo', 'papa', 'mantequilla', 'ascensor', 'jeans', 'banana', 'chile', 'piscina']);
const ORDER = ['travel', 'spoken', 'regions', 'numbers', 'business', 'media'];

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

export function buildTracks(write) {
  const tracks = readTracks();
  const idx = [];
  const reg = {};
  for (const t of tracks) {
    for (const m of t.modules) {
      if (!t.stages.some((s) => s.id === m.stage)) throw new Error(`${t.id}/${m.id}: no stage ${m.stage}`);
      for (const it of [...(m.kind === 'phrases' ? m.items : []), ...(m.cushions || [])]) if (!it.r && !/[…/]/.test(it.ja) && it.ja.split(' ').length <= 4) it.r = reading(it.ja);
      if (m.kind !== 'transform') continue;
      // Marked forms: the country columns of the comparison tables. A word that
      // three of the four share is simply the word.
      const cols = m.columns.filter((c) => REGIONS.includes(c.key)).map((c) => c.key);
      if (cols.length < 3) continue;
      for (const it of m.items) {
        const said = new Map();
        for (const c of cols) { const k = key(it[c]).replace(/[¿?¡!.]/g, '').replace(/^(vos|tú) /, '').trim(); if (k && k !== '—') said.set(k, [...(said.get(k) || []), c]); }
        for (const [k, t2] of said) {
          if (t2.length * 2 > cols.length || AMBIGUOUS.has(k) || k.length < 3 || k.includes(' ')) continue;
          const form = k;
          const row = reg[k] || (reg[k] = { form, t: [], en: it.en, note: it.note || '', src: `${t.id}/${m.id}` });
          for (const c of t2) if (!row.t.includes(c)) row.t.push(c);
          // Where the others say it differently, that is the useful thing to know.
          if (!row.note) row.note = [...said].filter(([x]) => x !== k).map(([, cs]) => `${cs.map((c) => NAME[c]).join(', ')}: ${String(it[cs[0]]).replace(/[¿?¡!]/g, '')}`).join(' · ');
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
  write('tracks/index.json', idx);
  write('register.json', reg);
  return { tracks: idx.length, items: idx.reduce((a, t) => a + t.items, 0), forms: Object.keys(reg).length };
}
