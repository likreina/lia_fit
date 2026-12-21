import {esc,fmt} from '../core.js';
import {SCALES} from '../wellness.js';
import {MOODS} from '../cycle.js';
import {locale} from '../i18n.js';
import {createRecoveryEmptyCard} from './recovery-empty-card.js';
import {RECOVERY_DAYS,RECOVERY_MARKS,RECOVERY_WORKOUTS} from './recovery-facts.js';
import {wellnessText as text} from './wellness-copy.js';

const m=key=>MOODS.find(row=>row[0]===key)?.[2];
const d=date=>new Intl.DateTimeFormat(locale(),{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));
const pill=(row,key)=>`<i data-level="${row.scales[key]??'missing'}"></i>`;
const strip=rows=>`<div class="rx-bars" aria-hidden="true">${rows}</div>`;
const under=(key,list)=>`<p class="note"><b>${text(key)}</b> ${list}</p>`;
const direction=(step,label,off=false)=>`<button type="button" class="ghost" data-rx-step="${step}" aria-label="${text(label)}"${off?' disabled':''}>${step<0?'‹':'›'}</button>`;
const historyLanguage={
  ru:{legend:'Обозначения графика',height:'Чем выше точка, тем лучше самочувствие',phase:'Фаза',relative:'% от лучшего',phases:['Менструальная','Фолликулярная','Овуляция','Лютеиновая']},
  en:{legend:'Chart legend',height:'Height: poor → excellent',phase:'Phase',relative:'% of best result',phases:['Menstrual','Follicular','Ovulation','Luteal']},
  de:{legend:'Diagrammlegende',height:'Höhe: schlecht → ausgezeichnet',phase:'Phase',relative:'% vom Bestwert',phases:['Menstruation','Follikelphase','Eisprung','Lutealphase']},
};
const historyCopy=()=>historyLanguage[locale().slice(0,2)]||historyLanguage.ru;
const phaseKeys=['menses','follicular','ovulation','luteal'];
function moodLegend(){
  const copy=historyCopy();
  return `<ul class="rx-mood-legend" aria-label="${copy.legend}">
    <li><i class="rx-key-height" aria-hidden="true"></i>${copy.height}</li>
    <li><i class="rx-key-missing" aria-hidden="true"></i>${text('Нет отметки — не ноль')}</li>
    <li><i class="rx-key-training" aria-hidden="true"></i>${text('Тренировка')}</li>
  </ul>`;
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
  }).join('')}</tbody></table></div><p class="note rx-strength-method">${text('Это совпадение по датам, а не причина.')}</p></section>`;
}
export const recoveryLinkHTML=()=>`<a class="rx-link" href="#recovery">${text('Восстановление')}</a>`;

export function recoveryHTML(facts,selected,latest){
  const position=facts.days.findIndex(row=>row.date===selected),row=facts.days[position]??facts.days.at(-1);
  const head=`<div class="rx-period" role="group" aria-label="${text('Период')}">${direction(-28,'Предыдущий период',!facts.oldest||facts.oldest>=facts.from)}
      <b>${esc(d(facts.from))} – ${esc(d(facts.to))}</b>${direction(28,'Следующий период',facts.to>=latest)}</div>`;
  if(!facts.observations) return head+'<div data-rx-empty></div>';
  const mood=strip(facts.days.map(x=>`<span><i data-level="${x.mood??'missing'}"${x.date===row.date?' data-selected':''}></i>${x.trained?'<em></em>':''}</span>`).join(''));
  const selectedMood=m(row.mood);
  const selectedScales=SCALES.flatMap(([key,name,labels])=>{
    const value=row.scales[key];return value==null?[]:[`${text(name)}: ${text(labels[Number(value)-1])}`];
  });
  const hasScales=SCALES.some(([key])=>facts.scaleCounts[key]>=RECOVERY_MARKS);
  const scopes=hasScales?SCALES.map(([key,name])=>{
    const count=facts.scaleCounts[key];
    return `<div data-rx-scale="${key}">${under(name,`${count} / ${RECOVERY_DAYS}`)}
      ${count>=RECOVERY_MARKS?`<p class="note">${text('Предварительно')}</p>`+strip(facts.days.map(x=>pill(x,key)).join('')):
      `<p class="note">${text('Покажем, когда появится неделя отметок')}</p>`}</div>`;
  }).join(''):`<p class="note">${text('Покажем, когда появится неделя отметок')}</p>
    ${SCALES.map(([key,name])=>under(name,`${facts.scaleCounts[key]} / ${RECOVERY_DAYS}`)).join('')}`;
  const button=(delta,label,off)=>`<button type="button" class="ghost" data-rx-day="${delta}" aria-label="${text(label)}"${off?' disabled':''}>${delta<0?'‹':'›'}</button>`;
  return head+`<div class="rx-grid${hasScales?' rx-grid-full':''}"><section class="rx-card"><h3>${text('Настроение')}</h3>
  ${under('Отмечено дней',`${facts.marked} / ${RECOVERY_DAYS}`)}${mood}${moodLegend()}
  <div class="rx-day" role="group" aria-label="${text('Настроение')}">${button(-1,'Предыдущий день',position<=0)}
    <output role="status" aria-live="polite">${esc([d(row.date),selectedMood?text(selectedMood):text('Нет отметки — не ноль'),row.trained?text('Тренировка'):'',...selectedScales].filter(Boolean).join(' · '))}</output>
    ${button(1,'Следующий день',position>=facts.days.length-1)}</div></section>
  <section class="rx-card rx-scales"><h3>${text('Сон, энергия, мышцы, стресс')}</h3>${scopes}</section></div>
  ${facts.strength?strengthHTML('Сила в дни с разной оценкой',facts.strength.moods):`<section class="rx-card"><h3>${text('Сила в дни с разной оценкой')}</h3><p class="note">${text('Мало данных')} · ${facts.observations} / ${RECOVERY_MARKS}</p></section>`}
  ${!facts.cycleOn?`<section class="rx-card"><h3>${text('Цикл не отслеживается')}</h3><p class="note">${text('История самочувствия доступна и без цикла.')}</p></section>`:facts.strength?strengthHTML('Сила по фазам цикла',facts.strength.phases,true):''}`;
}

export function fillRecoveryEmpty(root){
  const target=root.querySelector('[data-rx-empty]');
  if(!target||target.firstChild)return;
  target.append(createRecoveryEmptyCard(root.ownerDocument,{
    heading:text('Отметок самочувствия нет'),explanation:text('Отмечай настроение на «Сегодня» — здесь появится история. Нули не рисуем.'),
    actionLabel:text('Отметить сейчас'),todayHref:'#progress',
  }));
}
