// Интерфейс дневника: отрисовка, формы, синхронизация с GitHub.
import {isTestBuild,isTest,isMain,isDemo,switchProfile,customProfiles,addProfile,mainName,profile} from './profiles.js';
import {searchOFF,isBarcode,canScan,scanBarcode} from './offood.js';
import {ndOf,repT,isHold,secT,setGymNames,gymName,setLocale,esc,num,fmt,dShort,dLong,dAxis,dSince,e1s,prTxt,groups,raz,sr,wtOf,WTL,wTxt,recsOf,lastTxt,badge,migrate,applyOps,doneToday,MEAS_MAIN,MEAS_EXTRA,MEAS_KEYS,niceTicks,plural,prsOf,live} from './core.js';
import {GH,getRemote,putRemote} from './github.js';
import {CATALOG,EQ} from './catalog.js';
import {bodyMap} from './bodymap.js';
import {parseQuick} from './quick.js';
import {POSES,addPhoto,listPhotos,deletePhoto,supported as photosOK,saveVideo,getVideo,deleteVideo} from './photos.js';
import {initProgram,renderProgram,overviewProgram,progDone,progressPrograms,programExercises} from './program-ui.js';
import {initLive,startLive,openLive,liveActive,liveDrafts,resumeDraft,dropDraft,restoreDraft} from './live-ui.js';
import {shareWorkout} from './share.js';
import {initRecipes,renderRecipes,recipeFoods,initPicks,renderPicks} from './recipes-ui.js';
import {initProfile,renderProfile} from './profile-ui.js';
import {initActivity,renderActivity,stepGoal,actKcal,actCard,newAct} from './activity-ui.js';
import {findGyms,gymFinderHTML,suggestCities} from './gymfind.js';
// Анимированные фигуры (figure.js) отложены: показ в справочнике выключен до переработки
import {reconcile,setOnTouch,touchLocal} from './vault.js';
import {initHelp,openHelp} from './help.js';
import {mySports,onlyGym,sportOf,KIND_SPORT,SPORTS_PICK,cleanActs} from './session.js';
import {sportProgressHTML} from './sport-ui.js';
import {initWellness,renderWellness,cycleLine,moodWeek,moodTodayHTML,moodHistHTML,loadCycle,loadWell,loadSupps} from './wellness-ui.js';
import {riskBadge,riskNote,loadHealth,saveHealth} from './health.js';
import {initDiary} from './diary-ui.js';
import {initOnboard,maybeOnboard,userName} from './onboard.js';
import {initI18n,LANGS,getLang,setLang,locale} from './i18n.js';
import {watchDates} from './datefield.js';
// язык — до первой отрисовки, чтобы интерфейс не «мигал» русским
await initI18n();setLocale(locale());
watchDates();
import {staleMuscles,progression,suggestWorkout,streak,periodStats,imbalance,goalProgress,digest,insightOf} from './summary.js';
import {printReport} from './report.js';
import {ACTIVITY,GOALS,FORMULAS,KCAL_PER_KG_FAT,plan,waterNorm,ageAt,entryTotals,dayTotals,periodSummary,weightChange,FOODS,MEALS,adaptiveTDEE} from './nutrition.js';
import {resolve as resolveEx,famName,condText} from './exercises.js';
import {TYPES,RATIOS,BRANDS,presetFor,realLoad,ratioTxt,machineName,lastMachine} from './machines.js';
import {catalogOf,MUSCLES,MNAME,profileOf,muscleTonnage,weeklyMuscle,validMap,fmtTon} from './muscles.js';

const $=s=>document.querySelector(s);
const RM=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const setHTML=(el,html)=>{if(el._h===html)return false;el._h=html;el.innerHTML=html;return true};
const focusStack=[];
// Пока окно открыто, остальная страница inert: Tab не уходит под окно, экранный диктор не читает фон
function trap(ov){for(const el of document.body.children)if(!/^(SCRIPT|DATALIST)$/.test(el.tagName)&&el.id!=='msg')el.inert=!!ov&&el!==ov}
// системная кнопка «Назад» (Android) и свайп назад (iOS) закрывают верхнее окно, а не уводят со страницы
function openOv(ov){if(ov.classList.contains('out')){clearTimeout(ov._ct);ov.classList.remove('on','out');focusStack.pop()}focusStack.push(document.activeElement);ov.classList.add('on');document.documentElement.classList.add('lock');trap(ov);try{history.pushState({ov:ov.id},'')}catch(e){}}
addEventListener('popstate',()=>{const open=[...document.querySelectorAll('.ov.on:not(.out)')];if(open.length)closeOv(open[open.length-1],true)});
// now — закрыть без анимации и не возвращать фокус (дальше фокус уходит в другое место)
function closeOv(ov,fromBack,now){if(!ov.classList.contains('on'))return;
  if(!fromBack&&history.state&&history.state.ov===ov.id)try{history.replaceState(null,'')}catch(e){}
  const done=()=>{ov.classList.remove('on','out');const other=document.querySelector('.ov.on');trap(other);if(!other)document.documentElement.classList.remove('lock');const lf=focusStack.pop();if(!now)lf&&lf.isConnected&&lf.focus&&lf.focus({preventScroll:true})};
  if(RM()||now){done();return}ov.classList.add('out');ov._ct=setTimeout(done,230)}
// экранная клавиатура: iOS не уменьшает окно, поэтому высоту клавиатуры берём из visualViewport —
// нижний лист поднимается над клавиатурой, его кнопки (сохранить, «Завершить») остаются видны
{const vv=window.visualViewport,de=document.documentElement;if(vv){const upd=()=>{const kb=Math.max(0,Math.round(innerHeight-vv.height-vv.offsetTop));de.style.setProperty('--kb',kb+'px');de.style.setProperty('--vvh',Math.round(vv.height)+'px');de.classList.toggle('kbopen',kb>80)};vv.addEventListener('resize',upd);vv.addEventListener('scroll',upd);upd()}}
// экранная клавиатура: поле в окне не прячется под ней (iOS не сжимает страницу — докручиваем сами)
document.addEventListener('focusin',e=>{const t=e.target;if(!t.matches?.('input,select,textarea')||!t.closest('.dlg')||!matchMedia('(pointer:coarse)').matches)return;
  setTimeout(()=>{const vv=window.visualViewport,r=t.getBoundingClientRect();if(vv&&(r.bottom>vv.height-12||r.top<0))t.scrollIntoView({block:'center',behavior:RM()?'auto':'smooth'})},320)});
for(const ov of document.querySelectorAll('.ov')){
  ov.addEventListener('pointerdown',e=>{if(e.target===ov)closeOv(ov)});
  ov.addEventListener('keydown',e=>{if(e.key==='Escape'){closeOv(ov);return}
    if(e.key!=='Tab')return;  // по кругу: с последнего элемента — на первый и обратно
    const f=[...ov.querySelectorAll('button,input,select,textarea,a[href],[tabindex]:not([tabindex="-1"])')].filter(x=>!x.disabled&&x.offsetParent&&x.tabIndex>=0);
    if(!f.length)return;const first=f[0],last=f[f.length-1];
    if(e.shiftKey&&(document.activeElement===first||!ov.contains(document.activeElement))){e.preventDefault();last.focus()}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}});
  ov.addEventListener('click',e=>{if(e.target.closest('[data-close]'))closeOv(ov)})}
const addDays=(iso,n)=>{const d=new Date(iso+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
// период графика веса (3 месяца / год / всё время)
let gPer=(()=>{try{return localStorage.getItem('lia_gper')||'365'}catch(e){return '365'}})();
let gpF=(()=>{try{return localStorage.getItem('lia_gpf')||''}catch(e){return ''}})(),gpT=(()=>{try{return localStorage.getItem('lia_gpt')||''}catch(e){return ''}})();
// период «Роста силы»: [с, по] (пустое «с» — с самого начала); gKey — для кэша отрисовки
let gProg=null;// дата старта программы, когда включено «Только из программы»: период и график — с неё
const gRange=()=>gProg?[gProg,'9999']:gPer==='custom'?[gpF||'',gpT||'9999']:gPer==='all'?['','9999']:[addDays(today(),-+gPer),'9999'];
const gKey=()=>gPer==='custom'?`c${gpF}-${gpT}`:gPer;
let bPer=(()=>{try{return localStorage.getItem('lia_bper')||'365'}catch(e){return '365'}})(),bpF='',bpT='';
function tipify(svg,items,T,Bt){
  const fig=svg.parentElement;let tip=fig.querySelector('.tip');if(!tip){tip=document.createElement('div');tip.className='tip';tip.setAttribute('aria-hidden','true');fig.appendChild(tip)}
  const g=svg.querySelector('.hov');let cur=null;
  const hide=()=>{tip.classList.remove('on');if(g)g.innerHTML='';cur=null};
  const show=e=>{if(!items.length||!g)return;const r=svg.getBoundingClientRect(),mx=e.clientX-r.left;let best=items[0];
    for(const it of items)if(Math.abs(it.x-mx)<Math.abs(best.x-mx))best=it;
    if(cur===best)return;cur=best;
    g.innerHTML=`<line x1="${best.x}" x2="${best.x}" y1="${T}" y2="${Bt}" stroke="var(--mute)" stroke-dasharray="3 4" opacity=".55"/>`+best.ys.map(p=>`<circle cx="${best.x}" cy="${p.y}" r="7" fill="${p.c}" stroke="var(--card)" stroke-width="3"/>`).join('');
    tip.innerHTML=best.html;const tw=tip.offsetWidth,th=tip.offsetHeight,W0=svg.clientWidth;
    const top=Math.min(...best.ys.map(p=>p.y));let tx=Math.max(0,Math.min(W0-tw,best.x-tw/2)),ty=top-th-14;if(ty<-6)ty=top+16;
    tip.style.transform=`translate(${tx}px,${ty}px)`;tip.classList.add('on')};
  svg.onpointermove=show;svg.onpointerdown=show;svg.onpointerleave=e=>{if(e.pointerType==='mouse')hide()};svg._hide=hide;hide()}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.fig'))for(const s of document.querySelectorAll('.fig>svg'))s._hide&&s._hide()});
let serSel=null,serFor=null;
let W=[],B=[],M={},MC=[],PR={},FD=[],WA={},jAll=false,jSp='all',bEdit=null,sel=null,gymF='Все',editId=null,canWrite=true;


// ---- Спортивный контекст: выбранный вид спорта определяет содержание приложения ----
// Выбирается один раз в шапке (если видов несколько); «Сегодня», «Прогресс», подразделы и библиотека подстраиваются.
const CTXK='lia_ctx';
// ссылка с лендинга: app/?demo&sport=run — сразу в нужный вид спорта
{const q=new URLSearchParams(location.search).get('sport');if(q&&/^[a-z]+$/.test(q))try{localStorage.setItem(CTXK,q==='cycle'?'bike':q)}catch(e){}}
const ctxList=()=>mySports(PR).map(s=>s.id);
function ctxSport(){const L=ctxList();if(L.length<=1)return L[0]||'strength';const v=ls.get(CTXK);return v==='all'||L.includes(v)?v:'all'}
const ctxIsSport=()=>{const c=ctxSport();return c!=='strength'&&c!=='all'};
const gymInCtx=()=>{const c=ctxSport();return c==='strength'||(c==='all'&&ctxList().includes('strength'))};
function applyCtx(){const b=document.body,c=ctxSport(),was=b.dataset.ctx;b.dataset.ctx=c;b.dataset.gym=gymInCtx()?'1':'0';
  // библиотека открывается на справочнике выбранного вида: силовые — упражнения, остальные — виды спорта
  if(was!==c){const k=c==='strength'||c==='all'?'ex':'sp';const x=document.querySelector(`#tab-library [data-lsp=${k}]`);if(x&&x.getAttribute('aria-pressed')!=='true')x.click()}}
function ctxSwitch(){const L=ctxList();if(L.length<2)return '';const c=ctxSport();
  return `<label class="hchip ctxs"><span class="sr">Вид спорта</span><select id="ctxs" aria-label="Вид спорта">${L.map(id=>`<option value="${esc(id)}"${id===c?' selected':''}>${esc(sportOf(id).n)}</option>`).join('')}<option value="all"${c==='all'?' selected':''}>Все виды</option></select></label>`}
document.addEventListener('change',e=>{if(e.target.id!=='ctxs')return;const v=['all',...ctxList()].find(x=>x===e.target.value);if(!v)return;ls.set(CTXK,v);jSp=v;jAll=false;render();showTab();flash('Показываю: '+(e.target.value==='all'?'все виды спорта':sportOf(e.target.value).n))});
function render(){
  const G=groups(W);
  const sorted=[...W].sort((a,b)=>a.date<b.date?1:-1);
  {const un=curProfileName();setHTML($('#sub'),`<button type="button" class="hchip hname" id="pfbtn" popovertarget="pfp" aria-haspopup="true" aria-expanded="false" title="Профиль и смена профиля"><i aria-hidden="true">${esc([...un][0].toUpperCase())}</i><span class="hn">${esc(un)}</span><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>`+ctxSwitch()+(W.length?`<span class="hchip hdates">${W.length} ${plural(W.length,'тренировка','тренировки','тренировок')} · с ${esc(dSince(W.reduce((m,w)=>w.date<m?w.date:m,W[0].date)))}</span>`:'<span class="hchip">Тренировок пока нет</span>'));applyCtx()}
  const gyms=['Все',...new Set(W.map(w=>w.gym).filter(Boolean))];
  if(!gyms.includes(gymF))gymF='Все';
  {const gs=$('#gyms');gs.hidden=gyms.length<3;setHTML(gs,gyms.map(g=>`<option value="${esc(g)}"${g===gymF?' selected':''}>${g==='Все'?'Все залы':esc(gymName(g))}</option>`).join(''));gs.value=gymF}
  $('#gymlist').innerHTML=gyms.slice(1).map(g=>`<option value="${esc(g)}">`).join('');
  const exs=new Map();for(const w of W)for(const it of w.items||[])exs.set(it.ex,!!it.m);
  $('#exlist').innerHTML=[...exs.keys()].sort((a,b)=>a.localeCompare(b,'ru')).map(e=>`<option value="${esc(e)}">`).join('');
  knownM=exs;
  const q=$('#q').value.trim().toLowerCase();
  // рост за выбранный период: «все годы» включает и архивную историю прошлых лет
  // в списке — только упражнения, которые делались в выбранный период
  const PX=programExercises(),only=!!PX&&$('#gonly').checked;$('#gonlyl').hidden=!PX;gProg=only?(PX.from||null):null;
  const [gF,gT]=gRange(),wide=gPer==='all'||gPer==='custom',Wp=W.filter(w=>w.date>=gF&&w.date<=gT).map(w=>wide&&w.arch?{...w,arch:false}:w),GP=new Map(groups(Wp).map(x=>[x.key,x.chg]));
  for(const g of G)g.chg=GP.has(g.key)?GP.get(g.key):null;
  for(const b of document.querySelectorAll('#gper [data-gp]')){b.setAttribute('aria-pressed',String(gProg?b.dataset.gp==='prog':b.dataset.gp===gPer));if(b.dataset.gp==='prog')b.hidden=!PX}
  $('#gpd').hidden=!!gProg||gPer!=='custom';if(gPer==='custom'){$('#gp_f').value=gpF;$('#gp_t').value=gpT}
  const vis=G.filter(g=>GP.has(g.key)&&(gymF==='Все'||g.rows.some(r=>r.gym===gymF))&&(!q||[g.ex,...g.names].some(n=>n.toLowerCase().includes(q))));
  // переход «к прогрессу» приходит с названием упражнения — карточка же одна на семейство (R-01)
  if(sel&&!G.find(g=>g.key===sel)){const f=resolveEx({ex:sel}).fid;sel=G.find(g=>g.key===f||g.names.has(sel))?.key||null}
  if(!sel&&vis.length)sel=vis[0].key;
  // упражнения текущей программы — сверху и выделены, остальные — в блоке «Другие упражнения»
  const inPX=g=>[...g.names].some(n=>PX.has(n)),inP=PX?vis.filter(inPX):[],oth=PX?vis.filter(g=>!inPX(g)):vis,shownG=only?inP:[...inP,...oth];
  if(sel&&!shownG.some(g=>g.key===sel)&&shownG.length&&only)sel=shownG[0].key;
  const exB=g=>{const l=g.rows[g.rows.length-1];return `<button type="button" class="ex${PX&&inPX(g)?' inprog':''}" data-k="${esc(g.key)}" aria-current="${g.key===sel}"><span class="nm">${esc(g.ex)}</span><span class="mt">${g.rows.length} ${raz(g.rows.length)} · ${esc(lastTxt(l))}</span><span class="bd">${badge(g.chg)}</span></button>`};
  setHTML($('#list'),shownG.length?(PX&&inP.length?`<p class="lgh">Программа «${esc(PX.name)}»</p>`:'')+inP.map(exB).join('')+(only?'':(PX&&inP.length&&oth.length?'<p class="lgh">Другие упражнения</p>':'')+oth.map(exB).join('')):`<div class="empty">${only?'Упражнения программы пока не делались':'Ничего не нашлось'}</div>`);
  setHTML($('#gprog'),progressPrograms());setHTML($('#spt'),sportProgressHTML(W,PR,today(),lastBW(),ctxList().length>1?ctxSport():'all')+moodHistHTML(today()));
  renderDetail(G.find(g=>g.key===sel));
  const jf=$('#jf').value,jt=$('#jt').value,filt=!!(jf||jt);
  // общий журнал: силовые и все остальные виды спорта, фильтр по виду
  const AC=(PR.acts||[]).map(a=>({...a,_act:1,_sp:a.sport||KIND_SPORT[a.type]||'other'}));
  const spIn=[...new Set(['strength',...mySports(PR).map(s=>s.id),...AC.map(a=>a._sp)])].filter(id=>id==='strength'?W.length||!AC.length:true);
  if(jSp!=='all'&&!spIn.includes(jSp))jSp='all';
  setHTML($('#jsp'),spIn.length>1?[['all','Все виды'],...spIn.map(id=>[id,sportOf(id).n])].map(([k,l])=>`<button type="button" class="chip" data-jsp="${k}" aria-pressed="${k===jSp}">${esc(l)}</button>`).join(''):'');
  $('#jsp').hidden=spIn.length<2;
  const ALL=[...(jSp==='all'||jSp==='strength'?sorted:[]),...(jSp==='strength'?[]:AC.filter(a=>jSp==='all'||a._sp===jSp))].sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:0);
  const jl=ALL.filter(w=>(!jf||w.date>=jf)&&(!jt||w.date<=jt));
  const MM=mcMap();
  const LIM=9,shown=filt||jAll?jl:jl.slice(0,LIM);
  $('#jc').textContent=`Показано ${shown.length} из ${filt?jl.length+' (за период)':ALL.length}`;
  $('#jall').hidden=filt||jl.length<=LIM;$('#jall').textContent=jAll?'Свернуть':`Показать все (${jl.length})`;
  $('#wk').className=$('#wk')._seen?'wk':'wk stg';if(!$('#tab-journal').hidden)$('#wk')._seen=1;
  let jy='';const kgN=lastBW();setHTML($('#wk'),shown.length?shown.map((w,i)=>(w.date.slice(0,4)!==jy?`<h3 class="jyr">${esc(jy=w.date.slice(0,4))}</h3>`:'')+(w._act?actCard(w,i,canWrite,kgN):`<article class="panel wkc${w.arch?' arch':''}" data-id="${esc(w.id)}" style="--i:${Math.min(i,12)}"><h3>${esc(dLong(w.date))} <span class="tag">${esc(gymName(w.gym)||'—')}</span>${w.arch?'<span class="tag tarch" title="Архив: видно в истории, но не учитывается в советах, рекордах и целях">архив</span>':''}${w.preg?'<span class="tag tpreg" title="Тренировка во время беременности">🤰 беременность</span>':''}<span class="note" style="margin-inline-start:auto">${esc([(w.items||[]).length+' упр.',w.dur>0?w.dur+' мин':'',w.kcal>0?w.kcal+' ккал':'',w.hr>0?'♥ '+w.hr:''].filter(Boolean).join(' · '))}</span></h3><ul>${(w.items||[]).map(it=>`<li><span>${esc(it.ex)}${it.was?`<small class="jwas">вместо: ${esc(it.was)}</small>`:''}${it.v?` <span class="note">(${esc(it.v)})</span>`:''}</span><span>${esc(lastTxt(it))}${it.mc&&MM[it.mc]&&it.w!=null?`<br><small>реально ${esc(fmt(realLoad(it.w,MM[it.mc])))} кг</small>`:''}</span></li>`).join('')}</ul>${canWrite?`<div class="acts"><button type="button" data-ed="${esc(w.id)}">Изменить</button><button type="button" data-cp="${esc(w.id)}">Повторить</button><details class="xmore"><summary aria-label="Ещё действия с тренировкой от ${esc(dLong(w.date))}">Ещё <span aria-hidden="true">⋯</span></summary><div class="morel"><button type="button" data-share="${esc(w.id)}">Поделиться</button><button type="button" data-tpl="${esc(w.id)}">Сохранить как шаблон</button><button type="button" data-del="${esc(w.id)}">Удалить</button></div></details></div>`:''}</article>`)).join(''):`<div class="empty">${filt?'За эти даты тренировок нет':'Запиши первую тренировку — кнопка «Записать тренировку».'}</div>`);
  renderBody();
  renderTemplates();
  renderMuscles();
  renderLibrary();
  renderFood();
  renderProgram();
  renderProfile();
  renderActivity(lastBW());
  renderWellness(document.documentElement.dataset.tab==='health'?'health':'none');
  renderOverview();
}
let knownM=new Map();

// Вывод словами за выбранный период: что изменилось в сопоставимых подходах, или сколько данных не хватает
const pctT=p=>`${p>0?'+':p<0?'−':''}${Math.round(Math.abs(p)*100)} %`;
function insightHTML(g,rs){const [f,t]=gRange(),inP=rs.filter(r=>r.date>=f&&r.date<=t&&!r.arch),L=inP.length?inP:rs.filter(r=>!r.arch);
  const I=insightOf(L,g.weighted);if(!I)return '';let main,sub='';
  if(I.kind==='need')main=I.need>1?'Пока не с чем сравнить: нужны ещё две сопоставимые тренировки.':'Пока не с чем сравнить: нужна ещё одна сопоставимая тренировка с тем же числом повторов.';
  else if(I.kind==='reps'&&isHold(g.ex))main=I.to>I.from?`Время удержания выросло: с ${secT(I.from)} до ${secT(I.to)} (${pctT(I.pct)}).`:I.to<I.from?`Время удержания стало меньше: с ${secT(I.from)} до ${secT(I.to)} (${pctT(I.pct)}).`:`Время удержания то же: ${secT(I.to)}.`;
  else if(I.kind==='reps')main=I.to>I.from?`Повторов в подходе стало больше: с ${I.from} до ${I.to} (${pctT(I.pct)}).`:I.to<I.from?`Повторов в подходе стало меньше: с ${I.from} до ${I.to} (${pctT(I.pct)}).`:`Повторов в подходе столько же: ${I.to}.`;
  else if(I.kind==='flat')main=`Рабочий вес при ${I.reps} повторах не меняется последние 3 тренировки — ${fmt(I.to)} кг. Попробуй добавить повтор или немного веса.`;
  else main=I.to>I.from?`Рабочий вес при ${I.reps} повторах вырос с ${fmt(I.from)} до ${fmt(I.to)} кг: ${pctT(I.pct)}.`:I.to<I.from?`Рабочий вес при ${I.reps} повторах снизился с ${fmt(I.from)} до ${fmt(I.to)} кг: ${pctT(I.pct)}.`:`Рабочий вес при ${I.reps} повторах держится на ${fmt(I.to)} кг.`;
  if(I.kind==='weight'||I.kind==='flat')sub='Сравниваем одинаковое число повторов в одном варианте упражнения.';
  const cls=I.kind==='weight'&&I.to>I.from||I.kind==='reps'&&I.to>I.from?'up':I.kind==='need'?'need':I.to<I.from?'down':'flat';
  return `<div class="insight ${cls}" role="note"><p>${esc(main)}</p>${sub?`<p class="note">${esc(sub)}</p>`:''}${g.weighted?'<p class="note">≈1ПМ — оценка, а не измеренный максимум; при 10 и более повторах она менее точна.</p>':''}</div>`}
function renderDetail(g){
  const el=$('#detail');
  if(!g){setHTML(el,'<div class="empty">Выбери упражнение слева</div>');el._k=null;return}
  // R-01: график, вывод и рекорды — по одному ряду сопоставимых условий; таблица ниже — вся история
  if(g.key!==serFor){serFor=g.key;serSel=null}
  const nD=x=>new Set(x.rows.map(r=>r.date)).size,cs=g.series.find(x=>x.ck===serSel)||[...g.series].sort((a,b)=>nD(b)-nD(a))[0],rs=cs?g.rows.filter(r=>r.ck===cs.ck&&!r.amb).map(r=>r.asW?{...r,w:0}:r):g.rows,all=g.rows,nAmb=all.filter(r=>r.amb).length;
  const serL=x=>{const r=x.rows[x.rows.length-1];return [r.ex,condText(r),r.asW?`помощь ${fmt(+r.w1||+all.find(a=>a.ck===x.ck)?.w||0)} кг`:'',r.ck.includes('|g:')?gymName(r.gym):''].filter(Boolean).join(' · ')};
  const serH=g.series.length>1?`<div class="serch" role="group" aria-label="Условия выполнения"><p class="note">Разные условия выполнения сравниваются отдельно — выбери, что показать:</p><div class="chips">${g.series.map(x=>`<button type="button" class="chip" data-ser="${esc(x.ck)}" aria-pressed="${x===cs}">${esc(serL(x))} <small>${x.rows.length}</small></button>`).join('')}</div></div>`:'';
  // доли мышц — у конкретного упражнения выбранного ряда, а не у названия семейства
  const mEx=cs?cs.rows[cs.rows.length-1].ex:g.ex,prof=profileOf(mEx,M);
  const ins=serH+insightHTML(g,rs)+(nAmb?`<p class="note">${nAmb} ${plural(nAmb,'запись','записи','записей')} с неуточнённым числом гантелей — в истории, но не в расчётах силы и рекордах. Уточни их через «Изменить».</p>`:'');
  const html=`<button type="button" class="back ghost" data-back>← Все упражнения</button><h2>${esc(g.ex)}${riskBadge(g.ex)} <span class="tag" title="${esc(g.gyms.map(gymName).join(', '))}">${esc(g.gyms.length>1?`${g.gyms.length} ${g.gyms.length%10>=2&&g.gyms.length%10<=4&&(g.gyms.length%100<12||g.gyms.length%100>14)?'зала':'залов'}`:g.gyms[0]||'')}</span></h2>${riskNote(g.ex)}
  <div class="mus">${prof?Object.entries(prof.m).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<span class="mchip" style="--w:${v}">${esc(MNAME[k])} <b>${v}%</b></span>`).join(''):'<span class="flag">Мышцы не размечены — тоннаж не считается</span>'}${prof?.custom?'<span class="note">своя разметка</span>':''}${canWrite?`<button type="button" class="ghost sm" data-mued="${esc(mEx)}">${prof?'Изменить мышцы':'Задать мышцы'}</button>`:''}<button type="button" class="ghost sm" data-tq="${esc(g.ex)}">Техника</button></div>
  ${ins}
  ${g.weighted?`<h4 class="sub">Лучший вес на каждое число повторов</h4><div class="recs">${recsOf(rs.some(r=>!r.arch)?rs.filter(r=>!r.arch):rs).map(r=>`<div><span>${r.r} повт.</span><b>${esc(wTxt(r))}</b><small>${esc(dShort(r.date))} · ${esc(gymName(r.gym))}</small></div>`).join('')}</div>`:''}
  <div class="legend"><span><i class="dot"></i>${g.weighted?(rs.some(r=>r.w>0&&r.r>0&&r.r<=10)?'сила за тренировку (≈1ПМ), кг':'рабочий вес, кг (подходы длиннее 10 повторов — без ≈1ПМ)'):isHold(g.ex)?'секунд удержания':'повторов в подходе'}</span><span><i class="dot rec"></i>рекорд</span><span><i></i>тренд: среднее за 3 тренировки</span></div>
  <div class="fig"><svg id="ch" role="img" aria-label="График прогресса"></svg></div>
  <p class="note">${g.weighted?'Единое правило: ≈1ПМ — оценка максимума на один повтор по формуле Бжицки (вес × 36 / (37 − повторы)). Считаем её только по подходам до 10 повторов; подходы на 11 и больше в ≈1ПМ не входят, у них свои рекорды — лучший вес на это число повторов. Реально поднятый вес — факт, ≈1ПМ — оценка. ':''}Точки скачут, когда меняется схема подходов, а линия тренда показывает, становишься ли сильнее в целом.</p><p class="note">Нажми на точку — откроется эта тренировка в журнале.</p>
  <div class="tscroll"><table><thead><tr><th>Дата</th><th>Зал</th><th class="n">Подходы</th><th class="n">Вес</th><th class="n">≈1ПМ</th><th>Пометка</th><th></th></tr></thead><tbody>${(()=>{let yp='';return [...all].reverse().map(r=>(r.date.slice(0,4)!==yp?`<tr class="yr"><th colspan="7" scope="rowgroup">${esc(yp=r.date.slice(0,4))}</th></tr>`:'')+`<tr${r.arch?' class="arch"':''}><td class="d">${r.date.slice(8,10)}.${r.date.slice(5,7)}</td><td>${esc(gymName(r.gym))}</td><td class="n">${esc(sr(r))}</td><td class="n">${r.w!=null?esc(wTxt(r)):'—'}</td><td class="n">${e1s(r.w,r.r)?esc(fmt(Math.round(e1s(r.w,r.r)*10)/10)):'<span title="Больше 10 повторов — ≈1ПМ не считается">—</span>'}</td><td class="${/ПРОВЕРЬ/.test(r.n||'')?'flag':''}">${esc([r.v,r.l,r.n].filter(Boolean).join(' · '))}</td><td class="acts2">${canWrite?`<button type="button" data-ie="${esc(r.wid)}" data-ii="${r.ii}" data-iex="${esc(r.ex)}" aria-label="Изменить запись от ${esc(dShort(r.date))}">Изменить</button>`:''}</td></tr>`).join('')})()}</tbody></table></div>`;
  if(el._h===html&&el._gp===gKey())return;const sameK=el._k===g.key&&el._gp===gKey();el._k=g.key;el._gp=gKey();
  if(!sameK&&!RM()){el.classList.remove('fade');void el.offsetWidth;el.classList.add('fade')}
  setHTML(el,html);
  const svg=$('#ch');if(sameK)svg.dataset.drawn=1;
  const pts=[];const byD=new Map(),[gF,gT]=gRange(),inP=rs.filter(r=>r.date>=gF&&r.date<=gT),rsP=inP.length?inP:rs;
  for(const r of rsP){const p=byD.get(r.date);
    if(!p){const n={date:r.date,wid:r.wid,w:r.w,r:r.r,wt:wtOf(r),lab:sr(r),e:e1s(r.w,r.r),arch:!!r.arch};byD.set(r.date,n);pts.push(n)}
    else{p.lab+=' + '+sr(r);if((r.w||0)>(p.w||0)){p.w=r.w;p.r=r.r;p.wt=wtOf(r)}p.e=Math.max(p.e||0,e1s(r.w,r.r)||0)||null}}
  // график: точки — сила (≈1ПМ) каждой тренировки (без веса — повторы), линия — тренд
  // (среднее за 3 последние тренировки): видно направление, даже когда вес и повторы меняются
  const byW=g.weighted&&!pts.some(p=>p.e>0);if(byW)for(const p of pts)p.e=p.w>0?p.w:null; // только длинные подходы — график по рабочему весу, без ≈1ПМ (R-02)
  const val=p=>g.weighted?p.e:p.r;
  const P=pts.filter(p=>g.weighted?p.w>0&&p.e>0:p.r>0);
  let best=0;P.forEach(p=>{if(p.arch)return;p.rec=val(p)>best+1e-9&&best>0;best=Math.max(best,val(p))});
  P.forEach((p,i)=>{const win=P.slice(Math.max(0,i-2),i+1);p.tr=win.reduce((s,x)=>s+val(x),0)/win.length});
  const draw=()=>{
    const Wd=svg.clientWidth,H=svg.clientHeight;if(!Wd)return;
    const small=Wd<520,L=small?34:44,R=14,T=28,B=small?34:48;
    if(!P.length){svg.innerHTML='';return}
    const vs=P.flatMap(p=>[val(p),p.tr]);
    let lo=Math.min(...vs),hi=Math.max(...vs);if(lo===hi){lo-=1;hi+=1}const pad=(hi-lo)*.08;lo=Math.max(0,lo-pad);hi+=pad;const nt=niceTicks(lo,hi,5,!g.weighted);lo=nt.lo;hi=nt.hi;
    const x=i=>P.length===1?(L+Wd-R)/2:L+i*(Wd-L-R)/(P.length-1);
    const y=v=>T+(1-(v-lo)/(hi-lo))*(H-T-B);
    let s='';
    for(const v of nt.ticks){const yy=y(v);s+=`<line x1="${L}" x2="${Wd-R}" y1="${yy}" y2="${yy}" stroke="var(--line)"/><text x="${L-6}" y="${yy+4}" text-anchor="end" font-size="12" fill="var(--mute)">${esc(fmt(v))}</text>`}
    const step=Math.max(1,Math.ceil(P.length/Math.floor((Wd-L-R)/(small?40:52))));
    const an=svg.dataset.drawn?'':' ';svg.dataset.drawn=1;
    if(P.length>1)s+=`<path class="${an?'ln':''}" pathLength="1" d="${P.map((p,i)=>(i?'L':'M')+x(i)+' '+y(p.tr)).join('')}" fill="none" stroke="var(--acc)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`;
    P.forEach((p,i)=>{const cx=x(i),cy=y(val(p)),last=i===P.length-1,lab=p.rec||last;
      s+=`<g><circle class="${an?'pt':''}${p.arch?' parch':''}" style="--i:${i}" cx="${cx}" cy="${cy}" r="${p.rec?(small?5:6):(small?3.5:4)}" fill="${p.rec?'var(--plum)':'var(--card)'}" stroke="var(--plum)" stroke-width="2"/>${lab?`<text x="${cx}" y="${cy-11}" text-anchor="${last&&P.length>1?'end':'middle'}" font-size="12" font-weight="700" fill="var(--ink)">${esc(fmt(Math.round(val(p)*10)/10))}</text>`:''}</g>`;
      if(i%step===0||i===P.length-1&&step===1){s+=`<text x="${cx}" y="${H-B+18}" text-anchor="middle" font-size="12" fill="var(--mute)">${esc(dShort(p.date))}</text>`;if(!small)s+=`<text x="${cx}" y="${H-B+34}" text-anchor="middle" font-size="11" fill="var(--mute)">${esc(p.lab.length>9?p.lab.slice(0,8)+'…':p.lab)}</text>`}
    });
    svg.innerHTML=s+'<g class="hov"></g>';
    tipify(svg,P.map((p,i)=>({x:x(i),ys:[{y:y(val(p)),c:'var(--plum)'}],html:`<b>${esc(dLong(p.date))}</b>${p.rec?' · рекорд':''}${p.arch?' · архив':''}<br>${esc(p.lab)}${p.w>0?' · '+esc(fmt(p.w))+' кг'+esc(WTL[p.wt]||''):''}${g.weighted?`<br>≈1ПМ ${esc(fmt(Math.round(p.e*10)/10))} кг`:''}<br><span>тренд ${esc(fmt(Math.round(p.tr*10)/10))}${g.weighted?' кг':''}</span>`})),T,H-B);
  };
  // точка графика → эта тренировка в журнале
  svg.onclick=e=>{if(!P.length)return;const r=svg.getBoundingClientRect(),mx=e.clientX-r.left,Wd=svg.clientWidth,L=Wd<520?34:44,R=14;
    const i=P.length===1?0:Math.max(0,Math.min(P.length-1,Math.round((mx-L)/((Wd-L-R)/(P.length-1)))));if(P[i]?.wid)jumpWorkout(P[i].wid)};
  svg.style.cursor='pointer';
  if(window._ro)window._ro.disconnect();
  window._ro=new ResizeObserver(draw);window._ro.observe(svg);
}

