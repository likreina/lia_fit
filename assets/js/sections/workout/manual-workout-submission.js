import {num} from '../../core.js';
import {catalogOf} from '../../muscles.js';
import {newWorkoutItem,patchItem,replaceExercise,patchSets} from '../../workout-patch.js';
import {inspectWorkoutRowEdit} from '../../v2/workout-edit-diff.js';

// Read and validate the current form; return an intended record without
// creating a saved workout. A caller owns persistence and conflict commits.
export function createManualWorkoutSubmission({query:$,getContext,editRowValues,mcOf,readWt,manualDumbbells,watchOf,closeOv,translate:tr}){
  function workoutFromFields(date,gym){
    const {editId,workouts,editSnapshot,knownM}=getContext();
    const current=editId&&workouts.find(w=>w.id===editId);
    if(editId&&(!current||JSON.stringify(current)!==editSnapshot?.initial)){
      $('#ferr').textContent=tr('Запись изменилась. Закрой форму и открой тренировку заново.');return;
    }
    let bad='',firstBad=null;
    for(const x of $('#rows').querySelectorAll('[aria-invalid]'))x.removeAttribute('aria-invalid');
    const items=[...$('#rows').children].map((r,i)=>{
      const sel=r.querySelector('.exs').value,isNew=sel==='__new';
      const ex=isNew?r.querySelector('.exn').value.trim():sel;
      const old=editSnapshot?.byRow.get(r),item=old?.item;
      if(old&&ex===item.ex){
        const raw=Object.fromEntries(Object.entries(editRowValues(r)).filter(([k,v])=>v!==old.values[k]));
        const result=inspectWorkoutRowEdit(item,raw);
        if(!result.delta){bad=result.message;firstBad=r.querySelector(result.field);return null}
        const d=result.delta,fs=r.querySelector('.fs'),fl=r.querySelector('.fl');
        if(fs.value!==old.s){
          if(item.sets?.length||!Number.isInteger(num(fs.value))||num(fs.value)<=0){
            bad=tr('Проверь поля:')+' '+tr('Подходы');firstBad=fs;return null;
          }
          d.s=num(fs.value);
        }
        if(fl.value!==old.l)d.l=fl.value.trim();
        if(mcOf(r)!==old.mc)d.mc=mcOf(r);
        if(readWt(r,ex)!==old.wt)d.wt=readWt(r,ex);
        const {value:nd}=manualDumbbells(r);if(nd&&nd!==item.nd&&(r.dataset.ndTouched||d.wt))d.nd=nd;
        const next=patchItem(item,d);
        if(!old.sets?.dirty())return next;
        const sets=old.sets.read();
        if(!sets){bad=tr('Проверь поля:')+' '+tr('Подходы');return null}
        return patchSets(next,sets);
      }
      if(old&&!ex){bad=tr('Проверь поля:')+' '+tr('Упражнение');firstBad=r.querySelector('.exs');return null}
      if(!ex){if(isNew){bad=`Впиши название нового упражнения (№${i+1})`;firstBad=firstBad||r.querySelector('.exn')}return null}
      const s=num(r.querySelector('.fs').value),rp=num(r.querySelector('.fr').value);
      if(!s||!rp){bad=bad||`Укажи ${!s&&!rp?'подходы и повторы':!s?'подходы':'повторы'} у «${ex}»`;
        for(const [v,c] of [[s,'.fs'],[rp,'.fr']])if(!v){r.querySelector(c).closest('.stp').setAttribute('aria-invalid','true');firstBad=firstBad||r.querySelector(c)}
        return null}
      const note=r.querySelector('.fn').value;
      const fields={ex,m:isNew?false:knownM.has(ex)?!!knownM.get(ex):['mc','pl','cb','sm'].includes(catalogOf(ex)?.eq),s:Math.round(s),r:Math.round(rp),w:num(r.querySelector('.fw').value),
        wt:readWt(r,ex),l:r.querySelector('.fl').value.trim(),v:'',n:note.trim()};
      if(mcOf(r)&&mcOf(r)!==old?.mc)fields.mc=mcOf(r);
      const {value:nd}=manualDumbbells(r);if(nd)fields.nd=nd;
      if(!old)return newWorkoutItem(fields);
      if(fields.l===old.l)fields.l='';
      if(readWt(r,ex)===old.wt)fields.wt=catalogOf(ex)?.wt||'total';
      if(fields.wt!=='arm')delete fields.nd;
      return replaceExercise(item,fields);
    }).filter(Boolean);
    if(bad){$('#ferr').textContent=bad;firstBad&&firstBad.focus();return}
    if(!date){$('#ferr').textContent='Укажи дату';return}
    if(!gym&&(!current||editSnapshot.gym!==gym)){$('#ferr').textContent=$('#fg').hidden?'Выбери зал для сравнения результатов на тренажёрах':'Впиши название нового зала';($('#fg').hidden?$('#fgp button'):$('#fg')).focus();return}
    if(!items.length){$('#ferr').textContent='Добавь хотя бы одно упражнение';return}
    const id=editId||('w-'+date+'-'+Date.now().toString(36));
    const next=watchOf(current?{...current,date,items}:{id,date,gym,items});
    if(current&&$('#fg').value!==editSnapshot.gym)next.gym=gym;
    if(current&&JSON.stringify(next)===editSnapshot.initial){closeOv($('#ov'));return null}
    return next;
  }
  return workoutFromFields;
}
