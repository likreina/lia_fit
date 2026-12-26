// Питание: дневник еды по приёмам пищи, вода, норма калорий и БЖУ, график за период, окно продукта.
import {esc,num,fmt,dShort,dLong,niceTicks,plural} from './core.js';
import {ACTIVITY,GOALS,FORMULAS,KCAL_PER_KG_FAT,MEALS,FOODS,adaptiveTDEE,dayTotals,entryTotals,periodSummary,waterNorm,weightChange} from './nutrition.js';
import {searchOFF,isBarcode,canScan,scanBarcode} from './offood.js';
import {renderRecipes,recipeFoods,renderPicks} from './recipes-ui.js';
import {actKcal} from './sections/workout/activity-ui.js';
import {foodWeekHTML} from './v2/food-week.js';
import {bindFoodTargetEntry,syncFoodTargetButton,dailyGoalCaption,calorieTargetCaption,calorieAmount,goalSummaryCaption} from './v2/food-target-entry.js';
import {foodWaterHTML} from './v2/food-water.js';
import {chooserCopy,chooserRows,chooserRowHTML,fromManufacturer} from './v2/food-chooser.js';
import {wellnessText as text} from './v2/wellness-copy.js';
import {locale,t as translateTemplate,tr} from './i18n.js';
import {profileIssue} from './profile-check.js';

