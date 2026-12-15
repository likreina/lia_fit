import {esc} from '../core.js';
import {t,tr} from '../i18n.js';
import {fmtDist,METRICS,mmss,paceUnit} from '../session.js';

// Archive 05 distance card: formatting only, from the chosen period's existing sportStats.
export function distanceSummaryHTML(stats,duration,sport){
  const scope=sport==='swim'?'ux-swim-summary':'ux-run-summary';
  const value=(key,fact,unit='')=>`<div><dt>${esc(t(METRICS[key]))}</dt><dd>${fact==null?
    `<span class="ux-distance-value ${scope}-value" aria-hidden="true">—</span><span class="sr">${esc(t('Пока нет данных'))}</span>`:
    `<span class="ux-distance-value ${scope}-value">${esc(fact)}</span>${unit?
      ` <span class="ux-distance-unit ${scope}-unit">${esc(unit)}</span>` : ''}`}</dd></div>`;
  const dist=stats.m>0?tr(fmtDist(stats.m,sport)):null;
  const pace=stats.bestPace>0?mmss(stats.bestPace):null;
  return `<dl class="ux-distance-summary ${scope}">${value('n',stats.n)}${value('dist',dist)}${value('pace',pace,pace==null?'':t(paceUnit(sport).trim()))}</dl>${
    duration?`<dl class="ux-distance-time ${scope}-time"><dt>${esc(t(METRICS.time))}</dt><dd>${esc(duration)}</dd></dl>`:''}`;
}
