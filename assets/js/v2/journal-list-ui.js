// Journal list presentation; detail bodies are built lazily for the selected entry.
import {dLong,esc,workoutTon,workoutTonUnsure} from '../core.js';
import {fmtTon} from '../muscles.js';
import {locale,getLang,tr} from '../i18n.js';
import {fromAct,sportOf} from '../session.js';
import {actCard} from '../sections/workout/activity-ui.js';
import {journalDuration} from './journal-units.js';
import {projectJournalWeeks,renderJournalWeekGroups} from './journal-week-groups.js';
import {renderJournalStrengthDetail,renderJournalStrengthPreview,exerciseCount} from './journal-workout-detail.js';

export const plural=(n,one,few,many)=>{const m=n%10,h=n%100;return m===1&&h!==11?one:m>=2&&m<=4&&(h<12||h>14)?few:many};
const yearless=()=>new Date().getFullYear();
export const weekRange=(start,end)=>new Intl.DateTimeFormat(locale(),
  {day:'numeric',month:'long',...(+start.slice(0,4)===yearless()&&+end.slice(0,4)===yearless()?{}:{year:'numeric'}),timeZone:'UTC'})
  .formatRange(new Date(start+'T00:00:00Z'),new Date(end+'T00:00:00Z'));
export function weekSummary(count,duration){
  const seconds=new Intl.NumberFormat(locale(),{style:'unit',unit:'second',unitDisplay:'short'});
  const amount=tr(`${new Intl.NumberFormat(locale()).format(count)} ${plural(count,'тренировка','тренировки','тренировок')}`);
  return amount+(duration==null?'':' · '+(duration<60?seconds.format(duration):journalDuration(duration,'strength')));
}
export const recordSeconds=w=>Number(w._act?fromAct(w).dur:w.sec>0?w.sec:(w.dur||w.min||0)*60);

// Строка списка: упражнений, длительность, тоннаж — дата стоит отдельной колонкой.
function rowFacts(w,e){
  if(w._act)return e.stats;
  const n=exerciseCount(w.items),ton=workoutTon(w);
  return [n?tr(`${n} ${plural(n,'упражнение','упражнения','упражнений')}`):'',...e.stats.slice(n?1:0),
    // Неполный тоннаж в списке не показываем: в карточке тренировки он с пояснением.
    ton>0&&!workoutTonUnsure(w)?fmtTon(ton):''].filter(Boolean);
}
function dayColumn(iso){
  const day=new Date(iso+'T00:00:00Z');
  if(!Number.isFinite(+day))return ['',''];
  const weekday=new Intl.DateTimeFormat(locale(),{weekday:'short',timeZone:'UTC'}).format(day);
  return [weekday.charAt(0).toLocaleUpperCase(locale())+weekday.slice(1),String(day.getUTCDate())];
}
export const journalKey=w=>w._act?'activity:'+w.id:String(w.id);
export const journalPresentation=(w,can,machines,weight)=>w._act?actCard(w,can,weight):strengthJournal(w,machines,can);
function strengthJournal(w, machines, can) {
  const items=w.items||[], named=String(w.title||w.name||'').trim(), title=named||tr('Тренировка');
  const dur=journalDuration(w.sec>0?w.sec:(w.dur||w.min||0)*60,'strength'), date=dLong(w.date);
  const stats=[items.length?tr(exerciseCount(items)+' упр.'):'',dur,w.arch?tr('архив'):''].filter(Boolean);
  return {title,named:Boolean(named),literal:Boolean(named),date,stats,body:()=>renderJournalStrengthDetail(w,machines,can,named)};
}
export function renderJournalRows(records, allFiltered, can, machines, weight) {
  const entries=new Map();
  // Same source as the row duration. Do not infer unrecorded workout time
  // from blocks, pace, rest, archived metadata, or the displayed item count.
  const facts=allFiltered.map(w=>({date:w.date,durationSeconds:recordSeconds(w)}));
  const shown=records.map(workout=>({date:workout.date,workout}));
  const groups=projectJournalWeeks(shown,facts);
  const html=renderJournalWeekGroups(groups,{
    formatRange:weekRange,
    formatSummary:weekSummary,
    undatedLabel:{ru:'Без даты',en:'Undated',de:'Ohne Datum'}[getLang()]||'—',
    renderRow:({workout:w})=>{
      const key=journalKey(w),e=journalPresentation(w,can,machines,weight);
      entries.set(key,e);
      const sport=sportOf(w._act?w._sp:'strength'), label=tr(sport.n);
      const kind=sport.id==='strength'||sport.id==='run'?sport.id:'other';
      // Без своего названия карточка называет вид: «Тренировка · Силовые».
      const plain=!w._act&&!e.named;
      const title=plain?e.title+' · '+label:e.title;
      const name=e.title.toLocaleLowerCase(locale());
      const sportText=plain||[sport.n,label].some(value=>value.toLocaleLowerCase(locale())===name)?'':
        `<span class="sr">${esc(label)}</span>`;
      const [weekday,day]=dayColumn(w.date);
      return `<li><article class="journal-item wkc${w._act?' wact':''}" data-id="${esc(w.id)}"${w._act?' data-aid="'+esc(w.id)+'"':''}>
      <button type="button" class="journal-row" data-card="${esc(key)}" aria-expanded="false" aria-controls="workoutCard">
        <span class="journal-row-date" data-journal-sport-mark="${kind}" aria-hidden="true"><span>${esc(weekday)}</span><span class="journal-row-day">${esc(day)}</span></span>
        <span class="journal-row-text"><b${e.literal?' translate="no"':''}>${esc(title)}</b><span class="sr">${esc(e.date)}</span><span class="journal-meta">${esc(rowFacts(w,e).join(' · '))}</span>${sportText}</span>
        <svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m6 4 4 4-4 4"/></svg>
      </button>${w._act?'':renderJournalStrengthPreview(w.items||[])}</article></li>`;
    },
  });
  return {html,entries};
}
