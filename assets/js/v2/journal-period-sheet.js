// Archive 04 mobile period sheet. Keep the actual date controls, filtering,
// summary and its original result location; this module never changes a route.
import {tr} from '../i18n.js';

/** @param {Element} toolbar */
export function mountJournalPeriodSheet(toolbar) {
  if(typeof HTMLDialogElement==='undefined'||typeof HTMLDialogElement.prototype.showModal!=='function')return;
  const period=toolbar.querySelector('.jfilt'), trigger=period?.querySelector('summary'), panel=period?.querySelector('.jsumbox');
  const output=document.querySelector('#jsumout');
  if(!(period instanceof HTMLDetailsElement&&trigger instanceof HTMLElement&&panel instanceof HTMLElement&&output instanceof HTMLElement))return;
  const phone=matchMedia('(max-width:599px)');
  const entry=location.hash;
  const [entryTab,entryQuery]=entry.slice(1).split('?');
  const entryParams=new URLSearchParams(entryQuery);
  // Explicit Calendar links use their date range as state, not as a request
  // to open filters in front of the selected calendar day.
  let initialRange=phone.matches&&entryTab==='journal'&&entryParams.get('view')!=='calendar'&&
    !entryParams.has('workout')&&!entryParams.has('form')&&(entryParams.has('startDate')||entryParams.has('endDate'));
  const sheet=document.createElement('dialog');
  sheet.id='journalPeriodSheet';
  sheet.className='ds';
  sheet.setAttribute('aria-labelledby','journalPeriodTitle');
  sheet.innerHTML=`<div class="journal-period-content">
    <span class="journal-period-grab" aria-hidden="true"></span>
    <div class="journal-period-heading"><h2 id="journalPeriodTitle" tabindex="-1"></h2>
    <button type="button" class="journal-period-close ghost"></button></div>
    <div class="journal-period-controls"></div>
  </div>`;
  document.body.append(sheet);
  const title=sheet.querySelector('h2'), controls=sheet.querySelector('.journal-period-controls');
  const closeButton=sheet.querySelector('.journal-period-close');
  let backdrop=false;

  function close(focus=true){
    if(!sheet.open)return;
    sheet.close();
    period.append(panel);
    trigger.setAttribute('aria-expanded','false');
    if(focus&&trigger.getClientRects().length)trigger.focus({preventScroll:true});
  }
  /** @param {HTMLElement} [focus] */
  function open(focus){
    if(sheet.open||!phone.matches||!trigger.getClientRects().length)return;
    title.textContent=tr('Период и сводка');
    closeButton.textContent='×';
    closeButton.setAttribute('aria-label',tr('Закрыть'));
    period.open=false;
    controls.append(panel);
    trigger.setAttribute('aria-expanded','true');
    sheet.showModal();
    (focus||title).focus({preventScroll:true});
  }
  function responsive(){
    const active=document.activeElement;
    const field=active instanceof HTMLElement&&panel.contains(active)?active:undefined;
    if(phone.matches){
      period.dataset.periodSheet='';
      trigger.setAttribute('aria-haspopup','dialog');
      trigger.setAttribute('aria-controls',sheet.id);
      if(period.open&&trigger.getClientRects().length)open(field);
      else {
        period.open=false;
        trigger.setAttribute('aria-expanded',String(sheet.open));
      }
      return;
    }
    if(sheet.open){
      close(false);
      period.open=true;
      (field||trigger).focus({preventScroll:true});
    }
    delete period.dataset.periodSheet;
    for(const attr of ['aria-haspopup','aria-controls','aria-expanded'])trigger.removeAttribute(attr);
  }
  trigger.addEventListener('click',event=>{
    if(!phone.matches)return;
    event.preventDefault();
    initialRange=false;
    open();
  });
  closeButton.addEventListener('click',()=>close());
  sheet.addEventListener('cancel',event=>{event.preventDefault();close()});
  sheet.addEventListener('pointerdown',event=>{backdrop=event.target===sheet});
  sheet.addEventListener('click',event=>{
    if(event.target===sheet&&backdrop){close();backdrop=false;return;}
    backdrop=false;
    // A successful original handler has already drawn the real report.
    if(!event.target.closest('#jsum'))return;
    const region=output.querySelector('.jres h3');
    if(!(region instanceof HTMLElement))return;
    close(false);
    region.tabIndex=-1;
    region.focus();
  });
  sheet.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!event.isComposing){
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if(event.key!=='Tab')return;
    const last=controls.querySelector('#jr');
    if(event.shiftKey&&(document.activeElement===title||document.activeElement===closeButton)){
      event.preventDefault();last?.focus();
    }else if(!event.shiftKey&&document.activeElement===last){
      event.preventDefault();closeButton.focus();
    }
  });
  output.addEventListener('click',event=>{
    if(phone.matches&&event.target.closest('[data-jsumx]'))trigger.focus({preventScroll:true});
  });
  period.addEventListener('toggle',()=>{
    if(!phone.matches||!period.open)return;
    period.open=false;
    if(!initialRange)return;
    initialRange=false;
    // Preserve the old initial deep-link affordance, not a new modal when
    // history returns to a workout's list row or when another route is active.
    const reveal=()=>{if(location.hash===entry)open()};
    const splash=document.querySelector('#splash');
    if(!splash?.parentNode){reveal();return;}
    const observer=new MutationObserver(()=>{
      if(splash.isConnected)return;
      observer.disconnect();
      reveal();
    });
    observer.observe(splash.parentNode,{childList:true});
  });
  phone.addEventListener('change',responsive);
  addEventListener('hashchange',()=>{
    const [tab,query]=location.hash.slice(1).split('?'),params=new URLSearchParams(query);
    if(tab!=='journal'||params.has('workout')||params.has('form'))close(false);
  });
  responsive();
}
