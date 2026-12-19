// Food-only Today uses the same calendar week and diary aggregations as other summaries.
import {dShort,esc,fmt} from './core.js';
import {dayTotals,periodSummary,waterNorm,weightChange} from './nutrition.js';
import {t,tr} from './i18n.js';

export function todayNutritionFacts({food,water,body,from,to,proteinTarget,waterWeight,trainedOn}){
  const {days,logged,avg}=periodSummary(food,water,from,to,null);
  const proteinDates=new Set(food.filter(e=>{
    const p=e.g>0&&e.k100!=null?e.p100:e.p;
    return Number.isFinite(p)&&p>=0;
  }).map(e=>e.date));
  const proteinMeasured=proteinTarget>0?days.filter(d=>proteinDates.has(d.d)):[];
  const waterMeasured=days.flatMap(({d})=>{
    const norm=waterNorm(waterWeight,trainedOn(d)),value=water?.[d];
    return norm&&Object.hasOwn(water||{},d)&&Number.isFinite(value)&&value>=0?[{value,norm}]:[];
  });
  return {
    kcal:logged?{value:avg,logged}:null,
    // Same 90% threshold as the existing overview. Unknown protein is not a measured zero.
    protein:proteinMeasured.length?proteinMeasured.filter(d=>dayTotals(food,d.d).p>=proteinTarget*.9).length:null,
    water:waterMeasured.length?waterMeasured.filter(({value,norm})=>value>=norm).length:null,
    days:days.length,
    weight:weightChange(body,from,to),
  };
}

export function todayNutritionWeekHTML(facts,kc){
  const count=n=>n==null?'':t('{0} из {1} дн.',n,facts.days);
  const metrics=[
    ['В среднем в день',facts.kcal?t('{0} ккал',kc(facts.kcal.value)):'',facts.kcal?t('учтено дней: {0} из {1}',facts.kcal.logged,facts.days):''],
    ['Белок',count(facts.protein),''],
    ['Вода',count(facts.water),''],
  ].filter(([,value])=>value);
  if(!metrics.length)return '';
  return `<section class="panel today-week today-nutrition-week" aria-labelledby="today-nutrition-week-title">
    <h3 id="today-nutrition-week-title">${esc(tr('Эта неделя'))}</h3>
    <dl>${metrics.map(([label,value,note])=>`<div><dt>${esc(tr(label))}</dt><dd>${esc(value)}</dd>${note?`<dd class="note">${esc(note)}</dd>`:''}</div>`).join('')}</dl>
  </section>`;
}

export function todayNutritionWeightHTML(weight){
  if(!weight)return '';
  const kg=Math.round(weight.kg*10)/10, signed=(kg>0?'+':kg<0?'−':'')+fmt(Math.abs(kg));
  return `<p class="note today-weight-change"><span>${esc(tr('Вес по замерам'))}: <b>${esc(t('{0} кг',signed))}</b></span> · ${esc(dShort(weight.from.date))} → ${esc(dShort(weight.to.date))}</p>`;
}
