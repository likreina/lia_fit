// Сводка «Сегодня»: использует готовые результаты дневника, не записывает данные.
import {esc,plural,prTxt} from './core.js';
import {entryTotals,MEALS} from './nutrition.js';
import {fmtTon} from './muscles.js';
import {fmtDist,fmtDur,mySports,overall,sessionsOf,sportOf,sportRecords,sportStats,totals} from './session.js';
import {t,tr} from './i18n.js';

// Отдельные фактические сессии дня. Очередь программы не содержит назначенных
// дат, поэтому не добавляем по её nextSlot() фиктивную тренировку на сегодня.
export function todayTrainingFacts(workouts,acts,sport,day,tonOf) {
  const selected=sessionsOf(workouts,acts).filter(s=>s.date<=day&&(sport==='all'||s.sport===sport));
  const byWorkout=new Map(workouts.filter(w=>!w.arch&&w.date===day).map(w=>[w.id,w]));
  const byAct=new Map(acts.filter(a=>a.date===day).map(a=>[a.id,a]));
  const completed=selected.filter(s=>s.date===day).map(s=>{
    const workout=s.legacy==='workout'?byWorkout.get(s.id):null;
    const activity=!workout?byAct.get(s.id):null, m=totals(s);
    const customName=typeof activity?.name==='string'?activity.name.trim():'';
    const name=customName||t(sportOf(s.sport).n);
    const ton=workout?tonOf(workout):0;
    const where=workout&&s.id?'#journal?workout='+encodeURIComponent(s.id):
      '#journal?'+new URLSearchParams({sport:s.sport,startDate:day,endDate:day});
    const duration=m.dur>0?fmtDur(m.dur,m.dur<30?'':s.sport):'';
    const details=[
      duration,
      workout&&m.sets>0?t('Подходы: {0}',m.sets):'',
      ton>0?t('Объём: {0}',fmtTon(ton)):'',
      !workout&&m.m>0?fmtDist(m.m,s.sport):''
    ].filter(Boolean);
    return {name,where,details};
  });
  return {completed,latest:selected.find(s=>s.date<day)||null};
}

export function todayCompletedHTML(completed,canWrite,moreAttrs) {
  const single=completed.length===1;
  const rows=completed.map(({name,where,details})=>`<li>
    <a href="${esc(where)}" class="lnk"><b dir="auto">${esc(name)}</b></a>
    ${details.length?`<p class="note">${details.map(esc).join(' · ')}</p>`:''}
  </li>`).join('');
  return `<div class="ovplan ovdone today-completed">
    <p class="ovpt">${single?'Тренировка записана':'Тренировки сегодня'}</p>
    <ul class="today-completed-list">${rows}</ul>
    ${canWrite?`<div class="qrow">
      <button type="button" class="ghost sm" ${moreAttrs}>Ещё тренировка</button>
      <button type="button" class="ghost sm" data-qa="activity">Записать активность</button>
    </div>`:''}
  </div>`;
}

