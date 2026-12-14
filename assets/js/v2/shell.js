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

  function layout(t,group) {
    activeGroup = group;
    const active = $('[data-grp="'+group+'"]');
    if (mobile.matches) $('#mnb').before(profile);
    else $('#sfoot').before(profile);
    if (desktop.matches) active.after(sub);
    else head.append(sub);
    const p = params(), nested = t==='other'||(t==='journal'&&p.has('workout'))||(t==='growth'&&p.has('exercise'));
    head.classList.toggle('nested',nested);
    if(!nested) {
      $('#routeMenu').hidden=true;
      $('#routeMore').setAttribute('aria-expanded','false');
    }
    $('#routeBack').hidden = $('#routeMore').hidden = !nested;
    title.textContent = nested ? (t==='other' ? tr('Новая тренировка') : t==='journal' ? tr('Тренировка') :
      $('#list [aria-current=true] .nm')?.textContent || tr('Упражнение')) : active.textContent.trim();
    sub.classList.toggle('ds',desktop.matches);
    const current = $('#subw [aria-current=page]');
    if (current && !desktop.matches) $('#subw').scrollLeft = Math.max(0,current.offsetLeft-16);
  }
  for (const mq of [mobile,desktop]) mq.addEventListener('change',()=>layout(tab(),activeGroup));
  function remember() {
    if (!stack.length && address===location.hash)
      history.replaceState({...history.state,y:position()},'');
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
    history.replaceState({...history.state,y:position()},'',address);
  }
  function detail(key,value) {
    filters();
    remember();
    const p = params();
    if(key==='workout') history.replaceState({...history.state,opener:value},'');
    p.set(key,value);
    address = url(p);
    history.pushState({child:true,y:0},'',address);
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
    target.hidden = !card;
    target.replaceChildren();
    if (card) {
      const copy = card.cloneNode(true);
      copy.querySelector('[data-card]').remove();
      copy.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
      target.append(copy);
    }
  }
  function back() {
    const p = params();
    if (!p.has('workout')&&!p.has('exercise')&&tab()!=='other') return false;
    if (history.state?.child || (tab()==='other'&&history.state?.from)) history.back();
    else {
      p.delete('workout'); p.delete('exercise');
      history.replaceState({},'',tab()==='other'?'#journal':url(p));
      route();
    }
    return true;
  }
  function route(first=false) {
    const prev = address;
    const y = history.state?.y || 0;
    address=location.hash;
    if(!first&&!history.state)history.replaceState({from:prev||'#progress'},'');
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
      if (t==='growth' && p.has('exercise') && innerWidth<900) $('#detail').scrollIntoView({block:'start'});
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
    history.replaceState(history.state,'',address);
  }
  function showTechnique(name) {
    technique=name.slice(0,180);
    app.openTQ(technique);
  }
  function open(ov) {
    remember();
    stack.push(ov);
    if (ov.querySelector('form:not([role=search])')) initial.set(ov,snapshot(ov));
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
    if(direct&&history.state?.ov===ov.id) history.replaceState(state,'',next);
    else {
      if(direct) {
        const parent=new URLSearchParams(p);
        parent.delete(({rdv:'recipe',tqv:'exercise',sv:'sync'})[ov.id]||'form');
        history.replaceState({y:position()},'',url(parent));
      }
      history.pushState(state,'',next);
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
    history.replaceState({y:position(),ov:stack.at(-1)?.id},'',address||location.pathname+location.search);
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
  function dismiss(ov) {
    const finish=()=>{
      initial.delete(ov);
      if(history.state?.ov===ov.id && !(ov.id==='tqv'&&tab()!=='library')) history.back();
      else app.closeOv(ov);
    };
    if(dirty(ov)) confirmExit(()=>{if(ov.id==='ov') app.clearDraft();finish()});
    else finish();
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
    addEventListener('popstate',()=>{
      const ov=stack.at(-1);
      if(ov) {
        if(dirty(ov)||leave.open) {
          history.pushState({ov:ov.id},'',address);
          if(leave.open) leave.close('stay'); else dismiss(ov);
          return;
        }
        app.closeOv(ov,true);
        if((address.split('?')[0]||'#progress')!==(location.hash.split('?')[0]||'#progress'))route();
        else address=location.hash;
        return;
      }
      if(document.documentElement.classList.contains('kbopen')&&document.activeElement.matches('input,textarea')){
        history.pushState({y:position()},'',address||location.pathname+location.search);
        document.activeElement.blur();
        return;
      }
      if(address!==location.hash&&dirtyPage()){
        const to=location.hash;
        history.pushState({y:position()},'',address||location.pathname+location.search);
        confirmExit(()=>{discardPage();location.hash=to});
        return;
      }
      if(address!==location.hash) route();
    });
    addEventListener('hashchange',()=>{if(address!==location.hash) route()});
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
  return {layout,detail,back,open,refreshCard,closed,dismiss,status,start,journalCard,technique:showTechnique};
}
