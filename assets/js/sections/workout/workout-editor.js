import {dLong,live} from '../../core.js';
import {recForExercise} from '../../engine-view.js';
import {createManualWorkoutEditor} from './manual-workout-editor.js';
import {watchWorkoutEditDiff} from '../../v2/workout-edit-diff.js';
import {createManualWorkoutEdit} from './manual-workout-edit.js';
import {createManualWorkoutDraft} from './manual-workout-draft.js';
import {createManualWorkoutRows} from './manual-workout-rows.js';
import {bindManualWorkoutPane} from './manual-workout-pane.js';
import {bindManualWorkoutHistory} from './manual-workout-history.js';
import {createManualWorkoutSubmission} from './manual-workout-submission.js';
import {bindManualWorkoutSave} from './manual-workout-save.js';
import {bindManualWorkoutQuick} from './manual-workout-quick.js';
import {createWorkoutMachineForm} from './workout-machine-form.js';

// On resize, the journal may rebuild Edit or move it into the desktop action menu.
export function restoreMovedWorkoutEditOpener(opener,refreshJournal){
  const id=opener?.dataset?.ed,card=document.querySelector('#workoutCard');
  const sameCard=()=>card&&!card.hidden&&card.dataset.workout===id&&document.documentElement.dataset.tab==='journal';
  if(!id||!sameCard())return false;
  function restore(){
    if(!sameCard())return;
    // The media-query notification can still be queued as the dialog closes.
    refreshJournal();
    const focus=[card.querySelector('#workoutDetailBody [data-ed="'+CSS.escape(id)+'"]'),
      card.querySelector('#workoutDetailActions #routeMore')].find(el=>el?.getClientRects().length);
    if(focus&&document.activeElement!==focus)
      focus.focus({preventScroll:focus===opener});
  }
  restore();
  // WebKit can keep focus on a now-hidden editor field through the next frame.
  // Retry only from that editor or the body, not after the user moved elsewhere.
  requestAnimationFrame(()=>{
    const active=document.activeElement;
    if((active===document.body||active?.closest('#ov'))&&!document.querySelector('.ov.on,dialog[open]'))restore();
  });
  return true;
}