document.addEventListener('click',async e=>{
  const t=e.target.closest('button');if(!t)return;
  if(t.dataset.tq){openTQ(t.dataset.tq);return}
  if(t.dataset.ie){openIE(t.dataset.ie,+t.dataset.ii,t.dataset.iex);return}
  if(t.dataset.ser!=null){serSel=t.dataset.ser;render();return}
  if(t.dataset.mued){openMV(t.dataset.mued);return}
  if('back' in t.dataset){const cur=document.querySelector('#list .ex[aria-current=true]');$('#tab-growth .main>.panel').scrollIntoView({behavior:RM()?'auto':'smooth',block:'start'});cur&&cur.focus({preventScroll:true})}
  else if(t.dataset.k){sel=t.dataset.k;render();if(innerWidth<900)$('#detail').scrollIntoView({behavior:RM()?'auto':'smooth',block:'start'})}
  else if(t.dataset.ed)openEd(W.find(w=>w.id===t.dataset.ed),false);
  else if(t.dataset.cp)openEd(W.find(w=>w.id===t.dataset.cp),true);
  else if(t.dataset.share){const w=W.find(x=>x.id===t.dataset.share);if(w)shareWorkout(w,W,flash,wTon(w))}
  else if(t.dataset.tpl){const w=W.find(x=>x.id===t.dataset.tpl);if(w){const name=(w.items||[]).slice(0,2).map(i=>i.ex.split(',')[0]).join(' + ')+((w.items||[]).length>2?' и др.':'');
    change({t:'prof',p:{templates:[...(PR.templates||[]),{id:'t-'+Date.now().toString(36),name,gym:w.gym,items:(w.items||[]).map(({ex,m,s,r,w:wv,wt,mc,l})=>({ex,m,s,r,w:wv,wt,mc,l,v:'',n:''}))}]}});flash(`Шаблон «${name}» сохранён`)}}
  else if(t.dataset.tgo){const tp=(PR.templates||[]).find(x=>x.id===t.dataset.tgo);if(tp){openEd({id:'',date:today(),gym:tp.gym,items:tp.items},true);$('#dt').textContent='По шаблону';$('#qmsg').textContent=`Шаблон «${tp.name}». Проверь веса и нажми «Сохранить».`}}
  else if(t.dataset.tdel){const L=PR.templates||[],x=L.find(q=>q.id===t.dataset.tdel);change({t:'prof',p:{templates:L.filter(q=>q.id!==t.dataset.tdel)}});if(x)flash('Шаблон удалён',{label:'Вернуть',fn:()=>change({t:'prof',p:{templates:[...(PR.templates||[]),x]}})})}
  else if(t.dataset.del){
    const w=W.find(x=>x.id===t.dataset.del);if(!w)return;
    const card=t.closest('.wkc');if(card&&!RM()){card.classList.add('rout');await new Promise(r=>setTimeout(r,200))}
    change({t:'del',id:w.id});
    flash(`Тренировка ${dLong(w.date)} удалена`,{label: 'Вернуть',fn:()=>{change({t:'up',w});flash('Тренировка восстановлена')}}) 
  }
});
$('#q').addEventListener('input',render);$('#gonly').addEventListener('change',render);
$('#gyms').addEventListener('change',e=>{gymF=e.target.value;sel=null;render()});

function gymNames(){const last=new Map();for(const w of W)if(w.gym&&!(last.get(w.gym)>w.date))last.set(w.gym,w.date);
  return [...last.keys()].sort((a,b)=>last.get(a)<last.get(b)?1:-1)}
function renderGymPick(isNew){const v=$('#fg').value.trim(),gs=gymNames(),known=gs.includes(v),nw=isNew||(!!v&&!known);
  $('#fgp').innerHTML=gs.map(g=>`<button type="button" class="chip" data-pg="${esc(g)}" aria-pressed="${!nw&&g===v}">${esc(gymName(g))}</button>`).join('')+
    `<button type="button" class="chip add" data-pg="" aria-pressed="${nw}">+ Новый зал</button>`;
  $('#fg').hidden=!nw;const ff=$('#fgf');ff.hidden=!nw;if(nw&&!ff.firstChild){let L={};try{L=JSON.parse(ls.get('lia_gfloc')||'{}')}catch(e){}setHTML(ff,gymFinderHTML(L))}}
let gfPlace=null,gfT=0,gfAC=null,gfList=[];
const gfRow=g=>`<button type="button" class="gfitem" data-gfp="${esc(g.pick)}" aria-pressed="false"><b>${esc(g.name)}</b>${g.addr?`<span>${esc(g.addr)}</span>`:''}</button>`;
function gfRender(){const f=($('#gf_flt')?.value||'').trim().toLowerCase(),L=gfList.filter(g=>!f||(g.name+' '+g.addr).toLowerCase().includes(f)),A=L.filter(g=>g.addr),N=L.filter(g=>!g.addr);
  setHTML($('#gf_list'),(A.length?A.map(gfRow).join(''):'')+(N.length?`<details class="gfnoaddr"${A.length?'':' open'}><summary>Без адреса (${N.length})</summary><div class="gfgrid">${N.map(gfRow).join('')}</div></details>`:'')+(L.length?'':'<p class="note">Ничего не нашлось — измени фильтр.</p>'))}
async function gfSearch(){const cc=$('#gf_cc').value,city=$('#gf_city').value.trim(),msg=$('#gf_msg'),b=$('#gf_go');
  if(!city){msg.textContent='Введи город';$('#gf_city').focus();return}
  clearTimeout(gfT);gfAC?.abort();gfHideSug();ls.set('lia_gfloc',JSON.stringify({country:cc,city}));msg.textContent='Ищу залы…';setHTML($('#gf_res'),'');b.disabled=true;
  try{const r=await findGyms(cc,city,gfPlace&&gfPlace.name===city?gfPlace:null);
    if(!r.city)msg.textContent='Город не найден — проверь название';
    else if(!r.gyms.length)msg.textContent=`В OpenStreetMap нет залов в городе ${r.city} — впиши название вручную.`;
    else{const cnt={};for(const g of r.gyms)cnt[g.name]=(cnt[g.name]||0)+1;
      gfList=r.gyms.map(g=>({...g,pick:cnt[g.name]>1&&g.addr?`${g.name} (${g.addr})`:g.name}));
      msg.textContent=`${r.city}: найдено ${r.gyms.length}. Выбери свой зал:`;
      setHTML($('#gf_res'),`<label class="f gfflt"><span class="sr">Фильтр</span><input id="gf_flt" placeholder="Фильтр: название или улица" autocomplete="off"></label><div class="gflist" id="gf_list"></div>`);gfRender()}}
  catch(err){msg.textContent='Не получилось связаться с картой — проверь интернет или впиши название вручную.'}
  finally{b.disabled=false}}
function gfHideSug(){const u=$('#gf_sug');if(u){u.hidden=true;$('#gf_city').setAttribute('aria-expanded','false')}}
$('#fgf').addEventListener('click',e=>{const b=e.target.closest('button,[data-gfc]');if(!b)return;
  if(b.dataset.gfc!=null){const c=gfSugs[+b.dataset.gfc];gfPlace=c;$('#gf_city').value=c.name;gfSearch();return}
  if(b.dataset.gfp){$('#fg').value=b.dataset.gfp;for(const x of document.querySelectorAll('[data-gfp]'))x.setAttribute('aria-pressed',x===b);return}
  if(b.id==='gf_go')gfSearch()});
let gfSugs=[];
$('#fgf').addEventListener('input',e=>{const t=e.target;
  if(t.id==='gf_flt'){gfRender();return}
  if(t.id==='gf_cc'){gfPlace=null;gfHideSug();return}
  if(t.id!=='gf_city')return;gfPlace=null;clearTimeout(gfT);gfAC?.abort();const q=t.value.trim();if(q.length<2){gfHideSug();return}
  gfT=setTimeout(async()=>{gfAC=new AbortController();try{gfSugs=await suggestCities($('#gf_cc').value,q,gfAC.signal);if($('#gf_city').value.trim()!==q)return;const u=$('#gf_sug');
    if(!gfSugs.length){gfHideSug();return}
    setHTML(u,gfSugs.map((c,i)=>`<li role="option" tabindex="-1" data-gfc="${i}"><b>${esc(c.name)}</b>${c.region?`<span>${esc(c.region)}</span>`:''}</li>`).join(''));u.hidden=false;t.setAttribute('aria-expanded','true')}catch(err){/* без подсказок */}},450)});
$('#fgf').addEventListener('keydown',e=>{const t=e.target;
  if(t.id==='gf_city'&&e.key==='ArrowDown'){const f=$('#gf_sug li');if(f&&!$('#gf_sug').hidden){e.preventDefault();f.focus()}return}
  if(t.dataset?.gfc!=null){if(e.key==='Enter'||e.key===' '){e.preventDefault();t.click()}else if(e.key==='ArrowDown'){e.preventDefault();(t.nextElementSibling||t).focus()}else if(e.key==='ArrowUp'){e.preventDefault();(t.previousElementSibling||$('#gf_city')).focus()}else if(e.key==='Escape'){gfHideSug();$('#gf_city').focus()}return}
  if(e.key==='Enter'&&t.id==='gf_city'){e.preventDefault();gfSearch()}});
function exNames(){return [...knownM.keys()].sort((a,b)=>a.localeCompare(b,'ru'))}
function lastUse(ex){const gym=$('#fg').value.trim();let best=null,same=null;
  for(const w of live(W))for(const it of w.items||[])if(it.ex===ex){const r={...it,date:w.date,gym:w.gym};if(!best||r.date>best.date)best=r;if(w.gym===gym&&(!same||r.date>same.date))same=r}
  return same||best}
function hintFor(ex){if(!ex)return '';const gym=$('#fg').value.trim();
  const rows=live(W).flatMap(w=>(w.items||[]).filter(i=>i.ex===ex).map(i=>({...i,date:w.date,gym:w.gym})));
  const l=lastUse(ex);if(!l)return '';
  const rc=recsOf(rows).map(r=>`${r.r} ${raz(r.r)} — ${fmt(r.w)}`).join(' · ');
  const pg=progression(rows.filter(r=>r.gym===(gym||l.gym)));
  return `Прошлый раз ${dShort(l.date)} (${l.gym}): ${lastTxt(l)}`+(rc?`\nРекорды: ${rc} кг`:'')+(pg?`\nСовет: ${fmt(pg.w)} кг × ${pg.r} — ${pg.why}`:'')}
// Вес: «на 1 руку/ногу» или «общий»; рука это или нога — по справочнику, иначе по мышцам упражнения
const LEGM=new Set(['quads','hams','adductors','calves','glutes','gmed']);
function limbOf(ex){if(!ex)return null;const c=catalogOf(ex);if(c?.wt==='arm'||c?.wt==='leg')return c.wt;const p=profileOf(ex,M);if(!p)return null;
  let l=0,o=0;for(const [k,v] of Object.entries(p.m))LEGM.has(k)?l+=v:o+=v;return l>o?'leg':'arm'}
const oneTxt=ex=>({leg:'на 1 ногу',arm:'на 1 руку'})[limbOf(ex)]||'на 1 руку/ногу';
const wtSeg=(ex,wt,attr='data-wt')=>[['one',oneTxt(ex)],['total','общий']].map(([k,t])=>`<button type="button" ${attr}="${k}" aria-pressed="${(wt==='total')===(k==='total')}">${t}</button>`).join('');
function setWt(row,wt,ex){for(const b of row.querySelectorAll('[data-wt]')){b.setAttribute('aria-pressed',(wt==='total')===(b.dataset.wt==='total'));if(b.dataset.wt==='one'&&ex!==undefined)b.textContent=oneTxt(ex)}
  if(wt&&wt!=='total')row.dataset.lw=wt}
const readWt=(row,ex)=>row.querySelector('[data-wt=total][aria-pressed=true]')?'total':limbOf(ex)||row.dataset.lw||'arm';
function rowHTML(it={}){
  const known=it.ex&&knownM.has(it.ex),inCat=it.ex&&!known&&catalogOf(it.ex)?.n===it.ex,isNew=it.ex&&!known&&!inCat,wt=it.ex?(it.wt||catalogOf(it.ex)?.wt||wtOf(it)):'total';
  const opts=exNames().map(e=>`<option value="${esc(e)}" ${e===it.ex?'selected':''}>${esc(e)}</option>`).join('');
  const copts=CATALOG.filter(c=>!knownM.has(c.n)).map(c=>c.n).sort((a,b)=>a.localeCompare(b,'ru')).map(e=>`<option value="${esc(e)}" ${e===it.ex?'selected':''}>${esc(e)}</option>`).join('');
  const note=[it.v,it.n].filter(Boolean).join(' · ');
  return `<div class="row${isNew?' new':''}"${wt!=='total'?` data-lw="${wt}"`:''}>
  <div class="top2"><span class="num"></span><select class="exs" aria-label="Упражнение"><option value="">Выбери упражнение…</option><option value="__new" ${isNew?'selected':''}>+ Новое упражнение</option><optgroup label="Мои упражнения">${opts}</optgroup><optgroup label="Справочник">${copts}</optgroup></select><button type="button" class="ghost mv" data-mv="-1" aria-label="Переместить выше">↑</button><button type="button" class="ghost mv" data-mv="1" aria-label="Переместить ниже">↓</button><button type="button" class="ghost rm" aria-label="Убрать упражнение">✕</button></div>
  <div class="newx"><input type="text" class="exn" placeholder="Название нового упражнения" value="${esc(isNew?it.ex:'')}" aria-label="Название нового упражнения"></div>
  <div class="f"><span class="lb">Вес, кг</span><div class="stp"><button type="button" data-st="-0.5" aria-label="Вес меньше на 0,5" tabindex="-1">−</button><input class="fw" inputmode="decimal" aria-label="Вес, кг" value="${esc(it.w!=null?fmt(it.w):'')}"><button type="button" data-st="0.5" aria-label="Вес больше на 0,5" tabindex="-1">+</button></div></div>
  <div class="f wfull mcf" data-mc="${esc(it.mc||'')}" hidden><span class="lb">Тренажёр</span><div class="mcrow"><select class="mcs" aria-label="Тренажёр"></select><button type="button" class="ghost sm mce" hidden>Настроить</button></div><p class="mcr note" aria-live="polite"></p></div>
  <div class="f"><span class="lb">Вес считается</span><div class="seg" role="group" aria-label="Как считается вес">${wtSeg(it.ex,wt)}</div></div>
  <div class="f"><span class="lb">Подходы</span><div class="stp"><button type="button" data-st="-1" aria-label="Меньше подходов" tabindex="-1">−</button><input class="fs" inputmode="numeric" aria-label="Подходы" value="${esc(it.s??'')}"><button type="button" data-st="1" aria-label="Больше подходов" tabindex="-1">+</button></div></div>
  <div class="f"><span class="lb">Повторов</span><div class="stp"><button type="button" data-st="-1" aria-label="Меньше повторов" tabindex="-1">−</button><input class="fr" inputmode="numeric" aria-label="Повторов в подходе" value="${esc(it.r??'')}"><button type="button" data-st="1" aria-label="Больше повторов" tabindex="-1">+</button></div></div>
  <label class="f wide wfull">Уровень / резинка<input class="fl" list="bandlist" placeholder="например, 5 ур или зелёная резинка" value="${esc(it.l)}"></label>
  <label class="f wide wfull">Заметка<input class="fn" placeholder="хват, ощущения…" value="${esc(note)}"></label>
  <p class="hint">${esc(known?hintFor(it.ex):'')}</p></div>`}
function renum(){[...$('#rows').children].forEach((r,i)=>r.querySelector('.num').textContent=i+1)}
let saveHook=null;
// длительность, ккал и пульс с часов: пустое поле — убрать значение
function watchOf(w){for(const [id,k] of [['#fdur','dur'],['#fkc','kcal'],['#fhr','hr'],['#fhm','hrmax']]){const v=num($(id).value);if(v>0)w[k]=Math.round(v);else delete w[k]}return w}
function openEd(w,copy,pre,hook){
  saveHook=hook||null;
  editId=w&&!copy?w.id:null;
  $('#dt').textContent=editId?'Изменить тренировку':'Новая тренировка';
  $('#fd').value=editId?w.date:new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);
  for(const [id,k] of [['#fdur','dur'],['#fkc','kcal'],['#fhr','hr'],['#fhm','hrmax']])$(id).value=editId&&w[k]>0?w[k]:'';
  $('#fg').value=w?.gym||([...W].sort((a,b)=>a.date<b.date?1:-1)[0]?.gym||'');renderGymPick();
  $('#fc').innerHTML='<option value="">— пусто —</option>'+[...W].sort((a,b)=>a.date<b.date?1:-1).slice(0,30).map(x=>`<option value="${esc(x.id)}">${esc(dShort(x.date)+' '+gymName(x.gym)+': '+(x.items||[]).slice(0,2).map(i=>i.ex).join(', '))}</option>`).join('');
  const items=w?(w.items||[]).map(it=>({...it,wt:wtOf(it)})):[pre?{ex:pre}:{}];
  $('#rows').innerHTML=items.map(rowHTML).join('');renum();initRows();$('#ferr').textContent='';
  // на телефоне не открываем сразу клавиатуру/календарь — фокус на заголовок окна
  $('#qmsg').textContent='Можно несколько упражнений через «;». На iPhone диктовать можно и кнопкой микрофона на клавиатуре.';$('#qin').value='';
  if(!w&&!pre&&loadDraft())$('#qmsg').textContent='Восстановлен незаконченный черновик тренировки.';
  openOv($('#ov'));(mob.matches?$('#dt'):$('#fd')).focus({preventScroll:true});
}
const mob=matchMedia('(max-width:700px)');
const addLabel=()=>{$('#add .lab').textContent=document.documentElement.dataset.tab==='body'&&mob.matches?'Записать замер':'Записать тренировку'};
mob.addEventListener('change',addLabel);
$('#add').onclick=()=>document.documentElement.dataset.tab==='body'&&mob.matches?openB(null):pickSport('past');
// Новая тренировка: сначала вид спорта, потом «Начать» или «Записать прошедшую». Только зал — сразу силовая, как раньше.
let spkSel='strength';
function pickSport(mode){
  if(liveActive())return openLive();
  if(onlyGym(PR))return mode==='past'?openEd(null):startLive();
  const mine=mySports(PR).map(s=>s.id),rest=SPORTS_PICK.map(s=>s.id).filter(id=>!mine.includes(id));
  spkSel=mine[0]||'strength';
  const btn=id=>`<button type="button" class="spk" data-spk="${esc(id)}" aria-pressed="${id===spkSel}">${esc(sportOf(id).n)}</button>`;
  setHTML($('#spk_list'),`<div class="spkg">${mine.map(btn).join('')}</div><details class="spkmore"><summary>Другие виды</summary><div class="spkg">${rest.map(btn).join('')}</div></details>`);
  $('#spk_sel').textContent='Выбран вид: '+sportOf(spkSel).n;
  openOv($('#spkv'));$('#spk_list [aria-pressed=true]')?.focus()}