const $=s=>document.querySelector(s);
const addDays=(iso,n)=>{const d=new Date(iso+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
let C=null,fDay=null,fPer=7,fEdit=null;
export const foodDay=()=>fDay;
// расход за день: ккал с часов у силовых + кардио и активности (часы или оценка по MET)
function burnOn(d){const kg=num(C.PR().w)||C.lastBW();return C.W().filter(w=>w.date===d).reduce((s,w)=>s+(w.kcal>0?w.kcal:0),0)+(C.PR().acts||[]).filter(a=>a.date===d).reduce((s,a)=>s+(actKcal(a,kg)||0),0)}
const targetFor=(base,burn)=>base?base+(C.ls.get('lia_addburn')==='1'?burn:0):null;
export const foodTargetOn=day=>targetFor(C.nutPlan().target,burnOn(day));
export function renderFood(){if(!C)return;renderRecipes();renderPicks();
  $('#fday').value=fDay;const P=C.nutPlan(),t=dayTotals(C.FD(),fDay),burn=burnOn(fDay),addB=C.ls.get('lia_addburn')==='1',target=targetFor(P.target,burn);
  const bar=(v,max,cls='')=>`<span class="fbar ${cls}" aria-hidden="true"><i style="width:${Math.min(100,max?v/max*100:0).toFixed(1)}%"></i></span>`;
  const left=target?target-t.kcal:null;
  const week=$('#uxFoodWeek');
  if(week){const focus=week.contains(document.activeElement)?document.activeElement.dataset.foodDate:null;
    C.setHTML(week,foodWeekHTML(fDay,C.FD()));
    if(focus) [...week.querySelectorAll('[data-food-date]')].find(el=>el.dataset.foodDate===focus)?.focus({preventScroll:true});}
  $('#fsum').dataset.state=t.n?(target?'logged':'no-target'):'empty';
  const formula=P.formula&&target?(()=>{
    // Show the inputs of the same calculation, without recomputing the target.
    const factor=(+C.PR().act||1.375).toLocaleString(locale(),{maximumFractionDigits:4});
    const terms=[translateTemplate('Основной обмен {0} × {1}',C.kc(P.bmr),factor)];
    if(P.delta)terms.push(translateTemplate('с учётом цели {0} ккал',(P.delta<0?'−':'+')+C.kc(Math.abs(P.delta))));
    if(addB&&burn)terms.push(translateTemplate('тренировки +{0} ккал',C.kc(burn)));
    return `<p class="fcalc note" translate="no">${esc(translateTemplate('Расчёт: {0}',tr(FORMULAS[P.formula])))}. ${esc(terms.join(', '))}.</p>`;
  })():'';
  const intake=target
    ?`<div class="fkc"><b>${C.kc(t.kcal)}</b><span class="note" translate="no">${esc(calorieTargetCaption(C.kc(target)))}</span></div>`
    :t.n?`<div class="fkc"><b>${C.kc(t.kcal)}</b><span class="note" translate="no">${esc(calorieTargetCaption(null))}</span></div>`:'';
  const gear=target?'':'<button type="button" class="ghost ic fgear" id="fgear" aria-label="Цель и норма калорий"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg></button>';
  const macros=t.n||target?`<div class="fmac">${[['Белки',t.p,P.protein],['Жиры',t.f,P.fat],['Углеводы',t.c,P.carbs]].map(([n,v,m])=>`<div><span>${n}</span><b translate="no">${esc(target&&m?translateTemplate('{0} из {1} г',Math.round(v),Math.round(m)):translateTemplate('{0} г',Math.round(v)))}</b>${target&&m?bar(v,m):''}</div>`).join('')}</div>`:'';
  C.setHTML($('#fsum'),`<div class="fsh"><span class="note" translate="no">${esc(dailyGoalCaption(P.target?GOALS[C.PR().goal]:null))}</span>${gear}</div>${intake}
    ${target?bar(t.kcal,target,t.kcal>target*1.05?'over':''):''}${macros}
    ${!t.n?`<p class="fleft" translate="no">${esc(text('За этот день нет записей о еде'))}.</p>`:target?`<p class="fleft ${left<0?'down':''}" translate="no">${esc(translateTemplate(left>=0?'Осталось {0} ккал':'Больше нормы на {0} ккал',C.kc(Math.abs(left))))}</p>`:'<p class="note">Задай цель кнопкой настроек справа, чтобы видеть норму и остаток.</p>'}
    ${formula}
    ${burn?`<p class="fburn">Расход на тренировках: <b>${C.kc(burn)} ккал</b> <label class="fdonly"><input type="checkbox" id="fburn" ${addB?'checked':''}> добавлять к норме</label></p>`:''}
    ${t.u?`<p class="note flag fnod">⚠ БЖУ нет данных у ${t.u} ${plural(t.u,'продукта','продуктов','продуктов')} — белки, жиры и углеводы ниже занижены.</p>`:''}`);
  syncFoodTargetButton($('#fsum'),$('#fgoal'));
  const waterCard=$('#fwater'),waterFocus=waterCard.contains(document.activeElement)?document.activeElement.dataset:null;
  const waterTarget=waterNorm(num(C.PR().w)||C.lastBW(),C.trainedOn(fDay));
  if(waterCard.dataset.waterDay!==fDay){
    const error=$('#ux-water-error');if(error)error.textContent='';
    waterCard.dataset.waterDay=fDay;
  }
  if(C.setHTML(waterCard,foodWaterHTML(C.WA()[fDay],waterTarget))&&(waterFocus?.waterGlass||waterFocus?.wa)){
    const glass=waterFocus.waterGlass,step=waterFocus.wa;
    const candidate=glass?waterCard.querySelector(`[data-water-glass="${glass}"]`):waterCard.querySelector(`[data-wa="${step}"]:not(:disabled)`);
    (candidate||waterCard.querySelector('button[aria-pressed="false"],button[aria-pressed="mixed"]')||waterCard).focus({preventScroll:true});
  }
  C.setHTML($('#fmeals'),MEALS.map(([k,n])=>{const L=C.FD().filter(e=>e.date===fDay&&e.meal===k),sum=L.reduce((s,e)=>s+entryTotals(e).kcal,0);
    return `<section class="fmeal"><div class="fmh"><div class="fmt"><h3>${n}</h3><span class="note">${L.length?C.kc(sum)+' ккал':text('Нет записей')}</span></div><button type="button" class="ghost ic" data-fadd="${k}" aria-label="Добавить: ${esc(n)}">+</button></div>${L.length?`<ul>${L.map((e,i)=>{const x=entryTotals(e),rowId=`food-entry-${k}-${i}`;
      return `<li><button type="button" class="lnk ux-food-entry" data-fe="${esc(e.id)}" aria-labelledby="${rowId}-name" aria-describedby="${rowId}-facts">
        <span id="${rowId}-name" class="ux-food-entry-name">${esc(e.name||'Без названия')}</span>
        <span id="${rowId}-facts" class="ux-food-entry-facts">${e.g?esc(fmt(e.g))+' г · ':''}${C.kc(x.kcal)} ккал${x.u?' · <small class="fnod">БЖУ нет данных</small>':''}</span>
      </button></li>`}).join('')}</ul>`:''}</section>`}).join(''));
  // итоги периода
  for(const b of $('#fperb').children)b.setAttribute('aria-pressed',+b.dataset.fp===fPer);
  const from=addDays(fDay,-(fPer-1)),S=periodSummary(C.FD(),C.WA(),from,fDay,target),wc=weightChange(C.B(),from,fDay);
  const wdays=S.days.filter(d=>{const n=waterNorm(num(C.PR().w)||C.lastBW(),C.trainedOn(d.d));return n&&d.water>=n}).length;
  $('#fch').closest('.fig').hidden=!S.logged;
  C.setHTML($('#fpsum'),S.logged?`<div class="fpgrid">
    <div><span>В среднем в день</span><b>${C.kc(S.avg)} ккал</b><small>учтено дней: ${S.logged} из ${fPer}</small></div>
    ${S.balance!=null?`<div><span>${S.balance===0?'Баланс':S.balance<0?'Дефицит':'Профицит'} за период</span><b>${C.kc(Math.abs(S.balance))} ккал</b>${S.balance!==0?`<small>≈ ${fmt(Math.round(Math.abs(S.fatKg)*100)/100)} кг жира ${S.balance<0?'сожжено':'набрано'}</small>`:''}</div>`:''}
    <div><span>Вес по замерам</span><b>${wc?`${wc.kg>0?'+':wc.kg<0?'−':''}${esc(fmt(Math.abs(Math.round(wc.kg*10)/10)))} кг`:'—'}</b><small>${wc?`${esc(dShort(wc.from.date))} → ${esc(dShort(wc.to.date))}`:'нужно 2 замера в периоде'}</small></div>
    <div><span>Норма воды</span><b>${wdays} из ${fPer} дн.</b><small>дней с выполненной целью по воде</small></div>
  </div><details class="fp-how"><summary>Как это считается</summary><p class="note fp7700">1 кг жира ≈ ${C.kc(KCAL_PER_KG_FAT)} ккал: чтобы сбросить 1 кг жира, нужен суммарный дефицит около ${C.kc(KCAL_PER_KG_FAT)} ккал — например, 500 ккал в день ≈ 15 дней. Вес на весах меняется и от воды, поэтому сравнивай тренд за 2–4 недели.</p></details>`:'<div class="fempty"><b>Пока нет данных о питании</b><p class="note">Добавь еду, чтобы увидеть калории и БЖУ по дням.</p></div>');
  kcalChart($('#fch'),S.days,target);
  // цель и норма
  renderGoal(P);
  // Подзаголовок на компьютере: день и была ли тренировка.
  const day=new Intl.DateTimeFormat(locale(),{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'}).format(new Date(fDay+'T00:00:00Z'));
  $('#foodSub').textContent=day.charAt(0).toLocaleUpperCase(locale())+day.slice(1)+(C.trainedOn(fDay)?' · '+tr('день тренировки'):'');
  $('#ftoday').setAttribute('aria-pressed',String(fDay===C.today()));
}
function kcalChart(svg,days,target){
  const draw=()=>{const Wd=svg.clientWidth,H=svg.clientHeight;if(!Wd)return;
    const L=44,R=6,T=14,Bm=26,n=days.length,mx=Math.max(target||0,...days.map(d=>d.kcal),100);
    const yt=niceTicks(0,mx*1.05,5),y=v=>T+(1-v/yt.hi)*(H-T-Bm),bw=(Wd-L-R)/n,gap=bw<4?bw*.3:Math.max(2,bw*.3);
    const an=!svg.dataset.drawn;svg.dataset.drawn=1;let s='';
    for(const v of yt.ticks){const yy=y(v);s+=`<line x1="${L}" x2="${Wd-R}" y1="${yy}" y2="${yy}" stroke="var(--line)"/><text x="${L-6}" y="${yy+4}" text-anchor="end" font-size="12" fill="var(--mute)">${esc(C.kc(v))}</text>`}
    const step=Math.ceil(n/(Wd<520?6:10));
    days.forEach((d,i)=>{const x=L+i*bw+gap/2,w=bw-gap;
      if(d.logged&&d.kcal===0)s+=`<path d="M${x},${y(0)}h${w}" stroke="var(--ink)" stroke-width="2"/>`;
      if(d.kcal>0)s+=`<rect class="${an?'bar':''}" style="--i:${i}" x="${x}" y="${y(d.kcal)}" width="${w}" height="${y(0)-y(d.kcal)}" rx="${Math.min(5,w/3)}" fill="${target&&d.kcal>target*1.05?'var(--down)':'var(--acc)'}" opacity="${d.d===fDay?1:.75}"/>`;
      if((n-1-i)%step===0)s+=`<text x="${x+w/2}" y="${H-8}" text-anchor="middle" font-size="12" fill="var(--mute)">${esc(dShort(d.d))}</text>`});
    if(target)s+=`<line x1="${L}" x2="${Wd-R}" y1="${y(target)}" y2="${y(target)}" stroke="var(--ink)" stroke-dasharray="5 4" opacity=".55"/><text x="${Wd-R}" y="${y(target)-6}" text-anchor="end" font-size="12" fill="var(--mute)">норма ${esc(C.kc(target))}</text>`;
    svg.innerHTML=s+'<g class="hov"></g>';
    C.tipify(svg,days.map((d,i)=>({x:L+i*bw+bw/2,ys:[{y:y(d.kcal),c:'var(--acc)'}],html:`<b>${esc(dLong(d.d))}</b><br>${d.logged?esc(C.kc(d.kcal))+' ккал':'нет записей'}`})),T,H-Bm)};
  svg._draw=draw;if(svg._ro)svg._ro.disconnect();svg._ro=new ResizeObserver(draw);svg._ro.observe(svg);
}
let pFilled=false;
function renderGoal(P){
  if(!pFilled||!$('#fgoal').open){pFilled=true;
    for(const b of document.querySelectorAll('[data-sex]'))b.setAttribute('aria-pressed',b.dataset.sex===C.PR().sex);
    for(const b of document.querySelectorAll('[data-goal]'))b.setAttribute('aria-pressed',b.dataset.goal===(C.PR().goal||'keep'));
    $('#p_by').value=C.PR().by||'';$('#p_h').value=C.PR().h?fmt(C.PR().h):'';$('#p_w').value=C.PR().w?fmt(C.PR().w):'';$('#p_bf').value=C.PR().bf?fmt(C.PR().bf):'';
    $('#p_act').value=String(C.PR().act||1.375);$('#p_rate').value=String(C.PR().rate||.5);$('#p_f').value=C.PR().f||'mifflin';$('#p_rate').disabled=(C.PR().goal||'keep')==='keep'}
  const bw=C.lastBW();$('#p_wsrc').textContent=bw?`Если вес не указан, берётся последний замер — ${fmt(bw)} кг.`:'';$('#p_w').placeholder=bw?fmt(bw):'60';
  $('#fgsum').textContent=goalSummaryCaption(GOALS[C.PR().goal||'keep'],P.target?C.kc(P.target):null);
  if(!P.formula){
    const sex=C.PR().sex, known=sex==='f'||sex==='m';
    const sexNote=known?'':`<p class="note" translate="no">${esc(tr('Пол'))}: ${esc(tr('Не указано'))}</p>`;
    const dataNote=C.PR().by&&C.PR().h&&(C.PR().w||bw)?'':'<p class="note">Укажи год рождения, рост и вес (или сделай замер на вкладке «Тело»).</p>';
    C.setHTML($('#presult'),sexNote+dataNote);return;
  }
  C.setHTML($('#presult'),`<div class="ptwrap"><table class="ptab"><caption class="sr">Основной обмен по формулам</caption><thead><tr><th>Формула</th><th class="n">Обмен</th><th class="n">С активностью</th></tr></thead><tbody>
    ${Object.entries(FORMULAS).map(([k,n])=>`<tr class="${k===P.formula?'on':''}"><td>${esc(n)}${k===P.formula?' <span class="tag">основная</span>':''}</td><td class="n">${P.all[k]!=null?C.kc(P.all[k])+' ккал':'—'}</td><td class="n">${P.all[k]!=null?C.kc(P.all[k]*(+C.PR().act||1.375))+' ккал':'—'}</td></tr>`).join('')}</tbody></table></div>
    <div class="fpgrid ptarget">
      <div><span translate="no">${esc(tr('Норма для цели'))}</span><b translate="no">${esc(calorieAmount(C.kc(P.target)))}</b><small>${P.delta?`${P.delta<0?'дефицит':'профицит'} ${C.kc(Math.abs(P.delta))} ккал в день`:'без дефицита'}</small></div>
      <div><span>Белки / жиры / углеводы</span><b>${Math.round(P.protein)} / ${Math.round(P.fat)} / ${Math.round(P.carbs)} г</b><small>белок ${C.PR().goal==='lose'?'2':'1,8'} г, жиры 0,9 г на кг</small></div>
      ${P.weeksPerKg?`<div><span>Темп</span><b>1 кг за ${fmt(Math.round(P.weeksPerKg*10)/10)} нед.</b><small>${fmt(+C.PR().rate||.5)} кг × ${C.kc(KCAL_PER_KG_FAT)} ккал / 7 дней</small></div>`:''}
    </div>${P.warn.map(w=>`<p class="note flag">⚠ ${esc(w)}</p>`).join('')}
    ${(()=>{const A=adaptiveTDEE(C.FD(),C.B(),C.today());return A.ok?`<div class="adapt"><h4>Оценка расхода по записям</h4><p><b>≈ ${C.kc(A.tdee)} ккал в день</b> — за 3 недели: в среднем ${C.kc(A.avg)} ккал, вес ${A.slopeWeek>0?'+':A.slopeWeek<0?'−':''}${fmt(Math.abs(Math.round(A.slopeWeek*100)/100))} кг в неделю (${A.logged} дн. с записями, ${A.weighIns} замера).</p><p class="note">Формула даёт ${C.kc(P.tdee)} ккал. Для цели по реальному расходу: <b>${C.kc(A.tdee+P.delta)} ккал</b>. Считай всё съеденное — пропуски занижают расход.</p></div>`:`<p class="note adapt">Реальный расход по весу и еде появится, когда будет ${esc(A.need)} (сейчас: ${A.logged} дн. с записями, ${A.weighIns} замера).</p>`})()}
    <p class="note" translate="no">${esc(tr('Формулы дают оценку: реальный расход отличается на 10–15 %. Через 2–3 недели сверь итоги с изменением веса и поправь активность.'))}</p>`);
}
export const myFoods0=()=>{const m=new Map();for(const e of [...C.FD()].sort((a,b)=>a.date<b.date?1:-1))if(e.name&&e.k100!=null&&!m.has(e.name.toLowerCase()))m.set(e.name.toLowerCase(),[e.name,e.k100,e.p100??null,e.f100??null,e.c100??null,true]);return [...m.values()]};
let offT=0,offAC=null,fdRequest=0,fdSource='recent';
const usableSearch=()=>!fEdit&&!$('#fd_only').checked&&$('#fdv').classList.contains('on')&&!$('#fdv').classList.contains('out');
function cancelOFF(){clearTimeout(offT);offAC?.abort();offAC=null;fdRequest++}
function fdSug(){
  cancelOFF();
  const t=chooserCopy(),query=$('#fd_q').value.trim(),suggestions=$('#fd_sug'),status=$('#fd_off'),tabs=$('#fd_sources');
  const enabled=usableSearch(),offline=navigator.onLine===false;
  tabs.hidden=!enabled||!!query||!!fEdit;
  for(const button of tabs.children)button.setAttribute('aria-pressed',String(button.dataset.fdSource===fdSource));
  $('#fd_quick').hidden=!enabled||!!fEdit;
  suggestions.textContent='';status.textContent='';
  if(!enabled||fEdit&&!query)return;
  const rows=chooserRows({entries:C.FD(),own:myFoods0(),recipes:recipeFoods(),catalogue:FOODS,source:fdSource,query,isBarcode:isBarcode(query)});
  suggestions.innerHTML=rows.map(chooserRowHTML).join('');
  if(offline){status.textContent=t.offline;return}
  if(!query){if(!rows.length)status.textContent=t.none;return}
  if(query.length<3){if(!rows.length)status.textContent=t.noMatch;return}
  const request=fdRequest;
  offT=setTimeout(async()=>{
    if(!usableSearch()||navigator.onLine===false||request!==fdRequest)return;
    const controller=new AbortController();offAC=controller;
    try{
      const found=await searchOFF(query,controller.signal);
      if(controller.signal.aborted||request!==fdRequest||!usableSearch()||navigator.onLine===false)return;
      if(found.length)suggestions.insertAdjacentHTML('beforeend',`<p class="fdsh">${t.products}</p>${found.map(row=>chooserRowHTML(fromManufacturer(row))).join('')}`);
      else if(!rows.length)status.textContent=t.noMatch;
    }catch(error){if(error.name!=='AbortError'&&request===fdRequest&&usableSearch())status.textContent=t.failure}
  },500);
}
function bindFoodChooser(){
  const t=chooserCopy(),input=$('#fd_q'),suggestions=$('#fd_sug');
  const tabs=document.createElement('div');tabs.id='fd_sources';tabs.className='fd-sources';tabs.setAttribute('role','group');tabs.setAttribute('aria-label',t.sources);
  for(const key of ['recent','own','recipes']){
    const button=document.createElement('button');button.type='button';button.className='chip';button.dataset.fdSource=key;button.textContent=t[key];tabs.append(button);
  }
  tabs.addEventListener('click',event=>{const button=event.target.closest('[data-fd-source]');if(!button)return;fdSource=button.dataset.fdSource;fdSug()});
  const quick=document.createElement('button');quick.type='button';quick.id='fd_quick';quick.className='lnk';quick.textContent=t.manual;
  quick.addEventListener('click',()=>{$('#fd_only').checked=true;fdSug();fdTot();$('#fd_kc').focus()});
  suggestions.before(tabs);suggestions.after(quick);suggestions.setAttribute('role','group');
  input.setAttribute('enterkeyhint','search');input.placeholder=t.find;
  input.addEventListener('keydown',event=>{
    if(event.key!=='Enter'||event.isComposing||!usableSearch())return;event.preventDefault();fdSug();
  });
  for(const event of ['offline','online'])addEventListener(event,()=>{if(usableSearch())fdSug()});
}
export function fdTot(){const only=$('#fd_only').checked;$('.fdkcal').hidden=!only;$('.fdnums').hidden=only;
  const e=fdEntry();$('#fd_tot').textContent=e?(()=>{const x=entryTotals(e);return `${C.kc(x.kcal)} ккал${only?'':` · Б ${Math.round(x.p)} г · Ж ${Math.round(x.f)} г · У ${Math.round(x.c)} г`}`})():''}
function fdEntry(){const name=$('#fd_q').value.trim(),meal=$('#fd_meal').value;
  if($('#fd_only').checked){const k=num($('#fd_kc').value);return k>0?{name,meal,kcal:k}:null}
  const g=num($('#fd_g').value),k=num($('#fd_k').value);return g>0&&k!=null?{name,meal,g,k100:k,p100:num($('#fd_p').value),f100:num($('#fd_f').value),c100:num($('#fd_c').value)}:null}
const editCopy={
  ru:{portion:'Порция, г',untitled:'Без названия',meal:'Приём пищи',meals:['Завтрак','Обед','Ужин','Перекус'],
    energy:'Калории порции',badPortion:'Укажи граммы порции',badEnergy:'Укажи калории порции'},
  en:{portion:'Portion, g',untitled:'Untitled entry',meal:'Meal',meals:['Breakfast','Lunch','Dinner','Snack'],
    energy:'Calories per portion',badPortion:'Enter the portion in grams',badEnergy:'Enter the calories per portion'},
  de:{portion:'Portion, g',untitled:'Eintrag ohne Namen',meal:'Mahlzeit',meals:['Frühstück','Mittagessen','Abendessen','Zwischenmahlzeit'],
    energy:'Kalorien pro Portion',badPortion:'Gib die Portion in Gramm ein',badEnergy:'Gib die Kalorien pro Portion ein'},
};
const editText=()=>editCopy[locale().slice(0,2)]||editCopy.ru;
function setupFoodEditor(){
  const form=$('#fdform'),heading=$('#fdvt'),meal=$('#fd_meal'),portion=$('#fd_g'),calories=$('#fd_kc');
  const amountLabel=document.createElement('span'),energyLabel=document.createElement('span');
  portion.before(amountLabel);portion.parentElement.firstChild.remove();
  calories.before(energyLabel);calories.parentElement.firstChild.remove();
  const title=document.createElement('span');title.translate=false;
  const cancel=$('#fd_cancel'),remove=$('#fd_del'),save=form.querySelector('[type=submit]'),footer=remove.parentElement;
  const actions=document.createElement('div');actions.className='fd-edit-meal';actions.hidden=true;
  const label=document.createElement('p');label.id='fd-edit-meal-title';label.className='f';
  const group=document.createElement('div');group.className='fd-edit-segments';group.setAttribute('role','group');group.setAttribute('aria-labelledby',label.id);
  actions.append(label,group);$('#fd_tot').before(actions);
  for(const [k] of MEALS){
    const b=document.createElement('button');b.type='button';b.dataset.fdEditMeal=k;group.append(b);
  }
  const selectMeal=()=>{
    for(const b of group.children)b.setAttribute('aria-pressed',String(b.dataset.fdEditMeal===meal.value));
  };
  group.addEventListener('click',ev=>{
    const button=ev.target.closest('[data-fd-edit-meal]');if(!button)return;
    meal.value=button.dataset.fdEditMeal;selectMeal();
  });
  meal.addEventListener('change',selectMeal);
  form.addEventListener('keydown',ev=>{
    if(ev.key!=='Enter'||ev.isComposing||!ev.target.matches('#fd_g,#fd_kc'))return;
    ev.preventDefault();ev.target.blur();
  });
  return e=>{
    const copy=editText();
    form.classList.toggle('fd-is-edit',!!e);
    $('#fdv').classList.toggle('ds',!!e);
    // По макету приём пищи — переключателем: у новой записи сверху, при изменении — над итогом.
    form.classList.toggle('fd-new',!e);actions.hidden=false;
    if(e)$('#fd_tot').before(actions);else form.querySelector('.fdtop').before(actions);
    label.textContent=copy.meal;
    for(const [i,b] of [...group.children].entries())b.textContent=copy.meals[i];
    selectMeal();
    if(e){
      save.after(cancel);footer.append(remove);
      title.textContent=e.name||copy.untitled;heading.replaceChildren(title);
    }else{
      save.before(cancel);footer.prepend(remove);heading.textContent='Добавить еду';
    }
    amountLabel.textContent=e?copy.portion:'Граммы';
    energyLabel.textContent=e?copy.energy:'Калории порции';
  };
}
let showFoodEditor;
export function openFD(meal,e){fEdit=e||null;fdSource='recent';$('#fd_meal').value=e?.meal||meal||'snack';
  cancelOFF();$('#fd_off').textContent='';
  $('#fd_q').value=e?.name||'';$('#fd_g').value=e?.g?fmt(e.g):'';$('#fd_k').value=e?.k100!=null?fmt(e.k100):'';$('#fd_p').value=e?.p100!=null?fmt(e.p100):'';$('#fd_f').value=e?.f100!=null?fmt(e.f100):'';$('#fd_c').value=e?.c100!=null?fmt(e.c100):'';
  $('#fd_only').checked=!!(e&&e.k100==null);$('#fd_kc').value=e?.kcal!=null?fmt(e.kcal):'';$('#fd_del').hidden=!e;$('#fd_err').textContent='';$('#fd_sug').innerHTML='';showFoodEditor(e);fdTot();
  C.openOv($('#fdv'));fdSug();(e?$('#fdvt'):$('#fd_q')).focus({preventScroll:true})}
export function initFood(ctx){C=ctx;fDay=C.today();showFoodEditor=setupFoodEditor();bindFoodChooser();
const head=$('#tab-food .fhead'),week=document.createElement('div');
week.id='uxFoodWeek';week.className='ds ux-food-week';week.setAttribute('role','group');week.setAttribute('aria-label',text('Дни недели'));
head.after(week);
const box=(cls,...nodes)=>{const el=document.createElement('div');el.className=cls;el.append(...nodes);return el};
// По макету: дата и неделя — один блок, кнопка «+ Добавить еду» внутри карточки дневной цели.
const root=head.parentElement,meals=box('ux-food-log'),title=document.createElement('h3');
title.textContent=text('Приёмы пищи');meals.append(title,$('#fmeals'));
root.append(box('fdcard',head,week),box('fmain',box('fcard',$('#fsum'),$('#faddm')),meals),box('fside',$('#fwater'),$('#fgoal'),$('#tab-food .fper')));
root.classList.add('ux-nutrition');
$('#foodAddHead').addEventListener('click',()=>$('#faddm').click());
$('#recipeAddHead').addEventListener('click',()=>$('#frec [data-rnew]')?.click());
week.addEventListener('click',e=>{const button=e.target.closest('button[data-food-date]');if(!button)return;fDay=button.dataset.foodDate;renderFood()});
week.addEventListener('focusin',e=>{const chip=e.target.closest('button[data-food-date]');if(!chip)return;requestAnimationFrame(()=>{
  if(document.activeElement!==chip||!chip.matches(':focus-visible')||week.scrollWidth<=week.clientWidth)return;
  const left=week.getBoundingClientRect().left+week.clientLeft,right=left+week.clientWidth,b=chip.getBoundingClientRect();
  const delta=b.left<left?b.left-left:b.right>right?b.right-right:0;if(delta)week.scrollBy({left:delta,behavior:'instant'});
})});
const history=$('#tab-food .fper'),periods=$('#fperb');
history.classList.add('ux-food-history');
periods.querySelector('[data-fp="7"]').textContent=text('Неделя');periods.querySelector('[data-fp="30"]').textContent=text('Месяц');
const quarter=document.createElement('button');quarter.type='button';quarter.className='chip';quarter.dataset.fp='91';quarter.textContent=text('3 месяца');periods.append(quarter);
$('#fsum').addEventListener('change',e=>{if(e.target.id==='fburn'){C.ls.set('lia_addburn',e.target.checked?'1':'0');renderFood();C.onLocal()}});
{$('#p_act').innerHTML=ACTIVITY.map(([v,n,d])=>`<option value="${v}">${esc(n)}: ${esc(d)}</option>`).join('');
 $('#p_f').innerHTML=Object.entries(FORMULAS).map(([k,n])=>`<option value="${k}">${esc(n)}</option>`).join('');
 $('#p_goal').innerHTML=Object.entries(GOALS).map(([k,n])=>`<button type="button" data-goal="${k}" aria-pressed="false">${esc(n)}</button>`).join('');
 $('#fd_meal').innerHTML=MEALS.map(([k,n])=>`<option value="${k}">${esc(n)}</option>`).join('')}
$('#pform').addEventListener('click',e=>{const b=e.target.closest('[data-sex],[data-goal]');if(!b)return;for(const x of b.parentElement.children)x.setAttribute('aria-pressed',x===b);
  if(b.dataset.goal)$('#p_rate').disabled=b.dataset.goal==='keep'});
$('#pform').addEventListener('submit',e=>{e.preventDefault();
  const sex=$('#pform [data-sex][aria-pressed=true]')?.dataset.sex;
  const p={...(sex?{sex}:{}),goal:document.querySelector('[data-goal][aria-pressed=true]').dataset.goal,
    by:num($('#p_by').value),h:num($('#p_h').value),w:num($('#p_w').value),bf:num($('#p_bf').value),act:+$('#p_act').value,rate:+$('#p_rate').value,f:$('#p_f').value};
  const issue=profileIssue(p,+C.today().slice(0,4));
  if(issue){C.flash(issue.message);$('#p_'+issue.field).focus();return}
  if(!C.change({t:'prof',p}))return;pFilled=false;C.receipt('Цель сохранена')});
$('#fperb').addEventListener('click',e=>{const b=e.target.closest('[data-fp]');if(!b)return;fPer=+b.dataset.fp;renderFood()});
$('#fday').addEventListener('change',e=>{if(e.target.value){fDay=e.target.value;renderFood()}});
$('#fprev').onclick=()=>{fDay=addDays(fDay,-7);renderFood()};$('#fnext').onclick=()=>{fDay=addDays(fDay,7);renderFood()};$('#ftoday').onclick=()=>{fDay=C.today();renderFood()};
$('#fwater').classList.add('ds');
$('#fwater').addEventListener('click',event=>{
  const button=event.target.closest('button[data-wa],button[data-water-delta]');if(!button)return;
  const delta=Number(button.dataset.wa??button.dataset.waterDelta),ml=Math.max(0,(C.WA()[fDay]||0)+delta);
  if(![-250,250,500].includes(delta))return;
  C.record({t:'wat',date:fDay,ml},$('#ux-water-error'));
});
/* окно продукта */
$('#faddm').onclick=()=>{const h=new Date().getHours();openFD(h<11?'breakfast':h<16?'lunch':h<21?'dinner':'snack')};
bindFoodTargetEntry($('#fsum'),$('#fgoal'));
$('#fmeals').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.fadd)openFD(b.dataset.fadd);else if(b.dataset.fe)openFD(null,C.FD().find(x=>x.id===b.dataset.fe))});
$('#fd_q').addEventListener('input',()=>{fdSug();fdTot()});
if(canScan()){$('#fd_scan').hidden=false;$('#fd_scan').onclick=async()=>{const v=$('#fd_video');if(!v.hidden){v.hidden=true;return}v.hidden=false;$('#fd_off').textContent='Наведи камеру на штрихкод…';
  try{const code=await scanBarcode(v);v.hidden=true;if(code){$('#fd_q').value=code;fdSug()}else $('#fd_off').textContent=''}catch(e){v.hidden=true;$('#fd_off').textContent='Камера недоступна — введи штрихкод цифрами.'}}}
$('#fd_sug').addEventListener('click',e=>{const b=e.target.closest('[data-fo]');if(!b)return;const row=JSON.parse(b.dataset.fo);
  cancelOFF();$('#fd_q').value=row.name;
  const only=row.only!=null;$('#fd_only').checked=only;
  if(only)$('#fd_kc').value=fmt(row.only);
  else{
    for(const [id,key] of [['k','k'],['p','p'],['f','f'],['c','c']])$('#fd_'+id).value=fmt(row[key]);
    $('#fd_g').value=row.g!=null?fmt(row.g):$('#fd_g').value||'100';
  }
  $('#fd_sug').textContent='';$('#fd_off').textContent='';$('#fd_sources').hidden=true;$('#fd_quick').hidden=true;fdTot();
  const input=$(only?'#fd_kc':'#fd_g');input.focus();input.select();});
// A delayed search result above the fields must not move Save during manual entry.
for(const id of ['#fd_g','#fd_k','#fd_p','#fd_f','#fd_c','#fd_kc'])$(id).addEventListener('input',()=>{
  cancelOFF();
  fdTot();
});
$('#fd_only').addEventListener('change',()=>{fdSug();fdTot()});
$('#fd_cancel').onclick=()=>C.dismiss($('#fdv'));
new MutationObserver(()=>{if(!usableSearch())cancelOFF();if(!$('#fdv').classList.contains('on')&&!$('#fd_video').hidden)$('#fd_video').hidden=true}).observe($('#fdv'),{attributes:true});
$('#fd_del').onclick=()=>{
  const e=fEdit;
  if(!C.record({t:'fdel',id:e.id},$('#fd_err')))return;
  C.closeOv($('#fdv'));C.receipt('Запись удалена',{label:'Вернуть',fn:()=>{
    if(C.record({t:'fup',e},$('#fd_err')))C.receipt('Запись обновлена');
    else C.receipt('Не удалось сохранить на устройстве');
  }});
};
$('#fdform').addEventListener('submit',ev=>{ev.preventDefault();
  const only=$('#fd_only').checked;
  if(fEdit){
    // The compact editor changes only fields it displays; legacy recipes and precision stay intact.
    const input=$(only?'#fd_kc':'#fd_g'),value=num(input.value),key=only?'kcal':'g';
    // An imported true zero is a record, not an empty field. Keep it when only the meal changes.
    if(!(value>0)&&!(only&&value===0&&fEdit.kcal===0)){$('#fd_err').textContent=editText()[only?'badEnergy':'badPortion'];input.focus();return;}
    const next={...fEdit,meal:$('#fd_meal').value,[key]:input.value===fmt(fEdit[key])?fEdit[key]:value};
    if(!C.record({t:'fup',e:next},$('#fd_err')))return;
  }else{
    const e=fdEntry();
    if(!e){$('#fd_err').textContent=only?'Укажи калории порции':'Выбери продукт или укажи вес порции в граммах и калории на 100 г.';return}
    if(!e.name&&!only){$('#fd_err').textContent='Напиши, что это за продукт';$('#fd_q').focus();return}
    if(!C.record({t:'fup',e:{...e,id:'f-'+fDay+'-'+Date.now().toString(36),date:fDay}},$('#fd_err')))return;
  }
  C.closeOv($('#fdv'));C.receipt(fEdit?'Запись обновлена':'Добавлено');
});

}
