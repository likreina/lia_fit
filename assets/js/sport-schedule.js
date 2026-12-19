import {scheduleDate,scheduleTime,scheduledProgramEntries} from './program-schedule.js';
import {sportPlanContract} from './sport-plan.js';

const entries = profile => Array.isArray(profile?.sportSchedule) ? profile.sportSchedule : [];
const matched = (entry,op) => entry.date===op.date && entry.sport===op.sport;
const validId = id => typeof id==='string' && /^sp-slot-[a-z0-9-]{1,70}$/.test(id);
export function validSportSchedule(rows){
  if(!Array.isArray(rows)||rows.length>10000)return false;
  const ids=new Set();
  for(const row of rows){
    if(!row||!validId(row.id)||ids.has(row.id)||sportPlanContract(row.sport)?.version!==1||
      !scheduleDate(row.date)||!scheduleTime(row.time)||
      ('fact' in row&&(typeof row.fact!=='string'||!row.fact)))return false;
    ids.add(row.id);
  }
  return true;
}
export function updateSportSchedule(profile,op){
  const rows=entries(profile),old=rows.find(row=>row.id===op.id);
  if(old?.fact || (old?.date??null)!==op.fromDate || (old?.time??null)!==op.fromTime)return profile;
  if(op.date===null)return old?{...profile,sportSchedule:rows.filter(row=>row!==old)}:profile;
  if(old&&old.sport!==op.sport)return profile;
  const row={id:op.id,sport:op.sport,date:op.date,time:op.time};
  if(!validSportSchedule([row]))return profile;
  return {...profile,sportSchedule:old?rows.map(r=>r===old?row:r):[...rows,row]};
}
export function completeSportOccurrence(profile,op){
  if(!op?.a || typeof op.a.id!=='string' || !op.a.id)return profile;
  const rows=entries(profile), entry=rows.find(r=>r.id===op.id);
  if((profile?.acts||[]).some(a=>a.id===op.a.id) || entry?.fact===op.a.id) return profile;
  if(!validId(op.id)||!scheduleDate(op.a.date)||sportPlanContract(op.a.sport)?.version!==1 ||
    (entry && entry.sport!==op.a.sport))return profile;
  const acts=[...(profile?.acts||[]),op.a];
  // A concurrent move/cancel/completion must not erase a different real activity.
  // Never overwrite a completed link or complete a moved slot from the prior date.
  if(!entry||entry.fact||!matched(entry,op.a))return {...profile,acts};
  return {...profile,acts,sportSchedule:rows.map(r=>r===entry?{...r,fact:op.a.id}:r)};
}
export function sportScheduleEntries(profile){
  return entries(profile).filter(r=>!r.fact).map(r=>({...r,key:r.id}));
}

export function allScheduleEntries(profile){
  return [...scheduledProgramEntries(profile).map(r=>({...r,sport:'strength'})),...sportScheduleEntries(profile)]
    .sort((a,b)=>a.date.localeCompare(b.date)||(a.time||'24:00').localeCompare(b.time||'24:00')||a.key.localeCompare(b.key));
}
export function nextScheduledToday(profile,date,time){
  const minutes = value => Number(value.slice(0,2))*60+Number(value.slice(3));
  const distance = row => row.time && scheduleTime(time) ? Math.abs(minutes(row.time)-minutes(time)) : Infinity;
  return allScheduleEntries(profile).filter(row=>row.date===date).sort((a,b)=>distance(a)-distance(b))[0]??null;
}
