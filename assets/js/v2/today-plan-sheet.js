import {plural} from '../core.js';
// Today preview uses the same plan and start action as the existing program card.
import {locale,t,tr} from '../i18n.js';
import {planWeightText} from './plan-weight-copy.js';

const id='todayPlanSheet';
const textNode=(tag,value,cls='')=>{
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  el.textContent=value;
  return el;
};
function planList(rows) {
  const format=new Intl.NumberFormat(locale(),{maximumFractionDigits:8,useGrouping:false});
  const kg=w=>t('{0} кг',format.format(w));
  const list=document.createElement('ol');
  list.className='ovpl';
  for(const row of rows){
    const li=document.createElement('li');
    const name=textNode('span',row.known?tr(row.name):row.name,'ovpn');
    name.translate=false;
    const scheme=row.sets?.map(set=>`${kg(set.w)} × ${format.format(set.r)}`).join(' · ')||row.scheme;
    li.append(name);
    if(scheme)li.append(textNode('b',scheme,'ovps'));
    if(row.weight!=null)li.append(textNode('small',kg(row.weight),'ovpw today-plan-assigned'));
    if(row.guide){
      const cls=Number.isFinite(row.guide.w)?'ovpw today-plan-hint':'ovpw today-plan-reference';
      const advice=textNode('small',planWeightText(row.guide,row.wt,row.assist,row.loadItem),cls);
      advice.translate=false;
      li.append(advice);
    }
    list.append(li);
  }
  return list;
}

export function todayPlanSheet(sheetId=id,host=document.body) {
  if(typeof HTMLDialogElement==='undefined'||typeof HTMLDialogElement.prototype.showModal!=='function') return ()=>{};
  const sheet=document.createElement('dialog');
  sheet.id=sheetId;
  sheet.className='ds';
  const titleId=sheetId+'Title';
  sheet.setAttribute('aria-labelledby',titleId);
  sheet.innerHTML=`<div class="today-plan-content"><span class="today-plan-grab" aria-hidden="true"></span>
    <div class="today-plan-heading"><div><h2 id="${titleId}" tabindex="-1" translate="no"></h2><p class="note"></p></div>
    <button type="button" class="today-plan-close ghost" aria-label=""></button></div>
    <div class="today-plan-rows"></div><button type="button" class="today-plan-start primary"></button></div>`;
  host.append(sheet);
  const title=sheet.querySelector('h2'), meta=sheet.querySelector('.note');
  const closeButton=sheet.querySelector('.today-plan-close'), startButton=sheet.querySelector('.today-plan-start');
  const rows=sheet.querySelector('.today-plan-rows');
  let source=null, opener=null, preview=null, digest='', backdrop=false, pointer=false, custom=null;
  function close(restoreFocus) {
    if(!sheet.open)return;
    if(restoreFocus&&pointer)opener?.setAttribute('data-pointer-restore','');
    sheet.close();
    rows.replaceChildren();
    if(restoreFocus&&opener?.isConnected) opener.focus({preventScroll:true});
  }
  function open(event) {
    if(sheet.open||!preview||!source?.isConnected||!opener?.isConnected)return;
    custom=null;pointer=event.detail>0;
    const start=source.closest('.ovplan')?.querySelector('[data-pgstart]');
    fill(preview,!!start&&!start.disabled);
  }
  function fill(preview,canStart){
    title.textContent=preview.title;
    const coach=preview.coach?[document.createTextNode(` · ${t('Тренер:')} `),textNode('span',preview.coach)]:[];
    if(coach.length)coach[1].translate=false;
    const program=textNode('span',preview.program);
    program.translate=false;
    meta.replaceChildren(document.createTextNode(`${t('По программе')} · ${t('неделя {0}',preview.week)} · `),program,...coach);
    closeButton.textContent='×';
    closeButton.setAttribute('aria-label',t('Закрыть'));
    startButton.textContent=t('Начать тренировку');
    startButton.hidden=!canStart;
    rows.replaceChildren(planList(preview.rows));
    sheet.showModal();
    title.focus({preventScroll:true});
  }
  closeButton.addEventListener('click',()=>close(true));
  sheet.addEventListener('cancel',event=>{event.preventDefault();close(true)});
  sheet.addEventListener('pointerdown',event=>{pointer=true;backdrop=event.target===sheet});
  sheet.addEventListener('click',event=>{if(event.target===sheet&&backdrop)close(true);backdrop=false});
  sheet.addEventListener('keydown',event=>{
    pointer=false;
    if(event.key!=='Tab')return;
    const first=closeButton, last=startButton.hidden?first:startButton;
    if(event.shiftKey&&(document.activeElement===title||document.activeElement===first)){
      event.preventDefault();last.focus();
    }else if(!event.shiftKey&&document.activeElement===last){
      event.preventDefault();first.focus();
    }
  });
  startButton.addEventListener('click',()=>{
    if(!sheet.open)return;
    if(custom){const run=custom;close(false);run();return}
    const start=source?.isConnected&&source.closest('.ovplan')?.querySelector('[data-pgstart]');
    if(!start||start.disabled||document.querySelector('#lv.on')){close(true);return}
    close(false);
    // Forward exactly once to program-ui's existing start handler, never when previewing.
    start.click();
  });
  window.addEventListener('hashchange',()=>close(false));
  const sync=(bento,plan)=>{
    const next=plan?bento.querySelector('#ovtoday .today-plan'):null;
    const signature=JSON.stringify(plan||null);
    if(next===source&&signature===digest)return;
    close(next===source);
    preview=plan;digest=signature;
    if(next===source)return;
    source=next;opener=null;
    const summary=source?.querySelector('summary');
    if(!summary)return;
    opener=document.createElement('button');
    opener.type='button';
    opener.className='today-plan-open';
    opener.setAttribute('aria-haspopup','dialog');
    opener.setAttribute('aria-controls',id);
    // Аудит D17: явная ссылка, план открывается без старта.
    const more=(plan?.rows.length||0)-4;
    opener.append(textNode('span',more>0?t('+ ещё {0} {1}',more,plural(more,'упражнение','упражнения','упражнений')):t('Посмотреть план')));
    for(const signal of ['keydown','blur'])opener.addEventListener(signal,event=>event.currentTarget.removeAttribute('data-pointer-restore'));
    opener.addEventListener('click',open);
    source.after(opener);
    source.hidden=true;
  };
  // Тот же лист для любого дня программы: из «По программе».
  sync.show=(plan,onStart,from)=>{
    if(sheet.open)return;
    custom=onStart||null;opener=from;source=null;pointer=false;
    fill(plan,!!onStart);
  };
  return sync;
}
