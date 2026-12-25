// UX-05/06. Calendar is a projection of journal facts, not a second journal.
// The shell owns URL/history, filtering and the single workout detail view.
import {esc} from '../core.js';
import {getLang,locale,tr,t} from '../i18n.js';
import {projectJournalMonth} from './journal-calendar-model.js';
import {renderJournalCalendarGrid} from './journal-calendar-view.js';
import {mountJournalToolbarOrder} from './journal-toolbar.js';
import {mountJournalPeriodSheet} from './journal-period-sheet.js';

/** @typedef {{key:string,date:string,sport:string,title:string,meta?:string,planned?:boolean,startable?:boolean}} CalendarEntry */
/** @typedef {{view:'list'|'calendar',month:string,day:string}} CalendarAddress */
/** @typedef {Record<string, string|null>} AddressPatch */
/** @typedef {{mode:'create'|'live'|'draft'|'blocked',date?:string}} DateOffer */


const labels={
  ru:{emptyMonthHelp:'Переключай месяцы стрелками. Кнопка «Сегодня» вернёт к текущей дате.',view:'Вид журнала',list:'Список',calendar:'Календарь',previous:'Предыдущий месяц',next:'Следующий месяц',
    today:'К сегодня',strength:'Силовые',run:'Бег',other:'Другое',none:'В этом месяце тренировок нет',
    noDay:'В этот день тренировок нет',filtered:'Нет тренировок с этим фильтром',loading:'Загрузка тренировок…',
    recordOn:(/** @type {string} */ d)=>`Записать силовую на ${d}`, resumeLive:'Продолжить тренировку', resumeDraft:'Продолжить черновик',
    liveNotice:'Продолжи начатую тренировку, чтобы сохранить подходы.',
    draftNotice:(/** @type {string} */ d)=>d?`Есть черновик от ${d}. Его дата не изменится.`:'Есть черновик. Его дата не изменится.',
    blocked:'Не удалось открыть черновик. Он остался без изменений.',
    count:(/** @type {number} */ n)=>`Тренировок: ${n}`},
  en:{emptyMonthHelp:'Use the arrows to browse months or return to today.',view:'Journal view',list:'List',calendar:'Calendar',previous:'Previous month',next:'Next month',
    today:'Go to today',strength:'Strength',run:'Running',other:'Other',none:'No workouts this month',
    noDay:'No workouts on this day',filtered:'No workouts match these filters',loading:'Loading workouts…',
    recordOn:(/** @type {string} */ d)=>`Log a strength workout for ${d}`, resumeLive:'Resume workout', resumeDraft:'Resume draft',
    liveNotice:'A workout is still in progress. Resume it to keep the sets you entered.',
    draftNotice:(/** @type {string} */ d)=>d?`A draft from ${d} is saved. Its date will stay unchanged.`:'A draft is saved. Its date will stay unchanged.',
    blocked:'The saved draft could not be opened. It will not be replaced.',
    count:(/** @type {number} */ n)=>`${n} ${n===1?'workout':'workouts'}`},
  de:{emptyMonthHelp:'Blättere mit den Pfeilen durch die Monate oder gehe zurück zu heute.',view:'Tagebuchansicht',list:'Liste',calendar:'Kalender',previous:'Vorheriger Monat',next:'Nächster Monat',
    today:'Zu heute',strength:'Krafttraining',run:'Laufen',other:'Sonstiges',none:'Keine Trainings in diesem Monat',
    noDay:'Keine Trainings an diesem Tag',filtered:'Keine Trainings für diese Filter',loading:'Trainings werden geladen…',
    recordOn:(/** @type {string} */ d)=>`Krafttraining für den ${d} eintragen`, resumeLive:'Training fortsetzen', resumeDraft:'Entwurf fortsetzen',
    liveNotice:'Ein Training läuft noch. Setze es fort, damit die Sätze erhalten bleiben.',
    draftNotice:(/** @type {string} */ d)=>d?`Ein Entwurf vom ${d} ist gespeichert. Sein Datum bleibt unverändert.`:'Ein Entwurf ist gespeichert. Sein Datum bleibt unverändert.',
    blocked:'Der gespeicherte Entwurf konnte nicht geöffnet werden. Er wird nicht ersetzt.',
    count:(/** @type {number} */ n)=>`${n} ${n===1?'Training':'Trainings'}`},
};

