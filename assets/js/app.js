import {createVaultSync} from './v2/vault-sync-runtime.js';
import {createNutritionContext} from './v2/nutrition-context.js';
import {bindMoreMenus} from './v2/more-menus.js';
import {createDiarySyncUI} from './v2/diary-sync-ui.js';
import {createFlash} from './v2/flash.js';
import {createWorkoutEditor,restoreMovedWorkoutEditOpener} from './sections/workout/workout-editor.js';
import {installServiceWorkerUpdate} from './sw-update-ui.js';
import {installResponsiveTables} from './v2/responsive-tables.js';
import {createStrengthDetail,pctT} from './strength-detail-ui.js';
import {installChartDismiss,tipify,lineChart} from './charts-ui.js';
import {bindDiaryFileActions,downloadDiaryFile as dl} from './v2/diary-file-actions.js';
import {initExerciseDetail,restoreExerciseOpener} from './v2/exercise-detail.js';
import {bindWorkoutSportPicker} from './sections/workout/workout-sport-picker.js';
import {bindProfileHeader,curProfileName} from './v2/profile-header.js';
import {createStrengthFilters} from './v2/strength-filters.js';
import {createShell} from './v2/shell.js';
import {renderDiaryScreens} from './v2/diary-render.js';
import {showOtherExercises} from './v2/strength-panel-ui.js';
import {createChangePreview} from './v2/change-preview.js';
import {createDialogLifecycle} from './v2/dialog-lifecycle.js';
import {createJournalPresentationState} from './v2/journal-panel-ui.js';
import {bindJournalEntryActions,createJournalControls} from './v2/journal-controls.js';
import {initStrengthSort} from './v2/strength-overview.js';
// Интерфейс дневника: отрисовка, формы, синхронизация с GitHub.
import {isTestBuild,isDemo,profile} from './profiles.js';
import {workoutTon,setGymNames,setLocale,esc,fmt,ndAmb,groups,migrate,live} from './core.js';
import {largeDiary,releaseReplacement} from './large-diary.js';
import {createDiaryPersistence} from './diary-persistence.js';
import {GH,getRemote,putRemote} from './github.js';
import {createAccountPanel} from './v2/account-panel.js';
import {PICKABLE} from './catalog.js';
import {initPhotos,renderPhotos} from './photos-ui.js';
import {initTechnique,openTQ} from './technique-ui.js';
import {initItemEdit,openIE} from './item-edit-ui.js';
import {initLibrary,renderLibrary,musRoles} from './library-ui.js';
import {initMuscles,renderMuscles,openMV} from './muscles-ui.js';
import {initBody,renderBody,openB} from './body-ui.js';
import {initShare} from './v2/share-sheet.js';
import {initOverview,renderOverview} from './overview-ui.js';
import {initFood,renderFood,openFD,fdTot,myFoods0,foodDay} from './food-ui.js';
import {activeProgram,initProgram,renderProgram,progDone,programCompletion,programCompletionReceipt,openScheduledProgramWorkout,journalProgramCard,liveProgramInfo,openProgramStart,dayPicks,shareProgramData,shareCoachData,programPrefill} from './program-ui.js';
import {allScheduleEntries} from './sport-schedule.js';
import {initLive,startLive,openLive,liveActive,renderTimer as refreshLiveTimer,stepFor} from './sections/workout/live-ui.js';
import {createJournalWorkoutActions} from './v2/journal-workout-actions.js';
import {initRecipes,initPicks} from './recipes-ui.js';
import {initProfile,renderProfile} from './profile-ui.js';
import {initActivity,renderActivity,newAct} from './sections/workout/activity-ui.js';
import {createWorkoutGymPicker} from './sections/workout/workout-gym-picker.js';
// Анимированные фигуры (figure.js) отложены: показ в справочнике выключен до переработки
import {touchLocal} from './vault.js';
import {initGuide,openGuide,renderGuide} from './guide-ui.js';
import {mySports,onlyGym,sportOf,cleanActs} from './session.js';
import {sportProgressHTML} from './sport-ui.js';
import {initWellness,renderWellness,loadCycle,loadWell,loadSupps} from './wellness-ui.js';
import {loadHealth} from './health.js';
import {initDiary} from './diary-ui.js';
import {createJournalCalendar,journalCalendarAddress} from './v2/journal-calendar-ui.js';
import {inspectJournalDraft} from './v2/journal-calendar-draft.js';
import {initOnboard,maybeOnboard} from './onboard.js';
import {initI18n,getLang,locale,tr,t} from './i18n.js';
import {createBulkDumbbellClarification} from './v2/bulk-dumbbell-clarification.js';
const t9n=t;
import {watchDates} from './datefield.js';
import {holdDiaryWriters} from './diary-writer-gate.js';
import {deviceEraseBoot,bindDeviceEraseEntry} from './v2/device-erase-screen.js';
watchDates();
// Q16 (#146): начатая очистка дневника выполняется до замка записи и вместо запуска дневника.
await deviceEraseBoot({profile:profile(),language:localStorage.getItem('lia_lang'),testBuild:isTestBuild,demo:isDemo});
// Общий замок записи — до первого чтения дневника, держится, пока открыта вкладка.
// Пауза или нечитаемая отметка очистки не дают запустить дневник.
const writerGate=await holdDiaryWriters({profile:isDemo?'demo':profile()});
document.documentElement.dataset.writerGate=writerGate.state;
if(writerGate.state==='paused'||writerGate.state==='blocked')throw new Error('diary-paused-by-device-erase');
// язык — до первой отрисовки, чтобы интерфейс не «мигал» русским
await initI18n();setLocale(locale());
import {dayTotals} from './nutrition.js';
import {catalogOf,profileOf} from './muscles.js';
const $=s=>document.querySelector(s);
const RM=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const flash=createFlash({root:document,query:$,RM});
const setHTML=(el,html)=>{if(el._h===html)return false;el._h=html;el.innerHTML=html;return true};
const {openOv,closeOv,trap,bindDialogs}=createDialogLifecycle({
  getShell:()=>shell,RM,refreshLiveTimer,restoreExerciseOpener,restoreWorkoutOpener:opener=>restoreMovedWorkoutEditOpener(opener,()=>shell.journalCard()),
});
const openFix=createChangePreview({root:document,setHTML,openOverlay:openOv,dismissOverlay:ov=>shell.dismiss(ov)});
bindDialogs();
const addDays=(iso,n)=>{const d=new Date(iso+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
let gProg=null;// дата старта программы при режиме «Только из программы»
const strengthFilters=createStrengthFilters({query:$,today:()=>today(),addDays,render,onGym: value=>{gymF=value;sel=null}});
const gRange=(program=gProg)=>strengthFilters.range(program);
const gKey=strengthFilters.key;
installChartDismiss();
let W=[],B=[],M={},MC=[],PR={},FD=[],WA={},jAll=false,jSp='all',sel=null,gymF='Все',canWrite=true;
const {lastBW,nutPlan}=createNutritionContext({getBody:()=>B,getProfile:()=>PR,today:()=>today()});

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
  renderGuide();
  renderDiaryScreens({
    root:document,query:$,setHTML,strengthSort,
    workouts:()=>W,profileName:curProfileName,sportSwitch:ctxSwitch,applySportContext:applyCtx,
    catalogGym:()=>gymF,applyCatalog:result=>({gymF,knownM}=result),
    strengthOptions:()=>({gymF,gRange,...strengthFilters.values(),sel}),
    applyStrengthSelection:result=>{gProg=result.gProg;sel=result.sel},renderDetail,
    refreshJournal:()=>{
      journalView.render({query:$,setHTML,workouts:W,profile:PR,jSp,jAll,machines:mcMap(),lastBW,canWrite,routeHash:location.hash,today},{
        setSport:value=>{jSp=value},
        renderCalendar:(facts,options)=>journalCalendar.render(facts,options),
        renderSelectedCard:()=>shell.journalCard(),
      });
      // Карточка программы относится к силовым: при фильтре по другому виду её нет.
      const card=jSp==='all'||jSp==='strength'?journalProgramCard():'';
      setHTML($('#journalProgram'),card);$('#journalProgram').hidden=!card;
    },
    secondary:[renderBody,renderTemplates,renderMuscles,renderLibrary,renderFood,renderProgram,renderProfile],
    renderActivity,lastBW,renderWellness,renderOverview,
  });
  refreshSubs();
}
let knownM=new Map();

const strengthDetail=createStrengthDetail({root:$('#detail'),getState:()=>({workouts:W,muscles:M,gym:gymF,canWrite}),gRange,gKey,setHTML,RM,jumpWorkout:id=>jumpWorkout(id)});
const renderDetail=strengthDetail.render;

const journalWorkoutActions=createJournalWorkoutActions({
  query:$,getWorkouts:()=>W,getProfile:()=>PR,canWrite:()=>canWrite,openEd:(...args)=>openEd(...args),openFreshWorkout:open=>openFreshWorkout(open),
  flash,tonnage:w=>wTon(w),change,receipt,today:()=>today(),RM,setHTML,openShare:id=>void share.open({sharing:'workout',id}),
});
const {renderTemplates}=journalWorkoutActions;
const clarifyDumbbells=createBulkDumbbellClarification({getWorkouts:()=>W,change,flash,openFix:(...args)=>openFix(...args),tr,t9n});
document.addEventListener('click',async e=>{
  const t=e.target.closest('button');if(!t)return;
  if(t.dataset.tq){openTQ(t.dataset.tq);return}
  if(t.dataset.ie){openIE(t.dataset.ie,+t.dataset.ii,t.dataset.iex);return}
  if(t.dataset.ser!=null){strengthDetail.select(t.dataset.ser);render();return}
  if(t.dataset.mued){openMV(t.dataset.mued);return}
  if('allrec' in t.dataset){const box=t.previousElementSibling;box.classList.add('allrec');t.remove();box.querySelector('.xrow button,.xrow')?.focus({preventScroll:true});return}
  if('others' in t.dataset){const n=document.querySelectorAll('#list .ex').length;showOtherExercises();render();document.querySelectorAll('#list .ex')[n]?.focus({preventScroll:true});return}
  if('back' in t.dataset){if(shell.back())return;const cur=document.querySelector('#list .ex[aria-current=true]');$('#tab-growth .main>.panel').scrollIntoView({behavior:RM()?'auto':'smooth',block:'start'});cur&&cur.focus({preventScroll:true})}
  else if(t.dataset.k){shell.detail('exercise',t.dataset.k);sel=t.dataset.k;render();if(innerWidth<900)$('#detail').scrollIntoView({behavior:RM()?'auto':'smooth',block:'start'})}
  else if(t.dataset.ndall)return clarifyDumbbells(t);
  else return journalWorkoutActions.dispatch(t);
});
strengthFilters.bindSearch();

const {gymNames,renderGymPick}=createWorkoutGymPicker({query:$,getWorkouts:()=>W,getStorage:()=>ls,setHTML});
function exNames(){return [...knownM.keys()].sort((a,b)=>a.localeCompare(b,'ru'))}
const workoutEditor=createWorkoutEditor({
  query:$,getWorkouts:()=>W,getMuscles:()=>M,getMachines:()=>MC,getKnown:()=>knownM,
  getStorage:()=>ls,readDraftRaw:()=>localStorage.getItem('lia_draft'),canWrite:()=>canWrite,
  exNames,renderGymPick,tr,t,getLang,profile,isMobile:()=>mob.matches,today:()=>today(),
  openOv,closeOv,dismiss:overlay=>shell.dismiss(overlay),liveActive,openLive,
  change,record,receipt,flash,RM,stepOf:stepFor,programPrefill:()=>programPrefill(),
  focusCalendarEntry:id=>journalCalendar.focusEntry(id),resetCalendarRoute:()=>{calendarFormRoute=null;},
});
const {openEd,openFreshWorkout,startToday,readManualDraft,clearWorkoutDraft,mcMap,wtSeg,limbOf}=workoutEditor;
let calendarFormRoute=null;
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
const addLabel=()=>{$('#add .lab').textContent=document.documentElement.dataset.tab==='journal'?'Записать тренировку':document.documentElement.dataset.tab==='body'&&mob.matches?'Записать замер':'Записать тренировку'};
mob.addEventListener('change',addLabel);
$('#add').onclick=()=>document.documentElement.dataset.tab==='body'&&mob.matches?openB(null):pickSport('past');
const pickSport=bindWorkoutSportPicker({
  query:$,getProfile:()=>PR,getWorkouts:()=>W,setHTML,openOv,closeOv,liveActive,openLive,
  openStrengthForm:()=>openEd(null),startLive:()=>{if(liveActive()||!openProgramStart())startLive()},newAct,
});
bindJournalEntryActions({query:$,getSport:()=>jSp,canWrite:()=>canWrite,pickSport});
{let lastY=0;const compactButton=()=>{const y=scrollY+$('#appView').scrollTop,h=document.documentElement;if(y>lastY+8&&y>160)h.classList.add('fabmin');else if(y<lastY-16||y<160)h.classList.remove('fabmin');if(Math.abs(y-lastY)>8)lastY=y};
  addEventListener('scroll',compactButton,{passive:true});$('#appView').addEventListener('scroll',compactButton,{passive:true})}
workoutEditor.bindForm();

const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);
bindDiaryFileActions({
  query:$,today,flash,t,openFix,loadCycle,loadWell,loadSupps,loadHealth,
  getState:()=>({workouts:W,body:B,muscles:M,machines:MC,profile:PR,food:FD,water:WA}),
  getRestore:()=>persistence,remoteBase:()=>remoteBase(),
});
bindDeviceEraseEntry({profile:profile(),locale:getLang,diaryName:curProfileName,testBuild:isTestBuild,demo:isDemo,
  downloadBackup:()=>$('#bk').click()});