$('#spk_list').addEventListener('click',e=>{const b=e.target.closest('[data-spk]');if(!b)return;spkSel=b.dataset.spk;
  for(const x of $('#spk_list').querySelectorAll('[data-spk]'))x.setAttribute('aria-pressed',String(x===b));$('#spk_sel').textContent='Выбран вид: '+sportOf(spkSel).n});
function spkGo(mode){const id=spkSel;closeOv($('#spkv'),false,id!=='strength');
  if(id==='strength')return mode==='start'?startLive():openEd(null);
  newAct(id,mode==='start')}
$('#spk_start').onclick=()=>spkGo('start');$('#spk_past').onclick=()=>spkGo('past');
$('#jlive').onclick=()=>pickSport('start');$('#jpast').onclick=()=>pickSport('past');
{let lastY=scrollY;addEventListener('scroll',()=>{const y=scrollY,h=document.documentElement;if(y>lastY+8&&y>160)h.classList.add('fabmin');else if(y<lastY-8||y<160)h.classList.remove('fabmin');if(Math.abs(y-lastY)>8)lastY=y},{passive:true})}
$('#cancel').onclick=()=>closeOv($('#ov'));
$('#addrow').onclick=()=>{$('#rows').insertAdjacentHTML('beforeend',rowHTML());renum();fillMc($('#rows').lastElementChild);const r=$('#rows').lastElementChild;r.classList.add('rin');r.scrollIntoView({block:'nearest',behavior:RM()?'auto':'smooth'});r.querySelector('select').focus({preventScroll:true})};
$('#rows').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.classList.contains('rm')){const row=b.closest('.row');if(RM()){row.remove();renum()}else{row.classList.add('rout');setTimeout(()=>{row.remove();renum()},200)}}
  else if(b.dataset.st){const inp=b.parentElement.querySelector('input'),d=+b.dataset.st;const v=Math.max(0,Math.round(((num(inp.value)||0)+d)*100)/100);inp.value=fmt(v);
    inp.classList.remove('bump');void inp.offsetWidth;inp.classList.add('bump')}
  else if(b.dataset.wt){for(const x of b.parentElement.children)x.setAttribute('aria-pressed',x===b)}
  else if(b.dataset.mv){const row=b.closest('.row'),to=b.dataset.mv==='-1'?row.previousElementSibling:row.nextElementSibling;if(!to)return;b.dataset.mv==='-1'?to.before(row):to.after(row);renum();b.focus();saveDraft()}});
$('#rows').addEventListener('input',e=>{const p=e.target.closest('[aria-invalid]');if(p)p.removeAttribute('aria-invalid')});
$('#rows').addEventListener('change',e=>{
  if(!e.target.classList.contains('exs'))return;
  const row=e.target.closest('.row'),v=e.target.value;
  row.classList.toggle('new',v==='__new');
  if(v==='__new'){row.querySelector('.hint').textContent='';row.querySelector('.exn').focus();return}
  row.querySelector('.hint').textContent=hintFor(v);
  const l=lastUse(v)||live(W).flatMap(w=>w.items||[]).reverse().find(i=>i.ex===v);
  if(!l)setWt(row,catalogOf(v)?.wt||'total',v);
  if(l){setWt(row,wtOf(l),v);
    const f=row.querySelector('.fw'),fs=row.querySelector('.fs'),fr=row.querySelector('.fr');
    if(!f.value&&!fs.value&&!fr.value){if(l.w!=null)f.value=fmt(l.w);if(l.s)fs.value=l.s;if(l.r)fr.value=l.r;
      for(const i of [f,fs,fr])i.closest('.stp').removeAttribute('aria-invalid')}}
});
$('#fgp').addEventListener('click',e=>{const b=e.target.closest('[data-pg]');if(!b)return;
  if(b.dataset.pg){$('#fg').value=b.dataset.pg;renderGymPick(false)}
  else{$('#fg').value='';renderGymPick(true);$('#fg').focus()}
  $('#fg').dispatchEvent(new Event('change'))});
$('#fg').addEventListener('change',()=>{for(const r of $('#rows').children){const v=r.querySelector('.exs').value;if(v&&v!=='__new')r.querySelector('.hint').textContent=hintFor(v)}});
$('#fc').onchange=e=>{const w=W.find(x=>x.id===e.target.value);if(w){$('#rows').innerHTML=(w.items||[]).map(it=>rowHTML({...it,wt:wtOf(it)})).join('');renum();initRows();if(!$('#fg').value){$('#fg').value=w.gym;renderGymPick()}}};
$('#form').addEventListener('submit',async e=>{
  e.preventDefault();
  const date=$('#fd').value,gym=$('#fg').value.trim();
  let bad='',firstBad=null;
  for(const x of $('#rows').querySelectorAll('[aria-invalid]'))x.removeAttribute('aria-invalid');
  const items=[...$('#rows').children].map((r,i)=>{
    const sel=r.querySelector('.exs').value,isNew=sel==='__new';
    const ex=isNew?r.querySelector('.exn').value.trim():sel;
    if(!ex){if(isNew){bad=`Впиши название нового упражнения (№${i+1})`;firstBad=firstBad||r.querySelector('.exn')}return null}
    const s=num(r.querySelector('.fs').value),rp=num(r.querySelector('.fr').value);
    if(!s||!rp){bad=bad||`Укажи ${!s&&!rp?'подходы и повторы':!s?'подходы':'повторы'} у «${ex}»`;
      for(const [v,c] of [[s,'.fs'],[rp,'.fr']])if(!v){r.querySelector(c).closest('.stp').setAttribute('aria-invalid','true');firstBad=firstBad||r.querySelector(c)}
      return null}
    return {ex,m:isNew?false:knownM.has(ex)?!!knownM.get(ex):['mc','pl','cb','sm'].includes(catalogOf(ex)?.eq),s:Math.round(s),r:Math.round(rp),w:num(r.querySelector('.fw').value),
      wt:readWt(r,ex),...(mcOf(r)?{mc:mcOf(r)}:{}),l:r.querySelector('.fl').value.trim(),v:'',n:r.querySelector('.fn').value.trim()}
  }).filter(Boolean);
  if(bad){$('#ferr').textContent=bad;firstBad&&firstBad.focus();return}
  if(!date){$('#ferr').textContent='Укажи дату';return}
  if(!gym){$('#ferr').textContent=$('#fg').hidden?'Выбери зал — от него зависит прогресс на тренажёрах':'Впиши название нового зала';($('#fg').hidden?$('#fgp button'):$('#fg')).focus();return}
  if(!items.length){$('#ferr').textContent='Добавь хотя бы одно упражнение';return}
    const id=editId||('w-'+date+'-'+Date.now().toString(36));
  const wasEdit=!!editId,nw=watchOf({...(editId?W.find(x=>x.id===editId)||{}:{}),id,date,gym,items}),hook=saveHook;saveHook=null;change({t:'up',w:nw});ls.del('lia_draft');closeOv($('#ov'));location.hash=hook?'program':'journal';if(hook)hook(nw);
  const prs=prsOf(live(W),nw);
  flash(wasEdit?'Тренировка обновлена':'Тренировка записана 💪');
  for(const p of prs.slice(0,3))flash(`🏆 Рекорд: ${p.ex} — ${prTxt(p)}`);
  requestAnimationFrame(()=>{const c=document.querySelector(`.wkc[data-id="${CSS.escape(id)}"]`);if(c){c.classList.remove('hl');void c.offsetWidth;c.classList.add('hl');c.scrollIntoView({block:'nearest',behavior:RM()?'auto':'smooth'})}})
});

function dl(name,text,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)}
const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);
async function exportXlsx(){flash('Готовлю таблицу…');
  try{const {buildWorkbook,loadExcelJS}=await import('./export.js'),X=await loadExcelJS(),wb=buildWorkbook(X,{W,B,FD,WA,M,MC,PR,today:today()});
    const buf=await wb.xlsx.writeBuffer();dl('dnevnik-sily-'+today()+'.xlsx',buf,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    flash('Таблица скачана. Для Google Таблиц: sheets.new → Файл → Импорт → Загрузка')}
  catch(e){flash('Не получилось сделать таблицу — проверь соединение и попробуй ещё раз')}}
$('#exp2').onclick=exportXlsx;
// в копию попадают и данные только с устройства (цикл, БАДы, здоровье) — чтобы перенести их на новый телефон
$('#bk').onclick=()=>dl('lia-fit-'+today()+'.json',JSON.stringify({v:2,workouts:W,body:B,muscles:M,machines:MC,profile:PR,food:FD,water:WA,local:{cycle:loadCycle(),well:loadWell(),supps:loadSupps(),health:loadHealth()}}),'application/json');
$('#imp').onchange=async e=>{const f=e.target.files[0];if(!f)return;
  try{const raw=JSON.parse(await f.text());const d=Array.isArray(raw)?raw:raw&&raw.workouts;const bd=raw&&Array.isArray(raw.body)?raw.body:null,mu=raw&&raw.muscles&&typeof raw.muscles==='object'?raw.muscles:null,mcs=raw&&Array.isArray(raw.machines)?raw.machines:null,nut={profile:raw?.profile,food:Array.isArray(raw?.food)?raw.food:undefined,water:raw?.water};if(!Array.isArray(d)||!d.every(w=>w&&typeof w.date==='string'&&Array.isArray(w.items)))throw 0;
    const lc=raw&&raw.local;if(lc&&typeof lc==='object'){if(lc.cycle)ls.set('lia_cycle',JSON.stringify(lc.cycle));if(lc.well)ls.set('lia_well',JSON.stringify(lc.well));if(lc.supps)ls.set('lia_supps',JSON.stringify(lc.supps));if(lc.health)saveHealth(lc.health);touchLocal()}
    change({t:'all',list:d.map(w=>({...w,id:String(w.id||'w-'+w.date)})),body:bd,muscles:mu,machines:mcs,...nut});renderWellness();flash('Копия загружена: '+W.length+' тренировок.')}
  catch(err){flash('Это не похоже на файл резервной копии дневника.')}
  e.target.value=''};
// Пять разделов, внутри — подразделы (вкладки-чипы над содержимым)
const GROUPS=[['today',[['progress','Сегодня']]],
  ['train',[['journal','Журнал'],['program','Планы'],['library','Библиотека'],['other','Новая тренировка']]],
  ['food',[['food','Дневник питания'],['recipes','Рецепты']]],
  ['progress',[['sports','Общий'],['growth','Силовые'],['muscles','Мышцы'],['body','Вес и замеры'],['steps','Шаги']]],
  ['profile',[['profile','Профиль'],['health','Здоровье'],['supps','Добавки и витамины'],['cycle','Цикл']]]];
const TABS=GROUPS.flatMap(g=>g[1].map(x=>x[0])),grpOf=t=>GROUPS.find(g=>g[1].some(x=>x[0]===t));
function showTab(){const h=location.hash.slice(1),t=TABS.includes(h)?h:'progress';document.documentElement.dataset.tab=t;addLabel();
  for(const n of TABS){const el=$('#tab-'+n);const was=el.hidden;el.hidden=t!==n;if(t===n&&was){el.classList.remove('tabin');void el.offsetWidth;el.classList.add('tabin');clearTimeout(el._tt);el._tt=setTimeout(()=>el.classList.remove('tabin'),700)}}
  if(t==='body')for(const sv of [$('#bw')]){delete sv.dataset.drawn;sv._draw&&sv._draw()}
  if(t==='body')renderPhotos();
  if(t==='food'){const c=$('#fch');if(c){delete c.dataset.drawn;c._draw&&c._draw()}}
  if(t==='muscles'){const c=$('#mch');if(c){delete c.dataset.drawn;c._draw&&c._draw()}}
  if(['cycle','supps','health'].includes(t))renderWellness(t);
  if(t==='profile')renderProfile();
  const gymC=gymInCtx(),[g,all]=grpOf(t),subs=all.filter(([k])=>(k!=='cycle'||PR.sex==='f'||t==='cycle')&&k!=='other'&&(gymC||!['program','growth','muscles'].includes(k)||k===t));
  for(const a of document.querySelectorAll('.tabs a')){const on=a.dataset.grp===g;a.setAttribute('aria-current',on?'page':'false');if(on)a.setAttribute('href','#'+t)}
  const sn=$('#subnav');sn.hidden=subs.length<2;
  if(subs.length>1)setHTML($('#subw'),subs.map(([k,l])=>`<a class="chip" href="#${k}" aria-controls="tab-${k}"${k===t?' aria-current="page"':''}>${l}</a>`).join(''));
  {const w=$('#subw'),c=w.querySelector('[aria-current=page]');if(c&&!sn.hidden){const l=c.offsetLeft-w.offsetLeft;if(l<w.scrollLeft||l+c.offsetWidth>w.scrollLeft+w.clientWidth)w.scrollLeft=Math.max(0,l-16)}}
  moveInd();chipMore();
  if(t==='progress'&&window._ro){const c=$('#ch');if(c){delete c.dataset.drawn;window._ro.disconnect();window._ro.observe(c)}}}
// подразделы не влезают — край затухает, чтобы было видно, что ряд прокручивается
function chipMore(){const c=$('#subw');if(c)c.classList.toggle('more',c.scrollLeft+c.clientWidth<c.scrollWidth-4)}
$('#subw').addEventListener('scroll',chipMore,{passive:true});addEventListener('resize',chipMore);
function moveInd(){const a=document.querySelector('.tabs a[aria-current=page]'),ind=document.querySelector('.tabs .ind');if(!ind)return;if(!a){ind.style.width='0';return}
  ind.style.width=a.offsetWidth+'px';ind.style.transform=`translateX(${a.offsetLeft}px)`;
  const w=a.parentElement;if(a.offsetLeft<w.scrollLeft||a.offsetLeft+a.offsetWidth>w.scrollLeft+w.clientWidth)w.scrollTo({left:a.offsetLeft-16,behavior:RM()?'auto':'smooth'})}
addEventListener('hashchange',showTab);showTab();
addEventListener('resize',moveInd);document.fonts&&document.fonts.ready.then(moveInd);
requestAnimationFrame(()=>requestAnimationFrame(()=>document.querySelector('.tabs').classList.add('ready')));
$('#jf').addEventListener('change',render);$('#jt').addEventListener('change',render);
$('#jsp').addEventListener('click',e=>{const b=e.target.closest('[data-jsp]');if(!b)return;jSp=b.dataset.jsp;jAll=false;render()});
$('#jr').onclick=()=>{$('#jf').value='';$('#jt').value='';jAll=false;render()};
$('#jall').onclick=()=>{jAll=!jAll;render();if(!jAll)$('#tab-journal').scrollIntoView({behavior:RM()?'auto':'smooth'})};
function lineChart(svg,series,unit){
  const draw=()=>{const Wd=svg.clientWidth,H=svg.clientHeight;if(!Wd)return;
    const small=Wd<520,L=small?34:42,R=16,T=22,Bm=30;
    const all=series.flatMap(se=>se.pts);if(!all.length){svg.innerHTML=`<text x="${Wd/2}" y="${H/2}" text-anchor="middle" fill="var(--mute)" font-size="14">Пока нет данных</text>`;return}
    const ts=all.map(p=>Date.parse(p.d));let t0=Math.min(...ts),t1=Math.max(...ts);if(t0===t1){t0-=864e5;t1+=864e5}
    // ось времени с «разрывами»: перерыв дольше 3 месяцев сжимается до 45 дней, чтобы годы без записей не съедали график
    const ud=[...new Set(all.map(p=>p.d))].sort(),eff={},brk=[];let acc=0;
    ud.forEach((d,i)=>{if(i){const dt=Date.parse(d)-Date.parse(ud[i-1]);if(dt>90*864e5){acc+=45*864e5;brk.push([ud[i-1],d])}else acc+=dt}eff[d]=acc});
    const effMax=acc||864e5*2,effOf=d=>ud.length>1?eff[d]:864e5;
    let lo=Math.min(...all.map(p=>p.v)),hi=Math.max(...all.map(p=>p.v));if(lo===hi){lo-=1;hi+=1}const pad=(hi-lo)*.06;lo-=pad;hi+=pad;const yt=niceTicks(lo,hi,5);lo=yt.lo;hi=yt.hi;
    const x=d=>L+effOf(d)/effMax*(Wd-L-R),y=v=>T+(1-(v-lo)/(hi-lo))*(H-T-Bm);
    const an=!svg.dataset.drawn;svg.dataset.drawn=1;let s='';
    for(const v of yt.ticks){const yy=y(v);s+=`<line x1="${L}" x2="${Wd-R}" y1="${yy}" y2="${yy}" stroke="var(--line)"/><text x="${L-6}" y="${yy+4}" text-anchor="end" font-size="12" fill="var(--mute)">${esc(fmt(v))}</text>`}
    for(const [a,b] of brk){const xm=(x(a)+x(b))/2;s+=`<rect x="${xm-7}" y="${T}" width="14" height="${H-T-Bm}" fill="var(--card)" opacity=".65"/><text x="${xm}" y="${H-Bm+4}" text-anchor="middle" font-size="13" fill="var(--mute)">⫽</text>`}
    const ds=[...new Set(all.map(p=>p.d))].sort(),nt=Math.max(2,Math.floor((Wd-L-R)/(small?58:70)));
    const st=Math.max(1,Math.ceil(ds.length/nt));let lastX=-1e9;
    ds.forEach((d,i)=>{if(i%st&&i!==ds.length-1)return;const xx=x(d);if(xx-lastX<(small?46:54))return;lastX=xx;s+=`<text x="${xx}" y="${H-8}" text-anchor="middle" font-size="12" fill="var(--mute)">${esc(dAxis(d,(t1-t0)/864e5))}</text>`});
    series.forEach(se=>{if(!se.pts.length)return;
      // перерыв больше 3 месяцев — линия рвётся, между кусками тонкий пунктир (не «наклон через годы»)
      const gap=i=>i>0&&Date.parse(se.pts[i].d)-Date.parse(se.pts[i-1].d)>90*864e5;
      s+=`<path class="${an?'ln':''}" pathLength="1" d="${se.pts.map((p,i)=>(i&&!gap(i)?'L':'M')+x(p.d)+' '+y(p.v)).join('')}" fill="none" stroke="${se.c}" stroke-width="${se.wd||2.5}" stroke-linejoin="round" stroke-linecap="round"/>`;
      se.pts.forEach((p,i)=>{if(gap(i)){const a=se.pts[i-1];s+=`<line x1="${x(a.d)}" y1="${y(a.v)}" x2="${x(p.d)}" y2="${y(p.v)}" stroke="${se.c}" stroke-width="1.5" stroke-dasharray="3 6" opacity=".45"/>`}});
      const roomy=(Wd-L-R)/Math.max(1,se.pts.length-1)>=64,vs=se.pts.map(p=>p.v),vMin=Math.min(...vs),vMax=Math.max(...vs);
      se.pts.forEach((p,i)=>{const cx=x(p.d),cy=y(p.v),last=i===se.pts.length-1,first=i===0;
        s+=`<g><circle class="${an?'pt':''}" style="--i:${i}" cx="${cx}" cy="${cy}" r="${last?5:3.5}" fill="${last?se.c:'var(--card)'}" stroke="${se.c}" stroke-width="2"/></g>`;
        if(se.lab&&(roomy||first||last||(!roomy&&(p.v===vMin&&vs.indexOf(vMin)===i||p.v===vMax&&vs.indexOf(vMax)===i))))s+=`<text x="${cx}" y="${cy-10}" text-anchor="${last&&!first?'end':first&&!last?'start':'middle'}" font-size="12" font-weight="${last||first?700:500}" fill="var(--ink)">${esc(fmt(p.v))}</text>`})});
    svg.innerHTML=s+'<g class="hov"></g>';
    const byD=new Map();series.forEach(se=>se.pts.forEach(p=>{if(!byD.has(p.d))byD.set(p.d,[]);byD.get(p.d).push({se,p})}));
    tipify(svg,[...byD.entries()].sort((a,b)=>a[0]<b[0]?-1:1).map(([d,arr])=>({x:x(d),ys:arr.map(o=>({y:y(o.p.v),c:o.se.c})),
      html:`<b>${esc(dLong(d))}</b>`+arr.map(o=>`<br>${o.se.name?`<i style="background:${o.se.c}"></i>${esc(o.se.name)}: `:''}${esc(fmt(o.p.v))} ${unit}`).join('')})),T,H-Bm)};
  svg._draw=draw;if(svg._ro)svg._ro.disconnect();svg._ro=new ResizeObserver(draw);svg._ro.observe(svg);
}
// мини-график для карточки замера: без осей, линия + мягкая заливка, точки начала и конца
function sparkSVG(pts){const n=pts.length;if(n<2)return '<svg class="mspark" viewBox="0 0 200 56" aria-hidden="true"><line x1="0" x2="200" y1="28" y2="28" stroke="var(--line)" stroke-dasharray="4 5"/></svg>';
  const vs=pts.map(p=>p.v);let lo=Math.min(...vs),hi=Math.max(...vs);if(lo===hi){lo-=1;hi+=1}
  const X=(p,k)=>6+k/(n-1)*188,Y=v=>6+(1-(v-lo)/(hi-lo))*44,d=pts.map((p,k)=>(k?'L':'M')+X(p,k).toFixed(1)+' '+Y(p.v).toFixed(1)).join('');
  return `<svg class="mspark" viewBox="0 0 200 56" preserveAspectRatio="none" aria-hidden="true"><path d="${d}L194 56L6 56Z" fill="var(--acc)" opacity=".10"/><path d="${d}" fill="none" stroke="var(--acc)" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/></svg>`}
/* «До и после» за выбранный период: тело, сила, тренировки и питание рядом */
function renderBA(L,pf,pt){const P=L.filter(m=>m.date>=pf&&m.date<=pt),el=$('#bba');
  const rows=[...MEAS_MAIN.map(([k,t,u])=>[k,t,u]),...MEAS_EXTRA.map(([k,t])=>[k,t,'см'])].map(([k,t,u])=>{const a=P.filter(m=>m[k]!=null);return a.length>1&&a[0].date!==a[a.length-1].date?{t,u,from:a[0][k],to:a[a.length-1][k],fd:a[0].date,td:a[a.length-1].date}:null}).filter(Boolean);
  if(!rows.length){el.hidden=true;setHTML(el,'');return}
  const f=rows.reduce((m,r)=>r.fd<m?r.fd:m,rows[0].fd),t=rows.reduce((m,r)=>r.td>m?r.td:m,rows[0].td),dg=digest(W,B,M,MC,f,t),FS=periodSummary(FD,WA,f,t,null);
  const d=v=>{const x=Math.round(v*10)/10;return `${x>0?'+':x<0?'−':''}${fmt(Math.abs(x))}`};
  el.hidden=false;
  setHTML(el,`<h3 id="bbah">До и после <span class="note">${esc(dShort(f))} → ${esc(dShort(t))}</span></h3>
    <div class="bbag"><div><p class="ovl">Тело</p><ul class="bbal">${rows.map(r=>`<li><span>${esc(r.t)}</span><span class="n">${esc(fmt(r.from))} → <b>${esc(fmt(r.to))}</b> ${esc(r.u)}</span><b class="n ${r.to<r.from?'up':r.to>r.from?'down':''}">${esc(d(r.to-r.from))}</b></li>`).join('')}</ul></div>
    <div><p class="ovl">За это время</p><ul class="bbal"><li><span>Тренировок</span><b class="n">${dg.workouts}</b></li>
      <li><span>Сила в среднем</span><b class="n ${dg.avgPct>0?'up':dg.avgPct<0?'down':''}">${dg.avgPct!=null?esc(pctT(dg.avgPct)):'—'}${dg.avgN?`<small> · ${dg.avgN} из ${dg.avgOf}</small>`:''}</b></li>
      ${FS.logged?`<li><span>Калории в день</span><b class="n">${esc(kc(FS.avg))}</b></li>`:''}</ul>
      <p class="note">Зелёным — изменения в сторону уменьшения объёмов и роста силы. Что считать хорошим, зависит от твоей цели.</p></div></div>`)}
function renderBody(){
  const L=[...B].sort((a,b)=>a.date<b.date?-1:1);
  const ser=k=>L.filter(m=>m[k]!=null).map(m=>({d:m.date,v:m[k]}));
  const chg=(a,u)=>{const f=a[0],l=a[a.length-1],d=Math.round((l.v-f.v)*10)/10;return `<small class="${d<0?'up':d>0?'down':'flat'}">${d>0?'+':d<0?'−':''}${esc(fmt(Math.abs(d)))} ${u}</small>`};
  // период сравнения: 3 месяца / год / всё время / свои даты — и график, и «было → стало» считаются внутри него
  const td=today(),[pf,pt]=bPer==='custom'?[bpF||'0000',bpT||td]:[bPer==='all'?'0000':addDays(td,-+bPer),td];
  const inP=a=>a.filter(p=>p.d>=pf&&p.d<=pt);
  for(const b of document.querySelectorAll('#bper [data-bp]'))b.setAttribute('aria-pressed',String(b.dataset.bp===bPer));
  $('#bpd').hidden=bPer!=='custom';if(bPer==='custom'){$('#bp_f').value=bpF||'';$('#bp_t').value=bpT||''}
  $('#bper').hidden=!L.length;
  const wAll=ser('w'),wP=inP(wAll);
  setHTML($('#bwnow'),!wAll.length?'<span class="note">Взвешиваний пока нет</span>':!wP.length?`<span class="note">За выбранный период взвешиваний нет — последнее ${esc(fmt(wAll[wAll.length-1].v))} кг, ${esc(dLong(wAll[wAll.length-1].d))}</span>`:`<b>${esc(fmt(wP[wP.length-1].v))}<span> кг</span></b>${wP.length>1?chg(wP,'кг')+` <span class="note">с ${esc(dLong(wP[0].d))} (${esc(fmt(wP[0].v))} кг)</span>`:''}`);
  lineChart($('#bw'),[{c:'var(--acc)',pts:wP,lab:true,wd:3}],'кг');
  renderBA(L,pf,pt);
  // замеры: карточка на каждый, у кого есть значения в периоде
  const MS=[['waist','Талия'],['hips','Бёдра'],['thigh','Одно бедро'],...MEAS_EXTRA].map(([k,t])=>({k,t,pts:inP(ser(k))})).filter(x=>x.pts.length);
  const anyM=[['waist'],['hips'],['thigh'],...MEAS_EXTRA].some(([k])=>L.some(m=>m[k]!=null));
  $('#bmp').hidden=!anyM;
  setHTML($('#bmc'),MS.length?MS.map(x=>{const a=x.pts,l=a[a.length-1];return `<div class="mcard" data-mk="${x.k}"><div class="mch"><span>${esc(x.t)}</span><b>${esc(fmt(l.v))}<small> см</small></b></div>${sparkSVG(a)}<div class="mcf">${a.length>1?chg(a,'см'):''}<span>${a.length>1?`${esc(dAxis(a[0].d,0))} (${esc(fmt(a[0].v))}) → ${esc(dAxis(l.d,0))}`:esc(dLong(l.d))} · ${a.length} ${plural(a.length,'замер','замера','замеров')}</span></div></div>`}).join(''):'<p class="empty">За выбранный период замеров нет — выбери период побольше</p>');
  const ext=m=>MEAS_EXTRA.filter(([k])=>m[k]!=null).map(([k,t])=>`${t.toLowerCase()} ${fmt(m[k])}`).join(', ');
  const v=x=>x==null?'—':esc(fmt(x));
  $('#btb').closest('table').classList.toggle('nox',!L.some(m=>ext(m)));
  const has=k=>L.some(m=>m[k]!=null),cols=[['w','Вес, кг'],['waist','Талия'],['hips','Бёдра'],['thigh','Бедро']].filter(([k])=>has(k)||!L.length),xt=L.some(m=>ext(m));
  $('#btb').closest('table').querySelector('thead').innerHTML=`<tr><th>Дата</th>${cols.map(([,t])=>`<th class="n">${t}</th>`).join('')}${xt?'<th class="bxth">Другие</th>':''}<th>Заметка</th><th><span class="sr">Действия</span></th></tr>`;
  const nc=cols.length+3+(xt?1:0);
  let yPrev='';$('#btb').innerHTML=L.length?[...L].reverse().map(m=>(m.date.slice(0,4)!==yPrev?`<tr class="yr"><th colspan="${nc}" scope="rowgroup">${esc(yPrev=m.date.slice(0,4))}</th></tr>`:'')+`<tr><td class="d">${esc(m.date.slice(8,10))}.${esc(m.date.slice(5,7))}</td>${cols.map(([k])=>`<td class="n">${v(m[k])}</td>`).join('')}${xt?`<td class="note bxtd">${esc(ext(m))}</td>`:''}<td class="note">${esc(m.n||'')}</td><td class="acts2">${canWrite?`<button type="button" data-be="${esc(m.id)}">Изменить</button><button type="button" class="ghost" data-bd="${esc(m.id)}">Удалить</button>`:''}</td></tr>`).join(''):`<tr><td colspan="${nc}" class="empty">Замеров пока нет</td></tr>`;
}
$('#gper').addEventListener('click',e=>{const b=e.target.closest('[data-gp]');if(!b)return;if(b.dataset.gp==='prog'){$('#gonly').checked=true;render();return}$('#gonly').checked=false;gPer=b.dataset.gp;try{localStorage.setItem('lia_gper',gPer)}catch(x){}
  if(gPer==='custom'&&!gpF){gpF=addDays(today(),-182);gpT=today()}render()});
for(const id of ['gp_f','gp_t'])$('#'+id).addEventListener('change',()=>{gpF=$('#gp_f').value;gpT=$('#gp_t').value;try{localStorage.setItem('lia_gpf',gpF);localStorage.setItem('lia_gpt',gpT)}catch(x){}render()});
$('#bper').addEventListener('click',e=>{const b=e.target.closest('[data-bp]');if(!b)return;bPer=b.dataset.bp;try{localStorage.setItem('lia_bper',bPer)}catch(x){}delete $('#bw').dataset.drawn;renderBody()});
for(const id of ['bp_f','bp_t'])$('#'+id).addEventListener('change',()=>{bpF=$('#bp_f').value;bpT=$('#bp_t').value;delete $('#bw').dataset.drawn;renderBody()});
function openB(m){bEdit=m?m.id:null;$('#bvt').textContent=m?'Изменить замер':'Новый замер';
  $('#b_d').value=m?m.date:today();for(const [id,k] of [['b_w','w'],['b_a','waist'],['b_h','hips'],['b_t','thigh']])$('#'+id).value=m&&m[k]!=null?fmt(m[k]):'';
  for(const [k] of MEAS_EXTRA)$('#bx_'+k).value=m&&m[k]!=null?fmt(m[k]):'';$('#bmore').open=!!m&&MEAS_EXTRA.some(([k])=>m[k]!=null);
  $('#b_n').value=m?.n||'';$('#berr').textContent='';openOv($('#bv'));(mob.matches?$('#bvt'):$('#b_w')).focus({preventScroll:true})}
$('#bextra').innerHTML=MEAS_EXTRA.map(([k,t])=>`<label class="f">${esc(t)}, см<input id="bx_${k}" inputmode="decimal"></label>`).join('');
$('#badd').onclick=()=>openB(null);$('#bcancel').onclick=()=>closeOv($('#bv'));
$('#btb').addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;
  if(t.dataset.be)openB(B.find(m=>m.id===t.dataset.be));
  else if(t.dataset.bd){const m=B.find(x=>x.id===t.dataset.bd);if(!m)return;change({t:'bdel',id:m.id});
    flash(`Замер ${dShort(m.date)} удалён`,{label: 'Вернуть',fn:()=>{change({t:'bup',m});flash('Замер восстановлен')}})}});
