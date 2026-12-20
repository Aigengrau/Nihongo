// The card of one sound: how it is made, its four tones, and where it turns up.
const ZH = 'lang="zh-Hans"';

export function letterSheet(c, esc) {
  return `
    <div class="center">
      <div class="letter-big pinyin">${esc(c.iso)}</div>
      <div style="font-size:18px;font-weight:650">${esc(c.r)}</div>
      <p class="muted" style="margin-top:4px">${esc(c.how)}</p>
    </div>
    ${c.tones?.length ? `<div class="row" style="gap:6px;margin-top:12px">
      ${c.tones.map(([py, han]) => `<button class="btn btn-block pinyin" data-syl="${esc(py)}" data-han="${esc(han)}">${esc(py)}</button>`).join('')}</div>` : ''}
    ${c.note ? `<p class="small" style="margin-top:12px;color:var(--indigo)">${esc(c.note)}</p>` : ''}
    ${c.x?.length ? `<h3 class="section-title">In a word</h3><div class="list">
      ${c.x.map(([w, r, en]) => `<button class="wrow" data-word="${esc(w)}"><span class="wrow-main">
        <span class="wrow-jp" ${ZH}>${esc(w)}</span>
        <span class="wrow-en">${esc(r)} — ${esc(en)}</span></span></button>`).join('')}
    </div>` : ''}`;
}
