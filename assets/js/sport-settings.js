import {SPORTS_PICK,mySports} from './session.js';
import {validSportMetricGoal} from './sport-goals.js';

const validId=id=>SPORTS_PICK.some(s=>s.id===id);
const defaultSport=id=>({id,exp:'',freq:2,coach:false});
const allowed={
  exp:(_id,x)=>typeof x==='string'&&x.length<=40,
  freq:(_id,x)=>Number.isInteger(x)&&x>=1&&x<=7,
  coach:(_id,x)=>typeof x==='boolean',
  goal:(_id,x)=>typeof x==='string'&&x.length<=80,
  metricGoal:(id,x)=>x===null||validSportMetricGoal(id,x),
};
export const sportSettings=(profile,id)=>mySports(profile).find(x=>x.id===id) ??
  (Array.isArray(profile?.sportPrefs)?profile.sportPrefs.find(x=>x?.id===id):null) ?? defaultSport(id);
export function changesForSport(profile,id,patch) {
  if (!validId(id)) return [];
  const prior=sportSettings(profile,id);
  return Object.entries(patch).flatMap(([key,to])=>Object.hasOwn(allowed,key)&&allowed[key](id,to)&&
    JSON.stringify(prior[key]??null)!==JSON.stringify(to)?[{id,key,from:prior[key]??null,to}]:[]);
}
// Add/remove only selections the current editor changed. Preserve newer settings
// for other sports, and keep inactive answers without treating them as selected.
export function applySportSettings(profile={},op={}) {
  const before=mySports(profile), add=Array.isArray(op.add)?op.add:[], remove=Array.isArray(op.remove)?op.remove:[];
  const chosen=[...new Set([...before.map(x=>x.id),...add.filter(validId)])].filter(id=>!remove.includes(id));
  if (!chosen.length) return profile;
  const archived=Array.isArray(profile.sportPrefs)?profile.sportPrefs.filter(x=>validId(x?.id)):[];
  const settings=new Map([...archived,...before].map(x=>[x.id,x]));
  for (const id of chosen) if (!settings.has(id)) settings.set(id,defaultSport(id));
  for (const item of Array.isArray(op.changes)?op.changes:[]) {
    if (!item || !validId(item.id) || !Object.hasOwn(allowed,item.key) || !allowed[item.key](item.id,item.to)) continue;
    const sport=settings.get(item.id)??defaultSport(item.id);
    if (JSON.stringify(sport[item.key]??null)!==JSON.stringify(item.from??null)) continue;
    settings.set(item.id,{...sport,[item.key]:item.to});
  }
  return {...profile,sports:chosen.map(id=>settings.get(id)),sportPrefs:[...settings.values()].filter(s=>!chosen.includes(s.id))};
}

// Варианты анкеты «Опыт» и «Как тренируюсь» — общие для сайта и приложения iPhone
export const EXP = [['new', 'Только начинаю'], ['y1', 'До года'], ['y3', '1–3 года'], ['y3p', 'Больше 3 лет']];
export const MODES = [['self', 'Самостоятельно'], ['program', 'По программе тренера']];
