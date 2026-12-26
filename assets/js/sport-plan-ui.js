// Manual prescription editor for cardio intervals, circuit rounds and timed holds.
import {esc} from './core.js';
import {locale,tr,t} from './i18n.js';
import {parseSportImport} from './sport-plan-import.js';
import {readProgramFile} from './readers.js';
import {openSportPlanComparison} from './sport-plan-compare-ui.js';
import {openSportRoundRun} from './sections/workout/sport-round-run-ui.js';
import {SPORTS} from './session.js';
import {MAX_SPORT_PLANS,intervalPlanTotals,sportPlanContract,validateSportPlan,validSavedSportPlan} from './sport-plan.js';

const pilot = SPORTS.filter(s => ['run','walk','swim','bike','yoga','pilates','hiit','crossfit','combat'].includes(s.id));
const sportName=id=>pilot.find(s=>s.id===id)?.n || '';
const uid=()=>crypto.randomUUID();
const firstKind=sport=>sportPlanContract(sport)?.rows[0];
const intervalPlan=plan=>plan.rows.every(r=>r.kind==='intervals');
const roundPlan=plan=>plan.rows.every(r=>r.kind==='rounds');
const defaultRow=sport=>{
  const kind=firstKind(sport);
  return {id:uid(),kind,rest:0,...(kind==='holds'?{}:{repeat:1})};
};
const ROW_COPY={
  intervals:{legend:'Отрезок {0}',add:'Добавить отрезок',remove:'Убрать отрезок'},
  rounds:{legend:'Раунд {0}',add:'Добавить раунд',remove:'Убрать раунд'},
  holds:{legend:'Удержание {0}',add:'Добавить удержание',remove:'Убрать удержание'},
};
const rawNumber=(el,scale=1)=>el.value === '' ? undefined : el.valueAsNumber * scale;
const field=(name,label,value,{min=0,max=86400,step=1}={}) =>
  `<label class="f"><span>${esc(tr(label))}</span><input type="number" name="${name}" value="${esc(value??'')}" min="${min}" max="${max}" step="${step}"></label>`;
const distance = (r,sport)=>r.m===undefined?undefined:r.m/(sport==='swim'?1:1000);
const textField=(name,label,value)=>`<label class="f"><span>${esc(tr(label))}</span><input type="text" name="${name}" value="${esc(value??'')}" maxlength="120"></label>`;
function rowHTML(r,i,sport,total) {
  const swim=sport==='swim',copy=ROW_COPY[r.kind];
  const fields=r.kind==='intervals'?
    field('distance',swim?'Дистанция, м':'Дистанция, км',distance(r,sport),{min:swim?1:0.001,max:swim?1e6:1000,step:swim?1:0.001})+
    field('time','Нагрузка, с',r.s,{min:1}): r.kind==='holds'?
    textField('label','Название движения',r.label)+field('time','Удержание, с',r.s,{min:1}):
    textField('label','Тип работы',r.label)+field('work','Нагрузка, с',r.work,{min:1});
  return `<fieldset data-row-id="${esc(r.id)}" class="pg-sport-row"><legend>${esc(t(copy.legend,i+1))}</legend>
    <div class="pg-sport-grid">${fields}${field('rest','Отдых, с',r.rest)}${r.kind==='holds'?'':field('repeat','Повторы',r.repeat,{min:1,max:100})}</div>
    ${total>1?`<div class="acts">${r.kind==='intervals'?'':`<button type="button" class="ghost sm" aria-label="${esc(tr('Выше'))}" data-sp-move="-1"${i===0?' disabled':''}>↑</button><button type="button" class="ghost sm" aria-label="${esc(tr('Ниже'))}" data-sp-move="1"${i===total-1?' disabled':''}>↓</button>`}<button type="button" class="ghost sm" data-sp-remove>${esc(tr(copy.remove))}</button></div>`:''}
  </fieldset>`;
}

function planMeta(plan) {
  const totals=intervalPlanTotals(plan), n=new Intl.NumberFormat(locale(),{maximumFractionDigits:3});
  if (!totals) return tr(sportName(plan.sport));
  const swim=plan.sport==='swim';
  const parts=[tr(sportName(plan.sport))];
  if (totals.distanceCount===totals.n) parts.push(t(swim?'{0} м по плану':'{0} км по плану',n.format(totals.m/(swim?1:1000))));
  return parts.join(' · ');
}

