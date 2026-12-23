// A1.1 — «Сегодня» показывает вопросы, а не сотни кнопок отдельных записей.
import {dLong,dShort,esc,fmt,plural,sr,tonOf,workSets} from './core.js';
import {ndApplicable,ndBulkChanges,ndGroups,ndRowKey,ndSelection,ndTargets} from './nd-clarify.js';
import {uncertainDumbbellRows} from './summary.js';
import {t,tr} from './i18n.js';

const $ = s => document.querySelector(s);
const button = (label, action, extra='') => `<button class="ghost sm" type="button" data-history="${action}" ${extra}>${esc(tr(label))}</button>`;
const weights = it => [...new Set(workSets(it).map(s=>s.w).filter(w=>w!=null))].map(fmt).join(' / ');
const dates = g => {
  const lo=g.rows[0].date,hi=g.rows.at(-1).date;
  return lo===hi?dLong(lo):dLong(lo)+' – '+dLong(hi);
};
const selected=()=>ndSelection(group.rows,from,to,excluded);
const visible=()=>$('#historyReview').classList.contains('on');
let C, group, from, to, choice, excluded, exclusionsOpen, deferred=false, view=[],lastUndo=null;

const current=()=>ndGroups(uncertainDumbbellRows(C.W(),'0000-01-01','9999-12-31').sort((a,b)=>a.date.localeCompare(b.date)));

export function historyReviewCard(pending,legacyCount) {
  if(C&&visible()&&!group)renderGroups();
  if(!pending.length&&!legacyCount)return '';
  const groups=ndGroups(pending);
  return `<section id="todayClarify" class="panel today-clarify" aria-labelledby="historyReviewCardTitle">
    <h3 id="historyReviewCardTitle">${esc(tr('Проверка истории тренировок'))}</h3>
    ${pending.length?`<p class="note">${esc(t('Групп для уточнения: {0}',groups.length))}${deferred?'':` · ${esc(t('Записей: {0}',pending.length))}`}</p>
    <div class="history-review-card-actions">${button('Уточнить','open','aria-haspopup="dialog"')}${deferred?'':button('Позже','defer')}</div>`:''}
    ${legacyCount?`<button type="button" class="ghost sm" data-qa="legacy-clarify">${esc(t('Проверить старые записи о зале и тренажёре: {0}',legacyCount))}</button>`:''}
    </section>`;
}

function reset(){
  group=null;from='';to='';choice='';excluded=new Set();exclusionsOpen=false;
}
const options=[
  ['1','Вес одной гантели, работа с одной гантелью'],
  ['2','Вес одной гантели, работа с двумя гантелями'],
  ['total','Суммарный вес гантелей'],
  ['period','В разные периоды по-разному'],
];
const oneName = g => g.label && g.label!==g.ex ? g.ex+' · '+g.label : g.ex;
function renderGroups(message=''){
  const G=current(), total=G.reduce((n,g)=>n+g.rows.length,0);
  C.setHTML($('#historyReviewBody'),`<p class="note" role="status">${esc(message||(lastUndo?t('Уточнено записей: {0}',lastUndo.n):''))}</p>${lastUndo?button('Вернуть','undo'):''}`+(G.length?`<dl class="history-review-tiles"><div><dt>${esc(tr(plural(G.length,'группа для уточнения','группы для уточнения','групп для уточнения')))}</dt><dd>${G.length}</dd></div><div><dt>${esc(tr(plural(total,'запись','записи','записей')))}</dt><dd>${total}</dd></div></dl><ul class="history-review-groups">${G.map((g,i)=>`<li><button type="button" class="ghost" data-history="group" data-index="${i}"><b>${esc(oneName(g))}</b><small>${esc(t('Записей: {0}',g.rows.length))} · ${esc(dates(g))}</small></button></li>`).join('')}</ul>`:`<p>${esc(tr('Не осталось записей для уточнения'))}</p>`));
  view=G;
}
const dateFields = () => `<div class="history-review-period">
  <label class="f">${esc(tr('С даты'))}<input type="date" data-history-filter="start" value="${esc(from)}"></label>
  <label class="f">${esc(tr('По дату'))}<input type="date" data-history-filter="end" value="${esc(to)}"></label>
  </div>`;

