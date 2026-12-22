// Выбор вида спорта и месяца на широком экране. Оба управляют теми же фильтрами,
// что чипы и поля «С даты / По дату», своего состояния у них нет.
import {esc} from '../core.js';
import {locale,tr} from '../i18n.js';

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