export function initSportPlanEditor(root,C) {
  let draft=null, previousList, previousCan, changed=true, importSeq=0;
  const saved=() => (C.PR().sportPlans || []).filter(x=>validSavedSportPlan(x) && sportName(x.plan.sport));
  function read(form) {
    const sport=draft.plan.sport;
    const oldRows=new Map(draft.plan.rows.map(r=>[r.id,r]));
    return {title:form.elements.title.value.trim(),plan:{...draft.plan,v:1,sport,
      ...(sportPlanContract(sport).pool?{poolM:rawNumber(form.elements.pool)}:{}),
      rows:[...form.querySelectorAll('[data-row-id]')].map(el=>{
        const val=(key,scale)=>rawNumber(el.querySelector(`[name="${key}"]`),scale);
        const row={...oldRows.get(el.dataset.rowId),id:el.dataset.rowId};
        const rest=val('rest');
        let payload;
        if (row.kind==='intervals') {
          const m=val('distance',sport==='swim'?1:1000);
          payload={m:m===undefined?m:Math.round(m),s:val('time'),repeat:val('repeat'),rest};
        } else {
          const label=el.querySelector('[name="label"]').value.trim()||undefined;
          payload=row.kind==='holds'?{s:val('time'),rest,label}:{work:val('work'),rest,label,repeat:val('repeat')};
        }
        for (const [key,value] of Object.entries(payload)) {
          if (value===undefined) delete row[key];
          else row[key]=value;
        }
        return row;
      })}};
  }
  function draw() {
    const open=!!root.querySelector('details')?.open || !!draft;
    const list=saved(), can=C.canWrite();
    previousList=C.PR().sportPlans; previousCan=can; changed=false;
    C.setHTML(root,`<details class="panel pg-sport-panel"${open?' open':''}>
      <summary>${esc(tr('Планы по видам спорта'))}</summary>
      ${list.length?`<ul class="pg-sport-list">${list.map(p=>`<li><span><b translate="no">${esc(p.title)}</b><small class="note">${esc(planMeta(p.plan))}</small></span><div class="acts"><button type="button" class="ghost sm" data-sp-open="${esc(p.id)}">${esc(tr(can?'Изменить':'Открыть'))}</button>${draft||!(intervalPlan(p.plan)||p.plan.rows.every(r=>r.kind==='holds'))?'':`<button type="button" class="ghost sm" data-sp-compare="${esc(p.id)}">${esc(tr('Сверить с журналом'))}</button>`}${draft||!roundPlan(p.plan)?'':`<button type="button" class="ghost sm" data-sp-rounds="${esc(p.id)}">${esc(tr('Раунды по плану'))}</button>`}</div></li>`).join('')}</ul>`:''}
      ${can&&!draft&&(C.PR().sportPlans||[]).length<MAX_SPORT_PLANS?`<div class="acts pg-sport-actions">${pilot.map(s=>`<button type="button" class="ghost" data-sp-new="${s.id}">${esc(tr(s.n))}</button>`).join('')}</div>`:''}
      ${draft?`<form id="pg_sport_form" class="pg-sport-form">
        <h3>${esc(tr(sportName(draft.plan.sport)))}</h3>
        <fieldset class="pg-sport-fields"${can?'':' disabled'}>
          <label class="f"><span>${esc(tr('Название тренировки'))}</span><input name="title" required maxlength="120" value="${esc(draft.title)}"></label>
          ${draft.plan.sport==='swim'?field('pool','Длина бассейна, м',draft.plan.poolM,{min:1,max:200,step:0.5}):''}
          ${can?`<details class="pg-sport-import"><summary>${esc(tr('Добавить строки из файла'))}</summary>
            <label class="f"><span>${esc(tr('Файл или фото плана'))}</span><input type="file" data-sp-file accept=".pdf,.xlsx,.csv,.txt,.md,image/*"></label>
            <p class="note">${esc(tr('Укажи единицы измерения в отмеченных строках.'))}</p>
            <p class="note" role="status" data-sp-import-status></p></details>`:''}
          ${draft.plan.rows.map((r,i)=>rowHTML(r,i,draft.plan.sport,draft.plan.rows.length)).join('')}
          ${can?`<div class="acts">${draft.plan.rows.length<1000?`<button type="button" class="ghost" data-sp-add>${esc(tr(ROW_COPY[firstKind(draft.plan.sport)].add))}</button>`:''}<button class="primary" type="submit">${esc(tr('Сохранить'))}</button></div>`:''}
        </fieldset>
        <button type="button" class="ghost" data-sp-cancel>${esc(tr(can?'Отмена без сохранения':'Закрыть'))}</button>
        <p class="note flag" role="alert" data-sp-error></p>
      </form>`:''}
      <div data-sp-review></div>
    </details>`);
  }
  function focusRow(index) {
    root.querySelectorAll('[data-row-id]')[index]?.querySelector('input,button')?.focus();
  }
  root.addEventListener('change',async e=>{
    const input=e.target;
    if (!input.hasAttribute('data-sp-file') || !input.files?.[0] || !draft || !C.canWrite()) return;
    const file=input.files[0], id=draft.id, sport=draft.plan.sport, seq=++importSeq;
    const current=()=>draft?.id===id && importSeq===seq && C.canWrite();
    const status=msg=>{const target=root.querySelector('[data-sp-import-status]');if (current()&&target) target.textContent=tr(msg);};
    input.value='';
    status('Читаю файл плана…');
    try {
      const value=await readProgramFile(file,status);
      if (!current()) return;
      const imported=parseSportImport(sport,value);
      if (!imported) {status('Не удалось определить единицы. Проверь строки и повтори. План не изменён.');return;}
      const form=root.querySelector('#pg_sport_form'), state=read(form);
      const kept=state.plan.rows.filter(r=>['s','m','work','label'].some(k=>r[k]!==undefined) || r.rest>0 || r.repeat>1);
      if (kept.length+imported.length>1000) {status('В плане слишком много строк.');return;}
      draft={...draft,...state,plan:{...state.plan,rows:[...kept,...imported.map(r=>({...r,id:uid()}))]}};
      draw();
      root.querySelector('.pg-sport-import').open=true;
      status('Строки добавлены в черновик. Проверь единицы и сохрани план.');
      focusRow(kept.length);
    } catch (err) {
      status(err?.message==='ocr-offline'?'Офлайн-пакет распознавания не скачан.':'Файл прочитать не удалось. План не изменён.');
    }
  });
  root.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-sp-cancel')) {
      draft=null;draw();root.querySelector('[data-sp-open], [data-sp-new], summary')?.focus();return;
    }
    if (b.dataset.spCompare || b.dataset.spRounds) {
      const p=saved().find(x=>x.id===(b.dataset.spCompare||b.dataset.spRounds));
      const dest=root.querySelector('[data-sp-review]');
      if (!p || !dest || draft) return;
      const open=b.dataset.spCompare?openSportPlanComparison:openSportRoundRun;
      open(dest,C,p,()=>{dest.replaceChildren();b.focus();});
      return;
    }
    if (b.dataset.spOpen) {
      const p=saved().find(x=>x.id===b.dataset.spOpen);
      if (!p) return;
      draft=structuredClone(p);
      draw();root.querySelector('#pg_sport_form [name="title"]:not(:disabled), [data-sp-cancel]')?.focus();return;
    }
    if (!C.canWrite()) return;
    if (sportName(b.dataset.spNew)) {
      draft={id:uid(),rev:null,title:'',plan:{v:1,sport:b.dataset.spNew,rows:[defaultRow(b.dataset.spNew)]}};
      draw();root.querySelector('#pg_sport_form [name="title"]')?.focus();return;
    }
    if (!draft || (!b.hasAttribute('data-sp-add')&&!b.hasAttribute('data-sp-remove')&&!b.dataset.spMove)) return;
    const form=b.form;
    if (!form.reportValidity()) return;
    const value=read(form);
    let index=value.plan.rows.findIndex(r=>r.id===b.closest('[data-row-id]')?.dataset.rowId);
    if (b.hasAttribute('data-sp-add')) value.plan.rows.push(defaultRow(draft.plan.sport));
    else if (b.dataset.spMove && index>=0) {
      const other=index+Number(b.dataset.spMove);
      if (other<0 || other>=value.plan.rows.length) return;
      [value.plan.rows[index],value.plan.rows[other]]=[value.plan.rows[other],value.plan.rows[index]];
      index=other;
    } else if (index>=0 && value.plan.rows.length>1) value.plan.rows.splice(index,1);
    else return;
    draft={...draft,...value};
    draw();focusRow(index<0?value.plan.rows.length-1:Math.min(index,value.plan.rows.length-1));
  });
  root.addEventListener('submit',e=>{
    e.preventDefault();
    if (!draft || !C.canWrite()) return;
    const form=e.target,error=form.querySelector('[data-sp-error]');
    const value=read(form), issues=validateSportPlan(value.plan);
    if (!value.title || issues.length) {
      const invalid=value.plan.rows[Number(issues[0]?.slice(5))];
      error.textContent=tr(!value.title?'Введи название':invalid?.kind==='holds'?'Укажи название движения и время удержания.':
        invalid?.kind==='rounds'?'Укажи время нагрузки для каждого раунда.':'Укажи время нагрузки или дистанцию для каждого отрезка.');
      if (!value.title) form.elements.title.focus();
      else if (issues[0].startsWith('rows.')) focusRow(Number(issues[0].slice(5)));
      return;
    }
    if ((saved().find(x=>x.id===draft.id)?.rev??null)!==draft.rev) {
      error.textContent=tr('План изменился. Открой его заново перед сохранением.');
      return;
    }
    const entry={id:draft.id,rev:uid(),...value};
    // Optional fields are not persisted as undefined in the JSON payload.
    if (entry.plan.poolM===undefined) delete entry.plan.poolM;
    const old=draft;
    draft=null;
    if (!C.change({t:'sport-plan',entry,from:old.rev})) {draft=old;return;}
    draw();[...root.querySelectorAll('[data-sp-open]')].find(b=>b.dataset.spOpen===entry.id)?.focus();
    C.receipt('Сохранено');
  });
  return () => {
    if (changed || !draft && C.PR().sportPlans!==previousList || C.canWrite()!==previousCan) draw();
  };
}
