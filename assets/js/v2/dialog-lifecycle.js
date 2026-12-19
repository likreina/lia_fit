// The shell remains the authority for route history and the overlay stack.
// This controller owns inert/focus, dismissal gestures and animation timing.
export function createDialogLifecycle({getShell,RM,refreshLiveTimer,restoreExerciseOpener,restoreWorkoutOpener}){
  const $=s=>document.querySelector(s);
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
    const shell=getShell();
    if(ov.classList.contains('on')&&!ov.classList.contains('out')){shell.refreshCard(ov);return}
    if(ov.classList.contains('out')){
      clearTimeout(ov._ct);ov.classList.remove('out');
    }else overlayFocus.set(ov,document.activeElement);
    ov.classList.add('on');trap(ov);shell.open(ov)
  }
  // now — закрыть без анимации и не возвращать фокус (дальше фокус уходит в другое место)
  function closeOv(ov,fromBack,now){
    if(!ov.classList.contains('on')||ov.classList.contains('out'))return;
    const shell=getShell();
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
      if(!now&&wasTop&&!next&&ov.id==='ov'&&!opener?.isConnected&&restoreWorkoutOpener(opener))return;
      if(!now&&wasTop&&opener?.isConnected&&(!next||next.contains(opener))) {
        opener.focus?.({preventScroll:true});
      }
    };
    if(RM()||now){done();return}
    ov.classList.add('out');ov._ct=setTimeout(done,230)
  }
  function bindDialogs(){
    // экранная клавиатура: iOS не уменьшает окно, поэтому высоту клавиатуры берём из visualViewport —
    // нижний лист поднимается над клавиатурой, его кнопки (сохранить, «Завершить») остаются видны
    {const vv=window.visualViewport,de=document.documentElement;if(vv){const upd=()=>{const kb=Math.max(0,Math.round(innerHeight-vv.height-vv.offsetTop));de.style.setProperty('--kb',kb+'px');de.style.setProperty('--vvh',Math.round(vv.height)+'px');const live=!!$('#lv.on .ux04')&&matchMedia('(pointer:coarse)').matches&&vv.scale===1;de.style.setProperty('--lv-vv-top',live?Math.round(vv.offsetTop)+'px':'0px');de.classList.toggle('kbopen',kb>80||(live&&innerHeight-vv.height>80))};vv.addEventListener('resize',upd);vv.addEventListener('scroll',upd);upd()}}
    // экранная клавиатура: поле в окне не прячется под ней (iOS не сжимает страницу — докручиваем сами)
    // React to actual keyboard geometry. A delayed scroll for an earlier field can move
    // the next button between pointerdown and click, especially on mobile WebKit.
    function revealDialogField(){
      const t=document.activeElement,vv=window.visualViewport;
      if(!vv||!t?.matches('input,select,textarea')||!t.closest('.dlg')||!matchMedia('(pointer:coarse)').matches)return;
      requestAnimationFrame(()=>{
        if(t!==document.activeElement||!t.isConnected)return;
        const r=t.getBoundingClientRect(), pane=t.closest('#lv .lv-content');
        if(pane){
          const box=pane.getBoundingClientRect();
          const top=Math.max(box.top,vv.offsetTop)+12, bottom=Math.min(box.bottom,vv.offsetTop+vv.height)-12;
          if(bottom<=top)return;
          if(r.bottom>bottom)pane.scrollTop+=r.bottom-bottom;
          else if(r.top<top)pane.scrollTop+=r.top-top;
          return;
        }
        if(r.bottom>vv.offsetTop+vv.height-12||r.top<vv.offsetTop)
          t.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
      });
    }
    document.addEventListener('focusin',revealDialogField);
    window.visualViewport?.addEventListener('resize',revealDialogField);
    window.visualViewport?.addEventListener('scroll',()=>{if(document.activeElement?.closest('#lv'))revealDialogField()});
    for(const ov of document.querySelectorAll('.ov')){
      ov.addEventListener('pointerdown',e=>{if(e.target===ov&&!(ov.id==='lv'&&ov.querySelector('.ux04')))getShell().dismiss(ov)});
      ov.addEventListener('keydown',e=>{if(e.key==='Escape'){
          e.preventDefault();
          if(getShell().dismissTransient())return;
          if(ov.id==='ov' && document.documentElement.classList.contains('kbopen') && e.target.matches('input,textarea'))e.target.blur();
          else getShell().dismiss(ov);
          return;
        }
        if(e.key!=='Tab'||ov.getAttribute('aria-modal')==='false')return;  // по кругу: с последнего элемента — на первый и обратно
        const f=[...ov.querySelectorAll('button,input,select,textarea,a[href],[tabindex]:not([tabindex="-1"])')].filter(x=>!x.disabled&&x.offsetParent&&x.tabIndex>=0);
        if(!f.length)return;const first=f[0],last=f[f.length-1];
        if(e.shiftKey&&(document.activeElement===first||!ov.contains(document.activeElement))){e.preventDefault();last.focus()}
        else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}});
      ov.addEventListener('click',e=>{if(e.target.closest('[data-close]'))getShell().dismiss(ov)})}
  }
  return {openOv,closeOv,trap,bindDialogs};
}
