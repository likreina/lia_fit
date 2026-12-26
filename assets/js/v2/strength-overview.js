// Prototype 05, Strength list. Present the existing grouping and comparison;
// work-set facts are not a source of new estimates or comparison keys.
import {badge,esc,fmt,gymName,lastTxt} from '../core.js';
import {condText} from '../exercises.js';
import {tr,t} from '../i18n.js';

export function strengthComparisonHTML(items) {
  const label=x=>x.kind==='max'?'≈1ПМ':x.kind==='work'?t('Рабочий вес · {0} повт.',x.reps):
    x.kind==='set'?t('Вес в подходе · {0} повт.',x.reps):tr('Тоннаж');
  return `<div class="insight ux-strength-comparison"><dl>${items.map(x=>{
    const pct=Math.round(Math.abs(x.pct)*100), sign=pct===0?'':x.pct>0?'+':'−', cls=pct===0?'':x.pct>0?'up':'down';
    const value=w=>fmt(Math.round(w*10)/10);
    return `<div data-metric="${x.kind}"><dt>${esc(label(x))}</dt><dd><span>${esc(t('{0} → {1} кг',value(x.from),value(x.to)))}</span><b class="${cls}">${sign}${pct} %</b></dd></div>`;
  }).join('')}</dl></div>`;
}

export function strengthOverviewRow(group,{latest,change,selected,inProgram}){
  const kind=latest.asW?'Помощь':latest.amb?'Записанный вес':latest.w>0?'Рабочий вес':'Последняя запись';
  const conditions=condText(latest).split(/, (?!одной (?:ногой|рукой)|узко)/).filter(Boolean).map(tr);
  if(latest.amb)conditions.push(tr('Не указано число гантелей'));
  if(latest.ck.includes('|g:')&&latest.gym)conditions.push(gymName(latest.gym));
  return `<button type="button" class="ex ux-strength-row${inProgram?' inprog':''}" data-k="${esc(group.key)}" aria-current="${selected}">
    <span class="nm">${esc(group.ex)}</span>
    <span class="mt ux-strength-meta">
      ${conditions.length?`<span class="ux-strength-conditions">${conditions.map(esc).join(' · ')}</span>`:''}
      <span class="ux-strength-fact"><span>${esc(tr(kind))}</span> · ${esc(lastTxt(latest))}</span>
      ${change==null?`<small class="ux-strength-status">${esc(tr('Нет сопоставимых результатов'))}</small>`:''}
    </span>
    <span class="bd ux-strength-delta">${badge(change)}
      ${change==null?'':`<small class="sr">${esc(tr('Изменение за период'))}</small>`}
    </span>
  </button>`;
}

export function strengthOverviewEmpty({hasHistory,onlyProgram}){
  const title=hasHistory?onlyProgram?'Упражнения программы пока не делались':'Ничего не нашлось':'Силовых тренировок пока нет';
  return `<div class="empty ux-strength-empty${hasHistory?'':' is-new'}">${hasHistory?`<strong>${esc(tr(title))}</strong>`:`<h3>${esc(tr(title))}</h3><p>${esc(tr('Рабочие веса, расчётная сила и рекорды появятся после записей с подходами.'))}</p>`}</div>`;
}

const sortLabels={
  growth:'По росту силы', latest:'По последней тренировке',
  alpha:'По алфавиту', count:'По числу тренировок',
};

export function sortStrengthGroups(groups,periodGroups,mode){
  if(mode==='alpha')return groups;
  const value=group=>{
    const period=periodGroups.get(group.key);
    if(!period)return null;
    if(mode==='growth')return period.chg;
    if(mode==='latest')return period.rows.at(-1)?.date??null;
    if(mode==='count')return new Set(period.rows.map(row=>row.wid)).size;
    return null;
  };
  return groups.map((group,index)=>({group,index,rank:value(group)})).sort((a,b)=>{
    if(a.rank===b.rank)return a.index-b.index;
    if(a.rank==null)return 1;
    if(b.rank==null)return -1;
    return a.rank>b.rank?-1:1;
  }).map(({group})=>group);
}