export function todayWeek(workouts,profile,sport,from,to,records,tonOf) {
  const sessions=sessionsOf(workouts,profile.acts);
  const selected=sport==='all'?sessions:sessions.filter(s=>s.sport===sport);
  const recap=overall(selected,from,to);
  const available=Array.isArray(profile.sports)&&profile.sports.length?mySports(profile):[];
  const goals=available.map(s=>+s.freq||0);
  // mySports() подставляет 3 по умолчанию. Здесь отсутствие цели показываем явно.
  const goal=sport==='all'&&goals.length?(goals.every(g=>g>0)?goals.reduce((a,g)=>a+g,0):0):
    available.length?+available.find(s=>s.id===sport)?.freq||0:Math.max(0,+profile.wgoal||0);
  const inWeek=d=>d>=from&&d<=to;
  const strength=sport==='strength'||sport==='all';
  const ton=strength?workouts.filter(w=>!w.arch&&inWeek(w.date)).reduce((sum,w)=>sum+(tonOf(w)||0),0):0;
  const motion=!strength?sportStats(selected,sport,from,to):null;
  const sportIds=sport==='all'?[...new Set(selected.map(s=>s.sport))].filter(id=>id!=='strength'):strength?[]:[sport];
  const sportPrs=sportIds.flatMap(id=>Object.values(sportRecords(selected,id))).filter(r=>r&&inWeek(r.date));
  const strengthPrs=strength?records.filter(r=>inWeek(r.date)):[];
  return {sport,historical:selected.some(s=>s.date<=to),goal,recap,volume:ton?fmtTon(ton):motion?.m?fmtDist(motion.m,sport):'',
    volumeLabel:ton?'Объём':'Дистанция',time:recap.sec?fmtDur(recap.sec,'strength'):'',records:strengthPrs.length+sportPrs.length,highlight:strengthPrs[0]||null};
}
const bounded=n=>Math.max(0,Math.min(100,n));
function meter(pct,kind){
  return `<svg viewBox="0 0 48 48" class="today-ring today-ring-${kind}" aria-hidden="true" focusable="false"><circle class="today-ring-track" cx="24" cy="24" r="20" /><circle class="today-ring-value" cx="24" cy="24" r="20" pathLength="100" stroke-dasharray="${bounded(pct).toFixed(1)} 100" /></svg>`;
}
export function todaySummaryHTML({week,food,foodVisible,target,mood,canWrite,kc,today}){
  const training=week.historical?`<section class="today-stat" aria-labelledby="today-stat-train">
    <span id="today-stat-train">${week.sport==='all'?'Активность':'Тренировки'}</span>
    ${week.goal?`<div class="today-stat-value">${meter(100*week.recap.n/week.goal,'train')}<span class="sr">${esc(t('Тренировок за неделю · {0} из {1}',week.recap.n,week.goal))}</span><b aria-hidden="true">${week.recap.n}/${week.goal}</b></div>`:
      `<div class="today-stat-value"><b>${week.recap.n}</b></div><a href="#profile">Задать цель</a>`}
  </section>`:'';
  const nutrition=foodVisible&&food.n?`<section class="today-stat" aria-labelledby="today-stat-food"><span id="today-stat-food">Питание</span>
    <div class="today-stat-value">${target?meter(100*food.kcal/target,'food'):''}<b>${esc(target?Math.round(100*food.kcal/target)+'%':kc(food.kcal)+' ккал')}</b></div>
    ${target?`<a href="#food?day=${esc(today)}">${esc(food.kcal<=target?t('Осталось {0} ккал',kc(target-food.kcal)):t('Больше нормы на {0} ккал',kc(food.kcal-target)))}</a>`:''}
  </section>`:'';
  const feeling=mood?`<section class="today-stat" aria-labelledby="today-stat-mood"><a id="today-stat-mood" href="#recovery">Самочувствие</a>
    <div class="today-stat-value"><b data-today-mood>${esc(mood)}</b></div>
    ${canWrite?'<button type="button" class="lnk" data-qa="edit-mood">Изменить</button>':''}
  </section>`:'';
  return training||nutrition||feeling?`<section class="panel today-summary" aria-label="Сводка дня">${training}${nutrition}${feeling}</section>`:'';
}
export function todayWeekHTML(week) {
  if(!week.historical) return '';
  const hi=week.highlight;
  const detail=week.records?'Новые рекорды за неделю':week.recap.n?'Открыть прогресс':'На этой неделе пока нет записей о тренировках';
  const href=hi?.wid?'#journal?workout='+encodeURIComponent(hi.wid):'#sports';
  const fields=[[week.volumeLabel,week.volume],[plural(week.records,'Рекорд','Рекорда','Рекордов'),week.recap.n?String(week.records):''],['Время',week.time]].filter(([,v])=>v);
  return `<section class="panel today-week" aria-labelledby="today-week-title">
    <div class="today-head"><h3 id="today-week-title">Эта неделя</h3>${week.range?`<span class="note" translate="no">${esc(week.range)}</span>`:''}</div>
    ${fields.length?`<dl>${fields.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`:''}
    ${hi?`<a href="${esc(href)}" class="today-week-link today-record-link"><span class="today-record-main"><small>${esc(tr('Новый рекорд'))}</small><b>${esc(hi.ex)}</b><span>${esc(prTxt(hi))}</span></span><span class="today-record-action">${esc(tr(hi.wid?'Открыть тренировку':'Открыть прогресс'))} <span aria-hidden="true">›</span></span></a>`:
      `<a href="#sports" class="today-week-link today-record-link"><span>${esc(tr(detail))}</span><span aria-hidden="true">›</span></a>`}
  </section>`;
}
export function todayMealsHTML({day,entries,total,kc,canWrite,primary=false}) {
  const byMeal=new Map(MEALS.map(([id,name])=>[id,{name,n:0,kcal:0}]));
  const extra={name:'Другие записи',n:0,kcal:0};
  for(const e of entries) {
    if(e.date!==day) continue;
    const m=byMeal.get(e.meal)||extra;
    m.n++;m.kcal+=entryTotals(e).kcal;
  }
  const section=primary?'div':'section';
  return `<${section} class="${primary?'':'panel '}tfood today-meals" aria-labelledby="tfh">
    <h3 id="tfh">Приёмы пищи${total.n?` <span class="note">${esc(kc(total.kcal))} ккал</span>`:''}</h3>
    ${total.n?`<dl>${[...byMeal.values(),extra].filter(m=>m.n).map(m=>`<div><dt>${esc(m.name)}</dt><dd>${esc(kc(m.kcal))} ккал</dd></div>`).join('')}</dl>`:
      '<p class="note">За сегодня нет записей о питании</p>'}
    <a class="${primary&&canWrite?'btn primary':!total.n&&canWrite?'btn ghost sm':'ks'}" href="#food?day=${esc(day)}${(primary||!total.n)&&canWrite?'&amp;form=food':''}">${primary&&canWrite?'Добавить еду':!total.n&&canWrite?'Добавить первый приём пищи':'Дневник питания'}</a>
  </${section}>`;
}
