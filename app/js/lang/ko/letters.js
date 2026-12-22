// The card of one piece of Hangul: a letter, a block, a closing consonant, or
// what happens where two blocks meet.
import { split } from './text.js';
const KO = 'lang="ko"';

export function letterSheet(c, esc) {
  const rule = c.kind === 'rule';
  const parts = c.kind === 'block' ? split(c.iso).filter(Boolean) : [];
  return `
    <div class="center">
      <div class="letter-big" ${KO}>${esc(c.iso)}</div>
      <div style="font-size:19px;font-weight:650">${rule ? `said <span ${KO}>${esc(c.r)}</span>` : esc(c.r)}</div>
      ${parts.length ? `<p class="muted" style="margin-top:4px" ${KO}>${parts.map(esc).join(' + ')}</p>` : ''}
      ${c.how ? `<p class="muted" style="margin-top:4px">${esc(c.how)}</p>` : ''}
    </div>
    ${c.note ? `<p class="small" style="margin-top:12px;color:var(--indigo)">${esc(c.note)}</p>` : ''}
    ${c.x?.length ? `<h3 class="section-title">In a word</h3><div class="list">
      ${c.x.map(([w, r, en]) => `<button class="wrow" data-word="${esc(w)}"><span class="wrow-main">
        <span class="wrow-jp" ${KO}>${esc(w)}</span>
        <span class="wrow-en">${esc(r)} — ${esc(en)}</span></span></button>`).join('')}
    </div>` : ''}`;
}
