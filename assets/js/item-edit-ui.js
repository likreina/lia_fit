import {patchItem} from './workout-patch.js';
import {t,tr} from './i18n.js';
import {resolve} from './exercises.js';
import {inspectWorkoutRowEdit} from './v2/workout-edit-diff.js';
// Правка одной записи упражнения — без открытия всей тренировки.
import {num,fmt,dShort,dLong,gymName,weightPolicy,ndOf,ndAmb} from './core.js';

const $=s=>document.querySelector(s);
let C=null,ieRef=null;
const values=()=>Object.fromEntries(['w','r','s','l','n'].map(k=>[k,$('#ie_'+k).value]));
const stale=w=>{
  if(w&&ieRef.items===JSON.stringify(w.items))return false;
  $('#ie_err').textContent=tr('Запись изменилась. Закрой форму и открой тренировку заново.');
  return true;
};
const active=(sel,key)=>$(sel)?.dataset[key];
function applyControls(){
  const {policy}=ieRef;
  const total=active('#ie_wt [aria-pressed=true]','iwt')==='total';
  const count=Number(active('#ie_nd [aria-pressed=true]','ind'));
  $('#ie_ndf').hidden=total||!policy.countSelectable;
  const side=policy.side==='leg'?'Вес на ногу':policy.side==='arm'?'Вес на руку':null;
  $('#ie_w_label').textContent=tr(total?'Вес, кг':policy.input==='implement'||policy.carry&&policy.countSelectable?'Вес одной гантели, кг':side||'Вес, кг');
  const w=num($('#ie_w').value), load=$('#ie_load');
  load.hidden=!policy.carry||w==null||(!total&&!count);
  load.textContent=load.hidden?'':t('На рабочую ногу: {0} кг',fmt(w*(total?1:count)));
}
export function openIE(wid,ii,ex){const w=C.W().find(x=>x.id===wid);if(!w)return;
  if(w.items?.[ii]?.ex!==ex)return;
  const it=w.items[ii];ieRef={wid,ii,items:JSON.stringify(w.items)};
  $('#ievt').textContent=it.ex;$('#ievt').dataset.kicker=tr('Изменить запись');$('#iesub').textContent=`${dLong(w.date)} · ${gymName(w.gym)}`;
  $('#ie_w').value=it.w!=null?fmt(it.w):'';$('#ie_s').value=it.s??'';$('#ie_r').value=it.r??'';$('#ie_l').value=it.l||'';$('#ie_n').value=it.n??'';
  const policy=ieRef.policy=weightPolicy(it), r=resolve(it), wt=policy.wt;
  $('#ie_wt').innerHTML=C.wtSeg(it.ex,wt,'data-iwt');
  $('#ie_wtf').hidden=!!policy.fixedCount;
  const mode=$('#ie_wt [data-iwt=one]');
  if(policy.carry&&policy.countSelectable&&mode)mode.textContent=tr('За гантель');
  const count=policy.count??(ndAmb(it)?null:ndOf(it));
  for(const x of $('#ie_nd').children){
    x.disabled=r.p.sp===1&&x.dataset.ind==='2';
    x.setAttribute('aria-pressed',String(+x.dataset.ind===count));
  }
  $('#ie_r_label').textContent=tr(policy.carry||r.uni&&policy.side==='leg'?'Повторы на ногу':'Повторов');
  $('#ie_options').open=false;
  $('#ie_band').hidden=!(r.vid==='band'||it.band||it.l);
  ieRef.before=values();ieRef.wt=active('#ie_wt [aria-pressed=true]','iwt');
  applyControls();
  $('#ie_err').textContent='';C.openOv($('#iev'));(C.mob.matches?$('#ievt'):$('#ie_w')).focus({preventScroll:true})}
export function initItemEdit(ctx){C=ctx;
for(const [id,attr] of [['ie_wt','iwt'],['ie_nd','ind']]){
  $('#'+id).addEventListener('click',e=>{
    const b=e.target.closest('[data-'+attr+']');if(!b||b.disabled)return;
    for(const x of b.parentElement.children)x.setAttribute('aria-pressed',String(x===b));
    applyControls();
  });
}
$('#ie_w').addEventListener('input',applyControls);
$('#ie_cancel').onclick=()=>C.dismiss($('#iev'));
$('#ie_all').onclick=()=>{const w=C.W().find(x=>x.id===ieRef?.wid);C.closeOv($('#iev'));if(w)setTimeout(()=>C.openEd(w,false),C.RM()?0:240)};
$('#ie_del').onclick=()=>{const w=C.W().find(x=>x.id===ieRef.wid);if(stale(w)||!confirm(tr('Удалить упражнение из тренировки?')))return;const it=w.items[ieRef.ii];
  const items=w.items.filter((_,i)=>i!==ieRef.ii);
  if(!C.record(items.length?{t:'up',w:{...w,items}}:{t:'del',id:w.id},$('#ie_err')))return;C.closeOv($('#iev'));
  C.flash(`«${it.ex}» от ${dShort(w.date)} удалено`,{label: 'Вернуть',fn:()=>{
    const latest=C.W().find(x=>x.id===w.id);
    if(items.length?JSON.stringify(latest?.items)!==JSON.stringify(items):!!latest){
      C.flash(tr('Запись изменилась. Закрой форму и открой тренировку заново.'));return;
    }
    C.change({t:'up',w:latest?{...latest,items:w.items}:w});
  }})};
$('#ieform').addEventListener('submit',e=>{e.preventDefault();const w=C.W().find(x=>x.id===ieRef?.wid);if(!w)return;
  if(stale(w))return;
  const it=w.items[ieRef.ii],items=[...w.items];
  const raw=Object.fromEntries(Object.entries(values()).filter(([k,v])=>ieRef.before[k]!==v));
  const {delta,message}=inspectWorkoutRowEdit(it,raw);
  if(delta&&delta.w!=null&&(delta.w<0||delta.w>500)){
    $('#ie_err').textContent=tr('Проверь вес');$('#ie_w').focus();return;
  }
  const s=num(raw.s);
  if(!delta||('s' in raw&&(it.sets?.length||!Number.isInteger(s)||s<=0))){
    $('#ie_err').textContent=message||tr('Проверь поля:')+' '+tr('Подходы');return;
  }
  if('s' in raw)delta.s=s;
  if('l' in raw)delta.l=raw.l.trim();
  const mode=$('#ie_wt [aria-pressed=true]')?.dataset.iwt;
  if(mode!==ieRef.wt)delta.wt=mode==='total'?'total':ieRef.policy.carry&&ieRef.policy.countSelectable?'arm':C.limbOf(it.ex)||(ieRef.policy.wt!=='total'?ieRef.policy.wt:'arm');
  const nd=Number($('#ie_nd [aria-pressed=true]')?.dataset.ind);
  if(!$('#ie_ndf').hidden&&nd&&(ndAmb(it)||nd!==ndOf(it)))delta.nd=nd;
  items[ieRef.ii]=patchItem(it,delta);
  if(JSON.stringify(items)===ieRef.items){C.closeOv($('#iev'));return}
  if(!C.record({t:'up',w:{...w,items}},$('#ie_err')))return;
  C.closeOv($('#iev'));C.receipt('Запись обновлена')});
}
