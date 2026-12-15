import {esc} from '../core.js';
import {locale} from '../i18n.js';
import {wellnessText as text} from './wellness-copy.js';

const stamp=iso=>new Date(iso+'T00:00:00Z');
const shift=(iso,days)=>new Date(+stamp(iso)+days*864e5).toISOString().slice(0,10);

export function foodWeek(day){
  const first=shift(day,-((stamp(day).getUTCDay()+6)%7));
  return Array.from({length:7},(_,i)=>shift(first,i));
}

export function foodWeekHTML(day, entries){
  const logged=new Set(entries.map(entry=>entry.date));
  const short=new Intl.DateTimeFormat(locale(),{weekday:'short',timeZone:'UTC'});
  const full=new Intl.DateTimeFormat(locale(),{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'});
  return foodWeek(day).map(date=>{
    const d=stamp(date),marked=logged.has(date);
    return `<button type="button" data-food-date="${date}" aria-pressed="${date===day}" aria-label="${esc(full.format(d)+' · '+text(marked?'Есть записи':'Нет записей'))}"><small>${esc(short.format(d))}</small><b>${d.getUTCDate()}</b><span class="ux-food-mark" aria-hidden="true"${marked?'':' hidden'}></span></button>`;
  }).join('');
}
