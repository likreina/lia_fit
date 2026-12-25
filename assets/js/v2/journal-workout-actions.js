import {dLong,esc} from '../core.js';
import {shareWorkout} from '../share.js';
import {getLang} from '../i18n.js';

// Both layouts provide the same action buttons. Route and persistence
// decisions stay with the caller; dispatch keeps the existing priority.
export function createJournalWorkoutActions({query:$,getWorkouts,getProfile,canWrite,openEd,openFreshWorkout,flash,tonnage,change,receipt,today,RM,setHTML,openShare}){
  async function dispatch(t){
    if(t.dataset.ed){
      const source=getWorkouts().find(w=>w.id===t.dataset.ed);
      if(source)openEd(source,false,undefined,undefined,undefined,t);
    }
    else if(t.dataset.cp){const source=getWorkouts().find(w=>w.id===t.dataset.cp);if(source)openFreshWorkout(()=>openEd(source,true));}
    else if(t.dataset.share){const w=getWorkouts().find(x=>x.id===t.dataset.share);if(w){if(getLang()==='ru')openShare(w.id);else shareWorkout(w,getWorkouts(),flash,tonnage(w))}}
    else if(t.dataset.tpl){const w=getWorkouts().find(x=>x.id===t.dataset.tpl);if(w){const name=(w.items||[]).slice(0,2).map(i=>i.ex.split(',')[0]).join(' + ')+((w.items||[]).length>2?' и др.':'');
      if(!change({t:'prof',p:{templates:[...(getProfile().templates||[]),{id:'t-'+Date.now().toString(36),name,gym:w.gym,items:(w.items||[]).map(({ex,m,s,r,w:wv,wt,mc,l})=>({ex,m,s,r,w:wv,wt,mc,l,v:'',n:''}))}]}}))return;receipt(`Шаблон «${name}» сохранён`)}}
    else if(t.dataset.tgo){const tp=(getProfile().templates||[]).find(x=>x.id===t.dataset.tgo);if(tp){openEd({id:'',date:today(),gym:tp.gym,items:tp.items},true);$('#dt').textContent='По шаблону';$('#qmsg').textContent=`Шаблон «${tp.name}». Проверь веса и нажми «Сохранить».`}}
    else if(t.dataset.tdel){const L=getProfile().templates||[],x=L.find(q=>q.id===t.dataset.tdel);if(!change({t:'prof',p:{templates:L.filter(q=>q.id!==t.dataset.tdel)}}))return;if(x)flash('Шаблон удалён',{label:'Вернуть',fn:()=>change({t:'prof',p:{templates:[...(getProfile().templates||[]),x]}})})}
    else if(t.dataset.del){
      const w=getWorkouts().find(x=>x.id===t.dataset.del);if(!w)return;
      const card=t.closest('.wkc');if(card&&!RM()){card.classList.add('rout');await new Promise(r=>setTimeout(r,200))}
      if(!change({t:'del',id:w.id},true)){card?.classList.remove('rout');return}
      flash(`Тренировка ${dLong(w.date)} удалена`,{label: 'Вернуть',fn:()=>{if(change({t:'up',w},true))flash('Тренировка восстановлена')}})
    }
  }
  function renderTemplates(){const L=getProfile().templates||[];
    setHTML($('#tpls'),L.length?`<span class="tplh">Шаблоны:</span>${L.map(t=>`<span class="tpl"><button type="button" class="chip" data-tgo="${esc(t.id)}" title="Начать по шаблону">▶ ${esc(t.name)}</button>${canWrite()?`<button type="button" class="ghost sm tplx" data-tdel="${esc(t.id)}" aria-label="Удалить шаблон ${esc(t.name)}">✕</button>`:''}</span>`).join('')}`:'')}
  return {dispatch,renderTemplates};
}
