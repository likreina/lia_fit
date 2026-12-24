import {libraryLabels} from './library-catalog.js';
import {getLang} from '../i18n.js';

// Шапка карточки из справочника. Из других разделов «Техника» остаётся прежним диалогом.
const $ = s => document.querySelector(s);
let previous = null;
const desktop = matchMedia('(min-width:1024px)');
let cardHome = null, detailDock = null, master = null, empty = null, detailFocus = null;

function mountLibraryWorkspace(card) {
  const wrap = $('#tab-library > .wrap'), sports = $('#lsports');
  const grid = document.createElement('div');
  grid.id = 'libraryWorkspace';
  grid.innerHTML = '<div id="libraryMaster"></div><div id="libraryDetailDock"><p id="libraryDetailEmpty" class="empty">Выбери упражнение, чтобы посмотреть технику.</p></div>';
  master = grid.firstElementChild;
  detailDock = grid.lastElementChild;
  empty = detailDock.firstElementChild;
  empty.textContent = libraryLabels().choose;
  empty.setAttribute('translate','no');
  // Keep the old H2 directly under the wrap, where the shared shell hides it.
  for (const child of [...wrap.children]) if (child!==sports&&!child.matches('h2')) master.append(child);
  wrap.insertBefore(grid, sports);
  cardHome = document.createComment('exercise detail overlay home');
  card.before(cardHome);
  const fit = () => {
    const h = $('#sectionHead').offsetHeight;
    if (h) grid.style.setProperty('--ux19-detail-top', `${h}px`);
  };
  const observer = new ResizeObserver(fit);
  observer.observe($('#sectionHead'));
  fit();
}

export function placeLibraryDetail() {
  if (!detailDock || !cardHome) return;
  const card = $('#tqv'), inline = desktop.matches && document.documentElement.dataset.tab === 'library';
  const active = document.activeElement;
  const focused = card.contains(active) ? active : (active===document.body ? detailFocus : null);
  const moved = inline ? card.parentElement!==detailDock : card.parentNode!==cardHome.parentNode;
  const visible=card.classList.contains('on')&&!card.classList.contains('out');
  if (moved) {
    if (inline) {
      detailDock.append(card);
      card.inert=false; // The inline card inherits the background state from main.
    } else {
      const covered=!!card.closest('[inert]')&&[...document.querySelectorAll('body > .ov.on:not(.out)')]
        .some(el=>el!==card&&!el.inert);
      cardHome.after(card);
      card.inert=covered;
    }
    if (visible && document.activeElement===document.body) {
      const target=card.contains(focused)?focused:(!inline&&card.getAttribute('aria-modal')==='true'?$('#tqvt'):null);
      if (target) {
        // Wait for the shell's breakpoint listener to update the inert roots.
        // No focus theft if the user chose another control in the meantime.
        requestAnimationFrame(()=>{
          if(document.activeElement===document.body&&card.contains(target)&&card.classList.contains('on')&&
            !card.classList.contains('out')&&!target.closest('[inert]')) target.focus({preventScroll:true});
        });
      }
    }
  }
  empty.hidden=visible;
}

export function markLibrarySelection() {
  const card = $('#tqv'), selected = card.classList.contains('on') && !card.classList.contains('out') ? card.dataset.libraryFamily : '';
  for (const item of document.querySelectorAll('#llist [data-library-family]')) {
    const opener = item.querySelector('[data-library-open]');
    if (!opener) continue;
    if (selected && item.dataset.libraryFamily===selected) opener.setAttribute('aria-current','true');
    else opener.removeAttribute('aria-current');
  }
}

export function rememberExerciseOpener(button) {
  const mobile = matchMedia('(max-width:599px)').matches;
  previous = {name:button.dataset.libraryOpen || button.dataset.ltq, family:button.hasAttribute('data-library-open'), scroll:mobile ? $('#appView').scrollTop : scrollY};
}