$('#bform').addEventListener('submit',e=>{e.preventDefault();const date=$('#b_d').value;
  const m={date,w:num($('#b_w').value),waist:num($('#b_a').value),hips:num($('#b_h').value),thigh:num($('#b_t').value),n:$('#b_n').value.trim()};for(const [k] of MEAS_EXTRA){const x=num($('#bx_'+k).value);if(x!=null)m[k]=x}
  if(!date){$('#berr').textContent='Укажи дату';return}
  if(MEAS_KEYS.every(k=>m[k]==null)){$('#berr').textContent='Заполни хотя бы вес или один замер';return}
  m.id=bEdit||('m-'+date+'-'+Date.now().toString(36));for(const k of ['w','waist','hips','thigh'])if(m[k]==null)m[k]=null;
  change({t:'bup',m});closeOv($('#bv'));flash(bEdit?'Замер обновлён':'Замер записан')});
function flash(t,act){const el=document.createElement('div');el.className='msg';el.textContent=t;
  if(act){const b=document.createElement('button');b.type='button';b.textContent=act.label;el.append(' ',b);el.classList.add('has-act');
    b.onclick=()=>{act.fn();clearTimeout(tm);el.remove()}}
  $('#msg').appendChild(el);
  const hide=()=>{if(RM()){el.remove();return}el.classList.add('out');setTimeout(()=>el.remove(),260)};
  let tm=setTimeout(hide,act?7000:4200);
  const pause=()=>clearTimeout(tm),resume=()=>{clearTimeout(tm);tm=setTimeout(hide,3000)};
  el.addEventListener('pointerenter',pause);el.addEventListener('pointerleave',resume);el.addEventListener('focusin',pause);el.addEventListener('focusout',resume)}

/* таблицы на телефоне показываются карточками: каждой ячейке — подпись из заголовка столбца */
let cardRaf=0;
function cardify(){for(const t of document.querySelectorAll('.tscroll table')){
  // длинные списки на телефоне: первые 8 карточек и кнопка «Показать все»
  const wrap=t.closest('.tscroll'),n=t.tBodies[0]?.rows.length||0;
  if(n>10&&!wrap.dataset.open){wrap.classList.add('clip');let b=wrap.nextElementSibling;if(!b?.classList.contains('tmore2')){b=document.createElement('button');b.type='button';b.className='ghost tmore2';wrap.after(b);b.onclick=()=>{wrap.dataset.open='1';wrap.classList.remove('clip');b.remove()}}b.textContent=`Показать все (${n})`}
  else if(n<=10){wrap.classList.remove('clip');const b=wrap.nextElementSibling;if(b?.classList.contains('tmore2'))b.remove()}const hs=[...t.querySelectorAll('thead th')].map(th=>th.textContent.trim());
  for(const tr of t.querySelectorAll('tbody tr'))[...tr.children].forEach((td,i)=>{const btn=!!td.querySelector('button,a.btn'),l=td.colSpan>1||btn?'':hs[i]||'',e=/^[—–-]?$/.test(td.textContent.trim())&&!btn?'1':'';
    if(td.dataset.l!==l)td.dataset.l=l;if((td.dataset.e||'')!==e)td.dataset.e=e;if(btn!==td.classList.contains('tact'))td.classList.toggle('tact',btn)})}}
new MutationObserver(()=>{cancelAnimationFrame(cardRaf);cardRaf=requestAnimationFrame(cardify)}).observe(document.body,{childList:true,subtree:true,characterData:true});
const KEY='lia_fit_v1';
// «Посмотреть на примере»: полоса сверху — что это и как завести свой дневник
if(isDemo){const b=document.createElement('div');b.className='demobar';b.setAttribute('role','note');
  b.innerHTML='<div class="wrap"><p><b>Пример дневника.</b> <span class="dbx">Данные выдуманные, ничего не сохранится.</span></p><a class="primary" href="./">Создать дневник</a></div>';
  document.body.prepend(b)}
// тестовая версия (/test/): видно сразу, что это не основной дневник
else if(isTestBuild){const b=document.createElement('div');b.className='demobar testbar';b.setAttribute('role','note');
  // основная версия: из /test/ — соседняя папка, с отдельного адреса TEST (#126) — GitHub Pages
  const STABLE_APP=location.pathname.includes('/test/')?'../../app/':'https://likreina.github.io/lia_fit/app/';
  b.innerHTML=`<div class="wrap"><p><b>Тестовая версия.</b> <span class="dbx">Записи хранятся отдельно от основного дневника.</span></p><a class="primary" href="${esc(STABLE_APP)}">Основная версия</a></div>`;
  document.body.prepend(b)}
const ls={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v);return true}catch(e){return false}},del:k=>{try{localStorage.removeItem(k)}catch(e){}}};
let tok=ls.get('lia_tok')||'',pend=[];try{pend=JSON.parse(ls.get('lia_pend')||'[]')}catch(e){}
// стартовых данных в коде нет: до первой загрузки из GitHub дневник пуст (публичный код — без личных записей)
const SEED0=[],BSEED0=[];
try{const r=ls.get(KEY);W=r?JSON.parse(r):SEED0}catch(e){W=SEED0}
try{const r=ls.get(KEY+'_body');B=r?JSON.parse(r):BSEED0}catch(e){B=BSEED0}
try{M=JSON.parse(ls.get(KEY+'_mus')||'{}')||{}}catch(e){M={}}
try{MC=JSON.parse(ls.get(KEY+'_mc')||'[]')||[]}catch(e){MC=[]}
try{const x=JSON.parse(ls.get(KEY+'_nut')||'{}')||{};PR=x.profile||{};FD=x.food||[];WA=x.water||{};if(PR.acts!=null)PR={...PR,acts:cleanActs(PR.acts).acts}}catch(e){}
setGymNames(PR.gymNames)
const cache=()=>{ls.set(KEY,JSON.stringify(W));ls.set(KEY+'_body',JSON.stringify(B));ls.set(KEY+'_mus',JSON.stringify(M));ls.set(KEY+'_mc',JSON.stringify(MC));ls.set(KEY+'_nut',JSON.stringify({profile:PR,food:FD,water:WA}))},savePend=()=>ls.set('lia_pend',JSON.stringify(pend));
function setSt(t,bad){if(isDemo){t='Пример · ничего не сохраняется';bad=false}const e=$('#st');e.textContent=t;e.title=t+' — нажми, чтобы настроить запись';e.className='st'+(bad?' bad':'');e.dataset.s=bad?'bad':/…$/.test(t)?'busy':'ok'}
W=migrate(W)[0];
let syncing=false,again=false,lastSync=0,rem=null,syncT=0;
async function sync(){
  if(syncing){again=true;return}syncing=true;setSt('Синхронизация…');
  try{
    // Быстрый путь: дневник уже скачан в этой вкладке — пишем изменения сразу поверх известной версии
    // (один запрос вместо двух и без скачивания всего файла). Если файл успел поменяться
    // с другого устройства, GitHub ответит конфликтом — тогда обычный путь: скачать, слить, записать.
    let done=false;
    if(tok&&rem&&pend.length){const n0=pend.length,next=applyOps(structuredClone(rem.state),pend);
      try{const ns=await putRemote(tok,next,rem.sha);
        if(ns){rem={sha:ns,state:next};pend=pend.slice(n0);savePend();cache();lastSync=Date.now();
          setSt('Сохранено · '+new Date().toLocaleTimeString(locale(),{hour:'2-digit',minute:'2-digit'}));done=true}}
      catch(e){if(e.status!==409&&e.status!==422)throw e}
      if(!done)rem=null}
    for(let k=0;!done&&k<3;k++){
      const {data,sha}=await getRemote(tok);
      // правки, сделанные пока идёт запись, не теряются: из очереди убираем только отправленные
      const n0=pend.length;
      const base=data?{workouts:data.workouts,body:data.body||B,muscles:data.muscles||M,machines:data.machines||MC,profile:data.profile||PR,food:data.food||FD,water:data.water||WA}:{workouts:W,body:B,muscles:M,machines:MC,profile:PR,food:FD,water:WA};
      const next=data?applyOps(base,pend):base;const [mw,mch]=migrate(next.workouts);next.workouts=mw;
      if(!tok){if(data){W=next.workouts;B=next.body;M=next.muscles||{};MC=next.machines||[];setNut(next);cache();render()}
        setSt(pend.length?'Изменения не отправлены — подключи запись':data?'Только просмотр · подключить запись':'Данных пока нет — подключи запись',!!pend.length);break}
      let nsha=sha;
      if(!data||pend.length||!data.body||mch){try{nsha=await putRemote(tok,next,sha)}catch(e){if(e.status===409||e.status===422){continue}throw e}}
      rem=nsha?{sha:nsha,state:structuredClone(next)}:null;
      const later=pend.slice(n0),cur=later.length?applyOps(next,later):next;
      W=cur.workouts;B=cur.body;M=cur.muscles||{};MC=cur.machines||[];setNut(cur);pend=later;savePend();cache();render();lastSync=Date.now();
      setSt('Сохранено · '+new Date().toLocaleTimeString(locale(),{hour:'2-digit',minute:'2-digit'}));break}
  }catch(e){
    setSt(e.status===401||e.status===403?'Ключ доступа не подошёл — нажми, чтобы проверить':e.status===404?`Нет доступа к ${GH.r} — дай ключу доступ, изменения пока на устройстве`:navigator.onLine===false?'Нет интернета — всё сохранено на телефоне, отправлю позже':'GitHub не отвечает — всё сохранено на устройстве',true)}
  syncing=false;if(again){again=false;sync()}else{vaultSync();setTimeout(()=>maybeOnboard(),300)}
}
// Личные данные между устройствами — зашифрованным «сейфом» в анкете (см. vault.js)
let vBusy=false,vTimer=0;
async function vaultSync(){if(!tok||vBusy||syncing)return;vBusy=true;
  try{const r=await reconcile(tok,PR.vault);
    if(r?.pulled){render();renderOverview();const t=document.documentElement.dataset.tab;if(['cycle','supps','health'].includes(t))renderWellness(t);showTab();flash('Личные данные подтянуты с другого устройства')}
    else if(r?.push)change({t:'prof',p:{vault:r.push}});
    else if(r?.failed)console.warn('vault: не удалось расшифровать — другой ключ')}
  catch(e){console.warn('vault',e)}finally{vBusy=false}}
setOnTouch(()=>{clearTimeout(vTimer);vTimer=setTimeout(vaultSync,1200)});
// повреждённые записи «другой тренировки» пропускаются только при показе: в GitHub они остаются как были (#123)
let badNote='';
const setNut=n=>{PR=n.profile||{};if(PR.acts!=null){const c=cleanActs(PR.acts);if(c.bad){PR={...PR,acts:c.acts};const t=`Пропущено повреждённых блоков в других тренировках: ${c.bad}. В дневнике ничего не изменено.`;if(t!==badNote){badNote=t;setTimeout(()=>flash(t),0)}}}setGymNames(PR.gymNames);FD=n.food||[];WA=n.water||{}};
function change(op){const n=applyOps({workouts:W,body:B,muscles:M,machines:MC,profile:PR,food:FD,water:WA},[op]);W=n.workouts;B=n.body;M=n.muscles||{};MC=n.machines||[];setNut(n);pend.push(op);savePend();cache();render();
  // несколько правок подряд (подходы, галочки) уходят одним сохранением
  setSt('Сохраняю…');clearTimeout(syncT);syncT=setTimeout(sync,600)}
addEventListener('online',()=>sync());
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&Date.now()-lastSync>20000)sync()});
$('#impl').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('#imp').click()}};
const openSync=()=>{$('#tk').value=tok;for(const e of document.querySelectorAll('.ghrepo'))e.textContent=GH.r;openOv($('#sv'));$('#tk').focus({preventScroll:true})};
$('#st').onclick=openSync;
$('#tkc').onclick=()=>closeOv($('#sv'));
$('#tkdel').onclick=()=>{tok='';ls.del('lia_tok');closeOv($('#sv'));sync()};
$('#sform').addEventListener('submit',e=>{e.preventDefault();tok=$('#tk').value.trim();if(tok)ls.set('lia_tok',tok);else ls.del('lia_tok');closeOv($('#sv'));sync()});
/* меню */
$('#helpopen').onclick=()=>openHelp();
/* Меню профиля в шапке: открыть профиль, переключиться (мой / тестовый / свои) или создать новый */
function curProfileName(){return isDemo?'Пример':isTest?'Тестовый':isMain?(userName()||'Мой дневник'):(customProfiles().find(x=>x.id===profile())?.name||'Профиль')}
function renderPfMenu(){const cur=profile(),list=[['main',mainName()||'Мой дневник'],['test','Тестовый профиль'],...customProfiles().map(x=>[x.id,x.name])];
  setHTML($('#pfp'),`<p class="pfh">Профили</p>${list.map(([id,n])=>`<button type="button" class="mi pfi" data-pf="${esc(id)}"${id===cur?' aria-current="true"':''}><i aria-hidden="true">${id==='test'?'🧪':esc([...n][0].toUpperCase())}</i><span>${esc(n)}</span>${id===cur?'<b aria-hidden="true">✓</b>':''}</button>`).join('')}
    <button type="button" class="mi" data-pfnew><i aria-hidden="true">+</i><span>Новый профиль</span></button><hr><a class="mi" href="#profile" data-pfgo><i aria-hidden="true">☺</i><span>Открыть профиль и анкету</span></a>`)}
{const pfp=$('#pfp');
  pfp.addEventListener('beforetoggle',e=>{if(e.newState!=='open')return;renderPfMenu();const r=$('#pfbtn')?.getBoundingClientRect();if(r){pfp.style.top=Math.round(r.bottom+8)+'px';pfp.style.left=Math.round(Math.max(8,Math.min(r.left,innerWidth-pfp.offsetWidth-8)))+'px'}$('#pfbtn')?.setAttribute('aria-expanded','true')});
  pfp.addEventListener('toggle',e=>{if(e.newState==='closed')$('#pfbtn')?.setAttribute('aria-expanded','false')});
  pfp.addEventListener('click',e=>{const t=e.target.closest('[data-pf],[data-pfnew],[data-pfgo]');if(!t)return;
    if(t.dataset.pfgo!=null){pfp.hidePopover?.();return}
    if(t.dataset.pfnew!=null){const n=(prompt('Как назвать новый профиль? У него будет свой пустой дневник.')||'').trim();if(!n)return;switchProfile(addProfile(n));return}
    if(t.dataset.pf===profile()){pfp.hidePopover?.();return}
    switchProfile(t.dataset.pf)})}
if(isTest){const t=document.createElement('button');t.type='button';t.className='ptag';t.innerHTML='<span aria-hidden="true">🧪</span><span class="ptx">Тестовый профиль</span>';t.title='Нажми, чтобы вернуться в свой дневник';t.onclick=()=>switchProfile('main');$('#sub').before(t)}
const mnp=$('#mnp');
if(mnp.showPopover){mnp.addEventListener('beforetoggle',e=>{if(e.newState!=='open')return;const r=$('#mnb').getBoundingClientRect();
    mnp.style.top=Math.round(r.bottom+8)+'px';mnp.style.right=Math.round(Math.max(8,innerWidth-r.right))+'px';$('#mnb').setAttribute('aria-expanded','true')});
  mnp.addEventListener('toggle',e=>{if(e.newState==='closed')$('#mnb').setAttribute('aria-expanded','false')});
  mnp.addEventListener('click',e=>{if(e.target.closest('.mi:not(.mlang)'))setTimeout(()=>mnp.hidePopover(),0)});
  addEventListener('resize',()=>{try{mnp.hidePopover()}catch(e){}})}
else{mnp.removeAttribute('popover');mnp.hidden=true;$('#mnb').onclick=()=>{mnp.hidden=!mnp.hidden;const r=$('#mnb').getBoundingClientRect();mnp.style.top=r.bottom+8+'px';mnp.style.right=Math.max(8,innerWidth-r.right)+'px';mnp.style.zIndex=40}}
// на широком экране пункты меню «⋯» живут внизу левой панели, кнопка «⋯» скрыта
{const side=matchMedia('(min-width:1100px)'),foot=$('#sfoot');
  const place=()=>{const to=side.matches?foot:mnp;if(mnp.matches?.(':popover-open'))try{mnp.hidePopover()}catch(e){}
    for(const el of [...(side.matches?mnp:foot).children])to.append(el);$('#mnb').hidden=side.matches};
  side.addEventListener('change',place);place()}
/* тема */
const SV='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">',THM=['','light','dark'],THI={'':SV+'<circle cx="12" cy="12" r="9"/><path d="M12 3v18" /><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/></svg>',light:SV+'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',dark:SV+'<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>'},THN={'':'как в системе',light:'светлая',dark:'тёмная'};
const setThm=t=>{if(t)document.documentElement.dataset.theme=t;else delete document.documentElement.dataset.theme;$('#thm').innerHTML=THI[t];$('#thm').setAttribute('aria-label','Тема: '+THN[t]+'. Переключить');$('#thm').title='Тема: '+THN[t]};
setThm(ls.get('lia_theme')||'');
$('#thm').onclick=()=>{const c=document.documentElement.dataset.theme||'';const n=THM[(THM.indexOf(c)+1)%3];n?ls.set('lia_theme',n):ls.del('lia_theme');
  const go=()=>setThm(n);document.startViewTransition&&!RM()?document.startViewTransition(go):go();flash('Тема: '+THN[n])};
$('#thm2').onclick=()=>{$('#thm').click();$('#mnp').hidePopover?.()};

/* ---------- мышцы ---------- */
let mPer='28',mSel=null,mvEx=null,mMode='load',mpF='',mpT='';
const PERN={'7':'неделю','28':'4 недели','91':'3 месяца',all:'всё время'};
// период «Мышц»: [с, по]; для своих дат подпись — «с 01.09 по 30.11»
const mRange=()=>{const to=today();return mPer==='custom'?[mpF||'',mpT||to]:mPer==='all'?['',to]:[addDays(to,-(+mPer-1)),to]};
const pn=()=>{if(mPer!=='custom')return PERN[mPer];const [f,t]=mRange();return f?`период ${dShort(f)} — ${dShort(t)}`:`всё время по ${dShort(t)}`};
const tonAxis=v=>v>=1000?fmt(v/1000)+' т':fmt(v);
function renderMuscles(){
  const [from,to]=mRange(),len=from?Math.round((new Date(to)-new Date(from))/864e5)+1:0;
  // сравнение — с таким же по длине отрезком прямо перед выбранным
  const MM=mcMap(),cur=muscleTonnage(W,B,M,from,to,MM),first=W.reduce((m,w)=>!m||w.date<m?w.date:m,''),
    // сравниваем, только если и прошлый отрезок целиком внутри дневника — иначе выйдут «+1800%»
    prev=len&&first&&addDays(from,-len)>=first?muscleTonnage(W,B,M,addDays(from,-len),addDays(from,-1),MM):null;
  for(const b of $('#mper').querySelectorAll('[data-per]'))b.setAttribute('aria-pressed',b.dataset.per===mPer);
  $('#mpd').hidden=mPer!=='custom';if(mPer==='custom'){$('#mp_f').value=mpF;$('#mp_t').value=mpT}
  const rows=MUSCLES.map(([k,n,g])=>({k,n,g,v:cur.per[k]||0,p:prev?prev.per[k]||0:null})).sort((a,b)=>b.v-a.v);
  const max=Math.max(1,...rows.map(r=>r.v));
  if(!mSel)mSel=rows[0].k;
  for(const b of $('#mmode').children)b.setAttribute('aria-pressed',b.dataset.mm===mMode);
  if(mMode==='rest'){const st=staleMuscles(W,M,to),vals=Object.fromEntries(st.map(x=>[x.k,x.days==null?0:Math.max(0,1-x.days/7)]));
    $('#mbody').innerHTML=bodyMap(vals,new Set([mSel]),'Давность нагрузки: чем ярче, тем недавнее');
    $('#mbleg').textContent='Чем насыщеннее цвет, тем недавнее была нагрузка: яркие мышцы ещё восстанавливаются (1–2 дня). Серые — не нагружались больше недели.'}
  else{$('#mbody').innerHTML=bodyMap(Object.fromEntries(rows.map(r=>[r.k,r.v/max])),new Set([mSel]),`Тепловая карта нагрузки за ${pn()}`);
    $('#mbleg').textContent=`Чем насыщеннее цвет, тем больше тоннаж за ${pn()}.`}
  const d=prev&&prev.total&&cur.total?cur.total/prev.total-1:null;
  $('#msum').innerHTML=cur.total?`Тоннаж за ${esc(pn())}: <b>${esc(fmtTon(cur.total))}</b>${d!=null?` <span class="mdl">${badge(d)} ${mPer==='custom'?'к такому же отрезку до этого':'к прошлым '+(mPer==='7'?'7 дням':PERN[mPer])}</span>`:''}`:`За ${esc(pn())} подходов с весом нет`;
  setHTML($('#mlist'),rows.map(r=>`<button type="button" class="mrow${r.v?'':' zero'}" data-mu="${r.k}" aria-current="${r.k===mSel}">
    <span class="mn">${esc(r.n)}<small>${esc(r.g)}</small></span>
    <span class="mv">${r.v?esc(fmtTon(r.v)):'—'}${r.v?`<small>${Math.round(r.v/cur.total*100)}%</small>`:''}</span>
    <span class="mbar" aria-hidden="true"><i style="width:${(r.v/max*100).toFixed(1)}%"></i></span>
    ${r.v&&r.p!=null?`<span class="md">${badge(r.p?r.v/r.p-1:null)}</span>`:''}</button>`).join('')+
    (cur.unknown.length?`<p class="note flag mun">Без разметки, в тоннаж не попали: ${cur.unknown.map(esc).join(', ')}. Открой упражнение на вкладке «Прогресс» и нажми «Задать мышцы».</p>`:''));
  renderMDetail(cur);
}
function renderMDetail(cur){
  const k=mSel,name=MNAME[k],wk=weeklyMuscle(W,B,M,k,today(),12,mcMap()),tot=cur.per[k]||0;
  const ex=Object.entries(cur.byEx[k]||{}).sort((a,b)=>b[1]-a[1]);
  const st=staleMuscles(W,M,today()).find(x=>x.k===k),any=wk.some(p=>p.v>0),share=cur.total?Math.round(tot/cur.total*100):0;
  const grp=(MUSCLES.find(r=>r[0]===k)||[])[2]||'';
  const html=`<button type="button" class="back ghost" data-mback>← Все мышцы</button>
  <div class="phd"><div><p class="ovpk">${esc(grp)}</p><h3>${esc(name)}</h3></div></div>
  <div class="mstat"><div><span>Тоннаж за ${pn()}</span><b>${tot?esc(fmtTon(tot)):'—'}</b></div><div><span>Доля всей нагрузки</span><b>${tot?share+'%':'—'}</b></div><div><span>Последняя нагрузка</span><b>${!st||st.days==null?'не было':st.days===0?'сегодня':st.days<=60?`${st.days} ${plural(st.days,'день','дня','дней')} назад`:esc(dLong(st.last))}</b></div></div>
  <h4 class="sub">Тоннаж по неделям · последние 12 недель</h4>
  ${any?`<div class="fig" style="min-height:220px"><svg id="mch" role="img" aria-label="Тоннаж по неделям: ${esc(name)}"></svg></div><p class="note">Столбик — сумма за неделю, рыжий — текущая неделя.</p>
  <table class="sr"><caption>Тоннаж по неделям: ${esc(name)}</caption><tbody>${wk.map(p=>`<tr><th>Неделя с ${esc(dLong(p.d))}</th><td>${esc(fmtTon(p.v))}</td></tr>`).join('')}</tbody></table>`:`<p class="empty mempty">За последние 12 недель упражнений на эту мышцу не было</p>`}
  <h4 class="sub">Упражнения за ${pn()}</h4>
  ${ex.length?`<table class="mext"><thead><tr><th>Упражнение</th><th class="n">Тоннаж</th><th class="n">Доля</th></tr></thead><tbody>${ex.map(([e,v])=>{const pc=Math.round(v/tot*100);return `<tr><td><button type="button" class="lnk" data-goex="${esc(e)}">${esc(e)}</button></td><td class="n">${esc(fmtTon(v))}</td><td class="n"><span class="pcb" aria-hidden="true"><i style="width:${pc}%"></i></span>${pc}%</td></tr>`}).join('')}</tbody></table><p class="note">Доля — какая часть нагрузки на эту мышцу пришлась на упражнение.</p>`:'<p class="empty">За этот период нагрузки на эту мышцу не было</p>'}`;
  const el=$('#mdetail');const same=el._k===k;el._k=k;
  if(setHTML(el,html)){const svg=$('#mch');if(svg){if(same)svg.dataset.drawn=1;barChart(svg,wk)}}
}
function barChart(svg,pts){
  const draw=()=>{const Wd=svg.clientWidth,H=svg.clientHeight;if(!Wd)return;
    const small=Wd<520,L=small?40:50,R=6,T=14,Bm=28,n=pts.length;
    const yt=niceTicks(0,Math.max(1,...pts.map(p=>p.v)),5),y=v=>T+(1-v/yt.hi)*(H-T-Bm),bw=(Wd-L-R)/n,gap=Math.max(3,bw*.3);
    const an=!svg.dataset.drawn;svg.dataset.drawn=1;let s='';
    for(const v of yt.ticks){const yy=y(v);s+=`<line x1="${L}" x2="${Wd-R}" y1="${yy}" y2="${yy}" stroke="var(--line)"/><text x="${L-6}" y="${yy+4}" text-anchor="end" font-size="12" fill="var(--mute)">${esc(tonAxis(v))}</text>`}
    pts.forEach((p,i)=>{const x=L+i*bw+gap/2,w=bw-gap,h=y(0)-y(p.v);
      if(p.v>0)s+=`<rect class="${an?'bar':''}" style="--i:${i}" x="${x}" y="${y(p.v)}" width="${w}" height="${h}" rx="${Math.min(6,w/3)}" fill="${i===n-1?'var(--acc)':'color-mix(in oklab,var(--acc) 62%,var(--card))'}"/>`;
      if(i%(small?3:2)===(n-1)%(small?3:2))s+=`<text x="${x+w/2}" y="${H-8}" text-anchor="middle" font-size="12" fill="var(--mute)">${esc(dShort(p.d))}</text>`});
    svg.innerHTML=s+'<g class="hov"></g>';
    tipify(svg,pts.map((p,i)=>({x:L+i*bw+bw/2,ys:[{y:y(p.v),c:'var(--acc)'}],html:`<b>Неделя с ${esc(dLong(p.d))}</b><br>${esc(fmtTon(p.v))}`})),T,H-Bm)};
  svg._draw=draw;if(svg._ro)svg._ro.disconnect();svg._ro=new ResizeObserver(draw);svg._ro.observe(svg);
}
$('#mmode').addEventListener('click',e=>{const b=e.target.closest('[data-mm]');if(!b)return;mMode=b.dataset.mm;renderMuscles()});
$('#mper').addEventListener('click',e=>{const b=e.target.closest('[data-per]');if(!b)return;mPer=b.dataset.per;if(mPer==='custom'&&!mpF){mpF=addDays(today(),-90);mpT=today()}renderMuscles()});
for(const id of ['mp_f','mp_t'])$('#'+id).addEventListener('change',()=>{mpF=$('#mp_f').value;mpT=$('#mp_t').value;renderMuscles()});
$('#mbody').addEventListener('click',e=>{const p=e.target.closest('[data-bm]');if(!p)return;mSel=p.dataset.bm;renderMuscles();
  const c=$(`#mlist [data-mu="${mSel}"]`);c&&c.scrollIntoView({block:'nearest',behavior:RM()?'auto':'smooth'})});