// Пять разделов, внутри — подразделы (вкладки-чипы над содержимым)
const GROUPS=[['today',[['progress','Сегодня']]],
  ['train',[['journal','Журнал'],['program','Программы'],['library','Упражнения'],['other','Новая тренировка']]],
  ['food',[['food','Дневник'],['recipes','Рецепты']]],
  ['progress',[['sports','Общий'],['growth','Силовые'],['muscles','Мышцы'],['recovery','Восстановление'],['body','Вес и замеры'],['steps','Шаги']]],
  ['profile',[['profile','Профиль'],['health','Здоровье'],['supps','Добавки и витамины'],['cycle','Цикл']]],
  ['guide',[['guide','Гид'],['terms','Ответственность и условия']]]];
const TABS=GROUPS.flatMap(g=>g[1].map(x=>x[0])),grpOf=t=>GROUPS.find(g=>g[1].some(x=>x[0]===t));
// Факты самочувствия открываются в отдельном подразделе.
function progressSports(range,sport,hasData,training){
  return hasData?sportProgressHTML(W,PR,today(),lastBW(),sport,range,training):'';
}
// Состав подразделов зависит от дневника («Цикл», «Силовые», «Мышцы»): после загрузки данных он собирается заново.
const subsOf=t=>{const [g,all]=grpOf(t),gymC=gymInCtx();return g==='guide'?[]:all.filter(([k])=>(k!=='cycle'||PR.sex==='f'||t==='cycle')&&k!=='other'&&(gymC||!['growth','muscles'].includes(k)||k===t))};
let subsShown=null;
const refreshSubs=()=>{const t=document.documentElement.dataset.tab;if(subsShown!==null&&TABS.includes(t)&&subsOf(t).map(([k])=>k).join()!==subsShown)showTab()};
function showTab(){const h=location.hash.slice(1).split('?')[0],t=TABS.includes(h)?h:'progress';document.documentElement.dataset.tab=t;addLabel();
  for(const n of TABS){const el=$('#tab-'+n);const was=el.hidden;el.hidden=t!==n;if(t===n&&was){el.classList.remove('tabin');void el.offsetWidth;el.classList.add('tabin');clearTimeout(el._tt);el._tt=setTimeout(()=>el.classList.remove('tabin'),700)}}
  if(t==='body')for(const sv of [$('#bw')]){delete sv.dataset.drawn;sv._draw&&sv._draw()}
  if(t==='body')renderPhotos();
  if(t==='food'){const c=$('#fch');if(c){delete c.dataset.drawn;c._draw&&c._draw()}}
  if(t==='muscles'){const c=$('#mch');if(c){delete c.dataset.drawn;c._draw&&c._draw()}}
  if(['cycle','supps','health','recovery'].includes(t))renderWellness(t);
  if(t==='profile')renderProfile();
  const [g]=grpOf(t),subs=subsOf(t);subsShown=subs.map(([k])=>k).join();
  for(const a of document.querySelectorAll('a[data-grp]')){const on=a.dataset.grp===g;a.setAttribute('aria-current',on?'page':'false');if(on)a.setAttribute('href','#'+t)}
  for(const a of document.querySelectorAll('#railGuide')){a.setAttribute('aria-current',g==='guide'?'page':'false')}
  const sn=$('#subnav');sn.hidden=subs.length<2;
  if(subs.length>1)setHTML($('#subw'),subs.map(([k,l])=>`<a class="subLink" href="#${k}" aria-controls="tab-${k}"${k===t?' aria-current="page"':''}>${l}</a>`).join(''));
  {const w=$('#subw'),c=w.querySelector('[aria-current=page]');if(c&&!sn.hidden){const l=c.offsetLeft-w.offsetLeft;if(l<w.scrollLeft||l+c.offsetWidth>w.scrollLeft+w.clientWidth)w.scrollLeft=Math.max(0,l-16)}}
  shell.layout(t,g);
  if(t==='progress'&&window._ro){const c=$('#ch');if(c){delete c.dataset.drawn;window._ro.disconnect();window._ro.observe(c)}}}
