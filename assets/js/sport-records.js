// Personal best comparisons across clearly comparable records. Do not use
// estimates, aggregate duration or other exercises to fill an unknown result.
import {sportOf} from './session.js';

const pos=x=>typeof x==='number' && Number.isFinite(x) && x>0;
const clean=x=>typeof x==='string'?x.trim().replace(/\s+/gu,' '):'';
const norm=x=>clean(x).toLowerCase();
const lower=(a,b)=>a.value<b.value;
const higher=(a,b)=>a.value>b.value || (a.value===b.value && (a.extra??0)>(b.extra??0));
const tie=(a,b)=>(a.date.localeCompare(b.date)||String(a.id).localeCompare(String(b.id)))<0;
export function comparableSportRecords(sessions,sport) {
  const config=sportOf(sport);
  const records=new Map();
  const add=(keys,v,better)=>{
    const key=JSON.stringify(keys);
    const old=records.get(key);
    if (!old) {records.set(key,{best:v,seen:new Set([v.id])});return;}
    old.seen.add(v.id);
    if (better(v,old.best) || !better(old.best,v)&&tie(v,old.best)) old.best=v;
  };
  for (const s of sessions) {
    if (s.sport!==sport || !s.id || typeof s.date!=='string' || s.legacy) continue;
    const base={id:s.id,date:s.date,kind:s.kind};
    for (const b of s.blocks||[]) {
      if (b.kind==='intervals' && config.metrics.includes('pace')) for (const i of b.items||[]) {
        if (!pos(i.m)||!pos(i.s)) continue;
        const pool=sport==='swim'&&s.kind!=='open'?s.pool:null, style=clean(i.style);
        if (sport==='swim' && (!style || s.kind!=='open' && !pos(pool))) continue;
        add(['time',s.kind,i.m,pool,style],{...base,metric:'time',m:i.m,pool,style,value:i.s},lower);
      }
      if (b.kind==='holds' && config.metrics.includes('hold')) for (const i of b.items||[]) {
        const label=clean(i.name);
        if (!pos(i.s) || !label || norm(label)==='удержание' || norm(label)==='hold') continue;
        add(['hold',s.kind,norm(label)],{...base,metric:'hold',label,value:i.s},higher);
      }
      if (b.kind!=='rounds'||!config.metrics.includes('rounds')||!pos(b.n)) continue;
      const task=clean(b.task), fmt=b.mode||'fixed';
      if (sport==='combat' && fmt==='fixed' && pos(b.work) && Number.isFinite(b.rest) && b.rest>=0) {
        add(['combat',s.kind,b.work,b.rest],{...base,metric:'rounds',mode:fmt,work:b.work,rest:b.rest,value:b.n},higher);
      } else if (['hiit','crossfit'].includes(sport) && task && pos(b.work)) {
        if (fmt==='amrap') add([fmt,s.kind,norm(task),b.work],{...base,metric:'rounds',mode:fmt,label:task,work:b.work,value:b.n,extra:b.reps??0},higher);
        if (fmt==='fortime') add([fmt,s.kind,norm(task),b.n],{...base,metric:'time',mode:fmt,label:task,rounds:b.n,value:b.work},lower);
      }
    }
  }
  return [...records.values()].filter(r=>r.seen.size>=2).map(r=>r.best)
    .sort((a,b)=>b.date.localeCompare(a.date)||String(a.id).localeCompare(String(b.id)));
}
