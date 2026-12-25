export function createFlash({root,query:$,RM}){
  return function flash(t,act,{insideModal=false,kind}={}){const el=root.createElement('div');el.className='msg';if(kind)el.dataset.kind=kind;
    const text=root.createElement('span');text.className='msg-t';text.textContent=t;el.append(text);
    if(act){const b=root.createElement('button');b.type='button';b.textContent=act.label;el.append(' ',b);el.classList.add('has-act');
      b.onclick=()=>{act.fn();clearTimeout(tm);el.remove()}}
    // An actionable notice in a modal belongs in its focus order, not over the Save button.
    const modal = insideModal && act && $('.ov.on[aria-modal="true"]:not([inert],.out) > .dlg');
    if (modal) {
      const footer = modal.querySelector(':scope > :is(.dfoot,.lvbacts,.lvfoot)');
      el.classList.add('modal-msg');
      el.setAttribute('role','status');
      modal.insertBefore(el,footer);
    } else $('#msg').appendChild(el);
    const hide=()=>{if(RM()){el.remove();return}el.classList.add('out');setTimeout(()=>el.remove(),260)};
    let tm=setTimeout(hide,act?7000:4200);
    const pause=()=>clearTimeout(tm),resume=()=>{clearTimeout(tm);tm=setTimeout(hide,3000)};
    el.addEventListener('pointerenter',pause);el.addEventListener('pointerleave',resume);el.addEventListener('focusin',pause);el.addEventListener('focusout',resume)};
}
