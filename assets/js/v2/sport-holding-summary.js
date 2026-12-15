import {esc} from '../core.js';
import {t} from '../i18n.js';
import {METRICS} from '../session.js';

// Archive 05 shows recorded session time and holding time as separate facts.
export function holdingSummaryHTML(sport,count,time,hold){
  const value=(label,fact,unit='')=>`<div><dt>${esc(t(label))}</dt><dd>${fact==null?
    '<span class="ux-distance-value" aria-hidden="true">—</span><span class="sr">'+esc(t('Пока нет данных'))+'</span>':
    '<span class="ux-distance-value">'+esc(fact)+'</span>'+(unit?' <span class="ux-distance-unit">'+esc(t(unit))+'</span>':'')}</dd></div>`;
  return `<dl class="ux-distance-summary ux-holding-summary ux-${sport}-summary">${value(METRICS.n,count)}${value(METRICS.time,time)}${value('В удержании',hold,'сумма')}</dl>`;
}
