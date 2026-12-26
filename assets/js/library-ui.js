import {markLibrarySelection,rememberExerciseOpener} from './v2/exercise-detail.js';
// Справочник упражнений: фильтры по мышцам, оборудованию, сложности; семейства и варианты; избранное.
import {initSwimReference} from './swim-reference.js';
import {esc,dShort} from './core.js';
import {CATALOG,EQ} from './catalog.js';
import {bodyMap} from './bodymap.js';
import {catalogOf,MUSCLES,MNAME,profileOf} from './muscles.js';
import {getLang,tr} from './i18n.js';
import {liveActive,openLive} from './sections/workout/live-ui.js';
import {inspectJournalDraft} from './v2/journal-calendar-draft.js';
import {libraryDisplayName,libraryGroups,libraryIdentity,libraryLabels,libraryPathHTML} from './v2/library-catalog.js';
import {riskLine} from './health.js';
import {openMV} from './muscles-ui.js';

const $=s=>document.querySelector(s);
const canUseLibraryAdd=()=>C.canWrite()&&!C.demoNotice;
const addDays=(iso,n)=>{const d=new Date(iso+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
const lSel=new Set();
let C=null;
let updateFilterLabel=()=>{};
function initCompactFilters(){
  const bar=$('#lbar'), search=$('#lq'), panel=document.createElement('div'), toggle=document.createElement('button');
  const narrow=matchMedia('(max-width:1023px)');
  let open=false;
  panel.id='libraryRefinements';
  toggle.id='libraryFilterToggle';
  toggle.type='button';
  toggle.className='ghost';
  toggle.setAttribute('aria-controls',panel.id);
  toggle.setAttribute('translate','no');
  // На телефоне оборудование — в своём списке рядом с «Фильтры», на широком экране — чипами.
  const equipment=document.createElement('div');
  equipment.id='leqchips';equipment.className='chips';equipment.setAttribute('role','group');equipment.setAttribute('aria-label','Оборудование');
  const refinements=['#llv','#ldone'].map($);
  panel.append(...refinements,$('#lreset'));
  const heading=document.createElement('p');heading.id='leqh';heading.textContent='Оборудование';
  bar.append($('#leq'),heading,equipment,toggle,panel);
  updateFilterLabel=()=>{
    const count=['#llv'].filter(sel=>$(sel).value).length+(lSel.size?1:0);
    toggle.textContent=tr('Фильтры')+(count?' · '+count:'');
  };
  function sync(){
    if(!narrow.matches && document.activeElement===toggle)search.focus();
    if(narrow.matches && panel.contains(document.activeElement))open=true;
    toggle.hidden=!narrow.matches;
    const any=$('#leq').options[0];
    if(any)any.textContent=tr(narrow.matches?'Оборудование':'Любое оборудование');
    panel.hidden=narrow.matches&&!open;
    toggle.setAttribute('aria-expanded',String(!panel.hidden));
    $('#tab-library').classList.toggle('lfopen',!panel.hidden);
  }
  toggle.addEventListener('click',()=>{open=!open;sync()});
  panel.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||!narrow.matches||panel.hidden)return;
    e.preventDefault();e.stopPropagation();
    toggle.focus();open=false;sync();
  });
  narrow.addEventListener('change',sync);
  sync();
}
// Чипы управляют теми же списками, что и раньше: значение и адрес страницы меняются одним путём.
function initFilterChips(){
  const chips=(box,select,labels)=>{
    box.innerHTML=[...select.options].map((o,i)=>`<button type="button" class="chip" data-v="${esc(o.value)}" aria-pressed="false">${esc(labels?.[i]||o.textContent)}</button>`).join('');
    box.addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;select.value=b.dataset.v;select.dispatchEvent(new Event('input',{bubbles:true}))});
  };
  chips($('#leqchips'),$('#leq'),['Любое оборудование']);
  chips($('#ldchips'),$('#ldone'),['Все','Избранные','Недавние','Из дневника','Новые']);
}
function syncFilterChips(){
  for(const [box,select] of [['#leqchips','#leq'],['#ldchips','#ldone']])
    for(const b of $(box).children)b.setAttribute('aria-pressed',String(b.dataset.v===$(select).value));
  $('#tab-library').classList.toggle('lmsel',lSel.size>0);
}
function libItems(){
  // справочник + свои упражнения из дневника, которых в нём нет
  const stat=new Map();
  for(const w of C.W())for(const it of w.items||[]){const c=catalogOf(it.ex),k=c?c.n:it.ex,o=stat.get(k)||{workouts:new Set(),last:'',names:new Set()};
    o.workouts.add(w);if(w.date>o.last)o.last=w.date;o.names.add(it.ex);stat.set(k,o)}
  const items=CATALOG.filter(c=>!c.hidden||stat.has(c.n)).map(c=>({n:c.n,eq:c.eq,wt:c.wt,m:(C.M()[c.n]?.m)||c.m,st:stat.get(c.n)}));
  for(const [k,o] of stat)if(!catalogOf(k)){const p=profileOf(k,C.M());items.push({n:k,eq:'',m:p?.m||{},st:o,own:true})}
  // свои упражнения, добавленные кнопкой «Добавить своё» и ещё не записанные в дневник
  for(const [k,o] of Object.entries(C.M()))if(o?.m&&!stat.has(k)&&!catalogOf(k))items.push({n:k,eq:'',m:o.m,own:true})
  return items}