const journalControls=createJournalControls({
  query:$,root:document,render,getExpanded:()=>jAll,setExpanded:value=>{jAll=value},
  setSport:value=>{jSp=value},getGym:()=>gymF,setGym:value=>{gymF=value},getDiary:()=>({workouts:W,body:B,muscles:M,machines:MC}),
  today,addDays,RM,setHTML,
});
journalControls.bindFilters();

strengthFilters.bindPeriod();
installResponsiveTables();
// «Посмотреть на примере»: полоса сверху — что это и как завести свой дневник
if(isDemo){const b=document.createElement('div');b.className='demobar';b.setAttribute('role','note');
  b.innerHTML='<div class="wrap"><p><b>Демо · без сохранения</b> <span class="dbx">Здесь можно менять записи. После перезагрузки изменения исчезнут.</span></p><a class="primary" href="./">Мой дневник</a></div>';
  $('#appView').prepend(b)}
// тестовая версия (/test/): видно сразу, что это не основной дневник
else if(isTestBuild){const b=document.createElement('div');b.className='demobar testbar';b.setAttribute('role','note');
  // основная версия: из /test/ — соседняя папка, с отдельного адреса TEST (#126) — GitHub Pages
  const STABLE_APP=location.pathname.includes('/test/')?'../../app/':'https://strebivo.com/app/';
  b.innerHTML=`<div class="wrap"><p><b>Тестовая версия.</b> <span class="dbx">Записи хранятся отдельно от основного дневника.</span></p><a class="primary" href="${esc(STABLE_APP)}">Основная версия</a></div>`;
  $('#appView').prepend(b)}
