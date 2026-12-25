// Archive 05: immediate choice in a phone bottom sheet or a centered dialog.
import {esc,plural} from '../core.js';
import {sportOf} from '../session.js';
import {tr} from '../i18n.js';

const id='overviewSportSheet';
const nameOf=id=>tr(id==='all'?'Все виды':sportOf(id).n);
const supported=()=>typeof HTMLDialogElement!=='undefined'&&typeof HTMLDialogElement.prototype.showModal==='function';
const icon=path=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;

export function overviewSportControl(sport,sports) {
  if(sports.length<2)return '';
  if(supported())return `<button type="button" id="overview-sport-button" class="chip pvo-sport-open"
      data-sport="${esc(sport)}" aria-haspopup="dialog" aria-controls="${id}" aria-expanded="false"
      aria-label="${esc(tr('Вид спорта'))}: ${esc(nameOf(sport))}">${icon('M3 5h18M7 12h10m-6 7h2')}<span>${esc(nameOf(sport))}</span>${icon('m6 9 6 6 6-6')}</button>`;
  return `<label class="pvo-sport"><span>${esc(tr('Вид спорта'))}</span><select id="overview-sport">${['all',...sports].map(k=>
    `<option value="${esc(k)}"${k===sport?' selected':''}>${esc(nameOf(k))}</option>`).join('')}</select></label>`;
}

export function overviewSportSheet(root,choose) {
  if(!supported())return ()=>{};
  const dialog=document.createElement('dialog');
  dialog.id=id;
  dialog.className='ds';
  dialog.setAttribute('aria-labelledby','overviewSportHeading');
  dialog.innerHTML=`<div class="pvo-sheet-content">
    <span class="pvo-sheet-grab" aria-hidden="true"></span>
    <div class="pvo-sheet-heading"><h2 id="overviewSportHeading"></h2><button type="button" class="ghost pvo-sheet-cancel">×</button></div>
    <div class="pvo-sheet-options"></div><p class="note pvo-sheet-note"></p></div>`;
  document.body.append(dialog);
  const heading=dialog.querySelector('h2'), cancel=dialog.querySelector('.pvo-sheet-cancel'), options=dialog.querySelector('.pvo-sheet-options');
  const opener=()=>root.querySelector('#overview-sport-button');
  let selected='all', sports=[], counts={}, backdropDown=false;
  const countOf=name=>name==='all'?Object.values(counts).reduce((a,n)=>a+n,0):counts[name]||0;
  function renderOptions() {
    const prior=document.activeElement?.dataset.pvoChoice;
    options.replaceChildren(...['all',...sports].map(name=>{
      const button=document.createElement('button');
      button.type='button';
      button.dataset.pvoChoice=name;
      button.setAttribute('aria-pressed',String(name===selected));
      const label=document.createElement('span');
      label.textContent=nameOf(name);
      const count=document.createElement('small'), n=countOf(name);
      count.textContent=`${n} ${tr(plural(n,'тренировка','тренировки','тренировок'))}`;
      // Имя кнопки — вид спорта, счётчик читается как описание.
      label.id=`pvo-n-${name}`;count.id=`pvo-c-${name}`;
      button.setAttribute('aria-labelledby',label.id);
      button.setAttribute('aria-describedby',count.id);
      button.append(label,count);
      if(name===selected){
        const marker=document.createElement('span');
        marker.setAttribute('aria-hidden','true');
        marker.textContent='✓';
        button.append(marker);
      }
      return button;
    }));
    return [...options.children].find(button=>button.dataset.pvoChoice===prior)||options.querySelector('[aria-pressed=true]');
  }
  function dismiss(restore=true,next=null) {
    if(!dialog.open)return;
    dialog.close();
    opener()?.setAttribute('aria-expanded','false');
    if(next!=null&&next!==selected)choose(next);
    if(restore)opener()?.focus({preventScroll:true});
  }
  root.addEventListener('click',event=>{
    const trigger=event.target.closest('#overview-sport-button');
    if(!trigger||dialog.open||sports.length<2)return;
    backdropDown=false;
    heading.textContent=tr('Вид спорта');
    cancel.setAttribute('aria-label',tr('Отмена'));
    dialog.querySelector('.pvo-sheet-note').textContent=tr('Другие виды появятся здесь после первой записи.');
    const first=renderOptions();
    trigger.setAttribute('aria-expanded','true');
    dialog.showModal();
    first?.focus();
  });
  cancel.addEventListener('click',()=>dismiss());
  options.addEventListener('click',event=>{
    const name=event.target.closest('button')?.dataset.pvoChoice;
    if(name==='all'||sports.includes(name))dismiss(true,name);
  });
  dialog.addEventListener('cancel',event=>{event.preventDefault();dismiss()});
  dialog.addEventListener('pointerdown',event=>{backdropDown=event.target===dialog});
  dialog.addEventListener('click',event=>{
    if(event.target===dialog&&backdropDown)dismiss();
    backdropDown=false;
  });
  dialog.addEventListener('keydown',event=>{
    if(event.key!=='Tab')return;
    const last=options.lastElementChild;
    if(event.shiftKey&&document.activeElement===cancel){
      event.preventDefault();last?.focus();
    }else if(!event.shiftKey&&document.activeElement===last){
      event.preventDefault();cancel.focus();
    }
  });
  window.addEventListener('hashchange',()=>dismiss(false));
  return (sport,ids,recorded={})=>{
    const changed=sport!==selected||ids.join(',')!==sports.join(',')||JSON.stringify(recorded)!==JSON.stringify(counts);
    selected=sport;sports=ids;counts=recorded;
    if(!dialog.open)return;
    if(!opener()){dismiss(false);return}
    opener().setAttribute('aria-expanded','true');
    if(changed)renderOptions()?.focus();
  };
}
