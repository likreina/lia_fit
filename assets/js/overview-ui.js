import {nextScheduledToday,sportScheduleEntries} from './sport-schedule.js';
import {isRestDay} from './program-schedule.js';
// «Сегодня»: показатели, что сегодня, кольца, регулярность, рекорды, цели; переключатель периода.
import {spark} from './v2/sparkline.js';
import {fmtTon} from './muscles.js';
import {getDiaryMode} from './diary-mode.js';
import {cycleLine,loadWell,moodTodayHTML,moodWeek} from './wellness-ui.js';
import {MOODS} from './cycle.js';
import {todayNutritionFacts,todayNutritionWeekHTML,todayNutritionWeightHTML} from './today-nutrition.js';
import {foodTargetOn} from './food-ui.js';
import {todayCompletedHTML,todayMealsHTML,todayMoodHTML,todayWeekBarHTML,todayTrainingFacts,todayWeek,todayWeekHTML} from './today-summary.js';
import {dLong,dShort,esc,fmt,gymName,legacyFixes,live,num,plural,prTxt,prsOf} from './core.js';
import {dayTotals,periodSummary,waterNorm,weightChange} from './nutrition.js';
import {calendarWeek,digest,goalProgress,periodStats,uncertainDumbbellRows,streak,suggestWorkout} from './summary.js';
import {recForExercise} from './engine-view.js';
import {dropDraft,liveDrafts,liveOverview,restoreDraft,resumeDraft,stepFor} from './sections/workout/live-ui.js';
import {getLang,locale,t,tr} from './i18n.js';
import {newAct,stepGoal} from './sections/workout/activity-ui.js';
import {overviewProgram} from './program-ui.js';
import {sessionsOf,sportOf} from './session.js';
import {firstRunHTML,todaySkeletonHTML} from './v2/today-states.js';
import {openLegacyFix} from './profile-ui.js';
import {openSmithMerge,smithCard} from './v2/smith-merge-ui.js';
import {todayPlanSheet} from './v2/today-plan-sheet.js';
import {historyReviewCard,initHistoryReview} from './history-review-ui.js';
import {overviewControls, overviewPeriodLength, overviewSportOptions} from './v2/progress-overview.js';
import {balanceToday,watchTodayBalance} from './v2/today-balance.js';
import {overviewSportSheet} from './v2/progress-sport-sheet.js';


import {readTrainingPreference,trainingPreferenceOp} from './training-preferences.js';

