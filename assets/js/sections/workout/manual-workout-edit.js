import {num} from '../../core.js';
import {setEditor} from '../../workout-patch.js';
import {inspectWorkoutRowEdit} from '../../v2/workout-edit-diff.js';

// One open workout form owns its DOM-derived intent and preview. The caller
// owns the selected workout, persistence and route throughout the edit.
export function createManualWorkoutEdit({query:$,getContext,readWt,mcOf,closeOv,translate:tr}){
  const watchFields=[['#fdur','dur'],['#fkc','kcal'],['#fhr','hr'],['#fhm','hrmax']];
  function loadWatch(w){const {editId}=getContext();for(const [id,k] of watchFields)$(id).value=editId&&w[k]>0?w[k]:''}
  // длительность, ккал и пульс с часов: пустое поле — убрать значение
  function watchOf(w){const {editId,editSnapshot}=getContext();for(const [id,k] of watchFields){if(editId&&editSnapshot.watch[id]===$(id).value)continue;const v=num($(id).value);if(v>0)w[k]=Math.round(v);else delete w[k]}return w}
  const editFormShape=()=>JSON.stringify([$('#fg').value,...watchFields.map(([id])=>$(id).value)]);
  const editRowShape=row=>JSON.stringify([
    ...['.exs','.exn','.fs','.fl','.mcs'].map(s=>row.querySelector(s).value),
    ...[...row.querySelectorAll('[data-wt]')].map(b=>b.getAttribute('aria-pressed')),row.dataset.lw,row.dataset.nd,
  ]);
  const editRowValues=row=>({w:row.querySelector('.fw').value,r:row.querySelector('.fr').value,n:row.querySelector('.fn').value});
  function snapshotEdit(w){
    const rows=[...$('#rows').children].map((row,i)=>{
      const input=row.querySelector('.fn');
      // У сохранённого варианта и заметки разные поля. Не предлагаем править вариант как текст заметки.
      input.value=w.items[i]?.n??'';
      const item=w.items[i];
      return {row,item,sets:setEditor(row,item),shape:editRowShape(row),values:editRowValues(row),
        s:row.querySelector('.fs').value,l:row.querySelector('.fl').value,mc:mcOf(row),wt:readWt(row,item.ex)};
    });
    const items=JSON.stringify(w.items);
    return {initial:JSON.stringify(w),gym:$('#fg').value,watch:Object.fromEntries(watchFields.map(([id])=>[id,$(id).value])),id:w.id,date:w.date,shape:editFormShape(),items,originalItems:items?JSON.parse(items):[],rows,
      byRow:new Map(rows.map(item=>[item.row,item]))};
  }
  function boundedEditIntent(){
    const {editId,editSnapshot}=getContext();
    if(!editSnapshot||editSnapshot.id!==editId||editSnapshot.shape!==editFormShape())return null;
    const rows=[...$('#rows').children];
    if(rows.length!==editSnapshot.rows.length||!rows.every((row,i)=>{
      // Узел строки идентифицирует только этот открытый редактор, не одноимённое упражнение.
      const old=editSnapshot.rows[i];
      return !old.sets?.dirty()&&row===old.row&&editRowShape(row)===old.shape;
    }))return null;
    const edits=new Map();
    rows.forEach((row,i)=>{
      const values=editRowValues(row),original=editSnapshot.rows[i].values;
      const raw=Object.fromEntries(Object.entries(values).filter(([key,value])=>value!==original[key]));
      if(Object.keys(raw).length)edits.set(i,raw);
    });
    return edits;
  }
  function rejectBoundedField(row,selector,message){
    const input=row.querySelector(selector);
    $('#ferr').textContent=message;
    input.closest('.stp').setAttribute('aria-invalid','true');
    input.focus();
    return null;
  }
  function applyBoundedEdit(date,edits){
    const {editId,editSnapshot,workouts}=getContext();
    if(!date){$('#ferr').textContent='Укажи дату';$('#fd').focus();return null}
    const current=workouts.find(w=>w.id===editId),changedDate=date!==editSnapshot.date;
    // Сверяем только известный этой вкладке снимок. Формат фоновой очереди не меняем.
    if(!current||(changedDate&&current.date!==editSnapshot.date&&current.date!==date)||
        (edits.size&&JSON.stringify(current.items)!==editSnapshot.items)){
      $('#ferr').textContent=tr('Запись изменилась. Закрой форму и открой тренировку заново.');
      return null;
    }
    const changes=new Map();
    for(const [i,raw] of edits){
      const result=inspectWorkoutRowEdit(current.items[i],raw);
      if(!result.delta)return rejectBoundedField(editSnapshot.rows[i].row,result.field,result.message);
      const {delta}=result;
      if(Object.keys(delta).length)changes.set(i,delta);
    }
    if((!changedDate||date===current.date)&&!changes.size){closeOv($('#ov'));return null}
    const next={...current};
    if(changedDate)next.date=date;
    if(changes.size)next.items=current.items.map((item,i)=>changes.has(i)?{...item,...changes.get(i)}:item);
    return next;
  }
  function workoutEditDiffs(){
    const {editSnapshot}=getContext();
    const edits=boundedEditIntent();
    if(!edits)return [];
    const diffs=[],date=$('#fd');
    if(date.value&&date.value!==editSnapshot.date)
      diffs.push({input:date,kind:'date',before:editSnapshot.date,after:date.value});
    for(const [i,raw] of edits){
      const original=editSnapshot.originalItems[i],row=editSnapshot.rows[i].row;
      const {delta}=inspectWorkoutRowEdit(original,raw);
      if(!delta)continue;
      for(const [key,kind,selector] of [['w','weight','.fw'],['n','note','.fn']])
        if(key in delta)diffs.push({input:row.querySelector(selector),kind,before:original[key],after:delta[key]});
    }
    return diffs;
  }
  return {loadWatch,watchOf,editRowValues,snapshotEdit,boundedEditIntent,applyBoundedEdit,workoutEditDiffs};
}
