import {esc} from '../core.js';
import {LANGS,getLang,setLang} from '../i18n.js';
import {userName} from '../onboard.js';
import {addProfile,customProfiles,isDemo,isMain,isTest,isTestBuild,mainName,profile,switchProfile} from '../profiles.js';

export function curProfileName(){return isDemo?'Пример':isTest?'Тестовый':isMain?(userName()||'Мой дневник'):(customProfiles().find(x=>x.id===profile())?.name||'Профиль')}

/** Bind the profile chooser, actions menu and appearance controls in the application shell. */
export function bindProfileHeader({query:$,setHTML,ensureProfileRoute,ls,RM,flash}){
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
  function openActions(){if(ensureProfileRoute())setTimeout(()=>menuTrigger.click(),60);else menuTrigger.click()}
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
    // На низком экране меню прокручивается. Firefox не докручивает пункт, видимый наполовину, поэтому показываем его целиком сами.
    mnp.addEventListener('focusin',e=>e.target.closest('.mi')?.scrollIntoView({block:'nearest'}));
    addEventListener('resize',()=>{try{mnp.hidePopover()}catch(e){}})}
  else{mnp.removeAttribute('popover');mnp.hidden=true;menuTrigger.onclick=()=>{mnp.hidden=!mnp.hidden;positionProfileActions();mnp.style.zIndex=40}}

  const SV='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">',THM=['','light','dark'],THI={'':SV+'<circle cx="12" cy="12" r="9"/><path d="M12 3v18" /><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/></svg>',light:SV+'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',dark:SV+'<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>'},THN={'':'как в системе',light:'светлая',dark:'тёмная'};
  const setThm=t=>{if(t)document.documentElement.dataset.theme=t;else delete document.documentElement.dataset.theme;$('#thm').innerHTML=THI[t];$('#thm').setAttribute('aria-label','Тема: '+THN[t]+'. Переключить');$('#thm').title='Тема: '+THN[t]};
  setThm(ls.get('lia_theme')||'');
  $('#thm').onclick=()=>{const c=document.documentElement.dataset.theme||'';const n=THM[(THM.indexOf(c)+1)%3];n?ls.set('lia_theme',n):ls.del('lia_theme');
    const go=()=>setThm(n);document.startViewTransition&&!RM()?document.startViewTransition(go):go();flash('Тема: '+THN[n])};
  $('#thm2').onclick=()=>{$('#thm').click();$('#mnp').hidePopover?.()};

  function bindLanguage(){
    const picker=$('#langsel');
    picker.innerHTML=LANGS.map(([key,label])=>`<option value="${key}"${key===getLang()?' selected':''}>${label}</option>`).join('');
    picker.onchange=()=>{setLang(picker.value);try{mnp.hidePopover?.()}catch(e){}};
  }

  return {openActions,bindLanguage};
}
