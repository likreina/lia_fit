import {esc,dLong,fmt,gymName,workoutTon,workoutTonUnsure,workSets,workoutFacts,wTxt,sr,ndAmb,isHold} from '../core.js';
import {isAssistW} from '../exercises.js';
import {exerciseAssignment,exerciseConditionLabels} from '../exercise-annotations.js';
import {VKEYS} from '../live-core.js';
import {tr,t} from '../i18n.js';
import {realLoad} from '../machines.js';
import {fmtTon} from '../muscles.js';
import {journalDuration,journalHoldDuration} from './journal-units.js';

const groupKey=it=>JSON.stringify([it.ex,it.pi,it.was,it.src,it.mc,it.wt,it.v,...VKEYS.map(key=>it[key])]);
const count=it=>Number.isInteger(Number(it.s))&&Number(it.s)>0?Number(it.s):0;

/** Keep stored order and condition boundaries. Only adjacent rows of the same exercise and variant share a card. */
export function journalExerciseGroups(items) {
  const cards=[];
  for(const item of items){
    const key=groupKey(item), before=cards.at(-1);
    if(before&&before.key===key)before.rows.push(item);
    else cards.push({key,rows:[item]});
  }
  return cards;
}

// Подходы одного упражнения с разным весом хранятся отдельными записями, а упражнение одно.
export const exerciseCount=items=>new Set((items||[]).map(it=>it.ex)).size;
const word=n=>{const m=n%10,h=n%100;return m===1&&h!==11?'упражнение':m>=2&&m<=4&&(h<12||h>14)?'упражнения':'упражнений'};
const tag=(name,label,title)=>`<span class="tag ${name}" title="${esc(tr(title))}">${esc(tr(label))}</span>`;
const note=value=>value?`<small class="journal-training-annotation">${esc(value)}</small>`:'';

function exerciseCard(rows,machines,previous,owner){
  const it=rows[0], assignment=exerciseAssignment(it,previous);
  const factsByRow=rows.map(workoutFacts);
  const shared=(it.v||it.src||it.was||VKEYS.some(key=>it[key]!=null))?exerciseConditionLabels(it):[];
  const headingConditions=new Set(shared.filter(value=>factsByRow.every(facts=>facts.every(part=>exerciseConditionLabels(part).includes(value)))));
  const variant=[...headingConditions].map(tr).join(', ');
  const uncertain=rows.map((row,i)=>({row,ii:owner.offset+i})).filter(({row})=>ndAmb(row));
  const clarify=owner.can?uncertain.map(({row,ii})=>
    `<button type="button" class="ghost sm journal-training-clarify" data-ie="${owner.id}" data-ii="${ii}" data-iex="${esc(row.ex)}">${esc(uncertain.length>1?t('Указать число гантелей · запись {0}',ii+1):tr('Указать число гантелей'))}</button>`).join(''):'';
  const conditions=[
    assignment?.kind==='replacement'?`<p class="journal-training-callout">${esc(t('В плане было «{0}»',assignment.source))}</p>`:'',
    note(variant),
    uncertain.length?`<div class="journal-training-callout"><p>${esc(tr('Не указано, одна гантель или две.'))}</p>${clarify}</div>`:'',
  ].join('');
  let seq=0;
  const result=rows.flatMap((row,rowIndex)=>{
    const entries=factsByRow[rowIndex];
    return entries.map((part,i)=>{
      const n=count(part),actualWeight=wTxt(part);
      const warm=part.wu||part.k==='w',drop=part.dr||part.k==='d';
      const perSet=part===row&&shared.length===headingConditions.size?'':exerciseConditionLabels(part)
        .filter(value=>!headingConditions.has(value)).map(tr).join(', ');
      const label=warm?'Р':drop?'Д':n>1?`${seq+1}–${seq+n}`:n?String(seq+1):'—';
      if(!warm)seq+=n;
      return `<tr><th scope="row">${esc(label)}${warm?'<span class="sr"> '+esc(tr('Разминка'))+'</span>':drop?'<span class="sr"> '+esc(tr('Дроп-сет'))+'</span>':''}</th><td>
        ${esc([sr(part),actualWeight&&(isAssistW(part)?tr('Помощь')+': '+actualWeight:actualWeight),part.l].filter(Boolean).join(' · '))}
        ${note(perSet)}
        ${part.mc&&machines[part.mc]&&part.w!=null?note(tr('реально '+fmt(realLoad(part.w,machines[part.mc]))+' кг')):''}
        ${i===0?note(row.n):''}</td></tr>`;
    });
  }).join('');
  return `<section class="journal-training-exercise"><h3>${esc(it.ex)}</h3>${conditions}<table class="journal-training-sets" aria-label="${esc(it.ex)}"><tbody>${result}</tbody></table></section>`;
}

