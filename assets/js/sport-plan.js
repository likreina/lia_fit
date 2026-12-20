// Versioned prescription for one non-strength session. Recording blocks remain facts.
import {SPORTS} from './session.js';

const version = 1;
const MAX_ROWS = 1000;
const count = (x,max) => Number.isInteger(x) && x >= 1 && x <= max;
const quantity = (x,max) => typeof x === 'number' && Number.isFinite(x) && x > 0 && x <= max;
const seconds = x => count(x,86400);
const metres = x => quantity(x,1e6);
const name = x => typeof x === 'string' && x.trim().length > 0 && x.length <= 120;
const opt = (x,fn) => x === undefined || fn(x);

export const PLAN_ROW_TYPES = Object.freeze({
  intervals: Object.freeze({units:Object.freeze({m:'m',s:'s',rest:'s'}),check:r =>
    (r.s !== undefined || r.m !== undefined) && opt(r.s,seconds) && opt(r.m,metres) &&
    opt(r.rest,x=>x===0||seconds(x)) && opt(r.repeat,x=>count(x,100)) &&
    opt(r.label,name)}),
  rounds: Object.freeze({units:Object.freeze({work:'s',rest:'s'}),check:r =>
    seconds(r.work) && opt(r.rest,x=>x===0||seconds(x)) && opt(r.repeat,x=>count(x,100)) &&
    opt(r.label,name)}),
  holds: Object.freeze({units:Object.freeze({s:'s',rest:'s'}),check:r =>
    seconds(r.s) && name(r.label) && opt(r.rest,x=>x===0||seconds(x))}),
});
export function sportPlanContract(sport) {
  const entry = SPORTS.find(x=>x.id===sport && !x.legacy);
  if (!entry) return null;
  if (entry.plan === 'sets') return {version:0, rows:['sets'], distanceUnit:null, pool:false};
  const rows = entry.blocks.filter(kind=>Object.hasOwn(PLAN_ROW_TYPES,kind));
  return rows.length ? {version,rows,distanceUnit:entry.du||null,pool:entry.pool===true} : null;
}

export function validateSportPlan(data) {
  if (!data || typeof data !== 'object' || data.v !== version) return ['version'];
  const contract = sportPlanContract(data.sport);
  if (contract?.version !== version) return ['sport'];
  const issues = [];
  if (data.poolM !== undefined && (!contract.pool || !quantity(data.poolM,200))) issues.push('poolM');
  const rows = data.rows;
  if (!Array.isArray(rows) || rows.length < 1 || rows.length > MAX_ROWS) return [...issues,'rows'];
  const ids = new Set();
  for (const [i,r] of rows.entries()) {
    if (!r || !name(r.id) || ids.has(r.id) || !contract.rows.includes(r.kind) || !PLAN_ROW_TYPES[r.kind].check(r))
      issues.push('rows.'+i);
    if (r && name(r.id)) ids.add(r.id);
  }
  return issues;
}

// For legacy programs the existing strength editor and backup validator stay authoritative.
// Read-only classification does not mutate their row array, IDs, or set descriptors.
export function readCoachPlan(data) {
  if (data?.v === version && !validateSportPlan(data).length) return {format:'session-v1',value:data};
  if (data?.v === undefined && (data?.sport === undefined || data.sport === 'strength') &&
      Array.isArray(data?.days) && data.days.length && data.days.every(d=>Array.isArray(d?.items))) {
    return {format:'sets-legacy',value:data};
  }
  return null;
}

// Profile storage is separate from executed activity and strength plans.
export const MAX_SPORT_PLANS = 200;
export function validSavedSportPlan(entry) {
  return !!entry && name(entry.id) && name(entry.rev) && name(entry.title) &&
    !validateSportPlan(entry.plan).length;
}
export function validSportPlans(list) {
  return Array.isArray(list) && list.length <= MAX_SPORT_PLANS &&
    list.every(validSavedSportPlan) && new Set(list.map(x=>x.id)).size === list.length;
}
// Replayed after sync conflicts. Compare the revision observed by the editor;
// concurrent edits of an unrelated plan never copy over the whole list.
export function upsertSportPlan(profile, op) {
  const list=profile?.sportPlans ?? [];
  if (!validSavedSportPlan(op?.entry) || !validSportPlans(list)) return profile;
  const i=list.findIndex(x=>x.id===op.entry.id);
  if ((list[i]?.rev ?? null)!==op.from || op.entry.rev===op.from ||
      i<0 && list.length>=MAX_SPORT_PLANS) return profile;
  const next=[...list];
  if (i<0) next.push(op.entry);
  else next[i]=op.entry;
  return {...profile,sportPlans:next};
}

export function intervalPlanTotals(plan) {
  if (validateSportPlan(plan).length || plan.rows.some(r=>r.kind!=='intervals')) return null;
  const result={m:0,s:0,rest:0,n:0,distanceCount:0,timeCount:0};
  for (const row of plan.rows) {
    const count=row.repeat??1;
    result.n+=count;
    if (row.m!==undefined) {result.m+=row.m*count;result.distanceCount+=count;}
    if (row.s!==undefined) {result.s+=row.s*count;result.timeCount+=count;}
    result.rest+=(row.rest??0)*count;
  }
  return result;
}
