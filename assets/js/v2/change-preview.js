import {dShort, esc, gymName} from '../core.js';
import {tr} from '../i18n.js';

function renderRows(rows) {
  const columns=['Дата','Зал','Подходы','Вес'].map((label,i)=>
    `<th${i>=2?' class="n"':''}>${esc(tr(label))}</th>`).join('');
  const body=rows.map(row=>`<tr><td class="d">${esc(dShort(row.date))}</td><td>${esc(gymName(row.gym))}</td><td class="n">${esc(row.sets)}</td><td class="n">${esc(row.weight)}</td></tr>`).join('');
  return `<table><thead><tr>${columns}</tr></thead><tbody>${body}</tbody></table>`;
}

// Shell owns opening, history and focus restoration; the view owns the apply button.
export function createChangePreview({root,setHTML,openOverlay,dismissOverlay}) {
  const find=id=>root.querySelector('#'+id);
  return function openPreview(preview,onApply) {
    const overlay=find('fixv'), apply=find('fixok');
    find('fixt').textContent=preview.title;
    find('fixe').textContent=preview.effect;
    setHTML(find('fixl'),preview.html||renderRows(preview.rows));
    apply.textContent=tr(preview.ok||'Применить');
    apply.onclick=async()=>{
      if(apply.disabled)return;
      apply.disabled=true;
      try {
        if(await onApply()!==false)dismissOverlay(overlay);
      } finally {
        apply.disabled=false;
      }
    };
    openOverlay(overlay);
    setTimeout(()=>find('fixno').focus({preventScroll:true}),0);
  };
}
