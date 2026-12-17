// «Сегодня»: показатели, что сегодня, кольца, регулярность, рекорды, цели; переключатель периода.
import {fmtTon} from './muscles.js';
import {cycleLine,loadWell,moodTodayHTML,moodWeek} from './wellness-ui.js';
import {MOODS} from './cycle.js';
import {foodTargetOn} from './food-ui.js';
import {todayCompletedHTML,todayMealsHTML,todaySummaryHTML,todayTrainingFacts,todayWeek,todayWeekHTML} from './today-summary.js';
import {dLong,dShort,esc,fmt,gymName,legacyFixes,live,num,plural,prTxt,prsOf} from './core.js';
import {dayTotals,periodSummary,waterNorm,weightChange} from './nutrition.js';
import {digest,goalProgress,periodStats,uncertainDumbbellRows,streak,suggestWorkout} from './summary.js';
import {recForExercise} from './engine-view.js';
import {dropDraft,liveDrafts,liveOverview,restoreDraft,resumeDraft,stepFor} from './live-ui.js';
import {locale,t,tr} from './i18n.js';
import {newAct,stepGoal} from './activity-ui.js';
import {overviewProgram} from './program-ui.js';
import {sportOf} from './session.js';
import {openLegacyFix} from './profile-ui.js';
import {todayPlanSheet} from './v2/today-plan-sheet.js';
import {overviewControls, overviewPeriodLength, overviewSportOptions, revealOverviewFilter} from './v2/progress-overview.js';
import {overviewSportSheet} from './v2/progress-sport-sheet.js';


