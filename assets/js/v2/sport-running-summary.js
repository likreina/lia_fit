import {esc} from '../core.js';
import {t,tr} from '../i18n.js';
import {fmtDist,METRICS,mmss,paceUnit} from '../session.js';

// Archive 05, sport('run'): a presentation-only strip for an existing period's sportStats.
export function runningSummaryHTML(stats,duration){
  const value=(key,fact,unit='')=>`<div><dt>${esc(t(METRICS[key]))}</dt><dd>${fact==null?
    `<span class="ux-run-summary-value" aria-hidden="true">—</span><span class="sr">${esc(t('Пока нет данных'))}</span>`:
    `<span class="ux-run-summary-value">${esc(fact)}</span>${unit?
      ` <span class="ux-run-summary-unit">${esc(unit)}</span>` : ''}`}</dd></div>`;
  const dist=stats.m>0?tr(fmtDist(stats.m,'run')):null;
  const pace=stats.bestPace>0?mmss(stats.bestPace):null;
  return `<dl class="ux-run-summary">${value('n',stats.n)}${value('dist',dist)}${value('pace',pace,pace==null?'':t(paceUnit('run').trim()))}</dl>${
    duration?`<dl class="ux-run-summary-time"><dt>${esc(t(METRICS.time))}</dt><dd>${esc(duration)}</dd></dl>`:''}`;
}
