import {esc} from '../core.js';
import {locale} from '../i18n.js';

const GLASS=250, MAX_BUTTONS=8;
const copy={
  ru:{title:'Вода',empty:'Вода не записана',ml:'мл',of:'из',glass:'Стакан',total:'Записано',plus:'Добавить 250 мл',plusTwo:'Добавить 500 мл',minus:'Убрать 250 мл',exact:'Нажми на стакан, чтобы добавить или убрать 250 мл.',part:'Неполный стакан'},
  en:{title:'Water',empty:'No water logged',ml:'ml',of:'of',glass:'Glass',total:'Logged',plus:'Add 250 ml',plusTwo:'Add 500 ml',minus:'Remove 250 ml',exact:'One glass is 250 ml. Tap to add or remove.',part:'Partial glass'},
  de:{title:'Wasser',empty:'Kein Wasser eingetragen',ml:'ml',of:'von',glass:'Glas',total:'Erfasst',plus:'250 ml hinzufügen',plusTwo:'500 ml hinzufügen',minus:'250 ml abziehen',exact:'Ein Glas entspricht 250 ml. Tippe zum Hinzufügen oder Entfernen.',part:'Teilweise gefülltes Glas'},
};
const drop='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/></svg>';
const nl=()=>copy[locale().slice(0,2)]||copy.ru;

export function waterGlassSlots(millilitres,target){
  const ml=Number.isFinite(millilitres)&&millilitres>0?millilitres:0,full=Math.floor(ml/GLASS),partial=ml%GLASS>0;
  // A trailing window is only a presentation bound. There is always an actionable next glass.
  const last=Math.max(full+1,Math.min(MAX_BUTTONS,Math.ceil((target||0)/GLASS)));
  const first=Math.max(1,last-MAX_BUTTONS+1);
  return Array.from({length:last-first+1},(_,i)=>{
    const index=i+first, filled=index<=full, part=partial&&index===full+1;
    return {index,state:filled?'true':part?'mixed':'false',delta:filled?-GLASS:GLASS};
  });
}
export function foodWaterHTML(millilitres,target){
  const t=nl(),format=new Intl.NumberFormat(locale(),{maximumFractionDigits:2});
  const state=millilitres==null?'missing':millilitres===0?'zero':'logged';
  const text=state==='missing'?t.empty:`${format.format(millilitres)}${target?` ${t.of} ${format.format(target)}`:''} ${t.ml}`;
  const slots=waterGlassSlots(millilitres,target);
  return `<div class="ux-water" data-water-state="${state}"><div class="ux-water-head"><h3>${t.title}</h3>
    <output role="status" aria-live="polite" aria-label="${t.total}">${esc(text)}</output></div>
    <div class="ux-water-glasses" role="group" aria-label="${t.title}" aria-describedby="ux-water-hint">${slots.map(g=>{
      const label=`${t.glass} ${g.index} · ${g.state==='mixed'?`${t.part} · `:''}${g.delta<0?t.minus:t.plus}`;
      return `<button type="button" data-water-glass="${g.index}" data-water-delta="${g.delta}" aria-label="${esc(label)}" aria-pressed="${g.state}">${drop}</button>`;
    }).join('')}</div>
    <p class="note" id="ux-water-hint">${t.exact}${slots.some(slot=>slot.state==='mixed')?' · '+t.part:''}</p>
    <div class="ux-water-shortcuts">
      <button type="button" class="ghost" data-wa="-250" aria-label="${t.minus}"${millilitres>0?'':' disabled'}>−250 ${t.ml}</button>
      <button type="button" class="ghost" data-wa="250" aria-label="${t.plus}">+250 ${t.ml}</button>
      <button type="button" class="ghost" data-wa="500" aria-label="${t.plusTwo}">+500 ${t.ml}</button>
    </div>
    <p class="note flag" id="ux-water-error" role="alert"></p></div>`;
}
