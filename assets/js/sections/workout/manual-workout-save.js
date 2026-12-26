import {live,prTxt,prsOf} from '../../core.js';
import {tr} from '../../i18n.js';
import {saveFromHeader} from '../../v2/full-form-header.js';

// The manual editor submits an intended workout through the app's record
// operation. This layer coordinates only the form success/error and return.
export function bindManualWorkoutSave({
  query:$,getForm,getWorkouts,resetSubmittedState,resetCalendarRoute,focusCalendarEntry,
  boundedEditIntent,applyBoundedEdit,workoutFromFields,draftUnchanged,draftChanged,
  record,finishDraft,closeOv,receipt,flash,RM,
}){
  $('#form').addEventListener('submit',e=>saveFromHeader(e,()=>{
    const editor=$('#ov');
    if(!editor.classList.contains('on')||editor.classList.contains('out'))return;
    const date=$('#fd').value,edits=boundedEditIntent();
    const nw=edits?applyBoundedEdit(date,edits):workoutFromFields(date,$('#fg').value.trim());
    if(!nw)return;
    const {editId,editSnapshot,saveHook}=getForm();
    if(editId&&editSnapshot.rows.some(({row,item})=>{
      if(!row.isConnected)return false;
      const sel=row.querySelector('.exs').value;
      return item.ex!==(sel==='__new'?row.querySelector('.exn').value.trim():sel);
    })&&!confirm(tr('Заменить упражнение? Вариант, техника и отдельные подходы прежнего упражнения будут удалены.')))return;
    if(!draftUnchanged()){$('#ferr').textContent=draftChanged();return}
    const id=nw.id,wasEdit=!!editId,hook=saveHook;
    if(!record({t:'up',w:nw},$('#ferr')))return;
    resetSubmittedState();
    if(getForm().calendarForm){
      finishDraft(edits);
      resetCalendarRoute();
      // Keep the selected calendar URL instead of the legacy unconditional #journal.
      closeOv($('#ov'),false,true);
      requestAnimationFrame(()=>focusCalendarEntry(id));
    }else{finishDraft(edits);closeOv($('#ov'));location.hash=hook?'program':'journal';}
    if(hook)hook(nw);
    receipt(wasEdit?'Тренировка обновлена':'Тренировка записана 💪');
    const prs=prsOf(live(getWorkouts()),nw);

    for(const p of prs.slice(0,3))flash(`🏆 Рекорд: ${p.ex} — ${prTxt(p)}`);
    requestAnimationFrame(()=>{const c=document.querySelector(`.wkc[data-id="${CSS.escape(id)}"]`);if(c){c.classList.remove('hl');void c.offsetWidth;c.classList.add('hl');c.scrollIntoView({block:'nearest',behavior:RM()?'auto':'smooth'})}})
  }));
}
