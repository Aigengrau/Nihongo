// The card of one Arabic letter: what it is called, what it sounds like, and
// the shape it takes at each place in a word.
const AR = 'lang="ar" dir="rtl"';

export function letterSheet(c, esc) {
  const shapes = c.forms
    ? `<div class="letter-forms" dir="rtl">
        ${[['Alone', c.forms[0]], ['Start', c.forms[1]], ['Middle', c.forms[2]], ['End', c.forms[3]]].map(([n, f]) => `
          <div><span class="letter-form" ${AR}>${esc(f)}</span><span class="small faint" dir="ltr">${n}</span></div>`).join('')}
      </div>` : '';
  return `
    <div class="center">
      <div class="letter-big" ${AR}>${esc(c.iso)}</div>
      <div style="font-size:19px;font-weight:650">${esc(c.name)} <span class="muted" ${AR}>${esc(c.nameAr || '')}</span></div>
      <p class="muted" style="margin-top:4px">${esc(c.how)}</p>
    </div>
    ${shapes}
    ${c.note ? `<p class="small" style="margin-top:12px;color:var(--indigo)">${esc(c.note)}</p>` : ''}
    ${c.x?.length ? `<h3 class="section-title">In a word</h3><div class="list">
      ${c.x.map(([w, r, en]) => `<button class="wrow" data-word="${esc(w)}"><span class="wrow-main">
        <span class="wrow-jp" ${AR}>${esc(w)}</span>
        <span class="wrow-en">${esc(r)} — ${esc(en)}</span></span></button>`).join('')}
    </div>` : ''}`;
}
