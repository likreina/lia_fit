// Правка одной записи упражнения — без открытия всей тренировки.
import {num,fmt,dShort,dLong,gymName,wtOf,ndOf} from './core.js';

const $=s=>document.querySelector(s);
let C=null,ieRef=null;
export function openIE(wid,ii,ex){const w=C.W().find(x=>x.id===wid);if(!w)return;
  // индекс мог сдвинуться, если тренировку меняли — ищем запись по названию
  if((w.items||[])[ii]?.ex!==ex)ii=(w.items||[]).findIndex(i=>i.ex===ex);if(ii<0)return;
  const it=w.items[ii];ieRef={wid,ii};
  $('#ievt').textContent=it.ex;$('#iesub').textContent=`${dLong(w.date)} · ${gymName(w.gym)}`;
  $('#ie_w').value=it.w!=null?fmt(it.w):'';$('#ie_s').value=it.s??'';$('#ie_r').value=it.r??'';$('#ie_l').value=it.l||'';$('#ie_n').value=[it.v,it.n].filter(Boolean).join(' · ');
  const wt=wtOf(it);$('#ie_wt').innerHTML=C.wtSeg(it.ex,wt,'data-iwt');$('#ie_wt').dataset.lw=wt==='total'?'':wt;{const n=ndOf(it);$('#ie_ndf').hidden=wt!=='arm';for(const x of $('#ie_nd').children)x.setAttribute('aria-pressed',+x.dataset.ind===n)}
  $('#ie_err').textContent='';C.openOv($('#iev'));(C.mob.matches?$('#ievt'):$('#ie_w')).focus({preventScroll:true})}
export function initItemEdit(ctx){C=ctx;
$('#ie_wt').addEventListener('click',e=>{const b=e.target.closest('[data-iwt]');if(!b)return;for(const x of b.parentElement.children)x.setAttribute('aria-pressed',x===b);$('#ie_ndf').hidden=b.dataset.iwt==='total'||(C.limbOf(ieRef&&C.W().find(w=>w.id===ieRef.wid)?.items?.[ieRef.ii]?.ex||'')||$('#ie_wt').dataset.lw||'arm')!=='arm'});
$('#ie_nd').addEventListener('click',e=>{const b=e.target.closest('[data-ind]');if(!b)return;for(const x of b.parentElement.children)x.setAttribute('aria-pressed',x===b)});
$('#ie_cancel').onclick=()=>C.dismiss($('#iev'));
$('#ie_all').onclick=()=>{const w=C.W().find(x=>x.id===ieRef?.wid);C.closeOv($('#iev'));if(w)setTimeout(()=>C.openEd(w,false),C.RM()?0:240)};
$('#ie_del').onclick=()=>{const w=C.W().find(x=>x.id===ieRef.wid);if(!w)return;const it=w.items[ieRef.ii];
  const items=w.items.filter((_,i)=>i!==ieRef.ii);
  C.change(items.length?{t:'up',w:{...w,items}}:{t:'del',id:w.id});C.closeOv($('#iev'));
  C.flash(`«${it.ex}» от ${dShort(w.date)} удалено`,{label: 'Вернуть',fn:()=>C.change({t:'up',w})})};
$('#ieform').addEventListener('submit',e=>{e.preventDefault();const w=C.W().find(x=>x.id===ieRef?.wid);if(!w)return;
  const s=num($('#ie_s').value),r=num($('#ie_r').value),wv=num($('#ie_w').value);
  if(!s||!r){$('#ie_err').textContent=`Укажи ${!s&&!r?'подходы и повторы':!s?'подходы':'повторы'}`;(!s?$('#ie_s'):$('#ie_r')).focus();return}
  if(wv!=null&&(wv<0||wv>500)){$('#ie_err').textContent='Проверь вес';$('#ie_w').focus();return}
  const it=w.items[ieRef.ii],items=[...w.items];
  items[ieRef.ii]={...it,s:Math.round(s),r:Math.round(r),w:wv,wt:$('#ie_wt [aria-pressed=true]').dataset.iwt==='total'?'total':C.limbOf(it.ex)||$('#ie_wt').dataset.lw||'arm',l:$('#ie_l').value.trim(),v:'',n:$('#ie_n').value.trim()};{const x=items[ieRef.ii],nb=$('#ie_nd [aria-pressed=true]');if(x.wt==='arm'&&nb&&!$('#ie_ndf').hidden){x.nd=nb.dataset.ind==='2'?2:1}else delete x.nd}
  C.change({t:'up',w:{...w,items}});C.closeOv($('#iev'));C.receipt('Запись обновлена')});
}
