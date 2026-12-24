import {esc} from '../core.js';
import {tr,t} from '../i18n.js';
import {mySports,sportOf,KIND_SPORT} from '../session.js';
import {allScheduleEntries} from '../sport-schedule.js';
import {journalKey,journalPresentation,renderJournalRows,recordSeconds,weekRange,weekSummary} from './journal-list-ui.js';
import {journalCivilWeek,projectJournalWeeks} from './journal-week-groups.js';
import {journalMonthSelect,journalPeriodPicker,journalSportSelect} from './journal-filters.js';
import {journalCalendarAddress} from './journal-calendar-ui.js';

export const JOURNAL_PREVIEW_WEEKS=2;
// Сколько недель открыто в списке; фильтр начинает счёт заново.
let openWeeks=JOURNAL_PREVIEW_WEEKS,openFor='';
export const showNextJournalWeek=()=>{openWeeks++};
export const resetJournalWeeks=()=>{openWeeks=JOURNAL_PREVIEW_WEEKS};

// The app owns the selected route and delegates rendering of the current Journal view.
export function renderJournalPanel({query:$,setHTML,workouts:W,profile:PR,jSp,jAll,machines:MM,lastBW,canWrite,routeHash,today}){
  const sorted=[...W].sort((a,b)=>a.date<b.date?1:-1);
  const jf=$('#jf').value,jt=$('#jt').value,filt=!!(jf||jt);
  // общий журнал: силовые и все остальные виды спорта, фильтр по виду
  const AC=(PR.acts||[]).map(a=>({...a,_act:1,_sp:a.sport||KIND_SPORT[a.type]||'other'}));
  const spIn=[...new Set(['strength',...mySports(PR).map(s=>s.id),...AC.map(a=>a._sp)])].filter(id=>id==='strength'?W.length||!AC.length:true);
  if((W.length||AC.length)&&jSp!=='all'&&!spIn.includes(jSp))jSp='all';
  const counted=id=>id==='strength'?W.length:AC.filter(a=>a._sp===id).length;
  const options=spIn.length>1?[['all','Все'],...spIn.map(id=>[id,sportOf(id).n,counted(id)])]:[];
  setHTML($('#jsp'),options.map(([k,l,n])=>`<button type="button" class="chip" data-jsp="${k}" aria-pressed="${k===jSp}">${esc(tr(l))}${n?' · '+n:''}</button>`).join(''));
  journalSportSelect($('#jsport'),options.map(([k,l])=>[k,k==='all'?'Все виды спорта':l]),jSp);
  $('#jsp').hidden=spIn.length<2;
  const ALL=[...(jSp==='all'||jSp==='strength'?sorted:[]),...(jSp==='strength'?[]:AC.filter(a=>jSp==='all'||a._sp===jSp))].sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:0);
  const jl=ALL.filter(w=>(!jf||w.date>=jf)&&(!jt||w.date<=jt));
  journalMonthSelect($('#jmonth'),ALL,jf,jt,jAll?'':String(typeof today==='function'?today():today||'').slice(0,7));
  journalPeriodPicker($('#jpick'),ALL,jf,jt,String(typeof today==='function'?today():today||''));
  const filterKey=jSp+'|'+jf+'|'+jt;
  if(openFor!==filterKey){openFor=filterKey;openWeeks=JOURNAL_PREVIEW_WEEKS;}
  const weekOf=w=>journalCivilWeek(w.date)?.start??'';
  const weeks=[...new Set(jl.map(weekOf))];
  const open=new Set(weeks.slice(0,openWeeks));
  const shown=filt||jAll?jl:jl.filter(w=>open.has(weekOf(w)));
  $('#jc').textContent=`Показано ${shown.length} из ${filt?jl.length+' (за период)':ALL.length}`;
  const more=$('#jall');
  const collapsed=weeks.length<=JOURNAL_PREVIEW_WEEKS;
  more.hidden=filt||collapsed;
  const expanded=jAll||openWeeks>=weeks.length;
  more.textContent=expanded?tr('Свернуть'):t('Показать все ({0})',jl.length);
  more.setAttribute('aria-expanded',String(expanded));
  more.dataset.state=expanded?'open':'closed';
  const week=$('#jweek'),next=filt||jAll?undefined:weeks[openWeeks];
  week.hidden=!next;
  if(next){
    const rows=jl.filter(w=>weekOf(w)===next);
    const [group]=projectJournalWeeks(rows.map(w=>({date:w.date,durationSeconds:recordSeconds(w)})));
    const range=weekRange(group.week.start,group.week.end);
    setHTML(week,`<span class="jweek-facts">${esc(range+' · '+weekSummary(group.count,group.durationSeconds))}</span><span class="jweek-go">${esc(tr('Показать'))}<span class="jweek-range"> ${esc(range)}</span></span>`);
  }else setHTML(week,'');
  $('#wk').className=$('#wk')._seen?'wk':'wk stg';if(!$('#tab-journal').hidden)$('#wk')._seen=1;
  const {html:journal,entries}=renderJournalRows(shown,jl,canWrite,MM,lastBW());
  const journalIsEmpty=!filt&&!W.length&&!AC.length;
  const journalEmpty=journalIsEmpty
    ? `<section class="panel journal-empty" aria-labelledby="journalEmptyTitle"><h3 id="journalEmptyTitle">${esc(tr('Тренировок пока нет'))}</h3>
      ${canWrite?`<div class="journal-empty-actions">
        <button type="button" class="primary" data-journal-empty="start">${esc(tr('Начать тренировку'))}</button>
        <button type="button" class="ghost" data-journal-empty="past">${esc(tr('Записать прошлую тренировку'))}</button>
        <button type="button" class="link" data-journal-empty="import">${esc(tr('Добавить тренировки из файла'))}</button>
      </div>`:''}</section>`
    : `<div class="empty"><b>${esc(tr(filt?'За эти даты тренировок нет':'Нет тренировок с этим фильтром'))}</b>
      <button type="button" class="ghost" data-journal-empty="reset">${esc(tr('Сбросить'))}</button></div>`;
  setHTML($('#wk'),journal||journalEmpty);
  const [journalTab,journalQuery]=routeHash.slice(1).split('?');
  const calendar=journalCalendarAddress(new URLSearchParams(journalTab==='journal'?journalQuery:''),today());
  // Calendar uses the same filtered facts before the list's limit. Only
  // present the displayed month's labels, while all eligible typed keys
  // remain available for direct workout links.
  const calendarEntries=calendar.view==='calendar'?new Map(jl.map(w=>[journalKey(w),w])):new Map();
  const planned = calendar.view==='calendar' ?
    allScheduleEntries(PR).filter(r=>(jSp==='all'||jSp===r.sport)&&r.date.startsWith(calendar.month+'-')&&(!jf||r.date>=jf)&&(!jt||r.date<=jt))
      .map(r=>({...r,planned:true,title:(r.time?r.time+' · ':'')+(r.title||(r.sport==='strength'?t('День {0}',r.d+1):sportOf(r.sport).n)),
        meta:t('Запланировано')+(r.program?' · '+r.program:''),startable:canWrite&&r.date<=today()})) : [];
  const calendarFacts=calendar.view==='calendar'?[...jl.filter(w=>w.date.startsWith(calendar.month+'-')).map(w=>{
    const key=journalKey(w),entry=entries.get(key)||journalPresentation(w,canWrite,MM,lastBW());
    return {key,date:w.date,sport:w._act?w._sp:'strength',title:entry.title,meta:entry.stats.filter(Boolean).join(' · ')};
  }),...planned]:[];
  return {jSp,entries,calendarEntries,calendarFacts,filtered:filt||jSp!=='all'};
}

// Owns lookups from the last rendered list and calendar, not their route history.
export function createJournalPresentationState({currentCardContext}){
  let entries=new Map(),calendarEntries=new Map();
  function render(options,{setSport,renderCalendar,renderSelectedCard}){
    const journal=renderJournalPanel(options);
    setSport(journal.jSp);
    entries=journal.entries;
    calendarEntries=journal.calendarEntries;
    renderCalendar(journal.calendarFacts,{filtered:journal.filtered});
    renderSelectedCard();
  }
  function findEntry(id){
    const entry=entries.get(id),record=calendarEntries.get(id);
    if(entry||!record)return entry||null;
    const {canWrite,machines,lastWeight}=currentCardContext();
    return journalPresentation(record,canWrite,machines,lastWeight);
  }
  return {render,findEntry};
}