const addDays=(iso,n)=>{const d=new Date(iso+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
const $=s=>document.querySelector(s);
let C=null, syncTodayPlan, syncOverviewSport;
const todayPrefsKey='lia_today_visibility';
const todayIcons={
  apple:'<path d="M12 7c-2-2-7-1.5-7 4 0 4 3 9 5 9 1 0 1.3-.6 2-.6s1 .6 2 .6c2 0 5-5 5-9 0-5.5-5-6-7-4zM12 7c0-2 1-4 3-4"/>',
  drop:'<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  ruler:'<path d="M4 16L16 4l4 4L8 20z"/><path d="M8 8l2 2M11 5l2 2M5 11l2 2"/>',
  steps:'<path d="M8 4c2 0 3 2 3 5s-1 5-3 5-3-2-3-5 1-5 3-5zM6 17h4v3H6zM16 8c2 0 3 2 3 5s-1 5-3 5-3-2-3-5 1-5 3-5z"/>',
  run:'<circle cx="14" cy="4.5" r="1.8"/><path d="M8 21l3-6 3 2v5M6 12l3-3 4 1 3 3h3M11 15l-2-4"/>',
};
const todayIcon=name=>`<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${todayIcons[name]}</svg>`;
const readTodayPrefs=()=>{
  let raw={};
  try { raw=JSON.parse(localStorage.getItem(todayPrefsKey)||'{}')||{}; } catch { /* defaults */ }
  const choice=k=>['show','hide'].includes(raw[k])?raw[k]:'auto';
  return {food:choice('food'),water:choice('water'),mood:raw.mood==='hide'?'hide':'show'};
};
function showTodayPrefs(){
  const form=$('#today-prefs-form'), prefs=readTodayPrefs();
  for(const [name,value] of Object.entries(prefs)) form.elements.namedItem(name).value=value;
  $('#today-prefs-status').textContent='';
  C.openOv($('#todayPrefs'));
  $('#todayPrefsTitle').focus({preventScroll:true});
}
/* ---------- обзор (бенто): показатели, что сегодня, кольца, регулярность, рекорды, цели ---------- */
let oPer=7,opF='',opT='',oSport=null,moodEdit=null;
// мини-график: values — числа (null пропускается), aria-hidden: цифры есть рядом текстом
function spark(vals,cls=''){const v=vals.map(x=>x==null?null:+x),ok=v.filter(x=>x!=null);if(ok.length<2)return '';
  const W0=120,H0=40,lo=Math.min(...ok),hi=Math.max(...ok),span=hi-lo||1,n=v.length;
  const pts=v.map((x,i)=>x==null?null:[i*(W0/(n-1)),H0-4-(x-lo)/span*(H0-10)]).filter(Boolean);
  const d=pts.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join(''),last=pts[pts.length-1];
  return `<svg class="spark ${cls}" viewBox="0 0 ${W0} ${H0}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}L${last[0]} ${H0}L${pts[0][0]} ${H0}Z" class="sa"/><path d="${d}" class="sl"/><circle cx="${last[0]}" cy="${last[1]}" r="3" class="sd"/></svg>`}
const delta=(cur,prev,inv=false)=>{if(!prev||cur==null)return '';const d=cur/prev-1,good=inv?d<0:d>0,cls=Math.abs(d)<.005?'flat':good?'up':'down';
  return `<span class="kd ${cls}">${d>0?'↑':d<0?'↓':'→'} ${Math.abs(Math.round(d*100))}%</span>`};
function ring(pct,cls,r){const c=2*Math.PI*r,p=Math.max(0,Math.min(1,pct));return `<circle class="rb" cx="60" cy="60" r="${r}"/><circle class="rf ${cls}" cx="60" cy="60" r="${r}" stroke-dasharray="${(c*p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 60 60)"/>`}
export function renderOverview(){if(!C)return;
  const sportLabel=()=>{const n=sportOf(C.ctxSport()).n;return locale()==='ru'?n.toLowerCase():n};
  const td=C.today(),MM=C.mcMap(),goal=+C.PR().wgoal||3,ACT=(C.PR().acts||[]).filter(a=>a.date),WA_=[...C.W().filter(w=>!w.arch),...ACT],sk=streak(WA_,goal,td);
  // Сравнение — с таким же отрезком прямо перед выбранным периодом.
  const oc=oPer==='custom',oEnd=oc?(opT&&opT<td?opT:td):td,oLen=oc?Math.max(1,Math.min(731,Math.round((new Date(oEnd)-new Date(opF||addDays(oEnd,-29)))/864e5)+1)):overviewPeriodLength(oPer),S=periodStats(C.W(),C.B(),C.M(),MM,oEnd,oLen),first=C.W().reduce((m,w)=>!m||w.date<m?w.date:m,'');
  {const pF=addDays(S.from,-oLen),pT=addDays(S.from,-1);S.workouts+=ACT.filter(a=>a.date>=S.from&&a.date<=oEnd).length;S.prevWorkouts+=ACT.filter(a=>a.date>=pF&&a.date<=pT).length}
  if(oc&&(!first||addDays(S.from,-oLen)<first)){S.prevWorkouts=0;S.prevTonnage=0}
  const wkStart=weekStartLocal(td),thisWeek=WA_.filter(w=>w.date>=wkStart&&w.date<=td).length;
  const P=C.nutPlan(),F=periodSummary(C.FD(),C.WA(),S.from,oEnd,P.target||null),Fp=periodSummary(C.FD(),C.WA(),addDays(S.from,-oLen),addDays(S.from,-1),P.target||null),wc=weightChange(C.B(),S.from,oEnd);
  // недельный тоннаж за 8 недель — для мини-графика
  const days14=[...Array(14)].map((_,i)=>addDays(td,i-13)),kcal14=days14.map(d=>{const t=dayTotals(C.FD(),d);return t.n?t.kcal:null});
  const bw=C.B().filter(m=>m.w>0).sort((a,b)=>a.date<b.date?-1:1),lastW=bw.length?bw[bw.length-1]:null;
  // кольца за выбранный период: неделя — тренировки с понедельника к цели, месяц — за 30 дней к цели × 30/7;
  // дни с нормой белка и воды — за те же 7 или 30 дней
  const mon=oPer!==7,rN=oLen,dN=[...Array(rN)].map((_,i)=>addDays(oEnd,i-rN+1));
  const rDone=mon?S.workouts:thisWeek,rGoal=mon?Math.round(goal*oLen/7):goal;
  const protDays=P.protein?dN.filter(d=>dayTotals(C.FD(),d).p>=P.protein*.9).length:0;
  const waterDays=dN.filter(d=>{const n=waterNorm(num(C.PR().w)||C.lastBW(),C.trainedOn(d));return n&&(C.WA()[d]||0)>=n}).length;
  // показываем только то, что человек ведёт: еду или воду за последние 30 дней
  const d30=addDays(td,-29),foodOn=C.FD().some(f=>f.date>=d30&&f.date<=td),waterOn=Object.entries(C.WA()).some(([d,v])=>d>=d30&&d<=td&&v>0);
  const prefs=readTodayPrefs();
  const foodVisible=prefs.food==='show'||(prefs.food==='auto'&&(foodOn||P.target));
  const waterTarget=waterNorm(num(C.PR().w)||C.lastBW(),C.trainedOn(td));
  const waterVisible=prefs.water==='show'||(prefs.water==='auto'&&(waterOn||waterTarget));
  const showMood=prefs.mood==='show';
  const showProt=!!P.protein&&foodOn&&foodVisible,showWater=waterOn&&waterVisible;
  // регулярность: год (52 недели) × 7 дней, яркость — тоннаж дня; сверху месяцы, слева дни недели
  const HW=52,hmStart=addDays(wkStart,-7*(HW-1)),dayT={},kgByDay={};
  for(const w of live(C.W()))if(w.date>=hmStart&&w.date<=td){const kg=kgByDay[w.date]=(kgByDay[w.date]||0)+C.wTon(w);dayT[w.date]=kg+1}
  // другие виды спорта: день отмечен, яркость — как у средней силовой (минуты × 40)
  for(const a of ACT)if(a.date>=hmStart&&a.date<=td)dayT[a.date]=(dayT[a.date]||0)+Math.round((a.sec||a.min*60||1800)/60*40)+1;
  const hmMax=Math.max(1,...Object.values(dayT)),HL=26,HT=16,MS=locale()==='ru'?['янв','фев','мар','апр','май','июн','июл','авг','сен','окт','ноя','дек']:Array.from({length:12},(_,i)=>new Date(2026,i,1).toLocaleDateString(locale(),{month:'short'}));
  let hm='',hmN=0,bestWk=0,lastMon='';const wkCnt=[];
  for(let c=0;c<HW;c++){let n=0;const d0=addDays(hmStart,c*7);
    if(d0.slice(5,7)!==lastMon&&c<HW-1){lastMon=d0.slice(5,7);hm+=`<text x="${HL+c*15}" y="10" font-size="10" fill="var(--mute)">${MS[+lastMon-1]}</text>`}
    for(let r=0;r<7;r++){const d=addDays(hmStart,c*7+r);if(d>td)continue;const v=dayT[d]||0;if(v){hmN++;n++}
      hm+=`<rect x="${HL+c*15}" y="${HT+r*15}" width="12" height="12" rx="1" class="${v?'on':''}" style="--v:${(v/hmMax).toFixed(2)}"><title>${esc(dLong(d))}${v?` — тренировка${kgByDay[d]?', '+esc(fmtTon(kgByDay[d])):''}`:''}</title></rect>`}
    wkCnt.push(n);bestWk=Math.max(bestWk,n)}
  hm+=['Пн','Ср','Пт'].map((t,k)=>`<text x="0" y="${HT+k*30+10}" font-size="10" fill="var(--mute)">${t}</text>`).join('');
  const fw=wkCnt.findIndex(n=>n>0),activeW=fw<0?0:HW-fw,avgW=activeW?Math.round(hmN/activeW*10)/10:0;
  const WL=live(C.W()),allRecs=WL.flatMap(w=>prsOf(WL,w).map(p=>({...p,date:w.date,wid:w.id}))).sort((a,b)=>a.date<b.date?1:-1),recs=allRecs.slice(0,6);
  const recsP=allRecs.filter(r=>r.date>=S.from&&r.date<=oEnd),dg=S.workouts?digest(C.W(),C.B(),C.M(),C.MC(),S.from,oEnd):null,bestG=dg?.all?.length?dg.all.reduce((a,x)=>x.pct>a.pct?x:a):null,tT=dayTotals(C.FD(),td);
  const pastWorkouts=WL.filter(w=>w.date<td);
  const sg=suggestWorkout(pastWorkouts,C.M(),td);
  const sw=sg?.workout,tips=sw?(sw.items||[]).map(it=>{const p=recForExercise(pastWorkouts,it.ex,{gym:sw.gym,today:td,stepOf:stepFor});return p?{ex:it.ex,p}:null}).filter(Boolean).slice(0,3):[];
  const per=oPer===7?'7 дней':oPer===30?'30 дней':`${dShort(S.from)} — ${dShort(oEnd)}`;
  const goals=(C.PR().goals||[]).map(g=>({...g,...goalProgress(WL,g)}));
  const STP=C.PR().steps||{},stOn=Object.entries(STP).some(([d,v])=>d>=d30&&d<=td&&Number.isFinite(v)&&v>=0),stV=dN.map(d=>STP[d]).filter(v=>Number.isFinite(v)&&v>=0),stAvg=stV.length?stV.reduce((x,y)=>x+y,0)/stV.length:null,stToday=STP[td]??null,st14=days14.map(d=>STP[d]??null);
  const noData=!C.W().length&&!ACT.length;
  const noHistory=!WL.some(w=>w.date<=td)&&!ACT.some(a=>a.date<=td);
  const sport=C.ctxIsSport(), can=C.canWrite(), running=liveOverview();
  const {completed,latest}=todayTrainingFacts(C.W(),ACT,C.ctxSport(),td,C.wTon);
  const program=running||sport||completed.length?null:overviewProgram();
  // Идущая тренировка всегда первая. Список дня отражает только записи журнала.
  const title=running?'live':completed.length>1?'multiple':completed.length===1?'done':
    program?.state||(latest?'self':noHistory?'new':'unplanned');
  const action=(label,attrs)=>can?`<button type="button" class="primary today-day-action" ${attrs}>${esc(label)}</button>`:'';
  const start=()=>sport?action(t('Записать: {0}',sportLabel()),'data-qa="sport"'):action('Начать тренировку','data-qa="live"');
  const hero=running?`<div class="today-running">
      <p class="ovpk"><span class="today-running-dot" aria-hidden="true"></span><span>Тренировка идёт</span><span aria-hidden="true"> · </span><span id="today-running-time">${esc(running.elapsed)}</span></p>
      <p class="ovpt">${esc(running.title)}</p>
      <p class="note today-running-progress"><span id="today-running-sets">${esc(t('{0} из {1} подходов',running.done,running.total))}</span><span id="today-running-exercise"${running.exercise?'':' hidden'}> <span aria-hidden="true">·</span> <span data-current-live-exercise>${running.exercise?esc(t('Сейчас: {0}',running.exercise)):''}</span></span></p>
      ${action('Продолжить тренировку','data-qa="live"')}
    </div>`:completed.length?todayCompletedHTML(completed,can,sport?'data-qa="sport-start"':'data-qa="live"'):
    program?program.html:
    title==='new'?`<div class="ovempty today-first"><p class="ovpt">С чего начать</p>
      <p class="note today-first-intro">Три шага — и здесь появится сводка недели</p>
      <ol class="today-first-steps">
        <li>${can?`<button type="button" data-qa="w"><b>Запиши первую тренировку</b><small>Можно прошлую — по памяти</small></button>`:`<span><b>Запиши первую тренировку</b><small>Можно прошлую — по памяти</small></span>`}</li>
        <li><a href="#profile"><b>Задай цель на неделю</b><small>Сколько тренировок ты планируешь</small></a></li>
        <li><a href="#program"><b>Загрузи программу тренера</b><small>Если занимаешься по программе</small></a></li>
      </ol>
      ${start()}
    </div>`:
    title==='self'?(()=>{
      // Повторяем только существующую силовую запись. Подсказка по нагрузке
      // необязательна; если её нет, фактом остаётся дата последней тренировки.
      const reference=!sport?(sw||pastWorkouts.reduce((last,w)=>!last||w.date>last.date?w:last,null)):null;
      const names=(reference?.items||[]).map(i=>i.ex).filter(Boolean).slice(0,3);
      const label=sport?t('Записать: {0}',sportLabel()):'Начать тренировку';
      return `<div class="ovplan today-self"><p class="ovpk">Без программы · по твоим тренировкам</p>
        <p class="ovpt">${esc(t('Последняя тренировка: {0}',dLong(latest.date)))}</p>
        ${names.length?`<p class="note">${esc([reference.date===latest.date?'':dLong(reference.date),gymName(reference.gym),names.join(', ')].filter(Boolean).join(' · '))}</p>`:''}
        ${reference&&reference===sw&&tips.length?`<ul class="ovtips">${tips.map(tip=>`<li><b>${esc(tip.ex)}</b>: ${esc(fmt(tip.p.w))} кг × ${tip.p.r}<small> — ${esc(tip.p.why)}</small></li>`).join('')}</ul>`:''}
        ${can&&reference&&names.length?`<div class="qrow">${action('Повторить тренировку',`data-ovday="${esc(reference.id)}"`)}<button type="button" class="ghost sm" data-qa="live">Пустая тренировка</button><button type="button" class="lnk" data-ovform="${esc(reference.id)}">Записать формой</button></div>`:
          action(label,sport?'data-qa="sport"':'data-qa="live"')}
      </div>`;
    })():
    `<div class="ovplan ovrest"><p class="ovpt">${sport?esc(t('Сегодня ещё нет записей: {0}',sportLabel())):'Сегодня нет записей о тренировках'}</p>
      ${start()}</div>`;
  const week=todayWeek(C.W(),C.PR(),C.ctxSport(),wkStart,td,allRecs,C.wTon);
  const selectedMood=showMood?loadWell().days[td]?.mood:null;
  const mood=MOODS.find(m=>m[0]===selectedMood)?.[2];
  if(moodEdit&&(moodEdit.day!==td||moodEdit.mood!==selectedMood)) moodEdit=null;
  const focusMood=document.activeElement?.matches('[data-wmood]');
  const canEditMood=can&&showMood&&(!mood||!!moodEdit);
  const cycleHint=C.PR().sex==='f'?cycleLine(td,showMood):'';
  const summary=todaySummaryHTML({week,food:tT,foodVisible,target:foodVisible&&tT.n?foodTargetOn(td):null,mood,canWrite:can,kc:C.kc,today:td});
  $('#today-date').textContent=new Date(td+'T12:00:00').toLocaleDateString(locale(),{weekday:'long',day:'numeric',month:'long'});
  $('#overview-analytics').classList.toggle('k3',!foodOn);
  const pending=can?uncertainDumbbellRows(C.W(),'0000-01-01','9999-12-31').sort((a,b)=>b.date.localeCompare(a.date)):[];
  const legacyCount=can?legacyFixes(C.W())[1]:0;
  const clarifyOpen=$('#todayClarify')?.open;
  const clarify=pending.length||legacyCount?`<details id="todayClarify" class="panel today-clarify"${clarifyOpen?' open':''}>
    <summary>${esc(t('Нужно уточнить: {0}',pending.length+legacyCount))}</summary>
    ${pending.length?`<h3>${esc(t('Число гантелей: {0} записей',pending.length))}</h3>
      <ul>${pending.map(({item,wid,ii,date})=>`<li><button type="button" class="ghost sm" data-ie="${esc(wid)}" data-ii="${ii}" data-iex="${esc(item.ex)}"><span>${esc(item.ex)}</span><small>${esc(dShort(date))} · ${esc(t('{0} кг за гантель',fmt(item.w)))}</small></button></li>`).join('')}</ul>`:''}
    ${legacyCount?`<button type="button" class="ghost sm" data-qa="legacy-clarify">${esc(t('Проверить старые записи о зале и тренажёре: {0}',legacyCount))}</button>`:''}</details>`:'';
  C.setHTML($('#bento'),`
  <div class="today-main">
  ${title==='planned'?'':summary}

  <section class="panel btoday bwide ${running?'today-livecard':'thero'}" id="ovtoday" aria-labelledby="ovth" data-today-state="${title}"><h3 id="ovth" class="sr">Сегодня</h3>
    ${hero}
    ${can&&!running&&title!=='new'?'<button type="button" class="ghost sm today-past" data-qa="w">Записать прошлую тренировку</button>':''}
  </section>
  ${title==='planned'?clarify+summary:''}
  ${canEditMood?moodTodayHTML(td,C.PR().sex==='f'):''}
  ${canEditMood&&mood?'<button class="ghost sm today-mood-close" type="button" data-qa="close-mood">Закрыть редактирование самочувствия</button>':''}
  ${title!=='planned'?clarify:''}
  <nav class="qacts today-quick bwide" aria-label="Быстрые действия">
    ${sport&&can&&C.ctxList().length>1&&prefs.food!=='hide'?`<button type="button" data-qa="sport">${todayIcon('run')}<span>${esc(sportOf(C.ctxSport()).n)}</span></button>`:`<a href="#food?day=${esc(td)}${can?'&amp;form=food':''}">${todayIcon('apple')}<span>Еда</span></a>`}
    <a href="#food?day=${esc(td)}&amp;view=water">${todayIcon('drop')}<span>Вода</span></a>
    <a href="${can?'#body?form=measure':'#body'}">${todayIcon('ruler')}<span>Замер</span></a>
    <a href="#steps">${todayIcon('steps')}<span>Шаги</span></a>
  </nav>
  ${cycleHint?`<details class="today-cycle-note"><summary>${esc(tr('Цикл'))}</summary>${cycleHint}</details>`:''}
${C.canWrite()&&liveDrafts().length?`  <section class="panel tdraft bwide" aria-labelledby="tdh"><h3 id="tdh">Черновики тренировок</h3><ul class="tdl">${liveDrafts().map((d,i)=>`<li><span><b>${esc(d.title)}</b><small>${d.saved?esc(dShort(new Date(d.saved).toISOString().slice(0,10))):''} · отмечено подходов: ${d.n}</small></span><span class="acts"><button type="button" class="sm" data-drs="${i}">Продолжить</button><button type="button" class="ghost sm" data-drd="${i}" aria-label="Удалить черновик ${esc(d.title)}">Удалить</button></span></li>`).join('')}</ul></section>
`:''}
  </div>
  <div class="today-aside">
  ${prefs.food==='hide'?'<p class="panel bwide today-hidden-note">Питание скрыто с «Сегодня» · <button type="button" class="ghost sm" data-qa="today-prefs">Настроить</button></p>':''}
  ${waterVisible?`<section class="panel bwide today-water" aria-labelledby="today-water-title"><h3 id="today-water-title">Вода</h3>
    <p class="note">${C.WA()[td]>0?esc(t('{0} л',(C.WA()[td]/1000).toLocaleString(locale(),{maximumFractionDigits:2}))):'Сегодня вода не записана'}</p>
    <a href="#food?day=${esc(td)}&amp;view=water" class="btn ghost sm">Открыть учёт воды</a></section>`:''}


  ${foodVisible?todayMealsHTML({day:td,entries:C.FD(),total:tT,kc:C.kc,canWrite:can}):''}
  ${todayWeekHTML(week)}
  </div>
`);
  syncTodayPlan?.($('#bento'),program?.preview);
  if(focusMood&&mood&&!canEditMood) $('#bento [data-qa="edit-mood"]')?.focus({preventScroll:true});
  // Only the Overview consumes this local sport filter; Today and the route context stay independent.
  const overviewSports=overviewSportOptions(WL,ACT,C.ctxList());
  const f=oSport==='all'||overviewSports.includes(oSport)?oSport:overviewSports.length>1?C.ctxSport():'all';
  const strengthDetails=f==='all'||f==='strength';
  const progressWorkouts=f==='strength'?S.workouts-ACT.filter(a=>a.date>=S.from&&a.date<=oEnd).length:S.workouts;
  const progressPrevious=f==='strength'?S.prevWorkouts-ACT.filter(a=>a.date>=addDays(S.from,-oLen)&&a.date<S.from).length:S.prevWorkouts;
  const tonReviewOpen=$('#overview-analytics #tonReview')?.open;
  const tonReview=S.tonUnsure&&C.canWrite()
    ?`<details id="tonReview" class="pvo-ton-review"${tonReviewOpen?' open':''}><summary>${esc(tr('Уточнить записи'))}</summary>
      <p class="note">${esc(tr('Укажи число гантелей у нужных записей. После сохранения они войдут в тоннаж.'))}</p>
      <ul>${uncertainDumbbellRows(C.W(),S.from,oEnd).sort((a,b)=>b.date.localeCompare(a.date)).map(({wid,ii,date,item})=>
        `<li><button type="button" class="ghost sm" data-ie="${esc(wid)}" data-ii="${ii}" data-iex="${esc(item.ex)}"><span>${esc(item.ex)}</span><small>${esc(dShort(date))} · ${esc(t('{0} кг на руку',fmt(item.w)))}</small></button></li>`).join('')}</ul></details>`:'';
  const filterScroll=$('#overview-analytics .pvo-filter-rail')?.scrollLeft;
  C.setHTML($('#overview-analytics'),`${noData?'<section class="panel bwide"><h3>Здесь появится прогресс</h3><p class="note">Итоги появятся после первой тренировки.</p><button type="button" data-qa="w">Записать тренировку</button></section>':overviewControls({period:oPer,from:S.from,to:oEnd,today:td,sport:f,sports:overviewSports})}
    <div id="spt">${C.progressSports({from:S.from,to:oEnd},f,!noData)}</div>
${noData||!strengthDetails?'':`<p class="pvo-detail-heading">Подробности дневника</p>
  <section class="panel trep bwide str" aria-labelledby="trh"><h3 id="trh">${oPer===7?'Твоя неделя в цифрах':oPer===30?'Твой месяц в цифрах':`Итоги: ${per}`}</h3>
    <dl class="trk"><div><dt>Тренировки</dt><dd>${progressWorkouts}</dd><dd class="trs">${delta(progressWorkouts,Math.max(0,progressPrevious))}${sk?`<small class="trx fx-fire">Серия ${sk} ${plural(sk,'неделя','недели','недель')}</small>`:''}</dd></div><div><dt>Тоннаж</dt><dd>${S.tonnage?esc(S.tonnage>=1000?t('{0} т',fmt(Math.round(S.tonnage/100)/10)):fmtTon(S.tonnage)):'—'}</dd><dd class="trs">${S.tonnage?delta(S.tonnage,S.prevTonnage):''}${S.tonUnsure?`<small class="trx">${esc(t('Записей без числа гантелей: {0}. Пока не учтены в тоннаже.',S.tonUnsure))}</small>${tonReview}`:''}</dd></div><div><dt>Рекорды</dt><dd>${recsP.length}</dd></div><div><dt>Лучший рост</dt><dd class="${bestG&&bestG.pct>0?'up':''}">${bestG&&bestG.pct>0?esc(C.pctT(bestG.pct)):'—'}</dd>${bestG&&bestG.pct>0?`<dd class="trs"><small class="trx">${esc(bestG.ex)}</small></dd>`:''}</div></dl>
    ${recsP.length?`<p class="trmain"><span class="trl">Главное</span> Новый рекорд: <b>${esc(recsP[0].ex)}</b> — ${esc(prTxt(recsP[0]))}</p>`:bestG&&bestG.pct>0?`<p class="trmain"><span class="trl">Главное</span> Сильнее всего выросло: <b>${esc(bestG.ex)}</b></p>`:rDone>=rGoal&&rDone?`<p class="trmain"><span class="trl">Главное</span> Цель по тренировкам выполнена</p>`:S.workouts?'':'<p class="note">За этот период тренировок нет.</p>'}${showMood?moodWeek(S.from,oEnd):''}</section>
  <div class="kpis">
  <section class="kpi panel kring" aria-labelledby="orh"><span class="kl" id="orh">${oPer===7||oPer===30 ? (showProt||showWater?(mon?'Кольца месяца':'Кольца недели'):(mon?'Цель на месяц':'Цель на неделю')) : `${esc(t('Цель'))} · ${esc(per)}`}</span>
    <div class="rings"><svg viewBox="0 0 120 120" role="img" aria-label="${esc([t('Тренировки {0} из {1}',rDone,rGoal),showProt&&t('Белок {0} из {1} дней',protDays,rN),showWater&&t('Вода {0} из {1} дней',waterDays,rN)].filter(Boolean).join(', '))}">${ring(rDone/rGoal,'r1',52)}${showProt?ring(protDays/rN,'r2',40):''}${showWater?ring(waterDays/rN,'r3',showProt?28:40):''}</svg>
    <ul class="rleg"><li><i class="r1"></i><span>Тренировки</span><b>${rDone} / ${rGoal}</b></li>${showProt?`<li><i class="r2"></i><span>Белок</span><b>${protDays} / ${rN}</b></li>`:''}${showWater?`<li><i class="r3"></i><span>Вода</span><b>${waterDays} / ${rN}</b></li>`:''}</ul></div>
    <a class="ks" href="#profile">${goal} ${plural(goal,'тренировка','тренировки','тренировок')} в неделю · изменить</a></section>
${foodOn&&foodVisible?`  <section class="kpi panel" aria-label="Калории"><span class="kl">Калории в день</span><b class="kv">${F.logged?C.kc(F.avg):'—'}</b>${F.logged&&Fp.logged?delta(F.avg,Fp.avg):''}<span class="ks">${P.target?`норма ${C.kc(P.target)}`:'задай цель в «Питании»'}</span>${spark(kcal14,'s2')}</section>`:''}
  <section class="kpi panel" aria-label="Вес"><span class="kl">Вес</span><b class="kv">${lastW?esc(fmt(lastW.w)):'—'}<small> кг</small></b>${wc?`<span class="kd ${wc.kg<0?'up':wc.kg>0?'down':'flat'}">${wc.kg>0?'↑':wc.kg<0?'↓':'→'} ${esc(fmt(Math.abs(Math.round(wc.kg*10)/10)))} кг</span>`:''}${spark(bw.slice(-10).map(m=>m.w),'s3')}</section>
${stOn?`  <section class="kpi panel" aria-label="Шаги"><span class="kl">Шаги в день</span><b class="kv${stAvg==null?' kpi-missing':''}">${stAvg!=null?esc(Math.round(stAvg).toLocaleString(locale())):esc(tr('Нет записей'))}</b><span class="ks">цель ${esc(stepGoal(C.PR()).toLocaleString('ru-RU'))}${stToday!=null?` · сегодня ${esc(stToday.toLocaleString('ru-RU'))}`:''}</span>${spark(st14,'s2')}</section>`:''}
  </div>

  <section class="panel brecs bwide str" aria-labelledby="oph"><h3 id="oph">Последние рекорды</h3>${recs.length?`<ol class="recl">${recs.map(r=>`<li><span class="rd">${esc(dShort(r.date))}</span><span class="rn">${esc(r.ex)}</span><b>${esc(prTxt(r))}</b></li>`).join('')}</ol>`:'<p class="empty">Рекордов пока нет — всё впереди</p>'}</section>

  <section class="panel bgoals ovgoals bwide str" aria-labelledby="ogh"><h3 id="ogh">Цели по упражнениям</h3>${goals.length?`<ul class="gll">${goals.map(g=>{const p=g.done?100:Math.round(g.pct*100);return `<li class="gl${g.done?' done':''}"><p class="gt"><b>${esc(g.ex)}</b><span><span class="sr"> — </span>${esc(fmt(g.w))} кг × ${esc(g.r)}</span></p><span class="gp" title="${g.done?'Цель достигнута':g.by==='weight'?'по рабочему весу':'по расчётной силе'}">${g.done?'✓':g.pct==null?'—':g.by==='e1'?'≈'+p+'%':p+'%'}</span><span class="fbar" aria-hidden="true"><i style="width:${Math.min(100,p)}%"></i></span><span class="ga">${C.canWrite()?`<button type="button" class="ghost ic" data-ged="${esc(g.id)}" aria-label="Изменить цель ${esc(g.ex)}">✎</button>`:''}<button type="button" class="ghost ic" data-gdel="${esc(g.id)}" aria-label="Удалить цель ${esc(g.ex)}">✕</button></span></li>`}).join('')}</ul><p class="note gnote" title="✓ — вес и повторы выполнены в одном подходе. ≈ — оценка по 1ПМ до 10 повторов. Для длинных подходов показан процент рабочего веса при достаточных повторах.">✓ — цель достигнута. ≈ — по 1ПМ. % без ≈ — по весу.</p>`:'<p class="note">Например, «Ягодичный мост 80 кг × 8».</p>'}
    ${C.canWrite()?`<details class="ovgadd" id="ovgadd"${goals.length?'':' open'}><summary>+ Добавить цель</summary><form class="ovgf" id="ovgf"><select id="og_ex" aria-label="Упражнение">${C.exNames().map(e=>`<option>${esc(e)}</option>`).join('')}</select><input id="og_w" inputmode="decimal" placeholder="кг" aria-label="Целевой вес, кг"><input id="og_r" inputmode="numeric" placeholder="повт." aria-label="Повторов"><button type="submit" class="sm">Добавить</button></form></details>`:''}</section>
`}`);
  const overviewRail=$('#overview-analytics .pvo-filter-rail');
  if(overviewRail && filterScroll!=null) overviewRail.scrollLeft=filterScroll;
  syncOverviewSport?.(f,overviewSports);
  C.setHTML($('#jheat'),noData?'':`<section class="panel bheat jheat" aria-labelledby="ohh"><h3 id="ohh">Регулярность</h3><p class="note">Все виды · ${hmN} ${plural(hmN,'тренировка','тренировки','тренировок')} за год</p><p class="hmleg" aria-label="Цвет клетки — тоннаж за день: светлее — меньше, темнее — больше"><span>меньше</span>${[.15,.4,.7,1].map(v=>`<i style="--v:${v}"></i>`).join('')}<span>больше</span></p>
    <div class="hmrow"><div class="hmwrap" tabindex="0" role="group" aria-label="Календарь тренировок, листается вбок"><svg class="hm" viewBox="0 0 ${HL+HW*15} ${HT+7*15}" role="img" aria-label="Календарь тренировок за год: ${hmN} тренировочных дней">${hm}</svg></div>
    <dl class="hmst"><div><dt>В среднем</dt><dd>${esc(fmt(avgW))}<small> в неделю</small></dd></div><div><dt>Лучшая неделя</dt><dd>${bestWk}<small> ${plural(bestWk,'тренировка','тренировки','тренировок')}</small></dd></div><div><dt>Серия</dt><dd>${sk}<small> ${plural(sk,'неделя','недели','недель')} с целью</small></dd></div></dl></div></section>`);
  {const hw=document.querySelector('#jheat .hmwrap');if(hw)requestAnimationFrame(()=>{hw.scrollLeft=hw.scrollWidth})}
}
const weekStartLocal=iso=>{const d=new Date(iso+'T00:00:00Z'),wd=(d.getUTCDay()+6)%7;d.setUTCDate(d.getUTCDate()-wd);return d.toISOString().slice(0,10)};
let gEdit=null;
export function initOverview(ctx){C=ctx;syncTodayPlan=todayPlanSheet();
syncOverviewSport=overviewSportSheet($('#overview-analytics'),id=>{oSport=id;renderOverview()});
$('#todayMore').onclick=showTodayPrefs;
$('#today-prefs-form').addEventListener('submit',e=>{
  e.preventDefault();
  const data=new FormData(e.currentTarget), pick=name=>['show','hide'].includes(data.get(name))?data.get(name):'auto';
  const value=JSON.stringify({food:pick('food'),water:pick('water'),mood:pick('mood')==='hide'?'hide':'show'});
  try{
    localStorage.setItem(todayPrefsKey,value);
    if(localStorage.getItem(todayPrefsKey)!==value) throw new Error('storage');
  }catch{
    $('#today-prefs-status').textContent='Не удалось сохранить настройки «Сегодня».';
    return;
  }
  C.dismiss($('#todayPrefs'),true);
  renderOverview();
});

$('#overview-analytics').addEventListener('focusin',e=>{
  if(e.target.matches('.pvo-filter-rail :is(button,select)')) revealOverviewFilter(e.target);
});
$('#overview-analytics').addEventListener('change',e=>{
  const id=e.target.id;
  if(id==='op_f'||id==='op_t'){opF=$('#op_f').value;opT=$('#op_t').value}
  else if(id==='overview-sport')oSport=e.target.value;
  else return;
  renderOverview();
  $('#'+id)?.focus({preventScroll:true});
});
const onOverviewClick=e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.op){const p=b.dataset.op;oPer=p==='custom'?'custom':+p;renderOverview();$('#overview-analytics [data-op="'+p+'"]')?.focus({preventScroll:true})}
  else if(b.dataset.ovday)C.liveToday(b.dataset.ovday);
  else if(b.dataset.ovform)C.startToday(b.dataset.ovform);
  else if(b.dataset.qa==='w')C.pickSport('past');
  else if(b.dataset.qa==='live')C.pickSport('start');
  else if(b.dataset.qa==='sport')newAct(C.ctxSport());
  else if(b.dataset.qa==='sport-start')newAct(C.ctxSport(),true);
  else if(b.dataset.qa==='activity')newAct('other');
  else if(b.dataset.qa==='today-prefs')showTodayPrefs();
  else if(b.dataset.qa==='legacy-clarify')openLegacyFix();
  else if(b.dataset.qa==='edit-mood'){
    const day=C.today();moodEdit={day,mood:loadWell().days[day]?.mood};renderOverview();
    $('#bento [data-wmood][aria-pressed="true"]')?.focus();
  }
  else if(b.dataset.qa==='close-mood'){
    moodEdit=null;renderOverview();$('#bento [data-qa="edit-mood"]')?.focus();
  }
  else if(b.dataset.drs!=null)resumeDraft(+b.dataset.drs);
  else if(b.dataset.drd!=null){const x=dropDraft(+b.dataset.drd);C.flash('Черновик удалён',x?{label:'Вернуть',fn:()=>restoreDraft(x)}:undefined)}
  else if(b.dataset.wg){C.change({t:'prof',p:{wgoal:Math.max(1,Math.min(7,(+C.PR().wgoal||3)+ +b.dataset.wg))}})}
  else if(b.dataset.ged){const g=(C.PR().goals||[]).find(x=>x.id===b.dataset.ged);if(!g)return;gEdit=g.id;$('#ovgadd').open=true;$('#og_ex').value=g.ex;$('#og_w').value=fmt(g.w);$('#og_r').value=g.r;$('#og_w').focus();C.flash('Измени цель и нажми «Добавить»')}
  else if(b.dataset.gdel){C.change({t:'prof',p:{goals:(C.PR().goals||[]).filter(g=>g.id!==b.dataset.gdel)}})}};
$('#bento').addEventListener('click',onOverviewClick);
$('#overview-analytics').addEventListener('click',onOverviewClick);
$('#overview-analytics').addEventListener('submit',e=>{if(e.target.id!=='ovgf')return;e.preventDefault();const w=num($('#og_w').value),r=Math.round(num($('#og_r').value)||1);
  if(!(w>0)){C.flash('Укажи целевой вес');$('#og_w').focus();return}
  const ng={id:gEdit||'g-'+Date.now().toString(36),ex:$('#og_ex').value,w,r},had=gEdit&&(C.PR().goals||[]).some(g=>g.id===gEdit);gEdit=null;
  if(!C.change({t:'prof',p:{goals:had?C.PR().goals.map(g=>g.id===ng.id?ng:g):[...(C.PR().goals||[]),ng]}}))return;C.receipt(had?'Цель изменена':'Цель добавлена')});
}