export function restoreExerciseOpener() {
  const current = previous;
  previous = null;
  if (document.documentElement.dataset.tab !== 'library') return;
  if ($('#llist').hidden) {
    $('#tab-library [data-lsp=sp]').focus({preventScroll:true});
    return;
  }
  const card = $('#tqv');
  const original = current && [...document.querySelectorAll(current.family ? '#llist [data-library-open]' : '#llist [data-ltq]')]
    .find(b => (current.family ? b.dataset.libraryOpen : b.dataset.ltq) === current.name);
  const selectedFamily = [...document.querySelectorAll('#llist [data-library-family]')]
    .find(item=>item.dataset.libraryFamily===card.dataset.libraryFamily);
  const button = original || selectedFamily?.querySelector('[data-library-open]');
  if (button?.closest('[hidden]')===null) {
    const group = button.closest('details');
    if (group) group.open = true;
    const viewport = matchMedia('(max-width:599px)').matches ? $('#appView') : window;
    if (current) viewport.scrollTo({top:current.scroll,behavior:'instant'});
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
    <button id="exerciseDetailMore" type="button" popovertarget="exerciseDetailActions" aria-label="Ещё" hidden><svg class="ico-more" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="5" cy="12" r="1.25"/><circle cx="12" cy="12" r="1.25"/><circle cx="19" cy="12" r="1.25"/></svg></button>
    <div id="exerciseDetailActions" popover>
      <a class="btn" target="_blank" rel="noopener">Нажми, чтобы открыть крупно</a>
      <a class="btn" target="_blank" rel="noopener">Смотреть технику на YouTube</a>
    </div>`;
  bar.insertBefore(title, bar.children[1]);
  dialog.prepend(bar, close);
  const overview = document.createElement('div');
  overview.id = 'libraryDetailOverview';
  overview.hidden = true;
  bar.after(overview);
  mountLibraryWorkspace(card);
  document.addEventListener('focusin',e=>{
    if(card.contains(e.target))detailFocus=e.target;
    else if(e.target!==document.body)detailFocus=null;
  });
  desktop.addEventListener('change',placeLibraryDetail);
  placeLibraryDetail();
  const popover = $('#exerciseDetailActions'), more = $('#exerciseDetailMore');
  const [picture, youtube] = popover.querySelectorAll('a');
  const illustration = $('#tqill'), imageSource = illustration.querySelector('a');
  const image = imageSource.querySelector('img'), caption = illustration.querySelector('figcaption');
  const videoSource = $('#tqyt');
  const imageFailure = document.createElement('p');
  imageFailure.className='note exercise-media-error';
  imageFailure.translate=false;
  imageFailure.hidden=true;
  caption.before(imageFailure);
  const failureText={
    ru:'Иллюстрация не загрузилась. Техника и ссылки доступны ниже.',
    en:'The illustration could not be loaded. Technique tips and links are still available.',
    de:'Die Illustration konnte nicht geladen werden. Hinweise zur Technik und Links bleiben verfügbar.',
  };
  let previousTitle;
  function update() {
    const library = document.documentElement.dataset.tab === 'library';
    placeLibraryDetail();
    markLibrarySelection();
    const isOpen = card.classList.contains('on') && !card.classList.contains('out');
    if (library && isOpen && previousTitle!==title.textContent) {
      previousTitle=title.textContent;
      card.scrollTop=0;
      dialog.scrollTop=0;
    }
    if (!isOpen) {previousTitle=null;detailFocus=null;}
    const onTechnique = library && isOpen && (!card.dataset.libraryPanel || card.dataset.libraryPanel==='technique');
    const hasIllustration = !illustration.hidden && imageSource.hasAttribute('href') && image.hasAttribute('src');
    const failed = library && hasIllustration && image.complete && image.naturalWidth===0;
    const active = document.activeElement;
    imageSource.hidden=failed;
    caption.hidden=failed;
    if(failed){
      const message=failureText[getLang()]||failureText.en;
      if(imageFailure.textContent!==message)imageFailure.textContent=message;
    }
    imageFailure.hidden=!failed;
    picture.hidden=!hasIllustration||failed;
    youtube.hidden=!videoSource.hasAttribute('href');
    const actions=onTechnique&&(!picture.hidden||!youtube.hidden);
    more.hidden=!actions;
    if (!actions) {
      if (popover.matches(':popover-open')) popover.hidePopover();
      if (!isOpen) card.scrollTop = 0;
      return;
    }
    if(!picture.hidden)picture.href=imageSource.href;
    else picture.removeAttribute('href');
    if(!youtube.hidden)youtube.href=videoSource.href;
    if(failed&&active===picture&&!youtube.hidden&&popover.matches(':popover-open'))youtube.focus({preventScroll:true});
    if(failed&&active===imageSource&&!youtube.hidden)videoSource.focus({preventScroll:true});
  }
  const observer = new MutationObserver(update);
  observer.observe(card, {attributes:true,attributeFilter:['class','data-library-panel']});
  observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-tab']});
  observer.observe(illustration,{attributes:true,attributeFilter:['hidden']});
  observer.observe(image,{attributes:true,attributeFilter:['src']});
  observer.observe(videoSource,{attributes:true,attributeFilter:['href']});
  image.addEventListener('load',update);
  image.addEventListener('error',update);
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
