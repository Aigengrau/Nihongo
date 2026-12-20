// The card of one Spanish sound: what is written, what is heard, and where it
// turns up.
const ES = 'lang="es"';

export function letterSheet(c, esc) {
  return `
    <div class="center">
      <div class="letter-big" ${ES}>${esc(c.iso)}</div>
      <div style="font-size:19px;font-weight:650">${esc(c.r)}</div>
      <p class="muted" style="margin-top:4px">${esc(c.how)}</p>
    </div>
    ${c.note ? `<p class="small" style="margin-top:12px;color:var(--indigo)">${esc(c.note)}</p>` : ''}
    ${c.x?.length ? `<h3 class="section-title">In a word</h3><div class="list">
      ${c.x.map(([w, r, en]) => `<button class="wrow" data-word="${esc(w)}"><span class="wrow-main">
        <span class="wrow-jp" ${ES}>${esc(w)}</span>
        <span class="wrow-en">${esc(r)} — ${esc(en)}</span></span></button>`).join('')}
    </div>` : ''}`;
}
