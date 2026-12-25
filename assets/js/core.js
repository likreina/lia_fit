import {resolve, compKey, isAssistW, famName, weightPolicy} from './exercises.js';
import {repFactor} from './engine/rep-curve.js';
import {completeProgramSlot,movePlanDate, setRestDay} from './program-schedule.js';
import {completeSportOccurrence,updateSportSchedule} from './sport-schedule.js';
import {upsertSportPlan} from './sport-plan.js';
import {applySportSettings} from './sport-settings.js';
import {applyTrainingPreference} from './training-preferences.js';
import {applyRoundRun} from './sport-round-run.js';
import {loadOf, repsOf} from './engine/load.js';
export {weightPolicy} from './exercises.js';
// Чистая логика дневника: форматирование, статистика, миграции данных,
// операции над состоянием. Без DOM — покрыто модульными тестами (tests/unit).
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const num=v=>{if(v===''||v==null)return null;const n=parseFloat(String(v).replace(',','.'));return isFinite(n)?n:null};
// Язык чисел и дат (см. i18n.js): десятичный разделитель и названия месяцев
let DEC=',',DFMT=null,DMON=null,DSINCE=null;
export function setLocale(loc){DEC=/^(en|zh|ar|he|ja|ko)/.test(loc)?'.':',';DFMT=/^ru/.test(loc)?null:new Intl.DateTimeFormat(loc,{day:'numeric',month:'long',timeZone:'UTC'});DMON=/^ru/.test(loc)?null:new Intl.DateTimeFormat(loc,{month:'short',year:'2-digit',timeZone:'UTC'});DSINCE=/^ru/.test(loc)?null:new Intl.DateTimeFormat(loc,{month:'long',year:'numeric',timeZone:'UTC'})}
export const fmt=n=>n==null?'':String(Math.round(n*100)/100).replace('.',DEC);
// год показываем, только если дата не из текущего года (история за прошлые годы)
const otherY=iso=>+iso.slice(0,4)!==new Date().getFullYear();
// результат безопасен для разметки: дата может прийти из поля ввода или файла (CodeQL js/xss-through-dom);
// у настоящей даты экранировать нечего, поэтому и в тексте вывод не меняется
export const dShort=iso=>esc(iso.slice(8,10)+'.'+iso.slice(5,7)+(otherY(iso)?'.'+iso.slice(2,4):''));
// подпись оси времени: на длинных отрезках (больше года) — «мар 21», иначе дата
export const dAxis=(iso,spanDays)=>spanDays>370?(DMON?DMON.format(new Date(iso.slice(0,10)+'T00:00:00Z')):['янв','фев','мар','апр','май','июн','июл','авг','сен','окт','ноя','дек'][+iso.slice(5,7)-1]+' '+iso.slice(2,4)):dShort(iso);
// «с июля 2021» / «since July 2021» — начало дневника в шапке
export const dSince=iso=>DSINCE?DSINCE.format(new Date(iso.slice(0,10)+'T00:00:00Z')):MONTHS[+iso.slice(5,7)-1]+' '+iso.slice(0,4);
export const MONTHS=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
export const dLong=iso=>(DFMT?DFMT.format(new Date(iso.slice(0,10)+'T00:00:00Z')):+iso.slice(8,10)+' '+MONTHS[+iso.slice(5,7)-1])+(otherY(iso)?' '+iso.slice(0,4):'');
// ≈1ПМ по формуле Бжицки: 36/(37−r). Она честнее к многоповторным подходам (15×15 кг ≥ 6×20 кг);
// после 20 повторов рост замедляется линейно, а больше 50 повторов не учитываются
export const e1k=repFactor;
export const e1=(w,r)=>w>0&&r>0?w*e1k(r):null;
// Силовой 1ПМ считаем только по подходам до 10 повторов: на 15–20 формулы сильно завышают максимум.
// Подходы длиннее 10 — это выносливость, у них свои рекорды (вес на это число повторов).
export const E1_MAX=10;
export const e1s=(w,r)=>r>0&&r<=E1_MAX?e1(w,r):null;
export const prTxt=p=>p.kind==='assist'?`помощь ${fmt(p.aw)} кг × ${p.r}`:p.kind==='reps'?repT(p.r,p.ex)+(p.aw!=null?` с помощью ${fmt(p.aw)} кг`:''):`${fmt(p.w)} кг × ${p.r}`;
// Прогресс упражнения — по расчётному 1ПМ: вес и повторы приводятся к одному максимуму,
// поэтому тяжёлые подходы на 4 и лёгкие на 12 сравнимы (периодизация не искажает итог).
// Берётся лучший подход из первых k тренировок и из последних k. Рядом — тоннаж за тренировку.
// Для упражнений без веса — по повторам.
export function repProgress(rows,k=3){
  // R-02: ≈1ПМ — только по подходам до 10 повторов (как везде). Если таких меньше двух тренировок,
  // длинные подходы сравниваются по рабочему весу (без пересчёта в 1ПМ) — kind:'w'
  const wt=rows.some(r=>r.w>0),all=rows.filter(r=>r.r>0&&(!wt||r.w>0)),st=wt?all.filter(r=>r.r<=E1_MAX):all,useE=!wt||new Set(st.map(r=>r.date)).size>=2,use=useE?st:all,D=new Map();
  for(const r of use){const v=wt?(useE?e1(r.w,r.r):r.w):r.r,t=wt?tonOf(r.w1!=null?{...r,w:r.w1}:r):(r.s||1)*r.r,c=D.get(r.date);
    if(!c)D.set(r.date,{best:{...r,v},ton:t,all:[r]});else{c.ton+=t;c.all.push(r);if(v>c.best.v)c.best={...r,v}}}
  const s=[...D.entries()].sort((x,y)=>x[0]<y[0]?-1:1).map(x=>x[1]);
  if(s.length<2)return null;
  const q=Math.max(1,Math.min(k,Math.floor(s.length/2))),mx=a=>a.reduce((m,x)=>x.best.v>m.v?x.best:m,a[0].best),av=a=>a.reduce((t,x)=>t+x.ton,0)/a.length;
  let A=mx(s.slice(0,q)),Z=mx(s.slice(-q)),pct=Z.v/A.v-1;const ta=av(s.slice(0,q)),tz=av(s.slice(-q));
  // F-03: длинные подходы (без ≈1ПМ) сравниваются только на одинаковое число повторов: 20×15 → 30×11 — не «+50 %».
  // Пара — наибольшее общее число повторов в первых и последних тренировках; нет пары — процента нет.
  if(wt&&!useE){const top=a=>{const m=new Map();for(const x of a)for(const r of [x.best,...(x.all||[])])if(!m.has(r.r)||r.w>m.get(r.r).w)m.set(r.r,r);return m},a=top(s.slice(0,q)),z=top(s.slice(-q)),rr=[...a.keys()].filter(r=>z.has(r)).sort((x,y)=>y-x)[0];
    if(rr!=null){A={...a.get(rr),v:a.get(rr).w};Z={...z.get(rr),v:z.get(rr).w};pct=A.w>0?Z.w/A.w-1:null}else pct=null}
  return {pct,first:A,last:Z,dw:wt?Math.round((Z.w-A.w)*100)/100:null,e1a:wt&&useE?A.v:null,e1z:wt&&useE?Z.v:null,by:wt?(useE?'e1':'w'):'r',ton:ta>0?tz/ta-1:null,tonA:ta,tonZ:tz,weighted:wt,n:s.length};
}
// Тренировка на сегодня уже сделана — похвала по полу из анкеты
export const doneToday=sex=>sex==='m'?'Ты уже потренировался сегодня — молодец! 💪':sex==='f'?'Ты уже потренировалась сегодня — умница! 💪':'Сегодняшняя тренировка сделана — так держать! 💪';
export const keyOf=it=>it.ex;
// Текущий дневник без архивной истории
export const live=W=>W.filter(w=>!w.arch);
// R-01: основная группа — семейство упражнения (fid): синонимы и варианты одного упражнения — в одной
// карточке. Рост, лучший результат и рекорды считаются только внутри одного ряда сопоставимости
// (compKey: вариант, тренажёр или зал, число гантелей, степ, опора, помощь) — по ряду последней записи.
// Переход 10 кг × 8 без степа → 8 кг × 8 со степа — это два ряда, а не «−20 % силы».
// Неуточнённый вес (неизвестно число гантелей) в расчёты не входит; вес на гравитроне — помощь.
// Expand only for calculations. History and editing keep the original item and index.
export function workoutFacts(item){
  if(!Array.isArray(item.sets)||!item.sets.length)return [item];
  const base={...item};
  delete base.sets;
  delete base.w1;
  return item.sets.filter(Boolean).map(set=>({...base,...set,s:1,w:set.w??item.w??null,r:set.r??item.r??null,
    wu:!!(item.wu||set.wu||set.k==='w')}));
}
// P-3 (A1): строки истории одной тренировки (внешний вес, ключ сопоставимости, неоднозначность, помощь) строятся
// один раз на объект тренировки. Тренировки не меняются на месте (applyOps, applyRemoteOps возвращают новые
// объекты), поэтому кэш по ссылке не устаревает: правка, архив, смена условий и синхронизация дают новый объект.
// Строки заморожены — вызывающий код копирует их ({...r}), а не меняет.
const GRX=new WeakMap();
function gRows(w){
  let L=GRX.get(w);if(L)return L;L=[];const items=w.items||[];
  for(let ii=0;ii<items.length;ii++){const it=items[ii];if(!it.ex)continue;
    L.push([resolve(it).fid,it.ex,Object.freeze({...asExt(it),date:w.date,gym:w.gym,wid:w.id,ii:items.indexOf(it),ck:compKey(it,w.gym),amb:ndAmb(it),asW:isAssistW(it),...(w.arch?{arch:true}:{})})])}
  GRX.set(w,L);return L;
}
export function groups(W){
  const g=new Map();
  for(const w of W)for(const [k,ex,row] of gRows(w)){
    if(!g.has(k))g.set(k,{key:k,ex,gym:null,rows:[],names:new Set()});
    const x=g.get(k);x.names.add(ex);x.rows.push(row);
  }
  for(const x of g.values()){
    x.rows.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);x.gyms=[...new Set(x.rows.map(r=>r.gym).filter(Boolean))];
    // название карточки: одно название — оно; несколько синонимов/вариантов — название семейства
    x.ex=x.names.size>1?(famName(x.key)||x.rows[x.rows.length-1].ex):x.ex;
    // архивные записи (w.arch) видны в истории, но не участвуют в рекордах и динамике
    // разминочные подходы (wu) видны в истории, но не влияют на рекорды и прогресс
    // гравитрон: вписанный вес — помощь (aw); в силовые расчёты он не входит (w:0), но сравнение по помощи идёт отдельно
    const calc=r=>r.asW?{...r,aw:+(r.w1??r.w)||0,w:0}:r;
    const cur=(x.rows.some(r=>!r.arch)?x.rows.filter(r=>!r.arch):x.rows).flatMap(workoutFacts)
      .filter(r=>!r.wu&&!r.amb&&!ndAmb(r))
      .map(r=>calc({...asExt(r),ck:compKey(r.w1!=null?{...r,w:r.w1}:r,r.gym),asW:isAssistW(r)}));x.arch=!x.rows.some(r=>!r.arch);
    // ряды сопоставимости, свежий — первым
    const S=new Map();for(const r of cur){if(!S.has(r.ck))S.set(r.ck,[]);S.get(r.ck).push(r)}
    x.series=[...S.entries()].map(([ck,rows])=>({ck,rows,last:rows[rows.length-1].date})).sort((a,b)=>a.last<b.last?1:a.last>b.last?-1:0);
    const main=x.series[0]?.rows||[];
    const wr=main.filter(r=>r.w>0);x.weighted=wr.length>0||x.rows.some(r=>r.w>0&&!r.asW);
    x.first=wr[0];x.last=wr[wr.length-1]||x.rows.filter(r=>r.w>0).pop();
    x.best=wr.reduce((m,r)=>Math.max(m,e1s(r.w,r.r)||0),0);
    // П-5: у гравитрона одна история при любой помощи; процент повторов честен только при одной помощи
    const rp=main.some(r=>r.asW)&&new Set(main.map(r=>r.aw)).size>1?null:repProgress(main);x.chg=rp?rp.pct:null;
  }
  return [...g.values()].sort((a,b)=>a.ex.localeCompare(b.ex,'ru'));
}
export const raz=n=>(n%10>=2&&n%10<=4&&(n%100<12||n%100>14))?'раза':'раз';
// Статические упражнения (планка, вис, стульчик, вакуум): в поле «повторы» — секунды удержания
export const HOLD_RE=/планк|удержан|^вис\b|вис на|стульчик|вакуум|уголок|hollow|plank|wall sit/i;
export const isHold=ex=>HOLD_RE.test(String(ex||''));
export const secT=s=>{s=Math.round(+s||0);const m=Math.floor(s/60),x=s%60;return m?`${m} мин${x?` ${x} с`:''}`:`${x} с`};
// План упражнения на время: «3×45» дополняется единицей, иначе 45 читается как повторы.
export const planCount=(ex,text)=>isHold(ex)&&/^\s*\d+\s*[×x]\s*\d+\s*$/.test(text)?`${text} ${['en','de'].includes(globalThis.document?.documentElement.lang)?'s':'с'}`:String(text||'');
export const repT=(r,ex)=>isHold(ex)?secT(r):`${r} повт.`;
export const sr=r=>isHold(r.ex)?`${r.s} × ${secT(r.r)}`:`${r.s}×${r.r}`;
export const wtOf=it=>weightPolicy(it).wt;
export const WTL={total:'',leg:' на ногу',arm:' на руку'};
// Резинки для подтягиваний: помощь в кг (диапазон производителя), в расчётах — середина диапазона
/** @type {Array<[string, string, number, number, string]>} резинки: код, название, кг от, кг до, цвет */
export const BANDS=[['orange','Оранжевая / жёлтая',2,15,'#f29b30'],['red','Красная',5,22,'#d8413a'],['purple','Фиолетовая',12,36,'#7b4bb3'],['green','Зелёная',17,54,'#2f9a57'],['blue','Синяя / чёрная',23,77,'#2c4f9e']];
const BAND_RE={orange:/оранж|жёлт|желт|orange|yellow/i,red:/красн|\bred\b/i,purple:/фиолет|purple/i,green:/зелён|зелен|green/i,blue:/син|чёрн|черн|blue|black/i};
export const bandOf=it=>{const t=String(it?.band||it?.l||'');if(BANDS.some(b=>b[0]===t))return t;for(const [k,re] of Object.entries(BAND_RE))if(re.test(t))return k;return null};
export const bandHelp=k=>{const b=BANDS.find(x=>x[0]===k);return b?(b[2]+b[3])/2:0};
// ---- Единый учёт веса. В записи хранится то, что вписано (it.w), — исходные значения не меняются.
// nd — сколько гантелей (снарядов) держишь: при «вес на руку» вписан вес одной гантели.
// Внешний вес подхода = вес одной × число гантелей. Стороны — сколько раз подход делается
// (на каждую ногу / руку): они входят в тоннаж, но не в рабочий вес и не в ≈1ПМ.
// Число гантелей — только явное: из записи (nd) или из текста («две гантели», «одной гантелью»;
// опора рукой — одна гантель). Если неизвестно, вес не удваивается: записано 5 кг — считаем 5 кг,
// а запись помечается «уточнить» (ndAmb) — повторный аудит 1А/1Б, раздел 16.
// Стороны — отдельно от формата веса: одностороннее упражнение (болгарские, выпады, жим одной ногой)
// делается на обе стороны и в Смите с общим весом тоже (раздел 11.2). Явное sd в записи важнее.
export const ndOf=it=>{const p=weightPolicy(it);return p.wt==='arm'&&p.limbs!=='each'?p.count??1:1};
const ambiguousFact=it=>{const p=weightPolicy(it);return it.w>0&&p.wt==='arm'&&p.countSelectable&&p.count==null&&p.limbs!=='each'};
export const ndAmb=it=>!!it&&workoutFacts(it).some(f=>!f.wu&&ambiguousFact(f));
// ≈1ПМ записи: внешний вес; не считается по противовесу гравитрона и при неизвестном числе гантелей (F-01, F-02).
// A1-D02: у записи с подходами sets[] (пирамида) — лучший ≈1ПМ рабочих подходов, разминка (wu, k:'w') не входит
export const e1Rec=it=>{if(!it||it.wu||isAssistW(it)||ndAmb(it))return null;if(!it.sets?.length)return e1s(extW(it),it.r);let b=null;for(const f of workoutFacts(it)){if(f.wu)continue;const v=e1s(extW(f),f.r);if(v!=null&&(b==null||v>b))b=v}return b};
// ≈1ПМ строки карточки (asExt: вес уже внешний, исходный — в w1)
export const e1Row=r=>e1Rec(r&&r.w1!=null?{...r,w:r.w1}:r);
// Единая функция нагрузки ядра. Число на тренажёре здесь остаётся именно числом из дневника;
// физическую калибровку без данных о тренажёре не предполагаем.
/** @returns {import('./engine/types.js').Rec} расчетный контекст одного подхода */
const factMode=it=>{
  const p=weightPolicy(it);
  const eq=p.machine?'mc':'db';
  return {ref:{wid:'',i:0},date:'',name:it.ex,fid:p.exercise,cond:{},sets:[],machine:null,eq,limbs:p.limbs,repsMode:it.sd===1?'total':'perSide',gym:'',note:{wt:p.notation,nd:p.count??(p.countSelectable?null:1),bar:null}};
};
export const exactExtW=it=>it?.w>0?loadOf(factMode(it),it).v:(it?.w??null);
// Общий вес фактически используемых снарядов не обязательно совпадает с весом на сторону.
export const externalWeight=it=>{const w=exactExtW(it);const p=weightPolicy(it);return w>0&&p.sideRaise&&p.count===2?w*2:w};
// Старые карточки отображают исходный вес и пометку «уточнить», не пустую строку.
export const extW=it=>exactExtW(it)??it?.w??null;
export const sidesOf=it=>it?.sd===1||it?.sd===2?it.sd:weightPolicy(it).limbs==='both'?1:2;
// тоннаж записи: подходы × повторы × внешний вес × стороны (по каждому подходу, если они записаны отдельно).
// Разминка (запись wu или подход k:'w') в тоннаж не входит — решение владелицы 17.12.2026, A1-D04, как П-11 у движка
// F-02: вес на гравитроне — помощь (противовес), а не поднятый вес: в тоннаж не входит
// R16: при неизвестном числе гантелей тоннаж неизвестен (null), а не считается по одной гантели
// A1-D04: рабочие подходы записи — одна функция для тоннажа, журнала, XLSX и счётчиков. Разминка — строка `wu`,
// подход `wu` или `k: 'w'`. Пропущенные в подходе вес и повторы берутся из строки записи (пропуск — undefined/null,
// явный 0 остаётся 0). Без sets[]: s × (w, r); s не указано — один подход, если есть вес или повторы.
export const workSets=it=>{if(!it||it.wu)return [];if(it.sets?.length)return it.sets.filter(x=>x&&x.k!=='w'&&!x.wu).map(x=>({...x,w:x.w??it.w??null,r:x.r??it.r??null}));
  const n=+it.s>0?Math.floor(+it.s):(+it.w>0||+it.r>0?1:0);return Array.from({length:n},()=>({w:it.w??null,r:it.r??null}))};
