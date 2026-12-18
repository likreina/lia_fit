// A1 · P-3: исходный core.groups — дословная копия до кэша строк. Эталон для tests/unit/a1-p3-groups-cache.test.js.
import {asExt, ndAmb, workoutFacts, e1s, repProgress} from '../../../assets/js/core.js';
import {resolve, compKey, isAssistW, famName} from '../../../assets/js/exercises.js';
export function groupsReference(W){
  const g=new Map();
  for(const w of W)for(const it of (w.items||[])){
    if(!it.ex)continue;const k=resolve(it).fid;
    if(!g.has(k))g.set(k,{key:k,ex:it.ex,gym:null,rows:[],names:new Set()});
    const x=g.get(k);x.names.add(it.ex);
    x.rows.push({...asExt(it),date:w.date,gym:w.gym,wid:w.id,ii:(w.items||[]).indexOf(it),ck:compKey(it,w.gym),amb:ndAmb(it),asW:isAssistW(it),...(w.arch?{arch:true}:{})});
  }
  for(const x of g.values()){
    x.rows.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);x.gyms=[...new Set(x.rows.map(r=>r.gym).filter(Boolean))];
    // название карточки: одно название — оно; несколько синонимов/вариантов — название семейства
    x.ex=x.names.size>1?(famName(x.key)||x.rows[x.rows.length-1].ex):x.ex;
    // архивные записи (w.arch) видны в истории, но не участвуют в рекордах и динамике
    // разминочные подходы (wu) видны в истории, но не влияют на рекорды и прогресс
    // гравитрон: вписанный вес — помощь (aw); в силовые расчёты он не входит (w:0), но сравнение по помощи идёт отдельно
    const calc=r=>r.asW?{...r,aw:+(r.w1??r.w)||0,w:0}:r;
    const cur=(x.rows.some(r=>!r.arch)?x.rows.filter(r=>!r.arch):x.rows).flatMap(workoutFacts).map(asExt).filter(r=>!r.wu&&!r.amb).map(calc);x.arch=!x.rows.some(r=>!r.arch);
    // ряды сопоставимости, свежий — первым
    const S=new Map();for(const r of cur){if(!S.has(r.ck))S.set(r.ck,[]);S.get(r.ck).push(r)}
    x.series=[...S.entries()].map(([ck,rows])=>({ck,rows,last:rows[rows.length-1].date})).sort((a,b)=>a.last<b.last?1:a.last>b.last?-1:0);
    const main=x.series[0]?.rows||[];
    const wr=main.filter(r=>r.w>0);x.weighted=wr.length>0||x.rows.some(r=>r.w>0&&!r.asW);
    x.first=wr[0];x.last=wr[wr.length-1]||x.rows.filter(r=>r.w>0).pop();
    x.best=wr.reduce((m,r)=>Math.max(m,e1s(r.w,r.r)||0),0);
    // П-5: у гравитрона одна история при любой помощи; процент повторов честен только при одной помощи
    const rp=main.some(r=>r.asW)&&new Set(main.map(r=>r.aw)).size>1?null:repProgress(main);x.chg=rp?rp.pct:null;
  }
  return [...g.values()].sort((a,b)=>a.ex.localeCompare(b.ex,'ru'));
}
