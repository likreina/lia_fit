// Отчёт в PDF: оформленная страница A4 открывается в новом окне и сразу уходит на печать —
// в окне печати выбирается «Сохранить как PDF». Работает без библиотек на телефоне и компьютере.
import {esc} from './core.js';

const CSS = `
@page{size:A4;margin:14mm 14mm 16mm}
*{box-sizing:border-box}
body{margin:0;font:13px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;color:#151816;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.hd{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #84cc16;padding-bottom:10px;margin-bottom:18px}
.brand{font-weight:800;font-size:15px;letter-spacing:-.01em}.brand i{display:inline-block;width:10px;height:10px;border-radius:50%;background:#84cc16;margin-inline-end:6px}
.date{color:#5c635e;font-size:12px}
h1{font-size:26px;line-height:1.15;margin:0 0 4px;letter-spacing:-.02em}
.sub{color:#5c635e;margin:0 0 18px}
.kpis{display:grid;grid-template-columns:repeat(var(--n),1fr);gap:10px;margin-bottom:22px}
.kpi{border:1px solid #e3e7e1;border-radius:12px;padding:12px 14px;background:#f7f9f4}
.kpi span{display:block;color:#5c635e;font-size:11px;text-transform:uppercase;letter-spacing:.05em}
.kpi b{display:block;font-size:22px;margin-top:2px}.kpi small{color:#5c635e}
.up{color:#3f7d0b}.down{color:#b42318}
h2{font-size:15px;margin:22px 0 8px}
table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
th{text-align:start;font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#5c635e;border-bottom:1.5px solid #151816;padding:6px 8px}
td{border-bottom:1px solid #e3e7e1;padding:7px 8px;vertical-align:top}
td.n,th.n{text-align:end;white-space:nowrap}
tr{break-inside:avoid}
td small{display:block;color:#7a817c;font-size:11px}
.notes{margin-top:18px;padding:12px 14px;border-radius:12px;background:#f7f9f4;font-size:12px}
.ft{margin-top:24px;color:#7a817c;font-size:11px;border-top:1px solid #e3e7e1;padding-top:8px}
.bar{display:inline-block;height:6px;border-radius:3px;background:#84cc16;vertical-align:middle;margin-inline-start:6px}
@media screen{body{max-width:820px;margin:24px auto;padding:0 20px}}
`;

// kpis: [[подпись, значение, пояснение, класс]], tables: [{h, cols:[[заголовок, 'n'?]], rows:[[html…]]}]
export function reportHTML({title, sub, kpis = [], tables = [], notes = '', lang = 'ru', brand = 'STREBIVO', dateTxt = '', footer = 'носит информационный характер и не заменяет врача и тренера.'}) {
  return `<!doctype html><html lang="${esc(lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${CSS}</style></head><body>
<div class="hd"><span class="brand"><i></i>${esc(brand)}</span><span class="date">${esc(dateTxt)}</span></div>
<h1>${esc(title)}</h1>${sub ? `<p class="sub">${esc(sub)}</p>` : ''}
${kpis.length ? `<div class="kpis" style="--n:${kpis.length}">${kpis.map(([l, v, s, c]) => `<div class="kpi"><span>${esc(l)}</span><b class="${c || ''}">${esc(v)}</b>${s ? `<small>${esc(s)}</small>` : ''}</div>`).join('')}</div>` : ''}
${tables.map(t => `${t.h ? `<h2>${esc(t.h)}</h2>` : ''}<table><thead><tr>${t.cols.map(([h, n]) => `<th class="${n || ''}">${esc(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r => `<tr>${r.map((c, i) => `<td class="${t.cols[i][1] || ''}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`).join('')}
${notes ? `<div class="notes">${notes}</div>` : ''}
<p class="ft">${esc(brand)} ${esc(footer)}</p>
</body></html>`;
}

export function printReport(opts) {
  const html = reportHTML(opts);
  const w = window.open('', '_blank');
  if (!w) { // окно заблокировано — печатаем через скрытый фрейм
    const f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;width:0;height:0;border:0;opacity:0';
    document.body.appendChild(f);
    f.contentDocument.open(); f.contentDocument.write(html); f.contentDocument.close();
    setTimeout(() => { f.contentWindow.print(); setTimeout(() => f.remove(), 2000); }, 300);
    return;
  }
  w.document.open(); w.document.write(html); w.document.close();
  setTimeout(() => { try { w.focus(); w.print(); } catch (e) { /* окно уже закрыто */ } }, 400);
}
