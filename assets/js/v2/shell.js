import {dismissExerciseActions} from './exercise-detail.js';
import {isFormSaving,workoutFormTitle} from './full-form-header.js';
// Ссылки совместимы с #journal, #library и другими адресами первой версии.
// Параметры списка остаются во фрагменте, данные форм в историю не записываются.
import {recipeFilters,restoreRecipes,openRecipe} from '../recipes-ui.js';
import {mountControls} from './components.js';
import {tr} from '../i18n.js';
import {libraryFilters,restoreLibrary} from '../library-ui.js';

const $ = selector => document.querySelector(selector);
const fields = {
  food: {day:'fday'},
  library: {q:'lq',equipment:'leq',level:'llv',done:'ldone'},
  growth: {q:'q',gym:'gyms'}, journal: {startDate:'jf',endDate:'jt'}, recipes: {q:'rq'}, guide: {q:'gq'},
};
const mobile = matchMedia('(max-width:599px)');
const desktop = matchMedia('(min-width:1024px)');
const params = () => new URLSearchParams(location.hash.split('?')[1]);
const tab = () => document.documentElement.dataset.tab;
const url = p => '#' + tab() + (p.size ? '?' + p : '');
const snapshot = form => JSON.stringify([...form.querySelectorAll('input:not([type=password],[type=file],[type=hidden]),select,textarea')]
  .map(x => x.matches('[type=checkbox],[type=radio]') ? x.checked : x.value));
const workoutSnapshot = root => JSON.stringify([
  snapshot(root), root.querySelector('#fg')?.value,
  [...root.querySelectorAll('[data-wt],[data-pool],[data-arpe],[data-alvl]')].map(x=>x.getAttribute('aria-pressed')),
]);
// В «Сообществе» терять есть что только в начатой публикации: поиск и переключатели не в счёт.
const overlaySnapshot = ov => ov.id==='bdv'?ov.dataset.unsaved||'':ov.id==='ov'?workoutSnapshot(ov):ov.id==='sfv'?(ov.querySelector('#sfcompose').hidden?'':ov.querySelector('#sfbody').value.trim()):snapshot(ov);