let lLim=12,lKey='';
// сложность техники — ориентир по оборудованию: тренажёры проще свободных весов
const ADV_RE=/подтяг|брусь|становая|рывок|толчок|пистолет|выход силой|фронтальн|румынск|гуд ?монинг|болгарск/i;
const lvlOf=x=>ADV_RE.test(x.n)||x.eq==='bb'?'adv':['mc','pl','cb','rb','sm'].includes(x.eq)?'beg':'mid';
// мышцы — по роли: основные (от 30%), вспомогательные (15–29%), стабилизаторы (меньше 15%)
export const musRoles=m=>{const E=Object.entries(m).sort((a,b)=>b[1]-a[1]),top=E.length&&E[0][1]<30?[E[0]]:E.filter(([,v])=>v>=30),rest=E.filter(e=>!top.includes(e));return [['Основные',top],['Вспомогательные',rest.filter(([,v])=>v>=15)],['Стабилизаторы',rest.filter(([,v])=>v<15)]].filter(([,L])=>L.length)};
export function renderLibrary(){
  if(!C)return;
  for(const b of $('#lmus').querySelectorAll('[data-lm]'))b.setAttribute('aria-pressed',lSel.has(b.dataset.lm));
  $('#lbody').innerHTML=bodyMap({},lSel,'Схема мышц: нажми на мышцу, чтобы выбрать');
  const labels=libraryLabels(), muscle=lSel.size===1?tr(MNAME[lSel.values().next().value]):'';
  // Multiple selections are already named by the pressed chips inside the filter.
  $('#lpsum').textContent=lSel.size>1?labels.muscleSelection(lSel.size):muscle||tr('все');
  updateFilterLabel();
  syncFilterChips();
  const q=$('#lq').value.trim(),eq=$('#leq').value,dn=$('#ldone').value,lv=$('#llv').value,fav=new Set(C.PR().favEx||[]),d30=addDays(C.today(),-30);
  const inventory=libItems();
  let L=inventory.map(x=>({...x,score:lSel.size?[...lSel].reduce((s,k)=>s+(x.m[k]||0),0):0}));
  L=L.filter(x=>(!lSel.size||x.score>0)&&(!eq||x.eq===eq)&&(!lv||lvlOf(x)===lv)&&(!dn||(dn==='fav'?fav.has(x.n):dn==='recent'?!!x.st&&x.st.last>=d30:(dn==='done')===!!x.st)));
  L.sort((a,b)=>b.score-a.score||(!!b.st-!!a.st)||a.n.localeCompare(b.n,'ru'));
  const key=[...lSel].join()+'|'+q+'|'+eq+'|'+dn+'|'+lv;if(key!==lKey){lKey=key;lLim=12}
  // Filters constrain variants; a text match opens the entire eligible family.
  const groups=libraryGroups(L,q,inventory);
  // Без поиска и выбранных мышц список идёт по алфавиту видимого названия: сначала упражнения из дневника, потом остальные.
  if(!q&&!lSel.size){
    const title=g=>g.xs.length>1||g.f==='library-glute-bridge'?libraryDisplayName(g.n):g.x.own?g.x.n:libraryDisplayName(g.x.n);
    groups.sort((a,b)=>(+b.xs.some(x=>x.st))-(+a.xs.some(x=>x.st))||title(a).localeCompare(title(b),'ru'));
  }
  const all=groups.length,nv=groups.reduce((n,g)=>n+g.xs.length,0);
  const done=groups.filter(g=>g.xs.some(x=>x.st)).length,GG=groups.slice(0,lLim);
  const hiddenByFilters=!all&&(lSel.size||eq||dn||lv)&&libraryGroups(inventory,q).length>0;
  const empty=()=>`<div class="empty ux19-library-empty" translate="no"><strong>${esc(labels.none)}</strong>
    <p class="note">${esc(hiddenByFilters?labels.noFilterMatch:labels.noQueryMatch)}</p>
    <button type="button" class="ghost" data-library-recover="${hiddenByFilters?'filters':'search'}">${esc(hiddenByFilters?labels.resetFilters:labels.editSearch)}</button></div>`;
  $('#lcount').textContent=`${all} ${labels.families(all)}`+(nv?` · ${nv} ${labels.variants(nv)} · ${labels.logged}: ${done}`:'')+(muscle?` · ${labels.muscles}: ${muscle.toLowerCase()}`:'');
  const equipment=x=>x.eq?esc(tr(EQ[x.eq])):esc(tr('своё'));
  const displayName=x=>esc(x.own?x.n:libraryDisplayName(x.n));
  const used=x=>esc(labels.used(x.st.workouts.size,dShort(x.st.last)));
  const opener=(x,n)=>`<button type="button" class="ghost ux19-family-open" data-library-open="${esc(x.n)}" aria-controls="tqv"><span translate="no">${n}</span><span class="ux19-open-chevron" aria-hidden="true">›</span></button>`;
  const favBtn=x=>`<button type="button" class="ghost ic lfav" data-lfav="${esc(x.n)}" aria-pressed="${fav.has(x.n)}" aria-label="${esc(fav.has(x.n)?labels.removeFavorite:labels.addFavorite)}: ${displayName(x)}">${fav.has(x.n)?'★':'☆'}</button>`;
  const varLi=x=>`<li><span class="lvn"><b translate="no">${displayName(x)}</b><span class="tag ux19-variant-equipment">${equipment(x)}</span>${x.st?`<small translate="no">${used(x)}</small>`:''}</span>
    <span class="lva">${favBtn(x)}<button type="button" class="ghost sm" data-ltq="${esc(x.n)}">Техника</button>${x.st?`<button type="button" class="ghost sm" data-lgo="${esc([...x.st.names][0])}">Прогресс</button>`:''}${canUseLibraryAdd()?`<button type="button" class="ghost sm" data-ladd="${esc(x.st?[...x.st.names][0]:x.n)}">+ В тренировку</button>`:''}</span></li>`;
  C.setHTML($('#llist'),GG.length?GG.map(g=>g.xs.length>1||g.f==='library-glute-bridge'?`<article data-library-family="${esc(g.f)}" class="lcard lfam${g.xs.some(x=>x.st)?' done':''}">
    <div class="lt"><h3>${opener(g.x,esc(libraryDisplayName(g.n)))}</h3></div>
    ${riskLine(g.x.n)}
    <p class="ux19-family-equipment ltags"><span class="tag ux19-variant-count">${g.xs.length} ${labels.variants(g.xs.length)}</span>${g.equipment.map(eq=>`<span class="tag">${esc(tr(EQ[eq]))}</span>`).join('')}</p>
    <dl class="lroles">${musRoles(g.x.m).filter((r,i)=>!i||r[1].some(([k])=>lSel.has(k))).map(([t,L])=>`<div><dt>${t}:</dt><dd>${L.map(([k])=>`<span class="mchip${lSel.has(k)?' on':''}">${esc(MNAME[k]||k)}</span>`).join(', ')}</dd></div>`).join('')}</dl>
    <details class="lvars"${q?' open':''}><summary>${esc(labels.picker)}${g.xs.some(x=>x.st)?' · '+esc(labels.logged):''}</summary><ul>${g.xs.map(varLi).join('')}</ul></details>
  </article>`:{...g.x,libraryFamily:g.f}).map(x=>typeof x==='string'?x:`<article data-library-family="${esc(x.libraryFamily)}" class="lcard${x.st?' done':''}">
    <div class="lt"><h3>${opener(x,displayName(x))}</h3>${favBtn(x)}</div>
    ${riskLine(x.n)}
    <p class="ltags"><span class="tag ux19-variant-equipment">${equipment(x)}</span>${x.wt==='arm'||x.wt==='leg'?`<span class="tag" title="Вес записывается ${x.wt==='arm'?'на одну руку':'на одну ногу'}, в тоннаже считается дважды">${x.wt==='arm'?'кг на руку':'кг на ногу'}</span>`:''}</p>
    <dl class="lroles">${musRoles(x.m).filter((r,i)=>!i||r[1].some(([k])=>lSel.has(k))).map(([t,L])=>`<div><dt>${t}:</dt><dd>${L.map(([k])=>`<span class="mchip${lSel.has(k)?' on':''}">${esc(MNAME[k]||k)}</span>`).join(', ')}</dd></div>`).join('')}</dl>
    <p class="ldone">${x.st?`<span translate="no">${used(x)}</span>`:'<span>Ещё нет в дневнике</span>'}</p>
    <div class="lf">${x.st?`<button type="button" class="ghost sm" data-lgo="${esc([...x.st.names][0])}">Прогресс</button>`:''}<button type="button" class="ghost sm" data-ltq="${esc(x.n)}">Техника</button>${canUseLibraryAdd()?`<button type="button" class="ghost sm" data-ladd="${esc(x.st?[...x.st.names][0]:x.n)}">+ В тренировку</button>`:''}</div>
  </article>`).join('')+(all>GG.length?`<button type="button" class="ghost lmore" data-lmore>Показать ещё (${all-GG.length})</button>`:''):empty());
  markLibrarySelection();
}

