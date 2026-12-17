// A1 · P-1: исходный (линейный) алгоритм рекордов core.prsOf — дословная копия из core.js до индекса.
// Эталон для теста эквивалентности tests/unit/a1-p1-prs-index.test.js. Не импортируется приложением.
import {workoutFacts, ndAmb, asExt, e1s, E1_MAX} from '../../../assets/js/core.js';
import {compKey, isAssistW} from '../../../assets/js/exercises.js';
function prIndex(W){
  // эталон без кэша: индекс строится заново на каждый вызов, чтобы устаревший кэш не мог совпасть с устаревшим кэшем
  const m=new Map();
  for(const x of W)for(const i of (x.items||[]).flatMap(workoutFacts)){if(i.wu)continue;const ck=compKey(i,x.gym);let L=m.get(ck);if(!L)m.set(ck,L=[]);L.push({id:x.id,date:x.date,i})}
  return m;
}
export function prsOfReference(W,w){
  const res=[],IX=prIndex(W),before=ck=>(IX.get(ck)||[]).filter(e=>e.id!==w.id&&e.date<w.date).map(e=>e.i);
  for(const it0 of (w.items||[]).flatMap(workoutFacts)){
    // R-01/R-03: неуточнённый вес (неизвестно число гантелей) рекордом не считается и с ним не сравнивают;
    // вес на гравитроне — помощь, а не отягощение: рекорд там — повторы при той же помощи
    if(it0.wu||ndAmb(it0))continue;const asW=isAssistW(it0),it=asW?{...it0,w:0}:asExt(it0);
    // П-5: гравитрон — одна история при любой помощи. Рекорд помощи: меньше помощи на это или большее число
    // повторов, чем когда-либо (огибающая, как в ядре metrics.envelope); рекорд повторов — больше повторов
    // при той же или меньшей помощи
    if(asW){const ck=compKey(it0,w.gym),a=+it0.w||0,prev=before(ck).filter(i=>i.r>0);
      if(!prev.length||!(it0.r>0))continue;const harder=prev.filter(i=>i.r>=it0.r),eq=prev.filter(i=>(+i.w||0)>=a);
      if(harder.length&&a<Math.min(...harder.map(i=>+i.w||0)))res.push({...it,aw:a,kind:'assist',prev:Math.min(...harder.map(i=>+i.w||0))});
      else if(eq.length&&it0.r>Math.max(...eq.map(i=>i.r)))res.push({...it,aw:a,kind:'reps',prev:Math.max(...eq.map(i=>i.r))});
      continue}
    // рекорд — только среди сопоставимых: тот же ключ (семейство, вариант, тренажёр/зал, число гантелей,
    // степ, опора, помощь), а не то же название — синонимы одного варианта сравниваются вместе (EX-10)
    const ck=compKey(it0,w.gym),prev=before(ck).filter(i=>!ndAmb(i)).map(asExt);
    if(!prev.length)continue;
    if(it.w>0&&it.r<=E1_MAX){const best=Math.max(0,...prev.map(i=>e1s(i.w,i.r)||0)),cur=e1s(it.w,it.r);if(best>0&&cur>best+1e-9)res.push({...it,kind:'e1',prev:best})}
    // выносливость: больше веса на столько же (или больше) повторов, чем когда-либо
    else if(it.w>0&&it.r>E1_MAX){const best=Math.max(0,...prev.filter(i=>i.r>=it.r).map(i=>i.w||0));if(best>0&&it.w>best)res.push({...it,kind:'end',prev:best})}
    else if(!prev.some(i=>i.w>0)){const best=Math.max(0,...prev.map(i=>i.r||0));if(it.r>best)res.push({...it,kind:'reps',prev:best})}
  }
  return res;
}

