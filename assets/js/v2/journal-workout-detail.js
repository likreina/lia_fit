import {esc,dLong,fmt,gymName,workoutTon,workoutTonUnsure,workSets,wTxt,sr,ndAmb} from '../core.js';
import {condText,isAssistW} from '../exercises.js';
import {VKEYS} from '../live-core.js';
import {tr} from '../i18n.js';
import {realLoad} from '../machines.js';
import {fmtTon} from '../muscles.js';
import {journalDuration} from './journal-units.js';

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

const tag=(name,label,title)=>`<span class="tag ${name}" title="${esc(tr(title))}">${esc(tr(label))}</span>`;
const note=value=>value?`<small class="journal-training-annotation">${esc(value)}</small>`:'';

function exerciseCard(rows,machines){
  const it=rows[0],variant=it.v||((it.src||VKEYS.some(key=>it[key]!=null))?condText(it).split(', ').map(tr).join(', '):'');
  const conditions=[
    it.was?`<p class="journal-training-callout">${esc(tr('Замена'))}: <span>${esc(it.was)}</span></p>`:'',
    it.src?`<p class="journal-training-callout">${esc(tr('Другой вариант'))}: <span>${esc(variant||it.ex)}</span></p>`:variant?note(variant):'',
    rows.some(ndAmb)?`<p class="journal-training-callout">${esc(tr('Не указано, одна гантель или две.'))}</p>`:'',
  ].join('');
  let seq=0;
  const result=rows.flatMap(row=>{
    const entries=Array.isArray(row.sets)&&row.sets.length?row.sets.map(part=>({...row,...part,s:1})):[row];
    return entries.map((part,i)=>{
      const n=count(part),actualWeight=wTxt(part);
      const label=part.wu?'Р':part.dr?'Д':n>1?`${seq+1}–${seq+n}`:n?String(seq+1):'—';
      if(!part.wu)seq+=n;
      return `<tr><th scope="row">${esc(label)}${part.wu?'<span class="sr"> '+esc(tr('Разминка'))+'</span>':part.dr?'<span class="sr"> '+esc(tr('Дроп-сет'))+'</span>':''}</th><td>
        ${esc([sr(part),actualWeight&&(isAssistW(part)?tr('Помощь')+': '+actualWeight:actualWeight),part.l].filter(Boolean).join(' · '))}
        ${part.mc&&machines[part.mc]&&part.w!=null?note(tr('реально '+fmt(realLoad(part.w,machines[part.mc]))+' кг')):''}
        ${i===0?note(row.n):''}</td></tr>`;
    });
  }).join('');
  return `<section class="journal-training-exercise"><h3>${esc(it.ex)}</h3>${conditions}<table class="journal-training-sets" aria-label="${esc(it.ex)}"><tbody>${result}</tbody></table></section>`;
}

export function renderJournalStrengthDetail(w,machines,can,named){
  const items=w.items||[],id=esc(w.id),date=dLong(w.date),gym=gymName(w.gym);
  const duration=journalDuration(w.sec>0?w.sec:(w.dur||w.min||0)*60,'strength');
  // A1-D04: только рабочие подходы, разминка не считается (core.js: workSets); тоннаж без записей с неизвестным числом гантелей — с пометкой
  const sets=items.reduce((n,it)=>n+workSets(it).length,0);
  const ton=workoutTon(w),unsure=workoutTonUnsure(w);
  const facts=[
    ['Упражнения',items.length?String(items.length):''],['Время',duration],
    ['Ккал',w.kcal>0?fmt(w.kcal):''],['Пульс ср.',w.hr>0?fmt(w.hr):''],
    ['Подходы',sets?fmt(sets):''],['Тоннаж',ton>0||unsure?[ton>0?fmtTon(ton):'',unsure?tr(`тоннаж неполный: ${unsure} без числа гантелей`):''].filter(Boolean).join(' · '):''],
  ].filter(([,value])=>value);
  return `<article class="panel wkc work-detail journal-training${w.arch?' arch':''}" data-id="${id}">
    <div class="journal-training-summary">
      ${named?`<p class="note journal-mobile-date">${esc(date)}</p>`:''}${gym?`<p class="note">${esc(gym)}</p>`:''}
      ${w.arch?tag('tarch','архив','Архив: видно в истории, но не учитывается в советах, рекордах и целях'):''}${w.preg?tag('tpreg','🤰 беременность','Тренировка во время беременности'):''}
      ${facts.length?`<dl class="journal-facts">${facts.map(([label,value])=>`<div><dt>${esc(tr(label))}</dt><dd>${esc(tr(value))}</dd></div>`).join('')}</dl>`:''}
    </div>
    ${items.length?`<ul class="journal-sets journal-training-exercises" role="list">${journalExerciseGroups(items).map(card=>'<li>'+exerciseCard(card.rows,machines)+'</li>').join('')}</ul>`:''}
    ${can?`<div class="acts"><button type="button" data-ed="${id}">${esc(tr('Изменить'))}</button><button type="button" data-cp="${id}">${esc(tr('Повторить'))}</button><details class="xmore"><summary aria-label="${esc(tr('Ещё действия с тренировкой от '+date))}">${esc(tr('Ещё'))} <span aria-hidden="true">⋯</span></summary><div class="morel"><button type="button" data-share="${id}">${esc(tr('Поделиться'))}</button><button type="button" data-tpl="${id}">${esc(tr('Сохранить как шаблон'))}</button><button type="button" data-del="${id}">${esc(tr('Удалить'))}</button></div></details></div>`:''}</article>`;
}