$('#mlist').addEventListener('click',e=>{const b=e.target.closest('[data-mu]');if(!b)return;mSel=b.dataset.mu;renderMuscles();
  if(innerWidth<900)$('#mdetail').scrollIntoView({behavior:RM()?'auto':'smooth',block:'start'})});
$('#mdetail').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if('mback' in b.dataset){$('#mlist').closest('.panel').scrollIntoView({behavior:RM()?'auto':'smooth',block:'start'});const c=$('#mlist [aria-current=true]');c&&c.focus({preventScroll:true})}
  else if(b.dataset.goex){sel=b.dataset.goex;$('#q').value='';gymF='Все';location.hash='growth';render()}});
/* окно разметки мышц */
function mvMap(){const m={};for(const i of $('#mrows').querySelectorAll('[data-mk]')){const v=num(i.value);if(v>0)m[i.dataset.mk]=Math.round(v)}return m}
function mvSum(){const s=Object.values(mvMap()).reduce((a,b)=>a+b,0),el=$('#msumv');
  el.textContent=`Сумма: ${s}%`+(s===100?' ✓':s<100?` — не хватает ${100-s}%`:` — лишние ${s-100}%`);el.classList.toggle('ok',s===100)}
function openMV(ex){mvEx=ex;const p=profileOf(ex,M)||{m:{},bw:0};
  $('#mvt').textContent='Мышцы: '+ex;
  $('#mvx').textContent='Какая доля нагрузки приходится на каждую мышцу. Сумма — 100 %. Тоннаж упражнения делится между мышцами по этим долям.';
  const groups=[...new Set(MUSCLES.map(m=>m[2]))];
  $('#mrows').innerHTML=groups.map(g=>`<fieldset><legend>${esc(g)}</legend>${MUSCLES.filter(m=>m[2]===g).map(([k,n])=>`<label class="mr"><span>${esc(n)}</span><span class="stp"><button type="button" data-ms="-5" tabindex="-1" aria-label="${esc(n)}: меньше на 5">−</button><input data-mk="${k}" inputmode="numeric" autocomplete="off" aria-label="${esc(n)}, процентов" value="${p.m[k]||''}"><button type="button" data-ms="5" tabindex="-1" aria-label="${esc(n)}: больше на 5">+</button></span></label>`).join('')}</fieldset>`).join('');
  $('#mbw').value=p.bw?Math.round(p.bw*100):'';$('#merr').textContent='';mvSum();openOv($('#mv'));
  ($('#mrows input:not([value=""])')||$('#mrows input')).focus({preventScroll:true})}
$('#mrows').addEventListener('input',mvSum);
$('#mrows').addEventListener('click',e=>{const b=e.target.closest('[data-ms]');if(!b)return;const i=b.parentElement.querySelector('input');
  i.value=Math.max(0,Math.min(100,(num(i.value)||0)+ +b.dataset.ms))||'';mvSum()});
$('#mcancel').onclick=()=>closeOv($('#mv'));
$('#mreset').onclick=()=>{change({t:'mus',ex:mvEx,map:null});closeOv($('#mv'));flash('Мышцы сброшены к стандартной разметке')};
$('#mform').addEventListener('submit',e=>{e.preventDefault();const m=mvMap(),bw=num($('#mbw').value);
  if(!validMap(m)){$('#merr').textContent='Сумма процентов должна быть ровно 100 %';return}
  if(bw!=null&&(bw<0||bw>150)){$('#merr').textContent='Доля веса тела — от 0 до 150 %';$('#mbw').focus();return}
  change({t:'mus',ex:mvEx,map:{m,bw:bw?bw/100:0}});closeOv($('#mv'));flash(`Мышцы для «${mvEx}» сохранены`)});

/* ---------- справочник ---------- */
const lSel=new Set();
if(matchMedia('(max-width:700px)').matches)$('#lpick').open=false;
{const groups=[...new Set(MUSCLES.map(m=>m[2]))];
 $('#lmus').innerHTML=groups.map(g=>`<div class="lpg"><span class="lpgn">${esc(g)}</span>${MUSCLES.filter(m=>m[2]===g).map(([k,n])=>`<button type="button" class="chip" data-lm="${k}" aria-pressed="false">${esc(n)}</button>`).join('')}</div>`).join('');
 $('#leq').innerHTML='<option value="">Любое оборудование</option>'+Object.entries(EQ).map(([k,v])=>`<option value="${k}">${esc(v)}</option>`).join('')}
function libItems(){
  // справочник + свои упражнения из дневника, которых в нём нет
  const stat=new Map();
  for(const w of W)for(const it of w.items||[]){const c=catalogOf(it.ex),k=c?c.n:it.ex,o=stat.get(k)||{n:0,last:'',names:new Set()};
    o.n++;if(w.date>o.last)o.last=w.date;o.names.add(it.ex);stat.set(k,o)}
  const items=CATALOG.map(c=>({n:c.n,eq:c.eq,wt:c.wt,m:(M[c.n]?.m)||c.m,st:stat.get(c.n)}));
  for(const [k,o] of stat)if(!catalogOf(k)){const p=profileOf(k,M);items.push({n:k,eq:'',m:p?.m||{},st:o,own:true})}
  return items}
let lLim=12,lKey='';
// сложность техники — ориентир по оборудованию: тренажёры проще свободных весов
const ADV_RE=/подтяг|брусь|становая|рывок|толчок|пистолет|выход силой|фронтальн|румынск|гуд ?монинг|болгарск/i;
const lvlOf=x=>ADV_RE.test(x.n)||x.eq==='bb'?'adv':['mc','pl','cb','rb','sm'].includes(x.eq)?'beg':'mid';
// мышцы — по роли: основные (от 30%), вспомогательные (15–29%), стабилизаторы (меньше 15%)
const musRoles=m=>{const E=Object.entries(m).sort((a,b)=>b[1]-a[1]),top=E.length&&E[0][1]<30?[E[0]]:E.filter(([,v])=>v>=30),rest=E.filter(e=>!top.includes(e));return [['Основные',top],['Вспомогательные',rest.filter(([,v])=>v>=15)],['Стабилизаторы',rest.filter(([,v])=>v<15)]].filter(([,L])=>L.length)};
function renderLibrary(){
  for(const b of $('#lmus').querySelectorAll('[data-lm]'))b.setAttribute('aria-pressed',lSel.has(b.dataset.lm));
  $('#lbody').innerHTML=bodyMap({},lSel,'Схема мышц: нажми на мышцу, чтобы выбрать');
  $('#lpsum').textContent=lSel.size?[...lSel].map(k=>MNAME[k]).join(', '):'все';
  const q=$('#lq').value.trim().toLowerCase().replace(/ё/g,'е'),eq=$('#leq').value,dn=$('#ldone').value,lv=$('#llv').value,fav=new Set(PR.favEx||[]),d30=addDays(today(),-30);
  let L=libItems().map(x=>({...x,score:lSel.size?[...lSel].reduce((s,k)=>s+(x.m[k]||0),0):0}));
  L=L.filter(x=>(!lSel.size||x.score>0)&&(!eq||x.eq===eq)&&(!lv||lvlOf(x)===lv)&&(!dn||(dn==='fav'?fav.has(x.n):dn==='recent'?!!x.st&&x.st.last>=d30:(dn==='done')===!!x.st))&&(!q||x.n.toLowerCase().replace(/ё/g,'е').includes(q)));
  L.sort((a,b)=>b.score-a.score||(!!b.st-!!a.st)||a.n.localeCompare(b.n,'ru'));
  const done=L.filter(x=>x.st).length,key=[...lSel].join()+'|'+q+'|'+eq+'|'+dn+'|'+lv;if(key!==lKey){lKey=key;lLim=12}
  // основное упражнение → вложенные варианты (аудит 1А.2, раздел 3): одна карточка на семейство
  const fam=new Map();for(const x of L){const f=resolveEx({ex:x.n}).fid;if(!fam.has(f))fam.set(f,[]);fam.get(f).push(x)}
  const G=[...fam.entries()].map(([f,xs])=>({f,n:famName(f)||xs[0].n,xs,x:xs[0]}));
  const all=G.length,nv=L.length;const GG=G.slice(0,lLim);
  $('#lcount').textContent=`${all} ${plural(all,'упражнение','упражнения','упражнений')}`+(nv>all?` · ${nv} ${plural(nv,'вариант','варианта','вариантов')}`:'')+(all?`, в дневнике — ${done}`:'')+(lSel.size?` · на: ${[...lSel].map(k=>MNAME[k].toLowerCase()).join(', ')}`:'');
  const varLi=x=>`<li><span class="lvn"><b>${esc(x.n)}</b>${x.eq?`<span class="tag">${esc(EQ[x.eq])}</span>`:'<span class="tag">своё</span>'}${x.st?`<small>в дневнике ${x.st.n} ${raz(x.st.n)}, последний ${esc(dShort(x.st.last))}</small>`:''}</span>
    <span class="lva"><button type="button" class="ghost sm" data-ltq="${esc(x.n)}">Техника</button>${x.st?`<button type="button" class="ghost sm" data-lgo="${esc([...x.st.names][0])}">Прогресс</button>`:''}${canWrite?`<button type="button" class="sm" data-ladd="${esc(x.st?[...x.st.names][0]:x.n)}">+ В тренировку</button>`:''}</span></li>`;
  setHTML($('#llist'),GG.length?GG.map(g=>g.xs.length>1?`<article class="lcard lfam${g.xs.some(x=>x.st)?' done':''}">
    <div class="lt"><h3>${esc(g.n)}${riskBadge(g.x.n)}</h3><span class="tag">${g.xs.length} ${plural(g.xs.length,'вариант','варианта','вариантов')}</span></div>
    <dl class="lroles">${musRoles(g.x.m).filter((r,i)=>!i||r[1].some(([k])=>lSel.has(k))).map(([t,L])=>`<div><dt>${t}:</dt><dd>${L.map(([k])=>`<span class="mchip${lSel.has(k)?' on':''}">${esc(MNAME[k]||k)}</span>`).join(', ')}</dd></div>`).join('')}</dl>
    <details class="lvars"${q?' open':''}><summary>Варианты выполнения${g.xs.some(x=>x.st)?' · есть в дневнике':''}</summary><ul>${g.xs.map(varLi).join('')}</ul></details>
  </article>`:g.x).map(x=>typeof x==='string'?x:`<article class="lcard${x.st?' done':''}">
    <div class="lt"><h3>${esc(x.n)}${riskBadge(x.n)}</h3><button type="button" class="ghost ic lfav" data-lfav="${esc(x.n)}" aria-pressed="${fav.has(x.n)}" aria-label="${fav.has(x.n)?'Убрать из избранного':'В избранное'}: ${esc(x.n)}">${fav.has(x.n)?'★':'☆'}</button>${x.eq?`<span class="tag">${esc(EQ[x.eq])}</span>`:'<span class="tag">своё</span>'}${x.wt==='arm'||x.wt==='leg'?`<span class="tag" title="Вес записывается ${x.wt==='arm'?'на одну руку':'на одну ногу'}, в тоннаже считается дважды">${x.wt==='arm'?'кг на руку':'кг на ногу'}</span>`:''}</div>
    <dl class="lroles">${musRoles(x.m).filter((r,i)=>!i||r[1].some(([k])=>lSel.has(k))).map(([t,L])=>`<div><dt>${t}:</dt><dd>${L.map(([k])=>`<span class="mchip${lSel.has(k)?' on':''}">${esc(MNAME[k]||k)}</span>`).join(', ')}</dd></div>`).join('')}</dl>
    <div class="lf">${x.st?`<span class="ldone">В дневнике ${x.st.n} ${raz(x.st.n)}, последний ${esc(dShort(x.st.last))}</span><button type="button" class="ghost sm" data-lgo="${esc([...x.st.names][0])}">Прогресс</button>`:'<span class="note">Ещё нет в дневнике</span>'}<button type="button" class="ghost sm" data-ltq="${esc(x.n)}">Техника</button>${canWrite?`<button type="button" class="sm" data-ladd="${esc(x.st?[...x.st.names][0]:x.n)}">+ В тренировку</button>`:''}</div>
  </article>`).join('')+(all>GG.length?`<button type="button" class="ghost lmore" data-lmore>Показать ещё (${all-GG.length})</button>`:''):'<div class="empty">Ничего не нашлось — попробуй убрать часть мышц или фильтров</div>');
}
$('#lbody').addEventListener('click',e=>{const p=e.target.closest('[data-bm]');if(!p)return;const k=p.dataset.bm;lSel.has(k)?lSel.delete(k):lSel.add(k);renderLibrary()});
$('#lmus').addEventListener('click',e=>{const b=e.target.closest('[data-lm]');if(!b)return;const k=b.dataset.lm;lSel.has(k)?lSel.delete(k):lSel.add(k);renderLibrary()});
for(const id of ['#lq','#leq','#ldone','#llv'])$(id).addEventListener('input',renderLibrary);
$('#tab-library .lsp').addEventListener('click',e=>{const b=e.target.closest('[data-lsp]');if(!b)return;const sp=b.dataset.lsp==='sp';for(const c of $('#tab-library .lsp').children)c.setAttribute('aria-pressed',c===b);$('#lpick').hidden=sp;$('#lbar').hidden=sp;$('#lcount').hidden=sp;$('#llist').hidden=sp;$('#lsports').hidden=!sp});
$('#lreset').onclick=()=>{lSel.clear();$('#lq').value='';$('#leq').value='';$('#ldone').value='';$('#llv').value='';renderLibrary()};
$('#llist').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.lmore!==undefined){lLim+=12;renderLibrary();return}
  if(b.dataset.lfav){const n=b.dataset.lfav,F=new Set(PR.favEx||[]);F.has(n)?F.delete(n):F.add(n);change({t:'prof',p:{favEx:[...F]}});renderLibrary();return}
  if(b.dataset.lgo){sel=b.dataset.lgo;$('#q').value='';gymF='Все';location.hash='growth';render()}
  else if(b.dataset.ladd)openEd(null,false,b.dataset.ladd);
  else if(b.dataset.ltq)openTQ(b.dataset.ltq)});

/* ---------- тренажёры ---------- */
const mcMap=()=>Object.fromEntries(MC.map(m=>[m.id,m]));
// тоннаж одной тренировки — единый алгоритм для журнала, «Поделиться» и отчётов
const wTon=w=>muscleTonnage([w],B,M,'','',mcMap()).total;
const mcOf=r=>{const v=r.querySelector('.mcs')?.value;return v&&v!=='__add'?v:''};
const exMt=ex=>catalogOf(ex)?.mt||(knownM.get(ex)?'stack':'');
function fillMc(r,pick){
  const sel=r.querySelector('.exs').value,ex=sel==='__new'?r.querySelector('.exn').value.trim():sel,box=r.querySelector('.mcf');
  const mt=exMt(ex),gym=$('#fg').value.trim(),cur=pick!==undefined?pick:(box.dataset.mc||mcOf(r));
  const list=MC.filter(m=>m.gym===gym&&(!mt||m.mt===mt||m.id===cur));
  box.hidden=!ex||(!mt&&!cur);
  r.querySelector('.mcs').innerHTML='<option value="">— не указан (вес как на табло) —</option>'+list.map(m=>`<option value="${esc(m.id)}" ${m.id===cur?'selected':''}>${esc(machineName(m))} · ${esc(ratioTxt(m.k))}${m.base?` · старт ${esc(fmt(m.base))} кг`:''}</option>`).join('')+'<option value="__add">+ Добавить тренажёр…</option>';
  box.dataset.mc=mcOf(r);mcReal(r)}
function mcReal(r){const id=mcOf(r),m=MC.find(x=>x.id===id),w=num(r.querySelector('.fw').value);
  r.querySelector('.mce').hidden=!m;
  r.querySelector('.mcr').textContent=m?`Реальная нагрузка: ${w!=null||m.base?fmt(realLoad(w||0,m))+' кг':'—'} (старт ${fmt(m.base||0)} кг + ${ratioTxt(m.k)} от табло)`:''}
function initRows(){for(const r of $('#rows').children)fillMc(r)}
$('#rows').addEventListener('change',e=>{const r=e.target.closest('.row');if(!r)return;
  if(e.target.classList.contains('exs')||e.target.classList.contains('exn')){const sel=r.querySelector('.exs').value;fillMc(r,lastMachine(W,sel,$('#fg').value.trim())||'')}
  else if(e.target.classList.contains('mcs')){if(e.target.value==='__add'){fillMc(r,'');openMC(null,r)}else{r.querySelector('.mcf').dataset.mc=e.target.value;mcReal(r)}}});
$('#rows').addEventListener('input',e=>{if(e.target.classList.contains('fw')){const r=e.target.closest('.row');mcReal(r)}});
$('#rows').addEventListener('click',e=>{if(e.target.closest('[data-st]'))mcReal(e.target.closest('.row'));
  const b=e.target.closest('.mce');if(b){const r=b.closest('.row');openMC(MC.find(m=>m.id===mcOf(r)),r)}});
$('#fg').addEventListener('change',()=>{for(const r of $('#rows').children){const ex=r.querySelector('.exs').value;fillMc(r,lastMachine(W,ex,$('#fg').value.trim())||'')}});
/* окно тренажёра */
let mcRow=null,mcEdit=null;
$('#mcb').innerHTML=BRANDS.map(b=>`<option>${esc(b)}</option>`).join('');
$('#mct').innerHTML=Object.entries(TYPES).map(([k,t])=>`<option value="${k}">${esc(t.n)}</option>`).join('');
$('#mck').innerHTML=RATIOS.map(([v,t])=>`<option value="${v}">${esc(t)}</option>`).join('');
function mcPreset(){const p=presetFor($('#mcb').value,$('#mct').value),t=TYPES[$('#mct').value];
  $('#mcbase').value=fmt(p.base);$('#mck').value=String(RATIOS.find(([v])=>Math.abs(v-p.k)<1e-6)?.[0]??1);
  $('#mcsrc').textContent=`${t.hint} Подставлено: ${p.src}. Проверь табличку на тренажёре — значения можно поправить.`}
function openMC(m,row){mcRow=row;mcEdit=m||null;const ex=row?.querySelector('.exs').value;
  $('#mcvt').textContent=m?'Настройка тренажёра':'Новый тренажёр';
  $('#mcgym').textContent=`Зал: ${$('#fg').value.trim()||'—'}`;
  $('#mcb').value=m?.brand||'Другая';$('#mct').value=m?.mt||exMt(ex)||'stack';$('#mcm').value=m?.model||'';
  if(m){$('#mcbase').value=fmt(m.base||0);$('#mck').value=String(RATIOS.find(([v])=>Math.abs(v-m.k)<1e-6)?.[0]??1);$('#mcsrc').textContent=TYPES[m.mt]?.hint||''}else mcPreset();
  $('#mcerr').textContent='';openOv($('#mcv'));$('#mcb').focus({preventScroll:true})}
$('#mcb').addEventListener('change',mcPreset);$('#mct').addEventListener('change',mcPreset);
$('#mccancel').onclick=()=>closeOv($('#mcv'));
$('#mcform').addEventListener('submit',e=>{e.preventDefault();const gym=$('#fg').value.trim(),base=num($('#mcbase').value);
  if(!gym){$('#mcerr').textContent='Сначала выбери зал в тренировке';return}
  if(base==null||base<0||base>300){$('#mcerr').textContent='Начальный вес — от 0 до 300 кг';$('#mcbase').focus();return}
  const m={id:mcEdit?.id||('mc-'+Date.now().toString(36)),gym,mt:$('#mct').value,brand:$('#mcb').value,model:$('#mcm').value.trim(),k:+$('#mck').value,base};
  change({t:'mc',m});closeOv($('#mcv'));
  if(mcRow&&mcRow.isConnected)fillMc(mcRow,m.id);
  flash(mcEdit?'Тренажёр обновлён':`Тренажёр сохранён для зала ${gymName(gym)}`)});

/* ---------- питание ---------- */
let fDay=today(),fPer=7,fEdit=null;
const kc=v=>Math.round(v).toLocaleString(locale());
function lastBW(){const L=B.filter(m=>m.w>0).sort((a,b)=>a.date<b.date?-1:1);return L.length?L[L.length-1].w:null}
function nutPlan(){const w=num(PR.w)||lastBW();
  return w?plan({sex:PR.sex||'f',age:ageAt(PR.by,today()),height:num(PR.h),weight:w,bf:num(PR.bf),act:+PR.act||1.375,goal:PR.goal||'keep',rate:+PR.rate||.5,formula:PR.f||'mifflin'}):{formula:null}}
