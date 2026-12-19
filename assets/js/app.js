import {installServiceWorkerUpdate} from './sw-update-ui.js';
import {createStrengthDetail,pctT} from './strength-detail-ui.js';
import {installChartDismiss,tipify,lineChart} from './charts-ui.js';
import {readBackup,restorePreview} from './backup-restore.js';
import {initExerciseDetail,restoreExerciseOpener} from './v2/exercise-detail.js';
import {createManualWorkoutEditor} from './v2/manual-workout-editor.js';
import {watchWorkoutEditDiff} from './v2/workout-edit-diff.js';
import {createManualWorkoutEdit} from './v2/manual-workout-edit.js';
import {createManualWorkoutDraft} from './v2/manual-workout-draft.js';
import {createManualWorkoutRows} from './v2/manual-workout-rows.js';
import {bindManualWorkoutPane} from './v2/manual-workout-pane.js';
import {createManualWorkoutSubmission} from './v2/manual-workout-submission.js';
import {bindManualWorkoutSave} from './v2/manual-workout-save.js';
import {bindProfileHeader,curProfileName} from './v2/profile-header.js';
import {createStrengthFilters} from './v2/strength-filters.js';
import {createShell} from './v2/shell.js';
import {renderDiaryScreens} from './v2/diary-render.js';
import {createChangePreview} from './v2/change-preview.js';
import {createDialogLifecycle} from './v2/dialog-lifecycle.js';
import {createJournalPresentationState} from './v2/journal-panel-ui.js';
import {createJournalControls} from './v2/journal-controls.js';
import {initStrengthSort} from './v2/strength-overview.js';
// Интерфейс дневника: отрисовка, формы, синхронизация с GitHub.
import {isTestBuild,isDemo,profile} from './profiles.js';
import {workoutTon,setGymNames,setLocale,esc,num,fmt,dShort,dLong,ndAmb,groups,raz,sr,wTxt,recsOf,lastTxt,migrate,live} from './core.js';
import {largeDiary,releaseReplacement} from './large-diary.js';
import {createDiaryPersistence} from './diary-persistence.js';
import {GH,getRemote,putRemote} from './github.js';
import {CATALOG} from './catalog.js';
import {bindManualWorkoutQuick} from './v2/manual-workout-quick.js';
import {initPhotos,renderPhotos} from './photos-ui.js';
import {initTechnique,openTQ} from './technique-ui.js';
import {initItemEdit,openIE} from './item-edit-ui.js';
import {initLibrary,renderLibrary,musRoles} from './library-ui.js';
import {initMuscles,renderMuscles,openMV} from './muscles-ui.js';
import {initBody,renderBody,openB} from './body-ui.js';
import {initOverview,renderOverview} from './overview-ui.js';
import {initFood,renderFood,openFD,fdTot,myFoods0,foodDay} from './food-ui.js';
import {initProgram,renderProgram,progDone,programCompletion,programCompletionReceipt,openScheduledProgramWorkout} from './program-ui.js';
import {allScheduleEntries} from './sport-schedule.js';
import {initLive,startLive,openLive,liveActive,renderTimer as refreshLiveTimer,stepFor} from './live-ui.js';
import {createJournalWorkoutActions} from './v2/journal-workout-actions.js';
import {initRecipes,initPicks} from './recipes-ui.js';
import {initProfile,renderProfile} from './profile-ui.js';
import {initActivity,renderActivity,newAct} from './activity-ui.js';
import {createWorkoutGymPicker} from './v2/workout-gym-picker.js';
// Анимированные фигуры (figure.js) отложены: показ в справочнике выключен до переработки
import {reconcile,setOnTouch,touchLocal} from './vault.js';
import {initHelp,openHelp} from './help.js';
import {mySports,onlyGym,sportOf,SPORTS_PICK,cleanActs} from './session.js';
import {sportProgressHTML} from './sport-ui.js';
import {initWellness,renderWellness,loadCycle,loadWell,loadSupps} from './wellness-ui.js';
import {loadHealth} from './health.js';
import {initDiary} from './diary-ui.js';
import {createJournalCalendar,journalCalendarAddress} from './v2/journal-calendar-ui.js';
import {inspectJournalDraft} from './v2/journal-calendar-draft.js';
import {initOnboard,maybeOnboard} from './onboard.js';
import {initI18n,getLang,locale,tr,t} from './i18n.js';
import {ndTargets,ndChanges,ndApplicable,ndPreview} from './nd-clarify.js';
import {recForExercise} from './engine-view.js';
const t9n=t;
import {watchDates} from './datefield.js';
watchDates();
// язык — до первой отрисовки, чтобы интерфейс не «мигал» русским
await initI18n();setLocale(locale());
import {plan,ageAt,dayTotals} from './nutrition.js';
import {createWorkoutMachineForm} from './v2/workout-machine-form.js';
import {catalogOf,profileOf} from './muscles.js';
const $=s=>document.querySelector(s);
const RM=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const setHTML=(el,html)=>{if(el._h===html)return false;el._h=html;el.innerHTML=html;return true};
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
const {openOv,closeOv,trap,bindDialogs}=createDialogLifecycle({
  getShell:()=>shell,RM,refreshLiveTimer,restoreExerciseOpener,restoreWorkoutOpener:restoreMovedWorkoutEditOpener,
});
const openFix=createChangePreview({root:document,setHTML,openOverlay:openOv,dismissOverlay:ov=>shell.dismiss(ov)});
bindDialogs();
const addDays=(iso,n)=>{const d=new Date(iso+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
let gProg=null;// дата старта программы при режиме «Только из программы»
const strengthFilters=createStrengthFilters({query:$,today:()=>today(),addDays,render,onGym: value=>{gymF=value;sel=null}});
const gRange=(program=gProg)=>strengthFilters.range(program);
const gKey=strengthFilters.key;
installChartDismiss();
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
const journalView=createJournalPresentationState({currentCardContext:()=>({canWrite,machines:mcMap(),lastWeight:lastBW()})});
const strengthSort=initStrengthSort($('#tab-growth'),render);
function render(){
  renderDiaryScreens({
    root:document,query:$,setHTML,strengthSort,
    workouts:()=>W,profileName:curProfileName,sportSwitch:ctxSwitch,applySportContext:applyCtx,
    catalogGym:()=>gymF,applyCatalog:result=>({gymF,knownM}=result),
    strengthOptions:()=>({gymF,gRange,...strengthFilters.values(),sel}),
    applyStrengthSelection:result=>{gProg=result.gProg;sel=result.sel},renderDetail,
    refreshJournal:()=>journalView.render({query:$,setHTML,workouts:W,profile:PR,jSp,jAll,machines:mcMap(),lastBW,canWrite,routeHash:location.hash,today},{
      setSport:value=>{jSp=value},
      renderCalendar:(facts,options)=>journalCalendar.render(facts,options),
      renderSelectedCard:()=>shell.journalCard(),
    }),
    secondary:[renderBody,renderTemplates,renderMuscles,renderLibrary,renderFood,renderProgram,renderProfile],
    renderActivity,lastBW,renderWellness,renderOverview,
  });
}
let knownM=new Map();

const strengthDetail=createStrengthDetail({root:$('#detail'),getState:()=>({workouts:W,muscles:M,gym:gymF,canWrite}),gRange,gKey,setHTML,RM,jumpWorkout:id=>jumpWorkout(id)});
const renderDetail=strengthDetail.render;

const journalWorkoutActions=createJournalWorkoutActions({
  query:$,getWorkouts:()=>W,getProfile:()=>PR,canWrite:()=>canWrite,openEd,openFreshWorkout:open=>openFreshWorkout(open),
  flash,tonnage:w=>wTon(w),change,receipt,today:()=>today(),RM,setHTML,
});
const {renderTemplates}=journalWorkoutActions;
document.addEventListener('click',async e=>{
  const t=e.target.closest('button');if(!t)return;
  if(t.dataset.tq){openTQ(t.dataset.tq);return}
  if(t.dataset.ie){openIE(t.dataset.ie,+t.dataset.ii,t.dataset.iex);return}
  if(t.dataset.ser!=null){strengthDetail.select(t.dataset.ser);render();return}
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
  else return journalWorkoutActions.dispatch(t);
});
strengthFilters.bindSearch();

const {gymNames,renderGymPick}=createWorkoutGymPicker({query:$,getWorkouts:()=>W,getStorage:()=>ls,setHTML});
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
const {limbOf,wtSeg,setWt,readWt,manualDumbbells,refreshDumbbells,workoutRow,renum}=createManualWorkoutRows({
  query:$,getMuscles:()=>M,getSnapshot:()=>editSnapshot,getKnown:()=>knownM,exNames,hintFor,tr,t,
});
const {mcMap,mcOf,fillMc,mcReal,initRows,bind:bindWorkoutMachineForm}=createWorkoutMachineForm({
  query:$,getMachines:()=>MC,getWorkouts:()=>W,getKnown:()=>knownM,refreshDumbbells,openOv,closeOv,
  dismiss:overlay=>shell.dismiss(overlay),change:op=>change(op),receipt:msg=>receipt(msg),
});
let saveHook=null,calendarForm=null,calendarFormRoute=null,editSnapshot=null;
const {loadWatch,watchOf,editRowValues,snapshotEdit,boundedEditIntent,applyBoundedEdit,workoutEditDiffs}=createManualWorkoutEdit({
  query:$,getContext:()=>({editId,editSnapshot,workouts:W}),readWt,mcOf:row=>mcOf(row),closeOv,translate:tr,
});
watchWorkoutEditDiff($('#ov'),workoutEditDiffs);
const {openFreshWorkout,readManualDraft,captureDraft,draftUnchanged,draftChanged,clearWorkoutDraft,saveDraft,loadDraft,bindDraft,finishDraft}=createManualWorkoutDraft({
  query:$,getContext:()=>({editId,calendarForm,canWrite}),getStorage:()=>ls,readDraftRaw:()=>localStorage.getItem('lia_draft'),
  getLang,profile,liveActive,openLive,openNew:()=>openEd(null),flash,translate:tr,
  limbOf,mcOf:row=>mcOf(row),renderGymPick,workoutRow,renum,fillMc,setWt,refreshDumbbells,hintFor,mcReal,
});
const prepareManualWorkoutEditor=createManualWorkoutEditor({
  query:$,getWorkouts:()=>W,today:()=>today(),loadWatch,renderGymPick,workoutRow,renum,initRows,
  snapshotEdit,setEditSnapshot:value=>{editSnapshot=value},refreshDumbbells,loadDraft,openOv,isMobile:()=>mob.matches,
});
function openEd(w,copy,pre,hook,calendar=null){
  saveHook=hook||null;
  calendarForm=calendar;
  editId=w&&!copy?w.id:null;
  captureDraft();
  return prepareManualWorkoutEditor({w,pre,editId,calendar});
}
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
$('#wk').addEventListener('click',e=>{
  const action=e.target.closest('[data-journal-empty]')?.dataset.journalEmpty;
  if(action==='reset'){
    $('#jr').click();
    if(jSp!=='all')$('#jsp [data-jsp=all]')?.click();
    $('#journalView [data-journal-view=list]')?.focus();
  }else if(canWrite&&(action==='start'||action==='past'))pickSport(action);
  else if(canWrite&&action==='import')$('#djopen2').click();
});
$('#jlive').onclick=()=>{const menu=$('#jlive').closest('details');menu.open=false;menu.querySelector('summary').focus();pickSport('start')};$('#jpast').onclick=()=>pickSport('past');
{let lastY=0;const compactButton=()=>{const y=scrollY+$('#appView').scrollTop,h=document.documentElement;if(y>lastY+8&&y>160)h.classList.add('fabmin');else if(y<lastY-16||y<160)h.classList.remove('fabmin');if(Math.abs(y-lastY)>8)lastY=y};
  addEventListener('scroll',compactButton,{passive:true});$('#appView').addEventListener('scroll',compactButton,{passive:true})}
bindManualWorkoutPane({
  query:$,rows:{workoutRow,renum,refreshDumbbells,setWt},fillMc,initRows,RM,
  getSnapshot:()=>editSnapshot,getWorkouts:()=>W,saveDraft,hintFor,lastUse,renderGymPick,
});
const workoutFromFields=createManualWorkoutSubmission({
  query:$,getContext:()=>({editId,workouts:W,editSnapshot,knownM}),
  editRowValues,mcOf:row=>mcOf(row),readWt,manualDumbbells,watchOf,closeOv,translate:tr,
});
bindManualWorkoutSave({
  query:$,getForm:()=>({editId,editSnapshot,calendarForm,saveHook}),getWorkouts:()=>W,
  resetSubmittedState:()=>{saveHook=null;editSnapshot=null;},
  resetCalendarRoute:()=>{calendarForm=null;calendarFormRoute=null;},
  focusCalendarEntry:id=>journalCalendar.focusEntry(id),
  boundedEditIntent,applyBoundedEdit,workoutFromFields,draftUnchanged,draftChanged,
  record,finishDraft,closeOv,receipt,flash,RM,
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
  let parsed;
  try{parsed=readBackup(JSON.parse(await f.text()),W)}
  catch(err){flash('Это не похоже на файл резервной копии дневника.');e.target.value='';return}
  e.target.value='';
  // F2: проверка и предпросмотр до любых записей; замена — одной транзакцией с точкой отмены
  const snapshot=()=>({workouts:W,body:B,muscles:M,machines:MC,profile:PR,food:FD,water:WA});
  const state=structuredClone(snapshot()),previewBase=remoteBase();
  const P=restorePreview({state,parsed,...persistence.restoreContext()},t);
  P.ok='Заменить';
  P.html=`<table><thead><tr><th></th><th class="n">${esc(tr('Сейчас'))}</th><th class="n">${esc(tr('В копии'))}</th></tr></thead><tbody>${P.rows.map(([l,a,b])=>`<tr><td>${esc(l)}</td><td class="n">${a}</td><td class="n">${b}</td></tr>`).join('')}</tbody></table>`;
  openFix(P,()=>persistence.restoreBackup({state,parsed,previewBase}))};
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
  const gymC=gymInCtx(),[g,all]=grpOf(t),subs=all.filter(([k])=>(k!=='cycle'||PR.sex==='f'||t==='cycle')&&k!=='other'&&(gymC||!['growth','muscles'].includes(k)||k===t));
  for(const a of document.querySelectorAll('a[data-grp]')){const on=a.dataset.grp===g;a.setAttribute('aria-current',on?'page':'false');if(on)a.setAttribute('href','#'+t)}
  const sn=$('#subnav');sn.hidden=subs.length<2;
  if(subs.length>1)setHTML($('#subw'),subs.map(([k,l])=>`<a class="subLink" href="#${k}" aria-controls="tab-${k}"${k===t?' aria-current="page"':''}>${l}</a>`).join(''));
  {const w=$('#subw'),c=w.querySelector('[aria-current=page]');if(c&&!sn.hidden){const l=c.offsetLeft-w.offsetLeft;if(l<w.scrollLeft||l+c.offsetWidth>w.scrollLeft+w.clientWidth)w.scrollLeft=Math.max(0,l-16)}}
  shell.layout(t,g);
  if(t==='sports'&&prev!=='sports')requestAnimationFrame(()=>{const map=$('#jheat .hmwrap');if(map)map.scrollLeft=map.scrollWidth});
  if(t==='progress'&&window._ro){const c=$('#ch');if(c){delete c.dataset.drawn;window._ro.disconnect();window._ro.observe(c)}}}
const journalControls=createJournalControls({
  query:$,root:document,render,getExpanded:()=>jAll,setExpanded:value=>{jAll=value},
  setSport:value=>{jSp=value},getDiary:()=>({workouts:W,body:B,muscles:M,machines:MC}),
  today,addDays,RM,setHTML,
});
journalControls.bindFilters();

strengthFilters.bindPeriod();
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
const ls={read:k=>{try{return {ok:true,value:localStorage.getItem(k)}}catch(e){return {ok:false}}},get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v);return true}catch(e){return false}},del:k=>{try{localStorage.removeItem(k)}catch(e){}}};
function setSt(t,bad){if(isDemo){t='Пример · ничего не сохраняется';bad=false}const e=$('#st');e.textContent=t;e.title=t+' — нажми, чтобы настроить запись';e.className='st'+(bad?' bad':'');e.dataset.s=bad?'bad':/…$/.test(t)?'busy':'ok';
  shell.status({text:t,pending:persistence.pendingCount,local:t==='Сохраняю…',bad,demo:isDemo,connected:!!persistence.token})}
