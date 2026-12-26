import {esc,gymName} from '../../core.js';
import {findGyms,gymFinderHTML,suggestCities} from '../../gymfind.js';

export function createWorkoutGymPicker({query:$,getWorkouts,getStorage,setHTML}){
  function gymNames(){const last=new Map();for(const w of getWorkouts())if(w.gym&&!(last.get(w.gym)>w.date))last.set(w.gym,w.date);
    return [...last.keys()].sort((a,b)=>last.get(a)<last.get(b)?1:-1)}
  function renderGymPick(isNew){const v=$('#fg').value.trim(),gs=gymNames(),known=gs.includes(v),nw=isNew||(!!v&&!known);
    $('#fgp').innerHTML=gs.map(g=>`<button type="button" class="chip" data-pg="${esc(g)}" aria-pressed="${!nw&&g===v}">${esc(gymName(g))}</button>`).join('')+
      `<button type="button" class="chip add" data-pg="" aria-pressed="${nw}">+ Новый зал</button>`;
    $('#fg').hidden=!nw;const ff=$('#fgf');ff.hidden=!nw;if(nw&&!ff.firstChild){let L={};try{L=JSON.parse(getStorage().get('lia_gfloc')||'{}')}catch(e){}setHTML(ff,gymFinderHTML(L))}}
  let gfPlace=null,gfT=0,gfAC=null,gfList=[];
  const gfRow=g=>`<button type="button" class="gfitem" data-gfp="${esc(g.pick)}" aria-pressed="false"><b>${esc(g.name)}</b>${g.addr?`<span>${esc(g.addr)}</span>`:''}</button>`;
  function gfRender(){const f=($('#gf_flt')?.value||'').trim().toLowerCase(),L=gfList.filter(g=>!f||(g.name+' '+g.addr).toLowerCase().includes(f)),A=L.filter(g=>g.addr),N=L.filter(g=>!g.addr);
    setHTML($('#gf_list'),(A.length?A.map(gfRow).join(''):'')+(N.length?`<details class="gfnoaddr"${A.length?'':' open'}><summary>Без адреса (${N.length})</summary><div class="gfgrid">${N.map(gfRow).join('')}</div></details>`:'')+(L.length?'':'<p class="note">Ничего не нашлось — измени фильтр.</p>'))}
  async function gfSearch(){const cc=$('#gf_cc').value,city=$('#gf_city').value.trim(),msg=$('#gf_msg'),b=$('#gf_go');
    if(!city){msg.textContent='Введи город';$('#gf_city').focus();return}
    clearTimeout(gfT);gfAC?.abort();gfHideSug();getStorage().set('lia_gfloc',JSON.stringify({country:cc,city}));msg.textContent='Ищу залы…';setHTML($('#gf_res'),'');b.disabled=true;
    try{const r=await findGyms(cc,city,gfPlace&&gfPlace.name===city?gfPlace:null);
      if(!r.city)msg.textContent='Город не найден — проверь название';
      else if(!r.gyms.length)msg.textContent=`В OpenStreetMap нет залов в городе ${r.city} — впиши название вручную.`;
      else{const cnt={};for(const g of r.gyms)cnt[g.name]=(cnt[g.name]||0)+1;
        gfList=r.gyms.map(g=>({...g,pick:cnt[g.name]>1&&g.addr?`${g.name} (${g.addr})`:g.name}));
        msg.textContent=`${r.city}: найдено ${r.gyms.length}. Выбери свой зал:`;
        setHTML($('#gf_res'),`<label class="f gfflt"><span class="sr">Фильтр</span><input id="gf_flt" placeholder="Фильтр: название или улица" autocomplete="off"></label><div class="gflist" id="gf_list"></div>`);gfRender()}}
    catch(err){msg.textContent='Не получилось связаться с картой — проверь интернет или впиши название вручную.'}
    finally{b.disabled=false}}
  function gfHideSug(){const u=$('#gf_sug');if(u){u.hidden=true;$('#gf_city').setAttribute('aria-expanded','false')}}
  $('#fgf').addEventListener('click',e=>{const b=e.target.closest('button,[data-gfc]');if(!b)return;
    if(b.dataset.gfc!=null){const c=gfSugs[+b.dataset.gfc];gfPlace=c;$('#gf_city').value=c.name;gfSearch();return}
    if(b.dataset.gfp){$('#fg').value=b.dataset.gfp;for(const x of document.querySelectorAll('[data-gfp]'))x.setAttribute('aria-pressed',x===b);$('#fg').dispatchEvent(new Event('change',{bubbles:true}));return}
    if(b.id==='gf_go')gfSearch()});
  let gfSugs=[];
  $('#fgf').addEventListener('input',e=>{const t=e.target;
    if(t.id==='gf_flt'){gfRender();return}
    if(t.id==='gf_cc'){gfPlace=null;gfHideSug();return}
    if(t.id!=='gf_city')return;gfPlace=null;clearTimeout(gfT);gfAC?.abort();const q=t.value.trim();if(q.length<2){gfHideSug();return}
    gfT=setTimeout(async()=>{gfAC=new AbortController();try{gfSugs=await suggestCities($('#gf_cc').value,q,gfAC.signal);if($('#gf_city').value.trim()!==q)return;const u=$('#gf_sug');
      if(!gfSugs.length){gfHideSug();return}
      setHTML(u,gfSugs.map((c,i)=>`<li role="option" tabindex="-1" data-gfc="${i}"><b>${esc(c.name)}</b>${c.region?`<span>${esc(c.region)}</span>`:''}</li>`).join(''));u.hidden=false;t.setAttribute('aria-expanded','true')}catch(err){/* без подсказок */}},450)});
  $('#fgf').addEventListener('keydown',e=>{const t=e.target;
    if(t.id==='gf_city'&&e.key==='ArrowDown'){const f=$('#gf_sug li');if(f&&!$('#gf_sug').hidden){e.preventDefault();f.focus()}return}
    if(t.dataset?.gfc!=null){if(e.key==='Enter'||e.key===' '){e.preventDefault();t.click()}else if(e.key==='ArrowDown'){e.preventDefault();(t.nextElementSibling||t).focus()}else if(e.key==='ArrowUp'){e.preventDefault();(t.previousElementSibling||$('#gf_city')).focus()}else if(e.key==='Escape'){gfHideSug();$('#gf_city').focus()}return}
    if(e.key==='Enter'&&t.id==='gf_city'){e.preventDefault();gfSearch()}});
  return {gymNames,renderGymPick};
}
