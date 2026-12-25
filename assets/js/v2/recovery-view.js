import {esc,fmt,dShort,dLong,plural} from '../core.js';
import {fmtTon} from '../muscles.js';
import {SCALES} from '../wellness.js';
import {MOODS} from '../cycle.js';
import {locale,t,tr} from '../i18n.js';
import {createRecoveryEmptyCard} from './recovery-empty-card.js';
import {RECOVERY_DAYS,RECOVERY_MARKS,RECOVERY_WORKOUTS} from './recovery-facts.js';
import {wellnessText as text} from './wellness-copy.js';

const m=key=>MOODS.find(row=>row[0]===key)?.[2];
const d=date=>new Intl.DateTimeFormat(locale(),{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));
const pill=(row,key)=>`<i data-level="${row.scales[key]??'missing'}"></i>`;
const strip=rows=>`<div class="rx-bars" aria-hidden="true">${rows}</div>`;
const direction=(step,label,off=false)=>`<button type="button" class="ghost" data-rx-step="${step}" aria-label="${text(label)}"${off?' disabled':''}>${step<0?'‹':'›'}</button>`;
const historyLanguage={
  ru:{legend:'Обозначения графика',note:'Чем выше точка, тем лучше самочувствие. Пропуски не учитываются.',phase:'Фаза',relative:'% от лучшего',phases:['Менструальная','Фолликулярная','Овуляция','Лютеиновая']},
  en:{legend:'Chart legend',note:'Height: poor → excellent. Missing entry, not zero.',phase:'Phase',relative:'% of best result',phases:['Menstrual','Follicular','Ovulation','Luteal']},
  de:{legend:'Diagrammlegende',note:'Höhe: schlecht → ausgezeichnet. Kein Eintrag, nicht null.',phase:'Phase',relative:'% vom Bestwert',phases:['Menstruation','Follikelphase','Eisprung','Lutealphase']},
};
const historyCopy=()=>historyLanguage[locale().slice(0,2)]||historyLanguage.ru;
const phaseKeys=['menses','follicular','ovulation','luteal'];
const ru=()=>locale().startsWith('ru');
const of=(a,b)=>ru()?`${a} из ${b}`:`${a} / ${b}`;
function moodLegend(days){
  const present=MOODS.filter(([k])=>days.some(x=>String(x.mood)===k)).reverse();
  return `<ul class="rx-mood-legend" aria-label="${historyCopy().legend}">
    ${present.map(([k,,name])=>`<li><i class="rx-key" data-level="${k}" aria-hidden="true"></i>${text(name)}</li>`).join('')}
    <li><i class="rx-key-training" aria-hidden="true"></i>${text('Тренировка').toLocaleLowerCase(locale())}</li>
  </ul><p class="note rx-mood-note">${historyCopy().note}</p>`;
}
const month=iso=>new Intl.DateTimeFormat(locale(),{day:'numeric',month:'long',timeZone:'UTC'}).format(new Date(iso+'T00:00:00Z')).replace(/^\d+\.?\s*/,'');
function periodHTML(p){
  if(!p)return '';
  const range=p.start.slice(0,7)===p.end.slice(0,7)?`${+p.start.slice(8)}–${dLong(p.end)}`:`${dLong(p.start)} — ${dLong(p.end)}`;
  const low=fmtTon(p.min),high=fmtTon(p.max),unit=high.replace(/^[\d\s.,]+/,'');
  const load=low===high?high:`${low.endsWith(unit)?low.slice(0,-unit.length).trim():low}–${high}`;
  return `<section class="rx-card rx-insight"><h3>${esc(tr('В месячные объём не просел'))}</h3>
    <p>${esc(t('В месячные ({0}) — {1} {2} по {3}: столько же, сколько в другие недели {4}.',range,p.n,plural(p.n,'тренировка','тренировки','тренировок'),load,month(p.start)))}</p></section>`;
}
function strengthHTML(title,rows,phase=false){
  const copy=historyCopy(),id=phase?'rx-phase-strength':'rx-mood-strength';
  return `<section class="rx-card${phase?' rx-phase-card':''}"><h3 id="${id}">${text(title)}</h3><p class="note">${text('Предварительно')} · ${text('По всем сопоставимым тренировкам')}</p>
  <div class="rx-table"><table aria-labelledby="${id}"><thead><tr><th scope="col">${phase?copy.phase:`<span class="sr">${text(title)}</span>`}</th><th scope="col">${phase?copy.relative:text('% от лучшего')}</th><th scope="col">${text('Тренировок')}</th></tr></thead><tbody>
  ${rows.map(row=>{
    const index=phase?phaseKeys.indexOf(row.k):-1,name=index>=0?copy.phases[index]:text(row.name);
    const enough=row.n>=RECOVERY_WORKOUTS&&row.str!=null;
    return `<tr><th scope="row">${index>=0?`<i class="rx-phase-key" data-phase="${index+1}" aria-hidden="true"></i>`:''}<span class="rx-strength-name">${esc(name)}</span></th>
      <td>${enough?`${esc(fmt(Math.round(row.str*100)))} %`:'—'}</td><td>${row.n}${enough?'':`<small>${text('Мало данных')}</small>`}</td></tr>`;
  }).join('')}</tbody></table></div><p class="note rx-strength-method">${text('Совпадение по датам не объясняет причину изменений.')}</p></section>`;
}
export const recoveryLinkHTML=()=>`<a class="rx-link" href="#recovery">${text('Восстановление')}</a>`;

