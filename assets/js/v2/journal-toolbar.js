// Archive 04 + аудит D21 / реестр A10: на телефоне одна строка «Список / Календарь», «Фильтры» с числом и «⋯».
// Виды спорта и даты открываются в листе «Фильтры»; активный выбор виден строкой под рядом.
// Move the original controls, rather than creating duplicate interactive nodes.
import {tr,t} from '../i18n.js';

/** @param {Element} toolbar @returns {(() => void)|undefined} */
export function mountJournalToolbarOrder(toolbar) {
  const period=toolbar.querySelector('.jfilt'),sports=toolbar.querySelector('#jsp'),more=toolbar.querySelector('.jhead');
  if(!period||!sports||!more)return;
  const view=document.getElementById('journalView');
  const trigger=period.querySelector('summary');
  const caption=trigger?.textContent?.trim()||'Даты и итоги';
  // «Ещё ⋯» на телефоне — только знак; подпись остаётся для чтения с экрана
  const moreSummary=more.querySelector('summary');
  let moreLabel=null;
  const word=moreSummary?[...moreSummary.childNodes].find(n=>n.nodeType===3&&n.textContent.trim()):null;
  if(word){
    moreLabel=document.createElement('span');moreLabel.className='jmore-label';moreLabel.textContent=word.textContent.trim();
    word.replaceWith(moreLabel,document.createTextNode(' '));
  }
  const active=document.createElement('p');
  active.id='journalActiveFilters';
  active.className='note journal-active-filters';
  active.hidden=true;
  const phone=matchMedia('(max-width:599px)');
  const from=/** @type {HTMLInputElement|null} */(document.getElementById('jf'));
  const to=/** @type {HTMLInputElement|null} */(document.getElementById('jt'));
  const short=(/** @type {string|undefined} */ v)=>v?v.split('-').reverse().slice(0,2).join('.'):'';
  function label(){
    if(!trigger)return;
    if(!phone.matches){
      if(trigger.dataset.filterLabel!=null){trigger.textContent=caption;delete trigger.dataset.filterLabel;}
      active.hidden=true;return;
    }
    const sport=sports.querySelector('[aria-pressed="true"]:not([data-jsp="all"])');
    const dates=!!(from?.value||to?.value), n=(sport?1:0)+(dates?1:0);
    const text=n?t('Фильтры · {0}',n):tr('Фильтры');
    if(trigger.dataset.filterLabel!==text){trigger.textContent=text;trigger.dataset.filterLabel=text;}
    const parts=[sport?.textContent?.trim()||'',dates?`${short(from?.value)||'…'} – ${short(to?.value)||'…'}`:''].filter(Boolean);
    active.textContent=parts.join(' · ');
    active.hidden=!parts.length;
  }
  function layout(){
    // Leave the native disclosure (including the active date input) attached: it is never moved.
    // Only restore focus if a moved control itself lost it.
    const focus=document.activeElement;
    const restore=focus instanceof HTMLElement&&(sports.contains(focus)||more.contains(focus)||!!view?.contains(focus))?focus:null;
    if(phone.matches){
      if(view&&period.previousElementSibling!==view)period.before(view);
      if(period.nextElementSibling!==more)period.after(more);
      // A sport strip moved into the open «Фильтры» sheet stays there until the sheet closes.
      if(sports.parentElement===toolbar&&more.nextElementSibling!==sports)more.after(sports);
      moreLabel?.classList.add('sr');
    }else{
      if(view&&toolbar.previousElementSibling!==view)toolbar.before(view);
      if(sports.parentElement===toolbar&&(sports.nextElementSibling!==more||more.nextElementSibling!==period))period.before(sports,more);
      moreLabel?.classList.remove('sr');
    }
    if(active.parentElement!==toolbar||toolbar.lastElementChild!==active)toolbar.append(active);
    label();
    if(restore?.isConnected&&document.activeElement!==restore)restore.focus({preventScroll:true});
  }
  layout();
  phone.addEventListener('change',layout);
  for(const field of [from,to])field?.addEventListener('change',label);
  addEventListener('hashchange',()=>requestAnimationFrame(label));
  // Даты из адреса ставятся без события change: подпись обновляется вместе с отрисовкой списка,
  // чтобы строка активного фильтра не появлялась позже и не сдвигала прокрутку при возврате из карточки.
  const list=document.getElementById('wk');
  if(list)new MutationObserver(label).observe(list,{childList:true});
  new MutationObserver(label).observe(sports,{subtree:true,attributes:true,attributeFilter:['aria-pressed'],childList:true});
  return layout;
}