const MORE = '<svg class="ico-more" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="5" cy="12" r="1.25"/><circle cx="12" cy="12" r="1.25"/><circle cx="19" cy="12" r="1.25"/></svg>';
export function createShell(app) {
  const head = $('#sectionHead'), sub = $('#subnav');
  // Сжатая шапка ниже полной. Разницу держит отступ, поэтому страница под ней не прыгает при прокрутке.
  // Пока отступ считается, браузер не должен подправлять прокрутку сам: иначе она уезжает на эту разницу.
  // После перехода высота полной шапки другая (у открытой записи она ниже), поэтому отступ меряется заново.
  const setCompact = (on, moved = false) => {
    if (head.classList.contains('compact') === on && !(on && moved)) return;
    const views = [document.documentElement, $('#appView')];
    head.classList.remove('compact');
    const full = head.offsetHeight;
    for (const view of views) view.style.overflowAnchor = 'none';
    head.classList.toggle('compact', on);
    if (on) head.parentElement.style.setProperty('--head-slack', Math.max(0, full - head.offsetHeight) + 'px');
    requestAnimationFrame(() => requestAnimationFrame(() => { for (const view of views) view.style.overflowAnchor = ''; }));
  };
  const subLinks = $('#subw');
  const title = $('#sectionTitle'), leave = $('#leave'), stack = [], initial = new WeakMap();
  let address = '', restoring = false, activeGroup, pendingExit, technique = '', lastY = 0;
  // Сигнал тестового профиля в основном приложении не должен исчезать
  // вместе с переключателем профиля при уходе с экрана настроек.
  const warning = $('#profileTools .ptag');
  if (warning) $('#shellAlerts').prepend(warning);
  const viewport=()=>mobile.matches?$('#appView'):window;
  const position=()=>mobile.matches?$('#appView').scrollTop:window.scrollY;
  const journalSplit=$('#journalSplit'), journalLeft=journalSplit.querySelector('.wkscroll'), journalRight=$('#workoutCard');
  const journalFilter=$('.jfilt');
  const desktopJournal=()=>desktop.matches&&tab()==='journal';
  const calendarJournal=()=>journalSplit.dataset.journalView==='calendar';
  let journalResize=0, journalRestore=null, restoringPanes=0;
  const journalPositions=()=>desktopJournal()&&!journalRestore
    ? {journalLeft:journalLeft.scrollTop,journalRight:journalRight.scrollTop,journalFilterOpen:journalFilter.open}: {};
  function fitJournal() {
    cancelAnimationFrame(journalResize);
    if(!desktopJournal())return;
    journalResize=requestAnimationFrame(()=>{
      const splitTop=journalSplit.getBoundingClientRect().top;
      const top=Math.max(splitTop,head.getBoundingClientRect().bottom,0);
      // Сводка и кнопка показа всех записей остаются в обычном потоке страницы.
      const below=$('#jall').hidden?24:72;
      const live=$('#lvmini').hidden?0:$('#lvmini').offsetHeight;
      // Две строки списка помещаются хотя бы при 128 px. Больший жёсткий
      // минимум обрезает последний элемент у короткого окна с открытым фильтром.
      const h=Math.max(128,Math.floor(innerHeight-top-below-live))+'px';
      if(journalSplit.style.getPropertyValue('--journal-pane-height')!==h)
        journalSplit.style.setProperty('--journal-pane-height',h);
    });
  }
  function locateJournalRow(id) {
    const scope=calendarJournal()?$('#journalCalendarDay'):$('#wk');
    return scope&&[...scope.querySelectorAll('[data-card]')].find(row=>row.dataset.card===id);
  }
  function revealJournalRow(row) {
    // The calendar's day list is in the right column, not the scrollable left.
    if(!row||!journalLeft.contains(row))return;
    const r=row.getBoundingClientRect(), list=journalLeft.getBoundingClientRect();
    if(r.top<list.top||r.bottom>list.bottom)
      journalLeft.scrollTop+=r.top-list.top-Math.max(0,(journalLeft.clientHeight-r.height)/2);
  }
  function restoreJournalPanes() {
    cancelAnimationFrame(restoringPanes);
    if(!desktopJournal()||!journalRestore||(!calendarJournal()&&!journalRight.hidden))return;
    restoringPanes=requestAnimationFrame(()=>{
      const saved=journalRestore;
      if(!saved||saved.address!==location.hash)return;
      const row=saved.workout&&locateJournalRow(saved.workout);
      // Прямая ссылка и история могут отрисоваться раньше загруженных записей.
      if(calendarJournal()){
        if(!$('#journalCalendar:not([hidden]) .journal-calendar') || (saved.workout&&saved.right>0&&journalRight.hidden))return;
      }else if((saved.workout&&!row) || (saved.left>0&&!journalLeft.querySelector('[data-card]')))return;
      journalRestore=null;
      if(saved.left!=null)journalLeft.scrollTop=saved.left;
      else revealJournalRow(row);
      if(saved.right!=null && !journalRight.hidden)journalRight.scrollTop=saved.right;
    });
  }
  history.scrollRestoration = 'manual';
  // Отказ от перехода возвращает текущую запись, не обрезая «Вперёд».
  let step = Number.isInteger(history.state?.shellStep) ? history.state.shellStep : 0;
  let traversal = null, entry = null, closing = null, liveOrigin = null, liveExit = null;
  function replaceEntry(state, next = location.href) {
    const value = {...state,shellStep:step};
    history.replaceState(value,'',next);
    entry = value;
  }
  function pushEntry(state, next = location.href) {
    const value = {...state,shellStep:++step};
    history.pushState(value,'',next);
    entry = value;
  }
  function keepCurrent(destination, action, fallback) {
    const delta = Number.isInteger(destination?.shellStep) ? step-destination.shellStep : 0;
    if(delta) {
      traversal = {step,action,resume:()=>history.go(-delta)};
      history.go(delta);
    } else {
      // Запись могла появиться до загрузки этой версии каркаса.
      pushEntry(entry,address||location.pathname+location.search);
      action(fallback);
    }
  }
  replaceEntry(history.state);

  const more = $('#routeMore'), menu = $('#routeMenu');
  const workoutHead = $('.workout-detail-head'), workoutPanelTitle = $('#workoutDetailTitle'), workoutDate = $('#workoutDetailDate');
  const headingFocus=()=>!workoutHead.hidden ? workoutPanelTitle : title;
  // «Записать тренировку» в «Журнале»: на телефоне и планшете — панель действий над меню вкладок.
  const add=$('#add'), addHome=document.createComment('add'), addBar=document.createElement('div');
  add.after(addHome);
  addBar.className='actbar';
  function placeAdd(t) {
    add.classList.toggle('primary',t==='journal');
    add.classList.toggle('ghost',t!=='journal');
    if(t==='journal'&&!desktop.matches&&!add.hidden){
      if(add.parentElement!==addBar){addBar.append(add);$('#dock').prepend(addBar);}
    }else{
      if(add.parentElement===addBar)addHome.before(add);
      addBar.remove();
    }
  }
  function layout(t,group) {
    activeGroup = group;
    const active = $('[data-grp="'+group+'"]');
    // У «Гида» нет своей вкладки: шапка раздела скрыта стилями guide.css.
    if (desktop.matches && active) active.after(sub);
    else head.append(sub);
    const p = params(), workout = t==='journal'&&p.has('workout')&&!$('#workoutCard').hidden;
    const splitWorkout = workout && desktop.matches && calendarJournal();
    const nested = t==='other'||(workout&&!splitWorkout)||(t==='growth'&&p.has('exercise'));
    head.classList.toggle('nested',nested);
    workoutHead.hidden = !splitWorkout;
    const actionsAnchor = splitWorkout ? $('#workoutDetailActions') : $('.sectionRow');
    if(more.parentElement!==actionsAnchor) actionsAnchor.append(more,menu);
    if(!nested&&!splitWorkout) {
      menu.hidden=true;
      more.setAttribute('aria-expanded','false');
    }
    const activity = t==='other';
    // «Здоровье», «Добавки», «Цикл» на телефоне и планшете: по макету «‹ Профиль» вместо ряда подразделов.
    const profSub = !desktop.matches && ['health','supps','cycle'].includes(t);
    head.classList.toggle('profsub',profSub);
    $('#routeBack').hidden = !nested && !profSub;
    $('#routeBack').textContent = activity ? '×' : workout && desktop.matches && !splitWorkout ? '‹ '+tr('Журнал') : '‹';
    $('#routeBack').setAttribute('aria-label',tr(activity?'Закрыть':workout?'К журналу':'Назад'));
    // Карточка упражнения в «Силовых» на телефоне: по макету «‹ Силовые», название крупно в самой карточке.
    const exercise = nested && t==='growth' && !desktop.matches;
    if (exercise) $('#routeBack').textContent = '‹ '+tr('Силовые');
    head.classList.toggle('exdetail',exercise);
    if (profSub) $('#routeBack').textContent = '‹ '+tr('Профиль');
    more.hidden = activity || (!nested&&!splitWorkout);
    more.innerHTML = MORE;
    if (workout && desktop.matches) more.prepend(tr('Ещё')+' ');
    $('#routeHelp').hidden = $('#routeTheme').hidden = splitWorkout;
    $('#routeCloseWorkout').hidden = !splitWorkout;
    $('#a_save').hidden = !activity || $('#aform').hidden;
    $('#todayMore').hidden=$('#today-date').hidden=$('#sectionSport').hidden=t!=='progress';
    $('#add').hidden = nested || t!=='journal';
    $('#libraryOwn').hidden = nested || t!=='library';
    $('#pvoHead').hidden = nested || t!=='sports';
    $('#mperHead').hidden = nested || t!=='muscles';
    $('#rxHead').hidden = nested || t!=='recovery';
    // «Дневник питания · Desktop»: свой заголовок, день под ним и кнопка справа.
    const diary = !nested && t==='food' && desktop.matches;
    $('#foodSub').hidden = $('#foodAddHead').hidden = !diary;
    const progHead = !nested && t==='program' && desktop.matches;
    $('#progSub').hidden = $('#progAddHead').hidden = !progHead;
    const recipeHead = !nested && t==='recipes' && desktop.matches;
    $('#recipeAddHead').hidden = !recipeHead || !document.querySelector('#frec [data-rnew]');
    placeAdd(t);
    const current = sub.hidden ? null : subLinks.querySelector('[aria-current=page]');
    sub.dataset.group = group;
    const section = active ? active.textContent.trim() : '';
    // У тренировок название подраздела стоит заголовком на всех ширинах (макет «Журнал · iPhone»).
    // По макетам «Программы» и «Упражнения» на телефоне озаглавлены «Тренировки», на компьютере — своим названием без надзаголовка.
    const plain = t==='program' || t==='library';
    const subsection = !nested && t!=='sports' && (desktop.matches||(group==='train'&&!plain)) && current ? tr(current.textContent.trim()) : '';
    const eyebrow = $('#sectionGroup');
    eyebrow.hidden = !subsection || subsection===section || plain || diary || recipeHead || ['health','cycle','supps'].includes(t);
    eyebrow.textContent = eyebrow.hidden ? '' : section;
    title.textContent = nested ? (t==='other' ? workoutFormTitle() : t==='journal' ? (workoutPanelTitle.dataset.named==='true' ? workoutPanelTitle.textContent : [workoutPanelTitle.textContent,workoutDate.textContent].filter(Boolean).join(' · ')) :
      $('#list [aria-current=true] .nm')?.textContent || tr('Упражнение')) : diary ? tr('Дневник питания') : profSub ? (t==='supps' ? tr('Добавки') : tr(current.textContent.trim())) : subsection || section;
    sub.classList.toggle('ds',desktop.matches);
    if (current && !desktop.matches && !['profile','progress'].includes(group)) subLinks.scrollLeft = Math.max(0,current.offsetLeft-16);
  }
  for (const mq of [mobile,desktop]) mq.addEventListener('change',()=>{
    if(!desktop.matches)journalRestore=null;
    if(tab()==='journal')journalCard();
    layout(tab(),activeGroup);
    fitJournal();
  });
  function remember() {
    if (!stack.length && address===location.hash)
      replaceEntry({...history.state,y:position(),...journalPositions()});
  }
  function filters() {
    if (restoring || (stack.length&&!splitCard()) || !fields[tab()]) return;
    const p = params();
    function set(k,v) { if (v) p.set(k,v); else p.delete(k); }
    for (const [key,id] of Object.entries(fields[tab()])) {
      const v = $('#'+id).value;
      set(key,id==='gyms'&&v==='Все'?'':v);
    }
    if (tab()==='journal') for(const [k,v] of Object.entries(app.filters())) set(k,v);
    if(tab()==='food') set('days',$('#fperb [aria-pressed=true]')?.dataset.fp);
    if (tab()==='recipes') for(const [k,v] of Object.entries(recipeFilters())) set(k,v);
    if (tab()==='growth') for(const [k,v] of Object.entries(app.period())) set(k,v);
    if (tab()==='library') for(const [k,v] of Object.entries(libraryFilters())) set(k,v);
    address = url(p);
    replaceEntry({...history.state,y:position(),...journalPositions()},address);
  }
  function calendar(changes) {
    if(tab()!=='journal'||restoring||stack.length)return;
    filters();
    const p=params();
    for(const key of ['view','month','day','workout']){
      if(!(key in changes))continue;
      const value=changes[key];
      if(value)p.set(key,value);else p.delete(key);
    }
    const next=url(p);
    if(next===address)return;
    journalRestore=null;
    address=next;
    replaceEntry({...history.state,y:position(),...journalPositions()},next);
    app.render();
  }
  function detail(key,value) {
    filters();
    remember();
    const p = params();
    const journalListAddress=key==='workout'&&!p.has('workout')?url(p):null;
    if(key==='workout') replaceEntry({...history.state,opener:value});
    p.set(key,value);
    address = url(p);
    const panes=key==='workout'&&desktopJournal()?{journalLeft:journalLeft.scrollTop,journalRight:0,journalFilterOpen:journalFilter.open}:{};
    pushEntry({child:true,journalListAddress,y:key==='workout'&&desktop.matches&&calendarJournal() ? position() : 0,...panes},address);
    layout(tab(),activeGroup);
  }
  function journalCard() {
    const target=$('#workoutCard'), id=tab()==='journal'&&params().get('workout');
    const selected=id&&app.journalEntry(id), body=$('#workoutDetailBody');
    for(const row of document.querySelectorAll('#wk [data-card],#journalCalendarDay [data-card]'))
      row.setAttribute('aria-expanded',String(Boolean(selected&&row.dataset.card===id)));
    const changed=target.hidden!==!selected;
    target.hidden=!selected;
    const html=selected?selected.body():'', wide=Boolean(selected); // команды карточки на всех ширинах в одном меню шапки
    if(body._journalHTML!==html || body._journalWide!==wide) {
      if(desktopJournal()&&target.dataset.workout!==id)target.scrollTop=0;
      target.dataset.workout=selected?id:'';
      for(const action of menu.querySelectorAll('[data-journal-action]'))action.remove();
      body.innerHTML=html;
      body._journalHTML=html;
      body._journalWide=wide;
      if(wide) {
        // Переносим те же узлы и data-* обработчики, а не заводим второе меню
        // с копиями команд. «Изменить» и «Повторить» остаются видимыми в самой карточке.
        for(const action of body.querySelectorAll('[data-share],[data-tpl],[data-del],[data-adel]')) {
          action.dataset.journalAction='';
          action.setAttribute('role','menuitem');
          action.tabIndex=-1;
          if(action.matches('[data-del],[data-adel]'))action.addEventListener('click',event=>{
            if(window.confirm(tr('Удалить')+' «'+workoutPanelTitle.textContent+'»?'))return;
            event.preventDefault();
            event.stopPropagation();
            more.click();
          });
          $('#routeCloseWorkout').before(action);
        }
        const extra=body.querySelector('.xmore');
        if(extra&&!extra.querySelector('.morel button'))extra.remove();
        const actions=body.querySelector('.work-detail > .acts');
        if(actions&&!actions.childElementCount)actions.remove();
      }
    }
    if(selected) {
      workoutPanelTitle.textContent=selected.title;
      workoutPanelTitle.dataset.named=String(selected.named);
      workoutDate.textContent=selected.date;
    }
    if((changed||selected)&&activeGroup&&tab()==='journal')layout('journal',activeGroup);
    if(desktopJournal()) {
      fitJournal();
      restoreJournalPanes();
    }
  }
  function closeJournalCard() {
    const p=params(), opener=p.get('workout');
    if(tab()!=='journal'||!opener)return;
    p.delete('workout');
    if(history.state?.journalListAddress===url(p)) {
      back();
      return;
    }
    // «Закрыть» убирает карточку, сохраняя текущие фильтры и режим списка.
    // Предыдущая запись истории может быть другой тренировкой или другим фильтром.
    replaceEntry({y:calendarJournal()?position():0,...journalPositions(),opener},url(p));
    route();
  }
  function back() {
    const p = params();
    if (!p.has('workout')&&!p.has('exercise')&&tab()!=='other') return false;
    if (history.state?.child || (tab()==='other'&&history.state?.from)) history.back();
    else {
      p.delete('workout'); p.delete('exercise');
      replaceEntry({},tab()==='other'?'#journal':url(p));
      route();
    }
    return true;
  }
  function route(first=false) {
    const prev = address;
    if(prev.split('?')[0]==='#other' && location.hash.split('?')[0]!=='#other') {
      $('#aform').dispatchEvent(new Event('strebivo:discard'));
      edited.delete($('#aform'));
    }
    const y = history.state?.y || 0;
    address=location.hash;
    if(!first&&!Number.isInteger(history.state?.shellStep)){step++;replaceEntry({from:prev||'#progress'});}
    else if(Number.isInteger(history.state?.shellStep)){step=history.state.shellStep;entry=history.state;}
    restoring=true;
    app.showTab();
    const t=tab(), p=params();
    journalRestore=desktopJournal()?{
      address,left:history.state?.journalLeft,right:history.state?.journalRight,workout:p.get('workout'),
    }:null;
    for (const [key,id] of Object.entries(fields[t]||{})) {
      const el=$('#'+id);
      const v=p.get(key)||'';
      if (el.tagName==='SELECT' && ![...el.options].some(o=>o.value===v)) el.selectedIndex=0;
      else el.value=v;
    }
    if(t==='library') restoreLibrary(p);
    if(t==='journal') {
      app.journal(p.get('sport')||'all',p.has('all')||(p.get('view')!=='calendar'&&p.has('workout')));
      journalFilter.open=(desktopJournal()?history.state?.journalFilterOpen:null)??(p.has('startDate')||p.has('endDate'));
    }
    if(t==='growth') {
      app.growth(p.get('exercise'),p.get('gym'));
      app.setPeriod(p);
    }
    if(t==='recipes') restoreRecipes(p);
    if(t==='food'){
      if($('#fday').value) $('#fday').dispatchEvent(new Event('change'));
      if(['7','30'].includes(p.get('days'))) $('#fperb [data-fp="'+p.get('days')+'"]').click();
    }
    if(fields[t]) app.render();
    else journalCard();
    // Адрес карточки сохраняем: журнал может ещё загружаться. До появления
    // найденной карточки layout показывает обычный заголовок списка.
    layout(t,activeGroup);
    restoring=false;
    if (t==='library' && p.get('exercise') && !$('#tqv').classList.contains('on')) showTechnique(p.get('exercise'));
    if (t==='recipes'&&p.get('recipe')&&!$('#rdv').classList.contains('on')) openRecipe(p.get('recipe'));
    if (t==='body'&&p.get('form')==='measure'&&!$('#bv').classList.contains('on')) app.openB(null);
    if (t==='food'&&p.get('form')==='food'&&!$('#fdv').classList.contains('on')) app.openFD(null);
    if (t==='profile'&&p.has('sync')&&!$('#sv').classList.contains('on')) $('#st').click();
    if (p.get('form')==='workout'&&!$('#ov').classList.contains('on')) app.openEd(null);
    requestAnimationFrame(()=>{
      if (stack.length) return;
      if (!first || y) setCompact(y>60, true);
      if (!first) {
        const returning=t==='journal'&&!p.has('workout')&&prev.startsWith('#journal?')&&new URLSearchParams(prev.split('?')[1]).has('workout');
        const row=returning&&locateJournalRow(history.state?.opener);
        const opener=row&&!row.disabled&&row.getClientRects().length?row:null;
        const selectedDay=returning&&calendarJournal()&&$('#journalCalendar [aria-pressed=true]');
        const activityKey=t==='journal'&&prev.split('?')[0]==='#other'&&p.get('workout')?.startsWith('activity:')?p.get('workout').slice(9):'';
        const activityAction=activityKey&&[...journalRight.querySelectorAll('[data-aed]')]
          .find(el=>el.dataset.aed===activityKey);
        const activityOpener=activityAction&&(activityAction.closest('#routeMenu')?more:activityAction);
        (opener || activityOpener || selectedDay || headingFocus()).focus({preventScroll:true});
      }
      if(t==='food'&&p.get('view')==='water'){
        const water=$('#fwater');water.focus({preventScroll:true});water.scrollIntoView({block:'center',behavior:'instant'});
      }
      else if (t==='growth' && p.has('exercise') && innerWidth<900) $('#detail').scrollIntoView({block:'start'});
      else if (!first || y) viewport().scrollTo({top:y,behavior:'instant'});
      if (t==='growth' && prev.includes('exercise=')&&!p.has('exercise'))
        $('#list [aria-current=true]')?.focus({preventScroll:true});
    });
  }
  function splitCard(){
    return desktop.matches && tab()==='library' && stack.at(-1)?.id==='tqv';
  }
  desktop.addEventListener('change',()=>{
    if(stack.at(-1)?.id==='tqv') app.trap(stack.at(-1));
  });
  function refreshCard(ov){
    if(ov.id!=='tqv'||tab()!=='library'||!technique)return;
    const p=params();
    p.set('exercise',technique);
    address=url(p);
    replaceEntry(history.state,address);
  }
  function showTechnique(name) {
    technique=name.slice(0,180);
    app.openTQ(technique);
  }
  function open(ov) {
    remember();
    if(ov.id==='lv') {
      liveOrigin=stack.length ? null : {step,address};
      if(liveOrigin&&tab()==='journal'&&!params().has('workout')&&position()>0) {
        const view=viewport(), alerts=$('#shellAlerts').getBoundingClientRect();
        if(alerts.bottom<=(view===window?0:view.getBoundingClientRect().top))
          liveOrigin.journalScroll={view,width:innerWidth,y:position(),alertsHeight:alerts.height};
      }
    }
    stack.push(ov);
    // Активная тренировка сама сохраняет черновик. Её сворачивание ничего не отменяет.
    // В окне «Аккаунт» нечего терять, а вопрос «Покинуть сайт?» отменял перезагрузку после переноса.
    if (ov.id!=='lv'&&ov.id!=='acv'&&ov.querySelector('form:not([role=search])')) initial.set(ov,overlaySnapshot(ov));
    const p=params();
    if(ov.id==='tqv'&&tab()==='library'&&technique) p.set('exercise',technique);
    if(ov.id==='sv'&&tab()==='profile') p.set('sync','1');
    if(ov.id==='rdv'&&ov.dataset.recipe) p.set('recipe',ov.dataset.recipe);
    if(ov.id==='bv'&&tab()==='body'&&$('#bvt').textContent===tr('Новый замер')) p.set('form','measure');
    if(ov.id==='fdv'&&tab()==='food'&&$('#fd_del').hidden) p.set('form','food');
    if(ov.id==='ov'&&ov.dataset.mode==='create') p.set('form','workout');
    const next=p.size?url(p):location.hash;
    const direct=next===location.hash && (p.has('exercise')&&ov.id==='tqv'||p.has('sync')&&ov.id==='sv'||p.has('recipe')&&ov.id==='rdv'||p.has('form')&&['ov','bv','fdv'].includes(ov.id));
    const state={ov:ov.id,y:position(),...journalPositions()};
    // Внутренний переход по ссылке на форму уже создал запись. При возврате
    // нужен экран, откуда перешли; искусственный родитель нужен только внешней ссылке.
    if(direct&&(history.state?.ov===ov.id||(stack.length===1&&history.state?.from))) replaceEntry(state,next);
    else {
      if(direct) {
        const parent=new URLSearchParams(p);
        parent.delete(({rdv:'recipe',tqv:'exercise',sv:'sync'})[ov.id]||'form');
        replaceEntry({y:position()},url(parent));
      }
      pushEntry(state,next);
    }
    address=next;
  }
  function finishLiveRoute(){
    const origin=liveOrigin, [live,end]=stack;
    // Only consume entries this shell actually pushed for this workout.
    if(traversal||!origin||stack.length!==2||live.id!=='lv'||end.id!=='lvend'||
      history.state?.ov!=='lvend'||history.state.shellStep!==origin.step+2||
      step!==origin.step+2||location.hash!==origin.address)return false;
    app.closeOv(end,true,true);
    app.closeOv(live,true,true);
    traversal={step:origin.step,action:()=>{
      step=origin.step;
      address=location.hash;
      const p=params();
      // Preserve the same journal and its filters; don't add a duplicate entry.
      if(tab()==='journal'&&!p.has('workout')){
        const scroll=origin.journalScroll;
        // Applying the saved workout can show an alert before this route is
        // restored. Restore the same visual offset once, not its stale raw y.
        if(scroll&&history.state?.y===scroll.y&&viewport()===scroll.view&&innerWidth===scroll.width) {
          const shift=$('#shellAlerts').getBoundingClientRect().height-scroll.alertsHeight;
          if(shift) replaceEntry({...history.state,y:Math.max(0,scroll.y+shift)});
        }
        route();
        return;
      }
      pushEntry({from:address||'#progress'},'#journal');
      route();
    }};
    history.go(-2);
    return true;
  }
  function closed(ov,fromBack) {
    if(ov.id==='lv')liveOrigin=null;
    initial.delete(ov);
    const index=stack.lastIndexOf(ov);
    if(index>=0) stack.splice(index,1);
    if (ov.id==='tqv') technique='';
    if(fromBack||history.state?.ov!==ov.id) return;
    const p=params();
    if(ov.id==='tqv'&&tab()==='library') p.delete('exercise');
    if(ov.id==='sv') p.delete('sync');
    if(ov.id==='rdv') p.delete('recipe');
    if(['ov','fdv','bv'].includes(ov.id)) p.delete('form');
    address=p.size||location.hash?url(p):'';
    replaceEntry({y:position(),ov:stack.at(-1)?.id},address||location.pathname+location.search);
  }
  function dirty(ov) {return initial.has(ov)&&initial.get(ov)!==overlaySnapshot(ov)}
  function confirmExit(action) {
    if(leave.open) return;
    pendingExit=action;
    $('#leaveText').textContent=tr(stack.at(-1)?.id==='ov'?'Изменения в тренировке не сохранятся.':'Изменения не сохранятся.');
    leave.returnValue='stay';
    leave.showModal();
  }
  $('#leaveClose').onclick=()=>leave.close('stay');
  leave.addEventListener('close',()=>{
    // Событие приходит с задержкой. Если окно уже открыли снова, оно относится к прошлому показу и не должно стирать новый выход.
    if(leave.open) return;
    if(leave.returnValue==='leave') pendingExit?.();
    pendingExit=null;
  });
  function dismiss(ov, committed=false) {
    if(!committed && isFormSaving(ov.querySelector('form'))) return;
    const finish=()=>{
      initial.delete(ov);
      if(history.state?.ov===ov.id && !(ov.id==='tqv'&&tab()!=='library')) {
        if(closing===ov) return;
        closing=ov;
        if(ov.id==='lv')liveExit={address:location.hash,step,next:null,repairing:false};
        history.back();
      } else app.closeOv(ov);
    };
    if(!committed&&dirty(ov)) confirmExit(()=>{if(ov.id==='ov') app.clearDraft();finish()});
    else finish();
  }
  function dismissTransient() {
    if(dismissExerciseActions())return true;
    if(!$('#routeMenu').hidden){$('#routeMore').click();return true;}
    const popover=$('#mnp:popover-open');
    if(popover){popover.hidePopover();$('#mnb').focus();return true;}
    const disclosure=$('details:is(.xmore,.lvset)[open]');
    if(disclosure){disclosure.open=false;disclosure.querySelector('summary').focus();return true;}
    return false;
  }
  function status({text,pending,local,bad,demo,connected}) {
    const state=demo?'demo':pending?'pending':bad?'error':text.endsWith('…')?'busy':connected?'synced':'local';
    const indicator=$('#st'), view=viewport();
    let anchor=null;
    // These two status surfaces are in flow. Preserve the visible content only
    // when the surface that can resize is already above the active scrollport.
    if(position()>0&&indicator.dataset.sync!==state) {
      const top=view===window?0:view.getBoundingClientRect().top;
      if($('#shellAlerts').getBoundingClientRect().bottom<=top) {
        anchor=tab()==='profile'&&$('#syncPanel').getBoundingClientRect().bottom<=top
          ? $('#pf_body') : $('#main');
        // On narrow screens #pf_body is display:contents and has no box to measure.
        if(!anchor.getClientRects().length) anchor=$('#pf_body .pfcard')||$('#main');
      }
    }
    const before=anchor?.getBoundingClientRect().top;
    indicator.dataset.sync=state;
    const note=local&&!demo ? tr('Сохранено на устройстве') : text;
    $('#syncStatus').dataset.state=state;
    $('#syncStatus').textContent=(pending&&!demo?tr('Ожидает отправки')+' · ':state==='synced'?tr('Синхронизировано')+' · ':'')+note;
    if(anchor) {
      // Read after layout; engines which already anchor the content report no shift.
      const moved=anchor.getBoundingClientRect().top-before;
      if(moved) view.scrollTo({top:position()+moved,behavior:'instant'});
      // Back can run before the browser dispatches the resulting scroll event.
      if(!restoring)remember();
    }
  }
  // Встроенные формы живут внутри раздела. Снимок остаётся только в памяти страницы.
  const edited=new Map();
  const pageSnapshot = form => form.id==='aform'?workoutSnapshot(form):snapshot(form);
  function dirtyPage(){
    for(const [form,before] of edited) {
      if(!form.isConnected) edited.delete(form);
      else if(pageSnapshot(form)===before) {
        if(form.id!=='aform')edited.delete(form);
      } else if(form.closest('section[id^=tab-]')?.id==='tab-'+tab()) return true;
    }
    return false;
  }
  function discardPage(){
    for(const [form,before] of edited){
      if(!form.isConnected)continue;
      if(form.id==='aform'){form.dispatchEvent(new Event('strebivo:discard'));continue}
      const values=JSON.parse(before);
      form.querySelectorAll('input:not([type=password],[type=file],[type=hidden]),select,textarea').forEach((field,i)=>{
        if(i>=values.length)return;
        if(typeof values[i]==='boolean')field.checked=values[i];else field.value=values[i];
      });
    }
    edited.clear();
  }
  function start() {
    document.addEventListener('focusin',event=>{
      const form=event.target.closest('main form:not([role=search],#hl_form,#cy_set)');
      if(form&&!edited.has(form))edited.set(form,pageSnapshot(form));
    });
    document.addEventListener('strebivo:baseline',e=>{
      if(e.target.id==='aform')edited.set(e.target,pageSnapshot(e.target));
    });
    document.addEventListener('submit',e=>{
      if(e.target.id!=='aform'&&edited.has(e.target)&&!e.target.querySelector('[aria-invalid=true],#s_err:not(:empty),#a_err:not(:empty)')) edited.delete(e.target);
    });
    document.addEventListener('reset',e=>edited.delete(e.target));
    edited.set($('#aform'),pageSnapshot($('#aform')));
    mountControls($('.sectionRow'));
    mountControls(workoutHead);
    route(true);
    $('.skip').addEventListener('click',e=>{e.preventDefault();$('#main').focus();$('#main').scrollIntoView({block:'start'})});
    $('#routeBack').onclick=()=>{
      if(tab()==='other' && isFormSaving($('#aform')))return;
      if(dirtyPage())confirmExit(()=>{discardPage();back()});
      else if(tab()==='journal' && params().has('workout')) closeJournalCard();
      else if(head.classList.contains('profsub')) location.hash='#profile';
      else back();
    };
    // После обработчика меню фокус уже на видимой кнопке «⋯».
    $('#routeMenu').addEventListener('click',e=>{
      if(e.target.closest('#routeHelp')) location.hash='guide';
      if(e.target.closest('#routeTheme')) $('#thm').click();
      if(e.target.closest('#routeCloseWorkout')) closeJournalCard();
    });
    $('#syncSettings').onclick=()=>$('#st').click();
    const scroll=()=>{
      setCompact(position()>60);
      if(Math.abs(position()-lastY)>1){lastY=position();remember()}
    };
    addEventListener('scroll',scroll,{passive:true});
    addEventListener('scroll',fitJournal,{passive:true});
    addEventListener('resize',fitJournal,{passive:true});
    for(const pane of [journalLeft,journalRight]) {
      pane.addEventListener('scroll',remember,{passive:true});
      // Если ждём карточку по прямой ссылке, ручная прокрутка важнее автопозиции.
      for(const type of ['wheel','pointerdown','keydown'])pane.addEventListener(type,()=>{journalRestore=null},{passive:true});
    }
    journalFilter.addEventListener('toggle',()=>{if(desktopJournal())remember()});
    const journalObserver=new ResizeObserver(fitJournal);
    for(const part of [head,journalSplit,$('#jall'),journalFilter,$('#jsumout'),$('#lvmini')])journalObserver.observe(part);
    $('#appView').addEventListener('scroll',scroll,{passive:true});
    addEventListener('popstate',e=>{
      if(traversal) {
        if(e.state?.shellStep!==traversal.step) return;
        const {action,resume}=traversal;
        traversal=null;
        entry=e.state;
        action(resume);
        return;
      }
      if(liveExit) {
        const destination=e.state?.shellStep;
        if(!liveExit.next && closing?.id==='lv' && !Number.isInteger(destination) &&
          location.hash!==liveExit.address && !location.hash.includes('?')) {
          // A new direct section link beat the Back queued by minimizing Live.
          // Render it normally; if the delayed Back follows, keep the newer link.
          liveExit.next=location.href;
        } else if(liveExit.next && destination===liveExit.step && e.state?.ov==='lv' && location.hash===liveExit.address) {
          // Remove the consumed overlay entry, not just its visible dialog.
          liveExit.repairing=true;
          history.back();
          return;
        } else if(liveExit.next && destination===liveExit.step-1 && location.hash===liveExit.address) {
          const {next,address:from}=liveExit;
          liveExit=null;
          step=destination;
          pushEntry({from},next);
          route();
          return;
        } else liveExit=null;
      }
      const ov=stack.at(-1), field=document.activeElement;
      // Подтверждённое закрытие по кнопке не является новым системным «Назад».
      const explicit=closing && closing===ov;
      closing=null;
      if(!explicit && (isFormSaving(ov?.querySelector('form')) ||
        (!ov && tab()==='other' && isFormSaving($('#aform'))))) {
        keepCurrent(e.state,()=>{});
        return;
      }
      // Н8: верхний слой, затем клавиатура, затем предыдущий экран.
      if(!explicit&&leave.open) {
        keepCurrent(e.state,()=>leave.close('stay'));
        return;
      }
      if(!explicit&&(!$('#routeMenu').hidden||$('#mnp:popover-open,#exerciseDetailActions:popover-open,details:is(.xmore,.lvset)[open]'))) {
        keepCurrent(e.state,dismissTransient);
        return;
      }
      if(!explicit&&document.documentElement.classList.contains('kbopen')&&field.matches('input,textarea')){
        keepCurrent(e.state,()=>field.blur());
        return;
      }
      if(!explicit&&ov&&dirty(ov)) {
        keepCurrent(e.state,resume=>confirmExit(()=>{
          if(ov.id==='ov') app.clearDraft();
          initial.delete(ov);
          (resume||(()=>history.back()))();
        }));
        return;
      }
      if(!ov&&address!==location.hash&&dirtyPage()) {
        const to=location.hash;
        keepCurrent(e.state,resume=>confirmExit(()=>{
          discardPage();
          if(resume) resume();
          else location.hash=to;
        }));
        return;
      }
      if(Number.isInteger(e.state?.shellStep)){step=e.state.shellStep;entry=e.state;}
      if(ov) {
        app.closeOv(ov,true);
        if((address.split('?')[0]||'#progress')!==(location.hash.split('?')[0]||'#progress'))route();
        else {
          address=location.hash;
          // On desktop the filters remain editable while the exercise card is open.
          // Return to those actual controls, not to the stale URL captured at opening.
          if(ov.id==='tqv'&&tab()==='library'&&!params().has('exercise')) filters();
        }
        return;
      }
      if(address!==location.hash) route();
    });
    addEventListener('hashchange',()=>{if(!traversal&&!liveExit?.repairing&&address!==location.hash) route()});
    addEventListener('beforeunload',e=>{
      if(stack.some(dirty)||dirtyPage()){e.preventDefault();e.returnValue=true}
    });
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&!e.defaultPrevented&&!e.isComposing&&!e.repeat&&splitCard()){
        e.preventDefault();
        if(!dismissTransient())dismiss(stack.at(-1));
        return;
      }
      if(e.key==='Escape'&&!e.defaultPrevented&&!e.isComposing&&!e.repeat&&
        !stack.length&&!leave.open&&!$('details.xmore[open],:popover-open')&&
        tab()==='journal'&&!$('#workoutCard').hidden){
        e.preventDefault();
        $('#routeBack').click();
        return;
      }
      if(e.key==='Escape'&&!e.defaultPrevented&&!e.isComposing&&!e.repeat&&
         !stack.length&&!leave.open&&tab()==='other') {
        e.preventDefault();
        const focused=document.activeElement;
        if(document.documentElement.classList.contains('kbopen')&&focused.matches('input,textarea'))focused.blur();
        else $('#routeBack').click();
        return;
      }
      if(e.defaultPrevented||e.isComposing||e.key!=='Enter'||!e.target.matches('input:not([type=checkbox],[type=radio],[type=button],[type=submit],[type=file])'))return;
      const form=e.target.closest('form:not([role=search])');
      if(!form||form.closest('#lv')||e.target.list||e.target.matches('[aria-expanded=true]'))return;
      e.preventDefault();
      const fields=[...form.querySelectorAll('input:enabled:not([type=hidden],[type=checkbox],[type=radio],[type=file],[type=submit])')].filter(el=>el.getClientRects().length);
      const next=fields[fields.indexOf(e.target)+1];
      if(next) next.focus(); else e.target.blur();
    });
    for(const type of ['input','change']) document.addEventListener(type,e=>{
      if(Object.values(fields[tab()]||{}).includes(e.target.id)||e.target.matches('#gp_f,#gp_t,#gonly,#jsport')) filters();
    });
    document.addEventListener('click',e=>{
      if(e.target.closest('#lreset,[data-lm],[data-bm],[data-lsp],[data-lmore],#jr,#jall,#jweek,[data-jsp],[data-gp],[data-pmore],[data-pm],[data-pfit],[data-ptag],[data-ptime],[data-pno],#fprev,#fnext,#ftoday,[data-fp]')) filters();
      const card=e.target.closest('#wk [data-card],#journalCalendarDay [data-card]');
      if(card){
        if(params().get('workout')!==card.dataset.card)detail('workout',card.dataset.card);
        journalCard();
        headingFocus().focus({preventScroll:true});
        if(!desktop.matches||!calendarJournal())viewport().scrollTo({top:0,behavior:'instant'});
        return;
      }
      const a=e.target.closest('a[href^="#"]');
      if(!a || e.defaultPrevented || e.metaKey||e.ctrlKey||e.shiftKey||e.altKey) return;
      if(e.button===0&&tab()==='library'&&stack.at(-1)?.id==='tqv'&&a.matches('#tqv #ux19-panel-diary a[data-ux19-out]')&&
        /^#(?:journal\?workout=|growth\?exercise=)/.test(a.hash)){
        // The browser pushes the linked view; retaining this card entry lets Back actually reopen it.
        app.closeOv(stack.at(-1),true,true);
        return;
      }
      if(splitCard()){
        if(a.dataset.grp===activeGroup||a.hash==='#library') {
          e.preventDefault();dismiss(stack.at(-1));return;
        }
        app.closeOv(stack.at(-1),false,true);
      }
      if(dirtyPage()&&a.hash!=='#'+tab()){
        e.preventDefault();
        confirmExit(()=>{discardPage();location.hash=a.hash});
        return;
      }
      remember();
      if(a.dataset.grp===activeGroup || a.closest('#subw') && a.hash==='#'+tab()) {
        e.preventDefault();
        if(!back()) {
          if(desktopJournal()&&calendarJournal())journalLeft.scrollTo({top:0,behavior:'instant'});
          else {viewport().scrollTo({top:0,behavior:'instant'});window.scrollTo({top:0,behavior:'instant'});}
        }
      }
    });
  }
  return {layout,detail,calendar,back,open,refreshCard,closed,dismiss,finishLiveRoute,status,start,journalCard,dismissTransient,topOverlay:()=>stack.at(-1),technique:showTechnique};
}
