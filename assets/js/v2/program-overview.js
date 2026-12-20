import {planWeightText} from './plan-weight-copy.js';
import {isAssistW} from '../exercises.js';
// Read-only layout of the authoritative program queue. All operations stay in program-ui.
import {esc} from '../core.js';
import {catalogEntry} from '../exercises.js';
import {locale,t,tr} from '../i18n.js';
import {planAt} from '../program.js';

const strings={
  ru:{empty:'Программы пока нет',inactive:'Нет активной программы',ready:'Программа пройдена',
    describe:'Загрузи программу тренера из Excel, PDF, фото или текста. Перед сохранением ты сможешь проверить распознанный план.',
    programPart:'программы',week:n=>`Неделя ${n}`,count:(ex,sets)=>`Упражнений: ${ex}${sets==null?'':` · Подходов: ${sets}`}`,
    skipped:n=>`Пропущено: ${n}`,skippedNote:'Следующая тренировка остаётся в порядке программы.'},
  en:{empty:'No program yet',inactive:'No active program',ready:'Program completed',
    describe:'Import a coach’s program from Excel, PDF, a photo or text. You can review the plan before saving.',
    programPart:'of the program',week:n=>`Week ${n}`,count:(ex,sets)=>`Exercises: ${ex}${sets==null?'':` · Sets: ${sets}`}`,
    skipped:n=>`Skipped: ${n}`,skippedNote:'The next workout follows the program order.'},
  de:{empty:'Noch kein Programm',inactive:'Kein aktives Programm',ready:'Programm abgeschlossen',
    describe:'Importiere den Trainingsplan als Excel-Datei, PDF, Foto oder Text. Du kannst den Plan vor dem Speichern prüfen.',
    programPart:'des Programms',week:n=>`Woche ${n}`,count:(ex,sets)=>`Übungen: ${ex}${sets==null?'':` · Sätze: ${sets}`}`,
    skipped:n=>`Übersprungen: ${n}`,skippedNote:'Das nächste Training folgt der Reihenfolge des Programms.'},
};
const copy=()=>strings[locale()]||strings.en;
export const programOverviewPart=()=>copy().programPart;
const clip='<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M8 5H5v16h14V5h-3M9 4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3H9zM8 11h8m-8 4h8"/></svg>';
const literal=(v,tag='span')=>`<${tag} translate="no">${esc(v)}</${tag}>`;
const countOf=row=>Number.isInteger(row.s)&&row.s>0?row.s:null;

function layoutRows(day,slot,items,risk){
  const fmt=new Intl.NumberFormat(locale(),{maximumFractionDigits:8,useGrouping:false});
  const kg=w=>t('{0} кг',fmt.format(w));
  return (day.items||[]).map((it,i)=>{
    const matching=items[i], name=it.ex||it.src||'';
    const cell=it.plan?.length?planAt(it,slot.w):null;
    const sets=Array.isArray(cell?.sets)&&cell.sets.length&&cell.sets.every(x=>Number.isFinite(x?.w)&&Number.isFinite(x?.r))?cell.sets:null;
    const details=sets?sets.map(x=>`${kg(x.w)} × ${fmt.format(x.r)}`).join(' · '):cell?.raw||(cell?.s&&cell?.r?`${cell.s}×${cell.r}`:'');
    const load=(!sets&&Number.isFinite(it.w))?it.w:(!sets&&Number.isFinite(cell?.w)?cell.w:null);
    const advice=load==null&&!sets&&matching?.guide?matching.guide:null;
    const copy=advice?planWeightText(advice,matching.wt,isAssistW(matching),matching):'';
    const numeric=Number.isFinite(advice?.w);
    return {name,details:[details,load==null?'':kg(load)].filter(Boolean).join(' · '),
      hint:numeric?copy:'', guidance:numeric?'':copy,s:sets?.length||cell?.s,risk:risk(name)};
  });
}

export function programNextHTML({program,slot,progress,items,dayName,risk,actions}) {
  const c=copy();
  if(!slot)return `<section class="panel ds pgnext ux08-next" aria-labelledby="pgnh" data-queue-state="complete">
    <h3 id="pgnh">${esc(progress.skipped?c.ready:tr('Все тренировки программы сделаны'))}</h3>
    ${progress.skipped?`<p class="note">${esc(c.skipped(progress.skipped))}</p>`:''}
    <p>${esc(tr('Можно подвести итоги — в меню ⋯.'))}</p></section>`;
  const day=program.days[slot.d], title=day.name||tr(dayName(program,slot.d));
  const rows=layoutRows(day,slot,items,risk);
  const sets=rows.length&&rows.every(r=>countOf(r)!=null)?rows.reduce((n,r)=>n+countOf(r),0):null;
  return `<section class="panel ds pgnext ux08-next" aria-labelledby="pgnh" data-queue-state="next">
    <div class="ux08-day"><p class="ovpk">${esc(tr('Следующая'))} · ${esc(c.week(slot.w))}</p>
    <h3 id="pgnh" translate="no">${esc(title)}</h3><p class="note">${esc(c.count(rows.length,sets))}</p></div>
    ${progress.skipped?`<p class="ux08-skip-note"><b>${esc(c.skipped(progress.skipped))}</b> · ${esc(c.skippedNote)}</p>`:''}
    <ol class="pglist ux08-exercises">${rows.map(({name,details,hint,guidance,risk},i)=>`<li>
      <div class="ux08-ex-name"><span aria-hidden="true">${i+1}.</span> ${literal(catalogEntry(name)?tr(name):name,'strong')}${risk}</div>
      ${details?`<p class="ux08-assigned">${clip}<span>${esc(tr('Назначено'))}: <b>${esc(details)}</b></span></p>`:''}
      ${hint?`<p class="note ux08-load-hint">${esc(hint)}</p>`:guidance?`<p class="note ux08-load-reference" translate="no">${esc(guidance)}</p>`:''}
    </li>`).join('')}</ol>${actions?`<div class="ux08-actions">${actions}</div>`:''}</section>`;
}

export function programEmptyHTML({can,hasHistory}) {
  const c=copy();
  return `<section class="panel ds ux08-empty" aria-labelledby="ux08-empty-title" data-queue-state="empty">
    <div class="ux08-empty-icon">${clip}</div>
    <h3 id="ux08-empty-title">${esc(hasHistory?c.inactive:c.empty)}</h3>
    <p class="note">${esc(c.describe)}</p>${can?`<button type="button" class="primary" data-ux08-import aria-controls="pg_import">${esc(tr('Загрузить программу'))}</button>`:''}
  </section>`;
}

export function wireProgramOverview(body,importPanel) {
  body.addEventListener('click',event=>{
    if(!event.target.closest('[data-ux08-import]'))return;
    importPanel.open=true;
    importPanel.querySelector('#pg_lbl')?.focus();
  });
}