const ls={read:k=>{try{return {ok:true,value:localStorage.getItem(k)}}catch(e){return {ok:false}}},get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v);return true}catch(e){return false}},del:k=>{try{localStorage.removeItem(k)}catch(e){}}};
// «⋯» в шапке «Журнала» открывает переключатель вида, даты, действия и отчёт программы; выбор запоминается на устройстве.
const journalTools=open=>{$('#tab-journal').classList.toggle('jtools',open);$('#journalMore').setAttribute('aria-expanded',String(open))};
journalTools(ls.get('lia_jtools')==='1');
$('#journalMore').addEventListener('click',()=>{const open=!$('#tab-journal').classList.contains('jtools');journalTools(open);ls.set('lia_jtools',open?'1':'0')});
const syncUI=createDiarySyncUI({query:$,root:document,isDemo,tr,openOv,closeOv,
  getPersistence:()=>persistence,getShell:()=>shell,getRepo:()=>GH.r,
  confirmReplace:message=>confirm(message),openAccount:()=>account.open(),accountOn:()=>account.on,
});
// Дневник в аккаунте вместо GitHub: пока не перенесён, всё работает как раньше.
// без входа открыт только основной профиль: у остальных экрана входа нет
if(!isDemo&&!isTestBuild&&profile()!=='main'&&!ls.get('lia_account')){ls.del('lia_profile');location.reload()}
const account=createAccountPanel({query:$,ls,tr,t,openOv,closeOv,getPersistence:()=>persistence,getState:()=>({workouts:W,body:B,muscles:M,machines:MC,profile:PR,food:FD,water:WA}),
  available:!isDemo&&(isTestBuild||profile()==='main'),space:isTestBuild?'test':'main',github:{getRemote}});
