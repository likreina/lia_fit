// Read-only view: use recorded facts and the same comparison identities as Progress.
import {compKey,isAssistW,resolve} from '../exercises.js';
import {catalogOf} from '../muscles.js';
import {dLong,e1Rec,esc,fmt,gymName,sr,wTxt} from '../core.js';
import {getLang,tr} from '../i18n.js';

const copy={
  ru:{weight:'Последняя тренировка',help:'Последняя помощь',estimate:'Рекорд ≈1ПМ',workouts:'Тренировок',scope:'В сопоставимых условиях',recent:'Последние тренировки',empty:'Ещё нет в дневнике',later:'После первой тренировки здесь появятся рабочий вес, рекорды и история этого варианта.',progress:'Весь прогресс и рекорды',warm:'разминка',archive:'Архив',warmOnly:'Разминка не считается рабочим подходом. Рабочего веса и рекорда пока нет.',archivedOnly:'Здесь только архивные тренировки. Они остаются в истории, но не учитываются в текущем рабочем весе и рекордах.'},
  en:{weight:'Last workout',help:'Last assistance',estimate:'Best estimated 1RM',workouts:'Sessions',scope:'Under comparable conditions',recent:'Recent workouts',empty:'Not in the diary yet',later:'After the first workout, this variant’s working weight, records, and history will appear here.',progress:'All progress and records',warm:'warm-up',archive:'Archived',warmOnly:'Warm-ups do not count as working sets. There is no current working weight or record yet.',archivedOnly:'Only archived workouts appear here. They stay in your history but do not count toward current working weight or records.'},
  de:{weight:'Letztes Training',help:'Letzte Unterstützung',estimate:'Bester geschätzter 1RM',workouts:'Trainings',scope:'Unter vergleichbaren Bedingungen',recent:'Letzte Trainings',empty:'Noch nicht im Tagebuch',later:'Nach dem ersten Training erscheinen hier das Arbeitsgewicht, die Rekorde und der Verlauf dieser Variante.',progress:'Fortschritt und Rekorde ansehen',warm:'Aufwärmen',archive:'Archiv',warmOnly:'Aufwärmsätze zählen nicht als Arbeitssätze. Es gibt noch kein aktuelles Arbeitsgewicht und keinen Rekord.',archivedOnly:'Hier stehen nur archivierte Trainings. Sie bleiben im Verlauf, zählen aber nicht für aktuelles Arbeitsgewicht und Rekorde.'},
};
const dated=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x));
const entries=it=>Array.isArray(it.sets)&&it.sets.length?
  // A1-D04: подход k:'w' или wu — разминка; пропущенный вес подхода берётся из строки
  it.sets.filter(x=>x&&Number.isFinite(+x.r)&&+x.r>0).map(x=>({...it,w:x.w??it.w??null,r:+x.r,s:1,sets:undefined,wu:!!(it.wu||x.wu||x.k==='w')}))
  :Number.isFinite(+it.r)&&+it.r>0&&+it.s>0?[it]:[];

export function libraryDiaryModel(workouts,ex) {
  const wanted=resolve({ex:catalogOf(ex)?.n||ex});
  const matches=it=>{
    const r=resolve(it);
    return r.fid===wanted.fid&&r.vid===wanted.vid;
  };
  const sessions=[...new Map(workouts.filter(w=>typeof w.id==='string'&&w.id&&dated(w.date))
    .map(w=>[w.id,{id:w.id,date:w.date,gym:w.gym,archive:!!w.arch,
      facts:(w.items||[]).filter(it=>it?.ex&&matches(it)).flatMap(entries)}])).values()]
    .filter(w=>w.facts.length).sort((a,b)=>b.date.localeCompare(a.date));
  const working=sessions.filter(w=>!w.archive).flatMap(w=>w.facts.filter(r=>!r.wu).map(row=>({row,gym:w.gym,date:w.date,id:w.id})));
  const latest=working[0]||null;
  const matching=latest?compKey(latest.row,latest.gym):'';
  // A1-D11 (решение владелицы 17.12.2026): последний результат — все рабочие подходы последней тренировки в этих условиях
  const lastSets=latest?working.filter(f=>f.id===latest.id&&compKey(f.row,f.gym)===matching).map(f=>f.row):[];
  // Stay within the latest working setup. Never compare another machine, gym or condition.
  const estimate=latest?working.reduce((best,f)=>{
    if(compKey(f.row,f.gym)!==matching)return best;
    const value=e1Rec(f.row);
    return value!=null&&(best==null||value>best)?value:best;
  },null):null;
  return {key:wanted.fid,sessions,latest,lastSets,estimate};
}

export function libraryDiaryHTML(workouts,ex) {
  const l=copy[getLang()]||copy.en,{key,sessions,latest,lastSets,estimate}=libraryDiaryModel(workouts,ex);
  if(!sessions.length)return `<p class="empty" translate="no"><strong>${esc(l.empty)}</strong><br>${esc(l.later)}</p>`;
  const status=sessions.every(w=>w.archive)?l.archivedOnly:!latest?l.warmOnly:'';
  // одинаковые подходы — «3×10 · 60 кг», пирамида — «65 кг × 8, 75 кг × 6, 85 кг × 4»
  const setsText=L=>{if(!L.length)return '—';const n=L.reduce((a,f)=>a+Math.max(1,+f.s||1),0),one=L.every(f=>f.w===L[0].w&&f.r===L[0].r);
    return one?[tr(sr({...L[0],s:n})),L[0].w>0?tr(wTxt(L[0])):''].filter(Boolean).join(' · '):L.map(f=>f.w>0?`${tr(wTxt(f))} × ${f.r}`:String(f.r)).join(', ')};
  const metric=(key,label,value,note='')=>`<div><span>${esc(label)}</span><strong class="ux19-diary-value" data-stat="${key}">${esc(value)}</strong>${note?`<small>${esc(note)}</small>`:''}</div>`;
  return `<div translate="no">
    <div class="ux19-diary-metrics">
      ${metric('weight',latest&&isAssistW(latest.row)?l.help:l.weight,setsText(lastSets),latest?dLong(latest.date):'')}
      ${metric('estimate',l.estimate,estimate==null?'—':tr(`${fmt(Math.round(estimate*10)/10)} кг`),estimate==null?'':l.scope)}
      ${metric('workouts',l.workouts,String(sessions.length))}
    </div>
    ${status?`<p class="note ux19-diary-status">${esc(status)}</p>`:''}
    <h3>${esc(l.recent)}</h3>
    <ul class="ux19-diary-rows">${sessions.slice(0,3).map(w=>`<li><a class="ux19-diary-workout" data-ux19-out href="#journal?workout=${encodeURIComponent(w.id)}">
      <strong>${esc(dLong(w.date))}</strong>${w.gym?` · ${esc(gymName(w.gym))}`:''}${w.archive?` · ${esc(l.archive)}`:''}
      <small>${esc(w.facts.map(row=>[tr(sr(row)),row.w>0?tr(wTxt(row)):'',row.wu?l.warm:''].filter(Boolean).join(' · ')).join(' / '))}</small></a></li>`).join('')}</ul>
    <a class="btn ux19-diary-progress" data-ux19-out href="#growth?exercise=${encodeURIComponent(key)}">${esc(l.progress)}</a>
  </div>`;
}
