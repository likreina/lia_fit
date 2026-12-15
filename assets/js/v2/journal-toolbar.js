// Archive 04: the phone's period control is read before the sport strip.
// Move the original controls, rather than creating duplicate interactive nodes.
/** @param {Element} toolbar */
export function mountJournalToolbarOrder(toolbar) {
  const period=toolbar.querySelector('.jfilt'),sports=toolbar.querySelector('#jsp'),more=toolbar.querySelector('.jhead');
  if(!period||!sports||!more)return;
  const phone=matchMedia('(max-width:599px)');
  function layout(){
    // Leave the native disclosure (including the active date input) attached.
    // Only restore focus if a moved control itself lost it.
    const active=document.activeElement;
    const restore=active instanceof HTMLElement&&(sports.contains(active)||more.contains(active))?active:null;
    if(phone.matches){
      if(period.nextElementSibling!==more||more.nextElementSibling!==sports)toolbar.append(more,sports);
    }else if(sports.nextElementSibling!==more||more.nextElementSibling!==period)period.before(sports,more);
    if(restore?.isConnected&&document.activeElement!==restore)restore.focus({preventScroll:true});
  }
  layout();
  phone.addEventListener('change',layout);
}