export function recoveryHTML(facts,selected,latest){
  const position=facts.days.findIndex(row=>row.date===selected),row=facts.days[position]??facts.days.at(-1);
  const head=`<div class="rx-period" role="group" aria-label="${text('Период')}">${direction(-28,'Предыдущий период',!facts.oldest||facts.oldest>=facts.from)}
      <b><span class="rx-range-short">${esc(d(facts.from))} — ${esc(d(facts.to))}</span><span class="rx-range-long">${esc(dLong(facts.from))} — ${esc(dLong(facts.to))}</span></b>${direction(28,'Следующий период',facts.to>=latest)}</div>`;
  if(!facts.observations) return head+'<div data-rx-empty></div>';
  const mood=strip(facts.days.map(x=>`<span><i data-level="${x.mood??'missing'}"${x.date===row.date?' data-selected':''}></i>${x.trained?'<em></em>':''}</span>`).join(''));
  const axis=`<div class="rx-axis" aria-hidden="true">${[0,7,14,21,27].map(i=>`<span>${esc(dShort(facts.days[i].date))}</span>`).join('')}</div>`;
  const selectedMood=m(row.mood);
  const selectedScales=SCALES.flatMap(([key,name,labels])=>{
    const value=row.scales[key];return value==null?[]:[`${text(name)}: ${text(labels[Number(value)-1])}`];
  });
  const hasScales=SCALES.some(([key])=>facts.scaleCounts[key]>=RECOVERY_MARKS);
  const wait=`<p class="note">${text('Итоги появятся после недели отметок')}${ru()?'.':''}</p>`;
  const scopes=(hasScales?'':wait)+SCALES.map(([key,name])=>{
    const count=facts.scaleCounts[key];
    return `<div class="rx-scale" data-rx-scale="${key}"><p class="rx-scale-row"><span>${text(name)}</span><span class="rx-scale-bar" aria-hidden="true"><i style="width:${(count/RECOVERY_DAYS*100).toFixed(1)}%"></i></span><span class="rx-scale-n">${of(count,RECOVERY_DAYS)}</span></p>
      ${!hasScales?'':count>=RECOVERY_MARKS?`<p class="note">${text('Предварительно')}</p>`+strip(facts.days.map(x=>pill(x,key)).join('')):wait}</div>`;
  }).join('');
  const button=(delta,label,off)=>`<button type="button" class="ghost" data-rx-day="${delta}" aria-label="${text(label)}"${off?' disabled':''}>${delta<0?'‹':'›'}</button>`;
  const sparse=ru()?`Мало данных: нужно ${RECOVERY_MARKS} дней с отметками, сейчас ${facts.observations}.`:`${text('Мало данных')} · ${facts.observations} / ${RECOVERY_MARKS}`;
  return head+`<div class="rx-grid${hasScales?' rx-grid-full':''}"><section class="rx-card rx-mood"><h3>${text('Настроение')}</h3>
  <p class="note">${text('Отмечено дней')}: ${of(facts.marked,RECOVERY_DAYS)}</p>${mood}${axis}${moodLegend(facts.days)}
  <div class="rx-day" role="group" aria-label="${text('Настроение')}">${button(-1,'Предыдущий день',position<=0)}
    <output role="status" aria-live="polite">${esc([d(row.date),selectedMood?text(selectedMood):text('Пропуски не учитываем'),row.trained?text('Тренировка'):'',...selectedScales].filter(Boolean).join(' · '))}</output>
    ${button(1,'Следующий день',position>=facts.days.length-1)}</div></section>
  <section class="rx-card rx-scales"><h3>${text('Сон, энергия, мышцы, стресс')}</h3>${scopes}</section>
  <div class="rx-side">${facts.strength?strengthHTML('Сила и самочувствие',facts.strength.moods):`<section class="rx-card"><h3>${text('Сила и самочувствие')}</h3><p class="note">${sparse}</p></section>`}
  ${!facts.cycleOn?`<section class="rx-card"><h3>${text('Цикл не отслеживается')}</h3><p class="note">${text('История самочувствия доступна и без цикла.')}</p></section>`:facts.strength?strengthHTML('Сила по фазам цикла',facts.strength.phases,true):''}
  ${periodHTML(facts.period)}</div></div>`;
}

export function fillRecoveryEmpty(root){
  const target=root.querySelector('[data-rx-empty]');
  if(!target||target.firstChild)return;
  target.append(createRecoveryEmptyCard(root.ownerDocument,{
    heading:text('Пока нет отметок самочувствия'),explanation:text('Отметь самочувствие на экране «Сегодня». Здесь появится история.'),
    actionLabel:text('Отметить сейчас'),todayHref:'#progress',
  }));
}