const trainedOn=d=>W.some(w=>w.date===d);
// расход за день: ккал с часов у силовых + кардио и активности (часы или оценка по MET)
function burnOn(d){const kg=num(PR.w)||lastBW();return W.filter(w=>w.date===d).reduce((s,w)=>s+(w.kcal>0?w.kcal:0),0)+(PR.acts||[]).filter(a=>a.date===d).reduce((s,a)=>s+(actKcal(a,kg)||0),0)}
$('#fsum').addEventListener('change',e=>{if(e.target.id==='fburn'){ls.set('lia_addburn',e.target.checked?'1':'0');renderFood()}});
function renderFood(){renderRecipes();renderPicks();
  $('#fday').value=fDay;const P=nutPlan(),t=dayTotals(FD,fDay),burn=burnOn(fDay),addB=ls.get('lia_addburn')==='1',target=P.target?P.target+(addB?burn:0):null;
  const bar=(v,max,cls='')=>`<span class="fbar ${cls}" aria-hidden="true"><i style="width:${Math.min(100,max?v/max*100:0).toFixed(1)}%"></i></span>`;
  const left=target?target-t.kcal:null;
  setHTML($('#fsum'),`<div class="fsh"><span class="note">Дневная цель${P.target&&GOALS[PR.goal]?' · '+esc(GOALS[PR.goal]):''}</span><button type="button" class="ghost ic fgear" id="fgear" aria-label="Цель и норма калорий">⚙</button></div><div class="fkc"><span class="note">Съедено</span><b>${kc(t.kcal)}</b><span class="note">${target?`из ${kc(target)} ккал`:'ккал'}</span></div>
    ${target?bar(t.kcal,target,t.kcal>target*1.05?'over':'')+`<p class="fleft ${left<0?'down':''}">${left>=0?`Осталось ${kc(left)} ккал`:`Больше нормы на ${kc(-left)} ккал`}</p>`:'<p class="note">Задай цель — нажми ⚙, чтобы видеть норму и остаток.</p>'}
    ${burn?`<p class="fburn">Расход на тренировках: <b>${kc(burn)} ккал</b> <label class="fdonly"><input type="checkbox" id="fburn" ${addB?'checked':''}> добавлять к норме</label></p>`:''}
    ${t.u?`<p class="note flag fnod">⚠ БЖУ нет данных у ${t.u} ${plural(t.u,'продукта','продуктов','продуктов')} — белки, жиры и углеводы ниже занижены.</p>`:''}
    <div class="fmac">${[['Белки',t.p,P.protein],['Жиры',t.f,P.fat],['Углеводы',t.c,P.carbs]].map(([n,v,m])=>`<div><span>${n}</span><b>${Math.round(v)}${m?` / ${Math.round(m)}`:''} г</b>${m?bar(v,m):''}</div>`).join('')}</div>`);
  const wn=waterNorm(num(PR.w)||lastBW(),trainedOn(fDay)),wf=WA[fDay]||0;
  setHTML($('#fwater'),`<div class="wrow"><span class="wl">Вода</span><b>${(wf/1000).toLocaleString(locale(),{maximumFractionDigits:2})}${wn?` / ${(wn/1000).toLocaleString(locale(),{maximumFractionDigits:2})}`:''} л</b><span class="wbtns"><button type="button" class="ghost" data-wa="-250" ${wf?'':'disabled'} aria-label="Убрать 250 мл">−</button><button type="button" data-wa="250">+250 мл</button><button type="button" data-wa="500">+500</button></span></div>
    ${wn?bar(wf,wn,'water'):''}<p class="note wnote">Норма — 30 мл на кг веса${trainedOn(fDay)?' + 500 мл в день тренировки':''}.</p>`);
  setHTML($('#fmeals'),MEALS.map(([k,n])=>{const L=FD.filter(e=>e.date===fDay&&e.meal===k),sum=L.reduce((s,e)=>s+entryTotals(e).kcal,0);
    return `<section class="fmeal"><div class="fmh"><h3>${n}</h3><span class="note">${sum?kc(sum)+' ккал':'Нет записей'}</span><button type="button" class="ghost ic" data-fadd="${k}" aria-label="Добавить: ${esc(n)}">+</button></div>${L.length?`<ul>${L.map(e=>{const x=entryTotals(e);return `<li><button type="button" class="lnk" data-fe="${esc(e.id)}">${esc(e.name||'Без названия')}</button><span>${e.g?esc(fmt(e.g))+' г · ':''}${kc(x.kcal)} ккал${x.u?' · <small class="fnod">БЖУ нет данных</small>':''}</span></li>`}).join('')}</ul>`:''}</section>`}).join(''));
  // итоги периода
  for(const b of $('#fperb').children)b.setAttribute('aria-pressed',+b.dataset.fp===fPer);
  const from=addDays(fDay,-(fPer-1)),S=periodSummary(FD,WA,from,fDay,target),wc=weightChange(B,from,fDay);
  const wdays=S.days.filter(d=>{const n=waterNorm(num(PR.w)||lastBW(),trainedOn(d.d));return n&&d.water>=n}).length;
  $('#fch').closest('.fig').hidden=!S.logged;
  setHTML($('#fpsum'),S.logged?`<div class="fpgrid">
    <div><span>В среднем в день</span><b>${kc(S.avg)} ккал</b><small>учтено дней: ${S.logged} из ${fPer}</small></div>
    ${S.balance!=null?`<div><span>${S.balance<0?'Дефицит':'Профицит'} за период</span><b>${kc(Math.abs(S.balance))} ккал</b><small>≈ ${fmt(Math.round(Math.abs(S.fatKg)*100)/100)} кг жира ${S.balance<0?'сожжено':'набрано'}</small></div>`:''}
    <div><span>Вес по замерам</span><b>${wc?`${wc.kg>0?'+':wc.kg<0?'−':''}${esc(fmt(Math.abs(Math.round(wc.kg*10)/10)))} кг`:'—'}</b><small>${wc?`${esc(dShort(wc.from.date))} → ${esc(dShort(wc.to.date))}`:'нужно 2 замера в периоде'}</small></div>
    <div><span>Норма воды</span><b>${wdays} из ${fPer} дн.</b><small>дней, когда выпито достаточно</small></div>
  </div><p class="note fp7700">1 кг жира ≈ ${kc(KCAL_PER_KG_FAT)} ккал: чтобы сбросить 1 кг жира, нужен суммарный дефицит около ${kc(KCAL_PER_KG_FAT)} ккал — например, 500 ккал в день ≈ 15 дней. Вес на весах меняется и от воды, поэтому сравнивай тренд за 2–4 недели.</p>`:'<div class="fempty"><b>Пока нет данных о питании</b><p class="note">Добавь первый приём пищи, чтобы увидеть историю калорий и БЖУ.</p></div>');
  kcalChart($('#fch'),S.days,target);
  // цель и норма
  renderGoal(P);
}
function kcalChart(svg,days,target){
  const draw=()=>{const Wd=svg.clientWidth,H=svg.clientHeight;if(!Wd)return;
    const L=44,R=6,T=14,Bm=26,n=days.length,mx=Math.max(target||0,...days.map(d=>d.kcal),100);
    const yt=niceTicks(0,mx*1.05,5),y=v=>T+(1-v/yt.hi)*(H-T-Bm),bw=(Wd-L-R)/n,gap=Math.max(2,bw*.3);
    const an=!svg.dataset.drawn;svg.dataset.drawn=1;let s='';
    for(const v of yt.ticks){const yy=y(v);s+=`<line x1="${L}" x2="${Wd-R}" y1="${yy}" y2="${yy}" stroke="var(--line)"/><text x="${L-6}" y="${yy+4}" text-anchor="end" font-size="12" fill="var(--mute)">${esc(kc(v))}</text>`}
    const step=Math.ceil(n/(Wd<520?6:10));
    days.forEach((d,i)=>{const x=L+i*bw+gap/2,w=bw-gap;
      if(d.kcal>0)s+=`<rect class="${an?'bar':''}" style="--i:${i}" x="${x}" y="${y(d.kcal)}" width="${w}" height="${y(0)-y(d.kcal)}" rx="${Math.min(5,w/3)}" fill="${target&&d.kcal>target*1.05?'var(--down)':'var(--acc)'}" opacity="${d.d===fDay?1:.75}"/>`;
      if((n-1-i)%step===0)s+=`<text x="${x+w/2}" y="${H-8}" text-anchor="middle" font-size="12" fill="var(--mute)">${esc(dShort(d.d))}</text>`});
    if(target)s+=`<line x1="${L}" x2="${Wd-R}" y1="${y(target)}" y2="${y(target)}" stroke="var(--ink)" stroke-dasharray="5 4" opacity=".55"/><text x="${Wd-R}" y="${y(target)-6}" text-anchor="end" font-size="12" fill="var(--mute)">норма ${esc(kc(target))}</text>`;
    svg.innerHTML=s+'<g class="hov"></g>';
    tipify(svg,days.map((d,i)=>({x:L+i*bw+bw/2,ys:[{y:y(d.kcal),c:'var(--acc)'}],html:`<b>${esc(dLong(d.d))}</b><br>${d.logged?esc(kc(d.kcal))+' ккал':'нет записей'}`})),T,H-Bm)};
  svg._draw=draw;if(svg._ro)svg._ro.disconnect();svg._ro=new ResizeObserver(draw);svg._ro.observe(svg);
}
{$('#p_act').innerHTML=ACTIVITY.map(([v,n,d])=>`<option value="${v}">${esc(n)}: ${esc(d)}</option>`).join('');
 $('#p_f').innerHTML=Object.entries(FORMULAS).map(([k,n])=>`<option value="${k}">${esc(n)}</option>`).join('');
 $('#p_goal').innerHTML=Object.entries(GOALS).map(([k,n])=>`<button type="button" data-goal="${k}" aria-pressed="false">${esc(n)}</button>`).join('');
 $('#fd_meal').innerHTML=MEALS.map(([k,n])=>`<option value="${k}">${esc(n)}</option>`).join('')}
let pFilled=false;
function renderGoal(P){
  if(!pFilled||!$('#fgoal').open){pFilled=true;
    for(const b of document.querySelectorAll('[data-sex]'))b.setAttribute('aria-pressed',b.dataset.sex===(PR.sex||'f'));
    for(const b of document.querySelectorAll('[data-goal]'))b.setAttribute('aria-pressed',b.dataset.goal===(PR.goal||'keep'));
    $('#p_by').value=PR.by||'';$('#p_h').value=PR.h?fmt(PR.h):'';$('#p_w').value=PR.w?fmt(PR.w):'';$('#p_bf').value=PR.bf?fmt(PR.bf):'';
    $('#p_act').value=String(PR.act||1.375);$('#p_rate').value=String(PR.rate||.5);$('#p_f').value=PR.f||'mifflin';$('#p_rate').disabled=(PR.goal||'keep')==='keep'}
  const bw=lastBW();$('#p_wsrc').textContent=bw?`Если вес не указан, берётся последний замер — ${fmt(bw)} кг.`:'';$('#p_w').placeholder=bw?fmt(bw):'60';
  $('#fgsum').textContent=P.target?`${GOALS[PR.goal||'keep']} · ${kc(P.target)} ккал`:'не задано';
  if(!P.formula){setHTML($('#presult'),'<p class="note">Укажи год рождения, рост и вес (или сделай замер на вкладке «Тело»).</p>');return}
  setHTML($('#presult'),`<div class="ptwrap"><table class="ptab"><caption class="sr">Основной обмен по формулам</caption><thead><tr><th>Формула</th><th class="n">Обмен</th><th class="n">С активностью</th></tr></thead><tbody>
    ${Object.entries(FORMULAS).map(([k,n])=>`<tr class="${k===P.formula?'on':''}"><td>${esc(n)}${k===P.formula?' <span class="tag">основная</span>':''}</td><td class="n">${P.all[k]!=null?kc(P.all[k])+' ккал':'—'}</td><td class="n">${P.all[k]!=null?kc(P.all[k]*(+PR.act||1.375))+' ккал':'—'}</td></tr>`).join('')}</tbody></table></div>
    <div class="fpgrid ptarget">
      <div><span>Норма для цели</span><b>${kc(P.target)} ккал</b><small>${P.delta?`${P.delta<0?'дефицит':'профицит'} ${kc(Math.abs(P.delta))} ккал в день`:'без дефицита'}</small></div>
      <div><span>Белки / жиры / углеводы</span><b>${Math.round(P.protein)} / ${Math.round(P.fat)} / ${Math.round(P.carbs)} г</b><small>белок ${PR.goal==='lose'?'2':'1,8'} г, жиры 0,9 г на кг</small></div>
      ${P.weeksPerKg?`<div><span>Темп</span><b>1 кг за ${fmt(Math.round(P.weeksPerKg*10)/10)} нед.</b><small>${fmt(+PR.rate||.5)} кг × ${kc(KCAL_PER_KG_FAT)} ккал / 7 дней</small></div>`:''}
    </div>${P.warn.map(w=>`<p class="note flag">⚠ ${esc(w)}</p>`).join('')}
    ${(()=>{const A=adaptiveTDEE(FD,B,today());return A.ok?`<div class="adapt"><h4>Реальный расход по твоим данным</h4><p><b>≈ ${kc(A.tdee)} ккал в день</b> — за 3 недели: в среднем ${kc(A.avg)} ккал, вес ${A.slopeWeek>0?'+':A.slopeWeek<0?'−':''}${fmt(Math.abs(Math.round(A.slopeWeek*100)/100))} кг в неделю (${A.logged} дн. с записями, ${A.weighIns} замера).</p><p class="note">Формула даёт ${kc(P.tdee)} ккал. Для цели по реальному расходу: <b>${kc(A.tdee+P.delta)} ккал</b>. Считай всё съеденное — пропуски занижают расход.</p></div>`:`<p class="note adapt">Реальный расход по весу и еде появится, когда будет ${esc(A.need)} (сейчас: ${A.logged} дн. с записями, ${A.weighIns} замера).</p>`})()}
    <p class="note">Формулы дают оценку: реальный расход отличается на 10–15 %. Через 2–3 недели сверь итоги с изменением веса и поправь активность.</p>`);
}
$('#pform').addEventListener('click',e=>{const b=e.target.closest('[data-sex],[data-goal]');if(!b)return;for(const x of b.parentElement.children)x.setAttribute('aria-pressed',x===b);
  if(b.dataset.goal)$('#p_rate').disabled=b.dataset.goal==='keep'});
$('#pform').addEventListener('submit',e=>{e.preventDefault();
  const p={sex:document.querySelector('[data-sex][aria-pressed=true]').dataset.sex,goal:document.querySelector('[data-goal][aria-pressed=true]').dataset.goal,
    by:num($('#p_by').value),h:num($('#p_h').value),w:num($('#p_w').value),bf:num($('#p_bf').value),act:+$('#p_act').value,rate:+$('#p_rate').value,f:$('#p_f').value};
  if(p.by&&(p.by<1920||p.by>+today().slice(0,4)-10)){flash('Проверь год рождения');$('#p_by').focus();return}
  change({t:'prof',p});pFilled=false;flash('Цель сохранена')});
$('#fperb').addEventListener('click',e=>{const b=e.target.closest('[data-fp]');if(!b)return;fPer=+b.dataset.fp;renderFood()});
$('#fday').addEventListener('change',e=>{if(e.target.value){fDay=e.target.value;renderFood()}});
$('#fprev').onclick=()=>{fDay=addDays(fDay,-1);renderFood()};$('#fnext').onclick=()=>{fDay=addDays(fDay,1);renderFood()};$('#ftoday').onclick=()=>{fDay=today();renderFood()};
$('#fwater').addEventListener('click',e=>{const b=e.target.closest('[data-wa]');if(!b)return;change({t:'wat',date:fDay,ml:Math.max(0,(WA[fDay]||0)+ +b.dataset.wa)})});
/* окно продукта */
const myFoods=()=>[...recipeFoods(),...myFoods0()];
const myFoods0=()=>{const m=new Map();for(const e of [...FD].sort((a,b)=>a.date<b.date?1:-1))if(e.name&&e.k100!=null&&!m.has(e.name.toLowerCase()))m.set(e.name.toLowerCase(),[e.name,e.k100,e.p100??null,e.f100??null,e.c100??null,true]);return [...m.values()]};
const fdBtn=x=>`<button type="button" role="option" class="fdo" data-fo='${esc(JSON.stringify(x.slice(0,5)).replace(/'/g,'&#39;'))}'>${esc(x[0])}<small>${kc(x[1])} ккал · ${x[2]==null||x[3]==null||x[4]==null?'БЖУ: нет данных':`Б ${fmt(x[2])} г · Ж ${fmt(x[3])} г · У ${fmt(x[4])} г`}${x[5]?' · моё':''}</small></button>`;
let offT=0,offAC=null;
function fdSug(){const raw=$('#fd_q').value.trim(),q=raw.toLowerCase().replace(/ё/g,'е');clearTimeout(offT);offAC?.abort();$('#fd_off').textContent='';if(!q){$('#fd_sug').innerHTML='';return}
  const L=isBarcode(raw)?[]:[...myFoods(),...FOODS].filter((x,i,a)=>x[0].toLowerCase().replace(/ё/g,'е').includes(q)&&a.findIndex(y=>y[0]===x[0])===i).slice(0,8);
  $('#fd_sug').innerHTML=L.map(fdBtn).join('');
  if(raw.length<3)return;
  offT=setTimeout(async()=>{offAC=new AbortController();$('#fd_off').textContent='Ищу товары производителей…';
    try{const R=await searchOFF(raw,offAC.signal);if($('#fd_q').value.trim()!==raw)return;
      $('#fd_off').textContent=R.length?'':isBarcode(raw)?'Товар с таким штрихкодом не найден — введи значения с упаковки.':L.length?'':'Ничего не нашлось — попробуй короче или введи значения с упаковки.';
      if(R.length)$('#fd_sug').insertAdjacentHTML('beforeend',`<p class="fdsh">Товары производителей</p>${R.map(fdBtn).join('')}`)}
    catch(e){if(e.name!=='AbortError')$('#fd_off').textContent='База производителей сейчас недоступна — проверь интернет или введи значения вручную.'}},500)}
function fdTot(){const only=$('#fd_only').checked;$('.fdkcal').hidden=!only;$('.fdnums').hidden=only;
  const e=fdEntry();$('#fd_tot').textContent=e?(()=>{const x=entryTotals(e);return `${kc(x.kcal)} ккал${only?'':` · Б ${Math.round(x.p)} г · Ж ${Math.round(x.f)} г · У ${Math.round(x.c)} г`}`})():''}
function fdEntry(){const name=$('#fd_q').value.trim(),meal=$('#fd_meal').value;
  if($('#fd_only').checked){const k=num($('#fd_kc').value);return k>0?{name,meal,kcal:k}:null}
  const g=num($('#fd_g').value),k=num($('#fd_k').value);return g>0&&k!=null?{name,meal,g,k100:k,p100:num($('#fd_p').value),f100:num($('#fd_f').value),c100:num($('#fd_c').value)}:null}
function openFD(meal,e){fEdit=e||null;$('#fdvt').textContent=e?'Изменить запись':'Добавить еду';$('#fd_meal').value=e?.meal||meal||'snack';
  $('#fd_q').value=e?.name||'';$('#fd_g').value=e?.g?fmt(e.g):'';$('#fd_k').value=e?.k100!=null?fmt(e.k100):'';$('#fd_p').value=e?.p100!=null?fmt(e.p100):'';$('#fd_f').value=e?.f100!=null?fmt(e.f100):'';$('#fd_c').value=e?.c100!=null?fmt(e.c100):'';
  $('#fd_only').checked=!!(e&&e.k100==null);$('#fd_kc').value=e?.kcal?fmt(e.kcal):'';$('#fd_del').hidden=!e;$('#fd_err').textContent='';$('#fd_sug').innerHTML='';fdTot();
  openOv($('#fdv'));(mob.matches?$('#fdvt'):$('#fd_q')).focus({preventScroll:true})}
$('#faddm').onclick=()=>{const h=new Date().getHours();openFD(h<11?'breakfast':h<16?'lunch':h<21?'dinner':'snack')};
$('#fsum').addEventListener('click',e=>{if(e.target.closest('#fgear')){const g=$('#fgoal');g.open=true;g.scrollIntoView({block:'start',behavior:'smooth'})}});
$('#fmeals').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.fadd)openFD(b.dataset.fadd);else if(b.dataset.fe)openFD(null,FD.find(x=>x.id===b.dataset.fe))});
$('#fd_q').addEventListener('input',()=>{fdSug();fdTot()});
if(canScan()){$('#fd_scan').hidden=false;$('#fd_scan').onclick=async()=>{const v=$('#fd_video');if(!v.hidden){v.hidden=true;return}v.hidden=false;$('#fd_off').textContent='Наведи камеру на штрихкод…';
  try{const code=await scanBarcode(v);v.hidden=true;if(code){$('#fd_q').value=code;fdSug()}else $('#fd_off').textContent=''}catch(e){v.hidden=true;$('#fd_off').textContent='Камера недоступна — введи штрихкод цифрами.'}}}
$('#fd_sug').addEventListener('click',e=>{const b=e.target.closest('[data-fo]');if(!b)return;const x=JSON.parse(b.dataset.fo);
  $('#fd_q').value=x[0];$('#fd_k').value=fmt(x[1]);$('#fd_p').value=fmt(x[2]);$('#fd_f').value=fmt(x[3]);$('#fd_c').value=fmt(x[4]);$('#fd_only').checked=false;$('#fd_sug').innerHTML='';
  if(!$('#fd_g').value)$('#fd_g').value='100';fdTot();$('#fd_g').focus();$('#fd_g').select()});
for(const id of ['#fd_g','#fd_k','#fd_p','#fd_f','#fd_c','#fd_kc'])$(id).addEventListener('input',fdTot);
$('#fd_only').addEventListener('change',fdTot);
$('#fd_cancel').onclick=()=>closeOv($('#fdv'));
new MutationObserver(()=>{if(!$('#fdv').classList.contains('on')&&!$('#fd_video').hidden)$('#fd_video').hidden=true}).observe($('#fdv'),{attributes:true});
$('#fd_del').onclick=()=>{const e=fEdit;change({t:'fdel',id:e.id});closeOv($('#fdv'));flash('Запись удалена',{label: 'Вернуть',fn:()=>change({t:'fup',e})})};
$('#fdform').addEventListener('submit',ev=>{ev.preventDefault();const e=fdEntry();
  if(!e){$('#fd_err').textContent=$('#fd_only').checked?'Укажи калории порции':'Укажи граммы и калории на 100 г (или выбери продукт из списка)';return}
  if(!e.name&&!$('#fd_only').checked){$('#fd_err').textContent='Напиши, что это за продукт';$('#fd_q').focus();return}
  const id=fEdit?.id||('f-'+fDay+'-'+Date.now().toString(36));change({t:'fup',e:{...e,id,date:fEdit?.date||fDay}});closeOv($('#fdv'));flash(fEdit?'Запись обновлена':'Добавлено')});

/* ---------- быстрая запись и голос ---------- */
const qNames=()=>[...exNames(),...CATALOG.map(c=>c.n).filter(n=>!knownM.has(n))];
function quickAdd(){const txt=$('#qin').value.trim();if(!txt)return;
  const ok=[],bad=[];
  for(const x of parseQuick(txt,qNames())){if(!x.ok){bad.push(x.seg);continue}
    let r=[...$('#rows').children].find(r=>!r.querySelector('.exs').value);
    if(!r){$('#rows').insertAdjacentHTML('beforeend',rowHTML());renum();r=$('#rows').lastElementChild;fillMc(r)}
    const sel=r.querySelector('.exs'),name=x.ex||x.name.replace(/^./,c=>c.toUpperCase());
    if(x.ex&&[...sel.options].some(o=>o.value===x.ex))sel.value=x.ex;else{sel.value='__new';r.classList.add('new');r.querySelector('.exn').value=name}
    sel.dispatchEvent(new Event('change',{bubbles:true}));
    r.querySelector('.fs').value=x.s;r.querySelector('.fr').value=x.r;if(x.w!=null)r.querySelector('.fw').value=fmt(x.w);
    if(x.wt!=='total')setWt(r,x.wt);
    mcReal(r);ok.push(`${name} ${x.s}×${x.r}${x.w!=null?' · '+fmt(x.w)+' кг':''}`)}
  $('#qmsg').textContent=(ok.length?`Добавлено: ${ok.join('; ')}. Проверь и нажми «Сохранить».`:'')+(bad.length?` Не удалось разобрать: «${bad.join('», «')}» — попробуй так: «присед 3х10 40».`:'');
  $('#qin').value=bad.join('; ');saveDraft()}
$('#qadd').onclick=quickAdd;
$('#qin').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();quickAdd()}});
{const SR=window.SpeechRecognition||window.webkitSpeechRecognition;let rec=null;
 if(SR){$('#qmic').hidden=false;
  $('#qmic').onclick=()=>{if(rec){rec.stop();return}
    rec=new SR();rec.lang='ru-RU';rec.interimResults=true;const base=$('#qin').value?$('#qin').value+'; ':'';
    rec.onresult=e=>{let t='';for(const r of e.results)t+=r[0].transcript;$('#qin').value=base+t};
    rec.onerror=e=>{$('#qmsg').textContent=e.error==='not-allowed'||e.error==='service-not-allowed'?'Нет доступа к микрофону — разреши его в настройках браузера.':'Не получилось распознать — попробуй ещё раз или напиши текстом.'};
    rec.onend=()=>{rec=null;$('#qmic').setAttribute('aria-pressed','false');$('#qmic').classList.remove('rec');quickAdd()};
    try{rec.start();$('#qmic').setAttribute('aria-pressed','true');$('#qmic').classList.add('rec');$('#qmsg').textContent='Слушаю… например: «присед три по десять сорок килограмм».'}catch(e){rec=null}}}}

/* ---------- черновик тренировки: не теряется, если закрыть окно посреди занятия ---------- */
function saveDraft(){if(editId)return;const rows=[...$('#rows').children].map(r=>({sel:r.querySelector('.exs').value,exn:r.querySelector('.exn').value,
  w:r.querySelector('.fw').value,s:r.querySelector('.fs').value,r:r.querySelector('.fr').value,l:r.querySelector('.fl').value,n:r.querySelector('.fn').value,
  wt:r.querySelector('[data-wt=total][aria-pressed=true]')?'total':r.querySelector('[data-wt]')?(limbOf(r.querySelector('.exs').value)||r.dataset.lw||'arm'):undefined,mc:mcOf(r)})).filter(x=>x.sel||x.w||x.s||x.r);
  if(rows.length)ls.set('lia_draft',JSON.stringify({date:$('#fd').value,gym:$('#fg').value,rows,t:Date.now()}));else ls.del('lia_draft')}
function loadDraft(){let d=null;try{d=JSON.parse(ls.get('lia_draft')||'null')}catch(e){}
  if(!d||Date.now()-d.t>36*3600e3)return false;
  $('#fd').value=d.date||$('#fd').value;if(d.gym){$('#fg').value=d.gym;renderGymPick()}
  $('#rows').innerHTML=d.rows.map(()=>rowHTML()).join('');renum();
  [...$('#rows').children].forEach((r,i)=>{const x=d.rows[i],sel=r.querySelector('.exs');
    if([...sel.options].some(o=>o.value===x.sel))sel.value=x.sel;if(x.sel==='__new'){r.classList.add('new');r.querySelector('.exn').value=x.exn}
    fillMc(r,x.mc||'');for(const [c,v] of [['.fw',x.w],['.fs',x.s],['.fr',x.r],['.fl',x.l],['.fn',x.n]])r.querySelector(c).value=v||'';
    if(x.wt)setWt(r,x.wt,x.sel==='__new'?x.exn:x.sel);
    const h=r.querySelector('.hint');if(x.sel&&x.sel!=='__new')h.textContent=hintFor(x.sel);mcReal(r)});
  return true}
$('#form').addEventListener('input',saveDraft);$('#form').addEventListener('change',saveDraft);

/* ---------- обзор (бенто): показатели, что сегодня, кольца, регулярность, рекорды, цели ---------- */
let oPer=7,opF='',opT='';
// мини-график: values — числа (null пропускается), aria-hidden: цифры есть рядом текстом
function spark(vals,cls=''){const v=vals.map(x=>x==null?null:+x),ok=v.filter(x=>x!=null);if(ok.length<2)return '';
  const W0=120,H0=40,lo=Math.min(...ok),hi=Math.max(...ok),span=hi-lo||1,n=v.length;
  const pts=v.map((x,i)=>x==null?null:[i*(W0/(n-1)),H0-4-(x-lo)/span*(H0-10)]).filter(Boolean);
  const d=pts.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join(''),last=pts[pts.length-1];
  return `<svg class="spark ${cls}" viewBox="0 0 ${W0} ${H0}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}L${last[0]} ${H0}L${pts[0][0]} ${H0}Z" class="sa"/><path d="${d}" class="sl"/><circle cx="${last[0]}" cy="${last[1]}" r="3" class="sd"/></svg>`}
const delta=(cur,prev,inv=false)=>{if(!prev||cur==null)return '';const d=cur/prev-1,good=inv?d<0:d>0,cls=Math.abs(d)<.005?'flat':good?'up':'down';
  return `<span class="kd ${cls}">${d>0?'↑':d<0?'↓':'→'} ${Math.abs(Math.round(d*100))}%</span>`};
function ring(pct,cls,r){const c=2*Math.PI*r,p=Math.max(0,Math.min(1,pct));return `<circle class="rb" cx="60" cy="60" r="${r}"/><circle class="rf ${cls}" cx="60" cy="60" r="${r}" stroke-dasharray="${(c*p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 60 60)"/>`}
// Приветствие на «Сегодня» по ситуации дня (без маскота)
const FOXT=['','Сегодня по плану тренировка','Тренировка на сегодня записана'];
function foxHello(done,plan){
  // после тренировки — итог дня (поднятый тоннаж), а не повтор уведомления «записана»
  const kg=done?done.reduce((a,w)=>a+(wTon(w)||0),0):0,t=done?(kg>=1000?`Сегодня поднято ${fmt(Math.round(kg/100)/10)} т`:kg>0?`Сегодня поднято ${fmt(Math.round(kg))} кг`:FOXT[2]):plan?FOXT[1]:FOXT[0];
  // без маскота: одна строка статуса дня
  return done||plan?`<p class="ovday"><b>${esc(t)}</b></p>`:''}