const {sync:vaultSync,bindTouch:bindVaultTouch}=createVaultSync({getPersistence:()=>persistence,getVault:()=>PR.vault,change,onPull:()=>{render();renderOverview();const t=document.documentElement.dataset.tab;if(['cycle','supps','health','recovery'].includes(t))renderWellness(t);showTab();flash('Личные данные подтянуты с другого устройства')}});
// повреждённые записи «другой тренировки» пропускаются только при показе: в GitHub они остаются как были (#123)
let badNote='';
const setNut=n=>{PR=n.profile||{};if(PR.acts!=null){const c=cleanActs(PR.acts);if(c.bad){PR={...PR,acts:c.acts};const t=`Пропущено повреждённых блоков в других тренировках: ${c.bad}. В дневнике ничего не изменено.`;if(t!==badNote){badNote=t;setTimeout(()=>flash(t),0)}}}setGymNames(PR.gymNames);FD=n.food||[];WA=n.water||{}};
const demoNotice=()=>tr('Это демо. После перезагрузки изменения исчезнут.');
function receipt(message,action){
  if(persistence.localFailed) return flash(tr('Не удалось сохранить на устройстве'),undefined,{kind:'err'});
  localReceipt(message,action);
}
function localReceipt(message,action){
  flash(isDemo?demoNotice():message,action,isDemo?undefined:{kind:'ok'});
}
function record(op,error,after=[]){
  if(changeBatch([op,...after])) return true;
  error.textContent=tr('Не удалось сохранить на устройстве');
  return false;
}
const persistence=createDiaryPersistence({
  ls,isDemo,repo:GH.r,path:GH.p,largeDiary,releaseReplacement,...(account.on?account.remote:{getRemote,putRemote}),
  getState:()=>({workouts:W,body:B,muscles:M,machines:MC,profile:PR,food:FD,water:WA}),
  setInitialState:n=>{B=n.body;M=n.muscles;MC=n.machines;PR=n.profile;FD=n.food;WA=n.water;setGymNames(PR.gymNames);W=migrate(n.workouts)[0]},
  setState:(n,raw=false)=>{W=n.workouts;B=n.body;M=raw?n.muscles:n.muscles||{};MC=raw?n.machines:n.machines||[];setNut(n)},
  setSt:syncUI.setSt,showRestoreActions:syncUI.showRestoreActions,
  flash,tr,t,locale,render,renderWellness,openActions:()=>profileHeader.openActions(),vaultSync,maybeOnboard,touchLocal,online:()=>navigator.onLine!==false,
  exportPending:(pending,unsaved)=>dl('strebivo-pending-'+today()+'.json',JSON.stringify({pending,unsaved}),'application/json'),
});
bindVaultTouch();
const {changeBatch,remoteBase,sync}=persistence;
// Registered Journal callbacks capture this delegate before persistence is constructed.
function change(op){return persistence.change(op)}
syncUI.bindRestore(persistence);
persistence.finishRecovery();
addEventListener('online',()=>sync());
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')persistence.syncIfStale()});
syncUI.bindSync(persistence,sync);
account.bind();
/* меню */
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
workoutEditor.bindMachineAndHistory();

