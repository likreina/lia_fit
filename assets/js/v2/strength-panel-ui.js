import {esc,groups} from '../core.js';
import {resolve as resolveEx} from '../exercises.js';
import {programExercises,progressPrograms} from '../program-ui.js';
import {t,tr} from '../i18n.js';
import {sortStrengthGroups,strengthOverviewEmpty,strengthOverviewRow} from './strength-overview.js';

// По макету список короткий: сначала программа (или первые семь), остальные открывает «Другие упражнения · N ›».
const SHORT=7;let othersOpen=false;
export const showOtherExercises=()=>{othersOpen=true};

// Navigation keeps the selection; the view calculates and renders available exercises.
export function renderStrengthPanel({query:$,root,setHTML,workouts:W,strengthGroups:G,gymF,gRange,gPer,gpF,gpT,mode,sel}){
  const q=$('#q').value.trim().toLowerCase();
  // рост за выбранный период: «все годы» включает и архивную историю прошлых лет
  // в списке — только упражнения, которые делались в выбранный период
  const PX=programExercises(),only=!!PX&&$('#gonly').checked;$('#gonlyl').hidden=!PX;const gProg=only?(PX.from||null):null;
  const WG=gymF==='Все'?W:W.filter(w=>w.gym===gymF);
  const scoped=gymF==='Все'?null:new Map(groups(WG).map(g=>[g.key,g]));
  const [gF,gT]=gRange(gProg),wide=gPer==='all'||gPer==='custom',Wp=WG.filter(w=>w.date>=gF&&w.date<=gT).map(w=>wide&&w.arch?{...w,arch:false}:w),GP=new Map(groups(Wp).map(x=>[x.key,x]));
  for(const b of root.querySelectorAll('#gper [data-gp]')){b.setAttribute('aria-pressed',String(gProg?b.dataset.gp==='prog':b.dataset.gp===gPer));if(b.dataset.gp==='prog')b.hidden=!PX}
  const gpsel=$('#gpsel');gpsel.value=gProg?'prog':gPer;gpsel.querySelector('[value=prog]').hidden=!PX;
  $('#gpd').hidden=!!gProg||gPer!=='custom';if(gPer==='custom'){$('#gp_f').value=gpF;$('#gp_t').value=gpT}
  const vis=sortStrengthGroups(G.filter(g=>GP.has(g.key)&&(!q||[g.ex,...g.names].some(n=>n.toLowerCase().includes(q)))),GP,mode);
  // переход «к прогрессу» приходит с названием упражнения — карточка же одна на семейство (R-01)
  if(G.length&&sel&&!G.find(g=>g.key===sel)){const f=resolveEx({ex:sel}).fid;sel=G.find(g=>g.key===f||g.names.has(sel))?.key||null}
  if(!sel&&vis.length)sel=vis[0].key;
  // упражнения текущей программы — сверху и выделены, остальные — в блоке «Другие упражнения»
  const inPX=g=>[...g.names].some(n=>PX.has(n)),inP=PX?vis.filter(inPX):[],oth=PX?vis.filter(g=>!inPX(g)):vis,shownG=only?inP:[...inP,...oth];
  if(sel&&!shownG.some(g=>g.key===sel)&&shownG.length&&only)sel=shownG[0].key;
  const exB=g=>strengthOverviewRow(g,{latest:(scoped?.get(g.key)||g).rows.at(-1),change:GP.get(g.key)?.chg,selected:g.key===sel,inProgram:!!PX&&inPX(g)});
  const head=PX&&inP.length?`<p class="lgh">${esc(t('Программа «{0}»',PX.name))}</p>`:'',first=inP.length?inP:oth.slice(0,SHORT),rest=only?[]:inP.length?oth:oth.slice(SHORT);
  const open=othersOpen||!!q||rest.some(g=>g.key===sel);
  setHTML($('#list'),shownG.length?head+first.map(exB).join('')+(!rest.length?'':open?(inP.length?'<p class="lgh">Другие упражнения</p>':'')+rest.map(exB).join(''):`<button type="button" class="lnk ux-strength-more" data-others>${esc(tr('Другие упражнения'))} · ${rest.length} ›</button>`):strengthOverviewEmpty({hasHistory:G.length>0,onlyProgram:only}));
  setHTML($('#gprog'),progressPrograms());
  return {gProg,sel,group:G.find(g=>g.key===sel),scopedGroup:scoped?scoped.get(sel)||null:undefined};
}