function groupsOfWorkouts(){
  const grouped = new Map();
  for(const row of ndSelection(group.rows,from,to)){
    if(!grouped.has(row.wid))grouped.set(row.wid,[]);
    grouped.get(row.wid).push(row);
  }
  return [...grouped.values()];
}
function individualRows(){
  return `<ul class="history-review-rows">${groupsOfWorkouts().map(rows=>`<li><label><input type="checkbox" data-history-exclude="${esc(rows[0].wid)}"${rows.every(r=>!excluded.has(ndRowKey(r)))?' checked':''}> ${esc(dShort(rows[0].date))}</label>
    <ul>${rows.map(r=>`<li><small>${esc(t('{0} кг',weights(r.item)))}</small> ${group.individual?button('Открыть тренировку','workout',`data-workout="${esc(r.wid)}"`):`<button class="ghost sm" type="button" data-ie="${esc(r.wid)}" data-ii="${r.ii}" data-iex="${esc(r.item.ex)}" aria-label="${esc(tr('Изменить')+' '+dLong(r.date)+', '+r.item.ex)}">${esc(tr('Изменить'))}</button>`}</li>`).join('')}</ul></li>`).join('')}</ul>`;
}

function renderGroup(message=''){
  const name=oneName(group),n=selected().length;
  C.setHTML($('#historyReviewBody'),`
  ${button('К списку вопросов','groups')}
  <h3 id="historyGroupHeading" tabindex="-1">${esc(name)}</h3>
  <p class="note">${esc(t('Записей: {0}',group.rows.length))} · ${esc(dates(group))}</p>
  ${group.individual?'<p class="note">'+esc(tr('У подходов свои настройки веса. Их можно посмотреть в тренировке; групповое уточнение отключено.'))+'</p>':`<fieldset class="history-review-options"><legend>${esc(tr('Как записан вес?'))}</legend>
    ${options.map(([key,label])=>`<label><input type="radio" name="history-format" value="${key}"${choice===key?' checked':''}> ${esc(tr(label))}</label>`).join('')}
  </fieldset>`}
  ${choice==='period'?'<p class="note">'+esc(tr('Выбери даты одного периода, затем укажи формат веса. Остальные записи останутся без изменений.'))+'</p>':''}
  ${dateFields()}
  <details id="historyReviewExclusions"${exclusionsOpen?' open':''}><summary>${esc(tr('Выбрать или исключить тренировки'))}</summary><div id="historyReviewRows">${exclusionsOpen?individualRows():''}</div></details>
  <p class="note" role="status" id="historyReviewStatus">${esc(message||t('Выбрано записей: {0}',n))}</p>
  <div class="acts">${button('Отмена','close')}<button type="button" class="primary" data-history="preview"${group.individual||!n||!choice||choice==='period'?' disabled':''}>${esc(tr('Предпросмотр'))}</button></div>`);
}

function preview(){
  const rows=selected();
  const T=ndTargets(C.W(),rows);
  const now=new Map(T.flatMap(({w,idx})=>idx.map(ii=>[ndRowKey({wid:w.id,ii}),{item:w.items[ii],date:w.date}])));
  if(rows.some(r=>now.get(ndRowKey(r))?.item!==r.item||now.get(ndRowKey(r))?.date!==r.date)){
    reset();renderGroups(tr('История изменилась. Выбери группу заново.'));return;
  }
  const value=choice==='total'?choice:Number(choice);
  const {op,undo,n}=ndBulkChanges(T,value);
  if(!n||ndApplicable(C.W(),op)!==n){
    renderGroup(tr('Некоторые записи совпадают. Открой их по отдельности.'));$('#historyReviewStatus').scrollIntoView({block:'nearest'});return;
  }
  const P={
    title:t('Применить ({0})',n),ok:t('Применить ({0})',n),
    effect:tr(options.find(([k])=>k===choice)[1])+'. '+tr('Введённый вес не изменится. Тоннаж и рекорды будут пересчитаны.'),
    rows:T.flatMap(({w,idx})=>idx.map(ii=>{const it=w.items[ii],a=tonOf(it),b=tonOf({...it,...(value==='total'?{wt:'total'}:{nd:value})});
      const ton=b!=null&&b!==a?' · '+t('Тоннаж: {0} кг',fmt(b)):'';
      return {date:w.date,gym:w.gym,sets:it.sets?.length?String(workSets(it).length):sr(it),weight:t('{0} кг',weights(it))+ton};
    })),
  };
  C.openFix(P,()=>{
    if(ndApplicable(C.W(),op)!==n){C.flash(tr('История изменилась. Выбери группу заново.'));reset();renderGroups();return true}
    if(!C.change(op,true))return false;
    lastUndo={op:undo,n};
    reset();renderGroups();
    return true;
  });
}

