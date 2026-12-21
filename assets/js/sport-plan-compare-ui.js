// Read-only comparison of an existing journal session, no second workout record.
import {dShort,esc} from './core.js';
import {locale,tr,t} from './i18n.js';
import {fromAct} from './session.js';
import {compareIntervalFacts,recordedIntervals,compareHoldFacts,recordedHolds} from './sport-plan-fact.js';
import {countFields,exportSportReview,printSportReview,reviewReport} from './sport-plan-report.js';

const num=v=>new Intl.NumberFormat(locale(),{maximumFractionDigits:3}).format(v);
const metricText=(x,sport,actual=false)=>[
  ...(['yoga','pilates'].includes(sport)&&x.label?[x.label]:[]),
  ...(x.m===undefined?[]:[t(sport==='swim'?'{0} м':'{0} км',num(x.m/(sport==='swim'?1:1000)))]),
  ...(x.s===undefined?[]:[t('{0} с',num(x.s))]),
  ...(actual && sport==='bike' && x.m>0 && x.s>0?[t('Факт: {0} км/ч',num(Math.round(x.m/x.s*36)/10))]:[]),
].join(' · ');
const isHold=entry=>entry.plan.rows[0]?.kind==='holds';
const rowTitle=(entry,i)=>isHold(entry)?entry.plan.rows[i]?.label:t('Отрезок {0}',i+1);
const rowField=entry=>isHold(entry)?tr('Движение'):tr('Отрезок по плану');
const optsFor=(entry,mode)=>`<option value="">${esc(tr('Не сопоставлять'))}</option>${mode==='match'? `<option value="extra">${esc(tr('Сверх плана'))}</option>` : ''}${entry.plan.rows.map((r,i)=>`<option value="${i}">${isHold(entry)?'':esc(rowTitle(entry,i))+' · '}${esc(metricText(r,entry.plan.sport))}${r.repeat>1?' × '+r.repeat:''}</option>`).join('')}`;
const occurrenceHTML=(name,min=1)=>`<label class="f"><span>${esc(tr('Номер повтора'))}</span><input type="number" name="${name}" value="1" min="${min}" max="1" required></label>`;

