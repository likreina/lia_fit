// «Попап · Период журнала»: шторка на телефоне, окно на широком экране. Keep the actual date controls, filtering,
// summary and its original result location; this module never changes a route.
import {getLang,tr} from '../i18n.js';

/** @param {Element} toolbar */
export function mountJournalPeriodSheet(toolbar) {
  const period=toolbar.querySelector('.jfilt'), trigger=period?.querySelector('summary'), panel=period?.querySelector('.jsumbox');
  const output=document.querySelector('#jsumout');
  if(!(period instanceof HTMLDetailsElement&&trigger instanceof HTMLElement&&panel instanceof HTMLElement&&output instanceof HTMLElement))return;
  // The generated report keeps its legacy #jsh. Give the existing controls
  // title its own target before either region can be announced, even when
  // the sheet is unavailable and the native details remains in use.
  const filterHeading=panel.querySelector('h3[id="jsh"]');
  if(filterHeading&&panel.getAttribute('aria-labelledby')===filterHeading.id){
    filterHeading.id='journalPeriodFilterTitle';
    panel.setAttribute('aria-labelledby',filterHeading.id);
  }
  if(typeof HTMLDialogElement==='undefined'||typeof HTMLDialogElement.prototype.showModal!=='function')return;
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
  let backdrop=false,saved=['',''];
  // «Показать» закрывает лист с выбранным периодом, «Отмена» возвращает прежний.
  panel.querySelector('#jpshow')?.addEventListener('click',()=>close());
  panel.querySelector('#jpcancel')?.addEventListener('click',()=>{
    const from=panel.querySelector('#jf'),to=panel.querySelector('#jt');
    if(from.value!==saved[0]||to.value!==saved[1]){from.value=saved[0];to.value=saved[1];from.dispatchEvent(new Event('change'))}
    close();
  });
  function close(focus=true){
    if(!sheet.open)return;
    sheet.close();
    period.append(panel);
    trigger.setAttribute('aria-expanded','false');
    if(focus&&trigger.getClientRects().length)trigger.focus({preventScroll:true});
  }
  function open(){
    if(sheet.open||!trigger.getClientRects().length)return;
    title.textContent=getLang()==='ru'?'Период журнала':tr('Фильтры');
    saved=[document.querySelector('#jf').value,document.querySelector('#jt').value];
    closeButton.textContent='×';
    closeButton.setAttribute('aria-label',tr('Закрыть'));
    period.open=false;
    controls.append(panel);
    trigger.setAttribute('aria-expanded','true');
    sheet.showModal();
    title.focus({preventScroll:true});
  }
  period.dataset.periodSheet='';
  trigger.setAttribute('aria-haspopup','dialog');
  trigger.setAttribute('aria-controls',sheet.id);
  trigger.setAttribute('aria-expanded','false');
  trigger.addEventListener('click',event=>{event.preventDefault();open()});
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
    if(event.target.closest('[data-jsumx]'))trigger.focus({preventScroll:true});
  });
  // Маршрутизатор может «раскрыть» details при восстановлении периода: окно открывает только человек.
  period.addEventListener('toggle',()=>{period.open=false});
  addEventListener('hashchange',()=>{
    const [tab,query]=location.hash.slice(1).split('?'),params=new URLSearchParams(query);
    if(tab!=='journal'||params.has('workout')||params.has('form'))close(false);
  });
  period.open=false;
}