/* ---------- питание ---------- */
const kc=v=>Math.round(v).toLocaleString(locale());
const trainedOn=d=>W.some(w=>w.date===d);
/* ---------- быстрая запись и голос ---------- */
const qNames=()=>[...exNames(),...PICKABLE.map(c=>c.n).filter(n=>!knownM.has(n))];
workoutEditor.bindQuick({browser:window,names:qNames});

journalControls.bindSummary();
/* «Тренировка дня»: форма заполнена по подходящей прошлой тренировке с прогрессией — остаётся проверить и сохранить */
function jumpWorkout(wid){
  const go=()=>journalControls.revealWorkout(wid);
  if(location.hash!=='#journal'){location.hash='journal';setTimeout(go,60)}else go()}
function openFoodGoal(){
  location.hash='food';
  setTimeout(()=>{const d=$('#fgoal');if(!d.open)d.querySelector('summary').click();d.scrollIntoView({block:'start',behavior:'instant'})},60)}
function liveToday(wid){const src=W.find(w=>w.id===wid);if(!src)return;startLive((src.items||[]).map(it=>({...it})),{gym:src.gym})}


/* ---------- фото прогресса (только на устройстве) ---------- */
/* ---------- шаблоны тренировок ---------- */


// запуск — после всех объявлений
installServiceWorkerUpdate(liveActive);
/* ---------- программа, цикл, БАДы, здоровье ---------- */
// переход к прогрессу упражнения (из справочника и мышц)
const goGrowth=ex=>{sel=ex;$('#q').value='';gymF='Все';location.hash='growth';render()};
const ctx={changeBatch,openFix:(P,onOk)=>openFix(P,onOk),record,receipt,localReceipt,demoNotice:isDemo?demoNotice():null,dismiss:(ov,committed)=>shell.dismiss(ov,committed),openHelp:id=>openGuide(id),startLive:(i,m)=>startLive(i,m),W:()=>W,WC:()=>live(W),B:()=>B,PR:()=>PR,afterProfile:()=>showTab(),change,flash,openEd,openOv,closeOv,setHTML,today,exNames,canWrite:()=>canWrite,gyms:()=>gymNames(),onLocal:()=>{renderOverview();renderLibrary();renderProgram();const g=W.length&&groups(W).find(x=>x.key===sel);if(g){$('#detail')._h=null;renderDetail(g)}}};
const share=initShare({W:()=>W,B:()=>B,M:()=>M,MC:()=>MC,today,flash,program:shareProgramData,coach:shareCoachData,growthRange:()=>{const [from,to]=gRange();
  return {from,to,label:gProg?'за программу':from?'за период':'за всё время'}}});