/** @param {string} value */
function calendarDate(value){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
  const date=new Date(value+'T00:00:00.000Z');
  return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value?date:null;
}
/** @param {string} value */
function calendarMonth(value){
  // Reject edge months whose padding cannot be represented in the four-digit
  // civil date grid (previous December before year 0 or January after 9999).
  return /^\d{4}-\d{2}$/.test(value)&&value!=='0000-01'&&value!=='9999-12'&&calendarDate(value+'-01');
}

/** @param {URLSearchParams} params @param {string} today @returns {CalendarAddress} */
export function journalCalendarAddress(params,today){
  if(params.get('view')!=='calendar')return {view:'list',month:'',day:''};
  const rawDay=params.get('day')||'', rawMonth=params.get('month')||'';
  const month=calendarMonth(rawMonth)?rawMonth:calendarDate(rawDay)&&calendarMonth(rawDay.slice(0,7))?
    rawDay.slice(0,7):today.slice(0,7);
  const day=calendarDate(rawDay)&&rawDay.startsWith(month+'-')?rawDay:today.startsWith(month+'-')?today:'';
  return {view:'calendar',month,day};
}

/** @param {string} month @param {number} delta */
export function adjacentJournalMonth(month,delta){
  if(!calendarMonth(month))return '';
  const day=calendarDate(month+'-01');
  if(!day)return '';
  day.setUTCMonth(day.getUTCMonth()+delta);
  const next=day.toISOString().slice(0,7);
  return calendarMonth(next)?next:'';
}

const chevron='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
const sportIcon={
  strength:'<path d="M6.5 6.5v11m11-11v11M3.5 9v6m17-6v6m-14-3h11"/>',
  run:'<circle cx="14" cy="4.5" r="1.8"/><path d="m8 21 3-6 3 2v5m-8-10 3-3 4 1 3 3h3m-8 2-2-4"/>',
  other:'<path d="M3 12h4l3-5 4 10 3-5h4"/>',
};
/** @param {string} sport */
const sportGroup=sport=>sport==='strength'||sport==='run'?sport:'other';
/** @param {string} s */
const capitalize=s=>s.replace(/^./u,x=>x.toLocaleUpperCase(locale()));

/**
 * Mount into the existing shell split so Calendar never creates a rival
 * detail view, a parallel history, or its own diary writes.
 * @param {{today:()=>string, route:(patch:AddressPatch)=>void, offerDate?:(date:string)=>DateOffer|null, openDate?:(date:string,mode:DateOffer['mode'])=>boolean,openPlan?:(key:string,date:string)=>boolean}} callbacks
 */
