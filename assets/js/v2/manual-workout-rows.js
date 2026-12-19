import {fmt,num,weightPolicy,wtOf} from '../core.js';
import {catalogOf,profileOf} from '../muscles.js';
import {CATALOG} from '../catalog.js';
import {resolve as resolveEx} from '../exercises.js';

// Keep row rendering and labels together. Diary state and save handlers are
// injected; constructing or repainting a row cannot persist anything.
export function createManualWorkoutRows({query:$,getMuscles,getSnapshot,getKnown,exNames,hintFor,tr,t}){
  // Вес: «на 1 руку/ногу» или «общий»; рука это или нога — по справочнику, иначе по мышцам упражнения
  const LEGM=new Set(['quads','hams','adductors','calves','glutes','gmed']);
  function limbOf(ex){if(!ex)return null;const c=catalogOf(ex);if(c?.wt==='arm'||c?.wt==='leg')return c.wt;const p=profileOf(ex,getMuscles());if(!p)return null;
    let l=0,o=0;for(const [k,v] of Object.entries(p.m))LEGM.has(k)?l+=v:o+=v;return l>o?'leg':'arm'}
  const oneTxt=ex=>({leg:'на 1 ногу',arm:'на 1 руку'})[limbOf(ex)]||'на 1 руку/ногу';
  const wtSeg=(ex,wt,attr='data-wt')=>[['one',oneTxt(ex)],['total','общий']].map(([k,t])=>`<button type="button" ${attr}="${k}" aria-pressed="${(wt==='total')===(k==='total')}">${t}</button>`).join('');
  function setWt(row,wt,ex){for(const b of row.querySelectorAll('[data-wt]')){b.setAttribute('aria-pressed',(wt==='total')===(b.dataset.wt==='total'));if(b.dataset.wt==='one'&&ex!==undefined)b.textContent=oneTxt(ex)}
    if(wt&&wt!=='total')row.dataset.lw=wt}
  const readWt=(row,ex)=>{
    if(row.querySelector('[data-wt=total][aria-pressed=true]'))return 'total';
    const policy=weightPolicy({ex,wt:'arm'});
    return policy.carry&&policy.variant.startsWith('db')?'arm':limbOf(ex)||row.dataset.lw||'arm';
  };
  const rowExercise=row=>row.querySelector('.exs').value==='__new'?row.querySelector('.exn').value.trim():row.querySelector('.exs').value;
  function manualDumbbells(row){
    const ex=rowExercise(row), wt=readWt(row,ex), old=getSnapshot()?.byRow.get(row)?.item;
    const existing=old?.ex===ex&&wtOf(old)===wt?old:null;
    const fields={...existing,ex,wt,w:num(row.querySelector('.fw').value),n:row.querySelector('.fn').value};
    const resolved=resolveEx(fields), policy=weightPolicy(fields);
    const eligible=!!ex&&policy.countSelectable&&wt!=='total', chosen=+row.dataset.nd;
    const supported=resolved.p.sp===1;
    const value=policy.fixedCount&&wt==='arm'?(existing?.nd??(chosen===1||chosen===2?chosen:null)):eligible?(supported?1:chosen===1||chosen===2?chosen:policy.count??(existing?null:2)):null;
    return {eligible,value,supported,policy,resolved,wt};
  }
  function refreshDumbbells(row){
    const {eligible,value,supported,policy,resolved,wt}=manualDumbbells(row);
    row.querySelector('.fnd').hidden=!eligible;
    for(const b of row.querySelectorAll('[data-fnd]')){b.disabled=supported&&b.dataset.fnd==='2';b.setAttribute('aria-pressed',String(+b.dataset.fnd===value))}
    row.querySelector('.fwt').hidden=!!policy.fixedCount;
    row.querySelector('[data-wt=one]').textContent=tr(policy.carry&&policy.countSelectable?'За гантель':oneTxt(rowExercise(row)));
    const label=wt==='total'?'Вес, кг':policy.input==='implement'?'Вес одной гантели, кг':policy.side==='arm'?'Вес на руку':policy.side==='leg'?'Вес на ногу':'Вес, кг';
    row.querySelector('.fwl').textContent=tr(label);
    row.querySelector('.fw').setAttribute('aria-label',tr(label));
    const rlabel=policy.carry||resolved.uni&&policy.side==='leg'?'Повторы на ногу':'Повторов';
    row.querySelector('.frl').textContent=tr(rlabel);
    row.querySelector('.fr').setAttribute('aria-label',tr(rlabel==='Повторов'?'Повторов в подходе':rlabel));
    const level=row.querySelector('.fl');
    level.closest('label').hidden=resolved.vid!=='band'&&!level.value;
    const weight=num(row.querySelector('.fw').value), load=row.querySelector('.fload');
    load.hidden=!policy.carry||weight==null||(wt!=='total'&&!value);
    load.textContent=load.hidden?'':t('На рабочую ногу: {0} кг',fmt(weight*(wt==='total'?1:value)));
  }

  // Only the fixed form structure is parsed. Saved exercise names, notes and weights stay text.
  const workoutRowTemplate=document.createElement('template');
  workoutRowTemplate.innerHTML=`<div class="row">
  <div class="top2"><span class="num"></span><select class="exs" aria-label="Упражнение"><option value="">Выбери упражнение…</option><option value="__new">+ Новое упражнение</option><optgroup label="Мои упражнения"></optgroup><optgroup label="Справочник"></optgroup></select><button type="button" class="ghost mv" data-mv="-1" aria-label="Переместить выше">↑</button><button type="button" class="ghost mv" data-mv="1" aria-label="Переместить ниже">↓</button><button type="button" class="ghost rm" aria-label="Убрать упражнение">✕</button></div>
  <div class="newx"><input type="text" class="exn" placeholder="Название нового упражнения" aria-label="Название нового упражнения"></div>
  <div class="f"><span class="lb fwl">Вес, кг</span><div class="stp"><button type="button" data-st="-0.5" aria-label="Вес меньше на 0,5" tabindex="-1">−</button><input class="fw" inputmode="decimal" aria-label="Вес, кг"><button type="button" data-st="0.5" aria-label="Вес больше на 0,5" tabindex="-1">+</button></div></div>
  <div class="f wfull mcf" hidden><span class="lb">Тренажёр</span><div class="mcrow"><select class="mcs" aria-label="Тренажёр"></select><button type="button" class="ghost sm mce" hidden>Настроить</button></div><p class="mcr note" aria-live="polite"></p></div>
  <div class="f fwt"><span class="lb">Вес считается</span><div class="seg" role="group" aria-label="Как считается вес"><button type="button" data-wt="one" aria-pressed="false"></button><button type="button" data-wt="total" aria-pressed="true">общий</button></div></div>
  <div class="f fnd" hidden><span class="lb">Гантели</span><div class="seg" role="group" aria-label="Гантели"><button type="button" data-fnd="1" aria-pressed="false">Одна</button><button type="button" data-fnd="2" aria-pressed="false">Две</button></div></div>
  <div class="f"><span class="lb">Подходы</span><div class="stp"><button type="button" data-st="-1" aria-label="Меньше подходов" tabindex="-1">−</button><input class="fs" inputmode="numeric" aria-label="Подходы"><button type="button" data-st="1" aria-label="Больше подходов" tabindex="-1">+</button></div></div>
  <div class="f"><span class="lb frl">Повторов</span><div class="stp"><button type="button" data-st="-1" aria-label="Меньше повторов" tabindex="-1">−</button><input class="fr" inputmode="numeric" aria-label="Повторов в подходе"><button type="button" data-st="1" aria-label="Больше повторов" tabindex="-1">+</button></div></div>
  <p class="note wide wfull fload" hidden></p>
  <label class="f wide wfull">Уровень / резинка<input class="fl" list="bandlist" placeholder="например, 5 ур или зелёная резинка"></label>
  <label class="f wide wfull">Заметка<input class="fn" placeholder="хват, ощущения…"></label>
  <p class="hint"></p></div>`;
  function workoutRow(it={}){
    const knownM=getKnown();
    const known=it.ex&&knownM.has(it.ex),inCat=it.ex&&!known&&catalogOf(it.ex)?.n===it.ex,isNew=it.ex&&!known&&!inCat;
    const wt=it.ex?(it.wt||catalogOf(it.ex)?.wt||wtOf(it)):'total';
    const row=workoutRowTemplate.content.firstElementChild.cloneNode(true);
    row.classList.toggle('new',!!isNew);
    const sel=row.querySelector('.exs'),[mine,catalog]=sel.querySelectorAll('optgroup');
    const option=(e)=>new Option(e,e,e===it.ex,e===it.ex);
    mine.append(...exNames().map(option));
    catalog.append(...CATALOG.filter(c=>!knownM.has(c.n)).map(c=>c.n).sort((a,b)=>a.localeCompare(b,'ru')).map(option));
    sel.value=isNew?'__new':it.ex||'';
    setWt(row,wt,it.ex||'');
    if(it.nd===1||it.nd===2)row.dataset.nd=String(it.nd);
    row.querySelector('.mcf').dataset.mc=it.mc||'';
    for(const [selector,v] of [['.exn',isNew?it.ex:''],['.fw',it.w==null?'':fmt(it.w)],['.fs',it.s??''],['.fr',it.r??''],['.fl',it.l??''],['.fn',[it.v,it.n].filter(Boolean).join(' · ')]])
      row.querySelector(selector).value=v;
    row.querySelector('.hint').textContent=known?hintFor(it.ex):'';
    row.querySelector('.fnd .lb').textContent=tr('Гантели');
    row.querySelector('.fnd .seg').setAttribute('aria-label',tr('Гантели'));
    row.querySelector('[data-fnd="1"]').textContent=tr('Одна');
    row.querySelector('[data-fnd="2"]').textContent=tr('Две');
    return row;
  }
  function renum(){[...$('#rows').children].forEach((r,i)=>r.querySelector('.num').textContent=i+1)}
  return {limbOf,wtSeg,setWt,readWt,manualDumbbells,refreshDumbbells,workoutRow,renum};
}
