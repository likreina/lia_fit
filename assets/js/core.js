// Чистая логика дневника: форматирование, статистика, миграции данных,
// операции над состоянием. Без DOM — покрыто модульными тестами (tests/unit).
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const num=v=>{if(v===''||v==null)return null;const n=parseFloat(String(v).replace(',','.'));return isFinite(n)?n:null};
// Язык чисел и дат (см. i18n.js): десятичный разделитель и названия месяцев
let DEC=',',DFMT=null;
export function setLocale(loc){DEC=/^(en|zh|ar|he|ja|ko)/.test(loc)?'.':',';DFMT=/^ru/.test(loc)?null:new Intl.DateTimeFormat(loc,{day:'numeric',month:'long',timeZone:'UTC'})}
export const fmt=n=>n==null?'':String(Math.round(n*100)/100).replace('.',DEC);
export const dShort=iso=>iso.slice(8,10)+'.'+iso.slice(5,7);
export const MONTHS=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
export const dLong=iso=>DFMT?DFMT.format(new Date(iso.slice(0,10)+'T00:00:00Z')):+iso.slice(8,10)+' '+MONTHS[+iso.slice(5,7)-1];
export const e1=(w,r)=>w>0&&r>0?w*(1+Math.min(r,30)/30):null;
export const keyOf=it=>it.ex;
export function groups(W){
  const g=new Map();
  for(const w of W)for(const it of (w.items||[])){
    if(!it.ex)continue;const k=keyOf(it);
    if(!g.has(k))g.set(k,{key:k,ex:it.ex,gym:null,rows:[]});
    g.get(k).rows.push({...it,date:w.date,gym:w.gym,wid:w.id,ii:(w.items||[]).indexOf(it)});
  }
  for(const x of g.values()){
    x.rows.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);x.gyms=[...new Set(x.rows.map(r=>r.gym).filter(Boolean))];
    const wr=x.rows.filter(r=>r.w>0);x.weighted=wr.length>0;
    x.first=wr[0];x.last=wr[wr.length-1];
    x.best=wr.reduce((m,r)=>Math.max(m,e1(r.w,r.r)||0),0);
    const ss=new Map();for(const r of x.rows){const v=x.weighted?e1(r.w,r.r):r.r;if(v>0)ss.set(r.date,Math.max(ss.get(r.date)||0,v))}
    const sv=[...ss.entries()].sort((a,b)=>a[0]<b[0]?-1:1).map(e=>e[1]);x.chg=null;
    if(sv.length>=2){const k=Math.min(3,Math.floor(sv.length/2)),a=Math.max(...sv.slice(0,k)),b=Math.max(...sv.slice(-k));x.chg=b/a-1}
  }
  return [...g.values()].sort((a,b)=>a.key.localeCompare(b.key,'ru'));
}
export const raz=n=>(n%10>=2&&n%10<=4&&(n%100<12||n%100>14))?'раза':'раз';
export const sr=r=>`${r.s}×${r.r}`;
export const wtOf=it=>it.wt||(/на ногу/.test(it.n||'')?'leg':/на каждую руку|на руку/.test(it.n||'')?'arm':(it.ex==='Болгарские выпады'&&it.w>0)?'leg':'total');
export const WTL={total:'',leg:' на ногу',arm:' на руку'};
export const wTxt=r=>r.w!=null?fmt(r.w)+' кг'+WTL[wtOf(r)]:'';
export function recsOf(rows){const m=new Map();for(const r of rows){if(!(r.w>0))continue;const c=m.get(r.r);if(!c||r.w>c.w||(r.w===c.w&&r.date<c.date))m.set(r.r,r)}return [...m.values()].sort((a,b)=>a.r-b.r)}
export const lastTxt=r=>[sr(r),wTxt(r),r.l||''].filter(Boolean).join(' · ');
export const badge=c=>c==null?'<span class="flat">—</span>':`<span class="${c>0.001?'up':c<-0.001?'down':'flat'}">${c>0?'+':''}${Math.round(c*100)}%</span>`;
export function csv(W){
  const q=v=>{const s=String(v??'');return /[;"\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
  const L=[['Дата','Зал','Упражнение','Тренажёр','Подходы','Повторы','Вес кг','Вес считается','≈1ПМ','Уровень','Заметка'].join(';')];
  for(const w of [...W].sort((a,b)=>a.date<b.date?-1:1))for(const it of w.items||[])L.push([dShort(w.date)+'.'+w.date.slice(0,4),w.gym,it.ex,it.m?'да':'',it.s,it.r,fmt(it.w),{total:'общий',leg:'на ногу',arm:'на руку'}[wtOf(it)],fmt(e1(it.w,it.r)&&Math.round(e1(it.w,it.r)*10)/10),it.l,[it.v,it.n].filter(Boolean).join(' · ')].map(q).join(';'));
  return '﻿'+L.join('\r\n');
}
export const b64e=str=>{const b=new TextEncoder().encode(str);let x='';for(let i=0;i<b.length;i+=32768)x+=String.fromCharCode(...b.subarray(i,i+32768));return btoa(x)};
export const b64d=str=>new TextDecoder().decode(Uint8Array.from(atob(str.replace(/\s/g,'')),c=>c.charCodeAt(0)));
export const REN={'Присед в Смите узкие ноги':'Присед в Смите','Отведения на ягодицы, тренажёр':'Разведения на ягодицы, тренажёр','Отведения на ягодицы, рычажный тренажёр':'Разведения на ягодицы, рычажный тренажёр'};
// Вес в этих упражнениях записывался на одну руку/ногу (уточнено 05.12.2026): правим старые записи
// с «общим» весом; новые записи и сознательно выбранный «общий» после этой даты не трогаем
export const WTFIX={'Отведения вбок':'arm','Боковые отведения':'arm','Жим гантелей 45°':'arm','Y-подъемы':'arm',
  'Румынская с гантелями':'leg','Румынская на 1 ноге':'leg','Болгарские выпады':'leg','Жим одной ногой, блочный тренажёр':'leg',
  'Жим одной ногой, тренажёр 45° с блинами':'leg','Махи вбок на ягодицы':'leg','Скорпион':'leg','Скорпион (тренажёр)':'leg'},WTFIX_UNTIL='2026-12-05';
// Переименования залов: «Зал 1» — это HM
export const GREN={'Зал 1':'HM'};
export function migrate(list){let ch=false;const out=list.map(w=>{const gym=GREN[w.gym]||w.gym;let wc=gym!==w.gym;const items=(w.items||[]).map(it=>{let ex=REN[it.ex]||it.ex,m=it.m,v=it.v;
    if(ex==='Молитва на пресс'&&/рычаж/.test(v||'')){ex='Молитва на пресс, рычажный тренажёр';v='';m=true}
    let wt=it.wt;
    if(ex==='Молитва на пресс'){if(gym==='HM'){ex='Молитва на пресс, кроссовер';m=false}else if(gym==='DDX'){ex='Молитва на пресс, блочный тренажёр';m=true}}
    if(ex==='Жим одной ногой'){if(gym==='DDX')ex='Жим одной ногой, блочный тренажёр';else if(gym==='BF')ex='Жим одной ногой, тренажёр 45° с блинами'}
    if(ex==='Нижний блок (тренажёр)'&&gym==='DDX'){ex='Нижний блок, блочный тренажёр на обе руки';wt='total'}
    if(WTFIX[ex]&&w.date<=WTFIX_UNTIL&&(wt||'total')==='total')wt=WTFIX[ex];
    if(ex!==it.ex||m!==it.m||v!==it.v||wt!==it.wt){wc=true;return {...it,ex,m,v,wt}}return it});
  if(wc){ch=true;return {...w,gym,items}}return w});return [out,ch]}
export const up=(l,x)=>l.filter(w=>w.id!==x.id).concat([x]);
// Операции над состоянием {workouts, body, muscles?}; muscles — своя разметка мышц по упражнениям
export const applyOps=(st,ops)=>ops.reduce((S,o)=>{const w=S.workouts,b=S.body;switch(o.t){
  case 'all':{const r={...S,workouts:o.list,body:o.body||b};if(o.muscles)r.muscles=o.muscles;if(o.machines)r.machines=o.machines;for(const k of ['profile','food','water'])if(o[k])r[k]=o[k];return r}
  case 'up':return {...S,workouts:up(w,o.w)};
  // пачка тренировок (загрузка дневника): del — id, которые заменяются
  case 'ups':return {...S,workouts:o.list.reduce(up,w.filter(x=>!(o.del||[]).includes(x.id)))};case 'del':return {...S,workouts:w.filter(x=>x.id!==o.id)};
  case 'bup':return {...S,body:up(b,o.m)};case 'bdel':return {...S,body:b.filter(x=>x.id!==o.id)};
  case 'mc':return {...S,machines:up(S.machines||[],o.m)};
  case 'prof':return {...S,profile:{...(S.profile||{}),...o.p}};
  case 'fup':return {...S,food:up(S.food||[],o.e)};
  case 'fdel':return {...S,food:(S.food||[]).filter(x=>x.id!==o.id)};
  case 'wat':{const w={...(S.water||{})};if(o.ml>0)w[o.date]=o.ml;else delete w[o.date];return {...S,water:w}}
  case 'mus':{const m={...(S.muscles||{})};if(o.map)m[o.ex]=o.map;else delete m[o.ex];return {...S,muscles:m}}
  default:return S}},st);
// «Красивые» деления оси: шаг 1/2/2,5/5 × 10ⁿ, для целых величин (повторы) — только целые.
export function niceTicks(lo,hi,n=5,int=false){
  if(!(hi>lo)){lo-=1;hi+=1}
  const raw=(hi-lo)/Math.max(1,n-1),p=10**Math.floor(Math.log10(raw));
  let step=(int?[1,2,5,10]:[1,2,2.5,5,10]).map(m=>m*p).find(s=>s>=raw-1e-12);
  if(int)step=Math.max(1,Math.round(step));
  const r=v=>Math.round(v*1e6)/1e6,a=r(Math.floor(lo/step+1e-9)*step),b=r(Math.ceil(hi/step-1e-9)*step),ticks=[];
  for(let v=a;v<=b+step/1e6;v=r(v+step))ticks.push(v);
  return {lo:a,hi:b,step,ticks};
}
// Склонение: plural(5,'тренировка','тренировки','тренировок') → 'тренировок'
export const plural=(n,one,few,many)=>{const a=Math.abs(n)%100,b=a%10;return a>10&&a<20?many:b===1?one:b>=2&&b<=4?few:many};
// Сколько тренировок в неделю в среднем за последние 4 недели (до даты today включительно)
export function perWeek(W,today){const t=Date.parse(today),from=t-27*864e5;return W.filter(w=>{const d=Date.parse(w.date);return d>=from&&d<=t}).length/4}
// Рекорды тренировки: подходы, где расчётная сила (≈1ПМ) — или повторы без веса —
// больше, чем в любой более ранней тренировке с этим упражнением
export function prsOf(W,w){
  const res=[];
  for(const it of w.items||[]){
    const prev=W.filter(x=>x.id!==w.id&&x.date<w.date).flatMap(x=>(x.items||[]).filter(i=>i.ex===it.ex));
    if(!prev.length)continue;
    if(it.w>0){const best=Math.max(0,...prev.map(i=>e1(i.w,i.r)||0)),cur=e1(it.w,it.r);if(cur>best+1e-9)res.push({...it,kind:'e1',prev:best})}
    else if(!prev.some(i=>i.w>0)){const best=Math.max(0,...prev.map(i=>i.r||0));if(it.r>best)res.push({...it,kind:'reps',prev:best})}
  }
  return res;
}