initProgram(ctx);initGuide({openOv,dismiss:ov=>shell.dismiss(ov)});initPhotos(ctx);initOverview({...ctx,signIn:account,M:()=>M,MC:()=>MC,FD:()=>FD,WA:()=>WA,canWrite:()=>canWrite,change,ctxIsSport,ctxList,ctxSport,exNames,flash,kc,lastBW,liveToday,mcMap,nutPlan,pctT,pickSport,progressSports,setHTML,startToday,today,trainedOn,wTon});initBody({...ctx,openFoodGoal,M:()=>M,MC:()=>MC,FD:()=>FD,WA:()=>WA,lineChart,kc,pctT,mob,canWrite:()=>canWrite});initFood({...ctx,FD:()=>FD,WA:()=>WA,lastBW,nutPlan,trainedOn,kc,mob,ls,tipify});initMuscles({...ctx,M:()=>M,mcMap,tipify,RM,goGrowth});initLibrary({...ctx,M:()=>M,openTQ:ex=>shell.technique(ex),canWrite:()=>canWrite,goGrowth});initItemEdit({...ctx,wtSeg,limbOf,mob,RM});initTechnique({...ctx,M:()=>M,musRoles});initExerciseDetail();initLive({shareWorkout:id=>void share.open({sharing:'workout',id}),...ctx,ndAmb,programInfo:liveProgramInfo,dayPicks,finishLiveRoute:()=>shell.finishLiveRoute(),names:()=>qNames(),ton:wTon,hasTech:ex=>!!(catalogOf(ex)||profileOf(ex,M)),openTech:ex=>openTQ(ex),mcName:id=>{const m=MC.find(x=>x.id===id);return m?[m.brand&&m.brand!=='Другая'?m.brand:'',m.model].filter(Boolean).join(' ')||'свой тренажёр':''},programCompletion,programCompletionReceipt,progDone:(pr,w)=>progDone(pr,w)});initRecipes({...ctx,fDay:foodDay,left:()=>{const P=nutPlan();return P.target?Math.round(P.target-dayTotals(FD,foodDay()).kcal):null},myFoods:myFoods0,addFood:e=>{openFD(null);$('#fd_q').value=e.name;$('#fd_g').value=fmt(e.g);$('#fd_k').value=fmt(e.k100);$('#fd_p').value=fmt(e.p100);$('#fd_f').value=fmt(e.f100);$('#fd_c').value=fmt(e.c100);fdTot()}});initPicks();initWellness({...ctx,activeProgram});initDiary(ctx);initOnboard(ctx);initProfile(ctx);initActivity(ctx);renderActivity(lastBW());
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
{const sp=document.getElementById('splash');if(sp)setTimeout(()=>{sp.classList.add('out');setTimeout(()=>{sp.remove();document.documentElement.classList.remove('boot')},matchMedia('(prefers-reduced-motion: reduce)').matches?0:250)},0);else document.documentElement.classList.remove('boot')}
bindMoreMenus(document);
// Дневник собрался: boot-fail.js больше не показывает экран ошибки.
document.documentElement.dataset.booted='1';
// Жёлтая полоса «Нет сети».
const offbar=()=>{$('#offbar').hidden=navigator.onLine!==false};
addEventListener('online',offbar);addEventListener('offline',offbar);offbar();
