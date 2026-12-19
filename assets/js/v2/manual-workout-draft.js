// Owner of the existing manual draft behavior; the shell still owns
// calendar eligibility, history and reopening versus navigation.
export function createManualWorkoutDraft({
  query:$,getContext,getStorage,readDraftRaw,getLang,profile,liveActive,openLive,openNew,
  flash,translate:tr,limbOf,mcOf,renderGymPick,workoutRow,renum,fillMc,setWt,refreshDumbbells,hintFor,mcReal,
}){
  const draftExpired=t=>Date.now()-t>36*3600e3;
  const readManualDraft=()=>{try{return {raw:readDraftRaw()}}catch{return null}};
  let ordinarySnapshot=null;
  function captureDraft(){
    const {editId,calendarForm}=getContext();
    ordinarySnapshot=editId||calendarForm?null:readManualDraft();
  }
  function draftUnchanged(){
    const {editId,calendarForm}=getContext();
    if(editId)return true;
    const current=readManualDraft();
    return !!current&&(calendarForm?current.raw===calendarForm.expected:
      !!ordinarySnapshot&&current.raw===ordinarySnapshot.raw);
  }
  function acceptReadback(raw){
    if(readManualDraft()?.raw!==raw)return false;
    const {calendarForm}=getContext();
    if(calendarForm)calendarForm.expected=raw;
    else ordinarySnapshot={raw};
    return true;
  }
  const draftChanged=()=>({ru:'Черновик изменился в другой вкладке. Новые данные не заменят его.',en:'The draft changed in another tab. Your new information will not replace it.',de:'Der Entwurf wurde in einem anderen Tab geändert. Neue Daten ersetzen ihn nicht.'}[getLang()]);
  function openFreshWorkout(open){
    const ls=getStorage();
    if(!getContext().canWrite)return;
    if(liveActive()){openLive();return}
    const blocked=()=>flash('Не удалось проверить черновик. Новая запись не открыта.');
    const result=ls.read('lia_draft');
    if(!result.ok){blocked();return}
    const raw=result.value;
    if(raw===null){open();return}
    let draft;
    try{draft=JSON.parse(raw)}catch(e){blocked();return}
    if(!draft||!Number.isFinite(draft.t)||!Array.isArray(draft.rows)||!draft.rows.length||
      !draft.rows.every(row=>row&&typeof row==='object'&&typeof row.sel==='string')){
      blocked();return
    }
    if(draftExpired(draft.t)){open();return}
    const currentProfile=profile();
    flash('Есть незавершённый черновик. Сначала продолжи его.',{label:'Продолжить черновик',fn:()=>{
      const latest=ls.read('lia_draft');
      if(!getContext().canWrite||profile()!==currentProfile||liveActive()||document.querySelector('.ov.on')||
        !latest.ok||latest.value!==raw||draftExpired(draft.t)){blocked();return}
      openNew();
    }});
  }
  /* ---------- черновик тренировки: не теряется, если закрыть окно посреди занятия ---------- */
  function saveDraft(){
    const {editId,calendarForm}=getContext(),ls=getStorage();
    if(editId)return;
    if(!draftUnchanged()){$('#qmsg').textContent=draftChanged();return;}
    const rows=[...$('#rows').children].map(r=>({sel:r.querySelector('.exs').value,exn:r.querySelector('.exn').value,
    w:r.querySelector('.fw').value,s:r.querySelector('.fs').value,r:r.querySelector('.fr').value,l:r.querySelector('.fl').value,n:r.querySelector('.fn').value,
    wt:r.querySelector('[data-wt=total][aria-pressed=true]')?'total':r.querySelector('[data-wt]')?(limbOf(r.querySelector('.exs').value)||r.dataset.lw||'arm'):undefined,nd:r.dataset.nd?+r.dataset.nd:undefined,mc:mcOf(r)})).filter(x=>x.sel||x.w||x.s||x.r);
    if(rows.length){
      const raw=JSON.stringify({date:$('#fd').value,gym:$('#fg').value,rows,t:Date.now()});
      if(!ls.set('lia_draft',raw)||!acceptReadback(raw))$('#qmsg').textContent=tr('Не удалось сохранить на устройстве');
    }else if(!calendarForm||calendarForm.original===null){
      ls.del('lia_draft');
      // removeItem is void and this wrapper swallows storage errors. Adopt absence only after readback.
      acceptReadback(null);
    }}
  function loadDraft(explicit=null){let d=explicit;if(!explicit)try{d=JSON.parse(ordinarySnapshot?.raw||'null')}catch(e){}
    if(!d||!explicit&&Date.now()-d.t>36*3600e3)return false;
    $('#fd').value=explicit?d.date:d.date||$('#fd').value;if(d.gym){$('#fg').value=d.gym;renderGymPick()}
    $('#rows').replaceChildren(...d.rows.map(()=>workoutRow()));renum();
    [...$('#rows').children].forEach((r,i)=>{const x=d.rows[i],sel=r.querySelector('.exs');
      if([...sel.options].some(o=>o.value===x.sel))sel.value=x.sel;if(x.sel==='__new'){r.classList.add('new');r.querySelector('.exn').value=x.exn}
      fillMc(r,x.mc||'');for(const [c,v] of [['.fw',x.w],['.fs',x.s],['.fr',x.r],['.fl',x.l],['.fn',x.n]])r.querySelector(c).value=v||'';
      if(x.wt)setWt(r,x.wt,x.sel==='__new'?x.exn:x.sel);
      if(x.nd===1||x.nd===2)r.dataset.nd=String(x.nd);refreshDumbbells(r);
      const h=r.querySelector('.hint');if(x.sel&&x.sel!=='__new')h.textContent=hintFor(x.sel);mcReal(r)});
    return true}
  function bindDraft(){
    $('#form').addEventListener('input',saveDraft);$('#form').addEventListener('change',saveDraft);
  }
  function clearWorkoutDraft(){
    const {editId,calendarForm}=getContext(),ls=getStorage();
    if(editId||!draftUnchanged())return;
    if(!calendarForm){ls.del('lia_draft');return;}
    if(calendarForm.original===null)ls.del('lia_draft');
    else if(calendarForm.original!==calendarForm.expected)ls.set('lia_draft',calendarForm.original);
  }

  function finishDraft(edits){
    const {editId,calendarForm}=getContext(),ls=getStorage();
    if(editId||!draftUnchanged())return;
    if(calendarForm||!edits)ls.del('lia_draft');
  }

  return {openFreshWorkout,readManualDraft,captureDraft,draftUnchanged,draftChanged,clearWorkoutDraft,saveDraft,loadDraft,bindDraft,finishDraft};
}
