/* таблицы на телефоне показываются карточками: каждой ячейке — подпись из заголовка столбца */
export function installResponsiveTables(){
  // Наблюдатель ниже следит за всей страницей, а переводчик меняет подпись кнопки на en/de: сравнивать надо число,
  // не текст, иначе они переписывают друг друга без конца.
  let cardRaf=0;
  function cardify(){for(const t of document.querySelectorAll('.tscroll table')){
    // длинные списки на телефоне: первые 8 карточек и кнопка «Показать все»
    const wrap=t.closest('.tscroll'),n=t.tBodies[0]?.rows.length||0;
    if(n>10&&!wrap.dataset.open){wrap.classList.add('clip');let b=wrap.nextElementSibling;if(!b?.classList.contains('tmore2')){b=document.createElement('button');b.type='button';b.className='ghost tmore2';wrap.after(b);b.onclick=()=>{wrap.dataset.open='1';wrap.classList.remove('clip');b.remove()}}if(b.dataset.n!==String(n)){b.dataset.n=n;b.textContent=`Показать все (${n})`}}
    else if(n<=10){wrap.classList.remove('clip');const b=wrap.nextElementSibling;if(b?.classList.contains('tmore2'))b.remove()}const hs=[...t.querySelectorAll('thead th')].map(th=>th.textContent.trim());
    for(const tr of t.querySelectorAll('tbody tr'))[...tr.children].forEach((td,i)=>{const btn=!!td.querySelector('button,a.btn'),l=td.colSpan>1||btn?'':hs[i]||'',e=/^[—–-]?$/.test(td.textContent.trim())&&!btn?'1':'';
      if(td.dataset.l!==l)td.dataset.l=l;if((td.dataset.e||'')!==e)td.dataset.e=e;if(btn!==td.classList.contains('tact'))td.classList.toggle('tact',btn)})}}
  new MutationObserver(()=>{cancelAnimationFrame(cardRaf);cardRaf=requestAnimationFrame(cardify)}).observe(document.body,{childList:true,subtree:true,characterData:true});
}