// Личные данные между устройствами — зашифрованным «сейфом» в анкете (см. vault.js)
let vBusy=false,vTimer=0;
async function vaultSync(){if(!persistence.token||vBusy||persistence.syncing)return;vBusy=true;
  try{const r=await reconcile(persistence.token,PR.vault);
    if(r?.pulled){render();renderOverview();const t=document.documentElement.dataset.tab;if(['cycle','supps','health','recovery'].includes(t))renderWellness(t);showTab();flash('Личные данные подтянуты с другого устройства')}
    else if(r?.push)change({t:'prof',p:{vault:r.push}});
    else if(r?.failed)console.warn('vault: не удалось расшифровать — другой ключ')}
  catch(e){console.warn('vault',e)}finally{vBusy=false}}
// повреждённые записи «другой тренировки» пропускаются только при показе: в GitHub они остаются как были (#123)
let badNote='';
const setNut=n=>{PR=n.profile||{};if(PR.acts!=null){const c=cleanActs(PR.acts);if(c.bad){PR={...PR,acts:c.acts};const t=`Пропущено повреждённых блоков в других тренировках: ${c.bad}. В дневнике ничего не изменено.`;if(t!==badNote){badNote=t;setTimeout(()=>flash(t),0)}}}setGymNames(PR.gymNames);FD=n.food||[];WA=n.water||{}};
const demoNotice=()=>tr('Демо. Изменение исчезнет после перезагрузки.');
function receipt(message,action){
  if(persistence.localFailed) return flash(tr('Не удалось сохранить на устройстве'));
  localReceipt(message,action);
}
function localReceipt(message,action){
  flash(isDemo?demoNotice():message,action);
}
function record(op,error,after=[]){
  if(changeBatch([op,...after])) return true;
  error.textContent=tr('Не удалось сохранить на устройстве');
  return false;
}
const persistence=createDiaryPersistence({
  ls,isDemo,repo:GH.r,path:GH.p,largeDiary,releaseReplacement,getRemote,putRemote,
  getState:()=>({workouts:W,body:B,muscles:M,machines:MC,profile:PR,food:FD,water:WA}),
  setInitialState:n=>{B=n.body;M=n.muscles;MC=n.machines;PR=n.profile;FD=n.food;WA=n.water;setGymNames(PR.gymNames);W=migrate(n.workouts)[0]},
  setState:(n,raw=false)=>{W=n.workouts;B=n.body;M=raw?n.muscles:n.muscles||{};MC=raw?n.machines:n.machines||[];setNut(n)},
  setSt,showRestoreActions:({undo,force})=>{$('#impundo').hidden=!undo;$('#impforce').hidden=!force},
  flash,tr,t,locale,render,renderWellness,openActions:()=>profileHeader.openActions(),vaultSync,maybeOnboard,touchLocal,online:()=>navigator.onLine!==false,
  exportPending:(pending,unsaved)=>dl('strebivo-pending-'+today()+'.json',JSON.stringify({pending,unsaved}),'application/json'),
});
setOnTouch(()=>{clearTimeout(vTimer);vTimer=setTimeout(vaultSync,1200)});
const {changeBatch,remoteBase,sync}=persistence;
// Registered Journal callbacks capture this delegate before persistence is constructed.
function change(op){return persistence.change(op)}
$('#impundo').onclick=persistence.undoRestore;
$('#impforce').onclick=()=>{
  if(confirm(tr('Дневник в облаке изменился на другом устройстве после загрузки копии. Заменить его копией? Изменения с другого устройства пропадут.')))persistence.forceRestore();
};
persistence.finishRecovery();
addEventListener('online',()=>sync());
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')persistence.syncIfStale()});
$('#impl').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('#imp').click()}};
const openSync=()=>{$('#tk').value=persistence.token;for(const e of document.querySelectorAll('.ghrepo'))e.textContent=GH.r;openOv($('#sv'));$('#tk').focus({preventScroll:true})};
$('#st').onclick=openSync;
$('#tkc').onclick=()=>shell.dismiss($('#sv'));
$('#tkdel').onclick=()=>{persistence.setToken('');closeOv($('#sv'));sync()};
$('#sform').addEventListener('submit',e=>{e.preventDefault();persistence.setToken($('#tk').value.trim());closeOv($('#sv'));sync()});
/* меню */
$('#helpopen').onclick=()=>openHelp();
const profileHeader=bindProfileHeader({
  query:$,setHTML,ls,RM,flash,
  ensureProfileRoute:()=>{
    if(location.hash.slice(1).split('?')[0]==='profile')return false;
    location.hash='profile';
    return true;
  },
});

