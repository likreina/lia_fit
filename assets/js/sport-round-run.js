// One plan revision and one chronological cursor. A skipped/partial round
// and rest advancement never increment the full count.
/** @typedef {{id?:string,work:number,rest?:number,repeat?:number,label?:string}} RoundPrescription */
/** @typedef {{rowId:string,occurrence:number,status:'full'|'partial'|'skipped',work?:number,rest?:number}} ObservedRound */
/** @typedef {{observed?:ObservedRound[],index:number,phase:'work'|'rest'|'done',started:number|null,full:number,partial:number,skipped:number}} RoundRun */
/** @typedef {'start'|'advance'|'full'|'partial'|'skipped'} RoundAction */
/** @returns {RoundRun} */
export const initialRoundRun=()=>({index:0,phase:'work',started:null,full:0,partial:0,skipped:0});
/** @param {RoundPrescription[]} rows */
export const totalRounds=rows=>rows.reduce((n,r)=>n+(r.repeat??1),0);
/** @param {RoundPrescription[]} rows @param {number} index */
export function roundAt(rows,index) {
  if (!Number.isInteger(index) || index<0) return null;
  for (const [i,row] of rows.entries()) {
    const n=row.repeat??1;
    if (index<n) return {row,group:i,repeat:index+1};
    index-=n;
  }
  return null;
}
/** @param {RoundPrescription[]} rows @param {RoundRun|null|undefined} s */
export function validRoundRun(rows,s) {
  const total=totalRounds(rows);
  return !!s && ['work','rest','done'].includes(s.phase) &&
    ['index','full','partial','skipped'].every(k=>Number.isInteger(s[k]) && s[k]>=0 && s[k]<=total) &&
    (s.started===null || Number.isSafeInteger(s.started) && s.started>=0) &&
    (s.phase==='done'?s.index===total:s.index<total) &&
    s.full+s.partial+s.skipped===s.index+(s.phase==='rest'?1:0) &&
    (s.phase!=='rest' || s.index+1<total && roundAt(rows,s.index)?.row.rest>0) &&
    validObserved(rows,s);
}
function validObserved(rows,s){
  if(s.observed===undefined)return true; // legacy counters are not per-round facts
  if(!Array.isArray(s.observed)||s.observed.length>s.full+s.partial+s.skipped)return false;
  const seen=new Set(), positions=new Map(rows.map((row,i)=>[row.id,{row,i}]));
  const starts=[];let offset=0;
  const statuses={full:0,partial:0,skipped:0};
  for(const row of rows){starts.push(offset);offset+=row.repeat??1;}
  const measured=v=>v===undefined||Number.isSafeInteger(v)&&v>=0;
  for(const fact of s.observed){
    const match=positions.get(fact?.rowId);
    if(!match||!Number.isSafeInteger(fact.occurrence)||fact.occurrence<1||fact.occurrence>(match.row.repeat??1)||
      starts[match.i]+fact.occurrence-1>=s.index+(s.phase==='rest'?1:0)||
      !Object.hasOwn(statuses,fact.status)||!measured(fact.work)||!measured(fact.rest)||
      fact.status==='full'&&!(fact.work>=match.row.work)||
      fact.status==='skipped'&&(fact.work!==undefined||fact.rest!==undefined)||
      fact.rest!==undefined&&!match.row.rest)return false;
    const key=JSON.stringify([fact.rowId,fact.occurrence]);
    if(seen.has(key)||++statuses[fact.status]>s[fact.status])return false;
    seen.add(key);
  }
  return true;
}

export function observedRoundReview(rows,state){
  if(!validRoundRun(rows,state))return [];
  const definitions=new Map(rows.map(row=>[row.id,row]));
  return (state.observed??[]).map(fact=>({fact,row:definitions.get(fact.rowId)}));
}
/** @param {RoundRun} s @param {number} now */
export const elapsedRound=(s,now)=>s.started===null?0:Math.max(0,Math.floor((now-s.started)/1000));
/** @param {RoundPrescription[]} rows @param {RoundRun} s @param {RoundAction} action @param {number} now @returns {RoundRun} */
export function stepRoundRun(rows,s,action,now) {
  if (!validRoundRun(rows,s) || !Number.isSafeInteger(now) || now<0 || s.phase==='done') return s;
  const {row,repeat}=roundAt(rows,s.index);
  if (action==='start' && s.started===null) return {...s,started:now};
  /** @param {RoundRun} result @returns {RoundRun} */
  function next(result) {
    const index=s.index+1;
    return {...result,index,phase:index<totalRounds(rows)?'work':'done',started:null};
  }
  if (s.phase==='rest') {
    if(action!=='advance')return s;
    const observed=s.started===null?s.observed:s.observed?.map(fact=>fact.rowId===row.id&&fact.occurrence===repeat
      ? {...fact,rest:elapsedRound(s,now)}:fact);
    return next(observed?{...s,observed}:s);
  }
  if (action!=='full' && action!=='partial' && action!=='skipped' || action==='full' && elapsedRound(s,now)<row.work) return s;
  /** @type {ObservedRound|undefined} */
  const fact=row.id?{rowId:row.id,occurrence:repeat,status:action,
    ...(action!=='skipped'&&s.started!==null?{work:elapsedRound(s,now)}:{})}:undefined;
  const result={...s,[action]:s[action]+1,...(fact?{observed:[...(s.observed??[]),fact]}:{})};
  if (action!=='skipped' && row.rest>0 && s.index+1<totalRounds(rows)) return {...result,phase:'rest',started:now};
  return next(result);
}