function undoLast(){
  if(!lastUndo)return;
  const {op,n}=lastUndo,k=ndApplicable(C.W(),op);
  if(!k){lastUndo=null;renderGroups(tr('Отменять нечего: эти записи уже изменены после уточнения'));return}
  if(!C.change(op,true))return;
  const message=k<n?t('Отмена выполнена для {0} из {1} записей. Остальные уже изменились.',k,n):tr('Уточнение отменено');
  lastUndo=null;reset();renderGroups(message);$('#historyReviewTitle').focus({preventScroll:true});
}

export function initHistoryReview(ctx,rerender) {
  C=ctx;
  const ov=$('#historyReview'),body=$('#historyReviewBody');
  $('#bento').addEventListener('click',e=>{
    const action=e.target.closest('[data-history]')?.dataset.history;
    if(action==='defer'){
      deferred=true;rerender();$('#todayClarify [data-history="open"]')?.focus({preventScroll:true});
    } else if(action==='open'){
      lastUndo=null;reset();renderGroups();C.openOv(ov);$('#historyReviewTitle').focus({preventScroll:true});
    }
  });
  body.addEventListener('click',e=>{
    const btn=e.target.closest('[data-history]');
    if(btn?.dataset.history==='group'&&view[Number(btn.dataset.index)]){
      reset();group=view[Number(btn.dataset.index)];exclusionsOpen=group.individual;renderGroup();$('#historyGroupHeading').focus({preventScroll:true});
    } else if(btn?.dataset.history==='groups') {reset();renderGroups();$('#historyReviewTitle').focus({preventScroll:true});}
    else if(btn?.dataset.history==='close') C.dismiss(ov,false);
    else if(btn?.dataset.history==='undo') undoLast();
    else if(btn?.dataset.history==='preview') preview();
    else if(btn?.dataset.history==='workout'&&group?.individual&&group.rows.some(r=>r.wid===btn.dataset.workout)){
      C.closeOv(ov,false,true);
      location.hash='journal?workout='+encodeURIComponent(btn.dataset.workout);
    }
  });
  body.addEventListener('toggle',e=>{
    if(e.target.id!=='historyReviewExclusions')return;
    exclusionsOpen=e.target.open;
    if(exclusionsOpen)C.setHTML($('#historyReviewRows'),individualRows());
  },true);
  body.addEventListener('change',e=>{
    if(!group)return;
    const target=e.target,filter=target.dataset.historyFilter;
    if(target.name==='history-format'){
      choice=target.value;renderGroup();body.querySelector('[name=history-format]:checked')?.focus({preventScroll:true});
    } else if(filter){
      if(filter==='start')from=target.value;else to=target.value;
      renderGroup();body.querySelector('[data-history-filter="'+filter+'"]')?.focus({preventScroll:true});
    } else if(target.dataset.historyExclude){
      for(const row of group.rows.filter(r=>r.wid===target.dataset.historyExclude)){
        if(target.checked)excluded.delete(ndRowKey(row));else excluded.add(ndRowKey(row));
      }
      const n=selected().length;
      $('#historyReviewStatus').textContent=t('Выбрано записей: {0}',n);
      body.querySelector('[data-history=preview]').disabled=group.individual||!n||!choice||choice==='period';
    }
  });
}
