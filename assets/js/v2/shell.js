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
  growth: {q:'q',gym:'gyms'}, journal: {startDate:'jf',endDate:'jt'}, recipes: {q:'rq'},
};
const mobile = matchMedia('(max-width:599px)');
const desktop = matchMedia('(min-width:1024px)');
const params = () => new URLSearchParams(location.hash.split('?')[1]);
const tab = () => document.documentElement.dataset.tab;
const url = p => '#' + tab() + (p.size ? '?' + p : '');
const snapshot = form => JSON.stringify([...form.querySelectorAll('input:not([type=password],[type=file],[type=hidden]),select,textarea')]
  .map(x => x.matches('[type=checkbox],[type=radio]') ? x.checked : x.value));

export function createShell(app) {
  const profile = $('[data-grp=profile]'), head = $('#sectionHead'), sub = $('#subnav');
  const title = $('#sectionTitle'), leave = $('#leave'), stack = [], initial = new WeakMap();
  let address = '', restoring = false, activeGroup, pendingExit, technique = '', lastY = 0;
  const viewport=()=>mobile.matches?$('#appView'):window;
  const position=()=>mobile.matches?$('#appView').scrollTop:window.scrollY;
  history.scrollRestoration = 'manual';
  // Отказ от перехода возвращает текущую запись, не обрезая «Вперёд».
  let step = Number.isInteger(history.state?.shellStep) ? history.state.shellStep : 0;
  let traversal = null, entry = null, closing = null;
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

  function layout(t,group) {
    activeGroup = group;
    const active = $('[data-grp="'+group+'"]');
    if (mobile.matches) $('#mnb').before(profile);
    else $('#sfoot').before(profile);
    if (desktop.matches) active.after(sub);
    else head.append(sub);
    const p = params(), nested = t==='other'||(t==='journal'&&p.has('workout')&&!$('#workoutCard').hidden)||(t==='growth'&&p.has('exercise'));
    head.classList.toggle('nested',nested);
    if(!nested) {
      $('#routeMenu').hidden=true;
      $('#routeMore').setAttribute('aria-expanded','false');
    }
    $('#routeBack').hidden = $('#routeMore').hidden = !nested;
    $('#todayMore').hidden=$('#today-date').hidden=t!=='progress';
    title.textContent = nested ? (t==='other' ? tr('Новая тренировка') : t==='journal' ? tr('Тренировка') :
      $('#list [aria-current=true] .nm')?.textContent || tr('Упражнение')) : active.textContent.trim();
    sub.classList.toggle('ds',desktop.matches);
    const current = $('#subw [aria-current=page]');
    if (current && !desktop.matches) $('#subw').scrollLeft = Math.max(0,current.offsetLeft-16);
  }
  for (const mq of [mobile,desktop]) mq.addEventListener('change',()=>layout(tab(),activeGroup));
  function remember() {
    if (!stack.length && address===location.hash)
      replaceEntry({...history.state,y:position()});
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
    replaceEntry({...history.state,y:position()},address);
  }
  function detail(key,value) {
    filters();
    remember();
    const p = params();
    if(key==='workout') replaceEntry({...history.state,opener:value});
    p.set(key,value);
    address = url(p);
    pushEntry({child:true,y:0},address);
    layout(tab(),activeGroup);
  }
  function journalCard() {
    const target = $('#workoutCard');
    const id = tab()==='journal' && params().get('workout');
    const cards = [...document.querySelectorAll('#wk article[data-id]')];
    const card = cards.find(el=>el.dataset.id===id);
    for (const el of cards) {
      if (el.querySelector('[data-card]')) continue;
      const btn = document.createElement('button');
      btn.type='button';
      btn.className='ghost sm';
      btn.dataset.card=el.dataset.id;
      btn.textContent=tr('Открыть тренировку');
      el.append(btn);
    }
    const changed=target.hidden!==!card;
    target.hidden = !card;
    target.replaceChildren();
    if (card) {
      const copy = card.cloneNode(true);
      copy.querySelector('[data-card]').remove();
      copy.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
      target.append(copy);
    }
    if(changed&&activeGroup&&tab()==='journal') layout('journal',activeGroup);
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
    const y = history.state?.y || 0;
    address=location.hash;
    if(!first&&!Number.isInteger(history.state?.shellStep)){step++;replaceEntry({from:prev||'#progress'});}
    else if(Number.isInteger(history.state?.shellStep)){step=history.state.shellStep;entry=history.state;}
    restoring=true;
    app.showTab();
    const t=tab(), p=params();
    for (const [key,id] of Object.entries(fields[t]||{})) {
      const el=$('#'+id);
      const v=p.get(key)||'';
      if (el.tagName==='SELECT' && ![...el.options].some(o=>o.value===v)) el.selectedIndex=0;
      else el.value=v;
    }
    if(t==='library') restoreLibrary(p);
    if(t==='journal') {
      app.journal(p.get('sport')||'all',p.has('all')||p.has('workout'));
      $('.jfilt').open=p.has('startDate')||p.has('endDate');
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
      if (!first || y) head.classList.toggle('compact',y>60);
      if (!first) {
        const returning=t==='journal'&&!p.has('workout')&&prev.startsWith('#journal?')&&new URLSearchParams(prev.split('?')[1]).has('workout');
        const opener=returning && [...document.querySelectorAll('#wk [data-card]')].find(el=>
          el.dataset.card===history.state?.opener && !el.disabled && el.getClientRects().length);
        (opener || title).focus({preventScroll:true});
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
    if(ov.id!=='tqv'||!splitCard())return;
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
    stack.push(ov);
    // Активная тренировка сама сохраняет черновик. Её сворачивание ничего не отменяет.
    if (ov.id!=='lv'&&ov.querySelector('form:not([role=search])')) initial.set(ov,snapshot(ov));
    const p=params();
    if(ov.id==='tqv'&&tab()==='library'&&technique) p.set('exercise',technique);
    if(ov.id==='sv'&&tab()==='profile') p.set('sync','1');
    if(ov.id==='rdv'&&ov.dataset.recipe) p.set('recipe',ov.dataset.recipe);
    if(ov.id==='bv'&&tab()==='body'&&$('#bvt').textContent===tr('Новый замер')) p.set('form','measure');
    if(ov.id==='fdv'&&tab()==='food'&&$('#fd_del').hidden) p.set('form','food');
    if(ov.id==='ov'&&$('#dt').textContent===tr('Новая тренировка')) p.set('form','workout');
    const next=p.size?url(p):location.hash;
    const direct=next===location.hash && (p.has('exercise')&&ov.id==='tqv'||p.has('sync')&&ov.id==='sv'||p.has('recipe')&&ov.id==='rdv'||p.has('form')&&['ov','bv','fdv'].includes(ov.id));
    const state={ov:ov.id,y:position()};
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
  function closed(ov,fromBack) {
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
  function dirty(ov) {return initial.has(ov)&&initial.get(ov)!==snapshot(ov)}
  function confirmExit(action) {
    if(leave.open) return;
    pendingExit=action;
    leave.returnValue='stay';
    leave.showModal();
  }
  leave.addEventListener('close',()=>{
    if(leave.returnValue==='leave') pendingExit?.();
    pendingExit=null;
  });
  function dismiss(ov, committed=false) {
    const finish=()=>{
      initial.delete(ov);
      if(history.state?.ov===ov.id && !(ov.id==='tqv'&&tab()!=='library')) {
        if(closing===ov) return;
        closing=ov;
        history.back();
      } else app.closeOv(ov);
    };
    if(!committed&&dirty(ov)) confirmExit(()=>{if(ov.id==='ov') app.clearDraft();finish()});
    else finish();
  }
  function dismissTransient() {
    if(!$('#routeMenu').hidden){$('#routeMore').click();return true;}
    const popover=$('#mnp:popover-open');
    if(popover){popover.hidePopover();$('#mnb').focus();return true;}
    const disclosure=$('details:is(.xmore,.lvset)[open]');
    if(disclosure){disclosure.open=false;disclosure.querySelector('summary').focus();return true;}
    return false;
  }
  function status({text,pending,local,bad,demo,connected}) {
    const state=demo?'demo':pending?'pending':bad?'error':text.endsWith('…')?'busy':connected?'synced':'local';
    $('#st').dataset.sync=state;
    const note=local&&!demo ? tr('Сохранено на устройстве') : text;
    $('#syncStatus').textContent=(pending&&!demo?tr('Ожидает синхронизации')+' · ':state==='synced'?tr('Синхронизировано')+' · ':'')+note;
  }
  // Встроенные формы живут внутри раздела. Снимок остаётся только в памяти страницы.
  const edited=new Map();
  function dirtyPage(){
    for(const [form,before] of edited) {
      if(!form.isConnected||snapshot(form)===before) edited.delete(form);
      else if(form.closest('section[id^=tab-]')?.id==='tab-'+tab()) return true;
    }
    return false;
  }
  function discardPage(){
    for(const [form,before] of edited){
      if(!form.isConnected)continue;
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
      if(form&&!edited.has(form))edited.set(form,snapshot(form));
    });
    document.addEventListener('submit',e=>{
      if(edited.has(e.target)&&!e.target.querySelector('[aria-invalid=true],#s_err:not(:empty),#a_err:not(:empty)')) edited.delete(e.target);
    });
    document.addEventListener('reset',e=>edited.delete(e.target));
    route(true);
    $('.skip').addEventListener('click',e=>{e.preventDefault();$('#main').focus();$('#main').scrollIntoView({block:'start'})});
    $('#routeBack').onclick=()=>{
      if(dirtyPage())confirmExit(()=>{discardPage();back()});
      else back();
    };
    mountControls($('.sectionRow'));
    // После обработчика меню фокус уже на видимой кнопке «⋯».
    $('#routeMenu').addEventListener('click',e=>{
      if(e.target.closest('#routeHelp')) $('#helpopen').click();
      if(e.target.closest('#routeTheme')) $('#thm').click();
    });
    $('#syncSettings').onclick=()=>$('#st').click();
    const scroll=()=>{
      head.classList.toggle('compact',position()>60);
      if(Math.abs(position()-lastY)>1){lastY=position();remember()}
    };
    addEventListener('scroll',scroll,{passive:true});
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
      const ov=stack.at(-1), field=document.activeElement;
      // Подтверждённое закрытие по кнопке не является новым системным «Назад».
      const explicit=closing && closing===ov;
      closing=null;
      // Н8: верхний слой, затем клавиатура, затем предыдущий экран.
      if(!explicit&&leave.open) {
        keepCurrent(e.state,()=>leave.close('stay'));
        return;
      }
      if(!explicit&&(!$('#routeMenu').hidden||$('#mnp:popover-open,details:is(.xmore,.lvset)[open]'))) {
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
        else address=location.hash;
        return;
      }
      if(address!==location.hash) route();
    });
    addEventListener('hashchange',()=>{if(!traversal&&address!==location.hash) route()});
    addEventListener('beforeunload',e=>{
      if(stack.some(dirty)||dirtyPage()){e.preventDefault();e.returnValue=true}
    });
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&!e.defaultPrevented&&!e.isComposing&&!e.repeat&&
        !stack.length&&!leave.open&&!$('details.xmore[open],:popover-open')&&
        tab()==='journal'&&!$('#workoutCard').hidden){
        e.preventDefault();
        $('#routeBack').click();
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
      if(Object.values(fields[tab()]||{}).includes(e.target.id)||e.target.matches('#gp_f,#gp_t,#gonly')) filters();
    });
    document.addEventListener('click',e=>{
      if(e.target.closest('#lreset,[data-lm],[data-bm],[data-lsp],[data-lmore],#jr,#jall,[data-jsp],[data-gp],[data-pmore],[data-pm],[data-pfit],[data-ptag],[data-ptime],[data-pno],#fprev,#fnext,#ftoday,[data-fp]')) filters();
      const card=e.target.closest('[data-card]');
      if(card){detail('workout',card.dataset.card);journalCard();title.focus({preventScroll:true});viewport().scrollTo({top:0,behavior:'instant'});return}
      const a=e.target.closest('a[href^="#"]');
      if(!a || e.defaultPrevented || e.metaKey||e.ctrlKey||e.shiftKey||e.altKey) return;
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
        if(!back()) viewport().scrollTo({top:0,behavior:'instant'});
      }
    });
  }
  return {layout,detail,back,open,refreshCard,closed,dismiss,status,start,journalCard,dismissTransient,topOverlay:()=>stack.at(-1),technique:showTechnique};
}
