// «Тренировка идёт»: подходы с галочками, прошлый результат и план напротив каждого подхода,
// типы подходов (разминка / рабочий / дроп-сет), таймер отдыха, черновик на устройстве
// (IndexedDB + копия в localStorage, отдельно для каждого профиля), свёрнутая панель внизу экрана.
// При завершении подходы складываются в обычную запись тренировки.
import {gymName, esc, fmt, num, dShort, prsOf, prTxt, live as liveW, plural, wtOf, weightPolicy, BANDS, bandOf, isHold, planCount, workoutFacts, e1Row} from '../../core.js';
import {readTrainingPreference,trainingPreferenceOp} from '../../training-preferences.js';
import {newWorkoutItem} from '../../workout-patch.js';
import {formatHoldDuration,parseHoldDuration,MAX_HOLD_SECONDS} from '../../hold-duration.js';
import {compKey, resolve, variantsOf, isAssistW, sameExerciseName} from '../../exercises.js';
import {exerciseAssignment,exerciseConditionLabels} from '../../exercise-annotations.js';
import {liveItems, vpick, replaceEntry, setCond, carriedVariant} from '../../live-core.js';
export {liveItems};
import {recView} from '../../engine-view.js';
import {programLoadView} from '../../engine-view.js';
import {adviceMode} from '../../advice-mode.js';
import {planWeightText} from '../../v2/plan-weight-copy.js';
import {parseSet} from '../../quick.js';
import {catalogOf} from '../../muscles.js';
import {shareWorkout} from '../../share.js';
import {getLang,tr,t} from '../../i18n.js';
import {profile,isDemo} from '../../profiles.js';
import {mountWorkoutLayout,exerciseNavHtml,ux,ue,uxIcon,workoutConditions} from './live-workout.js';

