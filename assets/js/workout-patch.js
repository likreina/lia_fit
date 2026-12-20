import {num} from './core.js';
import {tr} from './i18n.js';

// Only at creation, before enqueueing. Never infer an existing row's identity from its position.
export const newWorkoutItem = fields => ({...fields, iid:crypto.randomUUID()});

// Only controls that differ from their initial display may update a stored value.
export function patchItem(item,delta){
  const next={...item,...delta};
  if('wt' in delta&&next.wt!=='arm')delete next.nd;
  if('mc' in delta&&!delta.mc)delete next.mc;
  return next;
}

export function replaceExercise(item,fields){
  const next={...fields};
  for(const k of ['id','iid','pi','src','was','wu'])if(Object.hasOwn(item,k))next[k]=item[k];
  if(item.pi!=null&&!next.was)next.was=item.ex;
  return next;
}

export function patchSets(item,sets){
  const next={...item,sets,s:sets.length};
  // Keep a scalar mirror in sync only when it represented the first set.
  for(const k of ['w','r'])if(k in item&&item[k]===item.sets[0][k])next[k]=sets[0][k];
  return next;
}

export function setEditor(row,item){
  if(!Array.isArray(item.sets)||!item.sets.length||item.sets.some(x=>!x||typeof x!=='object'))return null;
  const box=document.createElement('div'),entries=[];
  box.className='f wide wfull saved-sets';
  const button=(text,fn)=>{
    const b=document.createElement('button');
    b.type='button';b.textContent=tr(text);b.onclick=fn;return b;
  };
  const add=button('+ Подход',()=>{append();entries.at(-1).w.focus()});
  const heading=document.createElement('span');
  heading.textContent=tr('Подходы')+' · '+tr('Вес, кг')+' × '+tr('Повторы');
  box.append(heading,add);row.append(box);
  function append(original){
    const line=document.createElement('div');
    const control=(k,label)=>{
      const input=document.createElement('input');
      input.inputMode=k==='w'?'decimal':'numeric';input.autocomplete='off';
      input.placeholder=tr(label);input.setAttribute('aria-label',tr(label));
      input.className='set-'+k;input.defaultValue=original?.[k]??'';
      line.append(input);return input;
    };
    const entry={original,w:control('w','Вес, кг'),r:control('r','Повторы')};
    // Allocate once per insertion, even if validation or a failed save causes another read.
    if(!original){
      entry.ids={};
      if(item.sets.some(x=>'id' in x))entry.ids.id=crypto.randomUUID();
      if(!entry.ids.id||item.sets.some(x=>'sid' in x))entry.ids.sid=crypto.randomUUID();
    }
    const remove=button('− Подход',()=>{
      if(entries.length===1)return;
      entries.splice(entries.indexOf(entry),1);line.remove();add.focus();refresh();
    });
    entry.remove=remove;line.append(remove);entries.push(entry);box.insertBefore(line,add);refresh();
  }
  function refresh(){entries.forEach(({remove},i)=>{
    const entry=entries[i];
    for(const [field,key] of [[entry.w,'Вес, кг'],[entry.r,'Повторы']])
      field.setAttribute('aria-label',tr('Подход')+' '+(i+1)+' · '+tr(key));
    remove.disabled=entries.length===1;remove.setAttribute('aria-label',tr('Удалить')+' · '+tr('Подход')+' '+(i+1));
  })}
  item.sets.forEach(append);
  return {box,dirty:()=>entries.length!==item.sets.length||entries.some(({original,w,r},i)=>
    original!==item.sets[i]||w.value!==w.defaultValue||r.value!==r.defaultValue),
  read(){
    const sets=[];
    for(const {original,ids,w,r} of entries){
      const set=original?{...original}:{};
      for(const [k,input] of Object.entries({w,r})){
        if(original&&input.value===input.defaultValue)continue;
        const raw=input.value.trim(),value=num(raw);
        if((raw&&(!/^\d+(?:[.,]\d+)?$/.test(raw)||!Number.isFinite(value)))||
            (k==='r'&&(!Number.isInteger(value)||value<=0))){
          input.focus();return null;
        }
        set[k]=value;
      }
      if(ids)Object.assign(set,ids);
      sets.push(set);
    }
    return sets;
  }};
}