function renderOverview(){
  const td=today(),MM=mcMap(),goal=+PR.wgoal||3,ACT=(PR.acts||[]).filter(a=>a.date),WA_=[...W.filter(w=>!w.arch),...ACT],sk=streak(WA_,goal,td);
  // период: неделя, месяц или свои даты; сравнение — с таким же отрезком прямо перед ним
  const oc=oPer==='custom',oEnd=oc?(opT&&opT<td?opT:td):td,oLen=oc?Math.max(1,Math.min(731,Math.round((new Date(oEnd)-new Date(opF||addDays(oEnd,-29)))/864e5)+1)):oPer,S=periodStats(W,B,M,MM,oEnd,oLen),first=W.reduce((m,w)=>!m||w.date<m?w.date:m,'');
  {const pF=addDays(S.from,-oLen),pT=addDays(S.from,-1);S.workouts+=ACT.filter(a=>a.date>=S.from&&a.date<=oEnd).length;S.prevWorkouts+=ACT.filter(a=>a.date>=pF&&a.date<=pT).length}
  if(oc&&(!first||addDays(S.from,-oLen)<first)){S.prevWorkouts=0;S.prevTonnage=0}
  const wkStart=weekStartLocal(td),thisWeek=WA_.filter(w=>w.date>=wkStart&&w.date<=td).length;
  const P=nutPlan(),F=periodSummary(FD,WA,S.from,oEnd,P.target||null),Fp=periodSummary(FD,WA,addDays(S.from,-oLen),addDays(S.from,-1),P.target||null),wc=weightChange(B,S.from,oEnd);
  const days14=[...Array(14)].map((_,i)=>addDays(td,i-13)),kcal14=days14.map(d=>{const t=dayTotals(FD,d);return t.n?t.kcal:null});
  const bw=B.filter(m=>m.w>0).sort((a,b)=>a.date<b.date?-1:1),lastW=bw.length?bw[bw.length-1]:null;
  // кольца за выбранный период: неделя — тренировки с понедельника к цели, месяц — за 30 дней к цели × 30/7;
  // дни с нормой белка и воды — за те же 7 или 30 дней
  const mon=oPer!==7,rN=oLen,dN=[...Array(rN)].map((_,i)=>addDays(oEnd,i-rN+1));
  const rDone=mon?S.workouts:thisWeek,rGoal=mon?Math.round(goal*oLen/7):goal;
  const protDays=P.protein?dN.filter(d=>dayTotals(FD,d).p>=P.protein*.9).length:0;
  const waterDays=dN.filter(d=>{const n=waterNorm(num(PR.w)||lastBW(),trainedOn(d));return n&&(WA[d]||0)>=n}).length;
  // показываем только то, что человек ведёт: еду или воду за последние 30 дней
  const d30=addDays(td,-29),foodOn=FD.some(f=>f.date>=d30&&f.date<=td),waterOn=Object.entries(WA).some(([d,v])=>d>=d30&&d<=td&&v>0);
  const showProt=!!P.protein&&foodOn,showWater=waterOn;
  // регулярность: год (52 недели) × 7 дней, яркость — тоннаж дня; сверху месяцы, слева дни недели
  const HW=52,hmStart=addDays(wkStart,-7*(HW-1)),dayT={};
  for(const w of W)if(w.date>=hmStart&&w.date<=td)dayT[w.date]=(dayT[w.date]||0)+muscleTonnage([w],B,M,'','',MM).total+1;
  // другие виды спорта: день отмечен, яркость — как у средней силовой (минуты × 40)
  for(const a of ACT)if(a.date>=hmStart&&a.date<=td)dayT[a.date]=(dayT[a.date]||0)+Math.round((a.sec||a.min*60||1800)/60*40)+1;
  const hmMax=Math.max(1,...Object.values(dayT)),HL=26,HT=16,MS=['янв','фев','мар','апр','май','июн','июл','авг','сен','окт','ноя','дек'];
  let hm='',hmN=0,bestWk=0,lastMon='';const wkCnt=[];
  for(let c=0;c<HW;c++){let n=0;const d0=addDays(hmStart,c*7);
    if(d0.slice(5,7)!==lastMon&&c<HW-1){lastMon=d0.slice(5,7);hm+=`<text x="${HL+c*15}" y="10" font-size="10" fill="var(--mute)">${MS[+lastMon-1]}</text>`}
    for(let r=0;r<7;r++){const d=addDays(hmStart,c*7+r);if(d>td)continue;const v=dayT[d]||0;if(v){hmN++;n++}
      hm+=`<rect x="${HL+c*15}" y="${HT+r*15}" width="12" height="12" rx="1" class="${v?'on':''}" style="--v:${(v/hmMax).toFixed(2)}"><title>${esc(dLong(d))}${v?` — тренировка, ${esc(fmtTon(v-1))}`:''}</title></rect>`}
    wkCnt.push(n);bestWk=Math.max(bestWk,n)}
  hm+=['Пн','Ср','Пт'].map((t,k)=>`<text x="0" y="${HT+k*30+10}" font-size="10" fill="var(--mute)">${t}</text>`).join('');
  const fw=wkCnt.findIndex(n=>n>0),activeW=fw<0?0:HW-fw,avgW=activeW?Math.round(hmN/activeW*10)/10:0;
  const WL=live(W),allRecs=WL.flatMap(w=>prsOf(WL,w).map(p=>({...p,date:w.date}))).sort((a,b)=>a.date<b.date?1:-1),recs=allRecs.slice(0,6);
  const recsP=allRecs.filter(r=>r.date>=S.from&&r.date<=oEnd),dg=S.workouts?digest(W,B,M,MC,S.from,oEnd):null,bestG=dg?.all?.length?dg.all.reduce((a,x)=>x.pct>a.pct?x:a):null,tT=dayTotals(FD,td);
  const st=staleMuscles(WL,M,td),sg=suggestWorkout(WL,M,td),old=st.filter(x=>x.days!=null&&x.days>=4).slice(0,4),fresh=st.filter(x=>x.days!=null&&x.days<=1).map(x=>MNAME[x.k].toLowerCase());
  const sw=sg?.workout,tips=sw?(sw.items||[]).map(it=>{const rows=WL.flatMap(w=>(w.items||[]).filter(i=>i.ex===it.ex).map(i=>({...i,date:w.date})));const p=progression(rows);return p?{ex:it.ex,p}:null}).filter(Boolean).slice(0,3):[];
  const imb=imbalance(S.per),goals=(PR.goals||[]).map(g=>({...g,...goalProgress(WL,g)}));
  const per=oc?`${dShort(S.from)} — ${dShort(oEnd)}`:oPer===7?'7 дней':'30 дней';
  const STP=PR.steps||{},stOn=Object.entries(STP).some(([d,v])=>d>=d30&&d<=td&&v>0),stV=dN.map(d=>STP[d]).filter(v=>v>0),stAvg=stV.length?stV.reduce((x,y)=>x+y,0)/stV.length:null,stToday=STP[td]||0,st14=days14.map(d=>STP[d]||null);
  // V-05: пустой дневник — только следующий шаг, без нулевых сводок, графиков и формы целей
  const noData=!W.length&&!ACT.length;
  $('#bento').classList.toggle('k3',!foodOn);
  setHTML($('#bento'),`
  <section class="panel btoday thero bwide" id="ovtoday" aria-labelledby="ovth"><h3 id="ovth">Сегодня <span class="ovdate">${esc(new Date(td+'T12:00:00').toLocaleDateString(locale(),{weekday:'long',day:'numeric',month:'long'}))}</span></h3>
    ${foxHello((d=>d.length?d:null)(W.filter(w=>w.date===td)),!!sw||overviewProgram()!=null)}
    ${PR.sex==='f'?cycleLine(td):''}
    ${(()=>{const pg=ctxIsSport()?null:overviewProgram();return pg!=null?pg:W.some(w=>w.date===td)&&!ctxIsSport()?`<div class="ovplan ovdone"><p class="ovpt">${esc(doneToday(PR.sex))}</p><p class="note">Отдыхай и восстанавливайся — следующую тренировку подскажу завтра.</p></div>`:!W.length?`<div class="ovplan ovempty"><p class="ovpt">Начни с первой тренировки</p><p class="note">Запиши, что делала или делал сегодня, или загрузи программу тренера — дневник сам посчитает прогресс.</p><div class="qrow">${canWrite?`<button type="button" class="primary" data-qa="w">Записать первую тренировку</button>`:''}<a class="btn ghost" href="#program">Загрузить программу</a><a class="btn ghost" href="./?demo">Посмотреть пример</a></div></div>`:(sw&&!ctxIsSport()?`<div class="ovsug"><p>План: как <b>${esc(dLong(sw.date))}</b> · ${esc(gymName(sw.gym))} — ${esc((sw.items||[]).slice(0,3).map(i=>i.ex).join(', '))}${(sw.items||[]).length>3?'…':''}</p>
      ${tips.length?`<ul class="ovtips">${tips.map(t=>`<li><b>${esc(t.ex)}</b>: ${esc(fmt(t.p.w))} кг × ${t.p.r}<small> — ${esc(t.p.why)}</small></li>`).join('')}</ul>`:''}
      ${canWrite?`<div class="qrow">${liveActive()?`<button type="button" class="primary" data-qa="live">Продолжить тренировку</button>`:`<button type="button" class="primary" data-ovday="${esc(sw.id)}">Начать тренировку дня</button>`}<button type="button" class="ghost" data-ovform="${esc(sw.id)}">Записать формой</button></div>`:''}</div>`:`<div class="ovplan ovrest"><p class="ovpt">${ctxIsSport()?`Сегодня ещё нет записей: ${esc(sportOf(ctxSport()).n.toLowerCase())}`:'Сегодня тренировка не запланирована'}</p><p class="note">Можно отдохнуть или записать любую активность — самочувствие отметь ниже.</p></div>`)})()}
</section>
  <nav class="qacts bwide" aria-label="Быстрые действия">${canWrite?`${ctxIsSport()&&!liveActive()?`<button type="button" class="primary qmain" data-qa="sport"><span>Записать: ${esc(sportOf(ctxSport()).n.toLowerCase())}</span></button>`:`<button type="button" class="primary qmain" data-qa="live"><span>${liveActive()?'Продолжить тренировку':'Начать тренировку'}</span></button>`}<button type="button" data-qa="w"><span>Записать прошлую тренировку</span></button>`:''}<a href="#food"><span>Добавить еду</span></a><a href="#body"><span>Записать замер</span></a><a href="#steps"><span>Записать шаги</span></a></nav>
${ctxIsSport()?`<div class="bwide ovsport">${sportProgressHTML(W,PR,td,lastBW(),ctxSport())}</div>`:''}
${canWrite?moodTodayHTML(td,PR.sex==='f'):''}
${canWrite&&liveDrafts().length?`  <section class="panel tdraft bwide" aria-labelledby="tdh"><h3 id="tdh">Черновики тренировок</h3><ul class="tdl">${liveDrafts().map((d,i)=>`<li><span><b>${esc(d.title)}</b><small>${d.saved?esc(dShort(new Date(d.saved).toISOString().slice(0,10))):''} · отмечено подходов: ${d.n}</small></span><span class="acts"><button type="button" class="sm" data-drs="${i}">Продолжить</button><button type="button" class="ghost sm" data-drd="${i}" aria-label="Удалить черновик ${esc(d.title)}">Удалить</button></span></li>`).join('')}</ul></section>
`:''}${foodOn||P.target?`  <section class="panel tfood bwide" aria-labelledby="tfh"><h3 id="tfh">Питание сегодня</h3><p class="tfk"><b>${tT.n?kc(tT.kcal):'0'}</b>${P.target?`<span> / ${kc(P.target)}</span>`:''}</p>${P.target?`<span class="fbar" aria-hidden="true"><i style="width:${Math.min(100,Math.round((tT.kcal||0)/P.target*100))}%"></i></span>`:''}
    <dl class="tfm"><div><dt>Белки</dt><dd>${Math.round(tT.p||0)}${P.protein?`<small> / ${Math.round(P.protein)} г</small>`:'<small> г</small>'}</dd></div><div><dt>Жиры</dt><dd>${Math.round(tT.f||0)}${P.fat?`<small> / ${Math.round(P.fat)} г</small>`:'<small> г</small>'}</dd></div><div><dt>Углеводы</dt><dd>${Math.round(tT.c||0)}${P.carbs?`<small> / ${Math.round(P.carbs)} г</small>`:'<small> г</small>'}</dd></div></dl>${tT.n?'':`<a class="ks" href="#food">Добавить первый приём пищи</a>`}</section>`:''}
${noData?'':`  <div class="bhd"><h2 class="sr">Обзор</h2><div class="chips seg2 seg2-2" role="group" aria-label="Период показателей"><button type="button" class="chip" data-op="7" aria-pressed="${oPer===7}">Неделя</button><button type="button" class="chip" data-op="30" aria-pressed="${oPer===30}">Месяц</button><button type="button" class="chip" data-op="custom" aria-pressed="${oc}">Свои даты</button></div>${oc?`<span class="pbd"><input type="date" id="op_f" value="${esc(S.from)}" max="${td}" aria-label="Начало периода"><span class="pbdash" aria-hidden="true">—</span><input type="date" id="op_t" value="${esc(oEnd)}" max="${td}" aria-label="Конец периода"></span>`:''}</div>
  <section class="panel trep bwide str" aria-labelledby="trh"><h3 id="trh">${oPer===7?'Твоя неделя в цифрах':oPer===30?'Твой месяц в цифрах':`Итоги: ${per}`}</h3>
    <dl class="trk"><div><dt>Тренировки</dt><dd>${S.workouts}</dd><dd class="trs">${delta(S.workouts,S.prevWorkouts)}${sk?`<small class="trx fx-fire">Серия ${sk} ${plural(sk,'неделя','недели','недель')}</small>`:''}</dd></div><div><dt>Тоннаж</dt><dd>${esc(fmtTon(S.tonnage))}</dd><dd class="trs">${delta(S.tonnage,S.prevTonnage)}</dd></div><div><dt>Рекорды</dt><dd>${recsP.length}</dd></div><div><dt>Лучший рост</dt><dd class="${bestG&&bestG.pct>0?'up':''}">${bestG&&bestG.pct>0?esc(pctT(bestG.pct)):'—'}</dd>${bestG&&bestG.pct>0?`<dd class="trs"><small class="trx">${esc(bestG.ex)}</small></dd>`:''}</div></dl>
    ${recsP.length?`<p class="trmain"><span class="trl">Главное</span> Новый рекорд: <b>${esc(recsP[0].ex)}</b> — ${esc(prTxt(recsP[0]))}</p>`:bestG&&bestG.pct>0?`<p class="trmain"><span class="trl">Главное</span> Сильнее всего выросло: <b>${esc(bestG.ex)}</b></p>`:rDone>=rGoal&&rDone?`<p class="trmain"><span class="trl">Главное</span> Цель по тренировкам выполнена</p>`:S.workouts?'':'<p class="note">За этот период тренировок нет.</p>'}${moodWeek(S.from,oEnd)}</section>
  <div class="kpis">
  <section class="kpi panel kring" aria-labelledby="orh"><span class="kl" id="orh">${showProt||showWater?(mon?'Кольца месяца':'Кольца недели'):(mon?'Цель на месяц':'Цель на неделю')}</span>
    <div class="rings"><svg viewBox="0 0 120 120" role="img" aria-label="Тренировки ${rDone} из ${rGoal}${showProt?`, белок ${protDays} из ${rN} дней`:''}${showWater?`, вода ${waterDays} из ${rN} дней`:''}">${ring(rDone/rGoal,'r1',52)}${showProt?ring(protDays/rN,'r2',40):''}${showWater?ring(waterDays/rN,'r3',showProt?28:40):''}</svg>
    <ul class="rleg"><li><i class="r1"></i><span>Тренировки</span><b>${rDone} / ${rGoal}</b></li>${showProt?`<li><i class="r2"></i><span>Белок</span><b>${protDays} / ${rN}</b></li>`:''}${showWater?`<li><i class="r3"></i><span>Вода</span><b>${waterDays} / ${rN}</b></li>`:''}</ul></div>
    <a class="ks" href="#profile">${goal} ${plural(goal,'тренировка','тренировки','тренировок')} в неделю · изменить</a></section>
${foodOn?`  <section class="kpi panel" aria-label="Калории"><span class="kl">Калории в день</span><b class="kv">${F.logged?kc(F.avg):'—'}</b>${F.logged&&Fp.logged?delta(F.avg,Fp.avg):''}<span class="ks">${P.target?`норма ${kc(P.target)}`:'задай цель в «Питании»'}</span>${spark(kcal14,'s2')}</section>`:''}
  <section class="kpi panel" aria-label="Вес"><span class="kl">Вес</span><b class="kv">${lastW?esc(fmt(lastW.w)):'—'}<small> кг</small></b>${wc?`<span class="kd ${wc.kg<0?'up':wc.kg>0?'down':'flat'}">${wc.kg>0?'↑':wc.kg<0?'↓':'→'} ${esc(fmt(Math.abs(Math.round(wc.kg*10)/10)))} кг</span>`:''}${spark(bw.slice(-10).map(m=>m.w),'s3')}</section>
${stOn?`  <section class="kpi panel" aria-label="Шаги"><span class="kl">Шаги в день</span><b class="kv">${stAvg?esc(Math.round(stAvg).toLocaleString('ru-RU')):'—'}</b><span class="ks">цель ${esc(stepGoal(PR).toLocaleString('ru-RU'))}${stToday?` · сегодня ${esc(stToday.toLocaleString('ru-RU'))}`:''}</span>${spark(st14,'s2')}</section>`:''}
  </div>






  <section class="panel brecs bwide str" aria-labelledby="oph"><h3 id="oph">Рекорды</h3>${recs.length?`<ol class="recl">${recs.map(r=>`<li><span class="rd">${esc(dShort(r.date))}</span><span class="rn">${esc(r.ex)}</span><b>${esc(prTxt(r))}</b></li>`).join('')}</ol>`:'<p class="empty">Рекордов пока нет — всё впереди</p>'}</section>

  <section class="panel bgoals ovgoals bwide str" aria-labelledby="ogh"><h3 id="ogh">Цели по упражнениям</h3>${goals.length?`<ul class="gll">${goals.map(g=>{const p=Math.round(g.pct*100);return `<li class="gl${g.done?' done':''}"><p class="gt"><b>${esc(g.ex)}</b><span><span class="sr"> — </span>${esc(fmt(g.w))} кг × ${esc(g.r)}</span></p><span class="gp" title="по расчётной силе">${g.done?'✓':p+'%'}</span><span class="fbar" aria-hidden="true"><i style="width:${Math.min(100,p)}%"></i></span><span class="ga">${canWrite?`<button type="button" class="ghost ic" data-ged="${esc(g.id)}" aria-label="Изменить цель ${esc(g.ex)}">✎</button>`:''}<button type="button" class="ghost ic" data-gdel="${esc(g.id)}" aria-label="Удалить цель ${esc(g.ex)}">✕</button></span></li>`}).join('')}</ul><p class="note gnote">% — сколько пройдено до цели по расчётной силе (≈1ПМ).</p>`:'<p class="note">Например, «Ягодичный мост 80 кг × 8».</p>'}
    ${canWrite?`<details class="ovgadd" id="ovgadd"${goals.length?'':' open'}><summary>+ Добавить цель</summary><form class="ovgf" id="ovgf"><select id="og_ex" aria-label="Упражнение">${exNames().map(e=>`<option>${esc(e)}</option>`).join('')}</select><input id="og_w" inputmode="decimal" placeholder="кг" aria-label="Целевой вес, кг"><input id="og_r" inputmode="numeric" placeholder="повт." aria-label="Повторов"><button type="submit" class="sm">Добавить</button></form></details>`:''}</section>
`}`);
  // главная кнопка уже есть в «Что сегодня» — не дублируем её в быстрых действиях
  if($('#ovtoday .qrow .primary,#ovtoday [data-pgstart]'))$('#bento .qacts [data-qa="live"]')?.remove();
  setHTML($('#mhint'),`<section class="panel mtodo str" aria-label="Что подтянуть">
    ${old.length?`<p class="ovl">Давно не было нагрузки</p><ul class="ovstale">${old.map(x=>`<li><span>${esc(MNAME[x.k])}</span><b>${x.days} ${plural(x.days,'день','дня','дней')}</b></li>`).join('')}</ul>`:'<p class="ovl">Все мышцы получали нагрузку в последние 3 дня.</p>'}
    ${fresh.length?`<p class="note">Восстанавливаются: ${esc(fresh.join(', '))}.</p>`:''}
    ${imb.length?`<div class="ovbal"><p class="ovl">Баланс за ${per}</p>${imb.map(t=>`<p class="ovimb">⚖ ${esc(t)}.</p>`).join('')}${S.missed.length&&S.missed.length<MUSCLES.length?`<p class="note">Без нагрузки: ${esc(S.missed.map(k=>MNAME[k].toLowerCase()).join(', '))}.</p>`:''}</div>`:''}</section>`);
  setHTML($('#jheat'),`<section class="panel bheat jheat" aria-labelledby="ohh"><h3 id="ohh">Регулярность</h3><p class="note">${hmN} ${plural(hmN,'тренировка','тренировки','тренировок')} за год</p><p class="hmleg" aria-label="Цвет клетки — тоннаж за день: светлее — меньше, темнее — больше"><span>меньше</span>${[.15,.4,.7,1].map(v=>`<i style="--v:${v}"></i>`).join('')}<span>больше</span></p>
    <div class="hmrow"><div class="hmwrap" tabindex="0" role="group" aria-label="Календарь тренировок, листается вбок"><svg class="hm" viewBox="0 0 ${HL+HW*15} ${HT+7*15}" role="img" aria-label="Календарь тренировок за год: ${hmN} тренировочных дней">${hm}</svg></div>
    <dl class="hmst"><div><dt>В среднем</dt><dd>${esc(fmt(avgW))}<small> в неделю</small></dd></div><div><dt>Лучшая неделя</dt><dd>${bestWk}<small> ${plural(bestWk,'тренировка','тренировки','тренировок')}</small></dd></div><div><dt>Серия</dt><dd>${sk}<small> ${plural(sk,'неделя','недели','недель')} с целью</small></dd></div></dl></div></section>`);
  {const hw=document.querySelector('#jheat .hmwrap');if(hw)requestAnimationFrame(()=>{hw.scrollLeft=hw.scrollWidth})}
}
/* Сводка по запросу: за период из фильтра журнала (по умолчанию — последние 4 недели) */
const pctS=p=>`${p>=0?'+':'−'}${Math.round(Math.abs(p)*100)} %`;
let jSum=null;
function sumRange(){const to=$('#jt').value||today(),from=$('#jf').value||addDays(to,-27);return from<=to?[from,to]:[to,from]}
function sumHTML(d){const per=`${dShort(d.from)} — ${dShort(d.to)}`,setT=x=>x.w>0?`${fmt(x.w)} кг × ${x.r}`:repT(x.r,x.ex);
  if(!d.workouts)return `<section class="panel jres" aria-labelledby="jsh"><div class="jresh"><div><p class="ovpk">Сводка за период</p><h3 id="jsh">${esc(per)}</h3></div><button type="button" class="ghost sm" data-jsumx aria-label="Закрыть сводку">✕</button></div><p class="note">За эти даты тренировок нет.</p></section>`;
  return `<section class="panel jres" aria-labelledby="jsh"><div class="jresh"><div><p class="ovpk">Сводка за период</p><h3 id="jsh">${esc(per)}</h3></div>
    <span class="acts"><button type="button" class="ghost sm" data-jsumpdf>⬇ PDF</button><button type="button" class="ghost sm" data-jsumx aria-label="Закрыть сводку">✕</button></span></div>
    <dl class="jresk"><div><dt>Тренировок</dt><dd>${d.workouts}</dd></div><div><dt>Тоннаж</dt><dd>${esc(fmtTon(d.tonnage))}</dd></div>
      <div><dt>Сила в среднем</dt><dd class="${d.avgPct>0?'up':d.avgPct<0?'down':''}">${d.avgPct!=null?pctS(d.avgPct):'—'}${d.avgN?`<small> ${d.avgN} из ${d.avgOf} упр.</small>`:''}</dd></div>
      ${d.weight?`<div><dt>Вес</dt><dd>${esc(fmt(d.weight.from))} → ${esc(fmt(d.weight.to))}<small> кг</small></dd></div>`:''}</dl>
    ${d.all.length?`<details class="jresd" open><summary>Рост по упражнениям (${d.all.length})</summary><ul class="jresl">${d.all.map(x=>`<li><span>${esc(x.ex)}<small class="pgsub">${esc(setT(x.first))} → ${esc(setT(x.last))}</small></span><b class="${x.pct>0?'up':x.pct<0?'down':''}">${pctS(x.pct)}</b></li>`).join('')}</ul><p class="note">${esc('Сила — по расчётному максимуму (≈1ПМ, формула Бжицки): вес и повторы приводятся к одному числу, поэтому 4 × 60 кг и 12 × 45 кг сравнимы. Было — лучший подход первых тренировок периода, стало — последних.')}</p></details>`:'<p class="note">Чтобы увидеть рост, упражнение должно встретиться в периоде хотя бы дважды.</p>'}
  </section>`}
function sumPDF(d){const setT=x=>x.w>0?`${fmt(x.w)} кг × ${x.r}`:repT(x.r,x.ex);
  printReport({title:'Сводка за период',sub:`${dLong(d.from)} — ${dLong(d.to)}`,lang:document.documentElement.lang||'ru',dateTxt:dLong(today()),
    kpis:[['Тренировок',String(d.workouts),''],['Тоннаж',fmtTon(d.tonnage),''],['Сила в среднем',d.avgPct!=null?pctS(d.avgPct):'—',d.avgN?`по ≈1ПМ, ${d.avgN} из ${d.avgOf} сопоставимы`:'по ≈1ПМ',d.avgPct>0?'up':d.avgPct<0?'down':''],...(d.weight?[['Вес',`${fmt(d.weight.from)} → ${fmt(d.weight.to)} кг`,'']]:[])],
    tables:d.all.length?[{h:'По упражнениям',cols:[['Упражнение'],['Было','n'],['Стало','n'],['Сила','n']],rows:d.all.map(x=>[esc(x.ex),esc(setT(x.first)),esc(setT(x.last)),`<span class="${x.pct>=0?'up':'down'}">${pctS(x.pct)}</span>`])}]:[],
    notes:'Сила — по расчётному максимуму (≈1ПМ, формула Бжицки): вес и повторы приводятся к одному числу, поэтому 4 × 60 кг и 12 × 45 кг сравнимы. Было — лучший подход первых тренировок периода, стало — последних.'})}
