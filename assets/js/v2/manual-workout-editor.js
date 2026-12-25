import {dShort,esc,gymName,wtOf} from '../core.js';
import {workoutFormTitle} from './full-form-header.js';
import {getLang} from '../i18n.js';

// The caller owns navigation and draft identity; this module prepares the view.
export function createManualWorkoutEditor({
  query:$,getWorkouts,today,loadWatch,renderGymPick,workoutRow,renum,initRows,
  snapshotEdit,setEditSnapshot,refreshDumbbells,loadDraft,openOv,isMobile,programPrefill,
}){
  return ({w,pre,editId,calendar,opener})=>{
    $('#ov').dataset.mode=editId?'edit':'create';
    // Макет «Прошедшая тренировка»: название и подпись — только для русского, пока нет переводов.
    const past=!editId&&getLang()==='ru';
    $('#dt').textContent=editId?'Изменить тренировку':past?'Прошедшая тренировка':workoutFormTitle();
    $('#dsub').hidden=!past;
    // Переключатель «как в тренировке» по программе; список прошлых тренировок остаётся ниже.
    const plan=past?programPrefill?.():null,list=$('#fc').closest('label'),gym=$('#fgl').closest('.gymf'),toggle=$('#fprog');
    toggle.hidden=!plan;$('#fpg').checked=false;$('#fprog_s').textContent=plan?`${plan.title} — упражнения и план`:'';
    if(getLang()==='ru')list.firstChild.textContent=plan?'Или из прошлой тренировки':'Заполнить как в тренировке';
    if(plan)toggle.after(list);else gym.before(list);
    $('#fd').value=editId?w.date:calendar?.date??today();
    loadWatch(w);
    const W=getWorkouts();
    $('#fg').value=w?.gym||([...W].sort((a,b)=>a.date<b.date?1:-1)[0]?.gym||'');renderGymPick();
    $('#fc').disabled=!!editId;
    $('#fc').innerHTML='<option value="">— пусто —</option>'+[...W].sort((a,b)=>a.date<b.date?1:-1).slice(0,30).map(x=>`<option value="${esc(x.id)}">${esc(dShort(x.date)+' '+gymName(x.gym)+': '+(x.items||[]).slice(0,2).map(i=>i.ex).join(', '))}</option>`).join('');
    const items=w?(w.items||[]).map(it=>({...it,wt:wtOf(it)})):[pre?{ex:pre}:{}];
    $('#rows').replaceChildren(...items.map(workoutRow));renum();initRows();$('#ferr').textContent='';
    setEditSnapshot(editId?snapshotEdit(w):null);for(const row of $('#rows').children)refreshDumbbells(row);
    $('#qmsg').textContent='Можно несколько упражнений через «;». На телефоне можно диктовать и кнопкой микрофона на клавиатуре.';$('#qin').value='';
    if(!w&&!pre&&(calendar?(calendar.draft&&loadDraft(calendar.draft)):loadDraft()))$('#qmsg').textContent='Восстановлен незаконченный черновик тренировки.';
    // На телефоне не открываем клавиатуру/календарь сразу.
    openOv($('#ov'),opener);(isMobile()?$('#dt'):$('#fd')).focus({preventScroll:true});
  };
}