const KEY = 'lia_live', RKEY = 'lia_rest', AKEY = 'lia_restauto', SKEY = 'lia_steps', IDB_KEY = () => (document.documentElement.dataset.channel === 'test' ? 'live:T:' : 'live:') + profile(); // тестовая сборка — свой ключ (D-01)
const $ = s => document.querySelector(s);
const VKEY='lia_live_view';
const RMAP='lia_rests';
const viewState=new WeakMap(), finishState=new WeakMap(), sessionWatch=new WeakMap();
const howOpen=new WeakSet();
const invalidHold=new WeakMap();
let correction=null, hydration=null, startAfterLoad=null, localRevision=0, feedbackTimer=0, viewChoice=null;
const editFor=(entry,set)=>correction?.session===S&&correction.entry===entry&&correction.set===set?correction:null;
const viewStyle=()=>viewChoice||(ls.get(VKEY)==='focus'?'focus':'table');
const currentView=()=> {
  if(!S)return {entry:null,set:null,weight:null};
  let state=viewState.get(S);
  if(!state){state={entry:null,set:null,weight:new WeakSet(),rest:null};viewState.set(S,state);}
  if(!S.list.includes(state.entry)){
    state.entry=S.list.find(e=>e.sets.some(s=>!s.done))||S.list[0]||null;
    state.set=null;
  }
  if(!state.entry?.sets.includes(state.set))state.set=state.entry?.sets.find(s=>!s.done)||null;
  return state;
};
const ls = {
  get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
  del: k => { try { localStorage.removeItem(k); } catch (e) { /* нет доступа */ } },
};
// IndexedDB: надёжнее localStorage (не упирается в квоту строк, не чистится вместе с «данными страниц»)
let dbP = null;
function db() {
  if (!dbP) dbP = new Promise((res, rej) => {
    try { const r = indexedDB.open('lia', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }
    catch (e) { rej(e); }
  });
  return dbP;
}
async function idbGet(k) { const d = await db(); return new Promise((res, rej) => { const q = d.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); }
async function idbPut(k, v) { const d = await db(); return new Promise((res, rej) => { const t = d.transaction('kv', 'readwrite'); if (v === null) t.objectStore('kv').delete(k); else t.objectStore('kv').put(v, k); t.oncomplete = () => res(true); t.onerror = () => rej(t.error); }); }

let C = null, S = null, DR = [], lock = null, saveErr = false, replaceAt = -1,lastStart=0;
async function keepAwake() {
  if (!S || lock || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
  try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch (e) { lock = null; }
}
function letSleep() { try { lock && lock.release(); } catch (e) { /* уже отпущен */ } lock = null; }

// активное время: накопленное до откладывания в черновик + с последнего возобновления
const activeSec = () => S ? (S.acc || 0) + (Date.now() - S.t0) / 1000 : 0;
const shelve=x=>{
  const next={...x,acc:(x.acc||0)+(Date.now()-x.t0)/1000,saved:Date.now()};
  if(sessionWatch.has(x))sessionWatch.set(next,sessionWatch.get(x));
  return next;
};
const mmss = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
const pref=(kind,key=null)=>readTrainingPreference(C?.PR?.(),kind,key);
const fallback=(value,local)=>value===undefined?local:value;
function persistPreference(kind,key,value,localKey,localValue) {
  if (!C?.canWrite?.() && pref(kind,key)!==undefined) return false;
  const before=ls.get(localKey);
  if (!ls.set(localKey,localValue)) return false;
  const op=trainingPreferenceOp(C?.PR?.(),kind,key,value);
  if (op && C?.canWrite?.() && !C.change(op)) {
    if (before===null) ls.del(localKey);else ls.set(localKey,before);
    return false;
  }
  return true;
}
const restLen=()=>{const seconds=fallback(pref('restSeconds'),+ls.get(RKEY));return Number.isInteger(seconds)&&seconds>=1&&seconds<=3600?seconds:90;};
const parseRestPreferences=()=>{try {const data=JSON.parse(ls.get(RMAP)||'{}');return data&&!Array.isArray(data)&&typeof data==='object'?data:{};} catch{ return {}; }};
function restKey(e) {
  if(!e)return '';
  const r=resolve(e);
  return JSON.stringify([r.fid,r.vid,e.mc||'',e.mc?'':S?.gym||'']);
}
const configuredRest=e=>{
  const key=restKey(e),v=fallback(pref('restByVariant',key),parseRestPreferences()[key]);
  return Number.isInteger(v)&&v>=1&&v<=3600?v:restLen();
};
// таймер отдыха после подхода — по желанию (по умолчанию выключен)
const restAuto = () => fallback(pref('autoRest'),ls.get(AKEY)==='1')===true;

/* ---------- шаг веса ---------- */
// Шаг зависит от снаряда: штанга нагружается с двух концов (блин 1,25 → +2,5 к общему весу),
// тренажёр с блинами — с одной точки навески (+1,25), гантели — по ряду гантелей, блоки — по плитам стека.
// в кнопке — четыре основных шага; любой другой (0,5, 2, 4, 4,5, 7 …) — через «Другой»
export const STEPS = [1, 1.25, 2.5, 5];
const stepKey = e => e.ex + '|' + (e.mc || '');
function stepsMap() { try { return JSON.parse(ls.get(SKEY) || '{}') || {}; } catch (e) { return {}; } }
// Таблица «снаряд → шаг по умолчанию». Та же таблица стоит в «Гиде» (материал 6), совпадение проверяет тест.
export const STEP_TABLE = [
  ['Штанга, Смит, гакк и жим ногами с блинами', 2.5, 'блины по 1,25 кг с двух сторон'],
  ['Рычажный тренажёр с одной точкой навески', 1.25, 'один блин 1,25 кг'],
  ['Блок, кроссовер', 2.5, 'плиты стека по 2,5 кг'],
  ['Блочный тренажёр', 5, 'плиты стека по 5 кг'],
  ['Гантели', 1, 'ряд гантелей через 1 кг'],
  ['Гиря', 4, 'гири через 4 кг'],
  ['Свой вес, резинка, остальное', 1, ''],
];
export function defaultStep(ex) {
  const c = catalogOf(ex), eq = c?.eq, mt = c?.mt;
  if (eq === 'bb' || eq === 'sm' || mt === 'hack' || mt === 'legpress') return 2.5; // блины с двух сторон
  if (eq === 'pl') return 1.25;                                                    // одна точка навески
  return eq === 'db' ? 1 : eq === 'kb' ? 4 : eq === 'cb' || mt === 'cable' ? 2.5 : eq === 'mc' ? 5 : 1;
}
// подпись колонки веса: на одну руку, на одну ногу или общий
export const WT_HEAD = {arm: 'кг на руку', leg: 'кг на ногу', total: 'кг всего'};
const stepOf = e => fallback(pref('stepByMachine',stepKey(e)),stepsMap()[stepKey(e)]) || defaultStep(e.ex);
/** Шаг веса упражнения: свой (по упражнению и тренажёру) или по снаряду из справки. */
export const stepFor = stepOf;
// Выбранный подход известен только в текущей вкладке; в сохранённом черновике нет курсора.
const overviewSelection = new WeakMap();
function selectOverviewExercise(target) {
  if(!S) return;
  const control=target.closest('[data-f], [data-ok]');
  const index=control?.closest('.lvx')?.dataset.i;
  const selected=S.list[index];
  if(selected) overviewSelection.set(S,selected);
}
const workoutIds=()=>S?.list.flatMap(e=>e.sets)||[];
const watchFields=['#lv_kc','#lv_hr','#lv_hm'];
const restoreWatch=()=>watchFields.forEach((id,i)=>{$(id).value=sessionWatch.get(S)?.[i]||'';});
const hasCompleted=()=>workoutIds().some(s=>s.done);
function focusFields(index,k,field='r') {focusIn(index,`[data-f="${field}"][data-k="${k}"]`);}
function feedback(key) {
  const msg=ux(key);
  $('#lv_say').textContent=msg;
  const line=$('#lv_feedback');clearTimeout(feedbackTimer);
  // Эта короткая, видимая квитанция говорит только о текущем действии, не о записи в журнал.
  line.textContent=isDemo?ux('demo',msg):msg;line.hidden=false;
  feedbackTimer=setTimeout(()=>{line.hidden=true;},3500);
}
function titlePanel(open) {
  if(!open&&gymForFinish){gymForFinish=null;$('#lv_details').removeAttribute('data-gym-ask');}
  const p=$('#lv_details'), detail=p.querySelector('.lvset');
  p.hidden=!open;detail.open=open;
  $('#lv_title').setAttribute('aria-expanded',String(open));
  if(open){
    ($('#lv_gym').disabled?$('#lv_ra'):$('#lv_details [data-gym][aria-pressed=true]')||$('#lv_details [data-gym]')).focus({preventScroll:true});
  } else $('#lv_title').focus({preventScroll:true});
}
// Под поиском — два списка с «+»: из программы на сегодня и недавние. Пока в поиске есть текст, их нет.
const PICK_LIMIT=8;
function renderPicks() {
  const box=$('#lv_picks');
  if(!box||!S)return;
  box.hidden=replaceAt>=0||!!$('#lv_q').value.trim();
  if(box.hidden)return;
  const used=S.list.map(e=>e.ex), free=name=>!used.some(u=>sameExerciseName(u,name));
  const plan=(C.dayPicks?.(S.prog)||[]).filter(x=>free(x.ex));
  const recent=[];
  for(const w of [...liveW(C.W())].sort((a,b)=>a.date<b.date?1:-1)){
    for(const it of w.items||[]){
      if(recent.length>=PICK_LIMIT)break;
      if(it.wu||!it.ex||!free(it.ex)||[...plan,...recent].some(x=>sameExerciseName(x.ex,it.ex)))continue;
      recent.push({ex:it.ex,date:w.date,w:+it.w||0,r:+it.r||0});
    }
    if(recent.length>=PICK_LIMIT)break;
  }
  const row=(x,sub)=>`<li><span><b translate="no">${esc(x.ex)}</b><small>${esc(sub)}</small></span><button type="button" class="ghost" data-pick="${esc(x.ex)}" aria-label="${esc(t('Добавить: {0}',x.ex))}">+</button></li>`;
  const list=(title,items,sub)=>items.length?`<h3>${esc(tr(title))}</h3><ul>${items.map(x=>row(x,sub(x))).join('')}</ul>`:'';
  const html=list('Из программы на сегодня',plan,x=>[x.plan,Number.isFinite(x.w)?t('совет: {0} кг',fmt(x.w)):''].filter(Boolean).join(' · '))
    +list('Недавние',recent,x=>[dShort(x.date),x.w?`${t('{0} кг',fmt(x.w))} × ${x.r}`:x.r?`${x.r} ${plural(x.r,'повтор','повтора','повторов')}`:''].filter(Boolean).join(' · '));
  box.innerHTML=html?html+`<p class="note">${esc(tr('Подходы подставятся по прошлому разу.'))}</p>`:'';
}
function revealEntry(opener=null) {
  const entry=$('#lv_entry');
  entry.hidden=false;
  if(opener)entry.dataset.from=opener;
  entry.classList.toggle('lv-popup',!!opener&&replaceAt<0);
  renderPicks();
  $('#lv_q').focus();
  $('#lv_q').scrollIntoView({block:'nearest'});
}
function closeDisclosure(box,control,fallback=null) {
  if(!box||box.hidden||box.closest('[hidden]'))return false;
  box.hidden=true;control?.setAttribute('aria-expanded','false');
  const opener=control?.getClientRects().length?control:fallback;
  opener?.focus();
  return true;
}
function dismissWorkoutInner(field) {
  if(listOpen()){showList(false);$('#lv_list .lvx:not([hidden]) [data-live-list]')?.focus({preventScroll:true});return true;}
  if(closeDisclosure($('#lv_rsel'),$('#lv_rbtn')))return true;
  const li=$('#lv_list .lvx:not([hidden])');
  if(li){
    const more=li.querySelector('[data-more]');
    // A custom value belongs to the step disclosure, not to the workout or its journal.
    if(closeDisclosure(li.querySelector('.lvstf'),li.querySelector('[data-stother]'),more)||
      closeDisclosure(li.querySelector('.lvsteps'),li.querySelector('[data-stp]'),more)||
      closeDisclosure(li.querySelector('.lvline'),li.querySelector('[data-line]'),more)||
      closeDisclosure(li.querySelector('.lvvar'),li.querySelector('[data-var]'),more)||
      closeDisclosure(li.querySelector('.lvmenu'),more))return true;
  }
  const search=$('#lv_entry');
  if(!search.hidden&&search.dataset.from){
    const trigger=$(search.dataset.from);
    search.hidden=!!S?.list.length;resetReplace();$('#lv_q').value='';
    trigger?.focus();return true;
  }
  if(!$('#lv_details').hidden){titlePanel(false);return true;}
  if((document.documentElement.classList.contains('kbopen')&&field.matches('input,textarea'))||field.matches('#lv input[data-f]:not([readonly])')){field.blur();return true;}
  if(correction?.session===S&&correction){closeCorrection();return true;}
  return false;
}
function showWorkoutName() {
  const name=tr(S.title||'Тренировка идёт');
  displayText($('#lv_h'),name);
  if($('#lv_sheet_sub'))displayText($('#lv_sheet_sub'),name);
  $('#lv_title').setAttribute('aria-label',ux('settingsNamed',name));
}
let shownEntry=null;
// Активная вкладка упражнения всегда видна целиком: после «Дальше» и отметки подхода список вкладок
// перерисовывается, и выбранная вкладка оставалась обрезанной у края. Прокручиваем только саму ленту, не экран.
function keepActiveChip() {
  const strip=$('#lv_exercises'), on=strip?.querySelector('[aria-pressed="true"]');
  if(!on)return;
  const box=strip.getBoundingClientRect(), r=on.getBoundingClientRect(), gap=8;
  if(strip.scrollWidth>strip.clientWidth){
    if(r.left<box.left+gap)strip.scrollLeft-=box.left+gap-r.left;
    else if(r.right>box.right-gap)strip.scrollLeft+=r.right-(box.right-gap);
  }
  if(strip.scrollHeight>strip.clientHeight){
    if(r.top<box.top+gap)strip.scrollTop-=box.top+gap-r.top;
    else if(r.bottom>box.bottom-gap)strip.scrollTop+=r.bottom-(box.bottom-gap);
  }
}
const listOpen=()=>$('#lv .dlg').classList.contains('lv-listopen');
function showList(on) {
  $('#lv .dlg').classList.toggle('lv-listopen',on);
  $('#lv_list .lvx:not([hidden]) [data-live-list]')?.setAttribute('aria-expanded',String(on));
  if(on)$('#lv_exercises [aria-pressed="true"]')?.focus({preventScroll:true});
  if(on)keepActiveChip();
}
function selectExercise(index,focus) {
  const e=S?.list[index];if(!e)return;
  if(correction?.session===S&&correction.entry!==e){$('#lv_say').textContent=ux('pendingCorrection');$('#lv_cancel_correction').focus();return;}
  const st=currentView();
  if(st.entry!==e)st.set=e.sets.find(s=>!s.done)||null;
  st.entry=e;overviewSelection.set(S,e);
  render();
  if(focus==='name') focusIn(index,'h3');
  if(focus==='nav'){
    const chip=$(`#lv_exercises [data-live-ex="${index}"]`);
    chip?.focus({preventScroll:true});chip?.scrollIntoView({block:'nearest',inline:'nearest'});
  }
}
function selectSet(e,k,edit=false) {
  const set=e?.sets[k];if(!set)return;
  // Аудит 21.12: нетронутую правку другого подхода закрываем молча, чтобы можно было перейти к соседнему подходу.
  if(correction?.session===S&&!editFor(e,set)&&correctionUntouched())correction=null;
  if(correction?.session===S&&!editFor(e,set)){
    $('#lv_say').textContent=ux('pendingCorrection');$('#lv_cancel_correction').focus();return;
  }
  const st=currentView();st.entry=e;st.set=set;
  if(edit&&set.done){
    correction={session:S,entry:e,set,value:{...set}};
  }
  render();
  const ei=S.list.indexOf(e);
  if(edit)focusFields(ei,k,num(set.w)!=null?'w':'r');
  else focusIn(ei,`[data-live-select-set="${k}"]`);
}
const correctionUntouched=()=>{
  const c=correction;if(!c)return true;
  const same=(a,b)=>String(a??'')===String(b??'');
  return !c.badWeight&&!invalidHold.has(c)&&same(c.value.w,c.set.w)&&same(c.value.r,c.set.r)&&(c.value.k||'n')===(c.set.k||'n');
};
function closeCorrection() {
  if(!correction)return;
  const {entry,set}=correction;correction=null;
  const st=currentView();if(st.entry===entry)st.set=entry.sets.find(s=>!s.done)||null;
  render();
  focusIn(S.list.indexOf(entry),`[data-live-select-set="${entry.sets.indexOf(set)}"],[data-ok="${entry.sets.indexOf(set)}"]`);
}
function applyCorrection(e,k) {
  const copy=editFor(e,e.sets[k]);if(!copy)return;
  if(invalidHold.has(copy)){ $('#lv_say').textContent=ux('holdInvalid');focusFields(S.list.indexOf(e),k);return;}
  if(!(num(copy.value.r)>0)){ $('#lv_say').textContent=ux('validation');focusFields(S.list.indexOf(e),k);return;}
  if(copy.badWeight){$('#lv_say').textContent=ux('invalidWeight');focusFields(S.list.indexOf(e),k,'w');return;}
  // Лия 21.12: подход с весом нельзя молча пересохранить без веса.
  if(num(copy.value.w)==null&&num(copy.set.w)>0&&!isAssistW(e)){$('#lv_say').textContent=ux('enterWeight');focusFields(S.list.indexOf(e),k,'w');return;}
  Object.assign(copy.set,{w:copy.value.w,r:copy.value.r,k:copy.value.k||'n'});closeCorrection();save();feedback('correctionSaved');
}
export const liveActive = () => !!S;
export function liveOverview() {
  if(!S) return null;
  const sets=S.list.flatMap(ex=>ex.sets), selected=overviewSelection.get(S);
  const exercise=selected&&S.list.includes(selected)&&selected.sets.some(set=>!set.done)?selected.ex:'';
  return {title:S.title||'Тренировка',elapsed:mmss(activeSec()),
    done:sets.filter(set=>set.done).length,total:sets.length,exercise};
}
export const liveDrafts = () => DR.map(d => ({title: d.title || 'Тренировка', saved: d.saved, n: d.list.reduce((a, e) => a + e.sets.filter(s => s.done).length, 0)}));

// Сохранение в обе копии; если не записалась ни одна — предупреждаем, что данные живут только в памяти
function save() {
  const version=++localRevision;
  const has=!!(S||DR.length), box={ts:Date.now(),cur:S,drafts:DR};
  const okLS = has ? ls.set(KEY, JSON.stringify(box)) : (ls.del(KEY), true);
  if (okLS && saveErr) warnSave(false);
  if (isDemo||typeof indexedDB === 'undefined') { if (!okLS) warnSave(true); return; }
  idbPut(IDB_KEY(),has?structuredClone(box):null).then(()=>{if(version===localRevision&&saveErr)warnSave(false);},()=>{if(version===localRevision&&!okLS)warnSave(true);});
}
function warnSave(on) {
  saveErr = on;
  const el = $('#lv_save');
  if (el) { el.hidden = !on; el.textContent = on ? 'Не удалось сохранить черновик. Оставь вкладку открытой и попробуй завершить тренировку.' : ''; }
}

const SET_T = {n: 'рабочий', w: 'разминка', d: 'дроп-сет'};
const SET_NAME = {n: 'Рабочий', w: 'Разминка', d: 'Дроп-сет'};
// История упражнения с учётом зала, тренажёра и варианта: сначала точные совпадения, иначе все записи
function rowsOf(ex) { return liveW(C.W()).flatMap(w => (w.items || []).map((i, ii) => ({i, ii})).filter(({i}) => sameExerciseName(i.ex,ex) && !i.wu).map(({i, ii}) => ({...i, date: w.date, gym: w.gym, wid: w.id, ii}))); }
function hist(e) {
  const all = rowsOf(e.ex), gym = S?.gym || '';
  // сопоставимо — тот же вариант и условия (тренажёр, число гантелей, степ, опора, резинка) и тот же зал
  // П-5: у гравитрона помощь — нагрузка, а не условие: прошлые подходы при любой помощи — та же история
  const ck=compKey(e,gym), variant=resolve(e), known=variant.known&&variant.vid!=='any';
  const same=all.filter(r=>(!gym||r.gym===gym)&&compKey(r,r.gym)===ck&&(known||(r.v||'')===(e.v||'')));
  // A1-D03: в старых записях число гантелей не отмечено — причина не «другой зал или снаряд», а пропуск в записи
  // (две гантели «на руку» в ключе пишутся как общий вес, поэтому сравниваем без числа гантелей и записи веса)
  const anyNd=k=>{const a=k.split('|');if(a[4]==='arm')a[4]='';a[6]='?';return a.join('|');};
  const ndUnknown=!same.length&&all.some(r=>(!gym||r.gym===gym)&&C.ndAmb(r)&&anyNd(compKey(r,r.gym))===anyNd(ck));
  return {rows: same.length ? same : all, exact: !!same.length || !all.length, ndUnknown};
}
const workingFacts = row => workoutFacts(row).filter(set => !set.wu && set.k !== 'w' && set.r > 0);
function lastWorkout(rows, targetReps=0) {
  const eligible = rows.map(row => ({row, facts: workingFacts(row)})).filter(x => x.facts.length);
  if (!eligible.length) return null;
  const latest = eligible.reduce((m, {row:r}) => r.date > m.date || (r.date === m.date && r.wid > m.wid) ? r : m, eligible[0].row);
  const distance=(facts)=>Math.min(...facts.map(s=>Math.abs(s.r-targetReps)));
  const lastFacts=eligible.filter(x=>x.row.wid===latest.wid).flatMap(x=>x.facts);
  const close=targetReps>0?eligible.filter(x=>distance(x.facts)<=Math.max(2,targetReps/4)&&Date.parse(latest.date)-Date.parse(x.row.date)<=21*86400000):[];
  const d=close.sort((a,b)=>distance(a.facts)-distance(b.facts)||b.row.date.localeCompare(a.row.date)||String(b.row.wid).localeCompare(String(a.row.wid)))[0]?.row||latest;
  const picked=distance(lastFacts)<=Math.max(2,targetReps/4)?latest:d;
  const sets = eligible.filter(({row:r}) => r.wid === picked.wid).flatMap(({facts}) =>
    facts.flatMap(s => Array.from({length: Math.max(1, s.s || 1)}, () => ({w:s.w, r:s.r}))));
  return {date:picked.date, gym:picked.gym, sets, comparable:picked.wid!==latest.wid};
}
const sx = s => s && s.r > 0 ? (s.w > 0 ? `${fmt(s.w)}×${s.r}` : `${s.r}`) : '—';

// Рекомендация рабочего веса — отдельно от плана тренера (П-7, П-8): расчётное ядро (engine/recommend через recView)
// только по сопоставимым результатам: тот же зал, тренажёр и вариант (другой тренажёр — лишь справочно).
// Перерыв, неполные подходы, подходы до отказа и пирамида — вес не повышается; шаг — по снаряду (свой или из справки);
// по тренажёру без номера повышение только предварительное. Гравитрон — меньше помощи.
function recFor(e) {
  const h = hist(e);
  if (!h.exact || !h.rows.length) return null;
  const ps = planSets(e.plan), plan = e.plan?.r ? e.plan : ps ? {...e.plan, r: ps[0].r, s: e.plan.s || ps.length} : null;
  const r = recView(liveW(C.W()), h.rows, {plan, step: stepOf(e), today: C.today(), gym: S?.gym || h.rows.at(-1)?.gym, entry: e});
  return r ? {w: r.w, r: r.r, why: r.why} : null;
}
// план тренера по подходам: пирамида {sets:[{w,r}]} или «12 / 10 / 8»
function planSets(plan) {
  if (!plan) return null;
  if (Array.isArray(plan.sets) && plan.sets.length) return plan.sets.map(x => ({w: x.w ?? plan.w ?? null, r: x.r || plan.r}));
  const m = String(plan.raw || '').match(/^\s*\d{1,2}(?:\s*[/\-–,]\s*\d{1,2}){1,9}\s*$/);
  if (m && !/^\s*\d\s*[×x*]/.test(plan.raw)) { const rs = plan.raw.match(/\d+/g).map(Number); return rs.map(r => ({w: plan.w ?? null, r})); }
  return null;
}
function setsFor(e, it) {
  const h = hist(e), prev = h.exact ? (lastWorkout(h.rows)?.sets || []) : [], plan = e.plan, rec = e.rec;
  const ps = planSets(plan);
  if (ps) return ps.map(x => ({w: x.w ?? '', r: x.r, done: false, k: 'n'}));
  if (!plan && !rec && !it && !prev.length) return [{w: '', r: '', done: false, k: 'n'}];
  const n = Math.max(1, Math.min(12, Math.round(plan?.s || it?.s || prev.length || 3)));
  // приоритет: план тренера → рекомендация → прошлый раз
  const w = plan?.w ?? it?.w ?? '';
  const r = plan?.r || it?.r || '';
  return Array.from({length: n}, () => ({w: w == null ? '' : w, r, done: false, k: 'n'}));
}
function exEntry(ex, it = null) {
  const last = rowsOf(ex).pop();
  const e = {ex, wt: it?.wt || (last ? wtOf(last) : catalogOf(ex)?.wt || 'total'), mc: it?.mc || last?.mc || '', v: it?.v || '', l: it?.l ?? last?.l ?? '',
    m: last ? !!last.m : ['mc', 'pl', 'cb', 'sm'].includes(catalogOf(ex)?.eq), plan: it?.plan || null, rec: null, ...(it?.src ? {src: it.src} : {}),
    // условия последнего раза запоминаются — форму не нужно заполнять перед каждой тренировкой
    ...vpick(it ? {...vpick(last), ...it} : last), ...(it?.pi ? {pi: it.pi} : {})};
  if(e.vid) e.vid=resolve(e).vid;
  {const vid=carriedVariant(e,last);if(vid)e.vid=vid;}
  const candidate={...e,nd:it?.nd??e.nd}, variant=resolve(candidate), policy=weightPolicy(candidate);
  // D03: новая запись с гантелями — по умолчанию две. Но если упражнение в прошлый раз делалось без внешнего
  // веса и без числа гантелей, «две гантели» не подставляем: иначе прошлый результат становится несопоставимым.
  const noLoadBefore=!!last&&last.nd==null&&!(Number(last.w)>0)&&!(last.sets||[]).some(x=>Number(x?.w)>0);
  if(policy.countSelectable&&policy.wt!=='total'&&!(noLoadBefore&&candidate.nd==null))e.nd=variant.p.sp===1?1:policy.count??2;
  // подсказка не округляется вверх (П-8): повышение — следующий доступный вес по шагу снаряда, «остаться» — вес,
  // который уже был поднят; записи не меняются
  e.rec = it && 'rec' in it ? it.rec : recFor(e);
  e.sets = setsFor(e, it && !it.plan ? it : null);
  return e;
}

/* ---------- старт / черновики ---------- */
// items: [{ex, s, r, w, wt, mc, plan:{s,r,w,raw}, rec:{w,r,why}}]; meta: {gym, title, prog:{id,w,d}}
export function startLive(items = [], meta = {}) {
  if(hydration&&!S){startAfterLoad??={items,meta};return;}
  if (S) { askBusy(items, meta); return; }
  begin(items, meta);
}
function begin(items, meta) {
  const gyms = C.gyms();
  lastStart=Math.max(Date.now(),lastStart+1);
  resetReplace();$('#lv_q').value='';
  S = {v: 2, t0: lastStart, day: C.today(), acc: 0, gym: meta.gym || gyms[0] || '', title: meta.title || '', prog: meta.prog || null, list: [], restEnd: 0, restFor: 0};
  S.list = items.map(it => exEntry(it.ex, it));
  save(); openLive(); C.onLocal(); keepAwake();
  if(!isDemo)try { navigator.storage?.persist?.()?.catch(()=>{}); } catch (e) { /* браузер не умеет */ }
  if (!S.list.length) requestAnimationFrame(()=>{if($('#lv').classList.contains('on'))revealEntry();});
}
// Уже идёт другая тренировка: продолжить, отложить в черновик или удалить
let pending = null;
function askBusy(items, meta) {
  pending = {items, meta};
  const marked = S.list.reduce((n, x) => n + x.sets.filter(s => s.done).length, 0);
  $('#lvb_t').innerHTML = `<b translate="no">${esc([S.title || tr('Тренировка'), S.gym && gymName(S.gym)].filter(Boolean).join(' · '))}</b><span>${esc(t('идёт {0} · отмечено {1} {2}', mmss(activeSec()), marked, plural(marked, 'подход', 'подхода', 'подходов')))}</span>`;
  C.openOv($('#lvbusy'));
  $('#lvb_h').focus();
}
function busyAct(a) {
  const p=pending;
  if(!S||!p||!$('#lvbusy').classList.contains('on')||$('#lvbusy').classList.contains('out'))return;
  if(a==='del'&&!confirm(ux('exitTitle')))return;
  pending=null;
  C.closeOv($('#lvbusy'),false,true);
  if(a==='cont'){openLive();return;}
  if(a==='save'){openLive();if(canFinish())askEnd('unmarked');return;}
  if(a==='draft'){
    DR=[shelve(S),...DR].slice(0,5);C.flash(tr('Тренировка отложена в черновики'));
  }
  correction=null;begin(p.items,p.meta);
}
export function resumeDraft(i) {
  const d = DR[i];
  if (!d) return;
  if (S) DR[i] = shelve(S); else DR.splice(i, 1);
  lastStart=Math.max(Date.now(),lastStart+1);
  S={...d,t0:lastStart};delete S.saved;
  if(sessionWatch.has(d))sessionWatch.set(S,sessionWatch.get(d));
  correction=null;resetReplace();$('#lv_q').value='';
  save(); openLive(); C.onLocal(); keepAwake();
}
export function dropDraft(i) { const [x] = DR.splice(i, 1); save(); C.onLocal(); return x; }
export function restoreDraft(x) { DR = [x, ...DR].slice(0, 5); save(); C.onLocal(); }

/* ---------- отрисовка ---------- */
function recordValue(e,h,selected) {
  if(!h.exact||isAssistW(e))return 0;
  const reps=Number(e.plan?.r||selected?.r);
  if(!(reps>0))return 0;
  return h.rows.reduce((best,x)=>Math.max(best,...(x.sets?.length?x.sets:[x]).filter(r=>r.w>0&&r.r>=reps).map(r=>r.w)),0);
}
function referenceRow(key,icon,sets,units,repeat=1,date='') {
  const values=new Map();
  const lang=getLang(), i=lang==='en'?1:lang==='de'?2:0, rule=new Intl.PluralRules(lang);
  const scope={arm:['на руку','per arm','je Arm'],leg:['на ногу','per leg','je Bein'],
    implementWeight:['за гантель','per dumbbell','je Hantel'],assistance:['помощи','assistance','Unterstützung']};
  const plural=(n,ru,en,de)=>[ru[rule.select(n)]||ru.other,en[n===1?0:1],de[n===1?0:1]][i];
  for(const set of sets){
    const r=Number(set?.r), w=Number(set?.w);if(!(r>0))continue;
    const side=units.r==='repsLeg'?scope.leg[i]:units.r==='repsArm'?scope.arm[i]:'';
    const reps=units.r==='seconds'?formatHoldDuration(r):fmt(r)+' '+plural(r,{one:'повтор',few:'повтора',other:'повторов'},['rep','reps'],['Wiederholung','Wiederholungen'])+(side?' '+side:'');
    const hasWeight=set.w!=null&&set.w!==''&&Number.isFinite(w)&&(w>0||units.w==='assistance');
    const value=(hasWeight?fmt(w)+' '+tr('кг')+(scope[units.w]?' '+scope[units.w][i]:'')+' × ':'')+reps;
    values.set(value,(values.get(value)||0)+repeat);
  }
  if(!values.size)return '';
  return `<div class="lv-ref lv-reference-row ${key==='coach'?'lv-ref-coach':key==='comparable'?'lv-ref-past':'lv-ref-past lv-ref-last'}"><span>${uxIcon(icon)} ${key==='comparable'?esc(tr('В тех же условиях')):ue(key)}${date?' · '+esc(dShort(date)):''}:</span><span>${[...values].map(([value,n])=>`<b data-live-reference-value>${esc((n>1?fmt(n)+' '+plural(n,{one:'подход',few:'подхода',other:'подходов'},['set','sets'],['Satz','Sätze'])+' · ':'')+value)}</b>`).join('')}</span></div>`;
}
// Совет по весу для выбранного подхода: строка «Совет: …» по макету, нажатие подставляет вес.
function adviceLine(e,selected,h,pp,index,note) {
  if(!selected||selected.done||selected.k==='w')return '';
  const tail=note?` <small class="lv-ref-note">· ${esc(tr(note))}</small>`:'';
  const button=(text,title='')=>`<button type="button" class="lv-ref lv-ref-rec" data-back="${index}"${title?` title="${esc(title)}"`:''} translate="no">${uxIcon('bulb')}<span>${adviceText(text)}</span>${tail}<span class="lv-ref-apply">${esc(tr('Подставить'))}</span></button>`;
  if(pp?.r>0){
    const {guide}=plannedLoad(e,index,h);
    const copy=planWeightText(guide,wtOf(e),isAssistW(e),e);
    // «Подставить» есть у любого совета, где назван вес, в том числе предварительного: он применяется только нажатием.
    if(guide.kind!=='coach'&&Number.isFinite(guide.w)&&guide.w>0)return button(copy);
    // вес задан тренером: он уже стоит в поле, строка только называет его
    return guide.kind==='coach'?`<p class="lv-ref lv-ref-plan-note" translate="no">${adviceText(t('Совет: {0}',copy))}${tail}</p>`:`<p class="lv-ref lv-ref-plan-note" translate="no">${esc(copy)}</p>`;
  }
  return h.exact&&e.rec?button(`${ux('suggested')}: ${fmt(e.rec.w)} ${tr('кг')}`,e.rec.why||''):'';
}
// «Совет: 12,5 кг» — подпись серым, значение жирным
function adviceText(copy) {
  const at=copy.indexOf(': ');
  return at<0?esc(copy):`<span class="lv-k">${esc(copy.slice(0,at+1))}</span> <b>${esc(copy.slice(at+2))}</b>`;
}
// Рекорд упражнения в тех же условиях: ≈1ПМ, а где он не считается — вес на текущие повторы.
function recordLine(e,h,selected) {
  if(!h.exact)return '';
  const e1=h.rows.reduce((best,row)=>Math.max(best,e1Row(row)||0),0);
  // расчётный максимум ниже уже поднятого веса выглядит как ошибка: тогда называется сам вес
  const top=h.rows.reduce((m,row)=>Math.max(m,...workingFacts(row).map(f=>Number(f.w)||0)),0);
  const useE1=e1>0&&(isAssistW(e)||e1>=top);
  const weight=useE1?0:recordValue(e,h,selected)||(e1>0?top:0);
  if(!useE1&&!weight)return '';
  const value=useE1?t('≈1ПМ {0} кг',fmt(Math.round(e1*10)/10)):`${fmt(weight)} ${tr('кг')}`;
  return `<p class="lv-ref lv-ref-record">${uxIcon('cup')}<span><span class="lv-k">${ue('record')}:</span> <b translate="no">${esc(value)}</b></span></p>`;
}
const spaced=text=>String(text).replace(/(\d)\s*[×x]\s*(?=\d)/g,'$1 × ');
function planLine(e,info,units) {
  const plan=e.plan;
  if(!plan)return '';
  const count=plan.raw||(plan.r?`${plan.s||e.sets.length} × ${isHold(e.ex)?formatHoldDuration(plan.r):plan.r}`:'');
  if(!count)return '';
  const text=spaced(planCount(e.ex,count))+(info?.light?' · '+tr('разгрузка'):'');
  return `<p class="lv-ref lv-ref-plan"><span><span class="lv-k">${esc(tr('План'))}:</span> <b translate="no">${esc(text)}</b></span></p>`;
}
// Программа текущей тренировки: название для шапки, разгрузочная неделя и заметки тренера.
const programInfo=()=>S?.prog&&C.programInfo?C.programInfo(S.prog):null;
const coachNote=(info,e)=>info?.note(e.src||e.ex)||'';
function stepHTML(e, i, step) {
  const other = !STEPS.includes(step);
  return `<div class="lvsteps" id="lvsteps-${i}" role="group" aria-label="Шаг веса для «${esc(e.ex)}»" hidden>
    ${STEPS.map(v => `<button type="button" class="chip" data-stv="${v}" aria-pressed="${v === step}">${esc(fmt(v))} кг</button>`).join('')}
    <button type="button" class="chip" data-stother="${i}" aria-pressed="${other}">${other ? `${esc(fmt(step))} кг` : 'Другой'}</button>
    <form class="lvstf" data-stf="${i}" hidden><label class="sr" for="lvstin-${i}">Свой шаг, кг</label><input autocomplete="off" id="lvstin-${i}" inputmode="decimal" placeholder="напр. 4,5" value="${other ? esc(fmt(step)) : ''}"><button type="submit" class="ghost sm">ОК</button></form>
    ${pref('stepByMachine',stepKey(e)) || stepsMap()[stepKey(e)]?`<button type="button" class="ghost sm" data-step-reset>${esc(tr('Шаг по умолчанию'))}</button>`:''}
    <button type="button" class="link lvhelp" data-help="step">Какой шаг у какого снаряда</button></div>`;
}
// Компактная форма варианта (раздел 8): варианты того же упражнения и условия, влияющие на расчёт.
// «Изменить вариант» не делает замену; «Заменить упражнение» — другое основное упражнение.
const ROM = new Set(['squat', 'front_squat', 'plie_squat', 'hack_squat', 'leg_press', 'bulgarian', 'lunge', 'reverse_lunge', 'split_squat', 'step_up', 'romanian_dl', 'single_leg_rdl', 'stiff_leg_dl', 'hip_thrust', 'glute_bridge', 'calf_raise', 'pushup', 'dip', 'bench_press', 'incline_press', 'chest_fly']);
const GRIP = new Set(['pullup', 'lat_pulldown', 'seated_row', 'bent_row', 'tbar_row', 'australian_row', 'biceps_curl', 'bench_press', 'upright_row']);
// Свои названия упражнений по семействам, последние сначала; пересчёт — только при смене дневника
const ownVariantCache = new WeakMap();
function ownVariants(fid) {
  const W = C.W();
  let byFid = ownVariantCache.get(W);
  if (!byFid) {
    byFid = new Map();
    for (const w of liveW(W).slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)))
      for (const x of w.items || []) {
        if (x.wu || !x.ex) continue;
        const f = resolve(x).fid;
        if (!f) continue;
        if (!byFid.has(f)) byFid.set(f, []);
        const list = byFid.get(f);
        if (!list.includes(x.ex)) list.push(x.ex);
      }
    ownVariantCache.set(W, byFid);
  }
  return byFid.get(fid) || [];
}
function varHTML(e, i) {
  const r = resolve(e), vs = variantsOf(r.fid), uni = r.uni, p = r.p, policy=weightPolicy(e);
  const chip = (k, v, t, on) => `<button type="button" class="chip" data-cond="${k}" data-cv="${v}" aria-pressed="${on}">${t}</button>`;
  const schip = (k, v, t, on) => `<button type="button" class="chip" data-cond="${k}" data-cs="${v}" aria-pressed="${on}">${t}</button>`;
  const names = vs.flatMap(v => v.names.slice(0, 1).map(n => ({n, on: resolve({ex: n}).vid === r.vid && n === e.ex})));
  // свои варианты того же упражнения из дневника («Болгарские со степом и поддержкой…»): последние сначала
  const own = ownVariants(r.fid).filter(n => !names.some(x => x.n === n)).slice(0, 6);
  names.push(...own.map(n => ({n, on: n === e.ex})));
  if (names.length && !names.some(x => x.on) && !names.some(x => x.n === e.ex)) names.unshift({n: e.ex, on: true});
  const rows = [
    names.length > 1 ? `<div class="lvvr"><span>Вариант</span><div class="chips">${names.map(x => `<button type="button" class="chip" data-vex="${esc(x.n)}" aria-pressed="${x.on}">${esc(x.n)}</button>`).join('')}</div></div>` : '',
    policy.countSelectable && policy.wt!=='total' ? `<div class="lvvr"><span>Гантели</span><div class="chips">${chip('nd', 1, esc(tr('Одна')), p.nd === 1)}${p.sp === 1 ? `<button type="button" class="chip" disabled aria-disabled="true" title="С опорой рукой — только одна гантель">Две</button>` : chip('nd', 2, esc(tr('Две')), p.nd === 2)}</div></div>` : '',
    uni ? `<div class="lvvr"><span>Степ</span><div class="chips">${chip('st', 0, 'Без степа', !p.st)}${chip('st', 1, 'Со степа', !!p.st)}</div></div>` : '',
    uni ? `<div class="lvvr"><span>Опора рукой</span><div class="chips">${chip('sp', 0, 'Без опоры', p.sp !== 1)}${chip('sp', 1, 'С опорой', p.sp === 1)}</div></div>` : '',
    // R-08: амплитуда и хват — тоже условия варианта (входят в ключ сопоставимости)
    ROM.has(r.fid) ? `<div class="lvvr"><span>Амплитуда</span><div class="chips">${schip('rom', '', 'Обычная', !p.rom)}${schip('rom', 'deep', 'Полная', p.rom === 'deep')}${schip('rom', 'partial', 'Неполная', p.rom === 'partial')}</div></div>` : '',
    GRIP.has(r.fid) ? `<div class="lvvr"><span>Хват</span><div class="chips">${schip('grip', '', 'Обычный', !p.grip)}${schip('grip', 'wide', 'Широкий', p.grip === 'wide')}${schip('grip', 'neutral', 'Параллельный', p.grip === 'neutral')}${schip('grip', 'reverse', 'Обратный', p.grip === 'reverse')}</div></div>` : ''].filter(Boolean);
  if (!rows.length) return `<div class="lvvar" id="lvvar-${i}" hidden><p class="note">У этого упражнения нет других вариантов. Можно выбрать «Заменить упражнение».</p></div>`;
  return `<div class="lvvar" id="lvvar-${i}" hidden role="group" aria-label="Вариант: ${esc(e.ex)}">${rows.join('')}
    <p class="note">Уже сделанные подходы сохранятся с прежними условиями.</p></div>`;
}
function exerciseUnits(e) {
  const policy=weightPolicy(e), kind=policy.wt, r=resolve(e);
  return {w:isAssistW(e)?'assistance':kind==='total'?'weight':policy.input==='implement'?'implementWeight':kind==='arm'?'arm':kind==='leg'?'leg':'weight',
    r:isHold(e.ex)?'seconds':(r.uni||policy.carry)&&policy.side==='leg'?'repsLeg':r.uni&&policy.side==='arm'?'repsArm':'reps'};

}
const numberOf=(e,k)=>e.sets.slice(0,k+1).filter(s=>!s.k||s.k==='n').length;
function plannedLoad(e,k,h=hist(e)) {
  const set=e.sets[k], pp=planSets(e.plan)?.[k];
  const reps=Number(pp?.r||e.plan?.r||set?.r)||0;
  const sets=Number(e.plan?.s)||e.sets.filter(s=>s.k==='n'||!s.k).length;
  const fixed=pp?.w??e.plan?.w;
  const plan=reps>0?{s:sets,r:reps,raw:pp?'':e.plan?.raw}:null;
  const guide=fixed!=null&&fixed!==''&&Number.isFinite(Number(fixed))?{kind:'coach',w:Number(fixed)}:
    programLoadView(liveW(C.W()),h.exact?h.rows:[],{plan,step:stepOf(e),today:C.today(),gym:S?.gym,entry:e,adviceMode:adviceMode()}).guide;
  return {plan,guide};
}
// The weight shown on the «Совет» chip for set k, or null when the screen offers no advice.
function adviceWeight(e,k,h,pp) {
  if(pp?.r>0){
    const g=plannedLoad(e,k,h).guide;
    return ['suggested','hold','reference','estimate'].includes(g?.kind)&&Number.isFinite(g.w)&&g.w>0?g.w:null;
  }
  return h.exact&&Number.isFinite(e.rec?.w)&&e.rec.w>0?e.rec.w:null;
}
const adviceAt=(e,k,h)=>adviceWeight(e,k,h,(planSets(e.plan)||[])[k]||(e.plan&&k<(e.plan.s||0)?{w:e.plan.w??null,r:e.plan.r}:null));
function showNext(e,i) {
  if(!e||i<0)return '';
  const {plan,guide}=plannedLoad(e,e.sets.findIndex(s=>!s.done));
  const count=plan?spaced(planCount(e.ex,e.plan?.raw||`${plan.s} × ${plan.r}`)):'';
  const note=coachNote(programInfo(),e);
  return `<button type="button" data-live-next="${i}" class="lv-next"><span><small>${esc(tr('Дальше'))} · ${esc(t('{0} из {1}',i+1,S.list.length))}</small><b>${esc(tr(e.ex))}</b>
    <small class="lv-next-line">${count?`<span data-next-plan translate="no">${esc(count)}</span> · `:''}<span data-next-weight translate="no">${esc(planWeightText(guide,wtOf(e),isAssistW(e),e))}</span>${note?` · <span>${esc(tr(note))}</span>`:''}</small></span></button>`;
}
function exHTML(e, i) {
  const st=currentView(), active=e===st.entry, focus=viewStyle()==='focus', selected=active?st.set:null, si=e.sets.indexOf(selected), timed=isHold(e.ex);
  const base=resolve(e), units=exerciseUnits(e), free=['bw','rb'].includes(catalogOf(e.ex)?.eq)||base.vid==='bw', step=stepOf(e);
  const h=hist(e), lw=lastWorkout(h.rows,Number(e.plan?.r)||0), plans=planSets(e.plan)||[], last=h.exact?(lw?.sets || []):[];
  const planAt=k=>plans[k]||(e.plan&&k<(e.plan.s||0)?{w:e.plan.w??null,r:e.plan.r}:null);
  let previousIndex=0;
  const previous=e.sets.map(set=>set.k==='w'?null:last[previousIndex++]);
  const prevAt=k=>h.exact&&(e.sets[k]?.k||'n')==='n'?previous[k]:null;
  // Поле веса видно и у упражнений со своим весом, если есть совет или прошлый подход с весом:
  // иначе подход ждёт вес, которого негде ввести, и «Готово» не срабатывает.
  const weightOn=!free||st.weight.has(e)||e.sets.some(s=>num(s.w)>0)||
    !isAssistW(e)&&e.sets.some((s,k)=>!s.done&&(adviceWeight(e,k,h,planAt(k))!=null||prevAt(k)?.w>0));
  const relevant=si>=0?si:e.sets.findIndex(s=>!s.done), editing=si>=0&&editFor(e,selected), repNums=e.sets.filter(s=>!s.k||s.k==='n').length;
  const assignment=exerciseAssignment(e);
  const sub=[e.mc&&C.mcName?C.mcName(e.mc):'',workoutConditions(exerciseConditionLabels(e).join(', '))].filter(Boolean).join(' · ');
  const tech=C.hasTech?.(e.ex), info=programInfo();
  const advice=relevant>=0?adviceLine(e,selected,h,planAt(relevant),relevant,coachNote(info,e)):'';
  const past=[
    referenceRow('coach','clip',plans.length?plans:[planAt(0)],units,plans.length?1:Math.max(1,Number(e.plan?.s)||1)),
    referenceRow(lw?.comparable?'comparable':'previous','clock',last,units,1,lw?.date),
  ].join('');
  // «Как это считается» под «Совет:» — прямая ссылка на «Совет по весу» в «Гиде».
  const how=advice?`<button type="button" class="link lvhow" data-help="advice">${esc(tr('Как это считается'))} ›</button>`:'';
  // Объяснение совета, план тренера и прошлые подходы раскрываются отдельно.
  const why=e.rec?.why?`<p>${esc(e.rec.why)}</p>`:'';
  const more=why||past?`<details class="lv-how"${howOpen.has(e)?' open':''}><summary>${esc(tr('План и прошлые подходы'))}</summary>${why}${past}</details>`:'';
  const guideHTML=[planLine(e,info,units),advice,how,recordLine(e,h,selected),more].join('');
  const variant=`<button type="button" data-var="${i}" class="lv-variant${sub?'':' ghost sm'}" aria-expanded="false" aria-controls="lvvar-${i}">${esc(tr(sub||'Изменить вариант'))}${sub?uxIcon('down'):''}</button>`;
  const amb=e.sets.some(s=>C.ndAmb({...e,w:s.w}));
  const kindAt=si>=0?si:relevant;
  let wn=0;
  return `<li class="lvx" id="lv_ex_${i}" data-i="${i}" ${active?'':'hidden'}>
    <div class="lvh"><button type="button" class="lv-pos" data-live-list aria-controls="lv_exercises" aria-expanded="false">${esc(t('Упражнение {0} из {1}',i+1,S.list.length))}</button><span class="lvmv">
      <button type="button" class="ghost ic" data-more="${i}" aria-expanded="false" aria-controls="lvmenu-${i}" aria-label="${esc(t('Ещё: {0}',e.ex))}">${uxIcon('more')}</button></span>
    <div class="lv-ex-name"><h3 tabindex="-1">${esc(tr(e.ex))}</h3>${sub?variant:''}</div></div>
    <div class="lvmenu" id="lvmenu-${i}" hidden>
      ${kindAt>=0?`<div class="lvmgrp" role="group" aria-label="${esc(t('Тип подхода {0}',kindAt+1))}"><span class="lvmcap">${esc(t('Тип подхода {0}',kindAt+1))}</span>
        ${(()=>{const set=e.sets[kindAt], edit=editFor(e,set), cur=(edit?edit.value.k:set.k)||'n';
          return ['n','w','d'].map(k=>`<button type="button" class="chip" data-set-kind="${k}" data-k="${kindAt}" aria-pressed="${cur===k}" ${set.done&&!edit?'disabled':''}>${esc(tr(SET_NAME[k]))}</button>`).join('');})()}</div>`:''}
      <div class="lvmgrp" role="group" aria-label="${esc(tr('Подходы'))}"><span class="lvmcap">${esc(tr('Подходы'))}</span>
        <button type="button" class="ghost sm" data-all="${i}">${esc(tr('Отметить все выполненными'))}</button>
        <button type="button" class="ghost sm" data-line="${i}" aria-expanded="false" aria-controls="lvline-${i}">${esc(tr('Ввести строкой · 5×12, 6×10'))}</button>
        <button type="button" class="ghost sm lv-compact-control" data-live-menu-add>+ ${ue('addSet')}</button>
        ${e.sets.length>1?`<button type="button" class="ghost sm" data-sdel="${i}" ${e.sets.at(-1).done?'disabled':''}>− ${ue('addSet')}</button>`:''}</div>
      <div class="lvmgrp" role="group" aria-label="${esc(tr('Упражнение'))}"><span class="lvmcap">${esc(tr('Упражнение'))}</span>
        <button type="button" class="ghost sm" data-rep="${i}">${esc(tr('Заменить упражнение'))}</button>
        ${sub?'':variant}
        ${tech?`<button type="button" class="ghost sm" data-tech="${i}">${esc(tr('Техника'))}</button>`:''}
        ${!free?`<button type="button" class="ghost sm lvstep" data-stp="${i}" aria-expanded="false" aria-controls="lvsteps-${i}" title="${esc(tr('Шаг веса для подсказок и кнопок − и +'))}">${esc(t('Шаг {0} кг',fmt(step)))}</button>`:''}
        <button type="button" class="ghost sm" data-live-mode="${focus?'table':'focus'}">${ue(focus?'table':'focus')}</button>
        ${nextExerciseIndex(e)>=0?`<button type="button" class="ghost sm lv-compact-control" data-live-next="${nextExerciseIndex(e)}">${ue('nextExercise')}</button>`:''}
        <button type="button" class="ghost sm" data-xdel="${i}">${esc(tr('Убрать упражнение'))}</button></div>
    </div>
    ${varHTML(e,i)}
    ${amb?`<div class="lvamb" role="group" aria-label="Сколько гантелей: ${esc(e.ex)}"><span>Сколько гантелей было в подходе?</span><button type="button" class="chip" data-cond="nd" data-cv="1">Одна</button><button type="button" class="chip" data-cond="nd" data-cv="2">Две</button></div>`:''}
    ${assignment?.kind==='replacement'?`<p class="lvwas">${esc(t('В плане было «{0}»',assignment.source))} <button type="button" class="link" data-ret="${i}">${esc(t('Вернуться к «{0}»',assignment.source))}</button></p>`
      :''}
    ${lw&&!h.exact?`<div class="lv-mismatch ds"><strong>${ue('mismatch')}</strong><p>${ue(h.ndUnknown?'mismatchNd':'mismatchWhy')}</p></div>`:''}
    <div class="lv-set-card" data-view="${focus?'focus':'table'}" ${weightOn?'':'data-reps-only'}>
    ${focus?(selected?`<h4 class="lv-set-heading">${ue(editing?'edit':selected.k==='w'?'warm':selected.k==='d'?'drop':'set',editing?si+1:numberOf(e,si),repNums)}</h4>`:
      `<div class="lv-set-heading"><strong>${ue('noSets')}</strong><p class="note">${ue('noSetsHint')}</p></div>`):''}
    ${guideHTML?`<div class="lv-guides">${guideHTML}</div>`:''}
    ${focus?`<div class="lv-set-badges" role="group" aria-label="${ue('setsLabel')}">${e.sets.map((set,k)=>{
      const pp=planAt(k), label=set.k==='w'?tr('Р'):set.k==='d'?tr('Д'):String(numberOf(e,k));
      return `<button type="button" data-live-select-set="${k}" aria-pressed="${set===selected}" aria-label="${ue(set.done?'editSet':'selectSet',k+1)}" class="${set.done?'is-done':!pp?'is-estimate':''}">${label?`<i>${esc(label)}</i>`:''}${set.done?esc(sx(set)):''}</button>`;
    }).join('')}</div>`:''}
    ${!weightOn&&e.sets.length?`<button type="button" class="lv-add-weight ghost" data-live-weight>+ ${ue('extra')}</button>`:''}
    <table class="lvs" ${focus&&si<0?'hidden':''}><thead><tr><th scope="col">№<span class="lv-num-advice"> · ${esc(tr('совет'))}</span></th><th scope="col" class="lv-table-ref">Совет</th><th scope="col" class="lv-plan-col">План</th><th scope="col" class="lvwc">${units.w==='weight'?esc(tr('кг')):ue(units.w)}</th><th scope="col" class="lvrc">${units.r==='reps'?esc(tr('повт.')):ue(units.r)}</th><th scope="col"><span class="sr">${ue('ready')}</span></th></tr></thead><tbody>
    ${e.sets.map((s,k)=>{
      const sk=Object.hasOwn(SET_T,s.k)?s.k:'n', lab=sk==='w'?'Р':sk==='d'?'Д':String(++wn), pv=prevAt(k), pp=planAt(k);
      const buffer=editFor(e,s), source=buffer?.value||s, readonly=s.done&&!buffer;
      // Серым подставляется совет по весу (решение владельца 20.12: «не прошлый вес, а совет веса»), тот же, что на кнопке «Совет».
      // Без совета остаётся прежнее правило: при плане тренера поле пустое, без плана — прошлый вес.
      const advice=!s.done&&!isAssistW(e)?adviceWeight(e,k,h,pp):null;
      // Решение Лии 21.12 (аудит D05–D06): совет стоит строкой с «Подставить», поле веса остаётся пустым и обязательным.
      // Без совета и без плана тренера серым остаётся прошлый вес (решение 20.12 «как сейчас»).
      const needWeight=!s.done&&!isAssistW(e)&&(advice!=null||(pv?.w>0&&pp?.r>0));
      const placeholderW=!needWeight&&!s.done&&pv?.w!=null&&pv?.r>0?fmt(pv.w):'', placeholderR=!s.done&&pv?.r>0?pv.r:'';
      const holdText=timed?invalidHold.get(buffer||s):undefined;
      const shownReps=timed?holdText??formatHoldDuration(source.r):source.r;
      const hintReps=timed?formatHoldDuration(placeholderR):placeholderR;
      const rowHidden=focus&&s!==selected;
      return `<tr data-live-row="${k}" class="${s.done?'done':''}${s===selected?' cur':''} st-${sk}" ${rowHidden?'hidden':''}><th scope="row"><span class="lvst" data-st="${k}" title="${esc(tr(SET_NAME[sk]))}">${lab}</span><small class="lv-num-advice" translate="no">${esc(tableAdvice(e,k,h,pp,pv))}</small></th>
        <td class="lv-table-ref" translate="no">${esc(tableAdvice(e,k,h,pp,pv))}</td><td class="lv-plan-col" translate="no">${pp?.r>0?esc(timed?formatHoldDuration(pp.r):String(pp.r)):'—'}</td>
        <td class="lvwc"><span class="lv-field-label">${ue(units.w)}${units.w==='assistance'?`<small>${ue('assistanceHint')}</small>`:''}</span>
          <div class="lvw"><button type="button" class="lvpm" data-wd="-1" data-k="${k}" ${readonly?'disabled':''} aria-label="${ue('labelSet',ux(units.w)+' −'+fmt(step),k+1,tr(e.ex))}">−</button>
          <input autocomplete="off" inputmode="decimal" enterkeyhint="next" data-f="w" data-k="${k}" ${needWeight?'data-weight-required':''} value="${esc(source.w==null?'':String(source.w).replace('.',fmt(0.5).charAt(1)))}" placeholder="${esc(placeholderW)}" ${readonly?'readonly':''} aria-label="${ue('labelSet',ux(units.w),k+1,tr(e.ex))}">
          <button type="button" class="lvpm" data-wd="1" data-k="${k}" ${readonly?'disabled':''} aria-label="${ue('labelSet',ux(units.w)+' +'+fmt(step),k+1,tr(e.ex))}">+</button></div></td>
        <td class="lvrc"><span class="lv-field-label">${ue(units.r)}</span><div class="lvw lv-rep-step">
          <button type="button" class="lvpm" data-rep-step="-1" data-k="${k}" ${readonly?'disabled':''} aria-label="${ue('labelSet',ux(units.r)+' −1',k+1,tr(e.ex))}">−</button>
          <input autocomplete="off" inputmode="${timed?'text':'numeric'}" enterkeyhint="done" data-f="r" data-k="${k}" value="${esc(shownReps)}" placeholder="${esc(hintReps)}" ${readonly?'readonly':''} aria-invalid="${holdText!==undefined}" aria-label="${ue('labelSet',ux(units.r),k+1,tr(e.ex))}">
          <button type="button" class="lvpm" data-rep-step="1" data-k="${k}" ${readonly?'disabled':''} aria-label="${ue('labelSet',ux(units.r)+' +1',k+1,tr(e.ex))}">+</button></div>${timed?`<small class="note flag" data-hold-error ${holdText===undefined?'hidden':''}>${ue('holdInvalid')}</small>`:''}</td>
        <td class="lv-table-check"><button type="button" class="lvok" data-ok="${k}" aria-pressed="${!!s.done}" aria-label="${ue(buffer?'saveEdit':s.done?'editSet':sk==='w'?'markedWarm':sk==='d'?'markedDrop':'mark',s.done?k+1:numberOf(e,k))}">${uxIcon('check')}</button></td></tr>`;
    }).join('')}
    </tbody></table>
    ${focus&&selected&&!selected.done&&(prevAt(si)?.r>0)?`<p class="note lv-placeholder-note">${ue('placeholders')}</p>`:''}
    <button type="button" class="lv-add-set" data-sadd="${i}">${uxIcon('plus')}${ue('addSet')}</button>
    ${catalogOf(e.ex)?.band?`<div class="lvband" role="group" aria-label="Резинка: ${esc(e.ex)}">${(C.PR().bands||[]).length
      ?C.PR().bands.map(x=>`<button type="button" class="chip" data-band="${esc(x.id)}" aria-pressed="${e.band===x.id}" title="${esc(x.n)}: ${x.lo?esc(fmt(x.lo))+'–':'до '}${esc(fmt(x.hi))} кг">${esc(x.n)} · ${x.lo?esc(fmt(x.lo))+'–':''}${esc(fmt(x.hi))} кг</button>`).join('')
      :BANDS.map(([k,n,lo,hi,c])=>`<button type="button" class="chip" data-band="${k}" aria-pressed="${(e.band||bandOf(e))===k}"><i style="background:${c}"></i>${esc(tr(n.split(' ')[0]))} · ${lo}–${hi} ${esc(tr('кг'))}</button>`).join('')}</div>`:''}
    ${catalogOf(e.ex)?.legband?`<div class="lvband" role="group" aria-label="Резинка: ${esc(e.ex)}"><button type="button" class="chip" data-band="legs" aria-pressed="${e.band==='legs'}">${esc(tr('Резинка на ногах'))}</button></div>`:''}</div>
    ${stepHTML(e,i,step)}
    <form class="lvline" id="lvline-${i}" data-lf="${i}" hidden><label for="lvlin-${i}">Все подходы одной строкой</label><div class="lvlr"><input id="lvlin-${i}" autocomplete="off" placeholder="3 × 10 по 40"><button type="submit">Записать</button></div><p class="note" id="lvlerr-${i}" role="alert"></p></form></li>`;
}
function setStep(ex, v) {
  const m=stepsMap(), key=stepKey(ex);
  if (v===null) delete m[key];else m[key]=v;
  if (!persistPreference('stepByMachine',key,v,SKEY,JSON.stringify(m))) {
    $('#lv_say').textContent=tr('Настройки тренировки не сохранены. Попробуй ещё раз.');return;
  }
  // подсказку и ещё не сделанные подходы с ней — под новый шаг
  if (ex.rec && ex.rec.w > 0) { const old = ex.rec.w, nr = recFor(ex); ex.rec = nr; if (nr) { for (const s of ex.sets) if (!s.done && num(s.w) === old) s.w = nr.w; } save(); }
  render();
  $('#lv_say').textContent = `Шаг веса ${fmt(stepOf(ex))} кг`;
}
const focusIn = (i, sel) => $('#lv_list').children[i]?.querySelector(sel)?.focus();
function progTxt() {
  const sets=workoutIds();
  return sets.length?ux('totals',sets.filter(s=>s.done).length,sets.length):'';
}
function nextExerciseIndex(e){
  const from=S.list.indexOf(e);
  for(let i=from+1;from>=0&&i<S.list.length;i++){
    if(S.list[i].sets.some(s=>!s.done))return i;
  }
  return -1;
}
// Столбец «Совет» таблицы подходов: тот же совет по весу, что у поля веса, и повторы из плана.
function tableAdvice(e,k,h,pp,pv){
  // Колонка «Совет» называет тот же вес, что и строка «Совет» (в том числе предварительный); прошлый вес в неё
  // не подставляется, когда есть план: он виден в «Как это считается».
  const guide=pp?.r>0&&!isAssistW(e)?plannedLoad(e,k,h).guide:null;
  const weight=guide?(Number.isFinite(guide.w)&&guide.w>0?guide.w:null):(!isAssistW(e)?adviceWeight(e,k,h,pp):null)??pv?.w, reps=pp?.r>0?pp.r:pv?.r;
  if(guide&&!weight&&guide.kind!=='bodyweight')return '—';
  if(!(reps>0))return weight>0?fmt(weight):'—';
  const count=isHold(e.ex)?formatHoldDuration(reps):String(reps);
  return weight>0?`${fmt(weight)} × ${count}`:count;
}
// Нижняя панель телефона: шаг веса снаряда и ±1 повтор для выбранного подхода без клавиатуры.
function renderQuickSteps(ex,s,action){
  const box=$('#lv_quick'), shown=!!ex&&!!s&&action==='mark'&&viewStyle()==='table'&&!isHold(ex.ex);
  box.hidden=!shown;
  if(!shown)return;
  const step=fmt(stepOf(ex)), k=ex.sets.indexOf(s), weighted=!!$('#lv_list .lvx:not([hidden]) .lv-set-card:not([data-reps-only])');
  for(const b of box.querySelectorAll('[data-qs]')){
    const [field,delta]=b.dataset.qs.split(':');
    b.hidden=field==='w'&&!weighted;
    displayText(b,`${delta>0?'+':'−'}${field==='w'?step:1} ${tr(field==='w'?'кг':'повт.')}`);
  }
  displayText($('#lv_quick_note'),t('Меняет вес и повторы подхода {0} без клавиатуры',numberOf(ex,k)));
}
function renderAction(){
  const btn=$('#lv_set_action'), cancel=$('#lv_cancel_correction'), st=currentView(), ex=st.entry,s=st.set;
  const editing=!!editFor(ex,s);
  btn.hidden=!ex;cancel.hidden=!editing;
  $('#lv .lvfoot').classList.toggle('lv-correcting',editing);
  cancel.textContent=ux('cancelEdit');
  const action=ex?editingAction(ex,s):null;
  $('#lv_done').hidden=action==='finish'&&workoutIds().every(set=>set.done);
  renderQuickSteps(ex,s,action);
  if(!ex)return;
  const k=ex.sets.indexOf(s), another=nextExerciseIndex(ex);
  const label=action==='correct'?'saveEdit':s?s.k==='w'?'markedWarm':s.k==='d'?'markedDrop':'mark':another>=0?'nextExercise':'finishLong';
  btn.innerHTML=ue(label,k>=0?numberOf(ex,k):0);
  btn.dataset.liveAction=action;
  if(action==='mark')btn.setAttribute('aria-keyshortcuts','Control+Enter Meta+Enter');
  else btn.removeAttribute('aria-keyshortcuts');
}
function editingAction(e,s) {
  return editFor(e,s)?'correct':s?'mark':nextExerciseIndex(e)>=0?'next':'finish';
}
function render() {
  if (!S) return;
  const st=currentView(), gyms=C.gyms();
  showWorkoutName();
  if(document.activeElement!==$('#lv_name_edit'))$('#lv_name_edit').value=S.title||'';
  const gym=$('#lv_gym');
  gym.innerHTML=[...new Set([S.gym,...gyms].filter(Boolean))].map(g=>`<option value="${esc(g)}" ${g===S.gym?'selected':''}>${esc(gymName(g))}</option>`).join('')+'<option value="__new">+ Новый зал</option>';
  // Зал один у записи. Смена после факта приписала бы уже сделанные подходы другому тренажёру.
  gym.disabled=hasCompleted()&&!!S.gym;
  // По макету «Настройки тренировки» залы показаны чипами; значение и правила остаются у списка.
  $('#lv_gyms').innerHTML=[...gym.options].map(o=>`<button type="button" class="chip" data-gym="${esc(o.value)}" aria-pressed="${o.selected&&o.value!=='__new'}"${gym.disabled?' disabled':''}>${esc(o.value==='__new'&&gym.options.length>1?'+ Новый':o.textContent)}</button>`).join('');
  const info=$('#lv_details .lv-gym-lock');
  const askGym=gymForFinish===S&&!S.gym;
  info.hidden=!gym.disabled&&!askGym;info.textContent=gym.disabled?ux('gymLock'):askGym?ux('gymToFinish'):'';
  $('#lv_details').toggleAttribute('data-gym-ask',askGym);
  $('#lv_prog').textContent=progTxt();
  const at=S.list.indexOf(st.entry), program=programInfo();
  $('#lv_exercises').innerHTML=exerciseNavHtml(S.list,at,st.set?st.entry.sets.indexOf(st.set):-1);
  $('#lv_segs').innerHTML=S.list.map((e,i)=>`<i${i===at||e.sets.length&&e.sets.every(s=>s.done)?' class="on"':''}></i>`).join('');
  $('#lv_h').dataset.prog=program?.name||'';
  $('#lv .lv-gym-name').textContent=S.gym?gymName(S.gym):'';
  keepActiveChip();
  // Safari дорисовывает ленту после кадра: без повтора выбранная вкладка остаётся обрезанной.
  requestAnimationFrame(keepActiveChip);
  // Другое упражнение открывается с начала: название не должно прятаться под лентой.
  if(shownEntry!==st.entry){shownEntry=st.entry;const content=$('#lv .lv-content');if(content)content.scrollTop=0;}
  homeEntry();
  $('#lv_list').innerHTML=S.list.map(exHTML).join('');
  if(replaceAt>=0)entryUnder($('#lv_list').children[replaceAt]);
  const next=nextExerciseIndex(st.entry);
  $('#lv_next').innerHTML=showNext(S.list[next],next);
  $('#lv_empty').hidden=!!S.list.length;
  $('#lv_entry').hidden=!!S.list.length&&replaceAt<0;
  renderPicks();
  warnSave(saveErr);
  renderAction();renderTimer();
}

const displayText=(el,value)=>{if(el.textContent!==value)el.textContent=value;};
function renderHoldClock(){
  const box=$('#lv_hold'), st=currentView();
  if(st.hold&&(!S.list.includes(st.hold.entry)||!st.hold.entry.sets.includes(st.hold.set)||st.hold.set.done))st.hold=null;
  const timer=st.hold;
  const ready=st.entry&&isHold(st.entry.ex)&&st.set&&!st.set.done;
  box.hidden=!timer&&!ready;
  if(box.hidden)return;
  displayText($('#lv_hold_value'),formatHoldDuration(timer?Math.min(MAX_HOLD_SECONDS,Math.max(0,Math.floor((Date.now()-timer.start)/1000))):0));
  $('#lv_hold_start').hidden=!!timer;
  $('#lv_hold_stop').hidden=!timer;
  $('#lv_hold_cancel').hidden=!timer;
}
export function renderTimer() {
  if (!S) { $('#lvmini').hidden = true; return; }
  const el = Math.floor(activeSec()), rest = S.restEnd ? Math.ceil((S.restEnd - Date.now()) / 1000) : 0;
  displayText($('#lv_time'),mmss(el));
  renderHoldClock();
  const todayTime=$('#today-running-time'), todaySets=$('#today-running-sets');
  if(todayTime&&todaySets&&!document.querySelector('#tab-progress')?.hidden){
    const card=liveOverview();
    displayText(todayTime,card.elapsed);displayText(todaySets,t('Подходы · {0} из {1}',card.done,card.total));
    const detail=$('#today-running-exercise');
    if(detail){
      const name=card.exercise?t('Сейчас: {0}',card.exercise):'';
      const exercise=detail.querySelector('[data-current-live-exercise]');
      if(exercise)displayText(exercise,name);
      detail.hidden=!name;
    }
  }
  const rb=$('#lv_rest'), st=currentView(), paused=S.restPause>0, left=paused?S.restPause:rest;
  const focusRest=rb.contains(document.activeElement), open=$('#lv').classList.contains('on');
  rb.hidden=!(left>0);
  $('#lv_rbtn').hidden=left>0;
  $('#lv .lvfoot').classList.toggle('lv-resting',left>0);
  if(left>0){
    $('#lv_rsel').hidden=true;
    displayText($('#lv_rv'),mmss(left).padStart(5,'0'));
    displayText($('#lv_rl2'),paused?tr('Пауза'):ux('rest'));
    displayText($('#lv_rpause'),paused?tr('Продолжить'):tr('Пауза'));
    // название нужно, только когда уже открыто другое упражнение
    displayText($('#lv_rest_owner'),st.rest?.name&&st.rest.name!==st.entry?.ex?tr(st.rest.name):'');
    const total=S.restFor||restLen(), own=st.rest?.key&&fallback(pref('restByVariant',st.rest.key),parseRestPreferences()[st.rest.key]);
    $('#lv_rbar').style.width=Math.max(0,Math.min(100,(total-left)/total*100))+'%';
    displayText($('#lv_rof'),t('из {0}',mmss(total).padStart(5,'0'))+(own===total?' · '+tr('настроено для этого упражнения'):''));
    const remember=$('#lv_rremember');
    remember.hidden=!(st.rest?.key&&st.rest.changed&&!st.rest.remembered);
    if(!remember.hidden)displayText(remember,ux('remember',mmss(st.rest.duration)));
  }
  if(S.restEnd&&rest<=0){
    S.restEnd=0;st.rest=null;save();
    if(focusRest&&open)$('#lv_rbtn').focus({preventScroll:true});
    $('#lv_say').textContent=tr('Отдых закончился — следующий подход');
    try { navigator.vibrate && navigator.vibrate([200,100,200]); } catch(e) { /* без вибрации */ }
    if(!open)C.flash(tr('Отдых закончился — следующий подход'));
    try { if(document.visibilityState==='hidden'&&window.Notification?.permission==='granted')new Notification(tr('Отдых закончился'),{body:tr('Следующий подход'),tag:'lia-rest'}); } catch(e) { /* нет уведомлений */ }
  }
  const mini=$('#lvmini');mini.hidden=open;
  if(!open)displayText($('#lvm_t'),paused?t('Пауза {0}',mmss(left)):rest>0?ux('rest')+' '+mmss(rest):mmss(el));
}
function startRest(sec,entry=currentView().entry) {
  if(!S)return;
  const duration=sec||configuredRest(entry);
  currentView().rest={key:restKey(entry),name:entry?.ex||'',duration,changed:false,remembered:false};
  S.restPause=0;S.restFor=duration;S.restEnd=Date.now()+duration*1000;
  save();renderTimer();
  $('#lv_say').textContent=ux('rest')+' '+mmss(duration);
}

function syncRestControls() {
  const control=$('#lv_rl'), enabled=restAuto(), seconds=restLen();
  control.querySelector('[data-custom-rest]')?.remove();
  if (![...control.options].some(o=>Number(o.value)===seconds)) {
    const option=document.createElement('option');
    option.dataset.customRest='';option.value=String(seconds);option.textContent=mmss(seconds);
    control.append(option);
  }
  control.value=String(seconds);control.disabled=!enabled;
  $('#lv_ra').checked=enabled;
  // Сегменты повторяют варианты списка; значение и сохранение остаются у списка.
  $('#lv_rest_seg').innerHTML=[...control.options].map((o,i,a)=>`<button type="button" data-restset="${esc(o.value)}" aria-label="${esc(o.textContent)}" aria-pressed="${o.selected}"${enabled?'':' disabled'}>${esc(i<a.length-1?o.textContent.replace(/\s*(мин|min)\.?$/i,''):o.textContent)}</button>`).join('');
}

export function openLive() {
  if (!S) return;
  syncRestControls();
  restoreWatch();
  $('#lv_names').innerHTML = C.names().map(n => `<option value="${esc(n)}"></option>`).join('');
  render();
  if (!$('#lv').classList.contains('on')) C.openOv($('#lv'));
  renderTimer();
  $('#lv_h').focus({preventScroll: true});
}
function minimize() { C.dismiss($('#lv')); }

// Все дорожки записи используют одну локальную операцию. Модаль только просит согласие.
let finishLease=null;
function asIs() { return S.list.map(e => ({...e,sets:e.sets.map(s=>({...s,done:s.done||num(s.r)>0}))})); }
const watchValues=()=>watchFields.map(id=>num($(id).value));
const existingProgramSignature=asDraft=>JSON.stringify([S.day,S.gym,S.prog,watchValues(),liveItems(asDraft?asIs():S.list)]);
// «Завершить» без зала: шторка спрашивает только зал и после выбора сама продолжает завершение.
let gymForFinish=null;
function canFinish() {
  if(!S)return false;
  if(correction?.session===S){
    $('#lv_err').textContent=ux('pendingCorrection');$('#lv_cancel_correction').focus();return false;
  }
  if(S.gym)return true;
  gymForFinish=S;render();titlePanel(true);return false;
}
function askEnd(mode) {
  if(!S||$('#lvend').classList.contains('on'))return;
  const modal=$('#lvend'), asDraft=mode==='unmarked', finished=finishState.get(S);
  const items=mode==='exit'?[]:liveItems(asDraft?asIs():S.list);
  if(mode==='finish'&&!items.length)return askEnd('unmarked');
  const count=items.reduce((n,x)=>n+x.s,0), relevant=mode!=='exit'&&items.length>0;
  finishLease={session:S,mode,asDraft,signature:mode==='exit'?'':existingProgramSignature(asDraft)};
  modal.dataset.endMode=mode;
  $('#lve_h').textContent=ux(mode==='exit'?'exitTitle':asDraft?'emptyConfirm':'finishTitle');
  const planned=S.list.length;
  $('#lve_t').textContent=mode==='exit'?t('Изменения в тренировке «{0}» не сохранятся.',S.title||tr('Тренировка')):
    asDraft?(relevant?t('В журнал и прогресс попадают только отмеченные подходы. В этой тренировке {0} {1}, но галочек нет.',planned,plural(planned,'упражнение','упражнения','упражнений')):ux('emptyNo')):
    ux(count<workoutIds().length?'doneCount':'allDoneCount',count);
  $('#lve_err').textContent=finished?.status==='hold'&&mode!=='exit'?ux('hold'):'';
  const applyButton=$('#lve_asis');
  applyButton.textContent=ux(asDraft?'saveAsIs':'apply');
  applyButton.hidden=!relevant;
  applyButton.disabled=finished?.status==='hold'||finished?.status==='busy'||finished?.status==='committed';
  const drop=$('#lve_drop'), back=modal.querySelector('[data-lve=back]');
  drop.hidden=mode==='finish';drop.textContent=mode==='exit'?t('Выйти'):ux('exit');
  back.textContent=mode==='exit'?t('Остаться'):mode==='unmarked'?t('Вернуться к тренировке'):ux('resume');
  // Главное действие — первым: порядок на экране совпадает с порядком фокуса.
  back.className=mode==='finish'?'ghost':mode==='exit'?'':'primary';
  applyButton.className=mode==='finish'?'primary':'';
  modal.querySelector('.lvbacts').append(...(mode==='finish'?[applyButton,drop,back]:[back,applyButton,drop]));
  C.openOv(modal);
  $('#lve_h').focus();
}
function endAct(a) {
  if(!S)return;
  const modal=$('#lvend'), lease=finishLease;
  if(a==='back'){finishLease=null;C.dismiss(modal);return;}
  if(!modal.classList.contains('on')||modal.classList.contains('out')||lease?.session!==S)return;
  if(a==='asis'){commitFinish(lease);return;}
  if(a!=='drop'||lease.mode==='finish')return;
  finishLease=null;
  const was=S;C.closeOv(modal,false,true);
  stop();
  C.flash(tr('Тренировка не записана'),{label:tr('Вернуть'),fn:()=>{
    if(S){DR=[shelve(was),...DR].slice(0,5);save();C.onLocal();C.flash(tr('Тренировка в черновиках'));return;}
    S=was;save();openLive();C.onLocal();keepAwake();
  }});
}
function requestFinish() {
  if(!S)return;
  if(!liveItems(S.list).length&&!correction)askEnd('unmarked');
  else if(canFinish())askEnd('finish');
}
function commitFinish(lease) {
  const current=S, err=$('#lve_err'), btn=$('#lve_asis');
  if(!current||finishState.get(current)?.status||lease.mode==='exit')return;
  if(!S.gym){
    C.dismiss($('#lvend'));
    $('#lv_err').textContent=ux('gymRequired');$('#lv_title').setAttribute('aria-expanded','false');return;
  }
  if(lease.signature!==existingProgramSignature(lease.asDraft)){
    err.textContent=ux('changed');btn.disabled=true;err.focus();return;
  }
  const items=liveItems(lease.asDraft?asIs():S.list).map(newWorkoutItem);
  if(!items.length)return;
  const date=S.day||C.today(), id='w-'+date+'-lv-'+S.t0.toString(36), mins=Math.max(1,Math.round(activeSec()/60));
  const [kc,hr,hm]=watchValues(), w={id,date,gym:S.gym,items,dur:mins,...(kc>0?{kcal:Math.round(kc)}:{}),...(hr>0?{hr:Math.round(hr)}:{}),...(hm>0?{hrmax:Math.round(hm)}:{})};
  const hold=()=>{
    finishState.set(current,{status:'hold'});err.textContent=ux('hold');
    btn.disabled=true;err.focus();
  };
  // Стабильный ID + проверка локальной очереди защищают повтор после неизвестного результата,
  // даже если черновик снова загружен. Не предполагаем, что исключение означало отказ записи.
  try{
    const p=JSON.parse(ls.get('lia_pend')||'[]');
    if(C.W().some(x=>x.id===id)||p.some(op=>op.t==='up'&&op.w?.id===id)){hold();return;}
  }catch{hold();return;}
  const records=liveW(C.W());
  finishState.set(current,{status:'busy'});btn.disabled=true;err.textContent='';
  const dialog=$('#lvend');dialog.setAttribute('aria-busy','true');
  try {
    const completion=current.prog && C.programCompletion?.(current.prog,w);
    const result=C.record({t:'up',w},err,completion?[completion]:[]);
    if(result===false){
      finishState.delete(current);btn.disabled=false;err.focus();return;
    }
    if(result!==true){hold();return;}
  }catch{hold();return;}
  finally{dialog.removeAttribute('aria-busy');}
  finishState.set(current,{status:'committed'});finishLease=null;
  const prog=current.prog;
  stop(false);
  if(C.finishLiveRoute?.()!==true){
    C.closeOv(dialog,false,true);C.closeOv($('#lv'));
    location.hash='journal';
  }
  C.onLocal();
  C.receipt(t('Тренировка сохранена · {0} мин',mins).replace(/(\d) (?=\S+$)/,'$1\u00a0'),{label:prog&&getLang()==='ru'&&C.shareWorkout?'Отчёт тренеру':tr('Поделиться'),fn:()=>getLang()==='ru'&&C.shareWorkout?C.shareWorkout(w.id):shareWorkout(w,C.W(),C.flash,C.ton?C.ton(w):0)});
  if(prog&&(C.programCompletionReceipt||C.progDone)){
    try{(C.programCompletionReceipt||C.progDone)(prog,w);}catch{C.flash(tr('Тренировка сохранена. Проверь программу — обновить её не удалось.'));}
  }
  for(const p of prsOf(records,w).slice(0,3))C.flash(`🏆 ${tr('Рекорд')}: ${p.ex} — ${prTxt(p)}`);
}
function stop(close=true){
  S=null;correction=null;finishLease=null;
  restoreWatch();resetReplace();$('#lv_q').value='';
  save();letSleep();
  if(close){C.closeOv($('#lv'));renderTimer();C.onLocal();}
  else renderTimer();
}

function addEx(name) {
  name = name.trim();
  if (!name) return;
  const all = C.names(), hit = all.find(n => n.toLowerCase() === name.toLowerCase()) || name.replace(/^./, c => c.toUpperCase());
  let at;
  if (replaceAt >= 0 && S.list[replaceAt]) {
    const ne = exEntry(hit), oldName = S.list[replaceAt].ex, ownPlan = !!ne.plan;
    const {at: k, kept} = replaceEntry(S.list, replaceAt, ne);
    if (!ownPlan && ne.plan) ne.rec = recFor(ne);
    at = k;
    $('#lv_say').textContent = kept ? `${oldName}: ${kept} подх. сохранено, дальше — ${hit}` : `${oldName} заменено на ${hit}`;
  } else { S.list.push(exEntry(hit)); at = S.list.length - 1; $('#lv_say').textContent = `Добавлено: ${hit}`; }
  resetReplace();
  const st=currentView();st.entry=S.list[at];st.set=st.entry.sets.find(s=>!s.done)||null;
  overviewSelection.set(S,st.entry);
  save(); render();
  $('#lv_q').value = '';
  const li = $('#lv_list').children[at];
  li?.querySelector('h3')?.focus({preventScroll:true});
}
function resetReplace() { replaceAt = -1;$('#lv_entry').classList.remove('lv-popup');delete $('#lv_entry').dataset.from; $('#lv_q').placeholder = 'Поиск: присед, жим, мост…'; $('#lv_qb').textContent = 'Добавить упражнение'; homeEntry(); }
// Поле «Чем заменить» стоит сразу под названием заменяемого упражнения: в конце списка (под «Далее»)
// его не видно, когда открыта клавиатура. После замены или отмены поле возвращается на место.
function homeEntry() { const entry = $('#lv_entry'), next = $('#lv_next'); if (entry && next && entry.previousElementSibling !== next) next.after(entry); }
function entryUnder(li) { const head = li?.querySelector('.lvh'); if (head) head.after($('#lv_entry')); }

function apply(a) {
  S = a?.cur || null; DR = Array.isArray(a?.drafts) ? a.drafts : [];
  if (S && Date.now() - S.t0 > 12 * 3600e3) { DR = [{...S, acc: (S.acc || 0) + 3600, saved: Date.now()}, ...DR].slice(0, 5); S = null; } // забытая сессия: активным считаем не больше часа // забытая сессия старше 12 часов — в черновики
  if (S) for (const e of S.list) for (const s of e.sets) s.k = s.k || 'n';
}
function load() {
  let a=null;
  try {a=JSON.parse(ls.get(KEY)||'null');}catch{a=null;}
  if(a?.t0&&a?.list)a={ts:0,cur:a,drafts:[]};
  apply(a);
  if(isDemo||typeof indexedDB==='undefined')return;
  const base=localRevision;
  hydration=idbGet(IDB_KEY()).then(b=>{
    if(b&&base===localRevision&&(!a||(b.ts||0)>(a.ts||0))){
      apply(b);if(S&&$('#lv').classList.contains('on'))render();renderTimer();C.onLocal();
    }
  },()=>{}).finally(()=>{
    hydration=null;
    const start=startAfterLoad;startAfterLoad=null;
    if(start)startLive(start.items,start.meta);
  });
}

// Серый результат применяется только явной отметкой, не Enter и не при перерисовке.
function flagSet(ex,k,li) {
  const s=ex.sets[k], info=li.querySelector(`[data-live-row="${k}"]`);
  if(!s||s.done)return false;
  const inR=info.querySelector('[data-f=r]'), inW=info.querySelector('[data-f=w]');
  if(inW.getAttribute('aria-invalid')==='true'||(inW.hasAttribute('data-weight-required')&&num(s.w)==null))return false;
  const r=num(s.r)||((s.r===''||s.r==null)?(isHold(ex.ex)?parseHoldDuration(inR.placeholder):num(inR.placeholder)):null);
  if(!(r>0)||inR.getAttribute('aria-invalid')==='true')return false;
  s.r=r;if((s.w===''||s.w==null)&&inW.placeholder)s.w=num(inW.placeholder);
  s.done=true;
  return true;
}
// Вес отмеченного подхода переходит в следующие пустые: в зале его вписывают один раз.
// Подход со своим, другим советом остаётся пустым; вписанное человеком не меняется.
const carried=new WeakMap();
function carryWeight(e,k) {
  const set=e.sets[k], w=num(set.w), h=hist(e), own=adviceAt(e,k,h);
  if(!(w>0))return;
  for(let n=k+1;n<e.sets.length;n++){
    const next=e.sets[n];
    if(next.done||(next.k||'n')!==(set.k||'n'))continue;
    const empty=num(next.w)==null||(carried.get(next)===num(next.w)), advice=adviceAt(e,n,h);
    if(!empty||(advice!=null&&advice!==own))continue;
    next.w=w;carried.set(next,w);
  }
}
// Снаряд с весом: штанга, гантели, тренажёр. Свой вес, резинка и упражнения на время сюда не входят.
const needsWeight=e=>!isHold(e.ex)&&!isAssistW(e)&&!['bw','rb'].includes(catalogOf(e.ex)?.eq)&&resolve(e).vid!=='bw';
function mark(e,k,opener) {
  const i=S.list.indexOf(e), li=$('#lv_list').children[i], s=e.sets[k];
  if(s?.done){if(editFor(e,s))applyCorrection(e,k);else selectSet(e,k,true);return;}
  if(!flagSet(e,k,li)){
    const weight=li.querySelector(`[data-f="w"][data-k="${k}"]`);
    const required=weight?.hasAttribute('data-weight-required')&&num(s.w)==null;
    const invalid=weight?.getAttribute('aria-invalid')==='true';
    // Отказ виден на экране, а не только слышен: иначе кажется, что «Готово» не работает.
    feedback(required?'enterWeight':invalid?'invalidWeight':isHold(e.ex)?'holdInvalid':'validation');
    if(required)weight.setAttribute('aria-invalid','true');
    focusFields(i,k,required||invalid?'w':'r');return;
  }
  carryWeight(e,k);
  const st=currentView();
  st.set=e.sets.slice(k+1).find(s=>!s.done)||e.sets.find(s=>!s.done)||null;
  save();render();feedback(!(num(s.w)>0)&&li.querySelector('[data-f=w]')&&!e.sets.some(x=>num(x.w)>0)&&needsWeight(e)?'markedNoWeight':'marked');
  if((s.k||'n')==='n'&&restAuto()){startRest(undefined,e);$('#lv_rpause').focus({preventScroll:true});return;}
  if(opener==='table'){
    const next=st.set?e.sets.indexOf(st.set):k;
    focusIn(i,`[data-ok="${next}"]`);
  }
}
function updateSetInput(input) {
  const li=input.closest('.lvx'), field=input.dataset.f;
  if(!S||!li||!field||input.readOnly)return;
  const ex=S.list[+li.dataset.i], set=ex.sets[+input.dataset.k], copy=editFor(ex,set);
  if(set.done&&!copy)return;
  const raw=input.value.trim(), timed=field==='r'&&isHold(ex.ex), seconds=timed?parseHoldDuration(raw):null;
  if(timed){
    const invalid=raw!==''&&seconds==null;
    input.setAttribute('aria-invalid',String(invalid));
    const error=input.closest('td').querySelector('[data-hold-error]');
    if(error)error.hidden=!invalid;
    if(invalid){invalidHold.set(copy||set,raw);$('#lv_say').textContent=ux('holdInvalid');return;}
    invalidHold.delete(copy||set);$('#lv_say').textContent='';
    (copy?.value||set).r=seconds??'';
    if(!copy)save();
    return;
  }
  const valid=raw===''||(field==='w'?/^\d+(?:[.,]\d*)?$/.test(raw)||/^[.,]\d+$/.test(raw):/^\d+$/.test(raw))&&num(raw)!=null;
  input.setAttribute('aria-invalid',String(!valid));
  if(copy&&field==='w')copy.badWeight=!valid;
  if(!valid)return;
  (copy?.value||set)[field]=raw===''?'':num(raw);
  if(!copy)save();
}
function changeStep(e,k,field,delta) {
  const s=e.sets[k], copy=editFor(e,s);if(!s||s.done&&!copy)return;
  const i=S.list.indexOf(e), v=copy?.value||s, input=$('#lv_list').children[i]?.querySelector(`[data-f="${field}"][data-k="${k}"]`);
  const timed=field==='r'&&isHold(e.ex);
  const current=num(v[field])??(timed?parseHoldDuration(input?.placeholder):num(input?.placeholder))??0, step=field==='w'?stepOf(e):1;
  const next=delta>0?Math.floor(current/step+1e-9)*step+step:Math.ceil(current/step-1e-9)*step-step;
  v[field]=Math.max(0,timed?Math.min(MAX_HOLD_SECONDS,next):+next.toFixed(3));
  if(timed)invalidHold.delete(copy||s);
  if(copy&&field==='w')copy.badWeight=false;
  if(!copy)save();
  if(input){
    input.value=field==='w'?fmt(v[field]):timed?formatHoldDuration(v[field]):String(v[field]);
    input.setAttribute('aria-invalid','false');
    if(timed){const error=input.closest('td').querySelector('[data-hold-error]');if(error)error.hidden=true;}
  }
  $('#lv_say').textContent=ux(exerciseUnits(e)[field])+' '+fmt(v[field]);
}

export function initLive(ctx) {
  C=ctx;
  mountWorkoutLayout();
  load();
  syncRestControls();
  $('#lv_rl').addEventListener('change',e=>{
    const seconds=Number(e.target.value);
    if (!persistPreference('restSeconds',null,seconds,RKEY,String(seconds))) {
      $('#lv_say').textContent=tr('Настройки тренировки не сохранены. Попробуй ещё раз.');
    }
    syncRestControls();
  });
  $('#lv_rest_seg').addEventListener('click',e=>{
    const b=e.target.closest('[data-restset]');if(!b)return;
    const control=$('#lv_rl'), value=b.dataset.restset;
    control.value=value;control.dispatchEvent(new Event('change',{bubbles:true}));
    $(`#lv_rest_seg [data-restset="${value}"]`)?.focus({preventScroll:true});
  });
  $('#lv_ra').addEventListener('change',e=>{
    const enabled=e.target.checked;
    const ok=persistPreference('autoRest',null,enabled,AKEY,enabled?'1':'0');
    syncRestControls();
    $('#lv_say').textContent=tr(ok?(enabled?'Таймер отдыха включён':'Таймер отдыха выключен'):'Настройки тренировки не сохранены. Попробуй ещё раз.');
  });
  $('#lv_rbtn').onclick=e=>{
    if(!S)return;
    const panel=$('#lv_rsel'), on=panel.hidden;
    panel.hidden=!on;e.currentTarget.setAttribute('aria-expanded',String(on));
    if(!on)return;
    panel.querySelector('[data-preferred-rest]')?.remove();
    panel.querySelector('[data-reset-variant-rest]')?.remove();
    const key=restKey(currentView().entry);
    if (key && fallback(pref('restByVariant',key),parseRestPreferences()[key])) {
      const button=document.createElement('button');
      button.type='button';button.dataset.resetVariantRest='';button.textContent=tr('Отдых по умолчанию');panel.append(button);
    }
    const preferred=configuredRest(currentView().entry);
    let opener=panel.querySelector(`[data-rs="${preferred}"]`);
    if(!opener){
      opener=document.createElement('button');opener.type='button';opener.dataset.rs=String(preferred);
      opener.dataset.preferredRest='';opener.textContent=mmss(preferred);panel.prepend(opener);
    }
    opener.focus();
  };
  $('#lv_rsel').addEventListener('click',e=>{
    if (e.target.closest('[data-reset-variant-rest]') && S) {
      const key=restKey(currentView().entry), all=parseRestPreferences();
      delete all[key];
      if (persistPreference('restByVariant',key,null,RMAP,JSON.stringify(all))) {
        $('#lv_rsel').hidden=true;$('#lv_rbtn').setAttribute('aria-expanded','false');$('#lv_rbtn').focus();
      } else $('#lv_say').textContent=tr('Настройки тренировки не сохранены. Попробуй ещё раз.');
      return;
    }
    const b=e.target.closest('[data-rs]');if(!b||!S)return;
    $('#lv_rbtn').setAttribute('aria-expanded','false');startRest(+b.dataset.rs);$('#lv_rpause').focus();
  });
  $('#lv_cancel').onclick=()=>{if(S)askEnd('exit');};
  $('#lvend').addEventListener('click',e=>{const b=e.target.closest('[data-lve]');if(b)endAct(b.dataset.lve);});
  $('#lv_min').onclick=minimize;
  $('#lv_done').onclick=requestFinish;
  $('#lvmini').onclick=openLive;
  $('#lv_title').onclick=()=>titlePanel($('#lv_details').hidden);
  $('#lv_cancel_correction').onclick=closeCorrection;
  const saveBusy=document.createElement('button');saveBusy.type='button';saveBusy.className='ghost';saveBusy.textContent=ux('saveAsIs');saveBusy.dataset.lvb='save';
  $('#lvbusy [data-lvb=cont]').after(saveBusy);
  $('#lvbusy').addEventListener('click',e=>{const b=e.target.closest('[data-lvb]');if(b)busyAct(b.dataset.lvb);});
  $('#lv_exercises').addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b)return;
    const sheet=listOpen();
    if(sheet)showList(false);
    if(b.dataset.liveEx!=null)selectExercise(+b.dataset.liveEx,sheet?'name':'nav');
    else if(b.hasAttribute('data-live-search'))revealEntry(sheet?'#lv_list .lvx:not([hidden]) [data-live-list]':'#lv_exercises [data-live-search]');
  });
  $('#lv_list').addEventListener('click',e=>{if(e.target.closest('[data-live-list]'))showList(true);});
  $('#lv_list').addEventListener('toggle',e=>{
    const li=e.target.closest('.lvx');if(!li||!e.target.matches('.lv-how'))return;
    howOpen[e.target.open?'add':'delete'](S.list[+li.dataset.i]);
  },true);
  $('#lv_next').addEventListener('click',e=>{
    const b=e.target.closest('[data-live-next]');if(b)selectExercise(+b.dataset.liveNext,'name');
  });
  $('#lv_quick').addEventListener('click',e=>{
    const b=e.target.closest('[data-qs]'), st=currentView();
    if(!b||!st.entry||!st.set)return;
    const [field,delta]=b.dataset.qs.split(':');
    changeStep(st.entry,st.entry.sets.indexOf(st.set),field,+delta);
  });
  $('#lv_set_action').onclick=e=>{
    if(!S)return;
    const st=currentView(), entry=st.entry; if(!entry)return;
    if(e.currentTarget.dataset.liveAction==='next'){selectExercise(nextExerciseIndex(entry),'name');return;}
    if(e.currentTarget.dataset.liveAction==='finish'){requestFinish();return;}
    const k=entry.sets.indexOf(st.set);if(k>=0)mark(entry,k,'focus');
  };
  $('#lv').addEventListener('keydown',e=>{
    if(e.isComposing||e.defaultPrevented)return;
    // TR-07: reuse existing actions; shortcuts never submit a workout or fire
    // again while held, even if the focused set changes after marking it.
    const modified=(e.ctrlKey||e.metaKey)&&!e.altKey;
    const markKey=modified&&!e.shiftKey&&e.code==='Enter';
    const restKey=modified&&e.shiftKey&&e.code==='Space';
    if(markKey||restKey){
      if(!S||$('#lv').inert||!$('#lv').classList.contains('on')||
        e.target.closest('input,textarea,select,[contenteditable],[role=textbox],[role=combobox]'))return;
      const button=markKey?$('#lv_set_action'):$('#lv_rpause');
      if(button.disabled||!button.getClientRects().length||(markKey&&button.dataset.liveAction!=='mark'))return;
      e.preventDefault();
      e.stopPropagation();
      if(!e.repeat)button.click();
      return;
    }
    const input=e.target.closest('[data-f]');
    if(e.key==='Enter'&&input){
      e.preventDefault();e.stopPropagation();
      if(input.dataset.f==='w')input.closest('tr').querySelector('[data-f=r]').focus();
      else input.blur();
      return;
    }
    if(e.key!=='Escape'||!dismissWorkoutInner(e.target))return;
    e.preventDefault();e.stopImmediatePropagation();
  },true);
  for(const id of watchFields)$(id).addEventListener('input',()=>{if(S)sessionWatch.set(S,watchFields.map(key=>$(key).value));});
  $('#lv_name_edit').addEventListener('input',e=>{
    if(!S)return;
    S.title=e.target.value;showWorkoutName();save();C.onLocal();
  });
  $('#lv_gyms').addEventListener('click', e => {
    const b=e.target.closest('[data-gym]'), gym=$('#lv_gym');
    if(!b||gym.disabled)return;
    gym.value=b.dataset.gym;gym.dispatchEvent(new Event('change',{bubbles:true}));
    $('#lv_details [data-gym][aria-pressed=true]')?.focus({preventScroll:true});
  });
  // Тап по затемнению над шторкой настроек закрывает её.
  $('#lv_details').addEventListener('click', e => { if(e.target===e.currentTarget)titlePanel(false); });
  $('#lv_gym').addEventListener('change', e => {
    if(!S)return;
    if(hasCompleted()&&S.gym){e.target.value=S.gym;return;}
    if (e.target.value === '__new') { const n = (prompt('Название зала', C.gyms().length?'':tr('Зал')) || '').trim(); if (n) S.gym = n; }
    else S.gym = e.target.value;
    for(const row of S.list)if(row.sets.some(s=>!s.done))row.rec=recFor(row);
    const resume=gymForFinish===S&&!!S.gym;
    $('#lv_err').textContent = ''; save(); render();
    if(resume){titlePanel(false);requestFinish();}
  });
  // Safari при открытых подсказках (datalist) по Enter только выбирает подсказку и форму не отправляет —
  // упражнение добавлялось лишь со второго нажатия. Если отправки не было, отправляем сами.
  let qSent = false;
  // поле поиска может стоять внутри карточки упражнения (замена): его нажатия и отправка не доходят до обработчиков списка
  $('#lv_qf').addEventListener('submit', e => { e.preventDefault(); if (e.currentTarget.closest('#lv_list')) e.stopPropagation(); qSent = true; addEx($('#lv_q').value); });
  $('#lv_entry').addEventListener('click', e => { if (e.currentTarget.closest('#lv_list')) e.stopPropagation(); });
  // Окно «Добавить упражнение»: крестик и касание затемнения закрывают его, как Escape.
  $('#lv_entry').addEventListener('click', e => { if(e.currentTarget.classList.contains('lv-popup')&&(e.target===e.currentTarget||e.target.closest('[data-entry-close]')))dismissWorkoutInner(e.target); });
  $('#lv_q').addEventListener('input', renderPicks);
  $('#lv_picks').addEventListener('click', e => { const b=e.target.closest('[data-pick]'); if(b)addEx(b.dataset.pick); });
  $('#lv_q').addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.isComposing) return;
    qSent = false;
    setTimeout(() => { if (!qSent && $('#lv_q').value.trim()) $('#lv_qf').requestSubmit(); }, 0);
  });
  $('#lv_q').addEventListener('keydown', e => { if (e.key === 'Escape' && replaceAt >= 0) { e.stopPropagation(); resetReplace(); } });
  $('#lv_list').addEventListener('submit', e => {
    e.preventDefault();
    const f=e.target,li=f.closest('.lvx'), i=+li.dataset.i, ex=S?.list[i];
    if(!ex||correction?.session===S)return;
    if (f.dataset.stf != null) {
      const v = num(f.querySelector('input').value);
      if (!(v > 0 && v <= 50)) { f.querySelector('input').focus(); $('#lv_say').textContent = 'Шаг — число от 0,5 до 50 кг'; return; }
      setStep(ex, v); focusIn(i, '[data-stp]'); return;
    }
    if (f.dataset.lf != null) {
      const inp = f.querySelector('input'), p = parseSet(inp.value);
      if (!(p.s > 0 && p.r > 0)) { $(`#lvlerr-${i}`).textContent = 'Не удалось разобрать запись. Пример — 3 × 10 по 40'; inp.focus(); return; }
      const n = Math.min(20, p.s), w = p.w ?? (ex.sets.find(x => x.w !== '')?.w ?? '');
      // подходы, которые уже отмечены, остаются; несделанные заменяются строкой
      const kept = ex.sets.filter(x => x.done);
      ex.sets = [...kept, ...Array.from({length: n}, () => ({w, r: p.r, done: true, k: 'n'}))];
      if(p.wt!=='total'&&!kept.length)ex.wt=p.wt;
      save(); render(); focusIn(i, '[data-all]');
      $('#lv_say').textContent = `Записано: ${n} × ${p.r}${w !== '' ? ` по ${fmt(w)} кг` : ''}`;
      $('#lv_prog').textContent = progTxt();
    }
  });
  $('#lv_list').addEventListener('focusin',e=>{
    selectOverviewExercise(e.target);
    const x=e.target.closest('[data-f]'),i=+(x?.closest('.lvx')?.dataset.i??-1);
    if(!x||!S?.list[i]||x.readOnly)return;
    const st=currentView();st.set=S.list[i].sets[+x.dataset.k];renderAction();
  });
  $('#lv_list').addEventListener('input',e=>updateSetInput(e.target));
  $('#lv_list').addEventListener('click',e=>{
    if(!S)return;
    selectOverviewExercise(e.target);
    // Аудит 21.12: нажатие на вес или повторы готового подхода сразу открывает его исправление.
    const field=e.target.closest('input[data-f][readonly]');
    if(field){
      const fi=+(field.closest('.lvx')?.dataset.i??-1),fe=S.list[fi],fk=+field.dataset.k;
      if(fe?.sets[fk]?.done){selectSet(fe,fk,true);if(editFor(fe,fe.sets[fk]))focusFields(fi,fk,field.dataset.f);}
      return;
    }
    const b=e.target.closest('button');if(!b)return;
    const li=b.closest('.lvx'),i=+(li?.dataset.i??-1),ex=S.list[i];if(!ex)return;
    if(b.dataset.liveNext!=null){selectExercise(+b.dataset.liveNext,'name');return;}
    if(b.dataset.liveMode){
      const mode=b.dataset.liveMode==='table'?'table':'focus';
      viewChoice=mode;ls.set(VKEY,mode);render();
      focusIn(i,'[data-more]');return;
    }
    if(b.hasAttribute('data-live-weight')){
      const st=currentView();st.weight.add(ex);render();
      focusFields(i,ex.sets.indexOf(st.set),'w');return;
    }
    if(b.dataset.liveSelectSet!=null){
      const k=+b.dataset.liveSelectSet;selectSet(ex,k,!!ex.sets[k]?.done);return;
    }
    if(b.hasAttribute('data-step-reset')&&correction?.session!==S){setStep(ex,null);focusIn(i,'[data-stp]');return;}
    if(b.dataset.ok!=null){mark(ex,+b.dataset.ok,'table');return;}
    if(b.dataset.wd!=null||b.dataset.repStep!=null){changeStep(ex,+b.dataset.k,b.dataset.wd!=null?'w':'r',+(b.dataset.wd??b.dataset.repStep));return;}
    // TR-02: у выполненного подхода тип меняется только в режиме правки этого подхода и сохраняется вместе с весом и повторами
    if (b.dataset.setKind != null && correction?.session===S) {
      const k=+b.dataset.k, s=ex.sets[k], kind=b.dataset.setKind, edit=editFor(ex,s);
      if(!edit||!Object.hasOwn(SET_T,kind)){$('#lv_say').textContent=ux('pendingCorrection');return;}
      edit.value.k=kind;render();focusIn(i,'[data-more]');
      $('#lv_say').textContent=`Подход ${k + 1}: ${SET_T[kind]}`;
      return;
    }
    if(correction?.session===S&&!b.hasAttribute('data-more')){
      $('#lv_say').textContent=ux('pendingCorrection');return;
    }
    // тип подхода меняется только явным выбором в меню «⋯»: номер подхода больше не переключает тип по нажатию
    if (b.dataset.setKind != null) {
      const k=+b.dataset.k, s = ex.sets[k], kind=b.dataset.setKind;if(!s||s.done||!Object.hasOwn(SET_T,kind))return;s.k = kind;
      save(); render();
      focusIn(i,'[data-more]');
      $('#lv_say').textContent = `Подход ${k + 1}: ${SET_T[s.k]}`;
      return;
    }
    if (b.dataset.band) {
      // своя резинка (из профиля) или цвет по умолчанию; сделанные подходы остаются с прежней резинкой
      const own = (C.PR().bands || []).find(x => x.id === b.dataset.band), legs = b.dataset.band === 'legs', B = own || legs ? null : BANDS.find(x => x[0] === b.dataset.band);
      const key = own ? own.id : legs ? 'legs' : B[0], off = (ex.band || bandOf(ex)) === key;
      const at = setCond(S.list, i, 'band', off ? null : key), e2 = S.list[at];
      e2.l = off ? '' : legs ? 'Резинка на ногах' : own ? `${own.n} (${own.lo ? fmt(own.lo) + '–' : 'до '}${fmt(own.hi)} кг)` : `${B[1]} резинка (${B[2]}–${B[3]} кг)`;
      e2.rec=recFor(e2);const st=currentView();st.entry=e2;st.set=e2.sets.find(s=>!s.done)||null;
      save(); render(); $('#lv_list').children[at]?.querySelector(`[data-band="${key}"]`)?.focus();
      $('#lv_say').textContent = e2.l ? `Резинка: ${own ? own.n : legs ? 'на ногах' : B[1]}${at !== i ? ' · сделанные подходы сохранены' : ''}` : 'Резинка не выбрана'; return;
    }
    if (b.dataset.tech != null) { C.openTech && C.openTech(ex.ex); return; }
    if (b.dataset.stp != null || b.dataset.more != null || b.dataset.line != null) {
      const box = li.querySelector(b.dataset.stp != null ? '.lvsteps' : b.dataset.more != null ? '.lvmenu' : '.lvline'), on = box.hidden;
      box.hidden = !on; b.setAttribute('aria-expanded', on);
      if(on&&b.dataset.line!=null)box.querySelector('input').focus();
      if(on&&b.dataset.stp!=null)box.querySelector('button').focus();
      return;
    }
    if (b.dataset.stv != null) { setStep(ex, +b.dataset.stv); focusIn(i, '[data-stp]'); return; }
    if (b.dataset.stother != null) { const f = li.querySelector('.lvstf'); f.hidden = false; f.querySelector('input').focus(); return; }
    if (b.dataset.help != null) { C.openHelp && C.openHelp(b.dataset.help); return; }
    if (b.dataset.back != null) {
      const k=+b.dataset.back;if(!ex.sets[k]||ex.sets[k].done)return;
      // «Подставить» заполняет выбранный подход и следующие пустые рабочие: каждый своим советом, без отметки «сделано».
      const adviceAt=n=>{
        const assigned=planSets(ex.plan)?.[n]||(ex.plan&&n<(ex.plan.s||0)?ex.plan:null);
        const g=assigned?.r>0?plannedLoad(ex,n).guide:null;
        const v=g?(g.kind!=='coach'?g.w:null):ex.rec?.w;
        return Number.isFinite(v)&&v>0?v:null;
      };
      const value=adviceAt(k);
      if(value==null)return;
      const later=ex.sets.map((s,n)=>[s,n]).filter(([s,n])=>n>k&&!s.done&&(s.k||'n')==='n'&&num(s.w)==null).map(([s,n])=>[s,adviceAt(n)]);
      ex.sets[k].w=value;
      for(const [s,v] of later)if(v!=null)s.w=v;
      save(); render(); focusIn(i, `[data-f=w][data-k="${k}"]`); $('#lv_say').textContent = `Вес ${fmt(value)} кг`; return;
    }
    if(b.dataset.all!=null){
      let n=0, work=false;
      for(let k=0;k<ex.sets.length;k++)if(flagSet(ex,k,li)){n++;work||=(ex.sets[k].k||'n')==='n';}
      currentView().set=ex.sets.find(s=>!s.done)||null;
      save();render();
      if(n)feedback('marked');else $('#lv_say').textContent=ux('validation');
      if(work&&restAuto()){startRest(undefined,ex);$('#lv_rpause').focus();}
      else focusIn(i,'[data-more]');
      return;
    }
    if (b.dataset.var != null) {
      const pn = li.querySelector('.lvvar'), open = pn.hidden; pn.hidden = !open; b.setAttribute('aria-expanded', open);
      if(open){li.querySelector('.lvmenu').hidden=true;pn.querySelector('button')?.focus();}
      return;
    }
    if (b.dataset.cond != null) {
      const key = b.dataset.cond, str = b.dataset.cs != null, v = str ? b.dataset.cs || null : +b.dataset.cv, cur = resolve(ex).p[key] ?? (key === 'nd' ? null : str ? null : 0);
      if (str && cur === v) return;
      if (cur === v && key === 'nd' && ex.nd === v) return;
      // R-04: «без степа» / «без опоры» хранится явным 0 — иначе старый текст снова включит условие
      // F-04: «Обычная»/«Обычный» хранится явным 'norm' — иначе название снова включит условие
      const at = setCond(S.list, i, key, v == null && (key === 'rom' || key === 'grip') ? 'norm' : v);
      if (key === 'nd') S.list[at].nd = v;
      if (key === 'sp' && v === 1 && resolve(S.list[at]).vid === 'db') S.list[at].nd = 1;
      const changed=S.list[at];changed.rec=recFor(changed);
      const st=currentView();st.entry=changed;st.set=changed.sets.find(s=>!s.done)||null;
      save();render();
      $('#lv_list').children[at].querySelector('.lvvar').hidden=false;
      $('#lv_list').children[at].querySelector('[data-var]').setAttribute('aria-expanded','true');
      $('#lv_say').textContent = at !== i ? 'Новые условия действуют со следующего подхода. Прошлые остались без изменений.' : 'Условия варианта изменены';
      focusIn(at, str ? `[data-cond="${key}"][data-cs="${v || ''}"]` : `[data-cond="${key}"][data-cv="${v}"]`);
      return;
    }
    if (b.dataset.vex != null || b.dataset.ret != null) {
      const name = b.dataset.vex ?? (ex.was || ex.src);
      if (!name || name === ex.ex) return;
      // условия переносятся, если имеют смысл для нового варианта: степ и опора — всегда, число гантелей — только для гантелей
      const keep = {}, nv = resolve({ex: name});
      for (const k of ['st', 'sp', 'rom']) if (ex[k] != null) keep[k] = ex[k];
      if (nv.vid === 'db' && (ex.nd === 1 || ex.nd === 2)) keep.nd = ex.nd;
      const ne = exEntry(name, Object.keys(keep).length ? keep : null), ownPlan = !!ne.plan;
      const {at, kept} = replaceEntry(S.list, i, ne);
      if(!ownPlan&&ne.plan)ne.rec=recFor(ne);
      const st=currentView();st.entry=ne;st.set=ne.sets.find(s=>!s.done)||null;
      save();render();
      $('#lv_say').textContent = `${b.dataset.ret != null ? 'Возврат' : 'Вариант'}: ${name}${kept ? ` · ${kept} подх. сохранено` : ''}`;
      focusIn(at, '[data-more]');
      return;
    }
    if (b.dataset.rep != null) {
      replaceAt = i; li.querySelector('.lvmenu').hidden = true; $('#lv_q').placeholder = `Чем заменить «${ex.ex}»?`; $('#lv_qb').textContent = 'Заменить';
      entryUnder(li);
      revealEntry(`#lv_list [data-i="${i}"] [data-more]`); $('#lv_say').textContent = `Выбери упражнение вместо «${ex.ex}»`;
      return;
    }
    if(b.dataset.sadd!=null||b.dataset.liveMenuAdd!=null){
      const last=ex.sets.at(-1), set={w:last?.w??'',r:last?.r??'',done:false,k:last?.k==='d'?'d':'n'};
      ex.sets.push(set);currentView().set=set;save();render();feedback('addSetFeedback');
      if(matchMedia('(max-height:640px)').matches)focusIn(i,'[data-more]');
      else focusIn(i,'.lv-add-set');
      return;
    }
    if(b.dataset.sdel!=null){if(ex.sets.length<2||ex.sets.at(-1).done)return;ex.sets.pop();}
    else if(b.dataset.xdel!=null){if(ex.sets.some(s=>s.done)&&!confirm(`Убрать «${ex.ex}» вместе с отмеченными подходами?`))return;S.list.splice(i,1);}
    else if(b.dataset.up!=null&&i>0)[S.list[i-1],S.list[i]]=[S.list[i],S.list[i-1]];
    else if(b.dataset.down!=null&&i<S.list.length-1)[S.list[i+1],S.list[i]]=[S.list[i],S.list[i+1]];
    else return;
    save();render();
    const active=S.list.indexOf(currentView().entry);
    if(active>=0)focusIn(active,'[data-more]');else revealEntry();
  });
  $('#lv_hold').addEventListener('click',e=>{
    const command=e.target.closest('[data-hold-clock]')?.dataset.holdClock;
    if(!S||!command)return;
    const st=currentView(),timer=st.hold;
    if(command==='start'&&!timer&&st.entry&&isHold(st.entry.ex)&&st.set&&!st.set.done){
      st.hold={entry:st.entry,set:st.set,start:Date.now()};
      renderHoldClock();$('#lv_hold_stop').focus({preventScroll:true});return;
    }
    if(!timer)return;
    st.hold=null;
    if(command==='stop'&&S.list.includes(timer.entry)&&timer.entry.sets.includes(timer.set)&&!timer.set.done){
      timer.set.r=Math.max(1,Math.min(MAX_HOLD_SECONDS,Math.floor((Date.now()-timer.start)/1000)));
      invalidHold.delete(timer.set);
      save();render();
      focusFields(S.list.indexOf(timer.entry),timer.entry.sets.indexOf(timer.set));return;
    }
    renderHoldClock();
    if(!$('#lv_hold').hidden)$('#lv_hold_start').focus({preventScroll:true});
    else $('#lv_h').focus({preventScroll:true});
  });
  $('#lv_rest').addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b||!S)return;
    // A trusted click can arrive between the deadline and the next scheduled paint.
    if(S.restEnd&&S.restEnd<=Date.now()){renderTimer();return;}
    const state=currentView(), rest=state.rest;
    if(b.dataset.rd){
      const d=+b.dataset.rd;
      if(S.restPause>0)S.restPause=Math.max(1,Math.min(3600,S.restPause+d));
      else S.restEnd=Math.max(Date.now()+1000,Math.min(Date.now()+3600000,S.restEnd+d*1000));
      if(rest){rest.duration=Math.max(1,Math.min(3600,rest.duration+d));rest.changed=true;rest.remembered=false;}
      S.restFor=Math.max(S.restFor,S.restPause||Math.ceil((S.restEnd-Date.now())/1000));
    }else if(b.dataset.rpause!=null){
      if(S.restPause>0){S.restEnd=Date.now()+S.restPause*1000;S.restPause=0;$('#lv_say').textContent=tr('Отдых продолжается');}
      else{S.restPause=Math.max(1,Math.ceil((S.restEnd-Date.now())/1000));S.restEnd=0;$('#lv_say').textContent=tr('Отдых на паузе');}
    }else if(b.dataset.rskip!=null){
      S.restEnd=0;S.restPause=0;state.rest=null;$('#lv_say').textContent=tr('Отдых остановлен');
      renderTimer();$('#lv_rbtn').focus();save();return;
    }else if(b.dataset.rremember!=null){
      if(!rest?.key||!rest.changed||rest.remembered)return;
      const all=parseRestPreferences();all[rest.key]=rest.duration;
      const ok=persistPreference('restByVariant',rest.key,rest.duration,RMAP,JSON.stringify(all));rest.remembered=ok;
      feedback(ok?'remembered':'notRemembered');
      if(ok)$('#lv_rpause').focus();
    }else return;
    save();renderTimer();
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') keepAwake(); });
  keepAwake();
  setInterval(renderTimer, 1000);
  renderTimer();
}
