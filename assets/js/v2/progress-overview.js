// Archive 05: one period and one sport before the Overview summaries.
import {esc} from '../core.js';
import {sessionsOf} from '../session.js';
import {tr, locale} from '../i18n.js';
import {overviewSportControl} from './progress-sport-sheet.js';

export function overviewSportOptions(workouts, activities, configured) {
  return [...new Set([...configured, ...sessionsOf(workouts, activities).map(s => s.sport)])];
}

// Long presets use the same inclusive endpoints as the existing Measurements
// period selector (today - 91 / 365 through today). periodStats takes a count.
export const overviewPeriodLength = period => period===91||period===365 ? period+1 : period;

function fact(label,value,detail='') {
  return `<div><dt>${esc(tr(label))}</dt><dd>${value}</dd>${detail ? `<dd class="trs">${detail}</dd>` : ''}</div>`;
}

export function overviewMetrics({n, days}, duration, training=null) {
  // Нет длительности: прочерк на месте цифры, причина строкой ниже. Без тренировок причины нет.
  const time=duration==null ? '—' : esc(duration), noTime=duration==null&&n>0 ? esc(tr('Длительность не записана')) : '';
  if (!training) return `<dl class="pvo-metrics">${fact('Тренировок',String(n))}${fact('Время',time,noTime)}${fact('Активных дней',String(days))}</dl>`;
  const {goal, goalCaption, countChange, tonnage, tonnageChange, records}=training;
  const count=goal ? `<span>${n}<small> / ${goal}</small></span>` : String(n);
  // Макет «Прогресс · Общий»: у плитки рекордов подпись «рекордов»; перевода этой формы нет.
  return `<dl class="trk pvo-scoreboard">
    ${fact('Тренировки',count,`${countChange}${goal ? `<span class="pvo-goal">${esc(goalCaption)}</span>` : ''}`)}
    ${fact('Тоннаж',tonnage,tonnageChange)}
    ${fact('Время',time,noTime)}
    ${fact(locale().startsWith('ru')?'рекордов':'Рекорды',String(records))}
  </dl>`;
}

export function overviewControls({period, from, to, today, sport, sports}) {
  const presets = [[7, 'Неделя'], [30, 'Месяц'], [91, '3 месяца'], [365, 'Год'], ['custom', 'Даты вручную']];
  return `<div class="pvo-toolbar" role="group" aria-label="${esc(tr('Фильтры общего прогресса'))}">
    <div class="pvo-filter-rail">
      <div class="seg pvo-seg" role="group" aria-label="${esc(tr('Период'))}">${presets.map(([value,label])=>
        `<button type="button" data-per="${value}" aria-pressed="${value===period}">${esc(tr(value==='custom'?'Даты':label))}</button>`).join('')}</div>
      <select id="overview-period" aria-label="${esc(tr('Период'))}">${presets.map(([value,label])=>
        `<option value="${value}"${value===period?' selected':''}>${esc(tr(label))}</option>`).join('')}</select>
      ${overviewSportControl(sport,sports)}
    </div>
    ${period==='custom'? `<div class="pvo-dates">
      <label><span>${esc(tr('Начало периода'))}</span><input type="date" id="op_f" value="${esc(from)}" max="${esc(today)}"></label>
      <label><span>${esc(tr('Конец периода'))}</span><input type="date" id="op_t" value="${esc(to)}" max="${esc(today)}"></label>
    </div>` : ''}
  </div>`;
}
