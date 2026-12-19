import {dSince,esc,gymName,plural} from '../core.js';

// Render the controls derived from the same diary facts before projecting
// individual panes. Selected values remain owned by app routing.
export function renderDiaryHeader({query:$,setHTML,workouts:W,profileName:un,sportSwitch}){
  setHTML($('#sub'),`<button type="button" class="hchip hname" id="pfbtn" popovertarget="pfp" aria-haspopup="true" aria-expanded="false" title="Профиль и смена профиля"><i aria-hidden="true">${esc([...un][0].toUpperCase())}</i><span class="hn">${esc(un)}</span><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>`+(W.length?`<span class="hchip hdates">${W.length} ${plural(W.length,'тренировка','тренировки','тренировок')} · с ${esc(dSince(W.reduce((m,w)=>w.date<m?w.date:m,W[0].date)))}</span>`:'<span class="hchip">Тренировок пока нет</span>'));
  setHTML($('#sectionSport'),sportSwitch());
}

export function renderDiaryCatalogControls({query:$,setHTML,workouts:W,gymF}){
  const gyms=['Все',...new Set(W.map(w=>w.gym).filter(Boolean))];
  if(W.length&&!gyms.includes(gymF))gymF='Все';
  {const gs=$('#gyms');gs.hidden=gyms.length<3;setHTML(gs,gyms.map(g=>`<option value="${esc(g)}"${g===gymF?' selected':''}>${g==='Все'?'Все залы':esc(gymName(g))}</option>`).join(''));gs.value=gymF}
  $('#gymlist').innerHTML=gyms.slice(1).map(g=>`<option value="${esc(g)}">`).join('');
  const exs=new Map();for(const w of W)for(const it of w.items||[])exs.set(it.ex,!!it.m);
  $('#exlist').innerHTML=[...exs.keys()].sort((a,b)=>a.localeCompare(b,'ru')).map(e=>`<option value="${esc(e)}">`).join('');
  return {gymF,knownM:exs};
}