// Тоннаж одной тренировки одинаков для журнала, «Поделиться» и отчётов.
const wTon=workoutTon;
bindWorkoutMachineForm();

/* ---------- питание ---------- */
const kc=v=>Math.round(v).toLocaleString(locale());
function lastBW(){const L=B.filter(m=>m.w>0).sort((a,b)=>a.date<b.date?-1:1);return L.length?L[L.length-1].w:null}
function nutPlan(){const w=num(PR.w)||lastBW();
  return w?plan({sex:PR.sex,age:ageAt(PR.by,today()),height:num(PR.h),weight:w,bf:num(PR.bf),act:+PR.act||1.375,goal:PR.goal||'keep',rate:+PR.rate||.5,formula:PR.f||'mifflin'}):{formula:null}}
const trainedOn=d=>W.some(w=>w.date===d);
/* ---------- быстрая запись и голос ---------- */
const qNames=()=>[...exNames(),...CATALOG.map(c=>c.n).filter(n=>!knownM.has(n))];
bindManualWorkoutQuick({query:$,browser:window,names:qNames,workoutRow,renum,fillMc,setWt,mcReal,refreshDumbbells,saveDraft});

bindDraft();

journalControls.bindSummary();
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


// запуск — после всех объявлений
installServiceWorkerUpdate(liveActive);
/* ---------- программа, цикл, БАДы, здоровье ---------- */
// переход к прогрессу упражнения (из справочника и мышц)
const goGrowth=ex=>{sel=ex;$('#q').value='';gymF='Все';location.hash='growth';render()};
const ctx={changeBatch,openFix:(P,onOk)=>openFix(P,onOk),record,receipt,localReceipt,demoNotice:isDemo?demoNotice():null,dismiss:(ov,committed)=>shell.dismiss(ov,committed),openHelp:id=>openHelp(id),startLive:(i,m)=>startLive(i,m),W:()=>W,WC:()=>live(W),B:()=>B,PR:()=>PR,afterProfile:()=>showTab(),change,flash,openEd,openOv,closeOv,setHTML,today,exNames,canWrite:()=>canWrite,gyms:()=>gymNames(),onLocal:()=>{renderOverview();renderLibrary();renderProgram();const g=W.length&&groups(W).find(x=>x.key===sel);if(g){$('#detail')._h=null;renderDetail(g)}}};
initProgram(ctx);initHelp(ctx);initPhotos(ctx);initOverview({...ctx,M:()=>M,MC:()=>MC,FD:()=>FD,WA:()=>WA,canWrite:()=>canWrite,change,ctxIsSport,ctxList,ctxSport,exNames,flash,kc,lastBW,liveToday,mcMap,nutPlan,pctT,pickSport,progressSports,setHTML,startToday,today,trainedOn,wTon});initBody({...ctx,M:()=>M,MC:()=>MC,FD:()=>FD,WA:()=>WA,lineChart,kc,pctT,mob,canWrite:()=>canWrite});initFood({...ctx,FD:()=>FD,WA:()=>WA,lastBW,nutPlan,trainedOn,kc,mob,ls,tipify});initMuscles({...ctx,M:()=>M,mcMap,tipify,RM,goGrowth});initLibrary({...ctx,M:()=>M,openTQ:ex=>shell.technique(ex),canWrite:()=>canWrite,goGrowth});initItemEdit({...ctx,wtSeg,limbOf,mob,RM});initTechnique({...ctx,M:()=>M,musRoles});initExerciseDetail();initLive({...ctx,ndAmb,finishLiveRoute:()=>shell.finishLiveRoute(),names:()=>qNames(),ton:wTon,hasTech:ex=>!!(catalogOf(ex)||profileOf(ex,M)),openTech:ex=>openTQ(ex),mcName:id=>{const m=MC.find(x=>x.id===id);return m?[m.brand&&m.brand!=='Другая'?m.brand:'',m.model].filter(Boolean).join(' ')||'свой тренажёр':''},programCompletion,programCompletionReceipt,progDone:(pr,w)=>progDone(pr,w)});initRecipes({...ctx,fDay:foodDay,left:()=>{const P=nutPlan();return P.target?Math.round(P.target-dayTotals(FD,foodDay()).kcal):null},myFoods:myFoods0,addFood:e=>{openFD(null);$('#fd_q').value=e.name;$('#fd_g').value=fmt(e.g);$('#fd_k').value=fmt(e.k100);$('#fd_p').value=fmt(e.p100);$('#fd_f').value=fmt(e.f100);$('#fd_c').value=fmt(e.c100);fdTot()}});initPicks();initWellness(ctx);initDiary(ctx);initOnboard(ctx);initProfile(ctx);initActivity(ctx);renderActivity(lastBW());
profileHeader.bindLanguage();
const shell=createShell({
  clearDraft:clearWorkoutDraft,
  showTab,render,openTQ,closeOv,openEd:reopenWorkoutForm,openB,openFD,trap,
  journalEntry:journalView.findEntry,
  period:strengthFilters.routePeriod,
  setPeriod:strengthFilters.applyRoutePeriod,
  growth:(key,gym)=>{if(key)sel=key;gymF=gym||'Все'},journal:(sp,all)=>{jSp=sp;jAll=all},
  filters:()=>({sport:jSp==='all'?'':jSp,all:jAll?'1':''}),
});
const journalCalendar=createJournalCalendar({today,route:shell.calendar,offerDate:calendarDateOffer,openDate:openCalendarDate,openPlan:(key,date)=>{const slot=allScheduleEntries(PR).find(r=>r.key===key&&r.date===date);if(!slot||!canWrite||date>today())return false;if(slot.sport==='strength')return openScheduledProgramWorkout(key,date);newAct(slot.sport,false,slot);return true}});
showTab();
/* ---------- отказ от ответственности: один раз ---------- */
if(!ls.get('lia_disc')){const db=$('#discb');db.hidden=false;
  $('#discok').onclick=()=>{ls.set('lia_disc','1');db.hidden=true}}
persistence.startDiary(()=>shell.start());
// заставка: убираем после первой отрисовки (но не мельком — минимум полсекунды)
{const sp=document.getElementById('splash'),t0=performance.now();if(sp)setTimeout(()=>{sp.classList.add('out');setTimeout(()=>{sp.remove();document.documentElement.classList.remove('boot')},600)},Math.max(0,500-t0));else document.documentElement.classList.remove('boot')}
// меню «Ещё ⋯»: закрывается после выбора пункта, по щелчку мимо и по Esc
document.addEventListener('click',e=>{const m=e.target.closest('details.xmore');
  document.querySelectorAll('details.xmore[open]').forEach(d=>{if(d!==m||e.target.closest('.morel button,.morel a'))d.open=false})});
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;const d=document.querySelector('details.xmore[open]');if(d){d.open=false;d.querySelector('summary').focus()}});
