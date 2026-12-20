// Journal list presentation; detail bodies are built lazily for the selected entry.
import {dLong,esc} from '../core.js';
import {locale,getLang,tr} from '../i18n.js';
import {fromAct,sportOf} from '../session.js';
import {actCard} from '../activity-ui.js';
import {journalDuration} from './journal-units.js';
import {projectJournalWeeks,renderJournalWeekGroups} from './journal-week-groups.js';
import {renderJournalStrengthDetail,renderJournalStrengthPreview} from './journal-workout-detail.js';

export const journalKey=w=>w._act?'activity:'+w.id:String(w.id);
export const journalPresentation=(w,can,machines,weight)=>w._act?actCard(w,can,weight):strengthJournal(w,machines,can);
function strengthJournal(w, machines, can) {
  const items=w.items||[], named=String(w.title||w.name||'').trim(), title=named||tr('Тренировка');
  const dur=journalDuration(w.sec>0?w.sec:(w.dur||w.min||0)*60,'strength'), date=dLong(w.date);
  const stats=[items.length?tr(items.length+' упр.'):'',dur,w.arch?tr('архив'):''].filter(Boolean);
  return {title,named:Boolean(named),literal:Boolean(named),date,stats,body:()=>renderJournalStrengthDetail(w,machines,can,named)};
}
export function renderJournalRows(records, allFiltered, can, machines, weight) {
  const entries=new Map();
  // Archive 04 uses bar / runner / heart for strength / running / other.
  const icons={
    strength:'<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
    run:'<circle cx="14" cy="4.5" r="1.5"/><path d="M6 20l4-5 3 2 1-5 3 3h3M10 9l3-2 2 3"/>',
    other:'<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  };
  const formatter=new Intl.DateTimeFormat(locale(),{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
  const numbers=new Intl.NumberFormat(locale());
  const seconds=new Intl.NumberFormat(locale(),{style:'unit',unit:'second',unitDisplay:'short'});
  // Same source as the row duration. Do not infer unrecorded workout time
  // from blocks, pace, rest, archived metadata, or the displayed item count.
  const facts=allFiltered.map(w=>({date:w.date,
    durationSeconds:Number(w._act?fromAct(w).dur:w.sec>0?w.sec:(w.dur||w.min||0)*60)}));
  const shown=records.map(workout=>({date:workout.date,workout}));
  const groups=projectJournalWeeks(shown,facts);
  const formatDate=iso=>new Date(iso+'T00:00:00Z');
  const html=renderJournalWeekGroups(groups,{
    formatRange:(start,end)=>formatter.formatRange(formatDate(start),formatDate(end)),
    formatSummary:(count,duration)=>numbers.format(count)+(duration==null?'':' · '+
      (duration<60?seconds.format(duration):journalDuration(duration,'strength'))),
    undatedLabel:{ru:'Без даты',en:'Undated',de:'Ohne Datum'}[getLang()]||'—',
    renderRow:({workout:w})=>{
      const key=journalKey(w),e=journalPresentation(w,can,machines,weight);
      entries.set(key,e);
      const sport=sportOf(w._act?w._sp:'strength'), label=tr(sport.n);
      const kind=sport.id==='strength'||sport.id==='run'?sport.id:'other';
      const name=e.title.toLocaleLowerCase(locale());
      const sportText=[sport.n,label].some(value=>value.toLocaleLowerCase(locale())===name)?'':
        `<span class="sr">${esc(label)}</span>`;
      const text=[e.date,...e.stats].filter(Boolean).join(' · ');
    return `<li><article class="journal-item wkc${w._act?' wact':''}" data-id="${esc(w.id)}"${w._act?' data-aid="'+esc(w.id)+'"':''}>
      <button type="button" class="journal-row" data-card="${esc(key)}" aria-expanded="false" aria-controls="workoutCard">
        <span class="journal-row-sport" data-journal-sport-mark="${kind}" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false">${icons[kind]}</svg></span>
        <span class="journal-row-text"><b${e.literal?' translate="no"':''}>${esc(e.title)}</b><span class="journal-meta">${esc(text)}</span>${sportText}</span>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m6 4 4 4-4 4"/></svg>
      </button>${w._act?'':renderJournalStrengthPreview(w.items||[])}</article></li>`;
    },
  });
  return {html,entries};
}