export function renderJournalStrengthPreview(items){
  const groups=journalExerciseGroups(items);
  if(!groups.length)return '';
  // Телефон показывает два упражнения, широкий экран — четыре; остальные открываются в карточке.
  const hidden=(limit,name)=>groups.length>limit?`<li class="${name}">${esc(t('+ ещё {0}',(groups.length-limit)+' '+word(groups.length-limit)))}</li>`:'';
  return '<ul class="journal-row-preview" role="list">'+groups.slice(0,4).map(({rows})=>{
    const results=rows.flatMap(workoutFacts).map(part=>{
      const raw=part.w1??part.w, weight=raw==null||raw===''?'':wTxt(part);
      const reps=part.r==null||part.r===''||!count(part)?'':isHold(part.ex)?`${part.s} × ${journalHoldDuration(part.r)}`:sr(part);
      const kind=part.wu||part.k==='w'?tr('Разминка'):part.dr||part.k==='d'?tr('Дроп-сет'):'';
      return [kind,reps.replace(/(\d)×(\d)/g,'$1 × $2'),weight&&(isAssistW(part)?tr('Помощь')+': '+weight:weight),part.l].filter(Boolean).join(' · ');
    }).filter(Boolean);
    return '<li><strong>'+esc(tr(rows[0].ex))+'</strong>'+results.map(result=>'<small>'+esc(tr(result))+'</small>').join('')+'</li>';
  }).join('')+hidden(2,'journal-more-narrow')+hidden(4,'journal-more-wide')+'</ul>';
}

export function renderJournalStrengthDetail(w,machines,can,named){
  const items=w.items||[],id=esc(w.id),date=dLong(w.date),gym=gymName(w.gym);
  const duration=journalDuration(w.sec>0?w.sec:(w.dur||w.min||0)*60,'strength');
  // A1-D04: только рабочие подходы, разминка не считается (core.js: workSets); тоннаж без записей с неизвестным числом гантелей — с пометкой
  const sets=items.reduce((n,it)=>n+workSets(it).length,0);
  const ton=workoutTon(w),unsure=workoutTonUnsure(w),cards=journalExerciseGroups(items);
  const facts=[
    ['Упражнения',items.length?String(exerciseCount(items)):''],['Время',duration],
    ['Ккал',w.kcal>0?fmt(w.kcal):''],['Средний пульс, уд/мин',w.hr>0?fmt(w.hr):''],
    ['Подходы',sets?fmt(sets):''],['Тоннаж',ton>0||unsure?[ton>0?fmtTon(ton):'',unsure?tr(`тоннаж неполный: ${unsure} без числа гантелей`):''].filter(Boolean).join(' · '):''],
  ].filter(([,value])=>value);
  let offset=0;
  const exercises=cards.map((card,i)=>{
    const html=exerciseCard(card.rows,machines,cards[i-1]?.rows.at(-1),{id,can,offset});
    offset+=card.rows.length;
    return '<li>'+html+'</li>';
  }).join('');
  return `<article class="panel wkc work-detail journal-training${w.arch?' arch':''}" data-id="${id}">
    <div class="journal-training-summary">
      ${named?`<p class="note journal-mobile-date">${esc(date)}</p>`:''}${gym?`<p class="note">${esc(t('Зал «{0}»',gym))}</p>`:''}
      ${w.arch?tag('tarch','архив','Архив: видно в истории, но не учитывается в советах, рекордах и целях'):''}${w.preg?tag('tpreg','🤰 беременность','Тренировка во время беременности'):''}
      ${facts.length?`<dl class="journal-facts">${facts.map(([label,value])=>`<div><dt>${esc(tr(label))}</dt><dd>${esc(tr(value))}</dd></div>`).join('')}</dl>`:''}
    </div>
    ${can?`<div class="acts"><button type="button" data-ed="${id}">${esc(tr('Изменить'))}</button><button type="button" data-cp="${id}">${esc(tr('Повторить'))}</button><details class="xmore"><summary aria-label="${esc(tr('Ещё действия с тренировкой от '+date))}">${esc(tr('Ещё'))} <svg class="ico-more" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="5" cy="12" r="1.25"/><circle cx="12" cy="12" r="1.25"/><circle cx="19" cy="12" r="1.25"/></svg></summary><div class="morel"><button type="button" data-share="${id}">${esc(tr('Поделиться'))}</button><button type="button" data-tpl="${id}">${esc(tr('Сохранить как шаблон'))}</button><button type="button" data-del="${id}">${esc(tr('Удалить'))}</button></div></details></div>`:''}
    ${items.length?`<ul class="journal-sets journal-training-exercises" role="list">${exercises}</ul>`:''}
  </article>`;
}