export function createJournalCalendar({today,route,offerDate,openDate,openPlan}){
  const toolbar=document.querySelector('.journalToolbar'),split=document.querySelector('#journalSplit');
  const left=split?.querySelector('.wkscroll'),wk=left?.querySelector('#wk');
  const detail=split?.querySelector('#workoutCard'),more=document.querySelector('#jall');
  if(!(toolbar&&split instanceof HTMLElement&&left&&wk instanceof HTMLElement&&detail&&more instanceof HTMLElement)){
    throw new Error('Journal calendar requires the existing Journal shell');
  }
  const switcher=document.createElement('div'),grid=document.createElement('section'),day=document.createElement('section');
  switcher.id='journalView';
  switcher.className='journal-view-switch ds';
  switcher.setAttribute('role','group');
  grid.id='journalCalendar';
  grid.className='journal-calendar-wrap ds';
  day.id='journalCalendarDay';
  day.className='journal-calendar-facts ds';
  day.setAttribute('aria-live','polite');
  toolbar.before(switcher);
  mountJournalToolbarOrder(toolbar);
  mountJournalPeriodSheet(toolbar);
  wk.after(grid);
  detail.before(day);
  grid.hidden=day.hidden=true;

  /** @type {CalendarAddress} */
  let address={view:'list',month:'',day:''};
  /** @type {CalendarAddress|null} */
  let lastCalendar=null;
  let focusDate='';
  /** @type {WeakMap<HTMLElement,string>} */
  const markupCache=new WeakMap();
  /** @param {HTMLElement} node @param {string} markup */
  const update=(node,markup)=>{
    if(markupCache.get(node)===markup)return;
    const active=document.activeElement, moving=active instanceof HTMLElement&&node.contains(active);
    const focus=moving?active.dataset.date||active.dataset.journalView||active.dataset.calendarAction||active.dataset.card:null;
    node.innerHTML=markup;
    markupCache.set(node,markup);
    if(focus){
      [...node.querySelectorAll('button')].find(b=>[b.dataset.date,b.dataset.journalView,b.dataset.calendarAction,b.dataset.card].includes(focus))
        ?.focus({preventScroll:true});
    }
  };
  /** @param {AddressPatch} patch @param {()=>HTMLElement|null} focus */
  function transition(patch,focus){
    route(patch);
    // Shell renders synchronously when replacing a view/month/day. Focus the
    // newly created trigger or selected day, never a hidden legacy duplicate.
    requestAnimationFrame(()=>focus()?.focus({preventScroll:true}));
  }
  /** @param {string} date */
  function select(date){
    if(address.view!=='calendar'||address.day===date)return;
    transition({month:date.slice(0,7),day:date,workout:null},
      ()=>dayButton(date));
  }
  const dayButtons=()=>[...grid.querySelectorAll('button[data-date]')].filter(b=>b instanceof HTMLButtonElement);
  /** @param {string} date */
  function dayButton(date){
    return dayButtons().find(b=>b.dataset.date===date);
  }
  /** @param {string} preferred */
  function tabStop(preferred){
    const cells=dayButtons();
    const stop=cells.find(cell=>cell.dataset.date===preferred)||cells[0];
    focusDate=stop?.dataset.date||'';
    for(const cell of cells)cell.tabIndex=cell===stop?0:-1;
  }
  grid.addEventListener('focusin',event=>{
    if(event.target instanceof HTMLButtonElement&&event.target.dataset.date)tabStop(event.target.dataset.date);
  });
  switcher.addEventListener('click',event=>{
    const b=event.target instanceof Element&&event.target.closest('button[data-journal-view]');
    if(!(b instanceof HTMLButtonElement))return;
    const mode=b.dataset.journalView;
    if(mode!== 'list'&&mode!=='calendar'||address.view===mode)return;
    const current=today(), last=lastCalendar;
    const patch=mode==='calendar'?{view:'calendar',month:last?.month||current.slice(0,7),day:last?.day||current,workout:null}:
      {view:null,month:null,day:null,workout:null};
    transition(patch,()=>switcher.querySelector(`button[data-journal-view="${mode}"]`));
  });
  grid.addEventListener('click',event=>{
    const b=event.target instanceof Element&&event.target.closest('button');
    if(!(b instanceof HTMLButtonElement))return;
    if(b.dataset.date){select(b.dataset.date);return;}
    const name=b.dataset.calendarAction;
    if(name!=='prev'&&name!=='next')return;
    const month=adjacentJournalMonth(address.month,name==='prev'?-1:1);
    if(month)transition({month,day:null,workout:null},()=>grid.querySelector(`button[data-calendar-action="${name}"]:enabled`)
      ||grid.querySelector('button[data-date][tabindex="0"]'));
  });
  grid.addEventListener('keydown',event=>{
    const current=event.target;
    if(!(current instanceof HTMLButtonElement)||!current.dataset.date||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
    const keys={ArrowRight:1,ArrowLeft:-1,ArrowDown:7,ArrowUp:-7};
    const delta=keys[/** @type {keyof typeof keys} */ (event.key)];
    const rowEdge=event.key==='Home'||event.key==='End';
    if(!rowEdge&&!Number.isInteger(delta))return;
    event.preventDefault();
    // Neighboring dates in archive 04 are padding. Leave the route/selection
    // unchanged and use the explicit month buttons to leave this month.
    const cells=dayButtons(),ix=cells.indexOf(current);
    const rowDays=rowEdge?cells.filter(cell=>cell.closest('tr')===current.closest('tr')):[];
    const next=rowEdge?(event.key==='Home'?rowDays[0]:rowDays.at(-1)):cells[ix+delta];
    next?.focus();
  });
  day.addEventListener('click',event=>{
    const current=event.target instanceof Element&&event.target.closest('button[data-calendar-action]');
    if(!(current instanceof HTMLButtonElement))return;
    const action=current.dataset.calendarAction;
    if(action==='start-plan'){
      if(current.dataset.planKey)openPlan?.(current.dataset.planKey,address.day);
      return;
    }
    if(action==='create'||action==='live'||action==='draft'){
      if(!openDate?.(address.day,action)){
        // The diary can sync or acquire a draft while the calendar is open.
        // If the bridge rejected a stale click, return focus to its safe state.
        requestAnimationFrame(()=>(day.querySelector('button[data-calendar-action]:enabled')||day.querySelector('[data-calendar-conflict]'))?.focus?.({preventScroll:true}));
      }
      return;
    }
    if(action!=='today')return;
    const value=today();
    transition({month:value.slice(0,7),day:value,workout:null},()=>{
      const target=dayButton(value);
      target?.scrollIntoView({block:'nearest',behavior:'instant'});
      return target;
    });
  });

  /**
   * Feed the same eligible sport/date-filtered facts as the list, but before
   * its 9-row limit. The adapter supplies exact typed keys, labels, and facts.
   * @param {readonly CalendarEntry[]} records
   * @param {{filtered?:boolean,ready?:boolean}} [options]
   */
  function render(records,{filtered=false,ready=true}={}){
    const [tab,query]=location.hash.slice(1).split('?'),params=new URLSearchParams(tab==='journal'?query:'');
    const activeToday=today(),previousAddress=address;
    address=journalCalendarAddress(params,activeToday);
    const inCalendar=address.view==='calendar',lang=getLang(),text=labels[lang==='ru'||lang==='de'?lang:'en'];
    switcher.setAttribute('aria-label',text.view);
    update(switcher,`<button type="button" data-journal-view="list" aria-pressed="${!inCalendar}">${text.list}</button><button type="button" data-journal-view="calendar" aria-pressed="${inCalendar}">${text.calendar}</button>`);
    split.dataset.journalView=address.view;
    wk.hidden=inCalendar;
    grid.hidden=!inCalendar;
    day.hidden=!inCalendar;
    if(!inCalendar)return;
    lastCalendar=address;
    more.hidden=true;
    const monthFmt=new Intl.DateTimeFormat(locale(),{month:'long',year:'numeric',timeZone:'UTC'});
    const dayFmt=new Intl.DateTimeFormat(locale(),{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
    const weekdayFmt=new Intl.DateTimeFormat(locale(),{weekday:'short',timeZone:'UTC'});
    const digitFmt=new Intl.NumberFormat(locale(),{useGrouping:false});
    /** @param {string} value */
    const monthName=value=>capitalize(monthFmt.format(calendarDate(value+'-01')||new Date(0))).replace(/\s*г\.$/,'');
    /** @param {string} value */
    const dayName=value=>dayFmt.format(calendarDate(value)||new Date(0)).replace(/\s*г\.$/,'');
    const weekdayLabels=Array.from({length:7},(_,ix)=>capitalize(weekdayFmt.format(new Date(Date.UTC(2026,0,5+ix)))));
    const month=address.month;
    const resetFocus=previousAddress.view!=='calendar'||previousAddress.month!==month||previousAddress.day!==address.day;
    const preferredDate=resetFocus?address.day:focusDate||address.day;
    const projection=projectJournalMonth(month,records.filter(record=>record.date.startsWith(month+'-')&&calendarDate(record.date)));
    const rows=projection.weeks.flat();
    const daySelected=rows.find(x=>x.inMonth&&x.date===address.day);
    const gridHtml=renderJournalCalendarGrid(projection,{weekdayLabels,formatMonth:monthName,
      formatDayNumber:d=>digitFmt.format(Number(d.slice(8))),formatRecordTitle:r=>r.planned?tr('Запланировано')+': '+r.title:r.title,
      isPlanned:r=>Boolean(r.planned),
      formatDayLabel:(d,n,p)=>[dayName(d),n?text.count(n):'',p?t('Запланировано: {0}',p):''].filter(Boolean).join('; '),
      selectedDate:address.day,todayDate:activeToday});
    update(grid,`<div class="journal-calendar-heading">
      <button type="button" data-calendar-action="prev" aria-label="${text.previous}"${!adjacentJournalMonth(month,-1)?' disabled':''}>${chevron}</button>
      <h3 aria-live="polite">${esc(monthName(month))}</h3>
      <button type="button" data-calendar-action="next" aria-label="${text.next}"${!adjacentJournalMonth(month,1)?' disabled':''}>${chevron}</button>
      </div>${gridHtml}<ul class="journal-calendar-legend" role="list">${['strength','run','other'].map(kind=>`<li data-calendar-kind="${kind}">${text[/** @type {'strength'|'run'|'other'} */ (kind)]}</li>`).join('')}</ul>`);
    tabStop(preferredDate);
    const containsRecords=rows.some(x=>x.records.length);
    // Archive 04: month-level empty state applies before a day is selected;
    // the selected-day card explains that day and keeps its existing action.
    const noRecords=!ready?text.loading:!containsRecords&&filtered?text.filtered:
      daySelected?(daySelected.records.length?'':text.noDay):!containsRecords?text.none:'';
    const returnToday=ready&&!containsRecords&&month!==activeToday.slice(0,7)?
      `<button type="button" data-calendar-action="today">${text.today}</button>`:'';
    const offer=ready&&daySelected&&!daySelected.records.length?offerDate?.(daySelected.date):null;
    const shortDate=new Intl.DateTimeFormat(locale(),{day:'numeric',month:'long',timeZone:'UTC'});
    /** @param {string} iso */
    const formatShort=iso=>shortDate.format(calendarDate(iso)||new Date(0));
    const action=offer?.mode==='create'?`<button type="button" data-calendar-action="create">${esc(text.recordOn(formatShort(address.day)))}</button>`:
      offer?.mode==='live'?`<p data-calendar-conflict tabindex="-1">${text.liveNotice}</p><button type="button" data-calendar-action="live">${text.resumeLive}</button>`:
      offer?.mode==='draft'?`<p data-calendar-conflict tabindex="-1">${esc(text.draftNotice(offer.date?formatShort(offer.date):''))}</p><button type="button" data-calendar-action="draft">${text.resumeDraft}</button>`:
      offer?.mode==='blocked'?`<p data-calendar-conflict tabindex="-1">${text.blocked}</p>`:'';
    // Archive 04 empty-month guidance is not a diagnosis for filtered results.
    const emptyMonthHelp=returnToday&&!filtered&&!daySelected?
      `<p class="journal-calendar-empty-help">${text.emptyMonthHelp}</p>`:'';
    const status=noRecords?`<p>${noRecords}</p>${emptyMonthHelp}${action}${returnToday}`:'';
    day.hidden=!daySelected&&!status;
    const key=params.get('workout');
    const planCount=daySelected?.records.filter(r=>r.planned).length||0;
    const factCount=(daySelected?.records.length||0)-planCount;
    const dayCounts=[factCount?text.count(factCount):'',planCount?t('Запланировано: {0}',planCount):''].filter(Boolean).join(' · ');
    update(day,`${daySelected?`<h3><span>${esc(dayName(daySelected.date))}</span>${dayCounts?`<span>${esc(dayCounts)}</span>`:''}</h3>`:''}
      ${status?`<div class="journal-calendar-empty">${status}</div>`:''}
      ${daySelected?.records.length?`<ul class="journal-rows" role="list">${daySelected.records.map(r=>{
        if(r.planned)return `<li><div class="journal-row journal-calendar-item journal-planned-item">
          <span class="journal-row-text"><b dir="auto">${esc(r.title)}</b><span class="journal-meta">${esc(r.meta || tr('Запланировано'))}</span></span>
          ${r.startable?`<button type="button" data-calendar-action="start-plan" data-plan-key="${esc(r.key)}">${esc(tr('Начать по плану'))}</button>`:''}</div></li>`;
        const kind=sportGroup(r.sport);
        return `<li><button type="button" class="journal-row journal-calendar-item" data-card="${esc(r.key)}" aria-expanded="${key===r.key}" aria-controls="workoutCard">
          <span class="journal-calendar-icon" data-calendar-kind="${kind}"><svg viewBox="0 0 24 24" aria-hidden="true">${sportIcon[kind]}</svg></span>
          <span class="journal-row-text"><b dir="auto">${esc(r.title)}</b>${r.meta?`<span class="journal-meta">${esc(r.meta)}</span>`:''}</span>
          ${chevron}
        </button></li>`;
      }).join('')}</ul>`:''}`);
  }

  /** @param {string} key */
  function focusEntry(key){
    const row=[...day.querySelectorAll('button[data-card]')].find(b=>b instanceof HTMLButtonElement&&b.dataset.card===key);
    (row||dayButton(address.day))?.focus();
  }

  return {render,focusEntry};
}
