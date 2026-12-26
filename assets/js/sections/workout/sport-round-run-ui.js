// Round runner. The device copy keeps the timer between reloads; the diary copy (SP-08, round-run)
// syncs the marks between devices. The further state wins, so a replay never doubles a round.
import {esc} from '../../core.js';
import {tr,t} from '../../i18n.js';
import {mmss} from '../../session.js';
import {elapsedRound,observedRoundReview,initialRoundRun,readRoundRun,roundAt,roundRunOp,roundRunStep,stepRoundRun,totalRounds,validRoundRun} from '../../sport-round-run.js';

export function openSportRoundRun(root,C,entry,close) {
  const rows=entry.plan.rows, goal=totalRounds(rows), key='lia_sport_round_'+entry.id;
  let state=initialRoundRun(), timer, local=true, comparing=false;
  try {
    const saved=JSON.parse(localStorage.getItem(key)||'null');
    if (saved?.rev===entry.rev && (saved.v===undefined||saved.v===1) && validRoundRun(rows,saved.run)) state=saved.run;
  } catch { local=false; }
  const synced=readRoundRun(C.PR(),entry);
  if (synced && roundRunStep(synced)>roundRunStep(state)) state=synced;
  function store(reset=false,prior=null) {
    try {localStorage.setItem(key,JSON.stringify({v:1,rev:entry.rev,run:state}));local=true;}
    catch {local=false;}
    if (C.canWrite()) C.change(roundRunOp(entry,state,prior,reset));
  }
  function draw(action) {
    clearInterval(timer);
    const {phase}=state, current=roundAt(rows,state.index);
    const step=phase==='done'?null:current.row;
    const secs=step?phase==='rest'?step.rest:step.work:0;
    const button=(key,label,style='ghost')=>`<button type="button" class="${style}" data-act="${key}">${esc(tr(label))}</button>`;
    const observed=observedRoundReview(rows,state);
    const count=state.full+state.partial+state.skipped;
    const amount=n=>n===undefined?'—':String(n);
    const comparison=!comparing?'':`<section aria-label="${esc(tr('План и факт'))}"><p class="note">${esc(tr('Время раундов доступно на устройстве, где их отмечали.'))}</p>
      ${count>observed.length?`<p class="note">${esc(tr('Для старых отметок время отдельных раундов недоступно.'))}</p>`:''}
      ${observed.length?`<div style="overflow:auto"><table data-round-observed><thead><tr>${['Движение','Номер повтора','План, с','Факт, с','Отдых по плану, с','Отдых между раундами, с','Статус'].map(x=>`<th scope="col">${esc(tr(x))}</th>`).join('')}</tr></thead><tbody>${observed.map(({fact,row})=>`<tr>
        <th scope="row">${esc(row.label||t('Раунд {0}',rows.indexOf(row)+1))}</th><td>${fact.occurrence}</td>
        <td>${row.work}</td><td>${amount(fact.work)}</td><td>${amount(row.rest)}</td><td>${amount(fact.rest)}</td>
        <td>${esc(tr({full:'Выполнено',partial:'Частично',skipped:'Пропущено'}[fact.status]))}</td></tr>`).join('')}</tbody></table></div>`:''}
    </section>`;
    C.setHTML(root,`<section class="pg-sport-form" aria-labelledby="pg_sport_round_title">
      <h3 id="pg_sport_round_title">${esc(tr('Раунды по плану'))}</h3><p translate="no">${esc(entry.title)}</p>
      <dl class="pgkpi">
        <div><dt>${esc(tr('Выполнено'))}</dt><dd>${state.full}</dd></div>
        <div><dt>${esc(tr('Частично'))}</dt><dd>${state.partial}</dd></div>
        <div><dt>${esc(tr('Пропущено'))}</dt><dd>${state.skipped}</dd></div>
      </dl>
      ${step?`<div class="pg-sport-row">
        <p aria-live="polite"><b>${esc(t('Раунд {0} из {1}',state.index+1,goal))} · ${esc(tr(phase==='work'?'Нагрузка':'Отдых'))}${step.label?` · <span translate="no">${esc(step.label)}</span>`:''}</b></p>
        <p class="pg-sport-clock"><span data-round-clock role="timer"></span> / ${mmss(secs)}</p>
        <div class="acts">
          ${phase==='rest'?button('advance','Следующий раунд','primary'):
            (state.started===null?button('start','Начать отсчёт','primary'):'')+
            button('full','Отметить выполненным','primary')+button('partial','Отметить частично')+button('skipped','Пропустить раунд')}
        </div>
      </div>`:`<p role="status">${esc(tr('Раунды закончились'))}</p>`}
      <p class="note">${esc(tr('Отметки раундов не добавляют тренировку в журнал.'))}</p>
      ${!local?`<p class="flag" role="alert">${esc(tr('Отметка не сохранилась на устройстве. Проверь раунд и повтори.'))}</p>`:''}
      <div class="acts">${button('close','Закрыть')}${count?button('compare','План и факт'):''}${phase==='done'?button('restart','Начать заново'):''}</div>
      ${comparison}
    </section>`);
    const panel=root.firstElementChild;
    const update=()=>{
      if (!panel.isConnected) {clearInterval(timer);return;}
      const clk=panel.querySelector('[data-round-clock]');
      if (!clk) return;
      const seconds=elapsedRound(state,Date.now());
      clk.textContent=mmss(Math.min(seconds,secs));
      const full=panel.querySelector('[data-act=full]');
      if (full) full.disabled=seconds<secs;
    };
    update();if (state.started!==null && phase!=='done') timer=setInterval(update,200);
    panel.addEventListener('click',e=>{
      const a=e.target.closest('button')?.dataset.act;
      if (!a) return;
      if (a==='compare') {comparing=!comparing;draw(a);return;}
      if (a==='close') {clearInterval(timer);close();return;}
      const next=a==='restart'?initialRoundRun():stepRoundRun(rows,state,a,Date.now());
      if (next!==state) {state=next;store(a==='restart',readRoundRun(C.PR(),entry));draw(a);}
    });
    const focus=action==='compare'?'[data-act=compare]':action==='start'?'[data-act=partial]':phase==='rest'?'[data-act=advance]':'[data-act=start], [data-act=close]';
    panel.querySelector(focus)?.focus();
  }
  draw();
}
