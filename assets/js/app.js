import {newWorkoutItem,patchItem,replaceExercise,setEditor,patchSets} from './workout-patch.js';
import {readBackup,restorePreview} from './backup-restore.js';
import {initExerciseDetail,restoreExerciseOpener} from './v2/exercise-detail.js';
import {saveFromHeader,workoutFormTitle} from './v2/full-form-header.js';
import {inspectWorkoutRowEdit,watchWorkoutEditDiff} from './v2/workout-edit-diff.js';
import {createShell} from './v2/shell.js';
import {journalDuration} from './v2/journal-units.js';
import {projectJournalWeeks,renderJournalWeekGroups} from './v2/journal-week-groups.js';
import {strengthComparisonHTML,strengthOverviewRow,strengthOverviewEmpty,sortStrengthGroups,initStrengthSort} from './v2/strength-overview.js';
// Интерфейс дневника: отрисовка, формы, синхронизация с GitHub.
import {isTestBuild,isTest,isMain,isDemo,switchProfile,customProfiles,addProfile,mainName,profile} from './profiles.js';
import {workoutTon,repT,isHold,secT,setGymNames,gymName,setLocale,esc,num,fmt,dShort,dLong,dAxis,dSince,ndAmb,weightPolicy,e1Row,prTxt,groups,raz,sr,wtOf,strengthWeightType,WTL,wTxt,recsOf,lastTxt,migrate,applyOps,applyRemoteOps,WorkoutConflict,workoutBase,niceTicks,plural,prsOf,live} from './core.js';
import {largeDiary,releaseReplacement} from './large-diary.js';
import {writeSnapshot,dropSnapshot,replayQueue,SNAPSHOT_PARTS} from './local-snapshot.js';
import {encodeQueue,stageReplacement,readQueue,planRestore,commitRestore,recover,undoStore,noteAfter,planUndo,conflictOf,guarded,queueAfter,TX_KEY} from './restore-tx.js';
import {GH,getRemote,putRemote,storageWarning} from './github.js';
import {CATALOG} from './catalog.js';
import {parseQuick} from './quick.js';
import {initPhotos,renderPhotos} from './photos-ui.js';
import {initTechnique,openTQ} from './technique-ui.js';
import {initItemEdit,openIE} from './item-edit-ui.js';
import {initLibrary,renderLibrary,musRoles} from './library-ui.js';
import {initMuscles,renderMuscles,openMV} from './muscles-ui.js';
import {initBody,renderBody,openB} from './body-ui.js';
import {initOverview,renderOverview} from './overview-ui.js';
import {initFood,renderFood,openFD,fdTot,myFoods0,foodDay} from './food-ui.js';
import {initProgram,renderProgram,progDone,progressPrograms,programExercises} from './program-ui.js';
import {initLive,startLive,openLive,liveActive,renderTimer as refreshLiveTimer,stepFor} from './live-ui.js';
import {shareWorkout} from './share.js';
import {initRecipes,initPicks} from './recipes-ui.js';
import {initProfile,renderProfile} from './profile-ui.js';
import {initActivity,renderActivity,actCard,newAct} from './activity-ui.js';
import {findGyms,gymFinderHTML,suggestCities} from './gymfind.js';
// Анимированные фигуры (figure.js) отложены: показ в справочнике выключен до переработки
import {reconcile,setOnTouch,touchLocal} from './vault.js';
import {initHelp,openHelp} from './help.js';
import {mySports,onlyGym,sportOf,KIND_SPORT,SPORTS_PICK,cleanActs,fromAct} from './session.js';
import {sportProgressHTML} from './sport-ui.js';
import {initWellness,renderWellness,loadCycle,loadWell,loadSupps} from './wellness-ui.js';
import {riskBadge,riskNote,loadHealth} from './health.js';
import {initDiary} from './diary-ui.js';
import {createJournalCalendar,journalCalendarAddress} from './v2/journal-calendar-ui.js';
import {inspectJournalDraft} from './v2/journal-calendar-draft.js';
import {renderJournalStrengthDetail} from './v2/journal-workout-detail.js';
import {initOnboard,maybeOnboard,userName} from './onboard.js';
import {initI18n,LANGS,getLang,setLang,locale,tr,t} from './i18n.js';
import {ndTargets,ndChanges,ndApplicable,ndPreview,ndProtectedSets} from './nd-clarify.js';
import {seriesView,marksView,recForExercise} from './engine-view.js';
const t9n=t;
import {watchDates} from './datefield.js';
import {resolve as resolveEx,condText} from './exercises.js';
watchDates();
// язык — до первой отрисовки, чтобы интерфейс не «мигал» русским
await initI18n();setLocale(locale());
import {digest,insightOf} from './summary.js';
import {printReport} from './report.js';
import {plan,ageAt,dayTotals} from './nutrition.js';
import {TYPES,RATIOS,BRANDS,presetFor,realLoad,ratioTxt,machineName,lastMachine} from './machines.js';
import {catalogOf,MNAME,profileOf,fmtTon} from './muscles.js';
const $=s=>document.querySelector(s);
const RM=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const setHTML=(el,html)=>{if(el._h===html)return false;el._h=html;el.innerHTML=html;return true};
const overlayFocus=new WeakMap();
// Пока окно открыто, остальная страница inert: Tab не уходит под окно, экранный диктор не читает фон
function trap(ov){
  const split=ov?.id==='tqv'&&document.documentElement.dataset.tab==='library'&&innerWidth>=1024;
  if(ov)ov.setAttribute('aria-modal',String(!split));
  if(split)ov=null;
  document.documentElement.classList.toggle('lock',!!ov);
  $('header').inert=!!ov;for(const el of document.body.children)if(!/^(SCRIPT|DATALIST)$/.test(el.tagName)&&!['msg','leave'].includes(el.id))el.inert=!!ov&&el!==ov}
// системная кнопка «Назад» (Android) и свайп назад (iOS) закрывают верхнее окно, а не уводят со страницы
function openOv(ov){
  if(ov.classList.contains('on')&&!ov.classList.contains('out')){shell.refreshCard(ov);return}
  if(ov.classList.contains('out')){
    clearTimeout(ov._ct);ov.classList.remove('out');
  }else overlayFocus.set(ov,document.activeElement);
  ov.classList.add('on');trap(ov);shell.open(ov)
}
function restoreMovedWorkoutEditOpener(opener){
  const id=opener?.dataset?.ed,card=$('#workoutCard');
  if(!id||!card||card.hidden||card.dataset.workout!==id||document.documentElement.dataset.tab!=='journal')return false;
  // A width change can rebuild the inline Edit button or move actions into the desktop menu.
  const focus=[card.querySelector('#workoutDetailBody [data-ed="'+CSS.escape(id)+'"]'),
    card.querySelector('#workoutDetailActions #routeMore')].find(el=>el?.getClientRects().length);
  if(!focus)return false;
  // This is a newly rebuilt control; allow the native focus scroll so it isn't off-screen.
  focus.focus();
  return true;
}
// now — закрыть без анимации и не возвращать фокус (дальше фокус уходит в другое место)
function closeOv(ov,fromBack,now){
  if(!ov.classList.contains('on')||ov.classList.contains('out'))return;
  const wasTop=shell.topOverlay()===ov;
  shell.closed(ov,fromBack);
  const done=()=>{
    ov.classList.remove('on','out');
    if(ov.id==='lv') refreshLiveTimer();
    const next=shell.topOverlay(), opener=overlayFocus.get(ov);
    overlayFocus.delete(ov);
    trap(next);
    if(!now&&wasTop&&!next&&ov.id==='tqv'&&document.documentElement.dataset.tab==='library'){
      restoreExerciseOpener();
      return;
    }
    if(!now&&wasTop&&!next&&ov.id==='ov'&&!opener?.isConnected&&restoreMovedWorkoutEditOpener(opener))return;
    if(!now&&wasTop&&opener?.isConnected&&(!next||next.contains(opener))) {
      opener.focus?.({preventScroll:true});
    }
  };
  if(RM()||now){done();return}
  ov.classList.add('out');ov._ct=setTimeout(done,230)
}
// Предпросмотр изменения (П-10, восстановление копии): заголовок, влияние, список записей; по умолчанию ничего не выбрано
function openFix(P,onOk){const ov=$('#fixv');$('#fixt').textContent=P.title;$('#fixe').textContent=P.effect;
  setHTML($('#fixl'),P.html||`<table><thead><tr><th>${esc(tr('Дата'))}</th><th>${esc(tr('Зал'))}</th><th class="n">${esc(tr('Подходы'))}</th><th class="n">${esc(tr('Вес'))}</th></tr></thead><tbody>${P.rows.map(r=>`<tr><td class="d">${esc(dShort(r.date))}</td><td>${esc(gymName(r.gym))}</td><td class="n">${esc(r.sets)}</td><td class="n">${esc(r.weight)}</td></tr>`).join('')}</tbody></table>`);
  $('#fixok').textContent=tr(P.ok||'Применить');
  $('#fixok').onclick=async()=>{const b=$('#fixok');if(b.disabled)return;b.disabled=true;try{if(await onOk()!==false)shell.dismiss(ov)}finally{b.disabled=false}};
  openOv(ov);setTimeout(()=>$('#fixno').focus({preventScroll:true}),0)}
// экранная клавиатура: iOS не уменьшает окно, поэтому высоту клавиатуры берём из visualViewport —
// нижний лист поднимается над клавиатурой, его кнопки (сохранить, «Завершить») остаются видны
{const vv=window.visualViewport,de=document.documentElement;if(vv){const upd=()=>{const kb=Math.max(0,Math.round(innerHeight-vv.height-vv.offsetTop));de.style.setProperty('--kb',kb+'px');de.style.setProperty('--vvh',Math.round(vv.height)+'px');de.classList.toggle('kbopen',kb>80)};vv.addEventListener('resize',upd);vv.addEventListener('scroll',upd);upd()}}
// экранная клавиатура: поле в окне не прячется под ней (iOS не сжимает страницу — докручиваем сами)
// React to actual keyboard geometry. A delayed scroll for an earlier field can move
// the next button between pointerdown and click, especially on mobile WebKit.
function revealDialogField(){
  const t=document.activeElement,vv=window.visualViewport;
  if(!vv||!t?.matches('input,select,textarea')||!t.closest('.dlg')||!matchMedia('(pointer:coarse)').matches)return;
  requestAnimationFrame(()=>{
    if(t!==document.activeElement||!t.isConnected)return;
    const r=t.getBoundingClientRect();
    if(r.bottom>vv.offsetTop+vv.height-12||r.top<vv.offsetTop)
      t.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
  });
}
document.addEventListener('focusin',revealDialogField);
window.visualViewport?.addEventListener('resize',revealDialogField);
for(const ov of document.querySelectorAll('.ov')){
  ov.addEventListener('pointerdown',e=>{if(e.target===ov)shell.dismiss(ov)});
  ov.addEventListener('keydown',e=>{if(e.key==='Escape'){
      e.preventDefault();
      if(shell.dismissTransient())return;
      if(ov.id==='ov' && document.documentElement.classList.contains('kbopen') && e.target.matches('input,textarea'))e.target.blur();
      else shell.dismiss(ov);
      return;
    }
    if(e.key!=='Tab'||ov.getAttribute('aria-modal')==='false')return;  // по кругу: с последнего элемента — на первый и обратно
    const f=[...ov.querySelectorAll('button,input,select,textarea,a[href],[tabindex]:not([tabindex="-1"])')].filter(x=>!x.disabled&&x.offsetParent&&x.tabIndex>=0);
    if(!f.length)return;const first=f[0],last=f[f.length-1];
    if(e.shiftKey&&(document.activeElement===first||!ov.contains(document.activeElement))){e.preventDefault();last.focus()}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}});
  ov.addEventListener('click',e=>{if(e.target.closest('[data-close]'))shell.dismiss(ov)})}
