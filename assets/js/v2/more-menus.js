export function bindMoreMenus(root){
// меню «Ещё ⋯»: закрывается после выбора пункта, по щелчку мимо и по Esc
root.addEventListener('click',e=>{const m=e.target.closest('details.xmore');
  root.querySelectorAll('details.xmore[open]').forEach(d=>{if(d!==m||e.target.closest('.morel button,.morel a'))d.open=false})});
root.addEventListener('keydown',e=>{if(e.key!=='Escape')return;const d=root.querySelector('details.xmore[open]');if(d){d.open=false;d.querySelector('summary').focus()}});

}