function showSum(){const [from,to]=sumRange();jSum=digest(W,B,M,MC,from,to);setHTML($('#jsumout'),sumHTML(jSum));$('#jsumout').scrollIntoView({behavior:RM()?'auto':'smooth',block:'nearest'})}
$('#jsum').onclick=showSum;
$('#jsumout').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-jsumpdf')&&jSum)sumPDF(jSum);else if(b.hasAttribute('data-jsumx')){jSum=null;setHTML($('#jsumout'),'');$('#jsum').focus()}});
const weekStartLocal=iso=>{const d=new Date(iso+'T00:00:00Z'),wd=(d.getUTCDay()+6)%7;d.setUTCDate(d.getUTCDate()-wd);return d.toISOString().slice(0,10)};
$('#bento').addEventListener('change',e=>{if(e.target.id==='op_f'||e.target.id==='op_t'){opF=$('#op_f').value;opT=$('#op_t').value;renderOverview()}});
$('#bento').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.op){oPer=b.dataset.op==='custom'?'custom':+b.dataset.op;renderOverview()}
  else if(b.dataset.ovday)liveToday(b.dataset.ovday);
  else if(b.dataset.ovform)startToday(b.dataset.ovform);
  else if(b.dataset.qa==='w')pickSport('past');
  else if(b.dataset.qa==='live')pickSport('start');
  else if(b.dataset.qa==='sport')newAct(ctxSport());
  else if(b.dataset.drs!=null)resumeDraft(+b.dataset.drs);
  else if(b.dataset.drd!=null){const x=dropDraft(+b.dataset.drd);flash('Черновик удалён',x?{label:'Вернуть',fn:()=>restoreDraft(x)}:undefined)}
  else if(b.dataset.wg){change({t:'prof',p:{wgoal:Math.max(1,Math.min(7,(+PR.wgoal||3)+ +b.dataset.wg))}})}
  else if(b.dataset.ged){const g=(PR.goals||[]).find(x=>x.id===b.dataset.ged);if(!g)return;gEdit=g.id;$('#ovgadd').open=true;$('#og_ex').value=g.ex;$('#og_w').value=fmt(g.w);$('#og_r').value=g.r;$('#og_w').focus();flash('Измени цель и нажми «Добавить»')}
  else if(b.dataset.gdel){change({t:'prof',p:{goals:(PR.goals||[]).filter(g=>g.id!==b.dataset.gdel)}})}});
$('#bento').addEventListener('submit',e=>{if(e.target.id!=='ovgf')return;e.preventDefault();const w=num($('#og_w').value),r=Math.round(num($('#og_r').value)||1);
  if(!(w>0)){flash('Укажи целевой вес');$('#og_w').focus();return}
  const ng={id:gEdit||'g-'+Date.now().toString(36),ex:$('#og_ex').value,w,r},had=gEdit&&(PR.goals||[]).some(g=>g.id===gEdit);gEdit=null;
  change({t:'prof',p:{goals:had?PR.goals.map(g=>g.id===ng.id?ng:g):[...(PR.goals||[]),ng]}});flash(had?'Цель изменена':'Цель добавлена')});
let gEdit=null;
/* «Тренировка дня»: форма заполнена по подходящей прошлой тренировке с прогрессией — остаётся проверить и сохранить */
function jumpWorkout(wid){
  const go=()=>{let el=$(`#wk [data-id="${CSS.escape(wid)}"]`);
    if(!el&&!jAll){jAll=true;render();el=$(`#wk [data-id="${CSS.escape(wid)}"]`)}
    if(!el&&gymF!=='Все'){gymF='Все';render();el=$(`#wk [data-id="${CSS.escape(wid)}"]`)}
    if(!el)return;el.scrollIntoView({block:'center',behavior:RM()?'auto':'smooth'});el.classList.remove('hl');void el.offsetWidth;el.classList.add('hl');
    el.setAttribute('tabindex','-1');el.focus({preventScroll:true})};
  if(location.hash!=='#journal'){location.hash='journal';setTimeout(go,60)}else go()}
function liveToday(wid){const src=W.find(w=>w.id===wid);if(!src)return;startLive((src.items||[]).map(it=>({...it})),{gym:src.gym})}
function startToday(wid){const src=W.find(w=>w.id===wid);if(!src)return;
  const items=(src.items||[]).map(it=>{const rows=live(W).flatMap(w=>(w.items||[]).filter(i=>i.ex===it.ex).map(i=>({...i,date:w.date})));const p=progression(rows);
    const last=rows.sort((a,b)=>a.date<b.date?-1:1).pop()||it;return p?{...last,w:p.w,r:p.r}:{...last}});
  openEd({...src,items},true);
  $('#qmsg').textContent=`Тренировка дня: упражнения как ${dLong(src.date)}, веса и повторы — с учётом прогрессии. Проверь и нажми «Сохранить».`;
  $('#dt').textContent='Тренировка дня'}


/* ---------- фото прогресса (только на устройстве) ---------- */
let phPose='front',phSel=[],phURLs=[];
$('#ph_pose').innerHTML=POSES.map(([k,n])=>`<button type="button" data-php="${k}" aria-pressed="${k==='front'}">${n}</button>`).join('');
$('#ph_filter').innerHTML=POSES.map(([k,n])=>`<button type="button" class="chip" data-phf="${k}" aria-pressed="${k==='front'}">${n}</button>`).join('');
$('#ph_d').value=today();
const near=(date,k)=>{const L=B.filter(m=>m[k]!=null).sort((a,b)=>Math.abs(Date.parse(a.date)-Date.parse(date))-Math.abs(Date.parse(b.date)-Date.parse(date)));return L[0]&&Math.abs(Date.parse(L[0].date)-Date.parse(date))<=10*864e5?L[0]:null};
async function renderPhotos(){
  if(!photosOK()){$('#ph_list').innerHTML='<p class="empty">Этот браузер не умеет хранить фото.</p>';return}
  for(const b of $('#ph_filter').children)b.setAttribute('aria-pressed',b.dataset.phf===phPose);
  const all=await listPhotos(),L=all.filter(p=>p.pose===phPose);$('#ph_filter').hidden=!all.length;
  phURLs.forEach(u=>URL.revokeObjectURL(u));phURLs=[];
  phSel=phSel.filter(id=>L.some(p=>p.id===id));
  $('#ph_hint').textContent=L.length>1?'Выбери два фото, чтобы сравнить.':L.length?'Добавь ещё одно фото в этом ракурсе, чтобы сравнивать.':'';
  $('#ph_list').innerHTML=L.length?L.map(p=>{const u=URL.createObjectURL(p.blob);phURLs.push(u);const on=phSel.includes(p.id);
    return `<figure class="phc${on?' on':''}"><button type="button" class="phpick" data-phs="${p.id}" aria-pressed="${on}" aria-label="Выбрать фото от ${esc(dLong(p.date))} для сравнения"><img src="${u}" alt="Фото от ${esc(dLong(p.date))}" loading="lazy" width="${p.w}" height="${p.h}"></button><figcaption>${esc(dLong(p.date))}<button type="button" class="ghost sm" data-phdel="${p.id}" aria-label="Удалить фото от ${esc(dLong(p.date))}">✕</button></figcaption></figure>`}).join(''):'<p class="empty">Фото пока нет</p>';
  const cmp=$('#ph_cmp');
  if(phSel.length===2){const [a,b]=phSel.map(id=>L.find(p=>p.id===id)).sort((x,y)=>x.date<y.date?-1:1),ua=URL.createObjectURL(a.blob),ub=URL.createObjectURL(b.blob);phURLs.push(ua,ub);
    const diff=k=>{const x=near(a.date,k),y=near(b.date,k);return x&&y&&x.date!==y.date?y[k]-x[k]:null},dw=diff('w'),dwa=diff('waist'),dh=diff('hips');
    const ch=[[dw,'вес','кг'],[dwa,'талия','см'],[dh,'бёдра','см']].filter(x=>x[0]!=null).map(([v,n,u])=>`${n} ${v>0?'+':v<0?'−':''}${fmt(Math.abs(Math.round(v*10)/10))} ${u}`);
    cmp.hidden=false;cmp.innerHTML=`<h4>${esc(dLong(a.date))} → ${esc(dLong(b.date))} · ${daysBetweenUI(a.date,b.date)} ${plural(daysBetweenUI(a.date,b.date),'день','дня','дней')}</h4>
      <div class="phslide" style="--x:50%;aspect-ratio:${b.w}/${b.h}"><img src="${ua}" alt="До: ${esc(dLong(a.date))}"><img class="phtop" src="${ub}" alt="После: ${esc(dLong(b.date))}"><span class="phline" aria-hidden="true"></span></div>
      <label class="phrange"><span class="sr">Граница между фото</span><input type="range" min="0" max="100" value="50" id="ph_rng"></label>
      <p class="note">${ch.length?`По замерам рядом с этими датами: ${esc(ch.join(', '))}.`:'Замеров рядом с этими датами нет — добавь их на этой вкладке, чтобы видеть изменения в цифрах.'}</p>`}
  else{cmp.hidden=true;cmp.innerHTML=''}
}
const daysBetweenUI=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/864e5);
$('#ph_pose').addEventListener('click',e=>{const b=e.target.closest('[data-php]');if(!b)return;for(const x of b.parentElement.children)x.setAttribute('aria-pressed',x===b)});
$('#ph_filter').addEventListener('click',e=>{const b=e.target.closest('[data-phf]');if(!b)return;phPose=b.dataset.phf;phSel=[];renderPhotos()});
$('#ph_list').addEventListener('click',async e=>{const s=e.target.closest('[data-phs]'),d=e.target.closest('[data-phdel]');
  if(s){const id=s.dataset.phs;phSel=phSel.includes(id)?phSel.filter(x=>x!==id):[...phSel,id].slice(-2);renderPhotos()}
  else if(d){await deletePhoto(d.dataset.phdel);flash('Фото удалено');renderPhotos()}});
$('#ph_cmp').addEventListener('input',e=>{if(e.target.id==='ph_rng')e.target.closest('.phcmp').querySelector('.phslide').style.setProperty('--x',e.target.value+'%')});
$('#phform').addEventListener('submit',async e=>{e.preventDefault();const f=$('#ph_f').files[0],date=$('#ph_d').value,pose=document.querySelector('[data-php][aria-pressed=true]').dataset.php;
  $('#ph_err').textContent='';if(!f){$('#ph_err').textContent='Выбери фото';return}if(!date){$('#ph_err').textContent='Укажи дату';return}
  try{await addPhoto(f,date,pose);$('#ph_f').value='';phPose=pose;flash('Фото сохранено на этом устройстве');renderPhotos()}
  catch(err){$('#ph_err').textContent='Не получилось сохранить фото — возможно, в браузере закончилось место.'}});

/* камера с подсказкой позы: прошлое фото того же ракурса полупрозрачно поверх видео, таймер, вибрация */
{let stream=null,facing='user',gURL='',cdT=0;
 const stopCam=()=>{clearInterval(cdT);$('#cam_cd').textContent='';stream&&stream.getTracks().forEach(t=>t.stop());stream=null;if(gURL){URL.revokeObjectURL(gURL);gURL=''}};
 const startCam=async()=>{stopCam();try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:facing,width:{ideal:1440},height:{ideal:1920}},audio:false});$('#cam_v').srcObject=stream;await $('#cam_v').play()}catch(e){closeOv($('#camv'));$('#ph_err').textContent='Нет доступа к камере — разреши её в настройках браузера или выбери файл.'}};
 const pose=()=>document.querySelector('[data-php][aria-pressed=true]').dataset.php;
 const snap=async()=>{const v=$('#cam_v');if(!v.videoWidth)return;const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;const x=c.getContext('2d');if(facing==='user'){x.translate(c.width,0);x.scale(-1,1)}x.drawImage(v,0,0);
   const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.9));try{navigator.vibrate&&navigator.vibrate(80)}catch(e){}
   const date=$('#ph_d').value||today(),p=pose();closeOv($('#camv'));
   try{await addPhoto(blob,date,p);phPose=p;flash('Фото сохранено на этом устройстве');renderPhotos()}catch(err){$('#ph_err').textContent='Не получилось сохранить фото — возможно, в браузере закончилось место.'}};
 if(navigator.mediaDevices?.getUserMedia&&photosOK()){$('#ph_cam').hidden=false;
  $('#ph_cam').onclick=async()=>{$('#ph_err').textContent='';const L=(await listPhotos()).filter(x=>x.pose===pose()),last=L[L.length-1];
    const g=$('#cam_g');if(last){gURL=URL.createObjectURL(last.blob);g.src=gURL;g.hidden=false;$('#cam_n').textContent=`Подсказка — фото от ${dLong(last.date)}. Совмести силуэт: тот же свет, то же расстояние.`}else{g.hidden=true;$('#cam_n').textContent='Это первое фото в этом ракурсе: встань ровно, руки вдоль тела. Сетка поможет держать камеру прямо.'}
    g.style.opacity=$('#cam_op').value/100;$('#camv').classList.toggle('mirror',facing==='user');openOv($('#camv'));startCam()};
  $('#cam_op').addEventListener('input',e=>{$('#cam_g').style.opacity=e.target.value/100});
  $('#cam_flip').onclick=()=>{facing=facing==='user'?'environment':'user';$('#camv').classList.toggle('mirror',facing==='user');startCam()};
  $('#cam_now').onclick=snap;
  $('#cam_go').onclick=()=>{clearInterval(cdT);let n=5;$('#cam_cd').textContent=n;cdT=setInterval(()=>{n--;if(n>0){$('#cam_cd').textContent=n;try{navigator.vibrate&&navigator.vibrate(30)}catch(e){}}else{clearInterval(cdT);$('#cam_cd').textContent='';snap()}},1000)};
  new MutationObserver(()=>{if(!$('#camv').classList.contains('on'))stopCam()}).observe($('#camv'),{attributes:true,attributeFilter:['class']})}}

/* ---------- правка одной записи упражнения (без всей тренировки) ---------- */
let ieRef=null;
function openIE(wid,ii,ex){const w=W.find(x=>x.id===wid);if(!w)return;
  // индекс мог сдвинуться, если тренировку меняли — ищем запись по названию
  if((w.items||[])[ii]?.ex!==ex)ii=(w.items||[]).findIndex(i=>i.ex===ex);if(ii<0)return;
  const it=w.items[ii];ieRef={wid,ii};
  $('#ievt').textContent=it.ex;$('#iesub').textContent=`${dLong(w.date)} · ${gymName(w.gym)}`;
  $('#ie_w').value=it.w!=null?fmt(it.w):'';$('#ie_s').value=it.s??'';$('#ie_r').value=it.r??'';$('#ie_l').value=it.l||'';$('#ie_n').value=[it.v,it.n].filter(Boolean).join(' · ');
  const wt=wtOf(it);$('#ie_wt').innerHTML=wtSeg(it.ex,wt,'data-iwt');$('#ie_wt').dataset.lw=wt==='total'?'':wt;{const n=ndOf(it);$('#ie_ndf').hidden=wt!=='arm';for(const x of $('#ie_nd').children)x.setAttribute('aria-pressed',+x.dataset.ind===n)}
  $('#ie_err').textContent='';openOv($('#iev'));(mob.matches?$('#ievt'):$('#ie_w')).focus({preventScroll:true})}
$('#ie_wt').addEventListener('click',e=>{const b=e.target.closest('[data-iwt]');if(!b)return;for(const x of b.parentElement.children)x.setAttribute('aria-pressed',x===b);$('#ie_ndf').hidden=b.dataset.iwt==='total'||(limbOf(ieRef&&W.find(w=>w.id===ieRef.wid)?.items?.[ieRef.ii]?.ex||'')||$('#ie_wt').dataset.lw||'arm')!=='arm'});
$('#ie_nd').addEventListener('click',e=>{const b=e.target.closest('[data-ind]');if(!b)return;for(const x of b.parentElement.children)x.setAttribute('aria-pressed',x===b)});
$('#ie_cancel').onclick=()=>closeOv($('#iev'));
$('#ie_all').onclick=()=>{const w=W.find(x=>x.id===ieRef?.wid);closeOv($('#iev'));if(w)setTimeout(()=>openEd(w,false),RM()?0:240)};
$('#ie_del').onclick=()=>{const w=W.find(x=>x.id===ieRef.wid);if(!w)return;const it=w.items[ieRef.ii];
  const items=w.items.filter((_,i)=>i!==ieRef.ii);
  change(items.length?{t:'up',w:{...w,items}}:{t:'del',id:w.id});closeOv($('#iev'));
  flash(`«${it.ex}» от ${dShort(w.date)} удалено`,{label: 'Вернуть',fn:()=>change({t:'up',w})})};
$('#ieform').addEventListener('submit',e=>{e.preventDefault();const w=W.find(x=>x.id===ieRef?.wid);if(!w)return;
  const s=num($('#ie_s').value),r=num($('#ie_r').value),wv=num($('#ie_w').value);
  if(!s||!r){$('#ie_err').textContent=`Укажи ${!s&&!r?'подходы и повторы':!s?'подходы':'повторы'}`;(!s?$('#ie_s'):$('#ie_r')).focus();return}
  if(wv!=null&&(wv<0||wv>500)){$('#ie_err').textContent='Проверь вес';$('#ie_w').focus();return}
  const it=w.items[ieRef.ii],items=[...w.items];
  items[ieRef.ii]={...it,s:Math.round(s),r:Math.round(r),w:wv,wt:$('#ie_wt [aria-pressed=true]').dataset.iwt==='total'?'total':limbOf(it.ex)||$('#ie_wt').dataset.lw||'arm',l:$('#ie_l').value.trim(),v:'',n:$('#ie_n').value.trim()};{const x=items[ieRef.ii],nb=$('#ie_nd [aria-pressed=true]');if(x.wt==='arm'&&nb&&!$('#ie_ndf').hidden){x.nd=nb.dataset.ind==='2'?2:1}else delete x.nd}
  change({t:'up',w:{...w,items}});closeOv($('#iev'));flash('Запись обновлена')});

/* ---------- техника упражнения: памятка, YouTube, своё видео на устройстве ---------- */
let tqEx=null,tqURL=null;
async function renderTQVideo(){const box=$('#tqvideo');if(tqURL){URL.revokeObjectURL(tqURL);tqURL=null}
  let v=null;try{v=await getVideo(tqEx)}catch(e){}
  if(v){tqURL=URL.createObjectURL(v.blob);box.innerHTML=`<video src="${tqURL}" controls playsinline preload="metadata" aria-label="Моё видео техники: ${esc(tqEx)}"></video><div class="tqva"><span class="note">Добавлено ${esc(dLong(v.date.slice(0,10)))} · ${Math.round(v.size/1048576)} МБ</span><button type="button" class="ghost sm" id="tq_del">Удалить видео</button></div>`;$('#tq_lbl').firstChild.textContent='Заменить видео'}
  else{box.innerHTML='';$('#tq_lbl').firstChild.textContent='Добавить видео'}}
// памятки техники (~65 КБ) грузятся при первом открытии
async function openTQ(ex){tqEx=ex;const {techniqueOf,youtubeUrl,illOf}=await import('./technique.js');if(tqEx!==ex)return;const t=techniqueOf(ex),p=profileOf(ex,M),c=catalogOf(ex),ill=illOf(ex,c?.n);
  $('#tqvt').textContent=ex;
  {const f=$('#tqill');f.hidden=!ill;if(ill){f.querySelector('a').href=ill;const im=f.querySelector('img');im.src=ill;im.alt=`${ex}: исходное и конечное положение, работающие мышцы и ключевые подсказки`}}
  $('#tqbody').innerHTML=p?bodyMap(Object.fromEntries(Object.entries(p.m).map(([k,v])=>[k,v/100])),new Set(),`Работающие мышцы: ${Object.entries(p.m).map(([k,v])=>`${MNAME[k]} ${v}%`).join(', ')}`):'';
  $('#tqinfo').innerHTML=`${c?`<p class="note">${esc(EQ[c.eq])}${c.uni?' · на одну сторону':''}${c.wt==='arm'?' · вес на руку':c.wt==='leg'?' · вес на ногу':''}</p>`:''}
    ${p?`<dl class="lroles">${musRoles(p.m).map(([t,L])=>`<div><dt>${t}:</dt><dd>${L.map(([k])=>esc(MNAME[k]||k)).join(', ')}</dd></div>`).join('')}</dl>`:''}
    ${t?`<h3>Как делать</h3><ol class="tqc">${t.cues.map(x=>`<li>${esc(x)}</li>`).join('')}</ol><h3>Частые ошибки</h3><ul class="tqm">${t.mistakes.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:'<p class="note">Для этого упражнения памятки пока нет — посмотри технику на YouTube.</p>'}`;
  $('#tqyt').href=youtubeUrl(ex);$('#tq_err').textContent='';renderTQVideo();openOv($('#tqv'));$('#tqvt').focus({preventScroll:true})}
$('#tq_lbl').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('#tq_f').click()}});
$('#tq_f').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
  if(!/^video\//.test(f.type)){$('#tq_err').textContent='Это не видео';return}
  if(f.size>300*1048576){$('#tq_err').textContent='Видео больше 300 МБ — обрежь его или сними короче';return}
  try{await saveVideo(tqEx,f);flash('Видео сохранено на этом устройстве');renderTQVideo()}catch(err){$('#tq_err').textContent='Не получилось сохранить — возможно, в браузере закончилось место.'}});
$('#tqvideo').addEventListener('click',async e=>{if(e.target.id==='tq_del'){await deleteVideo(tqEx);flash('Видео удалено');renderTQVideo()}});

/* ---------- шаблоны тренировок ---------- */
function renderTemplates(){const L=PR.templates||[];
  setHTML($('#tpls'),L.length?`<span class="tplh">Шаблоны:</span>${L.map(t=>`<span class="tpl"><button type="button" class="chip" data-tgo="${esc(t.id)}" title="Начать по шаблону">▶ ${esc(t.name)}</button>${canWrite?`<button type="button" class="ghost sm tplx" data-tdel="${esc(t.id)}" aria-label="Удалить шаблон ${esc(t.name)}">✕</button>`:''}</span>`).join('')}`:'')}


// запуск — после всех объявлений
// офлайн-режим: сервис-воркер есть только в собранном сайте (scripts/build.js)
// D-08: новая версия включается только когда ни в одной вкладке нет незавершённой работы:
// идущей тренировки (силовой или любой другой), открытой формы записи (черновик), введённого и не сохранённого
// текста. Пока работа идёт — плашка «Новая версия загружена», после — кнопка «Обновить» (или само, когда вкладка скрыта).
const READONLY_OV=new Set(['helpv','tqv','rcv']);
const busyHere=()=>liveActive()||[...document.querySelectorAll('.ov.on')].some(o=>!READONLY_OV.has(o.id))||!!document.querySelector('main input:focus,main textarea:focus');
const bc=typeof BroadcastChannel!=='undefined'?new BroadcastChannel('strebivo-'+(document.documentElement.dataset.channel||'stable')):null;
if(bc)bc.onmessage=e=>{if(e.data==='busy?'&&busyHere())bc.postMessage('busy')};
const busyAll=()=>new Promise(res=>{if(busyHere())return res(true);if(!bc)return res(false);let b=false;const h=e=>{if(e.data==='busy')b=true};bc.addEventListener('message',h);bc.postMessage('busy?');setTimeout(()=>{bc.removeEventListener('message',h);res(b)},300)});
if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('../sw.js',{scope:'../'}).then(reg=>{if(!reg)return;
  let bar=null,asked=false;
  const show=busy=>{if(!bar){bar=document.createElement('div');bar.className='updbar';bar.setAttribute('role','status');document.body.appendChild(bar)}
    bar.innerHTML=busy?'Новая версия загружена — включится, когда закончишь запись.':'Новая версия готова. <button type="button" class="sm" data-upd>Обновить</button>';
    bar.querySelector('[data-upd]')?.addEventListener('click',()=>apply(true))};
  const apply=async reload=>{if(!reg.waiting)return;if(await busyAll()){show(true);return}asked=reload;reg.waiting.postMessage('skip')};
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(asked)location.reload()});
  const check=async()=>{if(!reg.waiting)return;const b=await busyAll();if(!b&&document.visibilityState==='hidden')return apply(false);show(b)};
  check();
  reg.addEventListener('updatefound',()=>{const n=reg.installing;n&&n.addEventListener('statechange',()=>{if(n.state==='installed')check()})});
  document.addEventListener('visibilitychange',check);
  setInterval(check,60000)}).catch(()=>{});
// Номер версии и сборки — в профиле и справке (есть только в собранном сайте)
fetch('../version.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(j=>{if(!j||!/^[\w.-]+$/.test(j.version+j.build))return;const t=`Версия ${j.version} · сборка ${j.build}${/^[0-9a-f]{7}$/.test(j.commit||'')?' · '+j.commit:''}`;for(const el of document.querySelectorAll('.appver')){el.textContent=t;el.hidden=false}}).catch(()=>{});
/* ---------- программа, цикл, БАДы, здоровье ---------- */
const ctx={openHelp:id=>openHelp(id),startLive:(i,m)=>startLive(i,m),W:()=>W,WC:()=>live(W),B:()=>B,PR:()=>PR,afterProfile:()=>showTab(),change,flash,openEd,openOv,closeOv,setHTML,today,exNames,canWrite:()=>canWrite,gyms:()=>gymNames(),onLocal:()=>{renderOverview();renderLibrary();renderProgram();const g=W.length&&groups(W).find(x=>x.key===sel);if(g){$('#detail')._h=null;renderDetail(g)}}};
initProgram(ctx);initHelp(ctx);initLive({...ctx,names:()=>qNames(),ton:wTon,hasTech:ex=>!!(catalogOf(ex)||profileOf(ex,M)),openTech:ex=>openTQ(ex),mcName:id=>{const m=MC.find(x=>x.id===id);return m?[m.brand&&m.brand!=='Другая'?m.brand:'',m.model].filter(Boolean).join(' ')||'свой тренажёр':''},progDone:(pr,w)=>progDone(pr,w)});initRecipes({...ctx,fDay:()=>fDay,left:()=>{const P=nutPlan();return P.target?Math.round(P.target-dayTotals(FD,fDay).kcal):null},myFoods:myFoods0,addFood:e=>{openFD(null);$('#fd_q').value=e.name;$('#fd_g').value=fmt(e.g);$('#fd_k').value=fmt(e.k100);$('#fd_p').value=fmt(e.p100);$('#fd_f').value=fmt(e.f100);$('#fd_c').value=fmt(e.c100);fdTot()}});initPicks();initWellness(ctx);initDiary(ctx);initOnboard(ctx);initProfile(ctx);initActivity(ctx);renderActivity(lastBW());
{const ls_=$('#langsel');ls_.innerHTML=LANGS.map(([k,n])=>`<option value="${k}"${k===getLang()?' selected':''}>${n}</option>`).join('');ls_.onchange=()=>{setLang(ls_.value);try{mnp.hidePopover?.()}catch(e){}}}
showTab();
/* ---------- отказ от ответственности: один раз ---------- */
if(!ls.get('lia_disc')){const db=$('#discb');db.hidden=false;
  // «+» и мини-тренировка поднимаются ровно на высоту плашки (на узких экранах она в две-три строки)
  const setH=()=>document.documentElement.style.setProperty('--disch',db.offsetHeight+'px');setH();try{new ResizeObserver(setH).observe(db)}catch(e){}
  $('#discok').onclick=()=>{ls.set('lia_disc','1');db.hidden=true}}
sync();
render();
// заставка: убираем после первой отрисовки (но не мельком — минимум полсекунды)
{const sp=document.getElementById('splash'),t0=performance.now();if(sp)setTimeout(()=>{sp.classList.add('out');setTimeout(()=>{sp.remove();document.documentElement.classList.remove('boot')},600)},Math.max(0,500-t0));else document.documentElement.classList.remove('boot')}
// меню «Ещё ⋯»: закрывается после выбора пункта, по щелчку мимо и по Esc
document.addEventListener('click',e=>{const m=e.target.closest('details.xmore');
  document.querySelectorAll('details.xmore[open]').forEach(d=>{if(d!==m||e.target.closest('.morel button,.morel a'))d.open=false})});
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;const d=document.querySelector('details.xmore[open]');if(d){d.open=false;d.querySelector('summary').focus()}});
