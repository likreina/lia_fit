// Archive 05: one period and one sport before the Overview summaries.
import {esc} from '../core.js';
import {sessionsOf, sportOf} from '../session.js';
import {tr} from '../i18n.js';

export function overviewSportOptions(workouts, activities, configured) {
  return [...new Set([...configured, ...sessionsOf(workouts, activities).map(s => s.sport)])];
}

export function overviewControls({period, from, to, today, sport, sports}) {
  const buttons = [[7, 'Неделя'], [30, 'Месяц'], ['custom', 'Свои даты']];
  return `<div class="pvo-toolbar" role="group" aria-label="${esc(tr('Фильтры общего прогресса'))}">
    <div class="pvo-periods" role="group" aria-label="${esc(tr('Период'))}">${buttons.map(([n,label])=>
    `<button type="button" class="chip" data-op="${n}" aria-pressed="${n===period}">${esc(tr(label))}</button>`).join('')}</div>
    ${sports.length>1?`<label class="pvo-sport"><span>${esc(tr('Вид спорта'))}</span><select id="overview-sport"><option value="all"${sport==='all'?' selected':''}>${esc(tr('Все виды'))}</option>${sports.map(id=>
    `<option value="${esc(id)}"${id===sport?' selected':''}>${esc(tr(sportOf(id).n))}</option>`).join('')}</select></label>`:''}
    ${period==='custom'?`<span class="pvo-dates"><input type="date" id="op_f" value="${esc(from)}" max="${esc(today)}" aria-label="${esc(tr('Начало периода'))}"><span aria-hidden="true">—</span><input type="date" id="op_t" value="${esc(to)}" max="${esc(today)}" aria-label="${esc(tr('Конец периода'))}"></span>`:''}
  </div>`;
}
