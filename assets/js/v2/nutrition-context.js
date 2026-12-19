import {num} from '../core.js';
import {plan,ageAt} from '../nutrition.js';
export function createNutritionContext({getBody,getProfile,today}){
function lastBW(){const L=getBody().filter(m=>m.w>0).sort((a,b)=>a.date<b.date?-1:1);return L.length?L[L.length-1].w:null}
function nutPlan(){const PR=getProfile(),w=num(PR.w)||lastBW();
  return w?plan({sex:PR.sex,age:ageAt(PR.by,today()),height:num(PR.h),weight:w,bf:num(PR.bf),act:+PR.act||1.375,goal:PR.goal||'keep',rate:+PR.rate||.5,formula:PR.f||'mifflin'}):{formula:null}}
  return {lastBW,nutPlan};
}
