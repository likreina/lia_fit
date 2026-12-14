// Archive 05: one period and one sport before the Overview summaries.
import {esc} from '../core.js';
import {sessionsOf, sportOf} from '../session.js';
import {tr} from '../i18n.js';

export function overviewSportOptions(workouts, activities, configured) {
  return [...new Set([...configured, ...sessionsOf(workouts, activities).map(s => s.sport)])];
}

// Long presets use the same inclusive endpoints as the existing Measurements
// period selector (today - 91 / 365 through today). periodStats takes a count.
export const overviewPeriodLength = period => period===91||period===365 ? period+1 : period;

export function overviewMetrics({n, days}, duration) {
  const cell=(label,value)=>`<div><dt>${esc(tr(label))}</dt><dd>${value}</dd></div>`;
  const time=duration==null
    ? `<span title="${esc(tr('Длительность не записана'))}">—</span>`
    : esc(duration);
  return `<dl class="pvo-metrics">${cell('Тренировок',String(n))}${cell('Время',time)}${cell('Активных дней',String(days))}</dl>`;
}

export function overviewControls({period, from, to, today, sport, sports}) {
  const buttons = [[7, 'Неделя'], [30, 'Месяц'], [91, '3 месяца'], [365, 'Год'], ['custom', 'Свои даты']];
  return `<div class="pvo-toolbar" role="group" aria-label="${esc(tr('Фильтры общего прогресса'))}">
    <div class="pvo-filter-rail"><div class="pvo-periods" role="group" aria-label="${esc(tr('Период'))}">${buttons.map(([n,label])=>
    `<button type="button" class="chip" data-op="${n}" aria-pressed="${n===period}">${esc(tr(label))}</button>`).join('')}</div>
    ${sports.length>1?`<label class="pvo-sport"><span>${esc(tr('Вид спорта'))}</span><select id="overview-sport"><option value="all"${sport==='all'?' selected':''}>${esc(tr('Все виды'))}</option>${sports.map(id=>
    `<option value="${esc(id)}"${id===sport?' selected':''}>${esc(tr(sportOf(id).n))}</option>`).join('')}</select></label>`:''}</div>
    ${period==='custom'?`<span class="pvo-dates"><input type="date" id="op_f" value="${esc(from)}" max="${esc(today)}" aria-label="${esc(tr('Начало периода'))}"><span aria-hidden="true">—</span><input type="date" id="op_t" value="${esc(to)}" max="${esc(today)}" aria-label="${esc(tr('Конец периода'))}"></span>`:''}
  </div>`;
}

// Newly rendered controls and keyboard focus reveal only the local rail.
export function revealOverviewFilter(control) {
  const rail=control.closest('.pvo-filter-rail');
  if(!rail || rail.scrollWidth<=rail.clientWidth) return;
  const r=control.getBoundingClientRect(), edge=rail.getBoundingClientRect(), inset=4;
  if(r.left<edge.left+inset) rail.scrollLeft+=r.left-edge.left-inset;
  else if(r.right>edge.right-inset) rail.scrollLeft+=r.right-edge.right+inset;
}