// The editor owns dialog state and controls; the app supplies routes and persistence callbacks.
export function createWorkoutEditor({
  query:$,getWorkouts,getMuscles,getMachines,getKnown,getStorage,readDraftRaw,canWrite,
  exNames,renderGymPick,tr,t,getLang,profile,isMobile,today,
  openOv,closeOv,dismiss,liveActive,openLive,change,record,receipt,flash,RM,stepOf,
  focusCalendarEntry,resetCalendarRoute,programPrefill,
}){
  const {limbOf,wtSeg,setWt,readWt,manualDumbbells,refreshDumbbells,workoutRow,renum}=createManualWorkoutRows({
    query:$,getMuscles,getSnapshot:()=>editSnapshot,getKnown,exNames,tr,t,
  });
  const {mcMap,mcOf,fillMc,mcReal,initRows,bind:bindWorkoutMachineForm}=createWorkoutMachineForm({
    query:$,getMachines,getWorkouts,getKnown,refreshDumbbells,openOv,closeOv,
    dismiss,change,receipt,
  });
  let editId=null,saveHook=null,calendarForm=null,editSnapshot=null;
  const {loadWatch,watchOf,editRowValues,snapshotEdit,boundedEditIntent,applyBoundedEdit,workoutEditDiffs}=createManualWorkoutEdit({
    query:$,getContext:()=>({editId,editSnapshot,workouts:getWorkouts()}),readWt,mcOf:row=>mcOf(row),closeOv,translate:tr,
  });
  watchWorkoutEditDiff($('#ov'),workoutEditDiffs);
  const {openFreshWorkout,readManualDraft,captureDraft,draftUnchanged,draftChanged,clearWorkoutDraft,saveDraft,loadDraft,bindDraft,finishDraft}=createManualWorkoutDraft({
    query:$,getContext:()=>({editId,calendarForm,canWrite:canWrite()}),getStorage,readDraftRaw,
    getLang,profile,liveActive,openLive,openNew:()=>openEd(null),flash,translate:tr,
    limbOf,mcOf:row=>mcOf(row),renderGymPick,workoutRow,renum,fillMc,setWt,refreshDumbbells,mcReal,
  });
  const prepareManualWorkoutEditor=createManualWorkoutEditor({
    query:$,getWorkouts,today,loadWatch,renderGymPick,workoutRow,renum,initRows,
    snapshotEdit,setEditSnapshot:value=>{editSnapshot=value},refreshDumbbells,loadDraft,openOv,isMobile,programPrefill,
  });
  function openEd(w,copy,pre,hook,calendar=null,opener){
    saveHook=hook||null;
    calendarForm=calendar;
    editId=w&&!copy?w.id:null;
    captureDraft();
    const result=prepareManualWorkoutEditor({w,pre,editId,calendar,opener});
    refreshManualWorkoutHistory();
    return result;
  }

  function bindForm(){
    bindManualWorkoutPane({
      query:$,rows:{workoutRow,renum,refreshDumbbells,setWt},fillMc,initRows,RM,
      getSnapshot:()=>editSnapshot,getWorkouts,saveDraft,renderGymPick,programPrefill,
    });
    const workoutFromFields=createManualWorkoutSubmission({
      query:$,getContext:()=>({editId,workouts:getWorkouts(),editSnapshot,knownM:getKnown()}),
      editRowValues,mcOf:row=>mcOf(row),readWt,manualDumbbells,watchOf,closeOv,translate:tr,
    });
    bindManualWorkoutSave({
      query:$,getForm:()=>({editId,editSnapshot,calendarForm,saveHook}),getWorkouts,
      resetSubmittedState:()=>{saveHook=null;editSnapshot=null;},
      resetCalendarRoute:()=>{calendarForm=null;resetCalendarRoute();},
      focusCalendarEntry,
      boundedEditIntent,applyBoundedEdit,workoutFromFields,draftUnchanged,draftChanged,
      record,finishDraft,closeOv,receipt,flash,RM,
    });
  }

  let refreshManualWorkoutHistory=()=>{};
  function bindMachineAndHistory(){
    bindWorkoutMachineForm();
    refreshManualWorkoutHistory=bindManualWorkoutHistory({
      query:$,getWorkouts,getSnapshot:()=>editSnapshot,readWt,manualDumbbells,refreshDumbbells,mcOf,stepOf,saveDraft,
    });
  }

  function bindQuick({browser,names}){
    bindManualWorkoutQuick({query:$,browser,names,workoutRow,renum,fillMc,setWt,mcReal,refreshDumbbells,saveDraft});

    bindDraft();
  }

  function startToday(wid){const src=getWorkouts().find(w=>w.id===wid);if(!src)return;
    openFreshWorkout(()=>{
      const items=(src.items||[]).map(it=>{const rows=live(getWorkouts()).flatMap(w=>(w.items||[]).filter(i=>i.ex===it.ex).map(i=>({...i,date:w.date})));const p=recForExercise(live(getWorkouts()),it.ex,{gym:src.gym,today:today(),stepOf});
        const last=rows.sort((a,b)=>a.date<b.date?-1:1).pop()||it;return p?{...last,w:p.w,r:p.r}:{...last}});
      openEd({...src,items},true);
      $('#qmsg').textContent=`Тренировка дня: упражнения как ${dLong(src.date)}, веса и повторы — с учётом прогрессии. Проверь и нажми «Сохранить».`;
      $('#dsub').hidden=true;$('#dt').textContent='Тренировка дня'
    });
  }

  return {openEd,openFreshWorkout,startToday,readManualDraft,clearWorkoutDraft,mcMap,wtSeg,limbOf,bindForm,bindMachineAndHistory,bindQuick};
}