// Selecting a condition redraws its controls with the new pressed state.
function keepConditionFocus(root){
  root.addEventListener('click',event=>{
    const button=event.target.closest('button[data-ser]');
    if(!button||document.activeElement!==button)return;
    const condition=button.dataset.ser;
    requestAnimationFrame(()=>{
      if(root.hidden||button.isConnected||document.activeElement!==document.body)return;
      const current=[...root.querySelectorAll('#detail button[data-ser][aria-pressed="true"]')]
        .find(candidate=>candidate.dataset.ser===condition);
      current?.focus({preventScroll:true});
    });
  },{capture:true});
}

export function initStrengthSort(root,onChange){
  keepConditionFocus(root);
  const box=root.querySelector('#strengthSortControl');
  const canDialog=typeof HTMLDialogElement!=='undefined'&&typeof HTMLDialogElement.prototype.showModal==='function';
  const opener=()=>box.querySelector('button');
  let mode='growth';
  let dialog,backdropDown=false;
  function refresh(){
    const label=tr('Сортировка упражнений');
    if(canDialog){
      const trigger=opener();
      trigger.textContent=tr(sortLabels[mode]);
      trigger.setAttribute('aria-label',label+': '+trigger.textContent);
    }else{
      const select=box.querySelector('select');
      select.setAttribute('aria-label',label);
      for(const option of select.options)option.textContent=tr(sortLabels[option.value]);
    }
  }
  function choose(key){
    if(!Object.hasOwn(sortLabels,key)||key===mode)return;
    mode=key;refresh();onChange();
  }
  if(canDialog){
    box.innerHTML='<button type="button" class="chip" aria-haspopup="dialog" aria-controls="strengthSortSheet" aria-expanded="false"></button>';
    dialog=document.createElement('dialog');
    dialog.id='strengthSortSheet';
    dialog.className='ds ux-strength-sort-sheet';
    dialog.setAttribute('aria-labelledby','strengthSortHeading');
    dialog.innerHTML='<div class="ux-strength-sort-content"><div class="ux-strength-sort-head"><h2 id="strengthSortHeading"></h2><button type="button" class="ghost" data-sort-cancel>×</button></div><div class="ux-strength-sort-options"></div></div>';
    document.body.append(dialog);
    const options=dialog.querySelector('.ux-strength-sort-options'), cancel=dialog.querySelector('[data-sort-cancel]');
    function dismiss(key,restore=true){
      if(!dialog.open)return;
      dialog.close();opener().setAttribute('aria-expanded','false');
      if(key)choose(key);
      if(restore)opener().focus({preventScroll:true});
    }
    opener().addEventListener('click',()=>{
      if(dialog.open)return;
      dialog.querySelector('h2').textContent=tr('Сортировка упражнений');
      cancel.setAttribute('aria-label',tr('Отмена'));
      options.innerHTML=Object.entries(sortLabels).map(([key,label])=>`<button type="button" data-strength-sort="${key}" aria-pressed="${key===mode}">${esc(tr(label))}</button>`).join('');
      backdropDown=false;
      dialog.showModal();
      opener().setAttribute('aria-expanded','true');
      options.querySelector('[aria-pressed=true]').focus();
    });
    cancel.addEventListener('click',()=>dismiss());
    options.addEventListener('click',event=>dismiss(event.target.closest('button')?.dataset.strengthSort));
    dialog.addEventListener('cancel',event=>{event.preventDefault();dismiss()});
    dialog.addEventListener('pointerdown',event=>{backdropDown=event.target===dialog});
    dialog.addEventListener('click',event=>{if(backdropDown&&event.target===dialog)dismiss();backdropDown=false});
    dialog.addEventListener('keydown',event=>{
      if(event.key!=='Tab')return;
      if(event.shiftKey&&document.activeElement===cancel){event.preventDefault();options.lastElementChild.focus()}
      else if(!event.shiftKey&&document.activeElement===options.lastElementChild){event.preventDefault();cancel.focus()}
    });
    window.addEventListener('hashchange',()=>dismiss(null,false));
  }else{
    box.innerHTML='<select>'+Object.keys(sortLabels).map(key=>`<option value="${key}"></option>`).join('')+'</select>';
    box.querySelector('select').addEventListener('change',event=>choose(event.target.value));
  }
  refresh();
  return {get mode(){return mode},refresh};
}