export const tonnageDetail=it=>{
  const result={total:0,left:0,right:0,shared:0,inclineLeft:0,inclineRight:0};
  for(const x of workSets(it)){
    const f={...it,...x,sets:undefined};
    if(isAssistW(f)||!(f.w>0))continue;
    const policy=weightPolicy(f),mode=factMode(f),load=loadOf(mode,f);
    if(!load.exact)return null;
    for(const {side,r} of repsOf(mode,f)){
      const t=(load.v??0)*r*(side==='B'&&f.sd===2?2:1);
      result.total+=t;
      if(side==='L')result.left+=t;else if(side==='R')result.right+=t;else result.shared+=t;
      if(policy.exercise==='incline_press'&&policy.standard){
        if(side==='L')result.inclineLeft+=t;
        else if(side==='R')result.inclineRight+=t;
        else if(policy.count===2){result.inclineLeft+=t/2;result.inclineRight+=t/2;}
      }
    }
  }
  return result;
};
export const tonOf=it=>tonnageDetail(it)?.total??null;
// Силовой тоннаж учитывает только внешнее отягощение.
export const workoutTon=w=>(w.items||[]).reduce((sum,i)=>sum+tonOf(i),0);
// Сколько записей не вошло в тоннаж тренировки из-за неизвестного веса (A1-D03): сумма без них неполная, а не ноль.
export const workoutTonUnsure=w=>(w.items||[]).reduce((n,i)=>n+(tonOf(i)==null?1:0),0);
// старое имя: нагрузка на ногу в болгарских — то же, что внешний вес
export const legFromArms=r=>weightPolicy(r).carry&&r.w>0?exactExtW(r):null;
export const strengthWeightType=r=>{const p=weightPolicy(r);return p.carry||p.wt==='leg'?'leg':p.sideRaise||p.wt==='arm'&&p.limbs==='each'?'arm':'total'};
export const enteredWeightLabel=r=>{const p=weightPolicy(r);return p.input==='implement'?'за гантель':p.input==='perSide'?(p.side==='leg'?'на ногу':'на руку'):'общий'};
// Для выгрузки сохраняем исходную единицу измерения и подтверждённое количество, не производный вес.
export const exportedWeightLabel=r=>{
  if(isAssistW(r))return 'помощь';
  const p=weightPolicy(r),label=enteredWeightLabel(r);
  const confirmed = r.nd===1||r.nd===2 ? r.nd : p.fixedCount;
  return confirmed&&(p.wt==='arm'||p.wt==='total')?`${label} · ${confirmed===1?'1 гантель':'2 гантели'}`:label;
};
export const wTxt=r=>{const w=r.w1??r.w;if(w==null||!(Number(w)>0))return '';const p=weightPolicy(r),n=ndOf(r);if(p.carry&&w>0){const load=exactExtW({...r,w});return load==null?`${fmt(w)} кг за гантель`:`${fmt(load)} кг на ногу`;}return n===2&&w>0?`${fmt(w)} кг × 2 гантели = ${fmt(w*2)} кг`:fmt(w)+' кг'+(WTL[p.wt]??'')};
// строки истории → строки с внешним весом (w) и вписанным (w1): все расчёты силы — по внешнему весу
export const asExt=r=>{if(r&&r.w1!=null)return r;const w=extW(r);return w===r.w?r:{...r,w1:r.w,w}};
export function recsOf(rows){const m=new Map();for(const r0 of rows.flatMap(workoutFacts)){if(r0.wu||ndAmb(r0))continue;const r=asExt(r0);if(!(r.w>0))continue;const c=m.get(r.r);if(!c||r.w>c.w||(r.w===c.w&&r.date<c.date))m.set(r.r,r)}return [...m.values()].sort((a,b)=>a.r-b.r)}
export const lastTxt=r=>[sr(r),wTxt(r),r.l||''].filter(Boolean).join(' · ');
export const badge=c=>c==null?'<span class="flat">—</span>':`<span class="${c>0.001?'up':c<-0.001?'down':'flat'}">${c>0?'+':''}${Math.round(c*100)}%</span>`;
export function csv(W){
  const q=v=>{const s=String(v??'');return /[;"\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
  const L=[['Дата','Зал','Упражнение','Тренажёр','Подходы','Повторы','Вес кг','Вес считается','≈1ПМ','Уровень','Заметка'].join(';')];
  for(const w of [...W].sort((a,b)=>a.date<b.date?-1:1))for(const it of w.items||[])L.push([dShort(w.date)+'.'+w.date.slice(0,4),w.gym,it.ex,it.m?'да':'',it.s,it.r,fmt(it.w),exportedWeightLabel(it),fmt(e1Rec(it)&&Math.round(e1Rec(it)*10)/10),it.l,[it.v,it.n].filter(Boolean).join(' · ')].map(q).join(';'));
  return '﻿'+L.join('\r\n');
}
export const b64e=str=>{const b=new TextEncoder().encode(str);let x='';for(let i=0;i<b.length;i+=32768)x+=String.fromCharCode(...b.subarray(i,i+32768));return btoa(x)};
export const b64d=str=>new TextDecoder().decode(Uint8Array.from(atob(str.replace(/\s/g,'')),c=>c.charCodeAt(0)));
// Переименования прежних названий справочника самого приложения (не догадки о том, что делал человек)
export const REN={'Присед в Смите узкие ноги':'Присед в Смите','Отведения на ягодицы, тренажёр':'Разведения на ягодицы, тренажёр','Отведения на ягодицы, рычажный тренажёр':'Разведения на ягодицы, рычажный тренажёр'};
// Полные названия залов: в записях хранится короткий код (HM, BF…), название и адрес — в анкете
// (profile.gymNames, закрытый дневник). Показываем название, если оно задано.
let GN={};
export const setGymNames=m=>{GN=m&&typeof m==='object'?m:{}};
export const gymName=g=>g?(GN[g]||g):'';
// R-05: общая миграция — только безопасные для любого пользователя переименования названий
// справочника. Оборудование, формат веса, зал и число гантелей она не меняет. Исходное название
// сохраняется в it.orig; повторный запуск ничего не меняет (идемпотентна).
export const MIG_V=2;
export function migrate(list){let ch=false;const out=list.map(w=>{let wc=false;const items=(w.items||[]).map(it=>{const ex=REN[it.ex];
    if(!ex)return it;wc=true;return {...it,ex,orig:it.orig||{ex:it.ex}}});
  if(wc){ch=true;return {...w,items}}return w});return [out,ch]}
// Исправления старых записей одного дневника (залы HM, DDX, BF, «Зал 1») —
// не догадка для всех, а уточнение, которое человек подтверждает сам (кнопка в «Профиле»).
// Каждая изменённая запись хранит исходные значения в it.orig, повтор ничего не меняет.
const GREN={'Зал 1':'HM'};
export function legacyFixes(list){let n=0;const out=list.map(w=>{const gym=GREN[w.gym]||w.gym;let wc=gym!==w.gym;const items=(w.items||[]).map(it=>{let ex=it.ex,m=it.m,v=it.v,wt=it.wt;
    if(ex==='Молитва на пресс'&&/рычаж/.test(v||'')){ex='Молитва на пресс, рычажный тренажёр';v='';m=true}
    if(ex==='Молитва на пресс'){if(gym==='HM'){ex='Молитва на пресс, кроссовер';m=false}else if(gym==='DDX'){ex='Молитва на пресс, блочный тренажёр';m=true}}
    if(ex==='Жим одной ногой'){if(gym==='DDX')ex='Жим одной ногой, блочный тренажёр';else if(gym==='BF')ex='Жим одной ногой, тренажёр 45° с блинами'}
    if(ex==='Нижний блок (тренажёр)'&&gym==='DDX'){ex='Нижний блок, блочный тренажёр на обе руки';wt='total'}
    // Формат веса и дата не определяют тренажёр. Переназываем только явный вариант Смита.
    if(ex==='Болгарские выпады'&&(it.vid==='sm'||/(^|\s)(?:в\s+смите?|smith)(?=\s|$|[,.])/iu.test(it.v||'')))ex='Болгарские в Смите';
    if(ex!==it.ex||m!==it.m||v!==it.v||wt!==it.wt){wc=true;n++;return {...it,ex,m,v,wt,orig:it.orig||{ex:it.ex,m:it.m,v:it.v,wt:it.wt}}}return it});
  if(wc){if(gym!==w.gym)n++;return {...w,gym,...(gym!==w.gym?{gym0:w.gym}:{}),items}}return w});return [out,n]}
export const up=(l,x)=>l.filter(w=>w.id!==x.id).concat([x]);
// Строка внутри тренировки для точечных операций: по iid, иначе по месту и отпечатку, иначе по единственному совпадению отпечатка
export const rowFp=it=>[it?.ex,it?.s,it?.r,it?.w,it?.wt].join('|');
export const wFp=w=>JSON.stringify(w);
export function findRow(items,c){if(!Array.isArray(items)||!c)return -1;if(c.iid!=null)return items.findIndex(it=>it?.iid===c.iid);
  if(Number.isInteger(c.ii)&&items[c.ii]&&rowFp(items[c.ii])===c.fp)return c.ii;const m=items.flatMap((it,i)=>it&&rowFp(it)===c.fp?[i]:[]);return m.length===1?m[0]:-1}
// A1.1: пакет уточнений применяет только интерпретацию веса. Снимок условий (включая sets[]) не даёт
// применить решение к незаметно изменившейся записи после HTTP 409 или перед отменой. Старые nd из очереди совместимы.
export const ndPatchFingerprint=it=>JSON.stringify([it.ex,it.fid,it.vid,it.m,it.mc,it.src,it.v,it.n,it.w,it.s,it.r,it.sd,it.sp,it.st,it.rom,it.grip,it.band,it.l,it.wu,it.sets]);
// Подтверждённая настройка внутри подхода защищена даже при повторе старой операции из очереди.
export const ndProtectedSets=it=>Array.isArray(it?.sets)&&it.sets.some(set=>set&&(Object.hasOwn(set,'wt')||Object.hasOwn(set,'nd')));
export function ndPatchIndex(w,c){
  if(!Array.isArray(w?.items))return -1;
  if(!c.snap){const i=findRow(w.items,c),it=w.items[i];return it?.ex===c.ex&&!ndProtectedSets(it)&&(it.nd??null)===(c.from??null)?i:-1}
  if(!c.wt||!Object.hasOwn(c.wt,'from')||!Object.hasOwn(c.wt,'to')||w.date!==c.date)return -1;
  const matches=w.items.flatMap((it,i)=>it&&it.ex===c.ex&&(c.iid==null||it.iid===c.iid)&&ndPatchFingerprint(it)===c.snap?[i]:[]);
  if(matches.length!==1)return -1;
  const i=matches[0],it=w.items[i];
  return (it.nd??null)===(c.from??null)&&(it.wt??null)===(c.wt.from??null)?i:-1;
}
function ndOp(W,ch){const by=new Map();for(const c of ch||[])if(c&&c.wid)(by.get(c.wid)||by.set(c.wid,[]).get(c.wid)).push(c);
  return W.map(w=>{const L=by.get(w.id);if(!L||!Array.isArray(w.items))return w;let items=null;
    for(const c of L){const i=ndPatchIndex(items?{...w,items}:w,c);if(i<0)continue;const n={...(items||w.items)[i]};
      if(c.to==null)delete n.nd;else n.nd=c.to;
      if(c.snap){if(c.wt.to==null)delete n.wt;else n.wt=c.wt.to}
      items=items||[...w.items];items[i]=n}
    return items?{...w,items}:w})}
// R-05/П-10: уточнение старых записей (legacy-fix.js) — меняются только поля ex, m, v, wt строки и зал тренировки,
// и только если они всё ещё равны from: поздние правки тех же тренировок сохраняются, повтор ничего не меняет
const FXK=['ex','m','v','wt','rom'];
function fixOp(W,ch){const by=new Map();for(const c of ch||[])if(c&&c.wid)(by.get(c.wid)||by.set(c.wid,[]).get(c.wid)).push(c);
  return W.map(w=>{const L=by.get(w.id);if(!L)return w;let items=null,r=null;
    for(const c of L){
      if(c.gym){if((w.gym??null)===(c.gym.from??null)){r=r||{};r.gym=c.gym.to;r.g0=c.g0}continue}
      if(!Array.isArray(w.items))continue;const i=findRow(items||w.items,c);if(i<0)continue;const it=(items||w.items)[i];
      const K=FXK.filter(k=>k in (c.from||{}));if(!K.every(k=>(it[k]??null)===(c.from[k]??null)))continue;
      const n={...it};for(const k of K){if(c.to?.[k]==null)delete n[k];else n[k]=c.to[k]}
      if(c.orig===null)delete n.orig;else if(c.orig&&!n.orig)n.orig=c.orig;
      items=items||[...w.items];items[i]=n}
    if(!items&&!r)return w;const o={...w,...(items?{items}:{})};
    if(r){if(r.gym==null)delete o.gym;else o.gym=r.gym;if(r.g0==null)delete o.gym0;else o.gym0=r.g0}
    return o})}
// Операции над состоянием {workouts, body, muscles?}; muscles — своя разметка мышц по упражнениям
export const applyOps=(st,ops)=>ops.reduce((S,o)=>{const w=S.workouts,b=S.body;switch(o.t){
  case 'all':{const r={...S,workouts:o.list,body:o.body||b};if(o.muscles)r.muscles=o.muscles;if(o.machines)r.machines=o.machines;for(const k of ['profile','food','water'])if(o[k])r[k]=o[k];return r}
  case 'up':return {...S,workouts:up(w,o.w)};
  case 'nd':return {...S,workouts:ndOp(w,o.ch)};
  case 'fix':return {...S,workouts:fixOp(w,o.ch)};
  // пачка тренировок (загрузка дневника): del — id, которые заменяются
  // dfp — отпечатки заменяемых тренировок на момент выбора: если тренировку с тех пор изменили (на другом устройстве), она остаётся
  case 'ups':return {...S,workouts:o.list.reduce(up,w.filter(x=>!(o.del||[]).includes(x.id)||(o.dfp&&o.dfp[x.id]!==wFp(x))))};case 'del':return {...S,workouts:w.filter(x=>x.id!==o.id)};
  case 'bup':return {...S,body:up(b,o.m)};case 'bups':return {...S,body:o.list.reduce(up,b)};
  case 'aups':{const P={...(S.profile||{})};P.acts=o.list.reduce(up,P.acts||[]);return {...S,profile:P}}case 'bdel':return {...S,body:b.filter(x=>x.id!==o.id)};
  case 'mc':return {...S,machines:up(S.machines||[],o.m)};
  case 'program-complete':{if(!w.some(x=>x.id===o.wid))return S;const profile=completeProgramSlot(S.profile,o);return profile===S.profile?S:{...S,profile}}
  case 'program-date':{const profile=movePlanDate(S.profile,o);return profile===S.profile?S:{...S,profile}}
  case 'program-rest':{const profile=setRestDay(S.profile,o);return profile===S.profile?S:{...S,profile}}
  case 'sport-schedule':{const profile=updateSportSchedule(S.profile,o);return profile===S.profile?S:{...S,profile}}
  case 'sport-complete':{const profile=completeSportOccurrence(S.profile,o);return profile===S.profile?S:{...S,profile}}
  case 'sport-plan':{const profile=upsertSportPlan(S.profile,o);return profile===S.profile?S:{...S,profile}}
  case 'sport-settings':{const profile=applySportSettings(S.profile,o);return profile===S.profile?S:{...S,profile}}
  case 'training-pref':{const profile=applyTrainingPreference(S.profile,o);return profile===S.profile?S:{...S,profile}}
  case 'round-run':{const profile=applyRoundRun(S.profile,o);return profile===S.profile?S:{...S,profile}}
  case 'prof':return {...S,profile:{...(S.profile||{}),...o.p}};
  case 'fup':return {...S,food:up(S.food||[],o.e)};
  case 'fdel':return {...S,food:(S.food||[]).filter(x=>x.id!==o.id)};
  case 'wat':{const w={...(S.water||{})};if(o.ml>0)w[o.date]=o.ml;else delete w[o.date];return {...S,water:w}}
  // шаги за день и «другие» тренировки (бег, йога…) — в анкете, отдельными операциями, чтобы устройства не затирали друг друга
  case 'stp':{const P={...(S.profile||{})},m={...(P.steps||{})};if(o.n>0||(o.n===0&&o.recorded))m[o.date]=o.n;else delete m[o.date];P.steps=m;return {...S,profile:P}}
  case 'aup':{const P={...(S.profile||{})};P.acts=up(P.acts||[],o.a);return {...S,profile:P}}
  case 'adel':{const P={...(S.profile||{})};P.acts=(P.acts||[]).filter(x=>x.id!==o.id);return {...S,profile:P}}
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
// S3 (этап 2, 06-architecture): записи истории по ключу сопоставимости строятся один раз на массив тренировок.
// P-1 (A1): индекс истории — записи ключа по дате и префиксные максимумы (≈1ПМ, повторы, «был ли вес»);
// предыдущие записи находятся двоичным поиском: O(k·log N) на тренировку вместо O(k·N). Результат совпадает
// с прежним линейным алгоритмом (tests/unit/a1-p1-prs-index.test.js сверяет с его дословной копией).
// Инвалидирование: индекс хранится по ссылке на массив дневника и сверяет длину и каждую ссылку на тренировку
// (сравнение указателей): правка, удаление, архив, смена условий и синхронизация дают новый массив или новую
// тренировку в нём — индекс строится заново. Объекты тренировок не меняются на месте (applyOps, applyRemoteOps).
// Ограничение: замена элемента массива на месте внутри одного синхронного прохода видна со следующего прохода.
const PRX=new WeakMap();
// полная сверка ссылок — O(N) — один раз за синхронный проход: внутри прохода (обзор, экспорт, журнал) данные не
// меняются, следующие вызовы сверяют только длину и последнюю тренировку; счётчик прохода сбрасывается микрозадачей
let PRT=0,PRQ=false;const prTick=()=>{if(!PRQ){PRQ=true;queueMicrotask(()=>{PRQ=false;PRT++})}return PRT};
const lbD=(a,d)=>{let lo=0,hi=a.length;while(lo<hi){const m=(lo+hi)>>1;if(a[m]<d)lo=m+1;else hi=m}return lo};
const byDate=(a,b)=>a.date<b.date?-1:a.date>b.date?1:0;
function prIndex(W){
  const c=PRX.get(W),t=prTick();
  if(c&&c.refs.length===W.length&&c.refs[W.length-1]===W[W.length-1]&&(c.t===t||c.refs.every((x,i)=>x===W[i]))){c.t=t;return c}
  const m=new Map(),first=new Map();
  for(const x of W){
    if(!first.has(x.id)||x.date<first.get(x.id))first.set(x.id,x.date);
    for(const i of (x.items||[]).flatMap(workoutFacts)){if(i.wu)continue;const ck=compKey(i,x.gym);let L=m.get(ck);if(!L)m.set(ck,L={raw:[]});L.raw.push({id:x.id,date:x.date,i})}
  }
  for(const L of m.values()){
    L.raw.sort(byDate);L.rawDates=L.raw.map(e=>e.date);
    const ok=L.raw.filter(e=>!ndAmb(e.i));L.dates=ok.map(e=>e.date);L.ok=ok.map(e=>asExt(e.i));
    let e=0,r=0,anyW=false;L.e1=[];L.r=[];L.anyW=[];
    for(const i of L.ok){e=Math.max(e,e1s(i.w,i.r)||0);r=Math.max(r,i.r||0);anyW=anyW||i.w>0;L.e1.push(e);L.r.push(r);L.anyW.push(anyW)}
  }
  const res={refs:[...W],m,first,t};PRX.set(W,res);return res;
}
// гравитрон: для каждого префикса истории — наименьшая и наибольшая помощь на каждое число повторов
// (повторы — целые до 100; иначе прежний перебор). Запрос рекорда помощи и повторов — O(повторов), а не O(N)
function asIx(L){
  if(L.as!==undefined)return L.as;
  const R=L.raw.reduce((m,e)=>Math.max(m,e.i.r>0?e.i.r:0),0);
  if(R>100||L.raw.some(e=>e.i.r>0&&!Number.isInteger(e.i.r)))return L.as=null;
  const R1=R+1,K=L.raw.length,mn=new Float64Array((K+1)*R1).fill(Infinity),mx=new Float64Array((K+1)*R1).fill(-Infinity),n=new Uint32Array(K+1);
  for(let j=0;j<K;j++){const o=j*R1,q=o+R1;mn.copyWithin(q,o,q);mx.copyWithin(q,o,q);n[j+1]=n[j];
    const i=L.raw[j].i;if(i.r>0){const v=+i.w||0;if(v<mn[q+i.r])mn[q+i.r]=v;if(v>mx[q+i.r])mx[q+i.r]=v;n[j+1]++}}
  return L.as={R1,mn,mx,n};
}
// выносливость: для каждого префикса — наибольший вес на каждое число повторов; «вес на столько же или больше
// повторов» — максимум по повторам от r и выше
function endIx(L){
  if(L.en!==undefined)return L.en;
  const R=L.ok.reduce((m,i)=>Math.max(m,i.r>0?i.r:0),0);
  if(R>100||L.ok.some(i=>i.r>0&&!Number.isInteger(i.r)))return L.en=null;
  const R1=R+1,K=L.ok.length,mx=new Float64Array((K+1)*R1);
  for(let j=0;j<K;j++){const o=j*R1,q=o+R1;mx.copyWithin(q,o,q);const i=L.ok[j];if(i.r>0&&(i.w||0)>mx[q+i.r])mx[q+i.r]=i.w||0}
  return L.en={R1,mx};
}
export function prsOf(W,w){
  const res=[],X=prIndex(W);
  // та же тренировка уже есть в дневнике с более ранней датой (правка даты до сохранения): её прежнюю версию
  // нельзя отделить от префикса — для этого вызова прежний линейный путь
  const lin=X.first.has(w.id)&&X.first.get(w.id)<w.date;
  for(const it0 of (w.items||[]).flatMap(workoutFacts)){
    // R-01/R-03: неуточнённый вес (неизвестно число гантелей) рекордом не считается и с ним не сравнивают;
    // вес на гравитроне — помощь, а не отягощение: рекорд там — повторы при той же помощи
    if(it0.wu||ndAmb(it0))continue;const asW=isAssistW(it0),it=asW?{...it0,w:0}:asExt(it0),ck=compKey(it0,w.gym),L=X.m.get(ck);
    if(!L)continue;
    const pre=lin?L.raw.filter(e=>e.id!==w.id&&e.date<w.date):null;
    // П-5: гравитрон — одна история при любой помощи. Рекорд помощи: меньше помощи на это или большее число
    // повторов, чем когда-либо (огибающая, как в ядре metrics.envelope); рекорд повторов — больше повторов
    // при той же или меньшей помощи
    if(asW&&!pre&&it0.r>0){const E=asIx(L);if(E){const k=lbD(L.rawDates,w.date),a=+it0.w||0,r0=Math.ceil(it0.r),o=k*E.R1;
      if(!E.n[k])continue;let hm=Infinity,er=-1;
      for(let r=1;r<E.R1;r++){if(r>=r0&&E.mn[o+r]<hm)hm=E.mn[o+r];if(E.mx[o+r]>=a)er=r}
      if(hm<Infinity&&a<hm)res.push({...it,aw:a,kind:'assist',prev:hm});
      else if(er>0&&it0.r>er)res.push({...it,aw:a,kind:'reps',prev:er});
      continue}}
    if(asW){const a=+it0.w||0,prev=(pre||L.raw.slice(0,lbD(L.rawDates,w.date))).map(e=>e.i).filter(i=>i.r>0);
      if(!prev.length||!(it0.r>0))continue;const harder=prev.filter(i=>i.r>=it0.r),eq=prev.filter(i=>(+i.w||0)>=a);
      if(harder.length&&a<Math.min(...harder.map(i=>+i.w||0)))res.push({...it,aw:a,kind:'assist',prev:Math.min(...harder.map(i=>+i.w||0))});
      else if(eq.length&&it0.r>Math.max(...eq.map(i=>i.r)))res.push({...it,aw:a,kind:'reps',prev:Math.max(...eq.map(i=>i.r))});
      continue}
    // рекорд — только среди сопоставимых: тот же ключ (семейство, вариант, тренажёр/зал, число гантелей,
    // степ, опора, помощь), а не то же название — синонимы одного варианта сравниваются вместе (EX-10)
    if(pre){const prev=pre.map(e=>e.i).filter(i=>!ndAmb(i)).map(asExt);
      if(!prev.length)continue;
      if(it.w>0&&it.r<=E1_MAX){const best=Math.max(0,...prev.map(i=>e1s(i.w,i.r)||0)),cur=e1s(it.w,it.r);if(best>0&&cur>best+1e-9)res.push({...it,kind:'e1',prev:best})}
      else if(it.w>0&&it.r>E1_MAX){const best=Math.max(0,...prev.filter(i=>i.r>=it.r).map(i=>i.w||0));if(best>0&&it.w>best)res.push({...it,kind:'end',prev:best})}
      else if(!prev.some(i=>i.w>0)){const best=Math.max(0,...prev.map(i=>i.r||0));if(it.r>best)res.push({...it,kind:'reps',prev:best})}
      continue}
    const k=lbD(L.dates,w.date);
    if(!k)continue;
    if(it.w>0&&it.r<=E1_MAX){const best=L.e1[k-1],cur=e1s(it.w,it.r);if(best>0&&cur>best+1e-9)res.push({...it,kind:'e1',prev:best})}
    // выносливость: больше веса на столько же (или больше) повторов, чем когда-либо
    else if(it.w>0&&it.r>E1_MAX){const E=endIx(L);let best=0;
      if(E){const o=k*E.R1;for(let r=Math.ceil(it.r);r<E.R1;r++)if(E.mx[o+r]>best)best=E.mx[o+r]}
      else for(let j=0;j<k;j++){const i=L.ok[j];if(i.r>=it.r&&(i.w||0)>best)best=i.w||0}
      if(best>0&&it.w>best)res.push({...it,kind:'end',prev:best})}
    else if(!L.anyW[k-1]){const best=L.r[k-1];if(it.r>best)res.push({...it,kind:'reps',prev:best})}
  }
  return res;
}

// Замеры тела: первые четыре — основные, остальные — «ещё замеры» (в см)
export const MEAS_MAIN=[['w','Вес','кг'],['waist','Талия','см'],['hips','Бёдра','см'],['thigh','Одно бедро','см']];
export const MEAS_EXTRA=[['belly','Живот'],['chest','Грудь'],['underbust','Под грудью'],['neck','Шея'],['arm','Рука (бицепс)'],['delt','Дельта'],['forearm','Предплечье'],['knee','Над коленом'],['calf','Голень']];
export const MEAS_KEYS=[...MEAS_MAIN.map(x=>x[0]),...MEAS_EXTRA.map(x=>x[0])];

// D01. Сравниваем только при отправке. Локальное воспроизведение очереди
// по-прежнему показывает собственную версию, даже при конфликте с облаком.
export class WorkoutConflict extends Error {}
const equalValue=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function reconcileWorkout(before,local,remote){
  if(equalValue(remote,before)||equalValue(remote,local))return local;
  if(!remote||!before||remote.id!==before.id||local.id!==before.id)throw new WorkoutConflict();
  const merged={...remote};

  for(const key of new Set([...Object.keys(before),...Object.keys(local)])){
    if(equalValue(local[key],before[key])||equalValue(remote[key],local[key]))continue;
    if(!equalValue(remote[key],before[key])){
      if(key!=='items'||![before,local,remote].every(w=>Array.isArray(w.items)&&w.items.length===before.items.length))throw new WorkoutConflict();
      // Не склеиваем замену упражнения, перестановку, дубли ID или неизвестные
      // старые строки по одному лишь индексу. Подходы остаются единым полем.
      const ids=new Set();
      merged.items=before.items.map((row,i)=>{
        const a=local.items[i],b=remote.items[i],id=row.iid??row.id;
        if(!id||ids.has(id)||[a,b].some(x=>x.id!==row.id||x.iid!==row.iid||x.ex!==row.ex))throw new WorkoutConflict();
        ids.add(id);
        if(equalValue(a,row))return b;
        if(equalValue(b,row)||equalValue(a,b))return a;
        // Вес и единицы измерения или подходы могут зависеть друг от друга.
        // Безопасно отделяем от них правку заметки.
        const onlyNote=x=>equalValue({...x,n:null},{...row,n:null});
        if(!onlyNote(a)&&!onlyNote(b)&&!equalValue({...a,n:null},{...b,n:null}))throw new WorkoutConflict();
        return reconcileWorkout(row,a,b);
      });
      continue;
    }
    if(Object.hasOwn(local,key))Object.defineProperty(merged,key,{value:local[key],enumerable:true,configurable:true,writable:true});
    else delete merged[key];
  }
  return merged;
}
// Обратная дельта JSON вместо второй полной копии тренировки в localStorage.
export function workoutBase(original,edited){
  if(!original)return null;
  const a=JSON.stringify(original), b=JSON.stringify(edited);
  let i=0,j=0;
  while(i<a.length&&a[i]===b[i])i++;
  while(j<Math.min(a.length,b.length)-i&&a[a.length-1-j]===b[b.length-1-j])j++;
  return [i,j,a.slice(i,a.length-j)];
}
function originalWorkout(op){
  if(!op.before)return null;
  const [i,j,old]=op.before,b=JSON.stringify(op.w);
  return JSON.parse(b.slice(0,i)+old+b.slice(b.length-j));
}
export function applyRemoteOps(state,ops){
  return ops.reduce((s,o)=>{
    if(o.t!=='up'||!Object.hasOwn(o,'before'))return applyOps(s,[o]);
    const w=reconcileWorkout(originalWorkout(o),o.w,s.workouts.find(x=>x.id===o.w.id)??null);
    return applyOps(s,[{...o,w}]);
  },state);
}
