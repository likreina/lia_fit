import {dShort, gymName, ndAmb, recsOf, fmt, raz, workoutFacts, wTxt, wtOf} from '../../core.js';
import {compKey, isAssistW, resolve, sameExerciseName} from '../../exercises.js';
import {recView} from '../../engine-view.js';
import {t, tr} from '../../i18n.js';

const working=fact=>!fact.wu&&fact.k!=='w'&&Number(fact.r)>0;

/** Filter expanded working sets before comparing; one stored row may mix setups. */
export function manualHistory(workouts,entry,{gym='',date='',editId=null}={}){
  if(!entry?.ex||!gym||!date||ndAmb({...entry,w:1,sets:undefined}))return null;
  const resolved=resolve(entry);
  if(!resolved.known||resolved.vid==='any')return null;
  const key=compKey(entry,gym),matches=[],adviceRows=[];
  let mixed=false;
  for(const w of workouts){
    if(w.arch||w.id===editId||!w.date||w.date>=date||String(w.gym||'').trim()!==gym)continue;
    const facts=[];
    (w.items||[]).forEach((item,ii)=>{
      if(!sameExerciseName(item.ex,entry.ex))return;
      const all=workoutFacts(item).filter(working);
      const comparable=all.filter(f=>!ndAmb(f)&&compKey(f,gym)===key);
      if(!comparable.length)return;
      facts.push(...comparable);
      if(comparable.length===all.length)adviceRows.push({wid:w.id,ii});
      else mixed=true; // recView would re-expand all sets in this stored row.
    });
    if(facts.length) matches.push({w,facts});
  }
  if(!matches.length)return null;
  matches.sort((a,b)=>a.w.date.localeCompare(b.w.date)||String(a.w.id).localeCompare(String(b.w.id)));
  return {last:matches.at(-1),facts:matches.flatMap(x=>x.facts.map(f=>({...f,date:x.w.date}))),adviceRows:mixed?[]:adviceRows};
}

/** Only copy a uniform set prescription with the same entered-weight meaning. */
export function manualAutofill(history,entry){
  if(!history)return null;
  const {w,facts}=history.last;
  const all=(w.items||[]).filter(item=>sameExerciseName(item.ex,entry.ex)).flatMap(workoutFacts).filter(working);
  if(all.length!==facts.length)return null;
  const {w:weight,r}=facts[0];
  if(!Number.isFinite(weight)||weight<0||!Number.isInteger(r)||r<=0)return null;
  let s=0;
  for(const f of facts){
    if(f.w!==weight||f.r!==r||wtOf(f)!==wtOf(entry)||!Number.isInteger(+f.s)||+f.s<=0)return null;
    s+=+f.s;
  }
  return {w:weight,s,r};
}

function lastSetList(facts,entry){
  const groups=[],assist=isAssistW(entry);
  for(const fact of facts){
    const raw=wTxt(fact), weight=raw&&assist?tr('Помощь')+': '+raw:raw;
    const label=[weight,String(fact.r)+' '+tr('повт.')].filter(Boolean).join(' × ');
    const n=Number.isInteger(+fact.s)&&+fact.s>0?+fact.s:1,prev=groups.at(-1);
    if(prev?.label===label)prev.n+=n;else groups.push({label,n});
  }
  return groups.map(x=>x.n>1?`${x.n}× (${x.label})`:x.label).join(' · ');
}

export function manualHistoryHint(workouts,entry,context,stepOf){
  const h=manualHistory(workouts,entry,context);
  if(!h)return '';
  const last=h.last.w,place=gymName(last.gym);
  const record=isAssistW(entry)?'':recsOf(h.facts).map(r=>`${r.r} ${raz(r.r)} — ${fmt(r.w)} кг`).join(' · ');
  const advice=h.adviceRows.length?recView(workouts,h.adviceRows,{gym:context.gym,entry,today:context.date,step:stepOf(entry)}):null;
  return [tr('Прошлый раз')+' '+dShort(last.date)+(place?' ('+place+')':'')+': '+lastSetList(h.last.facts,entry),
    record?tr('Рекорды')+': '+record:'',
    advice?t('Совет: {0} кг × {1}',fmt(advice.w),advice.r)+' — '+advice.why:''].filter(Boolean).join('\n');
}

