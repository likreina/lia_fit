// Archive 04: mark the changed field and show the old and new values beside it.
import {num,wtOf} from '../core.js';
import {locale,tr} from '../i18n.js';

export function inspectWorkoutRowEdit(item,raw){
  const delta={};
  const invalid=(field,message)=>({field,message});
  if('n' in raw&&raw.n.trim()!==item.n)delta.n=raw.n.trim();
  if('w' in raw){
    const input=raw.w.trim(),w=num(input);
    if(input&&w==null)return invalid('.fw',tr('Проверь вес'));
    if(w!==item.w)delta.w=w;
  }
  if('r' in raw){
    const r=Math.round(num(raw.r.trim())??0);
    if(r<=0)return invalid('.fr',tr('Проверь поля:')+' '+tr('Повторы'));
    if(r!==item.r)delta.r=r;
  }
  // When individual sets are the source of facts, scalar weight/reps cannot replace them.
  if(('w' in delta||'r' in delta)&&item.sets!=null&&(!Array.isArray(item.sets)||item.sets.length>0))
    return invalid('w' in delta?'.fw':'.fr',tr('Вес и повторы здесь нельзя изменить: у упражнения сохранены отдельные подходы.'));
  if('w' in delta&&wtOf(item)!==wtOf({...item,w:delta.w}))
    return invalid('.fw',tr('Вес здесь нельзя изменить: в старой записи не указан способ его учёта.'));
  return {delta};
}

function displayValue(value,kind){
  if(value==null||value==='')return '—';
  if(kind==='date'){
    const time=new Date(String(value)+'T00:00:00Z');
    if(!Number.isNaN(time.valueOf()))return new Intl.DateTimeFormat(locale(),{dateStyle:'medium',timeZone:'UTC'}).format(time);
  }
  if(kind==='weight'&&Number.isFinite(value))
    return new Intl.NumberFormat(locale(),{style:'unit',unit:'kilogram',unitDisplay:'short',maximumFractionDigits:20,useGrouping:false}).format(value);
  return String(value);
}

export function watchWorkoutEditDiff(overlay,changes){
  const nodes=new Map();
  let sequence=0;
  const described=input=>(input.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean);
  function update(){
    const diffs=overlay.classList.contains('on')&&!overlay.classList.contains('out')?changes():[];
    const current=new Set(diffs.map(({input})=>input));
    for(const [input,joined] of nodes){
      if(current.has(input))continue;
      const ids=described(input).filter(id=>id!==joined.id);
      if(ids.length)input.setAttribute('aria-describedby',ids.join(' '));
      else input.removeAttribute('aria-describedby');
      joined.parentElement?.removeAttribute('data-workout-diff');
      joined.remove();
      nodes.delete(input);
    }
    for(const {input,kind,before,after} of diffs){
      let joined=nodes.get(input);
      if(!joined){
        const field=input.closest('.f');
        if(!field)continue;
        joined=document.createElement('span');
        joined.id='workout-edit-diff-'+(++sequence);
        joined.className='workout-edit-diff';
        joined.dataset.kind=kind;
        joined.setAttribute('translate','no');
        // Do not append the inserted text to the wrapping label's accessible name.
        // Referencing this id directly still exposes the before/after description.
        joined.setAttribute('aria-hidden','true');
        const old=document.createElement('span'), removed=document.createElement('s');
        old.append(tr('Было')+': ',removed);
        const arrow=document.createElement('span');
        arrow.className='workout-edit-diff-arrow';
        arrow.textContent=' → ';
        const next=document.createElement('span'), added=document.createElement('strong');
        next.append(tr('Стало')+': ',added);
        joined.append(old,arrow,next);
        field.setAttribute('data-workout-diff','');
        field.append(joined);
        input.setAttribute('aria-describedby',[...described(input),joined.id].join(' '));
        nodes.set(input,joined);
      }
      const values=[[joined.querySelector('s'),displayValue(before,kind)],[joined.querySelector('strong'),displayValue(after,kind)]];
      for(const [node,value] of values)if(node.textContent!==value)node.textContent=value;
    }
  }
  const form=overlay.querySelector('#form');
  for(const type of ['input','change','click'])form.addEventListener(type,update);
  const observer=new MutationObserver(update);
  observer.observe(form.querySelector('#rows'),{childList:true});
  observer.observe(overlay,{attributes:true,attributeFilter:['class']});
}