export function openSportPlanComparison(root,C,entry,close) {
  const readFacts=isHold(entry)?recordedHolds:recordedIntervals;
  const compare=isHold(entry)?compareHoldFacts:compareIntervalFacts;
  const acts=(C.PR().acts||[]).filter(a=>fromAct(a).sport===entry.plan.sport && readFacts(a).length)
    .sort((a,b)=>b.date.localeCompare(a.date));
  let actId='',skips=[],latest=null;
  const panel=()=>root.querySelector('#pg_sport_compare_form');
  function occurrences(select) {
    const input=select.closest('[data-sp-match], [data-sp-skip]').querySelector('[type=number]');
    const row=select.value!=='' && entry.plan.rows[Number(select.value)];
    input.max=String(row?.repeat??1);
    if (!input.checkValidity()) input.value='1';
    input.disabled=!row || Number(input.max)<=1;
    input.closest('label').hidden=input.disabled;
  }
  function summary() {
    const form=panel(), act=acts.find(a=>a.id===actId);
    if (!form || !act) return;
    const actuals=readFacts(act), configs=[...form.querySelectorAll('[data-sp-match]')];
    const selected=configs.flatMap((el,i)=>{
      const key=el.querySelector('select').value;
      if (key==='') return [];
      const row=entry.plan.rows[Number(key)];
      const occurrence=Number(el.querySelector('[type=number]').value||1);
      return key==='extra'?[actuals[i]]:row?[{...actuals[i],rowId:row.id,occurrence}]:[];
    });
    const review=compare(entry,{planId:entry.id,rev:entry.rev,sport:entry.plan.sport,intervals:[...selected,...skips]});
    const stats=form.querySelector('[data-sp-stats]');
    latest=null;
    if (!review) {stats.replaceChildren();return;}
    const {counts}=review;
    const selectedIds=new Set(selected.map(x=>x.id));
    const unassigned=actuals.filter(x=>!selectedIds.has(x.id));
    if (!counts.duplicate && !counts.invalid && (selected.length || skips.length))
      latest=reviewReport(entry,act,review,unassigned,metricText);
    C.setHTML(stats,`<dl class="pgkpi">${Object.entries(countFields).map(([key,label])=>`<div><dt>${esc(tr(label))}</dt><dd>${counts[key]}</dd></div>`).join('')}</dl>
      <p class="note">${esc(t('Без связи с планом: {0}',actuals.length-selected.length))}</p>
      ${counts.duplicate?`<p class="flag">${esc(tr('Несколько записей отнесены к одному повтору. В итогах он учтён только один раз.'))}</p>`:''}
      ${counts.invalid?`<p class="flag">${esc(tr('Проверь номер повтора.'))}</p>`:''}
      ${latest?`<div class="acts"><button type="button" class="ghost sm" data-sp-print>${esc(tr('PDF'))}</button><button type="button" class="ghost sm" data-sp-excel>Excel</button></div><p class="note flag" role="alert" data-sp-export-error></p>`:''}`);
  }
  function renderSkips() {
    C.setHTML(panel().querySelector('[data-sp-skips]'),skips.map((r,i)=>{
      const index=entry.plan.rows.findIndex(row=>row.id===r.rowId);
      return `<li><span>${esc(rowTitle(entry,index))} · ${esc(t('Повтор {0}',r.occurrence))}</span><button class="ghost sm" type="button" data-sp-unskip="${i}">${esc(tr('Вернуть'))}</button></li>`;
    }).join(''));
  }
  function renderAct(act) {
    const content=panel().querySelector('[data-sp-actuals]');
    skips=[];latest=null;
    if (!act) {content.replaceChildren();return;}
    C.setHTML(content,`<div data-sp-stats role="status"></div>
      ${readFacts(act).map((x,i)=>`<fieldset class="pg-sport-row" data-sp-match><legend>${esc(t('Запись {0}',i+1))} · ${esc(metricText(x,entry.plan.sport,true))}</legend>
        <div class="pg-sport-grid"><label class="f"><span>${esc(rowField(entry))}</span><select>${optsFor(entry,'match')}</select></label>${occurrenceHTML('occurrence')}</div></fieldset>`).join('')}
      <fieldset class="pg-sport-row" data-sp-skip><legend>${esc(tr('Отметить пропуск'))}</legend><div class="pg-sport-grid">
      <label class="f"><span>${esc(rowField(entry))}</span><select>${optsFor(entry,'skip')}</select></label>${occurrenceHTML('skipOccurrence')}</div>
      <div class="acts"><button type="button" class="ghost" data-sp-addskip>${esc(tr('Добавить пропуск'))}</button></div>
      <ul class="pg-sport-list" data-sp-skips></ul></fieldset>`);
    content.querySelectorAll('select').forEach(occurrences);
    summary();
  }
  C.setHTML(root,`<section id="pg_sport_compare_form" class="pg-sport-form" aria-labelledby="pg_sport_comparison_title">
    <h3 id="pg_sport_comparison_title">${esc(tr('План и факт'))}</h3>
    <p translate="no">${esc(entry.title)}</p>
    ${acts.length?`<p class="note">${esc(tr('Сверка не меняет записи в журнале.'))}</p>
      <label class="f"><span>${esc(tr('Тренировка из журнала'))}</span><select name="reviewAct"><option value="">${esc(tr('Выбрать тренировку'))}</option>
      ${acts.map(a=>`<option value="${esc(a.id)}">${esc(dShort(a.date))} · ${esc(metricText(readFacts(a)[0],entry.plan.sport))}</option>`).join('')}</select></label>`:
      `<p class="note">${esc(tr(isHold(entry)?'В журнале пока нет записей.':'В журнале пока нет тренировок с отрезками для этого вида спорта.'))}</p>`}
    <div data-sp-actuals></div><button type="button" class="ghost" data-sp-close-review>${esc(tr('Закрыть'))}</button>
  </section>`);
  const form=panel();
  form.addEventListener('change',e=>{
    if (e.target.name==='reviewAct') {
      actId=e.target.value;
      renderAct(acts.find(a=>a.id===actId));
    } else {
      if (e.target.matches('select')) occurrences(e.target);
      summary();
    }
  });
  form.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-sp-close-review')) {close();return;}
    if (button.hasAttribute('data-sp-print') && latest) {printSportReview(latest);return;}
    if (button.hasAttribute('data-sp-excel') && latest) {
      button.disabled=true;
      void exportSportReview(latest).catch(()=>{
        const error=form.querySelector('[data-sp-export-error]');
        if (error) error.textContent=tr('Отчёт не скачан. Повтори попытку.');
      }).finally(()=>{button.disabled=false;});
      return;
    }
    if (button.hasAttribute('data-sp-addskip')) {
      const picker=button.closest('[data-sp-skip]');
      const k=picker.querySelector('select').value,n=picker.querySelector('[type=number]');
      if (k==='' || !n.reportValidity()) return;
      const row=entry.plan.rows[Number(k)], occurrence=Number(n.value||1);
      if (!row || skips.some(r=>r.rowId===row.id && r.occurrence===occurrence)) return;
      skips.push({id:`skip:${k}:${occurrence}`,rowId:row.id,occurrence,status:'skipped'});
    } else if (button.hasAttribute('data-sp-unskip')) skips.splice(Number(button.dataset.spUnskip),1);
    else return;
    renderSkips();summary();
  });
  form.querySelector('[name=reviewAct], [data-sp-close-review]')?.focus();
}
