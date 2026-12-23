import {esc} from '../core.js';
import {locale} from '../i18n.js';

const labels={
  ru:{add:'Добавить',empty:'Пока ничего не добавлено',hint:'Добавь то, что принимаешь, и отмечай приём на экране «Сегодня».',privateList:'Список — для себя. Мы не советуем дозировки.'},
  en:{add:'Add',empty:'No supplements',hint:'List what you already take.',privateList:'This list is for you. We do not recommend doses.'},
  de:{add:'Hinzufügen',empty:'Keine Präparate',hint:'Notiere, was du bereits einnimmst.',privateList:'Diese Liste ist für dich. Wir empfehlen keine Dosierungen.'},
};
const copy=()=>labels[locale().slice(0,2)]||labels.ru;
export function supplementEmptyHTML(){
  const {add,empty,hint}=copy();
  return `<div class="ux-supp-empty"><span class="ux-supp-plus" aria-hidden="true">+</span><h4>${esc(empty)}</h4><p class="note">${esc(hint)}</p><button type="button" class="primary" data-supp-add>${esc(add)}</button></div>`;
}

// Only moves the existing inputs into a native accessible dialog; it owns no data.
export function bindSupplementEntry(tab,fill){
  const doc=tab.ownerDocument,form=tab.querySelector('#sp_form'),cancel=form.querySelector('#sp_cancel');
  const dialog=doc.createElement('dialog');
  dialog.id='sp_editor';dialog.className='ds';dialog.setAttribute('aria-labelledby','sp_ft');
  doc.body.append(dialog);dialog.append(form);
  const fields=doc.createElement('div'),footer=cancel.closest('.acts');
  fields.className='ux-supp-fields';
  const controls=[...form.children].filter(el=>el!==footer&&el.id!=='sp_ft');
  footer.before(fields);fields.append(...controls);
  const add=doc.createElement('button');add.type='button';add.className='ghost';add.dataset.suppAdd='header';add.textContent=copy().add;
  add.setAttribute('aria-haspopup','dialog');tab.querySelector('.mhead').append(add);
  const note=doc.createElement('p');note.className='note ux-supp-boundary';note.textContent=copy().privateList;
  tab.querySelector('#sp_list').after(note);
  tab.querySelector('.spgrid').classList.add('ux-supp-today');
  let opener=null;
  const open=(item,trigger)=>{
    if(dialog.open)return;
    opener=trigger;fill(item);dialog.showModal();fields.scrollTop=0;form.querySelector('#sp_n').focus({preventScroll:true});
  };
  tab.addEventListener('click',event=>{
    const trigger=event.target.closest('[data-supp-add]');
    if(trigger)open(null,trigger);
  });
  // The common shell leaves Enter to the native datalist. Never treat it as Save here.
  form.addEventListener('keydown',event=>{
    if(event.key==='Enter'&&!event.isComposing&&event.target.matches('input'))event.preventDefault();
  });
  cancel.hidden=false;
  cancel.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{
    const focusTo=opener?.isConnected?opener:add;
    opener=null;fill(null);focusTo.focus({preventScroll:true});
  });
  return {open,close:()=>dialog.close(),focusAdd:()=>add.focus({preventScroll:true})};
}
