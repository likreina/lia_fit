import {KIND_SPORT} from './session.js';

const whole=(value,min,max)=>Number.isInteger(value)&&value>=min&&value<=max;
const clean=value=>typeof value==='string'?value.trim().replace(/\s+/gu,' '):'';
const name=value=>clean(value).toLowerCase();
export const sportGoalKind=id=>['yoga','pilates'].includes(id)?'hold':id==='combat'?'rounds':null;
export function validSportMetricGoal(sport,x) {
  if (!x || !sportGoalKind(sport) || x.type!==sportGoalKind(sport)) return false;
  return x.type==='hold'?!!clean(x.movement)&&x.movement.length<=80&&whole(x.seconds,1,86400):
    KIND_SPORT[x.kind]==='combat'&&whole(x.count,1,100)&&whole(x.work,1,86400)&&whole(x.rest,0,86400);
}
export function sportMetricGoalProgress(sessions,sport,goal) {
  if (!validSportMetricGoal(sport,goal)) return null;
  let value=null;
  for (const s of sessions) {
    if (s.sport!==sport || s.legacy) continue;
    for (const b of s.blocks||[]) {
      if (goal.type==='hold' && b.kind==='holds') for (const i of b.items||[]) {
        if (name(i.name)===name(goal.movement)&&whole(i.s,1,86400)) value=Math.max(value??0,i.s);
      }
      if (goal.type==='rounds' && b.kind==='rounds' && s.kind===goal.kind &&
        b.work===goal.work && b.rest===goal.rest && whole(b.n,1,100)) value=Math.max(value??0,b.n);
    }
  }
  const target=goal.type==='hold'?goal.seconds:goal.count;
  return {value,target,done:value!==null&&value>=target};
}