const addDays=(iso,n)=>{const d=new Date(iso+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
const $=s=>document.querySelector(s);
let C=null, syncTodayPlan, syncOverviewSport;
const todayPrefsKey='lia_today_visibility';
const todayPrefFields={food:'todayFood',water:'todayWater',mood:'todayMood'};
const readTodayPrefs=()=>{
  let raw={};
  try { raw=JSON.parse(localStorage.getItem(todayPrefsKey)||'{}')||{}; } catch { /* defaults */ }
  const choice=(key,defaultValue)=>{
    const saved=readTrainingPreference(C?.PR?.(),todayPrefFields[key]);
    const value=saved===undefined?raw[key]:saved;
    return ['show','hide'].includes(value)?value:defaultValue;
  };
  return {food:choice('food','auto'),water:choice('water','auto'),mood:choice('mood','show')};
};
function showTodayPrefs(){
  const form=$('#today-prefs-form'), prefs=readTodayPrefs();
  for(const [name,value] of Object.entries(prefs)) form.elements.namedItem(name).value=value;
  $('#today-prefs-status').textContent='';
  C.openOv($('#todayPrefs'));
  $('#todayPrefsTitle').focus({preventScroll:true});
}
/* ---------- обзор (бенто): показатели, что сегодня, кольца, регулярность, рекорды, цели ---------- */
let balanceWatched=false;
let oPer=7,opF='',opT='',oSport=null,moodEdit=null;
const delta=(cur,prev,inv=false)=>{if(!prev||cur==null)return '';const d=cur/prev-1,good=inv?d<0:d>0,cls=Math.abs(d)<.005?'flat':good?'up':'down';
  return `<span class="kd ${cls}">${d>0?'↑':d<0?'↓':'→'} ${Math.abs(Math.round(d*100))}%</span>`};

// По макету на компьютере период и вид спорта стоят в строке заголовка.
const wideHead=matchMedia('(min-width:1024px)');
function placeToolbar(redrawn){
  const head=$('#pvoHead'), fresh=$('#overview-analytics > .pvo-toolbar');
  if(redrawn===true)head.replaceChildren();
  if(fresh)head.replaceChildren(fresh);
  const bar=head.firstElementChild;
  if(bar&&!wideHead.matches)$('#overview-analytics').prepend(bar);
}
export function renderOverview(){if(!C)return;
  const sportLabel=()=>{const n=sportOf(C.ctxSport()).n;return locale()==='ru'?n.toLowerCase():n};
  const td=C.today(),MM=C.mcMap(),goal=+C.PR().wgoal||3,ACT=(C.PR().acts||[]).filter(a=>a.date),WA_=[...C.W().filter(w=>!w.arch),...ACT],sk=streak(WA_,goal,td);
  // Сравнение — с таким же отрезком прямо перед выбранным периодом.
  const oc=oPer==='custom',oWeek=oPer===7,oEnd=oc?(opT&&opT<td?opT:td):oWeek?calendarWeek(td).to:td,oLen=oc?Math.max(1,Math.min(731,Math.round((new Date(oEnd)-new Date(opF||addDays(oEnd,-29)))/864e5)+1)):overviewPeriodLength(oPer),S=periodStats(C.W(),C.B(),C.M(),MM,oEnd,oLen),first=C.W().reduce((m,w)=>!m||w.date<m?w.date:m,'');
  {const pF=addDays(S.from,-oLen),pT=addDays(S.from,-1);S.workouts+=ACT.filter(a=>a.date>=S.from&&a.date<=oEnd).length;S.prevWorkouts+=ACT.filter(a=>a.date>=pF&&a.date<=pT).length}
  if(oc&&(!first||addDays(S.from,-oLen)<first)){S.prevWorkouts=0;S.prevTonnage=0}
  const wkStart=weekStartLocal(td);
  const prevFrom=addDays(S.from,-oLen),prevTo=addDays(S.from,-1);
  const P=C.nutPlan(),F=periodSummary(C.FD(),C.WA(),S.from,oEnd,P.target||null),Fp=periodSummary(C.FD(),C.WA(),prevFrom,prevTo,P.target||null);
  const rN=oLen,dN=Array.from({length:rN},(_,i)=>addDays(S.from,i));
  const kcalSeries=dN.map(d=>{const day=dayTotals(C.FD(),d);return day.n?day.kcal:null});
  const bw=C.B().filter(m=>m.w>0&&m.date>=S.from&&m.date<=oEnd).sort((a,b)=>a.date.localeCompare(b.date)),lastW=bw.at(-1),wc=weightChange(bw,S.from,oEnd);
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
  const hmMax=Math.max(1,...Object.values(dayT));
  let hm='',hmN=0,bestWk=0;const wkCnt=[];
  for(let c=0;c<HW;c++){let n=0;
    for(let r=0;r<7;r++){const d=addDays(hmStart,c*7+r);if(d>td)continue;const v=dayT[d]||0;if(v){hmN++;n++}
      hm+=`<rect x="${c*15}" y="${r*15}" width="12" height="12" rx="1" class="${v?'on':''}" style="--v:${(v/hmMax).toFixed(2)}"><title>${esc(dLong(d))}${v?` — тренировка${kgByDay[d]?', '+esc(fmtTon(kgByDay[d])):''}`:''}</title></rect>`}
    wkCnt.push(n);bestWk=Math.max(bestWk,n)}
  const fw=wkCnt.findIndex(n=>n>0),activeW=fw<0?0:HW-fw,avgW=activeW?Math.round(hmN/activeW*10)/10:0;
  const WL=live(C.W()),allRecs=WL.filter(w=>w.date>=S.from&&w.date<=oEnd).flatMap(w=>prsOf(WL,w).map(p=>({...p,date:w.date,wid:w.id}))).sort((a,b)=>b.date.localeCompare(a.date)),recs=allRecs.slice(0,6);
  const recsP=allRecs,dg=S.workouts?digest(C.W(),C.B(),C.M(),C.MC(),S.from,oEnd):null,bestG=dg?.all?.length?dg.all.reduce((a,x)=>x.pct>a.pct?x:a):null,tT=dayTotals(C.FD(),td);
  const pastWorkouts=WL.filter(w=>w.date<td);
  const sg=suggestWorkout(pastWorkouts,C.M(),td);
  const sw=sg?.workout,tips=sw?(sw.items||[]).map(it=>{const p=recForExercise(pastWorkouts,it.ex,{gym:sw.gym,today:td,stepOf:stepFor});return p?{ex:it.ex,p}:null}).filter(Boolean).slice(0,3):[];
  const goals=(C.PR().goals||[]).map(g=>({...g,...goalProgress(WL,g)}));
  const STP=C.PR().steps||{},stV=dN.map(d=>STP[d]).filter(v=>Number.isFinite(v)&&v>=0),stAvg=stV.length?stV.reduce((x,y)=>x+y,0)/stV.length:null,stepSeries=dN.map(d=>STP[d]??null);
  const noData=!C.W().length&&!ACT.length;
  const noHistory=!WL.some(w=>w.date<=td)&&!ACT.some(a=>a.date<=td);
  const sport=C.ctxIsSport(), can=C.canWrite(), running=liveOverview();
  const {completed,latest}=todayTrainingFacts(C.W(),ACT,C.ctxSport(),td,C.wTon);
  const foodOnly=getDiaryMode()==='nutrition';
  const now=new Date();
  const scheduled=running||foodOnly?null:nextScheduledToday(C.PR(),td,now.toTimeString().slice(0,5));
  // UX-03 · Q3: «День отдыха» — только при явной отметке в расписании активной программы
  const restToday=!running&&!foodOnly&&!sport&&!completed.length&&!scheduled&&
    (C.PR().programs||[]).some(p=>p.status==='active'&&isRestDay(C.PR(),p.id,td));
  // Записано сегодня — под зелёным блоком всё равно показываем следующий день программы.
  const program=scheduled?.sport==='strength'?overviewProgram(scheduled):
    restToday||running||foodOnly||sport||scheduled?null:overviewProgram(null,completed.length>0);
  const nextDay=completed.length&&program?.state==='planned'?program:null;
  // Идущая тренировка всегда первая. Список дня отражает только записи журнала.
  const title=running?'live':foodOnly?'nutrition':completed.length>1?'multiple':completed.length===1?'done':
    restToday?'rest':program?.state||(latest?'self':noHistory?'new':'unplanned');
  const action=(label,attrs)=>can?`<button type="button" class="primary today-day-action" ${attrs}>${esc(label)}</button>`:'';
  const start=()=>sport?action(t('Записать · {0}',sportLabel()),'data-qa="sport"'):action('Начать тренировку','data-qa="live"');
  const foodHiddenNote='<p class="today-hidden-note">Питание скрыто с «Сегодня» · <button type="button" class="ghost sm" data-qa="today-prefs">Настроить</button></p>';
  const hero=running?`<div class="today-running">
      <p class="ovpk"><span class="today-running-dot" aria-hidden="true"></span><span>Тренировка идёт</span><span aria-hidden="true"> · </span><span id="today-running-time">${esc(running.elapsed)}</span></p>
      <p class="ovpt">${esc(running.title)}</p>
      <p class="note today-running-progress"><span id="today-running-sets">${esc(t('Подходы · {0} из {1}',running.done,running.total))}</span><span id="today-running-exercise"${running.exercise?'':' hidden'}> <span aria-hidden="true">·</span> <span data-current-live-exercise>${running.exercise?esc(t('Сейчас: {0}',running.exercise)):''}</span></span></p>
      ${action('Продолжить тренировку','data-qa="live"')}
    </div>`:foodOnly?(prefs.food==='hide'?foodHiddenNote:todayMealsHTML({day:td,entries:C.FD(),total:tT,kc:C.kc,canWrite:can,primary:true,target:foodTargetOn(td)})):
    scheduled&&scheduled.sport!=='strength'?`<div class="ovplan"><p class="ovpt">${esc(scheduled.time+' · '+sportOf(scheduled.sport).n)}</p>${action('Начать тренировку',`data-qa="scheduled-sport" data-slot="${esc(scheduled.key)}"`)}</div>`:
    completed.length?todayCompletedHTML(completed)+(nextDay?nextDay.html:
      can?`<div class="today-links">${sport?`<button type="button" data-qa="sport-start">Ещё тренировка</button><button type="button" data-qa="activity">Записать активность</button>`:'<button type="button" data-qa="live">Ещё тренировка</button><button type="button" class="today-other" data-qa="other-sport">+ Другой вид спорта</button>'}<button type="button" data-qa="w">Записать прошедшую</button></div>`:''):
    program?program.html:title==='rest'?`<div class="ovplan ovrest today-rest" data-today-rest><p class="ovpt">День отдыха</p>
      <p class="note">День отдыха по расписанию</p>${can?'<button type="button" class="ghost sm" data-qa="live">Всё равно потренироваться</button>':''}</div>`:
    title==='new'&&can&&!foodOnly?firstRunHTML(!!C.signIn?.offered()):
    title==='new'?`<div class="ovempty today-first"><p class="ovpt">С чего начать</p>
      <p class="note today-first-intro">Выбери, с чего начать. Остальное можно настроить позже.</p>
      <ol class="today-first-steps">
        <li>${can?`<button type="button" data-qa="w"><b>Запиши первую тренировку</b><small>Можно добавить и прошлую тренировку</small></button>`:`<span><b>Запиши первую тренировку</b><small>Можно добавить и прошлую тренировку</small></span>`}</li>
        <li><a href="#profile"><b>Задай цель на неделю</b><small>Сколько раз в неделю хочешь тренироваться?</small></a></li>
        <li><a href="#program"><b>Загрузи программу тренера</b><small>Если у тебя есть готовый план</small></a></li>
      </ol>
      ${start()}
    </div>`:
    title==='self'?(()=>{
      // Повторяем только существующую силовую запись. Подсказка по нагрузке
      // необязательна; если её нет, фактом остаётся дата последней тренировки.
      const reference=!sport?(sw||pastWorkouts.reduce((last,w)=>!last||w.date>last.date?w:last,null)):null;
      const names=(reference?.items||[]).map(i=>i.ex).filter(Boolean).slice(0,3);
      const label=sport?t('Записать · {0}',sportLabel()):'Начать тренировку';
      return `<div class="ovplan today-self"><p class="ovpk">По прошлым тренировкам</p>
        <p class="ovpt">${esc(t('Последняя тренировка: {0}',dLong(latest.date)))}</p>
        ${names.length?`<p class="note">${esc([reference.date===latest.date?'':dLong(reference.date),gymName(reference.gym),names.join(', ')].filter(Boolean).join(' · '))}</p>`:''}
        ${reference&&reference===sw&&tips.length?`<ul class="ovtips">${tips.map(tip=>`<li><b>${esc(tip.ex)}</b>: ${esc(fmt(tip.p.w))} кг × ${tip.p.r}<small> — ${esc(tip.p.why)}</small></li>`).join('')}</ul>`:''}
        ${can&&reference&&names.length?`<div class="qrow">${action('Повторить тренировку',`data-ovday="${esc(reference.id)}"`)}<button type="button" class="ghost sm" data-qa="live">Начать с нуля</button><button type="button" class="lnk" data-ovform="${esc(reference.id)}">Записать формой</button></div>`:
          action(label,sport?'data-qa="sport"':'data-qa="live"')}
      </div>`;
    })():
    `<div class="ovplan ovrest"><p class="ovpt">${sport?esc(t('Сегодня ещё нет записей: {0}',sportLabel())):'Сегодня нет записей о тренировках'}</p>
      ${start()}</div>`;
  const week=todayWeek(C.W(),C.PR(),C.ctxSport(),wkStart,td,allRecs,C.wTon);
  week.range=new Intl.DateTimeFormat(locale(),{day:'numeric',month:'short'}).formatRange(new Date(wkStart+'T12:00:00'),new Date(addDays(wkStart,6)+'T12:00:00')).replace(/\.$/,'');
  const selectedMood=showMood?loadWell().days[td]?.mood:null;
  const mood=MOODS.find(m=>m[0]===selectedMood)?.[2];
  if(moodEdit&&(moodEdit.day!==td||moodEdit.mood!==selectedMood)) moodEdit=null;
  const focusMood=document.activeElement?.matches('[data-wmood]');
  const canEditMood=can&&showMood&&(!mood||!!moodEdit);
  const cycleHint=C.PR().sex==='f'?cycleLine(td,showMood):'';
  const latestWeight=foodOnly?C.B().filter(m=>m.date<=td&&Number.isFinite(m.w)).sort((a,b)=>b.date.localeCompare(a.date))[0]:null;
  const nutritionWeek=foodOnly?todayNutritionFacts({food:foodVisible?C.FD():[],water:waterVisible?C.WA():{},body:C.B(),
    from:wkStart,to:td,proteinTarget:P.protein,waterWeight:num(C.PR().w)||C.lastBW(),trainedOn:C.trainedOn}):null;
  const foodFacts=foodOnly?todayTrainingFacts(C.W(),ACT,'all',td,C.wTon).completed:[];
  const foodTarget=foodVisible?foodTargetOn(td):null;
  const dayLabel=new Date(td+'T12:00:00').toLocaleDateString(locale(),{weekday:'long',day:'numeric',month:'long'});
  $('#today-date').textContent=dayLabel.charAt(0).toLocaleUpperCase(locale())+dayLabel.slice(1);
  const pending=can?uncertainDumbbellRows(C.W(),'0000-01-01','9999-12-31').sort((a,b)=>b.date.localeCompare(a.date)):[];
  const legacyCount=can?legacyFixes(C.W())[1]:0;
  const clarify=historyReviewCard(pending,legacyCount)+(can?smithCard(C.W(),C.PR()):'');
  const noRecords=!C.W().length&&!(C.PR().acts||[]).length;
  // Большой дневник читается из IndexedDB после первой отрисовки: пока его нет, показываем скелетон.
  const loading=noRecords&&!!localStorage.getItem('lia_large');
  if(loading){C.setHTML($('#bento'),todaySkeletonHTML());return}
  C.setHTML($('#bento'),`
  <div class="today-main">
  <section class="panel btoday bwide ${running?'today-livecard':'thero'}" id="ovtoday" aria-labelledby="ovth" data-today-state="${title}"><h3 id="ovth" class="sr">Сегодня</h3>
    ${foodOnly?'':todayWeekBarHTML(week)}
    ${hero}
    ${can&&!foodOnly&&!running&&!completed.length&&title!=='new'&&title!=='planned'?'<button type="button" class="ghost sm today-past" data-qa="w">Записать прошлую тренировку</button>':''}
  </section>
  ${foodOnly&&foodFacts.length?`<section class="panel">${todayCompletedHTML(foodFacts)}</section>`:''}
  ${latestWeight?`<section class="panel today-body-weight"><h3>${esc(tr('Вес'))}</h3><a href="#body"><b>${esc(fmt(latestWeight.w))} ${esc(tr('кг'))}</b> · ${esc(dLong(latestWeight.date))}</a>${todayNutritionWeightHTML(nutritionWeek?.weight)}</section>`:''}
  <section class="panel today-quickbox bwide" aria-labelledby="today-quick-title"><h3 id="today-quick-title">Быстро записать</h3>
  <nav class="today-quick" aria-label="Быстрые действия">
    ${!foodOnly&&sport&&can&&C.ctxList().length>1&&prefs.food!=='hide'?`<button type="button" data-qa="sport"><span>${esc(sportOf(C.ctxSport()).n)}</span></button>`:`<a href="#food?day=${esc(td)}${can?'&amp;form=food':''}"><span>Еда</span></a>`}
    <a href="#food?day=${esc(td)}&amp;view=water"><span>Вода</span></a>
    <a href="${can?'#body?form=measure':'#body'}"><span>Замер</span></a>
    <a href="#steps"><span>Шаги</span></a>
    ${C.PR().sex==='f'?'<a href="#cycle"><span>Цикл</span></a>':''}
  </nav></section>
  ${canEditMood?moodTodayHTML(td,C.PR().sex==='f'):mood?todayMoodHTML(mood,can):''}
  ${canEditMood&&mood?'<button class="ghost sm today-mood-close" type="button" data-qa="close-mood">Закрыть редактирование самочувствия</button>':''}
  ${cycleHint?`<details class="today-cycle-note"><summary>${esc(tr('Цикл'))}</summary>${cycleHint}</details>`:''}
${C.canWrite()&&liveDrafts().length?`  <section class="panel tdraft bwide" aria-labelledby="tdh"><h3 id="tdh">Черновики тренировок</h3><ul class="tdl">${liveDrafts().map((d,i)=>`<li><span><b>${esc(d.title)}</b><small>${d.saved?esc(dShort(new Date(d.saved).toISOString().slice(0,10))):''} · отмечено подходов: ${d.n}</small></span><span class="acts"><button type="button" class="sm" data-drs="${i}">Продолжить</button><button type="button" class="ghost sm" data-drd="${i}" aria-label="Удалить черновик ${esc(d.title)}">Удалить</button></span></li>`).join('')}</ul></section>
`:''}
  </div>
  <div class="today-aside">
  ${nutritionWeek?todayNutritionWeekHTML(nutritionWeek,C.kc):todayWeekHTML(week)}
  ${!foodOnly&&prefs.food==='hide'?'<section class="panel bwide">'+foodHiddenNote+'</section>':''}
  ${waterVisible?todayWaterHTML(C.WA()[td]||0,waterTarget,td,can):''}


  ${(foodOnly?running&&prefs.food!=='hide':foodVisible)?todayMealsHTML({day:td,entries:C.FD(),total:tT,kc:C.kc,canWrite:can,target:foodTarget}):''}
  ${clarify}
  </div>
`);
  balanceToday($('#bento'));
  if(!balanceWatched){balanceWatched=true;watchTodayBalance($('#bento'))}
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
      <p class="note">${esc(tr('Укажи, сколько было гантелей. После сохранения эти записи войдут в тоннаж.'))}</p>
      <ul>${uncertainDumbbellRows(C.W(),S.from,oEnd).sort((a,b)=>b.date.localeCompare(a.date)).map(({wid,ii,date,item})=>
        `<li><button type="button" class="ghost sm" data-ie="${esc(wid)}" data-ii="${ii}" data-iex="${esc(item.ex)}"><span>${esc(item.ex)}</span><small>${esc(dShort(date))} · ${esc(t('{0} кг на руку',fmt(item.w)))}</small></button></li>`).join('')}</ul></details>`:'';
  // The overall weekly goal belongs to all logged sports, not an isolated sport.
  // The numerator and the displayed period use the same dates.
  const useGoal=f==='all'||overviewSports.length===1;
  const target=useGoal&&oLen>=7?Math.round(goal*oLen/7):0;
  const previousCaption=t('К прошлому периоду: {0} — {1}',dLong(prevFrom),dLong(prevTo));
  const comparable=(current,previous)=>!oWeek&&previous>0
    ? `<span title="${esc(previousCaption)}">${delta(current,previous)}</span>` : '';
  const weight=lastW ? `<section class="kpi panel pvo-weight" aria-labelledby="pvoWeightTitle">
    <h3 id="pvoWeightTitle">Динамика веса</h3>
    <div class="pvo-weight-fact"><b class="kv">${esc(fmt(lastW.w))}<small> кг</small></b>
      ${wc && wc.kg ? `<span>${wc.kg<0?'−':'+'}${esc(fmt(Math.abs(Math.round(wc.kg*10)/10)))} кг</span>` : ''}</div>
    ${spark(bw.map(m=>m.w),'s3')}<p class="note">${esc(dLong(bw[0].date))}${bw[0].date!==lastW.date?` — ${esc(dLong(lastW.date))}`:''}</p>
    <a class="pvo-inline-link" href="#body">Вес и замеры</a></section>` : '';
  const recentStrength=WL.filter(w=>w.date>=S.from&&w.date<=oEnd);
  const spanDays=oLen<=14?1:7,loadBuckets=Array(Math.ceil(oLen/spanDays)).fill(0);
  for(const w of recentStrength) {
    const i=Math.floor((Date.parse(w.date)-Date.parse(S.from))/864e5/spanDays);
    if(i>=0&&i<loadBuckets.length)loadBuckets[i]+=C.wTon(w);
  }
  const load=recentStrength.length && S.tonnage>0 ? `<section class="kpi panel pvo-load" aria-labelledby="pvoLoadTitle">
    <div class="pvo-head-row"><h3 id="pvoLoadTitle">Динамика нагрузки</h3><span class="pvo-note"><span class="pvo-wide">${esc(tr(spanDays===1?'тоннаж по дням':'тоннаж по неделям'))}</span><span class="pvo-narrow">${esc(tr(spanDays===1?'по дням':'по неделям'))}</span></span></div>
    ${oWeek?weekBars(S.from,loadBuckets,td):spark(loadBuckets)}<a class="pvo-inline-link" href="#journal?startDate=${esc(S.from)}&amp;endDate=${esc(oEnd)}">Журнал тренировок</a>
  </section>` : '';
  const periodResult=recsP[0];
  const result=periodResult||bestG?.pct>0||target&&progressWorkouts>=target ? `<section class="panel pvo-result bwide" aria-labelledby="pvoResultTitle">
    <h3 id="pvoResultTitle">Главный результат</h3>
    ${periodResult ? `<p class="note">${esc(tr('Новый рекорд'))} · ${esc(dShort(periodResult.date))}</p>
      <p class="pvo-result-fact"><a href="#journal?workout=${esc(encodeURIComponent(periodResult.wid))}">${esc(periodResult.ex)}</a>
      <b>${esc(prTxt(periodResult))}</b></p>`
      : bestG?.pct>0 ? `<p>Сильнее всего выросло: <b>${esc(bestG.ex)}</b> · ${esc(C.pctT(bestG.pct))}</p>`
      : '<p>Цель по тренировкам выполнена</p>'}
  </section>` : '';
  const recoveryMood=showMood?moodWeek(S.from,oEnd):'';
  const detailsOpen=$('#jheat .pvo-period-detail details')?.open;
  const countChange=comparable(progressWorkouts,Math.max(0,progressPrevious));
  const tonnageChange=S.tonnage||!S.tonUnsure?comparable(S.tonnage,S.prevTonnage):'';
  const training=strengthDetails ? {
    goal:target,goalCaption:tr(oPer===7?'Цель на неделю':oPer===30?'Цель на месяц':'Цель на период'),
    countChange,prevWeek:oWeek?{n:Math.max(0,progressPrevious),ton:S.prevTonnage}:null,
    tonnage:S.tonnage?esc(S.tonnage>=1000?t('{0} т',fmt(Math.round(S.tonnage/100)/10)):fmtTon(S.tonnage)):
      `<small class="pvo-unavailable">${esc(tr(S.tonUnsure?'Недостаточно данных':recentStrength.length?'Нет внешнего веса':'Нет записей'))}</small>`,
    tonnageChange,previousCaption:countChange||tonnageChange?previousCaption:'',
    records:recsP.length,
    tonnageNote:S.tonUnsure?`<p class="note">${esc(t('Вне тоннажа · {0} зап. Уточни количество гантелей.',S.tonUnsure))}</p>${tonReview}`:'',
  } : null;
  // «Поделиться»: выбрана неделя — она; иначе последняя полная неделя внутри периода.
  const shareWeek=weekStartLocal(oWeek?oEnd:addDays(oEnd,-6-new Date(oEnd+'T00:00:00Z').getUTCDay()));
  // Панель фильтров на компьютере уезжает в заголовок: убираем старую, только когда разметка обновилась.
  const redrawn=C.setHTML($('#overview-analytics'),`${noData?'<section class="panel bwide"><h3>Здесь появится прогресс</h3><p class="note">Итоги появятся после первой тренировки.</p><button type="button" data-qa="w">Записать тренировку</button></section>':overviewControls({period:oPer,from:S.from,to:oEnd,today:td,sport:f,sports:overviewSports})}
    <div class="pvo-left">${!noData&&strengthDetails&&getLang()==='ru'&&WL.some(w=>w.date>=shareWeek&&w.date<=addDays(shareWeek,6))?`<p class="pvo-share bwide"><button type="button" class="ghost sm" data-sharing="week" data-week="${shareWeek}">Поделиться итогами недели</button></p>`:''}
    <div id="spt">${C.progressSports({from:S.from,to:oEnd},f,!noData,training)}</div>
    ${!noData&&strengthDetails&&recs.length?`<section class="panel brecs bwide str" aria-labelledby="oph"><div class="pvo-head-row"><h3 id="oph">Рекорды периода</h3><span class="pvo-note">${recsP.length}</span></div><ol class="recl">${recs.map(r=>`<li><span class="rd">${esc(dShort(r.date))}</span><span class="rn">${esc(r.ex)}</span><b>${esc(prTxt(r))}</b></li>`).join('')}</ol></section>`:''}</div>
    ${!noData&&strengthDetails||weight||strengthDetails&&load?`<div class="pvo-side">${!noData&&strengthDetails?result:''}
    ${weight||strengthDetails&&load?`<div class="pvo-trends">${weight}${strengthDetails?load:''}</div>`:''}
    ${noData||!strengthDetails?'':`<section class="panel bgoals ovgoals bwide str" aria-labelledby="ogh"><div class="pvo-head-row"><h3 id="ogh">Цели по упражнениям</h3><span class="pvo-note pvo-all-time">${esc(tr('За всё время').toLocaleLowerCase(locale()))}</span></div>${goals.length?`<ul class="gll">${goals.map(g=>{const p=g.done?100:Math.round(g.pct*100);return `<li class="gl${g.done?' done':p>=75&&g.pct!=null?' near':''}"><p class="gt"><b>${esc(g.ex)}</b></p><p class="gc">${esc(t('цель {0}{1}',`${fmt(g.w)} кг × ${g.r}`,''))}</p><span class="gp" title="${g.done?'Цель достигнута':g.by==='weight'?'по рабочему весу':'по расчётной силе'}">${g.done?'✓':g.pct==null?'—':g.by==='e1'?'≈'+p+'%':p+'%'}</span><span class="fbar" aria-hidden="true"><i style="width:${Math.min(100,p)}%"></i></span><span class="ga">${C.canWrite()?`<button type="button" class="ghost ic" data-ged="${esc(g.id)}" aria-label="Изменить цель ${esc(g.ex)}"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/></svg></button>`:''}<button type="button" class="ghost ic" data-gdel="${esc(g.id)}" aria-label="Удалить цель ${esc(g.ex)}"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></span></li>`}).join('')}</ul><p class="note gnote" title="Галочка означает, что вес и повторы достигнуты в одном подходе. Знак ≈ показывает оценку по 1ПМ до 10 повторов. В длинных подходах сравниваем вес при достаточном числе повторов.">✓ — цель достигнута. ≈ — по 1ПМ. % без ≈ — по весу.</p>`:'<p class="note">Например, «Ягодичный мост 80 кг × 8».</p>'}
    ${C.canWrite()?`<details class="ovgadd" id="ovgadd"${goals.length?'':' open'}><summary>+ Добавить цель</summary><form class="ovgf" id="ovgf"><select id="og_ex" aria-label="Упражнение">${C.exNames().map(e=>`<option value="${esc(e)}">${esc(e)}</option>`).join('')}</select><input autocomplete="off" id="og_w" inputmode="decimal" placeholder="кг" aria-label="Целевой вес, кг"><input autocomplete="off" id="og_r" inputmode="numeric" placeholder="повт." aria-label="Повторов"><button type="submit" class="sm">Добавить</button></form></details>`:''}</section>`}</div>`:''}
    ${recoveryMood?`<section class="panel pvo-recovery bwide" aria-label="${esc(tr('Восстановление'))}">${recoveryMood}</section>`:''}
`);
  placeToolbar(redrawn);
  syncOverviewSport?.(f,overviewSports,sessionsOf(WL,ACT).reduce((by,s)=>{by[s.sport]=(by[s.sport]||0)+1;return by},{}));
  // «Другие показатели» по макету — последняя строка страницы, под «Регулярностью».
  const otherPeriod=noData||!strengthDetails?'':`${showProt||showWater||foodOn&&foodVisible&&F.logged||stAvg!=null?`<section class="panel bwide pvo-period-detail" aria-label="${esc(tr('Другие показатели периода'))}"><details${detailsOpen?' open':''}><summary>Другие показатели периода</summary>
    ${showProt||showWater?`<ul class="pvo-habits">
      ${showProt?`<li>${esc(t('Белок {0} из {1} дней',protDays,rN))}</li>`:''}
      ${showWater?`<li>${esc(t('Вода {0} из {1} дней',waterDays,rN))}</li>`:''}</ul>`:''}
    ${foodOn&&foodVisible&&F.logged?`<div class="pvo-extra"><b>Калории в день</b> ${esc(C.kc(F.avg))} ${Fp.logged?comparable(F.avg,Fp.avg):''}${spark(kcalSeries,'s2')}</div>`:''}
    ${stAvg!=null?`<div class="pvo-extra"><b>Шаги в день</b> ${esc(Math.round(stAvg).toLocaleString(locale()))} · ${esc(t('Цель: {0}',stepGoal(C.PR()).toLocaleString(locale())))}${spark(stepSeries,'s2')}</div>`:''}
  </details></section>`:''}`;
  C.setHTML($('#jheat'),noData?'':`<section class="panel bheat jheat" aria-labelledby="ohh"><div class="pvo-head-row"><h3 id="ohh">Регулярность</h3>${getLang()==='ru'&&hmN?'<button type="button" class="ghost sm" data-sharing="year">Поделиться</button>':''}<p class="pvo-note"><span class="pvo-wide">Все виды · ${hmN} ${plural(hmN,'тренировка','тренировки','тренировок')} за год</span><span class="pvo-narrow">${hmN} за год</span></p></div>
    <div class="hmrow"><div class="hmwrap"><svg class="hm" viewBox="0 0 ${HW*15-3} ${7*15-3}" role="img" aria-label="Календарь тренировок за год: ${hmN} тренировочных дней">${hm}</svg></div>
    <p class="hmleg" aria-label="Цвет клетки — тоннаж за день: светлее — меньше, темнее — больше"><span>меньше</span>${[.15,.4,.7,1].map(v=>`<i style="--v:${v}"></i>`).join('')}<span>больше</span></p>
    <dl class="hmst"><div><dt>в среднем в неделю</dt><dd>${esc(fmt(avgW))}</dd></div><div><dt>лучшая неделя</dt><dd>${bestWk}</dd></div><div><dt>недель подряд с целью</dt><dd>${sk}</dd></div></dl></div></section>${otherPeriod}`);
}
// Вода на «Сегодня»: стакан — 250 мл, всего стаканов по норме; кнопки пишут ту же запись, что и в дневнике питания.
const todayWaterHTML=(ml,target,day,can)=>{
  const fmtMl=v=>v.toLocaleString(locale()),cups=Math.min(16,Math.ceil((target||2000)/250)),full=Math.floor(ml/250);
  const note=(ml>0?t('{0} л',(ml/1000).toLocaleString(locale(),{maximumFractionDigits:2})):t('За сегодня нет записей'))+(target?' · '+t('норма {0} мл',fmtMl(target)):'');
  return `<section class="panel bwide today-water" aria-labelledby="today-water-title"><h3 id="today-water-title"><a href="#food?day=${esc(day)}&amp;view=water">Вода</a></h3>
    <p class="note">${esc(note)}</p>
    <div class="today-cups" aria-hidden="true">${Array.from({length:cups},(_,i)=>`<i${i<full?' class="on"':''}></i>`).join('')}</div>
    ${can?`<div class="today-water-add">${[250,500].map(v=>`<button type="button" class="ghost" data-twater="${v}">+ ${v} мл</button>`).join('')}</div>`:''}</section>`;
};
// Неделя по дням: подписи «пн 21 … вс 27», будущие дни пустые.
const weekBars=(from,values,today)=>{
  const max=Math.max(1,...values);
  return `<ol class="pvo-days">${values.map((v,i)=>{
    const day=new Date(Date.parse(from)+i*864e5),iso=day.toISOString().slice(0,10);
    const label=day.toLocaleDateString(locale(),{weekday:'short',timeZone:'UTC'})+' '+day.getUTCDate();
    const value=iso>today?'':v>0?fmtTon(v):'—';
    return `<li><i style="--h:${(v/max*100).toFixed(1)}%" aria-hidden="true"></i><span aria-hidden="true">${esc(label)}</span><span class="sr">${esc(label)}${value?': '+esc(value):''}</span></li>`;
  }).join('')}</ol>`;
};
const weekStartLocal=iso=>{const d=new Date(iso+'T00:00:00Z'),wd=(d.getUTCDay()+6)%7;d.setUTCDate(d.getUTCDate()-wd);return d.toISOString().slice(0,10)};
let gEdit=null;
export function initOverview(ctx){C=ctx;document.addEventListener('diarymodechange',renderOverview);initHistoryReview(C,renderOverview);syncTodayPlan=todayPlanSheet();
syncOverviewSport=overviewSportSheet(document.body,id=>{oSport=id;renderOverview()});
$('#todayMore').onclick=showTodayPrefs;
$('#today-prefs-form').addEventListener('submit',e=>{
  e.preventDefault();
  const data=new FormData(e.currentTarget), pick=name=>['show','hide'].includes(data.get(name))?data.get(name):'auto';
  const prefs={food:pick('food'),water:pick('water'),mood:pick('mood')==='hide'?'hide':'show'};
  const current=readTodayPrefs(), value=JSON.stringify(prefs);
  let before;
  try{
    before=localStorage.getItem(todayPrefsKey);
    localStorage.setItem(todayPrefsKey,value);
    if(localStorage.getItem(todayPrefsKey)!==value) throw new Error('storage');
    const ops=Object.entries(prefs).flatMap(([name,v])=>{
      const op=v!==current[name]&&trainingPreferenceOp(C.PR(),todayPrefFields[name],null,v);
      return op?[op]:[];
    });
    const denied=ops.some(op=>readTrainingPreference(C.PR(),op.pref)!==undefined)&&!C.canWrite();
    if (denied || ops.length&&C.canWrite()&&!C.changeBatch(ops)) {
      if (before===null) localStorage.removeItem(todayPrefsKey);else localStorage.setItem(todayPrefsKey,before);
      throw new Error('storage');
    }
  } catch {
    $('#today-prefs-status').textContent=tr('Не удалось сохранить настройки «Сегодня».');
    return;
  }
  C.dismiss($('#todayPrefs'),true);
  renderOverview();
});

const onPeriodChange=e=>{
  const id=e.target.id;
  if(id==='op_f'||id==='op_t'){opF=$('#op_f').value;opT=$('#op_t').value}
  else if(id==='overview-period')oPer=e.target.value==='custom'?'custom':+e.target.value;
  else if(id==='overview-sport')oSport=e.target.value;
  else return;
  renderOverview();
  $('#'+id)?.focus({preventScroll:true});
};
const onPeriodClick=e=>{const b=e.target.closest('button[data-per]');if(!b)return;
  oPer=b.dataset.per==='custom'?'custom':+b.dataset.per;renderOverview();
  $(`.pvo-seg [data-per="${b.dataset.per}"]`)?.focus({preventScroll:true});};
['#overview-analytics','#pvoHead'].forEach(id=>{$(id).addEventListener('change',onPeriodChange);$(id).addEventListener('click',onPeriodClick)});
wideHead.addEventListener('change',placeToolbar);
const onOverviewClick=e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.ovday)C.liveToday(b.dataset.ovday);
  else if(b.dataset.ovform)C.startToday(b.dataset.ovform);
  else if(b.dataset.twater){const day=C.today();C.change({t:'wat',date:day,ml:(C.WA()[day]||0)+Number(b.dataset.twater)});}
  else if(b.dataset.qa==='w')C.pickSport('past');
  else if(b.dataset.qa==='other-sport')C.pickSport('start',true);
  else if(b.dataset.qa==='live')C.pickSport('start');
  else if(b.dataset.qa==='sport')newAct(C.ctxSport());
  else if(b.dataset.qa==='first-program'){location.hash='programs';requestAnimationFrame(()=>$('#progAddHead').click());}
  else if(b.dataset.qa==='sign-in')C.signIn.open();
  else if(b.dataset.qa==='first-import')$('#djopen2').click();
  else if(b.dataset.qa==='scheduled-sport'){const slot=sportScheduleEntries(C.PR()).find(r=>r.key===b.dataset.slot&&r.date===C.today());if(slot&&C.canWrite())newAct(slot.sport,false,slot);}
  else if(b.dataset.qa==='sport-start')newAct(C.ctxSport(),true);
  else if(b.dataset.qa==='activity')newAct('other');
  else if(b.dataset.qa==='today-prefs')showTodayPrefs();
  else if(b.dataset.qa==='legacy-clarify')openLegacyFix();
  else if(b.dataset.qa==='smith-merge')openSmithMerge(C);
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