const cardAddLabel={ru:'Добавить в тренировку',en:'Add to workout',de:'Zum Training hinzufügen'};
const addDraftCopy={
  ru:['Сначала закончи текущую тренировку.','Продолжить тренировку','Есть незавершённый черновик. Новое упражнение пока не добавлено.','Продолжить черновик','Не удалось проверить черновик. Попробуй открыть его ещё раз.'],
  en:['Finish your current workout first.','Continue workout','An unfinished draft already exists. This exercise was not added.','Continue draft','Could not check the draft. No new workout was opened.'],
  de:['Beende zuerst dein laufendes Training.','Training fortsetzen','Es gibt einen offenen Entwurf. Die Übung wurde noch nicht hinzugefügt.','Entwurf fortsetzen','Der Entwurf konnte nicht geprüft werden. Es wurde kein neues Training geöffnet.'],
};
function readAddDraft(){
  try{
    const raw=localStorage.getItem('lia_draft');
    return {raw,...inspectJournalDraft(raw)};
  }catch{return {kind:'unreadable'}}
}
function resumableAddDraft(d){
  return d.kind==='draft'&&Number.isFinite(d.draft.t)&&Date.now()-d.draft.t<=36*3600e3;
}
function libraryAddState(){
  if(!canUseLibraryAdd())return {kind:'view'};
  if(liveActive())return {kind:'live'};
  return readAddDraft();
}
function addFromLibrary(ex){
  const existing=libraryAddState();
  if(existing.kind==='view')return false;
  if(existing.kind==='none'){C.openEd(null,false,ex);return true;}
  const [live,continueLive,draft,continueDraft,unreadable]=addDraftCopy[getLang()]||addDraftCopy.en;
  if(existing.kind==='live'){
    C.flash(live,{label:continueLive,fn:()=>{
      if(libraryAddState().kind==='live')openLive();
    }});
  }else if(resumableAddDraft(existing)){
    C.flash(draft,{label:continueDraft,fn:()=>{
      const latest=libraryAddState();
      if(latest.raw===existing.raw&&resumableAddDraft(latest))C.openEd(null);
      else C.flash(unreadable);
    }});
  }else C.flash(unreadable);
  return false;
}

