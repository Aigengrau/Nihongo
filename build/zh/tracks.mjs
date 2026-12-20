// content/tracks/*.txt -> tracks/<id>.json, tracks/index.json, register.json
//
// @@ id | title | icon | intro                     a track
// STAGE id | name | after level | note
// @ id | stage | phrases/transform/template | title | blurb
// NOTE …
// - Chinese | English | note                        phrases
// COLS key:label | key:label                        transform
// - cell | cell | … | English | note
// SLOT Chinese | English | note || option || option  template
// CUSHION Chinese | English
import fs from 'node:fs';
import path from 'node:path';
import { hasHan } from '../../app/js/lang/zh/text.js';
import { CONTENT } from './lib.mjs';

const REGIONS = ['north', 'south', 'taiwan', 'net'];
// Regional words spelled like an everyday one: marking them would colour every
// potato and every “also good” in every text.
const AMBIGUOUS = new Set(['饭店', '一点儿', '哪儿', '这儿', '那儿', '聊天儿', '没事儿', '门口儿', '晚安', '我有去过', '算便宜一点', '土豆', '菜', '先生', '小姐', '师傅', '行', '成', '得', '讲', '有', '好', '很', '高', '甜', '盖', '不会', '窝心', '影片', '品质', '水准', '妹妹', '太太', '爱人', '早安', '公共汽车', '出租车', '地铁', '视频', '软件', '信息', '短信', '服务员', '质量', '水平', '菠萝', '西红柿', '普通话', '辛苦了', '公车', '早上', '下午', '晚上', '绿的', '讲话', '外带', '计划']);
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
        const [ja, en, note] = cut(line.slice(2));
        if (!en) bad('a phrase needs its English');
        m.items.push({ ja, en, ...(note ? { note } : {}) });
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
        const [ja, en] = cut(line.slice(8));
        m.cushions.push({ ja, en });
      } else bad('not understood');
    });
  }
  return out.sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
}

/** The separate forms in a cell: “土豆（儿） / 马铃薯” is two. */
const forms = (x) => String(x || '').replace(/[（(].*?[）)]/g, '').split(/[/、，]/).map((y) => y.trim()).filter((y) => hasHan(y));

/** @param {(zh:string)=>{s:string,r:string}[]} read  cuts a sentence, and complains about what it cannot read */
export function buildTracks(write, read) {
  const tracks = readTracks();
  const idx = [];
  const reg = {};
  for (const t of tracks) {
    for (const m of t.modules) {
      if (!t.stages.some((s) => s.id === m.stage)) throw new Error(`${t.id}/${m.id}: no stage ${m.stage}`);
      for (const it of [...(m.kind === 'phrases' ? m.items : []), ...(m.cushions || [])]) read(it.ja);
      if (m.kind !== 'transform') continue;
      for (const it of m.items) {
        for (const c of m.columns) if (hasHan(it[c.key])) read(it[c.key]);
        // Marked forms: the regional columns of the comparison tables, where
        // they say something the standard column does not.
        const std = new Set(forms(it.standard));
        for (const { key: c } of m.columns.filter((x) => REGIONS.includes(x.key))) {
          for (const form of forms(it[c])) {
            if (std.has(form) || AMBIGUOUS.has(form) || [...form].length > 5) continue;
            const row = reg[form] || (reg[form] = { form, t: [], en: it.en, note: it.note || '', src: `${t.id}/${m.id}` });
            if (!row.t.includes(c)) row.t.push(c);
            if (!row.note && std.size) row.note = `Standard: *${[...std].join(' / ')}*`;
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
      from: t.stages[0]?.after || 'HSK1',
    });
  }
  write('tracks/index.json', idx);
  write('register.json', reg);
  return { tracks: idx.length, items: idx.reduce((a, t) => a + t.items, 0), forms: Object.keys(reg).length };
}
