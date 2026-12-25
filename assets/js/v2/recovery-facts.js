import {addDays,cycleLoad} from '../cycle.js';
import {moodCount,SCALES} from '../wellness.js';
import {tonOf} from '../core.js';

export const RECOVERY_DAYS=28;
export const RECOVERY_MARKS=7;
export const RECOVERY_WORKOUTS=3;
export const PERIOD_WORKOUTS=2;
export const PERIOD_KEEP=0.9;

// Вывод «В месячные объём не просел» (docs/architecture/CALCULATIONS.md). null — вывода нет.
export function periodVolume(cycle,workouts,from,to){
  if(!cycle?.on)return null;
  const spans=(cycle.periods||[]).map(p=>({start:p.start,end:p.end||addDays(p.start,(cycle.plen||5)-1)}));
  const span=spans.filter(p=>p.start>=from&&p.end<=to).sort((a,b)=>a.start<b.start?1:-1)[0];
  if(!span)return null;
  const inside=date=>spans.some(p=>date>=p.start&&date<=p.end);
  const loads=workouts.filter(w=>!w.arch&&w.date<=to)
    .map(w=>({date:w.date,ton:(w.items||[]).reduce((sum,item)=>sum+(tonOf(item)||0),0)})).filter(w=>w.ton>0);
  const during=loads.filter(w=>w.date>=span.start&&w.date<=span.end).map(w=>w.ton);
  const other=loads.filter(w=>w.date.slice(0,7)===span.start.slice(0,7)&&!inside(w.date)).map(w=>w.ton);
  if(during.length<PERIOD_WORKOUTS||other.length<PERIOD_WORKOUTS)return null;
  const mean=list=>list.reduce((sum,x)=>sum+x,0)/list.length;
  if(mean(during)<mean(other)*PERIOD_KEEP)return null;
  return {...span,n:during.length,min:Math.min(...during),max:Math.max(...during)};
}

// View model only. No Date.now, locale, storage or new strength calculation.
export function recoveryFacts(well,cycle,workouts,to){
  const from=addDays(to,1-RECOVERY_DAYS);
  const oldest=Object.entries(well.days).filter(([,r])=>r.mood!=null||SCALES.some(([k])=>r[k]!=null)).map(([date])=>date).sort()[0];
  const trained=new Set(workouts.filter(w=>!w.arch).map(w=>w.date));
  const days=Array.from({length:RECOVERY_DAYS},(_,i)=>{
    const date=addDays(from,i), record=well.days[date];
    return {date,mood:record?.mood??null,trained:trained.has(date),scales:Object.fromEntries(SCALES.map(([key])=>[key,record?.[key]??null]))};
  });
  const marked=Object.values(moodCount(well,from,to)).reduce((sum,n)=>sum+n,0);
  const scaled=days.filter(row=>Object.values(row.scales).some(v=>v!=null)).length;
  const observations=days.filter(row=>row.mood!=null||Object.values(row.scales).some(v=>v!=null)).length;
  // Use the existing personal-best reference and comparison method, never rebase it
  // to an arbitrary visible window. Availability only (7/3) is the accepted view gate.
  const strength=observations>=RECOVERY_MARKS?cycleLoad(cycle,workouts.filter(w=>!w.arch),well):null;
  return {from,to,oldest,days,marked,scaled,observations,strength,cycleOn:Boolean(cycle.on),period:periodVolume(cycle,workouts,from,to),
    scaleCounts:Object.fromEntries(SCALES.map(([k])=>[k,days.filter(row=>row.scales[k]!=null).length]))};
}
