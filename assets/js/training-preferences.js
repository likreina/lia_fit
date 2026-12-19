// Narrow operations: one preference, not one snapshot of all settings.
const scalar=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
const seconds=n=>Number.isInteger(n)&&scalar(n,1,3600);
const validKey=k=>typeof k==='string'&&k.length>0&&k.length<=500&&!['__proto__','constructor','prototype'].includes(k);
const scalarKey={autoRest:x=>typeof x==='boolean',restSeconds:seconds,
  todayFood:x=>['auto','show','hide'].includes(x),todayWater:x=>['auto','show','hide'].includes(x),
  todayMood:x=>['show','hide'].includes(x)};
const individual={restByVariant:seconds,stepByMachine:x=>scalar(x,Number.MIN_VALUE,50)};
const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
export function validTrainingPreference(pref,key,value) {
  if (Object.hasOwn(scalarKey,pref)) return key===null&&(value===null||scalarKey[pref](value));
  return Object.hasOwn(individual,pref)&&validKey(key)&&(value===null||individual[pref](value));
}
export function validTrainingPreferences(prefs) {
  if (!object(prefs)) return false;
  return Object.entries(prefs).every(([kind,part])=>Object.hasOwn(individual,kind)?
    object(part)&&Object.keys(part).length<=4000&&Object.entries(part).every(([k,v])=>validTrainingPreference(kind,k,v)):
    validTrainingPreference(kind,null,part));
}
export function readTrainingPreference(profile,pref,key=null) {
  const p=profile?.trainingPreferences;
  if (!object(p)||!Object.hasOwn(p,pref)) return undefined;
  if (key===null) return validTrainingPreference(pref,key,p[pref])?p[pref]:undefined;
  const part=p[pref],value=object(part)&&Object.hasOwn(part,key)?part[key]:undefined;
  return validTrainingPreference(pref,key,value)?value:undefined;
}
export function trainingPreferenceOp(profile,pref,key,value) {
  if (!validTrainingPreference(pref,key,value)) return null;
  const prior=readTrainingPreference(profile,pref,key);
  if (prior===value) return null;
  return {t:'training-pref',pref,key,value,prior:prior===undefined?[]:[prior]};
}
export function applyTrainingPreference(profile,op) {
  if (!op||!validTrainingPreference(op.pref,op.key,op.value)||!Array.isArray(op.prior)||op.prior.length>1||
    op.prior.length===1&&!validTrainingPreference(op.pref,op.key,op.prior[0])) return profile;
  const current=readTrainingPreference(profile,op.pref,op.key);
  if (current!==op.prior[0]||current===op.value) return profile;
  const old=profile?.trainingPreferences??{};
  if (!validTrainingPreferences(old)) return profile;
  const next={...old,[op.pref]:op.key===null?op.value:{...old[op.pref],[op.key]:op.value}};
  return validTrainingPreferences(next)?{...profile,trainingPreferences:next}:profile;
}
