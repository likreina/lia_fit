// Выбор вида спорта и месяца на широком экране. Оба управляют теми же фильтрами,
// что чипы и поля «С даты / По дату», своего состояния у них нет.
import {esc} from '../core.js';
import {locale,t,tr} from '../i18n.js';

const lastDay=month=>new Date(Date.UTC(+month.slice(0,4),+month.slice(5,7),0)).getUTCDate();
const bounds=month=>[month+'-01',month+'-'+String(lastDay(month)).padStart(2,'0')];
const monthName=month=>{
  const name=new Intl.DateTimeFormat(locale(),{month:'long',year:'numeric',timeZone:'UTC'})
    .format(new Date(month+'-01T00:00:00Z')).replace(/\s*г\.$/,'');
  return name.charAt(0).toLocaleUpperCase(locale())+name.slice(1);
};
const fill=(select,options,value)=>{
  const html=options.map(([key,label])=>`<option value="${esc(key)}">${esc(label)}</option>`).join('');
  if(select._html!==html){select.innerHTML=html;select._html=html;}
  select.value=value;
};

export function journalSportSelect(select,options,value){
  if(!select)return;
  select.hidden=!options.length;
  fill(select,options.map(([key,label])=>[key,tr(label)]),value);
}

// Пока период не выбран, в поле стоит текущий месяц (макет «Журнал»): в свёрнутом списке видны именно его недели.
let allTime=false;
export function journalMonthSelect(select,records,from,to,month=''){
  if(!select)return;
  const months=[...new Set(records.map(w=>String(w.date||'').slice(0,7)).filter(m=>/^\d{4}-\d{2}$/.test(m)))];
  const current=months.find(m=>{const [a,b]=bounds(m);return a===from&&b===to});
  const custom=!current&&(from||to);
  select.hidden=!months.length;
  fill(select,[['',tr('Всё время')],...(custom?[['custom',tr('Свои даты')]]:[]),...months.map(m=>[m,monthName(m)])],
    current||(custom?'custom':!allTime&&months.includes(month)&&String(records[0]?.date).slice(0,7)===month?month:''));
}

export function bindJournalSelects({query:$,render,setSport,setExpanded}){
  $('#jsport')?.addEventListener('change',e=>{setSport(e.target.value);setExpanded(false);render()});
  $('#jmonth')?.addEventListener('change',e=>{
    if(e.target.value==='custom')return;
    allTime=!e.target.value;
    const [from,to]=e.target.value?bounds(e.target.value):['',''];
    $('#jf').value=from;$('#jt').value=to;setExpanded(false);
    $('#jf').dispatchEvent(new Event('change'));
  });
}

// «Период журнала»: Неделя / Месяц / Год / Свой и сетка месяцев. Свои даты не хранит —
// пишет в те же поля «С даты / По дату», которыми фильтруется журнал.
const iso=d=>d.toISOString().slice(0,10);
const weekOf=day=>{const d=new Date(day+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);const from=iso(d);d.setUTCDate(d.getUTCDate()+6);return [from,iso(d)]};
let custom=false, shownYear=null, lastRange='';
export function journalPeriodPicker(box,records,from,to,today){
  if(!box)return;
  const range=from+'|'+to;
  if(range!==lastRange){lastRange=range;shownYear=null;}
  const month=from.slice(0,7), year=from.slice(0,4);
  const [wf,wt]=weekOf(today);
  const mode=custom?'custom':!from&&!to?'month':from===wf&&to===wt?'week':bounds(month||'0000-01').join('|')===range?'month'
    :year&&range===year+'-01-01|'+year+'-12-31'?'year':'custom';
  const thisYear=+today.slice(0,4), y=shownYear??+(from||today).slice(0,4);
  const used=new Set(records.map(w=>String(w.date||'').slice(0,7)));
  const first=Math.min(thisYear,...[...used].filter(Boolean).map(m=>+m.slice(0,4)));
  const selected=mode==='month'?(month||(!allTime&&used.has(today.slice(0,7))?today.slice(0,7):'')):'';
  const short=m=>{const n=new Intl.DateTimeFormat(locale(),{month:'short',timeZone:'UTC'}).format(new Date(Date.UTC(2000,m,1))).replace('.','');return n.charAt(0).toLocaleUpperCase(locale())+n.slice(1,3)};
  const html=`<div class="seg jpmode" role="group" aria-label="${esc(tr('Период'))}" data-exclusive>${[['week','Неделя'],['month','Месяц'],['year','Год'],['custom','Свой']].map(([k,l])=>`<button type="button" data-jpm="${k}" aria-pressed="${k===mode}">${esc(tr(l))}</button>`).join('')}</div>
    <div class="jpyear"><button type="button" class="ghost" data-jpy="-1" aria-label="${esc(tr('Предыдущий год'))}"${y<=first?' disabled':''}>‹</button><b>${y}</b><button type="button" class="ghost" data-jpy="1" aria-label="${esc(tr('Следующий год'))}"${y>=thisYear?' disabled':''}>›</button></div>
    <div class="jpgrid" role="group" aria-label="${y}">${Array.from({length:12},(_,m)=>{const key=y+'-'+String(m+1).padStart(2,'0');return `<button type="button" data-jpmonth="${key}" aria-pressed="${key===selected}"${used.has(key)?'':' disabled'}>${esc(short(m))}</button>`}).join('')}</div>
    <p class="note">${esc(t('Серым — месяцы без тренировок в {0}.',y))}</p>`;
  if(box._html!==html){
    const focused=box.contains(document.activeElement)?document.activeElement:null;
    const key=focused&&['jpm','jpy','jpmonth'].find(k=>focused.dataset[k]!=null), value=key&&focused.dataset[key];
    box.innerHTML=html;box._html=html;
    if(key)box.querySelector(`[data-${key}="${value}"]`)?.focus({preventScroll:true});
  }
  box.dataset.mode=mode;box.dataset.year=y;box.dataset.today=today;
  box.closest('.jsumbox')?.classList.toggle('jp-custom',mode==='custom');
}
export function bindJournalPeriodPicker({query:$,render,setExpanded}){
  const box=$('#jpick');
  if(!box)return;
  const set=([from,to])=>{$('#jf').value=from;$('#jt').value=to;setExpanded(false);$('#jf').dispatchEvent(new Event('change'))};
  box.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b||b.disabled)return;
    const today=box.dataset.today, y=+box.dataset.year;
    if(b.dataset.jpy){shownYear=y+(+b.dataset.jpy);render();return}
    custom=b.dataset.jpm==='custom';
    if(b.dataset.jpmonth){allTime=false;set(bounds(b.dataset.jpmonth))}
    else if(b.dataset.jpm==='week')set(weekOf(today));
    else if(b.dataset.jpm==='month'){allTime=false;set(bounds(today.slice(0,7)))}
    else if(b.dataset.jpm==='year')set([y+'-01-01',y+'-12-31']);
    else render();
  });
  $('#jr').addEventListener('click',()=>{custom=false});
}
