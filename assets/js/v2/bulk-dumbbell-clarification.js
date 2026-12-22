import {sr,wTxt} from '../core.js';
import {ndTargets,ndChanges,ndApplicable,ndPreview} from '../nd-clarify.js';

export function createBulkDumbbellClarification({getWorkouts,change,flash,openFix,tr,t9n}){
  return function clarifyDumbbells(t){
    // П-10: групповое уточнение — только по нажатию, после предпросмотра со списком записей; одна операция, отмена не затирает поздние правки
    const nd=+t.dataset.ndall,ex=t.dataset.ndex,W=getWorkouts(),T=ndTargets(W,W.flatMap(w=>(w.items||[]).map((it,ii)=>it.ex===ex?{wid:w.id,ii}:null).filter(Boolean)));
    if(!T.length)return;
    const P=ndPreview(ex,T,nd,t9n,{sets:it=>sr(it),weight:it=>wTxt(it)||'—'}),{op,undo,n}=ndChanges(T,nd);
    openFix(P,()=>{
      if(!change(op,true)){flash(tr('Не удалось сохранить на устройстве'),undefined,{kind:'err'});return false}
      flash(t9n('Уточнено записей: {0}',n),{label:tr('Вернуть'),fn:()=>{
        const k=ndApplicable(getWorkouts(),undo);
        if(!k){flash(tr('Отменять нечего: эти записи уже изменены после уточнения'));return}
        if(!change(undo,true)){flash(tr('Не удалось сохранить на устройстве'),undefined,{kind:'err'});return}
        flash(k<n?t9n('Отмена выполнена для {0} из {1} записей. Остальные уже изменились.',k,n):tr('Уточнение отменено'))}});
      return true});
  };
}
