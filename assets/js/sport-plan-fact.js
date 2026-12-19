// Compare a single completed/partially completed session with its own prescription.
// Slots are (rowId, occurrence); plan metrics are targets, never copied into actuals.
import {validSavedSportPlan} from './sport-plan.js';

const positive=(x,max)=>typeof x==='number' && Number.isFinite(x) && x>0 && x<=max;
const safeId=x=>typeof x==='string' && x.length>0 && x.length<=120;
export function intervalFactMetricsOk(x) {
  return !!x && (x.m!==undefined || x.s!==undefined) &&
    (x.m===undefined || positive(x.m,1e6)) &&
    (x.s===undefined || Number.isInteger(x.s) && positive(x.s,86400));
}

export function compareIntervalFacts(entry,fact) {
  return compareSportFacts(entry,fact,'intervals');
}
export function compareHoldFacts(entry,fact) {
  return compareSportFacts(entry,fact,'holds');
}
function compareSportFacts(entry,fact,kind) {
  if (!validSavedSportPlan(entry) || fact?.planId!==entry.id || fact.rev!==entry.rev ||
      fact.sport!==entry.plan.sport || !Array.isArray(fact.intervals) ||
      fact.intervals.length>10000 || entry.plan.rows.some(r=>r.kind!==kind)) return null;
  const plannedRows=new Map(entry.plan.rows.map(r=>[r.id,r]));
  const counts={planned:entry.plan.rows.reduce((n,r)=>n+(r.repeat??1),0),full:0,partial:0,skipped:0,
    unrecorded:0,extra:0,duplicate:0,invalid:0};
  const byRow=new Map(), included=[], ids=new Set();
  for (const x of fact.intervals) {
    const actual=intervalFactMetricsOk(x) && (kind!=='holds' || x.m===undefined && typeof x.label==='string' && x.label.trim() && x.s!==undefined);
    if (!safeId(x?.id) || x.status!==undefined && !['done','partial','skipped'].includes(x.status) ||
        (x.status==='skipped' ? x.m!==undefined || x.s!==undefined : !actual)) {
      counts.invalid++;
      continue;
    }
    if (ids.has(x.id)) {counts.duplicate++;continue;}
    ids.add(x.id);
    if (x.rowId===undefined && x.occurrence===undefined && x.status!=='skipped') {
      counts.extra++;
      included.push({fact:x,outcome:'extra'});
      continue;
    }
    const row=plannedRows.get(x.rowId);
    if (!row || !Number.isInteger(x.occurrence) || x.occurrence<1 || x.occurrence>(row.repeat??1)) {
      counts.invalid++;continue;
    }
    if (!byRow.has(row.id)) byRow.set(row.id,new Set());
    const occurrences=byRow.get(row.id);
    if (occurrences.has(x.occurrence)) {counts.duplicate++;continue;}
    occurrences.add(x.occurrence);
    const outcome=x.status==='skipped'?'skipped':x.status!=='partial' &&
      (row.s===undefined || x.s>=row.s) && (row.m===undefined || x.m>=row.m) ? 'full' : 'partial';
    counts[outcome]++;
    included.push({fact:x,row,outcome});
  }
  counts.unrecorded=counts.planned-counts.full-counts.partial-counts.skipped;
  return {counts,included};
}

// Use recorded interval blocks only. In particular do not infer a synthetic
// single interval from the session total or map rows to a plan by position.
export function recordedIntervals(act) {
  const items=[];
  if (!Array.isArray(act?.blocks)) return items;
  for (const [i,block] of act.blocks.entries()) {
    if (block?.kind!=='intervals' || !Array.isArray(block.items)) continue;
    for (const [j,metric] of block.items.entries()) {
      const m=metric?.m===0?undefined:metric?.m,s=metric?.s===0?undefined:metric?.s;
      if (intervalFactMetricsOk({m,s})) items.push({id:`${i}:${j}`,...(m===undefined?{}:{m}),...(s===undefined?{}:{s})});
    }
  }
  return items;
}

// Shared report view: group unrecorded repeats instead of creating placeholder
// measurements or making a large export proportional to the repeat limit.
export function intervalReviewRows(entry,review,unassigned=[]) {
  if (!review) return [];
  const groups=new Map(entry.plan.rows.map(r=>[r.id,[]]));
  const extras=[];
  for (const line of review.included) {
    if (line.row) groups.get(line.row.id).push(line);
    else extras.push({...line,count:1});
  }
  return [
    ...entry.plan.rows.flatMap((row,i)=>{
      const matched=groups.get(row.id).sort((a,b)=>a.fact.occurrence-b.fact.occurrence);
      const result=matched.map(line=>({...line,index:i+1,count:1}));
      const missing=(row.repeat??1)-matched.length;
      if (missing>0) result.push({row,index:i+1,count:missing,outcome:'unrecorded'});
      return result;
    }),
    ...extras,...unassigned.map(fact=>({outcome:'unassigned',fact,count:1})),
  ];
}

export function recordedHolds(act) {
  const items=[];
  for(const [i,block] of (Array.isArray(act?.blocks)?act.blocks:[]).entries()){
    if(block?.kind!=='holds'||!Array.isArray(block.items))continue;
    for(const [j,item] of block.items.entries())
      if(typeof item?.name==='string'&&item.name.trim()&&intervalFactMetricsOk({s:item.s}))
        items.push({id:`${i}:${j}`,label:item.name,s:item.s});
  }
  return items;
}