export function bindManualWorkoutHistory({query:$,getWorkouts,getSnapshot,readWt,manualDumbbells,refreshDumbbells,mcOf,stepOf,saveDraft}){
  const generated=new WeakMap();
  const fields=row=>[...row.querySelectorAll('.fw,.fs,.fr')];
  const clearGenerated=row=>{
    let cleared=false;
    for(const field of fields(row)){
      if(generated.has(field)&&generated.get(field)===field.value){field.value='';cleared=true;}
      generated.delete(field);
    }
    return cleared;
  };
  const refresh=(row,allowAutofill=false)=>{
    const hint=row.querySelector('.hint'),ex=row.querySelector('.exs').value;
    if(!hint)return;
    if(!ex||ex==='__new'){hint.textContent='';return;}
    const snapshot=getSnapshot(),old=snapshot?.byRow.get(row)?.item,same=old?.ex===ex;
    const entry=same?{...old}:{};
    for(const key of ['w','r','s','sets','w1','n','wu','dr','nd'])delete entry[key];
    const gym=$('#fg').value.trim(),date=$('#fd').value,mc=mcOf(row);
    if(mc&&!(row.dataset.historyMachineExplicit==='true'||same&&old.mc===mc&&snapshot.gym===gym)){
      hint.textContent=''; // A machine suggested by the form is not confirmed yet.
      return;
    }
    Object.assign(entry,{ex,wt:readWt(row,ex),mc,l:row.querySelector('.fl').value,n:row.querySelector('.fn').value});
    const nd=manualDumbbells(row).value;
    if(nd===1||nd===2)entry.nd=nd;
    const context={gym,date,editId:snapshot?.id},workouts=getWorkouts();
    hint.textContent=manualHistoryHint(workouts,entry,context,stepOf);
    const inputs=fields(row);
    if(allowAutofill&&inputs.every(input=>!input.value)){
      const prescription=manualAutofill(manualHistory(workouts,entry,context),entry);
      if(prescription){
        for(const [field,key] of [['.fw','w'],['.fs','s'],['.fr','r']]){
          const input=row.querySelector(field);
          input.value=key==='w'?fmt(prescription[key]):String(prescription[key]);
          generated.set(input,input.value);
          input.closest('.stp').removeAttribute('aria-invalid');
        }
        refreshDumbbells(row);
      }
    }
  };
  const refreshAll=()=>{for(const row of $('#rows').children)refresh(row);};
  $('#rows').addEventListener('input',e=>{
    if(e.target.matches('.fw,.fs,.fr'))generated.delete(e.target);
  });
  $('#rows').addEventListener('change',e=>{
    const row=e.target.closest('.row');
    if(!row)return;
    if(e.target.matches('.exs,.exn'))delete row.dataset.historyMachineExplicit;
    if(e.target.matches('.mcs'))row.dataset.historyMachineExplicit='true';
    if(e.target.matches('.exs,.exn,.mcs,.fl,.fn')){
      clearGenerated(row);
      refreshDumbbells(row);
      refresh(row,e.target.matches('.exs,.mcs'));
    }
  });
  $('#rows').addEventListener('click',e=>{
    const step=e.target.closest('[data-st]');
    if(step)generated.delete(step.parentElement.querySelector('input'));
    if(!e.target.closest('[data-wt],[data-fnd]'))return;
    const row=e.target.closest('.row');
    if(row){const cleared=clearGenerated(row);refreshDumbbells(row);refresh(row);if(cleared)saveDraft();}
  });
  $('#fg').addEventListener('change',()=>{
    for(const row of $('#rows').children){
      delete row.dataset.historyMachineExplicit;
      clearGenerated(row);
      refreshDumbbells(row);
    }
    refreshAll();
  });
  $('#fd').addEventListener('change',()=>{
    for(const row of $('#rows').children){clearGenerated(row);refreshDumbbells(row);}
    refreshAll();
  });
  $('#fc').addEventListener('change',refreshAll);
  return refreshAll;
}