export function renderLibraryDrilldown(ex) {
  const root=$('#libraryDetailOverview'), card=$('#tqv');
  if (!root || !C) return;
  root.hidden=document.documentElement.dataset.tab!=='library';
  let foot=card.querySelector('.ux19-card-cta');
  if(!foot){
    foot=document.createElement('div');foot.className='ux19-card-cta';card.querySelector('.dlg').append(foot);
  }
  foot.hidden=root.hidden||libraryAddState().kind!=='none';
  C.setHTML(foot,foot.hidden?'':`<button type="button" class="primary" data-ladd="${esc(ex)}" translate="no">${esc(cardAddLabel[getLang()]||cardAddLabel.en)}</button>`);
  if(root.hidden){
    delete card.dataset.libraryFamily;
    C.setHTML(root,'');
    return;
  }
  const canon=catalogOf(ex)?.n || ex, id=libraryIdentity({n:canon}), labels=libraryLabels();
  card.dataset.libraryFamily=id.key;
  // Use the full existing family here; filters apply to the catalogue, not to this selected card.
  const variants=libItems().filter(x=>libraryIdentity(x).key===id.key);
  C.setHTML(root,`${libraryPathHTML(canon)}${variants.length>1?`<details class="ux19-detail-variants" open><summary translate="no">${esc(labels.picker)} · ${variants.length}</summary><ul>
    ${variants.map(x=>`<li><button type="button" class="ghost ux19-variant-open" data-library-variant="${esc(x.n)}"${x.n===canon?' aria-current="true"':''}><span translate="no">${esc(x.own?x.n:libraryDisplayName(x.n))}</span><small translate="no">${esc(x.eq?tr(EQ[x.eq]):'')}${x.st?` · ${esc(labels.used(x.st.workouts.size,dShort(x.st.last)))}`:''}</small></button></li>`).join('')}
    </ul></details>`:''}`);
  markLibrarySelection();
}
// «Добавить своё»: название, затем разметка мышц — тот же профиль мышц, что и у упражнений из дневника.
function initOwnExercise(){
  for(const button of [$('#libraryOwn'),$('#libraryOwnBelow')])button.addEventListener('click',()=>{
    if(!C.canWrite())return;
    $('#ownn').value='';$('#ownerr').textContent='';C.openOv($('#ownv'));$('#ownn').focus({preventScroll:true});
  });
  $('#ownform').addEventListener('submit',e=>{
    e.preventDefault();
    const name=$('#ownn').value.trim().replace(/\s+/g,' '), same=name.toLocaleLowerCase('ru');
    if(!name){$('#ownerr').textContent=tr('Напиши название упражнения');$('#ownn').focus();return}
    if(libItems().some(x=>x.n.toLocaleLowerCase('ru')===same)){$('#ownerr').textContent=tr('Такое упражнение уже есть');$('#ownn').focus();return}
    C.closeOv($('#ownv'),false,true);openMV(name);
  });
}
export function initLibrary(ctx){C=ctx;
  initSwimReference($('#swim_reference'),C.setHTML);
  initCompactFilters();
  initOwnExercise();
if(matchMedia('(max-width:700px)').matches)$('#lpick').open=false;
{const groups=[...new Set(MUSCLES.map(m=>m[2]))];
 $('#lmus').innerHTML=groups.map(g=>`<div class="lpg"><span class="lpgn">${esc(g)}</span>${MUSCLES.filter(m=>m[2]===g).map(([k,n])=>`<button type="button" class="chip" data-lm="${k}" aria-pressed="false">${esc(n)}</button>`).join('')}</div>`).join('');
 $('#leq').innerHTML='<option value="">Любое оборудование</option>'+Object.entries(EQ).map(([k,v])=>`<option value="${k}">${esc(v)}</option>`).join('')}
initFilterChips();
if(matchMedia('(max-width:1023px)').matches)$('#leq').options[0].textContent=tr('Оборудование');
$('#lbody').addEventListener('click',e=>{const p=e.target.closest('[data-bm]');if(!p)return;const k=p.dataset.bm;lSel.has(k)?lSel.delete(k):lSel.add(k);renderLibrary()});
$('#lmus').addEventListener('click',e=>{const b=e.target.closest('[data-lm]');if(!b)return;const k=b.dataset.lm;lSel.has(k)?lSel.delete(k):lSel.add(k);renderLibrary()});
for(const id of ['#lq','#leq','#ldone','#llv'])$(id).addEventListener('input',renderLibrary);
$('#lq').addEventListener('keydown',e=>{
  if(e.key!=='ArrowDown'||e.isComposing||e.altKey||e.metaKey||e.ctrlKey||e.shiftKey)return;
  const first=$('#llist .lcard');
  if(!first)return;
  const target=first.querySelector('[data-library-open]');
  if(!target)return;
  e.preventDefault();target.focus();
});
$('#tab-library .lsp').addEventListener('click',e=>{const b=e.target.closest('[data-lsp]');if(!b)return;const sp=b.dataset.lsp==='sp';for(const c of $('#tab-library .lsp').children)c.setAttribute('aria-pressed',c===b);$('#lpick').hidden=sp;$('#lbar').hidden=sp;$('#lcount').hidden=sp;$('#llist').hidden=sp;$('#lsports').hidden=!sp;
  if(sp && $('#tqv.on:not(.out)')) C.dismiss($('#tqv'))});
document.addEventListener('click',e=>{
  const add=e.target.closest('#tqv .ux19-card-cta [data-ladd]');
  if(add){
    if(!addFromLibrary(add.dataset.ladd))add.parentElement.hidden=true;
    return;
  }
  const b=e.target.closest('#libraryDetailOverview [data-library-variant]');
  if(!b || b.getAttribute('aria-current')==='true')return;
  C.openTQ(b.dataset.libraryVariant);
});
function clearLibraryFilters(){
  lSel.clear();
  for(const id of ['#leq','#ldone','#llv'])$(id).value='';
}
$('#lreset').onclick=()=>{clearLibraryFilters();$('#lq').value='';renderLibrary()};
$('#llist').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.lmore!==undefined){lLim+=12;renderLibrary();return}
  if(b.dataset.libraryRecover){
    if(b.dataset.libraryRecover==='filters'){
      clearLibraryFilters();
      // Use the existing filter-input path so the shell replaces the current URL, not history.
      $('#leq').dispatchEvent(new Event('input',{bubbles:true}));
      ($('#llist [data-library-open]')||$('#lq')).focus();
    }else{
      const input=$('#lq');input.focus();input.select();
    }
    return;
  }
  if(b.dataset.lfav){const n=b.dataset.lfav,F=new Set(C.PR().favEx||[]);F.has(n)?F.delete(n):F.add(n);if(!C.change({t:'prof',p:{favEx:[...F]}}))return;renderLibrary();return}
  if(b.dataset.lgo)C.goGrowth(b.dataset.lgo);
  else if(b.dataset.ladd)addFromLibrary(b.dataset.ladd);
  else if(b.dataset.ltq||b.dataset.libraryOpen){
    const options=b.dataset.libraryOpen&&b.closest('.lcard').querySelector('details.lvars');
    if(options)options.open=false;
    rememberExerciseOpener(b);C.openTQ(b.dataset.ltq||b.dataset.libraryOpen);
  }});
}

export function libraryFilters() {
  return {muscles:[...lSel].join(','),sports:$('#llist').hidden?'1':'',limit:lLim>12?String(lLim):''};
}
export function restoreLibrary(params) {
  lSel.clear();
  for (const key of (params.get('muscles')||'').split(',')) if (MUSCLES.some(m=>m[0]===key)) lSel.add(key);
  const sports=params.has('sports');
  if (sports!==$('#llist').hidden) $(sports?'[data-lsp=sp]':'[data-lsp=ex]').click();
  renderLibrary();
  lLim=Math.min(1200,Math.max(12,Number(params.get('limit'))||12));
}
