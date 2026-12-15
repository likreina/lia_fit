// Шапка карточки из справочника. Из других разделов «Техника» остаётся прежним диалогом.
const $ = s => document.querySelector(s);
let previous = null;

export function rememberExerciseOpener(button) {
  const mobile = matchMedia('(max-width:599px)').matches;
  previous = {name:button.dataset.ltq, scroll:mobile ? $('#appView').scrollTop : scrollY};
}

export function restoreExerciseOpener() {
  const current = previous;
  previous = null;
  if (document.documentElement.dataset.tab !== 'library') return;
  const button = current && [...document.querySelectorAll('#llist [data-ltq]')].find(b => b.dataset.ltq === current.name);
  if (button) {
    const group = button.closest('details');
    if (group) group.open = true;
    const viewport = matchMedia('(max-width:599px)').matches ? $('#appView') : window;
    viewport.scrollTo({top:current.scroll,behavior:'instant'});
    button.focus({preventScroll:true});
  } else $('#lq').focus({preventScroll:true});
}

export function dismissExerciseActions() {
  const popover = $('#exerciseDetailActions:popover-open');
  if (!popover) return false;
  popover.hidePopover();
  $('#exerciseDetailMore').focus();
  return true;
}

export function initExerciseDetail() {
  const card = $('#tqv'), dialog = card.querySelector('.dlg');
  const title = $('#tqvt'), close = card.querySelector('[data-close]');
  const bar = document.createElement('div');
  bar.className = 'exercise-detail-head';
  bar.innerHTML = `<button type="button" class="exercise-detail-back" data-close aria-label="Назад"><span aria-hidden="true">‹</span></button>
    <button id="exerciseDetailMore" type="button" popovertarget="exerciseDetailActions" aria-label="Ещё" hidden><span aria-hidden="true">⋯</span></button>
    <div id="exerciseDetailActions" popover>
      <a class="btn" target="_blank" rel="noopener">Нажми, чтобы открыть крупно</a>
      <a class="btn" target="_blank" rel="noopener">Смотреть технику на YouTube</a>
    </div>`;
  bar.insertBefore(title, bar.children[1]);
  dialog.prepend(bar, close);
  const popover = $('#exerciseDetailActions'), more = $('#exerciseDetailMore');
  const [picture, youtube] = popover.querySelectorAll('a');
  let previousTitle;
  function update() {
    const library = document.documentElement.dataset.tab === 'library';
    const imageSource = $('#tqill a'), videoSource = $('#tqyt');
    const isOpen = card.classList.contains('on') && !card.classList.contains('out');
    if (library && isOpen && previousTitle!==title.textContent) {
      previousTitle=title.textContent;
      card.scrollTop=0;
      dialog.scrollTop=0;
    }
    if (!isOpen) previousTitle=null;
    const actions = library && isOpen && !$('#tqill').hidden && imageSource.hasAttribute('href') && videoSource.hasAttribute('href');
    more.hidden = !actions;
    if (!actions) {
      if (popover.matches(':popover-open')) popover.hidePopover();
      if (!isOpen) card.scrollTop = 0;
      return;
    }
    picture.href = imageSource.href;
    youtube.href = videoSource.href;
  }
  const observer = new MutationObserver(update);
  observer.observe(card, {attributes:true,attributeFilter:['class']});
  observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-tab']});
  observer.observe($('#tqill'),{attributes:true,attributeFilter:['hidden']});
  observer.observe($('#tqyt'),{attributes:true,attributeFilter:['href']});
  popover.addEventListener('beforetoggle',e=>{
    if(e.newState==='open'){
      const bounds=bar.getBoundingClientRect(), anchor=more.getBoundingClientRect();
      popover.style.setProperty('--exercise-menu-top',bounds.bottom+'px');
      popover.style.setProperty('--exercise-menu-end',(innerWidth-anchor.right)+'px');
    }
  });
  popover.addEventListener('click',e=>{
    if (e.target.closest('a')) dismissExerciseActions();
  });
}
