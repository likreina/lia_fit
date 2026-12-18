// The same report may coexist in Programs, Progress and the Journal.
import {esc} from '../core.js';
import {getLang,tr} from '../i18n.js';

const closeHistory={ru:'Скрыть историю вариантов',en:'Hide variation history',de:'Variantenverlauf ausblenden'};

export function reportHistoryId(scope,program,index) {
  const key=Array.from(String(program),c=>c.codePointAt(0).toString(36)).join('-');
  return `ux10-history-${scope}-${key}-${index}`;
}

export function reportHistoryAction(id,sessions=false) {
  return `<span class="pgvh-action" id="${id}-action">
    <span class="pgvh-show">${esc(tr(sessions?'История тренировок':'История вариантов'))}</span>
    <span class="pgvh-hide">${esc(sessions?tr('Скрыть историю тренировок'):(closeHistory[getLang()]||closeHistory.en))}</span>
    <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="m5 8 5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
  </span>`;
}
