import {addDays,cycleLoad} from '../cycle.js';
import {moodCount,SCALES} from '../wellness.js';

export const RECOVERY_DAYS=28;
export const RECOVERY_MARKS=7;
export const RECOVERY_WORKOUTS=3;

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
  return {from,to,oldest,days,marked,scaled,observations,strength,cycleOn:Boolean(cycle.on),
    scaleCounts:Object.fromEntries(SCALES.map(([k])=>[k,days.filter(row=>row.scales[k]!=null).length]))};
}