const addDays=(iso,n)=>{const d=new Date(iso+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
// период графика веса (3 месяца / год / всё время)
let gPer=(()=>{try{return localStorage.getItem('lia_gper')||'365'}catch(e){return '365'}})();
let gpF=(()=>{try{return localStorage.getItem('lia_gpf')||''}catch(e){return ''}})(),gpT=(()=>{try{return localStorage.getItem('lia_gpt')||''}catch(e){return ''}})();
// период «Роста силы»: [с, по] (пустое «с» — с самого начала); gKey — для кэша отрисовки
let serSel=null,serFor=null,serGym=null;
let gProg=null;// дата старта программы, когда включено «Только из программы»: период и график — с неё
const gRange=()=>gProg?[gProg,'9999']:gPer==='custom'?[gpF||'',gpT||'9999']:gPer==='all'?['','9999']:[addDays(today(),-+gPer),'9999'];
const gKey=()=>gPer==='custom'?`c${gpF}-${gpT}`:gPer;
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
let W=[],B=[],M={},MC=[],PR={},FD=[],WA={},jAll=false,jSp='all',sel=null,gymF='Все',editId=null,canWrite=true;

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
// Список содержит только краткое представление. Подробная карточка строится
// только для выбранной записи, а не клонируется из скрытой копии каждой строки.
let journalEntries=new Map(),calendarEntries=new Map();
const journalKey=w=>w._act?'activity:'+w.id:String(w.id);
const journalPresentation=(w,can,machines,weight)=>w._act?actCard(w,can,weight):strengthJournal(w,machines,can);
function strengthJournal(w, machines, can) {
  const items=w.items||[], named=String(w.title||w.name||'').trim(), title=named||tr('Тренировка');
  const dur=journalDuration(w.sec>0?w.sec:(w.dur||w.min||0)*60,'strength'), date=dLong(w.date);
  const stats=[items.length?tr(items.length+' упр.'):'',dur,w.arch?tr('архив'):''].filter(Boolean);
  return {title,named:Boolean(named),literal:Boolean(named),date,stats,body:()=>renderJournalStrengthDetail(w,machines,can,named)};
}
function renderJournalRows(records, allFiltered, can, machines, weight) {
  journalEntries=new Map();
  // Archive 04 uses bar / runner / heart for strength / running / other.
  const icons={
    strength:'<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
    run:'<circle cx="14" cy="4.5" r="1.5"/><path d="M6 20l4-5 3 2 1-5 3 3h3M10 9l3-2 2 3"/>',
    other:'<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  };
  const formatter=new Intl.DateTimeFormat(locale(),{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
  const numbers=new Intl.NumberFormat(locale());
  const seconds=new Intl.NumberFormat(locale(),{style:'unit',unit:'second',unitDisplay:'short'});
  // Same source as the row duration. Do not infer unrecorded workout time
  // from blocks, pace, rest, archived metadata, or the displayed item count.
  const facts=allFiltered.map(w=>({date:w.date,
    durationSeconds:Number(w._act?fromAct(w).dur:w.sec>0?w.sec:(w.dur||w.min||0)*60)}));
  const shown=records.map(workout=>({date:workout.date,workout}));
  const groups=projectJournalWeeks(shown,facts);
  const formatDate=iso=>new Date(iso+'T00:00:00Z');
  return renderJournalWeekGroups(groups,{
    formatRange:(start,end)=>formatter.formatRange(formatDate(start),formatDate(end)),
    formatSummary:(count,duration)=>numbers.format(count)+(duration==null?'':' · '+
      (duration<60?seconds.format(duration):journalDuration(duration,'strength'))),
    undatedLabel:{ru:'Без даты',en:'Undated',de:'Ohne Datum'}[getLang()]||'—',
    renderRow:({workout:w})=>{
      const key=journalKey(w),e=journalPresentation(w,can,machines,weight);
      journalEntries.set(key,e);
      const sport=sportOf(w._act?w._sp:'strength'), label=tr(sport.n);
      const kind=sport.id==='strength'||sport.id==='run'?sport.id:'other';
      const name=e.title.toLocaleLowerCase(locale());
      const sportText=[sport.n,label].some(value=>value.toLocaleLowerCase(locale())===name)?'':
        `<span class="sr">${esc(label)}</span>`;
      const text=[e.date,...e.stats].filter(Boolean).join(' · ');
    return `<li><article class="journal-item wkc${w._act?' wact':''}" data-id="${esc(w.id)}"${w._act?' data-aid="'+esc(w.id)+'"':''}>
      <button type="button" class="journal-row" data-card="${esc(key)}" aria-expanded="false" aria-controls="workoutCard">
        <span class="journal-row-sport" data-journal-sport-mark="${kind}" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false">${icons[kind]}</svg></span>
        <span class="journal-row-text"><b${e.literal?' translate="no"':''}>${esc(e.title)}</b><span class="journal-meta">${esc(text)}</span>${sportText}</span>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m6 4 4 4-4 4"/></svg>
      </button></article></li>`;
    },
  });
}
const strengthSort=initStrengthSort($('#tab-growth'),render);
function render(){
  strengthSort.refresh();
  const G=groups(W);
  const sorted=[...W].sort((a,b)=>a.date<b.date?1:-1);
  {const un=curProfileName();setHTML($('#sub'),`<button type="button" class="hchip hname" id="pfbtn" popovertarget="pfp" aria-haspopup="true" aria-expanded="false" title="Профиль и смена профиля"><i aria-hidden="true">${esc([...un][0].toUpperCase())}</i><span class="hn">${esc(un)}</span><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>`+(W.length?`<span class="hchip hdates">${W.length} ${plural(W.length,'тренировка','тренировки','тренировок')} · с ${esc(dSince(W.reduce((m,w)=>w.date<m?w.date:m,W[0].date)))}</span>`:'<span class="hchip">Тренировок пока нет</span>'));setHTML($('#sectionSport'),ctxSwitch());applyCtx()}
  const gyms=['Все',...new Set(W.map(w=>w.gym).filter(Boolean))];
  if(W.length&&!gyms.includes(gymF))gymF='Все';
  {const gs=$('#gyms');gs.hidden=gyms.length<3;setHTML(gs,gyms.map(g=>`<option value="${esc(g)}"${g===gymF?' selected':''}>${g==='Все'?'Все залы':esc(gymName(g))}</option>`).join(''));gs.value=gymF}
  $('#gymlist').innerHTML=gyms.slice(1).map(g=>`<option value="${esc(g)}">`).join('');
  const exs=new Map();for(const w of W)for(const it of w.items||[])exs.set(it.ex,!!it.m);
  $('#exlist').innerHTML=[...exs.keys()].sort((a,b)=>a.localeCompare(b,'ru')).map(e=>`<option value="${esc(e)}">`).join('');
  knownM=exs;
  const q=$('#q').value.trim().toLowerCase();
  // рост за выбранный период: «все годы» включает и архивную историю прошлых лет
  // в списке — только упражнения, которые делались в выбранный период
  const PX=programExercises(),only=!!PX&&$('#gonly').checked;$('#gonlyl').hidden=!PX;gProg=only?(PX.from||null):null;
  const WG=gymF==='Все'?W:W.filter(w=>w.gym===gymF);
  const scoped=gymF==='Все'?null:new Map(groups(WG).map(g=>[g.key,g]));
  const [gF,gT]=gRange(),wide=gPer==='all'||gPer==='custom',Wp=WG.filter(w=>w.date>=gF&&w.date<=gT).map(w=>wide&&w.arch?{...w,arch:false}:w),GP=new Map(groups(Wp).map(x=>[x.key,x]));
  for(const b of document.querySelectorAll('#gper [data-gp]')){b.setAttribute('aria-pressed',String(gProg?b.dataset.gp==='prog':b.dataset.gp===gPer));if(b.dataset.gp==='prog')b.hidden=!PX}
  $('#gpd').hidden=!!gProg||gPer!=='custom';if(gPer==='custom'){$('#gp_f').value=gpF;$('#gp_t').value=gpT}
  const vis=sortStrengthGroups(G.filter(g=>GP.has(g.key)&&(!q||[g.ex,...g.names].some(n=>n.toLowerCase().includes(q)))),GP,strengthSort.mode);
  // переход «к прогрессу» приходит с названием упражнения — карточка же одна на семейство (R-01)
  if(G.length&&sel&&!G.find(g=>g.key===sel)){const f=resolveEx({ex:sel}).fid;sel=G.find(g=>g.key===f||g.names.has(sel))?.key||null}
  if(!sel&&vis.length)sel=vis[0].key;
  // упражнения текущей программы — сверху и выделены, остальные — в блоке «Другие упражнения»
  const inPX=g=>[...g.names].some(n=>PX.has(n)),inP=PX?vis.filter(inPX):[],oth=PX?vis.filter(g=>!inPX(g)):vis,shownG=only?inP:[...inP,...oth];
  if(sel&&!shownG.some(g=>g.key===sel)&&shownG.length&&only)sel=shownG[0].key;
  const exB=g=>strengthOverviewRow(g,{latest:(scoped?.get(g.key)||g).rows.at(-1),change:GP.get(g.key)?.chg,selected:g.key===sel,inProgram:!!PX&&inPX(g)});
  setHTML($('#list'),shownG.length?(PX&&inP.length?`<p class="lgh">Программа «${esc(PX.name)}»</p>`:'')+inP.map(exB).join('')+(only?'':(PX&&inP.length&&oth.length?'<p class="lgh">Другие упражнения</p>':'')+oth.map(exB).join('')):strengthOverviewEmpty({hasHistory:G.length>0,onlyProgram:only}));
  setHTML($('#gprog'),progressPrograms());
  renderDetail(G.find(g=>g.key===sel),scoped?scoped.get(sel)||null:undefined);
  const jf=$('#jf').value,jt=$('#jt').value,filt=!!(jf||jt);
  // общий журнал: силовые и все остальные виды спорта, фильтр по виду
  const AC=(PR.acts||[]).map(a=>({...a,_act:1,_sp:a.sport||KIND_SPORT[a.type]||'other'}));
  const spIn=[...new Set(['strength',...mySports(PR).map(s=>s.id),...AC.map(a=>a._sp)])].filter(id=>id==='strength'?W.length||!AC.length:true);
  if((W.length||AC.length)&&jSp!=='all'&&!spIn.includes(jSp))jSp='all';
  setHTML($('#jsp'),spIn.length>1?[['all','Все виды'],...spIn.map(id=>[id,sportOf(id).n])].map(([k,l])=>`<button type="button" class="chip" data-jsp="${k}" aria-pressed="${k===jSp}">${esc(l)}</button>`).join(''):'');
  $('#jsp').hidden=spIn.length<2;
  const ALL=[...(jSp==='all'||jSp==='strength'?sorted:[]),...(jSp==='strength'?[]:AC.filter(a=>jSp==='all'||a._sp===jSp))].sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:0);
  const jl=ALL.filter(w=>(!jf||w.date>=jf)&&(!jt||w.date<=jt));
  const MM=mcMap();
  const LIM=9,shown=filt||jAll?jl:jl.slice(0,LIM);
  $('#jc').textContent=`Показано ${shown.length} из ${filt?jl.length+' (за период)':ALL.length}`;
  $('#jall').hidden=filt||jl.length<=LIM;$('#jall').textContent=jAll?'Свернуть':`Показать все (${jl.length})`;
  $('#wk').className=$('#wk')._seen?'wk':'wk stg';if(!$('#tab-journal').hidden)$('#wk')._seen=1;
  const journal=renderJournalRows(shown,jl,canWrite,MM,lastBW());
  setHTML($('#wk'),journal||`<div class="empty">${filt?'За эти даты тренировок нет':'Запиши первую тренировку — кнопка «Записать тренировку».'}</div>`);
  const [journalTab,journalQuery]=location.hash.slice(1).split('?');
  const calendar=journalCalendarAddress(new URLSearchParams(journalTab==='journal'?journalQuery:''),today());
  // Calendar uses the same filtered facts before the list's limit. Only
  // present the displayed month's labels, while all eligible typed keys
  // remain available for direct workout links.
  calendarEntries=calendar.view==='calendar'?new Map(jl.map(w=>[journalKey(w),w])):new Map();
  journalCalendar.render(calendar.view==='calendar'?jl.filter(w=>w.date.startsWith(calendar.month+'-')).map(w=>{
    const key=journalKey(w),entry=journalEntries.get(key)||journalPresentation(w,canWrite,MM,lastBW());
    return {key,date:w.date,sport:w._act?w._sp:'strength',title:entry.title,meta:entry.stats.filter(Boolean).join(' · ')};
  }):[],{filtered:filt||jSp!=='all'});
  shell.journalCard();
  renderBody();
  renderTemplates();
  renderMuscles();
  renderLibrary();
  renderFood();
  renderProgram();
  renderProfile();
  renderActivity(lastBW());
  const wellnessTab=document.documentElement.dataset.tab;
  renderWellness(wellnessTab==='health'||wellnessTab==='recovery'?wellnessTab:'none');
  renderOverview();
}
let knownM=new Map();

// Вывод словами за выбранный период: что изменилось в сопоставимых подходах, или сколько данных не хватает
const pctT=p=>`${p>0?'+':p<0?'−':''}${Math.round(Math.abs(p)*100)} %`;
function insightHTML(g,periodRows){
  const I=insightOf(periodRows.filter(r=>!r.arch),g.weighted);if(!I)return '';let main,sub='';
  if(I.kind==='need')main=I.need>1?'Пока не с чем сравнить: нужны ещё две сопоставимые тренировки.':'Пока не с чем сравнить: нужна ещё одна сопоставимая тренировка с тем же числом повторов.';
  else if(I.kind==='reps'&&isHold(g.ex))main=I.to>I.from?`Время удержания выросло: с ${secT(I.from)} до ${secT(I.to)} (${pctT(I.pct)}).`:I.to<I.from?`Время удержания стало меньше: с ${secT(I.from)} до ${secT(I.to)} (${pctT(I.pct)}).`:`Время удержания то же: ${secT(I.to)}.`;
  else if(I.kind==='reps')main=I.to>I.from?`Повторов в подходе стало больше: с ${I.from} до ${I.to} (${pctT(I.pct)}).`:I.to<I.from?`Повторов в подходе стало меньше: с ${I.from} до ${I.to} (${pctT(I.pct)}).`:`Повторов в подходе столько же: ${I.to}.`;
  else if(I.kind==='flat')main=`Рабочий вес при ${I.reps} повторах не меняется последние 3 тренировки — ${fmt(I.to)} кг. Попробуй добавить повтор или немного веса.`;
  else main=I.to>I.from?`Рабочий вес при ${I.reps} повторах вырос с ${fmt(I.from)} до ${fmt(I.to)} кг: ${pctT(I.pct)}.`:I.to<I.from?`Рабочий вес при ${I.reps} повторах снизился с ${fmt(I.from)} до ${fmt(I.to)} кг: ${pctT(I.pct)}.`:`Рабочий вес при ${I.reps} повторах держится на ${fmt(I.to)} кг.`;
  if(I.kind==='weight'||I.kind==='flat')sub='Сравниваем одинаковое число повторов в одном варианте упражнения.';
  const cls=I.kind==='weight'&&I.to>I.from||I.kind==='reps'&&I.to>I.from?'up':I.kind==='need'?'need':I.to<I.from?'down':'flat';
  return `<div class="insight ${cls}" role="note"><p>${esc(main)}</p>${sub?`<p class="note">${esc(sub)}</p>`:''}${g.weighted?'<p class="note">≈1ПМ — оценка, а не измеренный максимум; при 10 и более повторах она менее точна.</p>':''}</div>`}
// П-5: факты прогресса гравитрона от ядра (metrics.progressFacts) — каждый отдельно, без общего процента
function assistHTML(A){
  const up=A.facts.some(f=>f.dir>0),down=A.facts.some(f=>f.dir<0),one=A.facts.length===1&&A.facts[0].kind==='none';
  const cls=one||!A.facts.length?'need':up&&!down?'up':down&&!up?'down':'flat';
  const cap=t=>t.charAt(0).toUpperCase()+t.slice(1);
  const main=A.facts.length?`<ul class="facts">${A.facts.map(f=>`<li>${esc(cap(f.text))}</li>`).join('')}</ul>`:`<p>${esc(tr('За выбранный период нет тренировок для этого варианта.'))}</p>`;
  return `<div class="insight ${cls}" role="note">${main}<p class="note">${esc('Меньше помощи — тяжелее. История гравитрона одна при любой помощи: сравниваем наименьшую помощь на то же или большее число повторов, повторения и подходы.')}</p>${A.prelim?`<p class="note">${esc('Оборудование или тренажёр не указаны — сравнение предварительное.')}</p>`:''}</div>`}
function renderDetail(g,scope=gymF==='Все'?g:groups(W.filter(w=>w.gym===gymF)).find(x=>x.key===g?.key)){
  const el=$('#detail');
  if(!g){setHTML(el,'<div class="empty">Выбери упражнение слева</div>');el._k=null;return}
  // Records and comparison follow the gym; the table retains global family history.
  if(g.key!==serFor||gymF!==serGym){serFor=g.key;serGym=gymF;serSel=null}
  const series=scope?.series||[],scopedRows=scope?.rows||[],all=g.rows,nAmb=all.filter(r=>r.amb).length,ndCanBulk=canWrite&&!all.some(r=>r.amb&&ndProtectedSets(r));
  const nD=x=>new Set(x.rows.map(r=>r.date)).size,cs=series.find(x=>x.ck===serSel)||[...series].sort((a,b)=>nD(b)-nD(a))[0];
  const rs=cs?scopedRows.filter(r=>r.ck===cs.ck&&!r.amb).map(r=>r.asW?{...r,w:0}:r):scopedRows;
  const serL=x=>{const r=x.rows[x.rows.length-1];return [r.ex,condText(r),r.ck.includes('|g:')?gymName(r.gym):''].filter(Boolean).join(' · ')};
  const serH=series.length>1?`<div class="serch" role="group" aria-label="Условия выполнения"><p class="note">Разные условия выполнения сравниваются отдельно — выбери, что показать:</p><div class="chips">${series.map(x=>`<button type="button" class="chip" data-ser="${esc(x.ck)}" aria-pressed="${x===cs}">${esc(serL(x))} <small>${x.rows.length}</small></button>`).join('')}</div></div>`:'';
  // доли мышц — у конкретного упражнения выбранного ряда, а не у названия семейства
  const mEx=cs?cs.rows[cs.rows.length-1].ex:g.ex,prof=profileOf(mEx,M);
  const [gF,gT]=gRange(),rsP=rs.filter(r=>r.date>=gF&&r.date<=gT);
  // П-5: гравитрон — одна история при любой помощи; прогресс и рекорды считает ядро (помощь и повторы)
  const SV=cs?seriesView(W,rs,{from:gF,to:gT}):null,AV=SV&&cs.rows.some(r=>r.asW)?SV:null;
  // П-6: отметки смены условий по всей истории упражнения за период (ядро: metrics.markLines)
  const MK=marksView(W,all,{from:gF,to:gT}),mkH=MK.length?`<h4 class="sub">${esc('Смена условий')}</h4><ul class="marks">${MK.slice(0,3).map(m=>`<li><b>${esc(dShort(m.date))}</b> ${m.lines.map(l=>`<span>${esc(l)}</span>`).join(' · ')}</li>`).join('')}</ul>${MK.length>3?`<p class="note">${esc('Ещё смен условий за период: '+(MK.length-3))}</p>`:''}`:'';
  const envFor=r=>SV?.env.find(x=>x.r===r.r&&x.exactAt>r.r&&x.v>r.w+1e-9);
  const fallbackInsight=AV?assistHTML(AV):insightHTML(g,rsP);
  const primaryInsight=!AV&&SV?.comparison.length?strengthComparisonHTML(SV.comparison):fallbackInsight;
  const ins=serH+(AV?primaryInsight:primaryInsight+(SV?.prelim&&g.weighted?`<p class="note">${esc('Оборудование или тренажёр не указаны — сравнение предварительное.')}</p>`:''))+mkH+(nAmb?`<p class="note">${nAmb} ${plural(nAmb,'запись','записи','записей')} с неуточнённым числом гантелей — в истории, но не в расчётах силы и рекордах. Уточни их через «Изменить»${ndCanBulk?' или сразу для всех таких записей этого упражнения':''}.</p>${ndCanBulk?`<p class="acts2 nd-all"><button type="button" class="ghost sm" data-ndall="1" data-ndex="${esc(g.ex)}">${esc(tr('Все — одна гантель'))}</button><button type="button" class="ghost sm" data-ndall="2" data-ndex="${esc(g.ex)}">${esc(tr('Все — две гантели'))}</button></p>`:''}`:'');
  const html=`<button type="button" class="back ghost" data-back>← Все упражнения</button><h2>${esc(g.ex)}${riskBadge(g.ex)} <span class="tag" title="${esc(g.gyms.map(gymName).join(', '))}">${esc(g.gyms.length>1?`${g.gyms.length} ${g.gyms.length%10>=2&&g.gyms.length%10<=4&&(g.gyms.length%100<12||g.gyms.length%100>14)?'зала':'залов'}`:g.gyms[0]||'')}</span></h2>${riskNote(g.ex)}
  <div class="mus">${prof?Object.entries(prof.m).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<span class="mchip" style="--w:${v}">${esc(MNAME[k])} <b>${v}%</b></span>`).join(''):'<span class="flag">Мышцы не размечены — тоннаж не считается</span>'}${prof?.custom?'<span class="note">своя разметка</span>':''}${canWrite?`<button type="button" class="ghost sm" data-mued="${esc(mEx)}">${prof?'Изменить мышцы':'Задать мышцы'}</button>`:''}<button type="button" class="ghost sm" data-tq="${esc(g.ex)}">Техника</button></div>
  ${ins}
  ${AV&&AV.records.length?`<h4 class="sub">Наименьшая помощь на каждое число повторов</h4><div class="recs">${AV.records.map(r=>`<div><span>${r.r} повт.</span><b>${esc(fmt(r.v))} кг</b><small>${esc(dShort(r.date))}</small></div>`).join('')}</div>`:''}
  ${g.weighted&&!AV?`<h4 class="sub">Лучший вес на каждое число повторов</h4><div class="recs">${recsOf(rs.some(r=>!r.arch)?rs.filter(r=>!r.arch):rs).map(r=>`<div><span>${r.r} повт.</span><b>${esc(wTxt(r))}</b><small>${esc(dShort(r.date))} · ${esc(gymName(r.gym))}</small>${(e=>e?`<small class="env">${esc(`На ${r.r}+ повт.: ${fmt(e.v)} кг × ${e.exactAt}`)}</small>`:'')(envFor(r))}</div>`).join('')}</div>`:''}
  ${rsP.length?`<div class="legend"><span><i class="dot"></i>${AV?'наименьшая помощь за тренировку, кг (меньше — тяжелее)':g.weighted?(rsP.some(r=>r.w>0&&r.r>0&&r.r<=10)?'сила за тренировку (≈1ПМ), кг':'рабочий вес, кг (подходы длиннее 10 повторов — без ≈1ПМ)'):isHold(g.ex)?'секунд удержания':'повторов в подходе'}</span><span><i class="dot rec"></i>рекорд</span><span><i></i>тренд: среднее за 3 тренировки</span></div>
  <div class="fig"><svg id="ch" role="img" aria-label="График прогресса"></svg></div>`:`<p class="note ux-strength-period-empty" role="status">${esc(tr('За выбранный период нет тренировок для этого варианта.'))}</p>`}
  ${g.weighted||rsP.length?`<p class="note">${g.weighted&&!AV?'Единое правило: ≈1ПМ — оценка максимума на один повтор по формуле Бжицки (вес × 36 / (37 − повторы)). Считаем её только по подходам до 10 повторов; подходы на 11 и больше в ≈1ПМ не входят, у них свои рекорды — лучший вес на это число повторов. Реально поднятый вес — факт, ≈1ПМ — оценка. ':''}${rsP.length?'Точки скачут, когда меняется схема подходов, а линия тренда показывает, становишься ли сильнее в целом.':''}</p>`:''}${rsP.length?'<p class="note">Нажми на точку — откроется эта тренировка в журнале.</p>':''}
  <div class="tscroll"><table><thead><tr><th>Дата</th><th>Зал</th><th class="n">Подходы</th><th class="n">Вес</th><th class="n">≈1ПМ</th><th>Пометка</th><th></th></tr></thead><tbody>${(()=>{let yp='';return [...all].reverse().map(r=>(r.date.slice(0,4)!==yp?`<tr class="yr"><th colspan="7" scope="rowgroup">${esc(yp=r.date.slice(0,4))}</th></tr>`:'')+`<tr${r.arch?' class="arch"':''}><td class="d">${r.date.slice(8,10)}.${r.date.slice(5,7)}</td><td>${esc(gymName(r.gym))}</td><td class="n">${esc(sr(r))}</td><td class="n">${r.w!=null?esc(wTxt(r)):'—'}</td><td class="n">${r.asW||r.amb?'<span title="'+(r.asW?'Вес на гравитроне — помощь, ≈1ПМ не считается':'Неизвестно число гантелей — ≈1ПМ не считается')+'">—</span>':e1Row(r)?esc(fmt(Math.round(e1Row(r)*10)/10)):'<span title="Больше 10 повторов — ≈1ПМ не считается">—</span>'}</td><td class="${/ПРОВЕРЬ/.test(r.n||'')?'flag':''}">${esc([r.v,r.l,r.n].filter(Boolean).join(' · '))}</td><td class="acts2">${canWrite?`<button type="button" data-ie="${esc(r.wid)}" data-ii="${r.ii}" data-iex="${esc(r.ex)}" aria-label="Изменить запись от ${esc(dShort(r.date))}">Изменить</button>`:''}</td></tr>`).join('')})()}</tbody></table></div>`;
  if(el._h===html&&el._gp===gKey())return;const sameK=el._k===g.key&&el._gp===gKey();el._k=g.key;el._gp=gKey();
  if(!sameK&&!RM()){el.classList.remove('fade');void el.offsetWidth;el.classList.add('fade')}
  setHTML(el,html);
  if(window._ro)window._ro.disconnect();
  const svg=$('#ch');if(!svg)return;if(sameK)svg.dataset.drawn=1;
  const pts=[];const byD=new Map();
  if(AV)for(const a of AV.points)pts.push({date:a.date,wid:a.wid,as:a.as,r:a.r,lab:a.sets+'×'+a.r,arch:!!a.arch});
  else for(const r of rsP){const p=byD.get(r.date);
    if(!p){const n={date:r.date,wid:r.wid,w:r.w,r:r.r,wt:strengthWeightType(r),lab:sr(r),e:e1Row(r),arch:!!r.arch};byD.set(r.date,n);pts.push(n)}
    else{p.lab+=' + '+sr(r);if((r.w||0)>(p.w||0)){p.w=r.w;p.r=r.r;p.wt=strengthWeightType(r)}p.e=Math.max(p.e||0,e1Row(r)||0)||null}}
  // график: точки — сила (≈1ПМ) каждой тренировки (без веса — повторы), линия — тренд
  // (среднее за 3 последние тренировки): видно направление, даже когда вес и повторы меняются
  const byW=!AV&&g.weighted&&!pts.some(p=>p.e>0);if(byW)for(const p of pts)p.e=p.w>0?p.w:null; // только длинные подходы — график по рабочему весу, без ≈1ПМ (R-02)
  if(byW)svg.setAttribute('aria-label',tr('График рабочего веса, кг'));
  // гравитрон: точка — наименьшая помощь за тренировку; рекорд — меньше помощи, чем раньше
  const val=p=>AV?p.as:g.weighted?p.e:p.r;
  const P=pts.filter(p=>AV?p.as!=null:g.weighted?p.w>0&&p.e>0:p.r>0);
  let best=null;P.forEach(p=>{if(p.arch)return;const v=val(p);p.rec=best!=null&&(AV?v<best-1e-9:v>best+1e-9&&best>0);best=best==null?v:AV?Math.min(best,v):Math.max(best,v)});
  P.forEach((p,i)=>{const win=P.slice(Math.max(0,i-2),i+1);p.tr=win.reduce((s,x)=>s+val(x),0)/win.length});
  const draw=()=>{
    const Wd=svg.clientWidth,H=svg.clientHeight;if(!Wd)return;
    const small=Wd<520,L=small?34:44,R=14,T=28,B=small?34:48;
    if(!P.length){svg.innerHTML='';return}
    const vs=P.flatMap(p=>[val(p),p.tr]);
    let lo=Math.min(...vs),hi=Math.max(...vs);if(lo===hi){lo-=1;hi+=1}const pad=(hi-lo)*.08;lo=Math.max(0,lo-pad);hi+=pad;const nt=niceTicks(lo,hi,5,!(g.weighted||AV));lo=nt.lo;hi=nt.hi;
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
    tipify(svg,P.map((p,i)=>{
      const weight=p.w>0?fmt(p.w)+' кг'+(WTL[p.wt]||''):'';
      const fact=weight?(byW?`<br>${esc(tr('Рабочий вес: '+weight))}`:` · ${esc(weight)}`):'';
      // In fallback mode p.e is the chart ordinate in actual kg, not an estimate.
      const estimate=AV?`<br>${esc('Помощь: '+fmt(p.as)+' кг')}`:g.weighted&&!byW?`<br>≈1ПМ ${esc(fmt(Math.round(p.e*10)/10))} кг`:'';
      return {x:x(i),ys:[{y:y(val(p)),c:'var(--plum)'}],html:`<b>${esc(dLong(p.date))}</b>${p.rec?' · рекорд':''}${p.arch?' · архив':''}<br>${esc(p.lab)}${fact}${estimate}<br><span>тренд ${esc(fmt(Math.round(p.tr*10)/10))}${g.weighted||AV?' кг':''}</span>`};
    }),T,H-B);
  };
  // точка графика → эта тренировка в журнале
  svg.onclick=e=>{if(!P.length)return;const r=svg.getBoundingClientRect(),mx=e.clientX-r.left,Wd=svg.clientWidth,L=Wd<520?34:44,R=14;
    const i=P.length===1?0:Math.max(0,Math.min(P.length-1,Math.round((mx-L)/((Wd-L-R)/(P.length-1)))));if(P[i]?.wid)jumpWorkout(P[i].wid)};
  svg.style.cursor='pointer';
  window._ro=new ResizeObserver(draw);window._ro.observe(svg);
}

document.addEventListener('click',async e=>{
  const t=e.target.closest('button');if(!t)return;
  if(t.dataset.tq){openTQ(t.dataset.tq);return}
  if(t.dataset.ie){openIE(t.dataset.ie,+t.dataset.ii,t.dataset.iex);return}
  if(t.dataset.ser!=null){serSel=t.dataset.ser;render();return}
  if(t.dataset.mued){openMV(t.dataset.mued);return}
  if('back' in t.dataset){if(shell.back())return;const cur=document.querySelector('#list .ex[aria-current=true]');$('#tab-growth .main>.panel').scrollIntoView({behavior:RM()?'auto':'smooth',block:'start'});cur&&cur.focus({preventScroll:true})}
  else if(t.dataset.k){shell.detail('exercise',t.dataset.k);sel=t.dataset.k;render();if(innerWidth<900)$('#detail').scrollIntoView({behavior:RM()?'auto':'smooth',block:'start'})}
  else if(t.dataset.ndall){
    // П-10: групповое уточнение — только по нажатию, после предпросмотра со списком записей; одна операция, отмена не затирает поздние правки
    const nd=+t.dataset.ndall,ex=t.dataset.ndex,T=ndTargets(W,W.flatMap(w=>(w.items||[]).map((it,ii)=>it.ex===ex?{wid:w.id,ii}:null).filter(Boolean)));
    if(!T.length)return;
    const P=ndPreview(ex,T,nd,t9n,{sets:it=>sr(it),weight:it=>it.w!=null?wTxt(it):'—'}),{op,undo,n}=ndChanges(T,nd);
    openFix(P,()=>{
      if(!change(op,true)){flash(tr('Не удалось сохранить на устройстве'));return false}
      flash(t9n('Уточнено записей: {0}',n),{label:tr('Вернуть'),fn:()=>{
        const k=ndApplicable(W,undo);
        if(!k){flash(tr('Отменять нечего: эти записи уже изменены после уточнения'));return}
        if(!change(undo,true)){flash(tr('Не удалось сохранить на устройстве'));return}
        flash(k<n?t9n('Уточнение отменено в {0} из {1} записей, остальные уже изменены после него',k,n):tr('Уточнение отменено'))}});
      return true});
  }
  else if(t.dataset.ed)openEd(W.find(w=>w.id===t.dataset.ed),false);
  else if(t.dataset.cp){const source=W.find(w=>w.id===t.dataset.cp);if(source)openFreshWorkout(()=>openEd(source,true));}
  else if(t.dataset.share){const w=W.find(x=>x.id===t.dataset.share);if(w)shareWorkout(w,W,flash,wTon(w))}
  else if(t.dataset.tpl){const w=W.find(x=>x.id===t.dataset.tpl);if(w){const name=(w.items||[]).slice(0,2).map(i=>i.ex.split(',')[0]).join(' + ')+((w.items||[]).length>2?' и др.':'');
    if(!change({t:'prof',p:{templates:[...(PR.templates||[]),{id:'t-'+Date.now().toString(36),name,gym:w.gym,items:(w.items||[]).map(({ex,m,s,r,w:wv,wt,mc,l})=>({ex,m,s,r,w:wv,wt,mc,l,v:'',n:''}))}]}}))return;receipt(`Шаблон «${name}» сохранён`)}}
  else if(t.dataset.tgo){const tp=(PR.templates||[]).find(x=>x.id===t.dataset.tgo);if(tp){openEd({id:'',date:today(),gym:tp.gym,items:tp.items},true);$('#dt').textContent='По шаблону';$('#qmsg').textContent=`Шаблон «${tp.name}». Проверь веса и нажми «Сохранить».`}}
  else if(t.dataset.tdel){const L=PR.templates||[],x=L.find(q=>q.id===t.dataset.tdel);if(!change({t:'prof',p:{templates:L.filter(q=>q.id!==t.dataset.tdel)}}))return;if(x)flash('Шаблон удалён',{label:'Вернуть',fn:()=>change({t:'prof',p:{templates:[...(PR.templates||[]),x]}})})}
  else if(t.dataset.del){
    const w=W.find(x=>x.id===t.dataset.del);if(!w)return;
    const card=t.closest('.wkc');if(card&&!RM()){card.classList.add('rout');await new Promise(r=>setTimeout(r,200))}
    if(!change({t:'del',id:w.id},true)){card?.classList.remove('rout');return}
    flash(`Тренировка ${dLong(w.date)} удалена`,{label: 'Вернуть',fn:()=>{if(change({t:'up',w},true))flash('Тренировка восстановлена')}})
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
  const pg=recForExercise(live(W),ex,{gym:gym||l.gym,today:today(),stepOf:stepFor});
  return `Прошлый раз ${dShort(l.date)} (${l.gym}): ${lastTxt(l)}`+(rc?`\nРекорды: ${rc} кг`:'')+(pg?`\nСовет: ${fmt(pg.w)} кг × ${pg.r} — ${pg.why}`:'')}
// Вес: «на 1 руку/ногу» или «общий»; рука это или нога — по справочнику, иначе по мышцам упражнения
const LEGM=new Set(['quads','hams','adductors','calves','glutes','gmed']);
function limbOf(ex){if(!ex)return null;const c=catalogOf(ex);if(c?.wt==='arm'||c?.wt==='leg')return c.wt;const p=profileOf(ex,M);if(!p)return null;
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
  const ex=rowExercise(row), wt=readWt(row,ex), old=editSnapshot?.byRow.get(row)?.item;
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
let saveHook=null,calendarForm=null,calendarFormRoute=null,editSnapshot=null;
const watchFields=[['#fdur','dur'],['#fkc','kcal'],['#fhr','hr'],['#fhm','hrmax']];
// длительность, ккал и пульс с часов: пустое поле — убрать значение
function watchOf(w){for(const [id,k] of watchFields){if(editId&&editSnapshot.watch[id]===$(id).value)continue;const v=num($(id).value);if(v>0)w[k]=Math.round(v);else delete w[k]}return w}
const editFormShape=()=>JSON.stringify([$('#fg').value,...watchFields.map(([id])=>$(id).value)]);
const editRowShape=row=>JSON.stringify([
  ...['.exs','.exn','.fs','.fl','.mcs'].map(s=>row.querySelector(s).value),
  ...[...row.querySelectorAll('[data-wt]')].map(b=>b.getAttribute('aria-pressed')),row.dataset.lw,row.dataset.nd,
]);
const editRowValues=row=>({w:row.querySelector('.fw').value,r:row.querySelector('.fr').value,n:row.querySelector('.fn').value});
function snapshotEdit(w){
  const rows=[...$('#rows').children].map((row,i)=>{
    const input=row.querySelector('.fn');
    // У сохранённого варианта и заметки разные поля. Не предлагаем править вариант как текст заметки.
    input.value=w.items[i]?.n??'';
    const item=w.items[i];
    return {row,item,sets:setEditor(row,item),shape:editRowShape(row),values:editRowValues(row),
      s:row.querySelector('.fs').value,l:row.querySelector('.fl').value,mc:mcOf(row),wt:readWt(row,item.ex)};
  });
  const items=JSON.stringify(w.items);
  return {initial:JSON.stringify(w),gym:$('#fg').value,watch:Object.fromEntries(watchFields.map(([id])=>[id,$(id).value])),id:w.id,date:w.date,shape:editFormShape(),items,originalItems:items?JSON.parse(items):[],rows,
    byRow:new Map(rows.map(item=>[item.row,item]))};
}
function boundedEditIntent(){
  if(!editSnapshot||editSnapshot.id!==editId||editSnapshot.shape!==editFormShape())return null;
  const rows=[...$('#rows').children];
  if(rows.length!==editSnapshot.rows.length||!rows.every((row,i)=>{
    // Узел строки идентифицирует только этот открытый редактор, не одноимённое упражнение.
    const old=editSnapshot.rows[i];
    return !old.sets?.dirty()&&row===old.row&&editRowShape(row)===old.shape;
  }))return null;
  const edits=new Map();
  rows.forEach((row,i)=>{
    const values=editRowValues(row),original=editSnapshot.rows[i].values;
    const raw=Object.fromEntries(Object.entries(values).filter(([key,value])=>value!==original[key]));
    if(Object.keys(raw).length)edits.set(i,raw);
  });
  return edits;
}
function rejectBoundedField(row,selector,message){
  const input=row.querySelector(selector);
  $('#ferr').textContent=message;
  input.closest('.stp').setAttribute('aria-invalid','true');
  input.focus();
  return null;
}
function applyBoundedEdit(date,edits){
  if(!date){$('#ferr').textContent='Укажи дату';$('#fd').focus();return null}
  const current=W.find(w=>w.id===editId),changedDate=date!==editSnapshot.date;
  // Сверяем только известный этой вкладке снимок. Формат фоновой очереди не меняем.
  if(!current||(changedDate&&current.date!==editSnapshot.date&&current.date!==date)||
      (edits.size&&JSON.stringify(current.items)!==editSnapshot.items)){
    $('#ferr').textContent=tr('Запись изменилась. Закрой форму и открой тренировку заново.');
    return null;
  }
  const changes=new Map();
  for(const [i,raw] of edits){
    const result=inspectWorkoutRowEdit(current.items[i],raw);
    if(!result.delta)return rejectBoundedField(editSnapshot.rows[i].row,result.field,result.message);
    const {delta}=result;
    if(Object.keys(delta).length)changes.set(i,delta);
  }
  if((!changedDate||date===current.date)&&!changes.size){closeOv($('#ov'));return null}
  const next={...current};
  if(changedDate)next.date=date;
  if(changes.size)next.items=current.items.map((item,i)=>changes.has(i)?{...item,...changes.get(i)}:item);
  return next;
}
function workoutEditDiffs(){
  const edits=boundedEditIntent();
  if(!edits)return [];
  const diffs=[],date=$('#fd');
  if(date.value&&date.value!==editSnapshot.date)
    diffs.push({input:date,kind:'date',before:editSnapshot.date,after:date.value});
  for(const [i,raw] of edits){
    const original=editSnapshot.originalItems[i],row=editSnapshot.rows[i].row;
    const {delta}=inspectWorkoutRowEdit(original,raw);
    if(!delta)continue;
    for(const [key,kind,selector] of [['w','weight','.fw'],['n','note','.fn']])
      if(key in delta)diffs.push({input:row.querySelector(selector),kind,before:original[key],after:delta[key]});
  }
  return diffs;
}
watchWorkoutEditDiff($('#ov'),workoutEditDiffs);
function openFreshWorkout(open){
  if(!canWrite)return;
  if(liveActive()){openLive();return}
  const blocked=()=>flash('Не удалось проверить черновик. Новая запись не открыта.');
  const result=ls.read('lia_draft');
  if(!result.ok){blocked();return}
  const raw=result.value;
  if(raw===null){open();return}
  let draft;
  try{draft=JSON.parse(raw)}catch(e){blocked();return}
  if(!draft||!Number.isFinite(draft.t)||!Array.isArray(draft.rows)||!draft.rows.length||
    !draft.rows.every(row=>row&&typeof row==='object'&&typeof row.sel==='string')){
    blocked();return
  }
  if(draftExpired(draft.t)){open();return}
  const currentProfile=profile();
  flash('Есть незавершённый черновик. Сначала продолжи его.',{label:'Продолжить черновик',fn:()=>{
    const latest=ls.read('lia_draft');
    if(!canWrite||profile()!==currentProfile||liveActive()||document.querySelector('.ov.on')||
      !latest.ok||latest.value!==raw||draftExpired(draft.t)){blocked();return}
    openEd(null);
  }});
}
function openEd(w,copy,pre,hook,calendar=null){
  saveHook=hook||null;
  calendarForm=calendar;
  editId=w&&!copy?w.id:null;
  $('#ov').dataset.mode=editId?'edit':'create';
  $('#dt').textContent=editId?'Изменить тренировку':workoutFormTitle();
  $('#fd').value=editId?w.date:calendar?.date??today();
  for(const [id,k] of watchFields)$(id).value=editId&&w[k]>0?w[k]:'';
  $('#fg').value=w?.gym||([...W].sort((a,b)=>a.date<b.date?1:-1)[0]?.gym||'');renderGymPick();
  $('#fc').disabled=!!editId;
  $('#fc').innerHTML='<option value="">— пусто —</option>'+[...W].sort((a,b)=>a.date<b.date?1:-1).slice(0,30).map(x=>`<option value="${esc(x.id)}">${esc(dShort(x.date)+' '+gymName(x.gym)+': '+(x.items||[]).slice(0,2).map(i=>i.ex).join(', '))}</option>`).join('');
  const items=w?(w.items||[]).map(it=>({...it,wt:wtOf(it)})):[pre?{ex:pre}:{}];
  $('#rows').replaceChildren(...items.map(workoutRow));renum();initRows();$('#ferr').textContent='';
  editSnapshot=editId?snapshotEdit(w):null;for(const row of $('#rows').children)refreshDumbbells(row);
  // на телефоне не открываем сразу клавиатуру/календарь — фокус на заголовок окна
  $('#qmsg').textContent='Можно несколько упражнений через «;». На iPhone диктовать можно и кнопкой микрофона на клавиатуре.';$('#qin').value='';
  if(!w&&!pre&&(calendar?(calendar.draft&&loadDraft(calendar.draft)):loadDraft()))$('#qmsg').textContent='Восстановлен незаконченный черновик тренировки.';
  openOv($('#ov'));(mob.matches?$('#dt'):$('#fd')).focus({preventScroll:true});
}
const readManualDraft=()=>{try{return {raw:localStorage.getItem('lia_draft')}}catch{return null}};
const draftChanged=()=>({ru:'Черновик изменился в другой вкладке. Новые данные не заменят его.',en:'The draft changed in another tab. Your new information will not replace it.',de:'Der Entwurf wurde in einem anderen Tab geändert. Neue Daten ersetzen ihn nicht.'}[getLang()]);
function calendarDateOffer(date){
  if(!canWrite||!date||date>today()||W.some(w=>w.date===date))return null;
  if(jSp!=='strength'&&(jSp!=='all'||!onlyGym(PR)))return null;
  const from=$('#jf').value,to=$('#jt').value;
  if(from&&date<from||to&&date>to)return null;
  if(liveActive())return {mode:'live'};
  const stored=readManualDraft(),d=stored&&inspectJournalDraft(stored.raw);
  if(d?.kind==='none')return {mode:'create'};
  if(d?.kind==='draft')return {mode:'draft',date:d.draft.date};
  return {mode:'blocked'};
}
function openCalendarDate(date,mode){
  if(calendarDateOffer(date)?.mode!==mode){render();return false;}
  if(mode==='live'){openLive();return true;}
  const stored=readManualDraft(),d=stored&&inspectJournalDraft(stored.raw);
  if(mode==='create'&&d?.kind!=='none'||mode==='draft'&&d?.kind!=='draft'||!stored){render();return false;}
  if(mode!=='create'&&mode!=='draft')return false;
  const draft=mode==='draft'?d.draft:null,original=stored.raw;
  openEd(null,false,undefined,null,{date,draft,original,expected:original});
  calendarFormRoute={hash:location.hash,mode,original};
  return true;
}
function reopenWorkoutForm(w){
  const [tab,query]=location.hash.slice(1).split('?'),p=new URLSearchParams(query);
  if(tab==='journal'&&p.get('view')==='calendar'&&p.get('form')==='workout'){
    const {day}=journalCalendarAddress(p,today()),offer=calendarDateOffer(day);
    if(offer?.mode==='create')openCalendarDate(day,'create');
    // Forward may reopen the same explicitly resumed draft, never a different one.
    else if(offer?.mode==='draft'&&calendarFormRoute?.hash===location.hash&&
      calendarFormRoute.mode==='draft'&&readManualDraft()?.raw===calendarFormRoute.original)openCalendarDate(day,'draft');
    return;
  }
  openEd(w);
}
function clearWorkoutDraft(){
  if(editId)return;
  if(!calendarForm){ls.del('lia_draft');return;}
  if(readManualDraft()?.raw!==calendarForm.expected)return;
  if(calendarForm.original===null)ls.del('lia_draft');
  else if(calendarForm.original!==calendarForm.expected)ls.set('lia_draft',calendarForm.original);
}
const mob=matchMedia('(max-width:700px)');
const addLabel=()=>{$('#add .lab').textContent=document.documentElement.dataset.tab==='journal'?'Записать':document.documentElement.dataset.tab==='body'&&mob.matches?'Записать замер':'Записать тренировку'};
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
$('#jlive').onclick=()=>{const menu=$('#jlive').closest('details');menu.open=false;menu.querySelector('summary').focus();pickSport('start')};$('#jpast').onclick=()=>pickSport('past');
{let lastY=0;const compactButton=()=>{const y=scrollY+$('#appView').scrollTop,h=document.documentElement;if(y>lastY+8&&y>160)h.classList.add('fabmin');else if(y<lastY-16||y<160)h.classList.remove('fabmin');if(Math.abs(y-lastY)>8)lastY=y};
  addEventListener('scroll',compactButton,{passive:true});$('#appView').addEventListener('scroll',compactButton,{passive:true})}
$('#addrow').onclick=()=>{$('#rows').append(workoutRow());renum();fillMc($('#rows').lastElementChild);const r=$('#rows').lastElementChild;r.classList.add('rin');r.scrollIntoView({block:'nearest',behavior:RM()?'auto':'smooth'});r.querySelector('select').focus({preventScroll:true})};
$('#rows').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.classList.contains('rm')){const row=b.closest('.row');if(RM()){row.remove();renum()}else{row.classList.add('rout');setTimeout(()=>{row.remove();renum()},200)}}
  else if(b.dataset.st){const inp=b.parentElement.querySelector('input'),d=+b.dataset.st;const v=Math.max(0,Math.round(((num(inp.value)||0)+d)*100)/100);inp.value=fmt(v);if(inp.classList.contains('fw'))refreshDumbbells(b.closest('.row'));
    inp.classList.remove('bump');void inp.offsetWidth;inp.classList.add('bump')}
  else if(b.dataset.wt){for(const x of b.parentElement.children)x.setAttribute('aria-pressed',x===b);refreshDumbbells(b.closest('.row'));saveDraft()}
  else if(b.dataset.fnd){const r=b.closest('.row');r.dataset.nd=b.dataset.fnd;r.dataset.ndTouched='1';refreshDumbbells(r);saveDraft()}
  else if(b.dataset.mv){const row=b.closest('.row'),to=b.dataset.mv==='-1'?row.previousElementSibling:row.nextElementSibling;if(!to)return;b.dataset.mv==='-1'?to.before(row):to.after(row);renum();b.focus();saveDraft()}});
$('#rows').addEventListener('input',e=>{const p=e.target.closest('[aria-invalid]');if(p)p.removeAttribute('aria-invalid');if(e.target.matches('.fw,.exn,.fn')){const row=e.target.closest('.row');if(e.target.matches('.exn')){delete row.dataset.nd;delete row.dataset.ndTouched}refreshDumbbells(row)}});
$('#rows').addEventListener('change',e=>{
  if(!e.target.classList.contains('exs'))return;
  const row=e.target.closest('.row'),v=e.target.value;
  const old=editSnapshot?.byRow.get(row);delete row.dataset.nd;delete row.dataset.ndTouched;if(old?.item.ex===v&&(old.item.nd===1||old.item.nd===2))row.dataset.nd=String(old.item.nd);
  if(old?.sets)old.sets.box.hidden=v!==old.item.ex;
  row.classList.toggle('new',v==='__new');
  if(v==='__new'){row.querySelector('.hint').textContent='';refreshDumbbells(row);row.querySelector('.exn').focus();return}
  row.querySelector('.hint').textContent=hintFor(v);
  const l=lastUse(v)||live(W).flatMap(w=>w.items||[]).reverse().find(i=>i.ex===v);
  const defaultWt=catalogOf(v)?.wt||'total', standard=weightPolicy({ex:v,wt:defaultWt}).standard;
  const selectedWt=old?.item.ex===v?wtOf(old.item):standard?defaultWt:l?wtOf(l):defaultWt;
  setWt(row,selectedWt,v);
  if(l){
    const f=row.querySelector('.fw'),fs=row.querySelector('.fs'),fr=row.querySelector('.fr');
    if(!f.value&&!fs.value&&!fr.value){if(l.w!=null&&wtOf(l)===selectedWt)f.value=fmt(l.w);if(l.s)fs.value=l.s;if(l.r)fr.value=l.r;
      for(const i of [f,fs,fr])i.closest('.stp').removeAttribute('aria-invalid')}}
  refreshDumbbells(row);
});
$('#fgp').addEventListener('click',e=>{const b=e.target.closest('[data-pg]');if(!b)return;
  if(b.dataset.pg){$('#fg').value=b.dataset.pg;renderGymPick(false)}
  else{$('#fg').value='';renderGymPick(true);$('#fg').focus()}
  $('#fg').dispatchEvent(new Event('change'))});
$('#fg').addEventListener('change',()=>{for(const r of $('#rows').children){const v=r.querySelector('.exs').value;if(v&&v!=='__new')r.querySelector('.hint').textContent=hintFor(v)}});
$('#fc').onchange=e=>{const w=W.find(x=>x.id===e.target.value);if(w){$('#rows').replaceChildren(...(w.items||[]).map(it=>workoutRow({...it,wt:wtOf(it)})));renum();initRows();if(!$('#fg').value){$('#fg').value=w.gym;renderGymPick()}}};
function workoutFromFields(date,gym){
  const current=editId&&W.find(w=>w.id===editId);
  if(editId&&(!current||JSON.stringify(current)!==editSnapshot?.initial)){
    $('#ferr').textContent=tr('Запись изменилась. Закрой форму и открой тренировку заново.');return;
  }
  let bad='',firstBad=null;
  for(const x of $('#rows').querySelectorAll('[aria-invalid]'))x.removeAttribute('aria-invalid');
  const items=[...$('#rows').children].map((r,i)=>{
    const sel=r.querySelector('.exs').value,isNew=sel==='__new';
    const ex=isNew?r.querySelector('.exn').value.trim():sel;
    const old=editSnapshot?.byRow.get(r),item=old?.item;
    if(old&&ex===item.ex){
      const raw=Object.fromEntries(Object.entries(editRowValues(r)).filter(([k,v])=>v!==old.values[k]));
      const result=inspectWorkoutRowEdit(item,raw);
      if(!result.delta){bad=result.message;firstBad=r.querySelector(result.field);return null}
      const d=result.delta,fs=r.querySelector('.fs'),fl=r.querySelector('.fl');
      if(fs.value!==old.s){
        if(item.sets?.length||!Number.isInteger(num(fs.value))||num(fs.value)<=0){
          bad=tr('Проверь поля:')+' '+tr('Подходы');firstBad=fs;return null;
        }
        d.s=num(fs.value);
      }
      if(fl.value!==old.l)d.l=fl.value.trim();
      if(mcOf(r)!==old.mc)d.mc=mcOf(r);
      if(readWt(r,ex)!==old.wt)d.wt=readWt(r,ex);
      const {value:nd}=manualDumbbells(r);if(nd&&nd!==item.nd&&(r.dataset.ndTouched||d.wt))d.nd=nd;
      const next=patchItem(item,d);
      if(!old.sets?.dirty())return next;
      const sets=old.sets.read();
      if(!sets){bad=tr('Проверь поля:')+' '+tr('Подходы');return null}
      return patchSets(next,sets);
    }
    if(old&&!ex){bad=tr('Проверь поля:')+' '+tr('Упражнение');firstBad=r.querySelector('.exs');return null}
    if(!ex){if(isNew){bad=`Впиши название нового упражнения (№${i+1})`;firstBad=firstBad||r.querySelector('.exn')}return null}
    const s=num(r.querySelector('.fs').value),rp=num(r.querySelector('.fr').value);
    if(!s||!rp){bad=bad||`Укажи ${!s&&!rp?'подходы и повторы':!s?'подходы':'повторы'} у «${ex}»`;
      for(const [v,c] of [[s,'.fs'],[rp,'.fr']])if(!v){r.querySelector(c).closest('.stp').setAttribute('aria-invalid','true');firstBad=firstBad||r.querySelector(c)}
      return null}
    const note=r.querySelector('.fn').value;
    const fields={ex,m:isNew?false:knownM.has(ex)?!!knownM.get(ex):['mc','pl','cb','sm'].includes(catalogOf(ex)?.eq),s:Math.round(s),r:Math.round(rp),w:num(r.querySelector('.fw').value),
      wt:readWt(r,ex),l:r.querySelector('.fl').value.trim(),v:'',n:note.trim()};
    if(mcOf(r)&&mcOf(r)!==old?.mc)fields.mc=mcOf(r);
    const {value:nd}=manualDumbbells(r);if(nd)fields.nd=nd;
    if(!old)return newWorkoutItem(fields);
    if(fields.l===old.l)fields.l='';
    if(readWt(r,ex)===old.wt)fields.wt=catalogOf(ex)?.wt||'total';
    if(fields.wt!=='arm')delete fields.nd;
    return replaceExercise(item,fields);
  }).filter(Boolean);
  if(bad){$('#ferr').textContent=bad;firstBad&&firstBad.focus();return}
  if(!date){$('#ferr').textContent='Укажи дату';return}
  if(!gym&&(!current||editSnapshot.gym!==gym)){$('#ferr').textContent=$('#fg').hidden?'Выбери зал — от него зависит прогресс на тренажёрах':'Впиши название нового зала';($('#fg').hidden?$('#fgp button'):$('#fg')).focus();return}
  if(!items.length){$('#ferr').textContent='Добавь хотя бы одно упражнение';return}
  const id=editId||('w-'+date+'-'+Date.now().toString(36));
  const next=watchOf(current?{...current,date,items}:{id,date,gym,items});
  if(current&&$('#fg').value!==editSnapshot.gym)next.gym=gym;
  if(current&&JSON.stringify(next)===editSnapshot.initial){closeOv($('#ov'));return null}
  return next;
}
$('#form').addEventListener('submit',e=>saveFromHeader(e,()=>{
  const editor=$('#ov');
  if(!editor.classList.contains('on')||editor.classList.contains('out'))return;
  const date=$('#fd').value,edits=boundedEditIntent();
  const nw=edits?applyBoundedEdit(date,edits):workoutFromFields(date,$('#fg').value.trim());
  if(!nw)return;
  if(editId&&editSnapshot.rows.some(({row,item})=>{
    if(!row.isConnected)return false;
    const sel=row.querySelector('.exs').value;
    return item.ex!==(sel==='__new'?row.querySelector('.exn').value.trim():sel);
  })&&!confirm(tr('Заменить упражнение? Вариант, техника и отдельные подходы прежнего упражнения будут удалены.')))return;
  if(calendarForm&&readManualDraft()?.raw!==calendarForm.expected){$('#ferr').textContent=draftChanged();return}
  const id=nw.id,wasEdit=!!editId,hook=saveHook;
  if(!record({t:'up',w:nw},$('#ferr')))return;
  saveHook=null;editSnapshot=null;
  if(calendarForm){
    if(readManualDraft()?.raw===calendarForm.expected)ls.del('lia_draft');
    calendarForm=null;calendarFormRoute=null;
    // Keep the selected calendar URL instead of the legacy unconditional #journal.
    closeOv($('#ov'),false,true);
    requestAnimationFrame(()=>journalCalendar.focusEntry(id));
  }else{if(!edits)ls.del('lia_draft');closeOv($('#ov'));location.hash=hook?'program':'journal';}
  if(hook)hook(nw);
  receipt(wasEdit?'Тренировка обновлена':'Тренировка записана 💪');
  const prs=prsOf(live(W),nw);

  for(const p of prs.slice(0,3))flash(`🏆 Рекорд: ${p.ex} — ${prTxt(p)}`);
  requestAnimationFrame(()=>{const c=document.querySelector(`.wkc[data-id="${CSS.escape(id)}"]`);if(c){c.classList.remove('hl');void c.offsetWidth;c.classList.add('hl');c.scrollIntoView({block:'nearest',behavior:RM()?'auto':'smooth'})}})
}));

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
  let parsed;
  try{parsed=readBackup(JSON.parse(await f.text()),W)}
  catch(err){flash('Это не похоже на файл резервной копии дневника.');e.target.value='';return}
  e.target.value='';
  // F2: проверка и предпросмотр до любых записей; замена — одной транзакцией с точкой отмены
  const snapshot=()=>({workouts:W,body:B,muscles:M,machines:MC,profile:PR,food:FD,water:WA});
  const state=structuredClone(snapshot()),previewBase=remoteBase();
  const P=restorePreview({state,parsed,unsynced:pend.length,connected:!!tok},t);
  P.ok='Заменить';
  P.html=`<table><thead><tr><th></th><th class="n">${esc(tr('Сейчас'))}</th><th class="n">${esc(tr('В копии'))}</th></tr></thead><tbody>${P.rows.map(([l,a,b])=>`<tr><td>${esc(l)}</td><td class="n">${a}</td><td class="n">${b}</td></tr>`).join('')}</tbody></table>`;
  openFix(P,()=>restoreLock(async()=>{
    if(remoteBase()!==previewBase||JSON.stringify(state)!==JSON.stringify(snapshot())){
      flash(restoreFail('tab'));return false;
    }
    const tx=planRestore({ls,state:structuredClone(state),op:parsed.op,local:parsed.local,base:previewBase});
    const r=await commitLocalRestore(tx,{saveUndo:u=>undoSt.put(u)});
    if(!r.ok){flash(restoreFail(r.reason));return false}
    restoreHeld=false;adopt(tx.op);if(Object.keys(tx.next).length)touchLocal();await refreshRestoreUi();
    flash(t('Копия загружена. Тренировок: {0}.',W.length),{label:tr('Вернуть'),fn:undoRestore});
    return true}))};
// Пять разделов, внутри — подразделы (вкладки-чипы над содержимым)
const GROUPS=[['today',[['progress','Сегодня']]],
  ['train',[['journal','Журнал'],['program','Программы'],['library','Упражнения'],['other','Новая тренировка']]],
  ['food',[['food','Дневник'],['recipes','Рецепты']]],
  ['progress',[['sports','Общий'],['growth','Силовые'],['muscles','Мышцы'],['recovery','Восстановление'],['body','Вес и замеры'],['steps','Шаги']]],
  ['profile',[['profile','Профиль'],['health','Здоровье'],['supps','Добавки и витамины'],['cycle','Цикл']]]];
const TABS=GROUPS.flatMap(g=>g[1].map(x=>x[0])),grpOf=t=>GROUPS.find(g=>g[1].some(x=>x[0]===t));
// Факты самочувствия открываются в отдельном подразделе.
function progressSports(range,sport,hasData,training){
  return hasData?sportProgressHTML(W,PR,today(),lastBW(),sport,range,training):'';
}
function showTab(){const h=location.hash.slice(1).split('?')[0],t=TABS.includes(h)?h:'progress',prev=document.documentElement.dataset.tab;document.documentElement.dataset.tab=t;addLabel();
  for(const n of TABS){const el=$('#tab-'+n);const was=el.hidden;el.hidden=t!==n;if(t===n&&was){el.classList.remove('tabin');void el.offsetWidth;el.classList.add('tabin');clearTimeout(el._tt);el._tt=setTimeout(()=>el.classList.remove('tabin'),700)}}
  if(t==='body')for(const sv of [$('#bw')]){delete sv.dataset.drawn;sv._draw&&sv._draw()}
  if(t==='body')renderPhotos();
  if(t==='food'){const c=$('#fch');if(c){delete c.dataset.drawn;c._draw&&c._draw()}}
  if(t==='muscles'){const c=$('#mch');if(c){delete c.dataset.drawn;c._draw&&c._draw()}}
  if(['cycle','supps','health','recovery'].includes(t))renderWellness(t);
  if(t==='profile')renderProfile();
  const gymC=gymInCtx(),[g,all]=grpOf(t),subs=all.filter(([k])=>(k!=='cycle'||PR.sex==='f'||t==='cycle')&&k!=='other'&&(gymC||!['program','growth','muscles'].includes(k)||k===t));
  for(const a of document.querySelectorAll('a[data-grp]')){const on=a.dataset.grp===g;a.setAttribute('aria-current',on?'page':'false');if(on)a.setAttribute('href','#'+t)}
  const sn=$('#subnav');sn.hidden=subs.length<2;
  if(subs.length>1)setHTML($('#subw'),subs.map(([k,l])=>`<a class="subLink" href="#${k}" aria-controls="tab-${k}"${k===t?' aria-current="page"':''}>${l}</a>`).join(''));
  {const w=$('#subw'),c=w.querySelector('[aria-current=page]');if(c&&!sn.hidden){const l=c.offsetLeft-w.offsetLeft;if(l<w.scrollLeft||l+c.offsetWidth>w.scrollLeft+w.clientWidth)w.scrollLeft=Math.max(0,l-16)}}
  shell.layout(t,g);
  if(t==='sports'&&prev!=='sports')requestAnimationFrame(()=>{const map=$('#jheat .hmwrap');if(map)map.scrollLeft=map.scrollWidth});
  if(t==='progress'&&window._ro){const c=$('#ch');if(c){delete c.dataset.drawn;window._ro.disconnect();window._ro.observe(c)}}}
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
$('#gper').addEventListener('click',e=>{const b=e.target.closest('[data-gp]');if(!b)return;if(b.dataset.gp==='prog'){$('#gonly').checked=true;render();return}$('#gonly').checked=false;gPer=b.dataset.gp;try{localStorage.setItem('lia_gper',gPer)}catch(x){}
  if(gPer==='custom'&&!gpF){gpF=addDays(today(),-182);gpT=today()}render()});
for(const id of ['gp_f','gp_t'])$('#'+id).addEventListener('change',()=>{gpF=$('#gp_f').value;gpT=$('#gp_t').value;try{localStorage.setItem('lia_gpf',gpF);localStorage.setItem('lia_gpt',gpT)}catch(x){}render()});
function flash(t,act,{insideModal=false}={}){const el=document.createElement('div');el.className='msg';el.textContent=t;
  if(act){const b=document.createElement('button');b.type='button';b.textContent=act.label;el.append(' ',b);el.classList.add('has-act');
    b.onclick=()=>{act.fn();clearTimeout(tm);el.remove()}}
  // An actionable notice in a modal belongs in its focus order, not over the Save button.
  const modal = insideModal && act && $('.ov.on[aria-modal="true"]:not([inert],.out) > .dlg');
  if (modal) {
    const footer = modal.querySelector(':scope > :is(.dfoot,.lvbacts,.lvfoot)');
    el.classList.add('modal-msg');
    el.setAttribute('role','status');
    modal.insertBefore(el,footer);
  } else $('#msg').appendChild(el);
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
  $('#appView').prepend(b)}
// тестовая версия (/test/): видно сразу, что это не основной дневник
else if(isTestBuild){const b=document.createElement('div');b.className='demobar testbar';b.setAttribute('role','note');
  // основная версия: из /test/ — соседняя папка, с отдельного адреса TEST (#126) — GitHub Pages
  const STABLE_APP=location.pathname.includes('/test/')?'../../app/':'https://likreina.github.io/lia_fit/app/';
  b.innerHTML=`<div class="wrap"><p><b>Тестовая версия.</b> <span class="dbx">Записи хранятся отдельно от основного дневника.</span></p><a class="primary" href="${esc(STABLE_APP)}">Основная версия</a></div>`;
  $('#appView').prepend(b)}
const draftExpired=t=>Date.now()-t>36*3600e3;
const ls={read:k=>{try{return {ok:true,value:localStorage.getItem(k)}}catch(e){return {ok:false}}},get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v);return true}catch(e){return false}},del:k=>{try{localStorage.removeItem(k)}catch(e){}}};
// F2: незавершённая замена копией (вкладку закрыли посреди записи) доводится по журналу до чтения дневника
const restoreRecovered=(()=>{const raw=ls.get(TX_KEY);let id=null;try{id=JSON.parse(raw||'null')?.id}catch{}const dir=recover(ls);return dir?{dir,id}:null})();
let tok=ls.get('lia_tok')||'',pend=[],queueBlocked=false;
try{pend=JSON.parse(ls.get('lia_pend')??'[]');if(!Array.isArray(pend)||pend.some(o=>!o||typeof o.t!=='string'))throw new Error('queue')}
catch{queueBlocked=true;pend=[]}
const needsPayload=pend.some(o=>o.t==='restore-ref');
if(ls.get(TX_KEY))queueBlocked=true;
// стартовых данных в коде нет: до первой загрузки из GitHub дневник пуст (публичный код — без личных записей)
const SEED0=[],BSEED0=[];
try{const r=ls.get(KEY);W=r?JSON.parse(r):SEED0}catch(e){W=SEED0}
try{const r=ls.get(KEY+'_body');B=r?JSON.parse(r):BSEED0}catch(e){B=BSEED0}
try{M=JSON.parse(ls.get(KEY+'_mus')||'{}')||{}}catch(e){M={}}
try{MC=JSON.parse(ls.get(KEY+'_mc')||'[]')||[]}catch(e){MC=[]}
try{const x=JSON.parse(ls.get(KEY+'_nut')||'{}')||{};PR=x.profile||{};FD=x.food||[];WA=x.water||{};if(PR.acts!=null)PR={...PR,acts:cleanActs(PR.acts).acts}}catch(e){}
const largeKey=GH.r+'/'+GH.p;
let large=!isDemo&&ls.get('lia_large')===largeKey;
// F2: точка отмены замены копией — в localStorage, а если не помещается, в IndexedDB
const undoSt=undoStore(ls,isDemo?null:u=>largeDiary('restore-undo:'+largeKey,u));
let hasUndo=false,restoreHeld=false,undoQ=Promise.resolve();
// F5: снимок мог отстать от очереди (квота). Очередь применяется заново — правки не теряются.
if(!large&&!needsPayload&&pend.length){
  try{const r=replayQueue({workouts:W,body:B,muscles:M,machines:MC,profile:PR,food:FD,water:WA},pend,applyOps);
    W=r.workouts;B=r.body;M=r.muscles||{};MC=r.machines||[];PR=r.profile||{};FD=r.food||[];WA=r.water||{};
    if(PR.acts!=null)PR={...PR,acts:cleanActs(PR.acts).acts}}
  catch{queueBlocked=true}}
setGymNames(PR.gymNames)
let warned=false;
async function persistBase(state,size,force=false){
  if(isDemo)return;
  const bytes=size??new TextEncoder().encode(JSON.stringify(state)).length;
  if(storageWarning(bytes)&&!warned){
    warned=true;
    flash(tr('Дневник близок к ограничению GitHub. Сохрани резервную копию.'));
  }
  if(!large&&!force&&bytes<1024*1024)return;
  try{
    await largeDiary(largeKey,state);
    if(!large){
      // F5: места нет даже под отметку — база уже в IndexedDB, место освобождает старый снимок;
      // не вышло и после этого — снимок возвращается, режим не меняется
      if(!ls.set('lia_large',largeKey)){
        const snap=SNAPSHOT_PARTS.map(x=>[x,ls.get(KEY+x)]);
        dropSnapshot(ls,KEY);
        if(!ls.set('lia_large',largeKey)){for(const [x,v] of snap)if(v!=null)ls.set(KEY+x,v);throw new Error('cache')}
      }
      // база теперь в IndexedDB: старый снимок в localStorage только занимает квоту
      dropSnapshot(ls,KEY);
    }
    large=true;
  }catch(e){localFailed=true;throw e}
}
const cache=()=>large||writeSnapshot(ls,KEY,{workouts:W,body:B,muscles:M,machines:MC,profile:PR,food:FD,water:WA}),
  // F5: подтверждённое состояние должно лежать на устройстве до того, как очередь будет очищена.
  // Если localStorage переполнен, база переносится в IndexedDB; иначе очередь остаётся как есть.
  keepConfirmed=async base=>{if(!cache())await persistBase(base,undefined,true)};
function setSt(t,bad){if(isDemo){t='Пример · ничего не сохраняется';bad=false}const e=$('#st');e.textContent=t;e.title=t+' — нажми, чтобы настроить запись';e.className='st'+(bad?' bad':'');e.dataset.s=bad?'bad':/…$/.test(t)?'busy':'ok';
  shell.status({text:t,pending:pend.length,local:t==='Сохраняю…',bad,demo:isDemo,connected:!!tok})}
W=migrate(W)[0];
let afterSync=null,restoring=false,syncing=false,again=false,lastSync=0,rem=null,syncT=0;
function queueCurrent(){return (ls.get('lia_pend')??'[]')===encodeQueue(pend)}
function ack(n){
  if(!queueCurrent()){localFailed=true;throw new Error('queue changed')}
  const remaining=pend.slice(n);
  if(!ls.set('lia_pend',encodeQueue(remaining))){localFailed=true;throw new Error('queue')}
  const confirmed=pend.slice(0,n);
  pend=remaining;
  for(const op of confirmed)if(op.staged&&!remaining.some(o=>o.rid===op.rid))releaseReplacement(largeKey,op.rid).catch(()=>{});
}
// F2: после собственной успешной записи версия облака сменилась этим же устройством — замена копией остаётся поверх неё
function rebaseHeld(from,to){
  if(to)ls.set('lia_rsha',to);
  if(!from||!to||from===to)return;
  const next=pend.map(o=>guarded(o)&&o.base===from?{...o,base:to}:o);
  if(next.every((o,i)=>o===pend[i]))return;
  if(!queueCurrent()||!ls.set('lia_pend',encodeQueue(next))){localFailed=true;throw new Error('queue')}
  pend=next;
}
async function sync(){
  if(queueBlocked){setSt('Не удалось сохранить на устройстве',true);return}
  if(syncing||restoring){again=true;return}syncing=true;setSt('Синхронизация…');
  try{
    // Быстрый путь: дневник уже скачан в этой вкладке — пишем изменения сразу поверх известной версии
    // (один запрос вместо двух и без скачивания всего файла). Если файл успел поменяться
    // с другого устройства, GitHub ответит конфликтом — тогда обычный путь: скачать, слить, записать.
    if(!queueCurrent()){localFailed=true;throw new Error('queue changed')}
    let done=false,held=false;
    if(tok&&rem&&pend.length&&!conflictOf(pend,rem.sha)){const n0=pend.length,next=applyRemoteOps(structuredClone(rem.state),pend),from=rem.sha;
      try{const ns=await putRemote(tok,next,rem.sha);
        if(ns){await persistBase(next);rem={sha:ns,state:next};await keepConfirmed(next);ack(n0);rebaseHeld(from,ns);lastSync=Date.now();
          localFailed=false;setSt(pend.length?'Сохраняю…':'Сохранено · '+new Date().toLocaleTimeString(locale(),{hour:'2-digit',minute:'2-digit'}));done=true}}
      catch(e){if(e.status!==409&&e.status!==422)throw e}
      if(!done)rem=null}
    for(let k=0;!done&&k<3;k++){
      const {data,sha,unchanged,bytes}=await getRemote(tok,!pend.length&&rem?.sha);
      if(unchanged){
        lastSync=Date.now();if(tok)ls.set('lia_rsha',sha);
        if(pend.length){again=true;break}
        setSt('Сохранено · '+new Date().toLocaleTimeString(locale(),{hour:'2-digit',minute:'2-digit'}));break;
      }
      if(!data&&(large||W.length||B.length||pend.length))throw new Error('Existing diary unavailable');
      // F2: копия загружена поверх версии base; если файл с тех пор изменили на другом устройстве — не перезаписывать молча
      if(data&&tok&&conflictOf(pend,sha)){const first=!restoreHeld;held=true;restoreHeld=true;refreshRestoreUi();
        setSt(tr('Копия не отправлена: дневник в облаке изменился на другом устройстве'),true);
        if(first)flash(tr('Копия не отправлена: дневник в облаке изменился на другом устройстве. Можно вернуть прежний дневник или всё равно заменить облачный.'),{label:tr('Решить'),fn:()=>openActions()});break}
      // правки, сделанные пока идёт запись, не теряются: из очереди убираем только отправленные
      const n0=pend.length;
      const base=data?{workouts:data.workouts,body:data.body||B,muscles:data.muscles||M,machines:data.machines||MC,profile:data.profile||PR,food:data.food||FD,water:data.water||WA}:{workouts:W,body:B,muscles:M,machines:MC,profile:PR,food:FD,water:WA};
      const next=data?applyRemoteOps(base,pend):base;const [mw,mch]=migrate(next.workouts);next.workouts=mw;
      if(!tok){if(data){await persistBase(base,bytes);W=next.workouts;B=next.body;M=next.muscles||{};MC=next.machines||[];setNut(next);cache();render()}
        setSt(pend.length?'Изменения не отправлены — подключи запись':data?'Только просмотр · подключить запись':'Данных пока нет — подключи запись',!!pend.length);break}
      let nsha=sha;
      if(!data||pend.length||!data.body||mch){try{nsha=await putRemote(tok,next,sha)}catch(e){if(e.status===409||e.status===422){continue}throw e}}
      await persistBase(next);
      rem=nsha?{sha:nsha,state:structuredClone(next)}:null;
      const later=pend.slice(n0),cur=later.length?applyRemoteOps(next,later):next;
      W=cur.workouts;B=cur.body;M=cur.muscles||{};MC=cur.machines||[];setNut(cur);await keepConfirmed(next);ack(n0);rebaseHeld(sha,nsha);render();lastSync=Date.now();
      localFailed=false;setSt(pend.length?'Сохраняю…':'Сохранено · '+new Date().toLocaleTimeString(locale(),{hour:'2-digit',minute:'2-digit'}));done=true;break}
    if(tok&&!done&&!held&&pend.length&&!again)throw new Error('Conflict');
  }catch(e){
    rem=null;
    setSt(e instanceof WorkoutConflict?tr('Конфликт тренировки. Правка осталась на устройстве, облачная версия не изменена.'):e.status===413?tr('Дневник превышает ограничение GitHub. Сохрани резервную копию.'):localFailed?'Не удалось сохранить на устройстве':e.status===401||e.status===403?'Ключ доступа не подошёл — нажми, чтобы проверить':e.status===404?`Нет доступа к ${GH.r} — дай ключу доступ, изменения пока на устройстве`:navigator.onLine===false?'Нет интернета — всё сохранено на телефоне, отправлю позже':'GitHub не отвечает — всё сохранено на устройстве',true)}
  syncing=false;if(afterSync){const resume=afterSync;afterSync=null;resume();return}if(again){again=false;sync()}else{if(rem)vaultSync();setTimeout(()=>maybeOnboard(),300)}
}
// Личные данные между устройствами — зашифрованным «сейфом» в анкете (см. vault.js)
let vBusy=false,vTimer=0;
async function vaultSync(){if(!tok||vBusy||syncing)return;vBusy=true;
  try{const r=await reconcile(tok,PR.vault);
    if(r?.pulled){render();renderOverview();const t=document.documentElement.dataset.tab;if(['cycle','supps','health','recovery'].includes(t))renderWellness(t);showTab();flash('Личные данные подтянуты с другого устройства')}
    else if(r?.push)change({t:'prof',p:{vault:r.push}});
    else if(r?.failed)console.warn('vault: не удалось расшифровать — другой ключ')}
  catch(e){console.warn('vault',e)}finally{vBusy=false}}
setOnTouch(()=>{clearTimeout(vTimer);vTimer=setTimeout(vaultSync,1200)});
// повреждённые записи «другой тренировки» пропускаются только при показе: в GitHub они остаются как были (#123)
let badNote='';
const setNut=n=>{PR=n.profile||{};if(PR.acts!=null){const c=cleanActs(PR.acts);if(c.bad){PR={...PR,acts:c.acts};const t=`Пропущено повреждённых блоков в других тренировках: ${c.bad}. В дневнике ничего не изменено.`;if(t!==badNote){badNote=t;setTimeout(()=>flash(t),0)}}}setGymNames(PR.gymNames);FD=n.food||[];WA=n.water||{}};
const demoNotice=()=>tr('Демо. Изменение исчезнет после перезагрузки.');
let localFailed=false;
function receipt(message,action){
  if(localFailed) return flash(tr('Не удалось сохранить на устройстве'));
  localReceipt(message,action);
}
function localReceipt(message,action){
  flash(isDemo?demoNotice():message,action);
}
function record(op,error){
  if(change(op,true)) return true;
  error.textContent=tr('Не удалось сохранить на устройстве');
  return false;
}
const moveBase=()=>persistBase({workouts:W,body:B,muscles:M,machines:MC,profile:PR,food:FD,water:WA},undefined,true);
const noRoom=n=>{const k='lia_room_probe',ok=ls.set(k,'x'.repeat(n));ls.del(k);return !ok};
function change(op){return changeBatch([op])}
function changeBatch(ops){
  ops=ops.map(op=>op.t==='up'?{...op,before:workoutBase(W.find(w=>w.id===op.w.id),op.w)}:op);
  const next=[...pend,...ops],raw=encodeQueue(next);
  const prior=ls.get('lia_pend')??'[]';
  if(queueBlocked||restoring||prior!==encodeQueue(pend)||!ls.set('lia_pend',raw)){
    localFailed=true;setSt('Не удалось сохранить на устройстве',true);
    if(!queueBlocked&&!restoring&&!large&&!isDemo&&prior===encodeQueue(pend)&&noRoom(raw.length))moveBase().catch(()=>{});
    if(!isDemo)flash(tr('Не удалось сохранить на устройстве'),{label:tr('Экспорт правок'),fn:()=>
      dl('strebivo-pending-'+today()+'.json',JSON.stringify({pending:pend,unsaved:ops}),'application/json')},{insideModal:true});
    return false;
  }
  const n=applyOps({workouts:W,body:B,muscles:M,machines:MC,profile:PR,food:FD,water:WA},ops);
  W=n.workouts;B=n.body;M=n.muscles||{};MC=n.machines||[];setNut(n);pend=next;
  localFailed=false;cache();render();
  for(const op of ops)if(hasUndo)undoQ=undoQ.then(()=>noteAfter(undoSt,op)).catch(()=>{});
  // несколько правок подряд (подходы, галочки) уходят одним сохранением
  setSt('Сохраняю…');clearTimeout(syncT);syncT=setTimeout(sync,600);return true}
// F2: операция уже записана в очередь транзакцией — применить её к дневнику на экране и отправить
function adopt(op){const n=applyOps({workouts:W,body:B,muscles:M,machines:MC,profile:PR,food:FD,water:WA},[op]);W=n.workouts;B=n.body;M=n.muscles||{};MC=n.machines||[];setNut(n);pend.push(op);localFailed=false;cache();render();renderWellness();
  setSt('Сохраняю…');clearTimeout(syncT);syncT=setTimeout(sync,600)}
async function refreshRestoreUi(){const u=isDemo?null:await undoSt.get().catch(()=>null);hasUndo=!!u;$('#impundo').hidden=!u;$('#impforce').hidden=!(restoreHeld&&pend.some(guarded))}
const restoreFail=r=>tr(r==='tab'?'Дневник изменился в другой вкладке или не сохранился на устройстве. Обнови страницу и повтори.':r==='busy'?'Предыдущая замена ещё не завершена. Обнови страницу.':r==='space'?'Не хватает места на устройстве для точки отмены. Сохрани резервную копию и освободи место.':'Не удалось сохранить на устройстве');
const remoteBase=()=>rem?.sha||ls.get('lia_rsha')||undefined;
async function commitLocalRestore(tx,options){
  try{
    if(!isDemo)await stageReplacement(tx,largeKey,largeDiary);
    const previous=tx.undo?await undoSt.get():null;
    const result=await commitRestore(ls,tx,pend,options);
    if(ls.get(TX_KEY))queueBlocked=true;
    else if(!result.ok){
      if(tx.op?.staged)await releaseReplacement(largeKey,tx.id).catch(()=>{});
      if(tx.undo&&(await undoSt.get())?.id===tx.id){
        if(previous)await undoSt.put(previous);
        else await undoSt.del();
      }
    }else if(tx.drop)releaseReplacement(largeKey,tx.drop).catch(()=>{});
    return result;
  }catch{return {ok:false,reason:'space'}}
}
async function restoreLock(fn){
  if(queueBlocked){flash(tr('Не удалось сохранить на устройстве'));return false}
  if(restoring)return false;
  restoring=true;
  try{
    if(syncing)await new Promise(resolve=>{afterSync=resolve});
    await undoQ;
    return await fn();
  }finally{
    restoring=false;
    if(again){again=false;sync()}
  }
}
function undoRestore(){return restoreLock(undoLocked)}
async function undoLocked(){
  const u=await undoSt.get().catch(()=>null);
  if(!u){flash(tr('Отменить замену уже нельзя: прошло больше суток или точки отмены нет.'));await refreshRestoreUi();return}
  const {tx,state:st,kept,lost}=planUndo({ls,undo:u,applyOps,base:remoteBase(),pend});
  // неотправленная замена убирается из очереди; снимок на устройстве пишется до этого (см. restore-tx.js)
  const r=await commitLocalRestore(tx,{beforeCommit:tx.drop&&!large?()=>writeSnapshot(ls,KEY,st):null});
  if(!r.ok){if(tx.drop)cache();flash(restoreFail(r.reason));return}
  await undoSt.del();restoreHeld=false;
  if(tx.drop){pend=queueAfter(tx,pend);W=st.workouts;B=st.body;M=st.muscles||{};MC=st.machines||[];setNut(st);localFailed=false;cache();render();renderWellness();setSt('Сохраняю…');clearTimeout(syncT);syncT=setTimeout(sync,600)}
  else adopt(tx.op);
  if(Object.keys(tx.next).length)touchLocal();await refreshRestoreUi();
  const notes=[tr('Дневник возвращён к состоянию до загрузки копии, правки после неё сохранены.')];
  if(kept.length)notes.push(t('Разделы, изменённые после замены, оставлены как есть: {0}.',kept.length));
  if(lost)notes.push(t('Уточнений записей из копии, которых больше нет: {0}.',lost));
  flash(notes.join(' '))}
$('#impundo').onclick=()=>undoRestore();
$('#impforce').onclick=()=>{
  if(!confirm(tr('Дневник в облаке изменился на другом устройстве после загрузки копии. Заменить его копией? Изменения с другого устройства пропадут.')))return;
  const i=pend.findIndex(guarded);if(i<0)return;const next=pend.map((o,k)=>k===i?{...o,force:true}:o);
  if(!queueCurrent()||!ls.set('lia_pend',encodeQueue(next))){flash(tr('Не удалось сохранить на устройстве'));return}
  pend=next;restoreHeld=false;refreshRestoreUi();sync()};
// F2: итог доведения незавершённой замены и кнопки «Вернуть» / «Заменить в облаке»
(async()=>{if(restoreRecovered){if(restoreRecovered.dir==='back'){const u=await undoSt.get().catch(()=>null);if(u&&u.id===restoreRecovered.id)await undoSt.del()}
  setTimeout(()=>flash(tr(restoreRecovered.dir==='back'?'Замена копией прервалась при прошлом запуске. Дневник оставлен как был.':'Замена копией завершена после перезапуска.')),0)}
  await refreshRestoreUi()})();
addEventListener('online',()=>sync());
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&Date.now()-lastSync>20000)sync()});
$('#impl').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('#imp').click()}};
const openSync=()=>{$('#tk').value=tok;for(const e of document.querySelectorAll('.ghrepo'))e.textContent=GH.r;openOv($('#sv'));$('#tk').focus({preventScroll:true})};
$('#st').onclick=openSync;
$('#tkc').onclick=()=>shell.dismiss($('#sv'));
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
if(isTest&&!isTestBuild){const t=document.createElement('button');t.type='button';t.className='ptag';t.innerHTML='<span aria-hidden="true">🧪</span><span class="ptx">Тестовый профиль</span>';t.title='Нажми, чтобы вернуться в свой дневник';t.onclick=()=>switchProfile('main');$('#sub').before(t)}
const mnp=$('#mnp'), menuTrigger=$('#mnb');
// Меню действий живёт в шапке профиля: на других экранах кнопка скрыта, поэтому сначала открываем профиль
function openActions(){if(location.hash.slice(1).split('?')[0]!=='profile'){location.hash='profile';setTimeout(()=>menuTrigger.click(),60)}else menuTrigger.click()}
function positionProfileActions(){
  const r=menuTrigger.getBoundingClientRect();
  // Keep the full menu reachable on short, landscape viewports.
  const available=Math.min(innerHeight,window.visualViewport?.height||innerHeight);
  const top=Math.max(8,Math.min(Math.round(r.bottom+8),Math.floor(available)-104));
  mnp.style.setProperty('--profile-actions-top',top+'px');
  mnp.style.right=Math.round(Math.max(8,innerWidth-r.right))+'px';
}
if(mnp.showPopover){mnp.addEventListener('beforetoggle',e=>{if(e.newState!=='open')return;
    positionProfileActions();menuTrigger.setAttribute('aria-expanded','true')});
  mnp.addEventListener('toggle',e=>{if(e.newState==='closed')menuTrigger.setAttribute('aria-expanded','false')});
  mnp.addEventListener('click',e=>{if(e.target.closest('.mi:not(.mlang)'))setTimeout(()=>mnp.hidePopover(),0)});
  addEventListener('resize',()=>{try{mnp.hidePopover()}catch(e){}})}
else{mnp.removeAttribute('popover');mnp.hidden=true;menuTrigger.onclick=()=>{mnp.hidden=!mnp.hidden;positionProfileActions();mnp.style.zIndex=40}}
/* тема */
const SV='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">',THM=['','light','dark'],THI={'':SV+'<circle cx="12" cy="12" r="9"/><path d="M12 3v18" /><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/></svg>',light:SV+'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',dark:SV+'<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>'},THN={'':'как в системе',light:'светлая',dark:'тёмная'};
const setThm=t=>{if(t)document.documentElement.dataset.theme=t;else delete document.documentElement.dataset.theme;$('#thm').innerHTML=THI[t];$('#thm').setAttribute('aria-label','Тема: '+THN[t]+'. Переключить');$('#thm').title='Тема: '+THN[t]};
setThm(ls.get('lia_theme')||'');
$('#thm').onclick=()=>{const c=document.documentElement.dataset.theme||'';const n=THM[(THM.indexOf(c)+1)%3];n?ls.set('lia_theme',n):ls.del('lia_theme');
  const go=()=>setThm(n);document.startViewTransition&&!RM()?document.startViewTransition(go):go();flash('Тема: '+THN[n])};
$('#thm2').onclick=()=>{$('#thm').click();$('#mnp').hidePopover?.()};

/* ---------- тренажёры ---------- */
const mcMap=()=>Object.fromEntries(MC.map(m=>[m.id,m]));
// тоннаж одной тренировки — единый алгоритм для журнала, «Поделиться» и отчётов
const wTon=workoutTon;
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
function initRows(){for(const r of $('#rows').children){fillMc(r);refreshDumbbells(r)}}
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
$('#mccancel').onclick=()=>shell.dismiss($('#mcv'));
$('#mcform').addEventListener('submit',e=>{e.preventDefault();const gym=$('#fg').value.trim(),base=num($('#mcbase').value);
  if(!gym){$('#mcerr').textContent='Сначала выбери зал в тренировке';return}
  if(base==null||base<0||base>300){$('#mcerr').textContent='Начальный вес — от 0 до 300 кг';$('#mcbase').focus();return}
  const m={id:mcEdit?.id||('mc-'+Date.now().toString(36)),gym,mt:$('#mct').value,brand:$('#mcb').value,model:$('#mcm').value.trim(),k:+$('#mck').value,base};
  if(!change({t:'mc',m}))return;closeOv($('#mcv'));
  if(mcRow&&mcRow.isConnected)fillMc(mcRow,m.id);
  receipt(mcEdit?'Тренажёр обновлён':`Тренажёр сохранён для зала ${gymName(gym)}`)});

/* ---------- питание ---------- */
const kc=v=>Math.round(v).toLocaleString(locale());
function lastBW(){const L=B.filter(m=>m.w>0).sort((a,b)=>a.date<b.date?-1:1);return L.length?L[L.length-1].w:null}
function nutPlan(){const w=num(PR.w)||lastBW();
  return w?plan({sex:PR.sex||'f',age:ageAt(PR.by,today()),height:num(PR.h),weight:w,bf:num(PR.bf),act:+PR.act||1.375,goal:PR.goal||'keep',rate:+PR.rate||.5,formula:PR.f||'mifflin'}):{formula:null}}
const trainedOn=d=>W.some(w=>w.date===d);
/* ---------- быстрая запись и голос ---------- */
const qNames=()=>[...exNames(),...CATALOG.map(c=>c.n).filter(n=>!knownM.has(n))];
function quickAdd(){const txt=$('#qin').value.trim();if(!txt)return;
  const ok=[],bad=[];
  for(const x of parseQuick(txt,qNames())){if(!x.ok){bad.push(x.seg);continue}
    let r=[...$('#rows').children].find(r=>!r.querySelector('.exs').value);
    if(!r){$('#rows').append(workoutRow());renum();r=$('#rows').lastElementChild;fillMc(r)}
    const sel=r.querySelector('.exs'),name=x.ex||x.name.replace(/^./,c=>c.toUpperCase());
    if(x.ex&&[...sel.options].some(o=>o.value===x.ex))sel.value=x.ex;else{sel.value='__new';r.classList.add('new');r.querySelector('.exn').value=name}
    sel.dispatchEvent(new Event('change',{bubbles:true}));
    r.querySelector('.fs').value=x.s;r.querySelector('.fr').value=x.r;if(x.w!=null)r.querySelector('.fw').value=fmt(x.w);
    if(x.wt!=='total')setWt(r,x.wt);
    mcReal(r);refreshDumbbells(r);ok.push(`${name} ${x.s}×${x.r}${x.w!=null?' · '+fmt(x.w)+' кг':''}`)}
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
function saveDraft(){if(editId)return;
  if(calendarForm&&readManualDraft()?.raw!==calendarForm.expected){$('#qmsg').textContent=draftChanged();return;}
  const rows=[...$('#rows').children].map(r=>({sel:r.querySelector('.exs').value,exn:r.querySelector('.exn').value,
  w:r.querySelector('.fw').value,s:r.querySelector('.fs').value,r:r.querySelector('.fr').value,l:r.querySelector('.fl').value,n:r.querySelector('.fn').value,
  wt:r.querySelector('[data-wt=total][aria-pressed=true]')?'total':r.querySelector('[data-wt]')?(limbOf(r.querySelector('.exs').value)||r.dataset.lw||'arm'):undefined,nd:r.dataset.nd?+r.dataset.nd:undefined,mc:mcOf(r)})).filter(x=>x.sel||x.w||x.s||x.r);
  if(rows.length){
    const raw=JSON.stringify({date:$('#fd').value,gym:$('#fg').value,rows,t:Date.now()});
    if(!ls.set('lia_draft',raw))$('#qmsg').textContent=tr('Не удалось сохранить на устройстве');
    else if(calendarForm)calendarForm.expected=raw;
  }else if(!calendarForm||calendarForm.original===null){
    ls.del('lia_draft');
    // removeItem is void and this wrapper swallows storage errors. Adopt absence only after readback.
    if(calendarForm&&readManualDraft()?.raw===null)calendarForm.expected=null;
  }}
function loadDraft(explicit=null){let d=explicit;if(!explicit)try{d=JSON.parse(ls.get('lia_draft')||'null')}catch(e){}
  if(!d||!explicit&&Date.now()-d.t>36*3600e3)return false;
  $('#fd').value=explicit?d.date:d.date||$('#fd').value;if(d.gym){$('#fg').value=d.gym;renderGymPick()}
  $('#rows').replaceChildren(...d.rows.map(()=>workoutRow()));renum();
  [...$('#rows').children].forEach((r,i)=>{const x=d.rows[i],sel=r.querySelector('.exs');
    if([...sel.options].some(o=>o.value===x.sel))sel.value=x.sel;if(x.sel==='__new'){r.classList.add('new');r.querySelector('.exn').value=x.exn}
    fillMc(r,x.mc||'');for(const [c,v] of [['.fw',x.w],['.fs',x.s],['.fr',x.r],['.fl',x.l],['.fn',x.n]])r.querySelector(c).value=v||'';
    if(x.wt)setWt(r,x.wt,x.sel==='__new'?x.exn:x.sel);
    if(x.nd===1||x.nd===2)r.dataset.nd=String(x.nd);refreshDumbbells(r);
    const h=r.querySelector('.hint');if(x.sel&&x.sel!=='__new')h.textContent=hintFor(x.sel);mcReal(r)});
  return true}
$('#form').addEventListener('input',saveDraft);$('#form').addEventListener('change',saveDraft);

/* Сводка по запросу: за период из фильтра журнала (по умолчанию — последние 4 недели) */
const pctS=p=>`${p>=0?'+':'−'}${Math.round(Math.abs(p)*100)} %`;
const strengthNote='Расчётный максимум (≈1ПМ, формула Бжицки) используем для 1–10 повторов, например 4 × 60 кг и 8 × 50 кг. Для 11 и более повторов сравниваем рабочий вес при одинаковом числе повторов. Было — лучший подход первых тренировок периода, стало — последних.';
let jSum=null;
function sumRange(){const to=$('#jt').value||today(),from=$('#jf').value||addDays(to,-27);return from<=to?[from,to]:[to,from]}
function sumHTML(d){const per=`${dShort(d.from)} — ${dShort(d.to)}`,setT=x=>x.w>0?`${fmt(x.w)} кг × ${x.r}`:repT(x.r,x.ex);
  if(!d.workouts)return `<section class="panel jres" aria-labelledby="jsh"><div class="jresh"><div><p class="ovpk">Сводка за период</p><h3 id="jsh">${esc(per)}</h3></div><button type="button" class="ghost sm" data-jsumx aria-label="Закрыть сводку">✕</button></div><p class="note">За эти даты тренировок нет.</p></section>`;
  return `<section class="panel jres" aria-labelledby="jsh"><div class="jresh"><div><p class="ovpk">Сводка за период</p><h3 id="jsh">${esc(per)}</h3></div>
    <span class="acts"><button type="button" class="ghost sm" data-jsumpdf>⬇ PDF</button><button type="button" class="ghost sm" data-jsumx aria-label="Закрыть сводку">✕</button></span></div>
    <dl class="jresk"><div><dt>Тренировок</dt><dd>${d.workouts}</dd></div><div><dt>Тоннаж</dt><dd>${esc(d.tonnage?fmtTon(d.tonnage):'—')}</dd></div>
      <div><dt>Сила в среднем</dt><dd class="${d.avgPct>0?'up':d.avgPct<0?'down':''}">${d.avgPct!=null?pctS(d.avgPct):'—'}${d.avgN?`<small> ${d.avgN} из ${d.avgOf} упр.</small>`:''}</dd></div>
      ${d.weight?`<div><dt>Вес</dt><dd>${esc(fmt(d.weight.from))} → ${esc(fmt(d.weight.to))}<small> кг</small></dd></div>`:''}</dl>
    ${d.all.length?`<details class="jresd" open><summary>Рост по упражнениям (${d.all.length})</summary><ul class="jresl">${d.all.map(x=>`<li><span>${esc(x.ex)}<small class="pgsub">${esc(setT(x.first))} → ${esc(setT(x.last))}</small></span><b class="${x.pct>0?'up':x.pct<0?'down':''}">${pctS(x.pct)}</b></li>`).join('')}</ul><p class="note">${esc(strengthNote)}</p></details>`:'<p class="note">Чтобы увидеть рост, упражнение должно встретиться в периоде хотя бы дважды.</p>'}
  </section>`}
function sumPDF(d){const setT=x=>x.w>0?`${fmt(x.w)} кг × ${x.r}`:repT(x.r,x.ex);
  printReport({title:'Сводка за период',sub:`${dLong(d.from)} — ${dLong(d.to)}`,lang:document.documentElement.lang||'ru',dateTxt:dLong(today()),
    kpis:[['Тренировок',String(d.workouts),''],['Тоннаж',d.tonnage?fmtTon(d.tonnage):'—',''],['Сила в среднем',d.avgPct!=null?pctS(d.avgPct):'—',d.avgN?`по ≈1ПМ, ${d.avgN} из ${d.avgOf} сопоставимы`:'по ≈1ПМ',d.avgPct>0?'up':d.avgPct<0?'down':''],...(d.weight?[['Вес',`${fmt(d.weight.from)} → ${fmt(d.weight.to)} кг`,'']]:[])],
    tables:d.all.length?[{h:'По упражнениям',cols:[['Упражнение'],['Было','n'],['Стало','n'],['Сила','n']],rows:d.all.map(x=>[esc(x.ex),esc(setT(x.first)),esc(setT(x.last)),`<span class="${x.pct>=0?'up':'down'}">${pctS(x.pct)}</span>`])}]:[],
    notes:esc(tr(strengthNote))})}
function showSum(){const [from,to]=sumRange();jSum=digest(W,B,M,MC,from,to);setHTML($('#jsumout'),sumHTML(jSum));$('#jsumout').scrollIntoView({behavior:RM()?'auto':'smooth',block:'nearest'})}
$('#jsum').onclick=showSum;
$('#jsumout').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-jsumpdf')&&jSum)sumPDF(jSum);else if(b.hasAttribute('data-jsumx')){jSum=null;setHTML($('#jsumout'),'');$('#jsum').focus()}});
/* «Тренировка дня»: форма заполнена по подходящей прошлой тренировке с прогрессией — остаётся проверить и сохранить */
function jumpWorkout(wid){
  const go=()=>{let el=$(`#wk [data-id="${CSS.escape(wid)}"]`);
    if(!el&&!jAll){jAll=true;render();el=$(`#wk [data-id="${CSS.escape(wid)}"]`)}
    if(!el&&gymF!=='Все'){gymF='Все';render();el=$(`#wk [data-id="${CSS.escape(wid)}"]`)}
    if(!el)return;el.scrollIntoView({block:'center',behavior:'instant'});el.querySelector('[data-card]')?.click()};
  if(location.hash!=='#journal'){location.hash='journal';setTimeout(go,60)}else go()}
function liveToday(wid){const src=W.find(w=>w.id===wid);if(!src)return;startLive((src.items||[]).map(it=>({...it})),{gym:src.gym})}
function startToday(wid){const src=W.find(w=>w.id===wid);if(!src)return;
  openFreshWorkout(()=>{
    const items=(src.items||[]).map(it=>{const rows=live(W).flatMap(w=>(w.items||[]).filter(i=>i.ex===it.ex).map(i=>({...i,date:w.date})));const p=recForExercise(live(W),it.ex,{gym:src.gym,today:today(),stepOf:stepFor});
      const last=rows.sort((a,b)=>a.date<b.date?-1:1).pop()||it;return p?{...last,w:p.w,r:p.r}:{...last}});
    openEd({...src,items},true);
    $('#qmsg').textContent=`Тренировка дня: упражнения как ${dLong(src.date)}, веса и повторы — с учётом прогрессии. Проверь и нажми «Сохранить».`;
    $('#dt').textContent='Тренировка дня'
  });
}

/* ---------- фото прогресса (только на устройстве) ---------- */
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
/* ---------- программа, цикл, БАДы, здоровье ---------- */
// переход к прогрессу упражнения (из справочника и мышц)
const goGrowth=ex=>{sel=ex;$('#q').value='';gymF='Все';location.hash='growth';render()};
const ctx={changeBatch,openFix:(P,onOk)=>openFix(P,onOk),record,receipt,localReceipt,demoNotice:isDemo?demoNotice():null,dismiss:(ov,committed)=>shell.dismiss(ov,committed),openHelp:id=>openHelp(id),startLive:(i,m)=>startLive(i,m),W:()=>W,WC:()=>live(W),B:()=>B,PR:()=>PR,afterProfile:()=>showTab(),change,flash,openEd,openOv,closeOv,setHTML,today,exNames,canWrite:()=>canWrite,gyms:()=>gymNames(),onLocal:()=>{renderOverview();renderLibrary();renderProgram();const g=W.length&&groups(W).find(x=>x.key===sel);if(g){$('#detail')._h=null;renderDetail(g)}}};
initProgram(ctx);initHelp(ctx);initPhotos(ctx);initOverview({...ctx,M:()=>M,MC:()=>MC,FD:()=>FD,WA:()=>WA,canWrite:()=>canWrite,change,ctxIsSport,ctxList,ctxSport,exNames,flash,kc,lastBW,liveToday,mcMap,nutPlan,pctT,pickSport,progressSports,setHTML,startToday,today,trainedOn,wTon});initBody({...ctx,M:()=>M,MC:()=>MC,FD:()=>FD,WA:()=>WA,lineChart,kc,pctT,mob,canWrite:()=>canWrite});initFood({...ctx,FD:()=>FD,WA:()=>WA,lastBW,nutPlan,trainedOn,kc,mob,ls,tipify});initMuscles({...ctx,M:()=>M,mcMap,tipify,RM,goGrowth});initLibrary({...ctx,M:()=>M,openTQ:ex=>shell.technique(ex),canWrite:()=>canWrite,goGrowth});initItemEdit({...ctx,wtSeg,limbOf,mob,RM});initTechnique({...ctx,M:()=>M,musRoles});initExerciseDetail();initLive({...ctx,ndAmb,finishLiveRoute:()=>shell.finishLiveRoute(),names:()=>qNames(),ton:wTon,hasTech:ex=>!!(catalogOf(ex)||profileOf(ex,M)),openTech:ex=>openTQ(ex),mcName:id=>{const m=MC.find(x=>x.id===id);return m?[m.brand&&m.brand!=='Другая'?m.brand:'',m.model].filter(Boolean).join(' ')||'свой тренажёр':''},progDone:(pr,w)=>progDone(pr,w)});initRecipes({...ctx,fDay:foodDay,left:()=>{const P=nutPlan();return P.target?Math.round(P.target-dayTotals(FD,foodDay()).kcal):null},myFoods:myFoods0,addFood:e=>{openFD(null);$('#fd_q').value=e.name;$('#fd_g').value=fmt(e.g);$('#fd_k').value=fmt(e.k100);$('#fd_p').value=fmt(e.p100);$('#fd_f').value=fmt(e.f100);$('#fd_c').value=fmt(e.c100);fdTot()}});initPicks();initWellness(ctx);initDiary(ctx);initOnboard(ctx);initProfile(ctx);initActivity(ctx);renderActivity(lastBW());
{const ls_=$('#langsel');ls_.innerHTML=LANGS.map(([k,n])=>`<option value="${k}"${k===getLang()?' selected':''}>${n}</option>`).join('');ls_.onchange=()=>{setLang(ls_.value);try{mnp.hidePopover?.()}catch(e){}}}
const shell=createShell({
  clearDraft:clearWorkoutDraft,
  showTab,render,openTQ,closeOv,openEd:reopenWorkoutForm,openB,openFD,trap,
  journalEntry:id=>{
    const entry=journalEntries.get(id),record=calendarEntries.get(id);
    return entry||(record?journalPresentation(record,canWrite,mcMap(),lastBW()):null);
  },
  period:()=>({period:gPer,only:$('#gonly').checked?'1':'',start:gPer==='custom'?gpF:'',end:gPer==='custom'?gpT:''}),
  setPeriod:p=>{
    const period=p.get('period');
    if(['91','365','all','custom'].includes(period))gPer=period;
    if(period==='custom'){
      const date=k=>/^\d{4}-\d{2}-\d{2}$/.test(p.get(k))?p.get(k):'';
      gpF=date('start');gpT=date('end');
    }
    if(p.has('period'))$('#gonly').checked=p.has('only');
  },
  growth:(key,gym)=>{if(key)sel=key;gymF=gym||'Все'},journal:(sp,all)=>{jSp=sp;jAll=all},
  filters:()=>({sport:jSp==='all'?'':jSp,all:jAll?'1':''}),
});
const journalCalendar=createJournalCalendar({today,route:shell.calendar,offerDate:calendarDateOffer,openDate:openCalendarDate});
showTab();
/* ---------- отказ от ответственности: один раз ---------- */
if(!ls.get('lia_disc')){const db=$('#discb');db.hidden=false;
  $('#discok').onclick=()=>{ls.set('lia_disc','1');db.hidden=true}}
async function startDiary(){
  if(needsPayload&&!queueBlocked){
    try{
      pend=await readQueue(pend,largeKey,largeDiary);
      if(!large){
        const current=applyOps({workouts:W,body:B,muscles:M,machines:MC,profile:PR,food:FD,water:WA},pend);
        W=current.workouts;B=current.body;M=current.muscles;MC=current.machines;setNut(current);
      }
    }catch{queueBlocked=true}
  }
  if(large&&!queueBlocked){
    try{
      const saved=await largeDiary(largeKey);
      if(!saved)throw new Error('Missing snapshot');
      const current=applyOps(saved,pend);
      W=current.workouts;B=current.body;M=current.muscles;MC=current.machines;setNut(current);
    }catch{queueBlocked=true;localFailed=true;setSt('Не удалось сохранить на устройстве',true)}
  }
  sync();
  render();
  shell.start();
}
startDiary();
// заставка: убираем после первой отрисовки (но не мельком — минимум полсекунды)
{const sp=document.getElementById('splash'),t0=performance.now();if(sp)setTimeout(()=>{sp.classList.add('out');setTimeout(()=>{sp.remove();document.documentElement.classList.remove('boot')},600)},Math.max(0,500-t0));else document.documentElement.classList.remove('boot')}
// меню «Ещё ⋯»: закрывается после выбора пункта, по щелчку мимо и по Esc
document.addEventListener('click',e=>{const m=e.target.closest('details.xmore');
  document.querySelectorAll('details.xmore[open]').forEach(d=>{if(d!==m||e.target.closest('.morel button,.morel a'))d.open=false})});
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;const d=document.querySelector('details.xmore[open]');if(d){d.open=false;d.querySelector('summary').focus()}});
