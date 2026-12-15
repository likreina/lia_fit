import {getLang} from './i18n.js';
import {liveActive,openLive} from './live-ui.js';
import {inspectJournalDraft} from './v2/journal-calendar-draft.js';
import {rememberExerciseOpener} from './v2/exercise-detail.js';
// Справочник упражнений: фильтры по мышцам, оборудованию, сложности; семейства и варианты; избранное.
import {esc,dShort,plural,raz} from './core.js';
import {CATALOG,EQ} from './catalog.js';
import {bodyMap} from './bodymap.js';
import {catalogOf,MUSCLES,MNAME,profileOf} from './muscles.js';
import {resolve as resolveEx,famName} from './exercises.js';
import {riskBadge} from './health.js';

const $=s=>document.querySelector(s);
const addDays=(iso,n)=>{const d=new Date(iso+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
const lSel=new Set();
let C=null;
function libItems(){
  // справочник + свои упражнения из дневника, которых в нём нет
  const stat=new Map();
  for(const w of C.W())for(const it of w.items||[]){const c=catalogOf(it.ex),k=c?c.n:it.ex,o=stat.get(k)||{n:0,last:'',names:new Set()};
    o.n++;if(w.date>o.last)o.last=w.date;o.names.add(it.ex);stat.set(k,o)}
  const items=CATALOG.map(c=>({n:c.n,eq:c.eq,wt:c.wt,m:(C.M()[c.n]?.m)||c.m,st:stat.get(c.n)}));
  for(const [k,o] of stat)if(!catalogOf(k)){const p=profileOf(k,C.M());items.push({n:k,eq:'',m:p?.m||{},st:o,own:true})}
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
  $('#lpsum').textContent=lSel.size?[...lSel].map(k=>MNAME[k]).join(', '):'все';
  const q=$('#lq').value.trim().toLowerCase().replace(/ё/g,'е'),eq=$('#leq').value,dn=$('#ldone').value,lv=$('#llv').value,fav=new Set(C.PR().favEx||[]),d30=addDays(C.today(),-30);
  let L=libItems().map(x=>({...x,score:lSel.size?[...lSel].reduce((s,k)=>s+(x.m[k]||0),0):0}));
  L=L.filter(x=>(!lSel.size||x.score>0)&&(!eq||x.eq===eq)&&(!lv||lvlOf(x)===lv)&&(!dn||(dn==='fav'?fav.has(x.n):dn==='recent'?!!x.st&&x.st.last>=d30:(dn==='done')===!!x.st))&&(!q||x.n.toLowerCase().replace(/ё/g,'е').includes(q)));
  L.sort((a,b)=>b.score-a.score||(!!b.st-!!a.st)||a.n.localeCompare(b.n,'ru'));
  const done=L.filter(x=>x.st).length,key=[...lSel].join()+'|'+q+'|'+eq+'|'+dn+'|'+lv;if(key!==lKey){lKey=key;lLim=12}
  // основное упражнение → вложенные варианты (аудит 1А.2, раздел 3): одна карточка на семейство
  const fam=new Map();for(const x of L){const f=resolveEx({ex:x.n}).fid;if(!fam.has(f))fam.set(f,[]);fam.get(f).push(x)}
  const G=[...fam.entries()].map(([f,xs])=>({f,n:famName(f)||xs[0].n,xs,x:xs[0]}));
  const all=G.length,nv=L.length;const GG=G.slice(0,lLim);
  $('#lcount').textContent=`${all} ${plural(all,'упражнение','упражнения','упражнений')}`+(nv>all?` · ${nv} ${plural(nv,'вариант','варианта','вариантов')}`:'')+(all?`, в дневнике — ${done}`:'')+(lSel.size?` · на: ${[...lSel].map(k=>MNAME[k].toLowerCase()).join(', ')}`:'');
  const varLi=x=>`<li><span class="lvn"><b>${esc(x.n)}</b>${x.eq?`<span class="tag">${esc(EQ[x.eq])}</span>`:'<span class="tag">своё</span>'}${x.st?`<small>в дневнике ${x.st.n} ${raz(x.st.n)}, последний ${esc(dShort(x.st.last))}</small>`:''}</span>
    <span class="lva"><button type="button" class="ghost sm" data-ltq="${esc(x.n)}">Техника</button>${x.st?`<button type="button" class="ghost sm" data-lgo="${esc([...x.st.names][0])}">Прогресс</button>`:''}${C.canWrite()?`<button type="button" class="sm" data-ladd="${esc(x.st?[...x.st.names][0]:x.n)}">+ В тренировку</button>`:''}</span></li>`;
  C.setHTML($('#llist'),GG.length?GG.map(g=>g.xs.length>1?`<article class="lcard lfam${g.xs.some(x=>x.st)?' done':''}">
    <div class="lt"><h3>${esc(g.n)}${riskBadge(g.x.n)}</h3><span class="tag">${g.xs.length} ${plural(g.xs.length,'вариант','варианта','вариантов')}</span></div>
    <dl class="lroles">${musRoles(g.x.m).filter((r,i)=>!i||r[1].some(([k])=>lSel.has(k))).map(([t,L])=>`<div><dt>${t}:</dt><dd>${L.map(([k])=>`<span class="mchip${lSel.has(k)?' on':''}">${esc(MNAME[k]||k)}</span>`).join(', ')}</dd></div>`).join('')}</dl>
    <details class="lvars"${q?' open':''}><summary>Варианты выполнения${g.xs.some(x=>x.st)?' · есть в дневнике':''}</summary><ul>${g.xs.map(varLi).join('')}</ul></details>
  </article>`:g.x).map(x=>typeof x==='string'?x:`<article class="lcard${x.st?' done':''}">
    <div class="lt"><h3>${esc(x.n)}${riskBadge(x.n)}</h3><button type="button" class="ghost ic lfav" data-lfav="${esc(x.n)}" aria-pressed="${fav.has(x.n)}" aria-label="${fav.has(x.n)?'Убрать из избранного':'В избранное'}: ${esc(x.n)}">${fav.has(x.n)?'★':'☆'}</button>${x.eq?`<span class="tag">${esc(EQ[x.eq])}</span>`:'<span class="tag">своё</span>'}${x.wt==='arm'||x.wt==='leg'?`<span class="tag" title="Вес записывается ${x.wt==='arm'?'на одну руку':'на одну ногу'}, в тоннаже считается дважды">${x.wt==='arm'?'кг на руку':'кг на ногу'}</span>`:''}</div>
    <dl class="lroles">${musRoles(x.m).filter((r,i)=>!i||r[1].some(([k])=>lSel.has(k))).map(([t,L])=>`<div><dt>${t}:</dt><dd>${L.map(([k])=>`<span class="mchip${lSel.has(k)?' on':''}">${esc(MNAME[k]||k)}</span>`).join(', ')}</dd></div>`).join('')}</dl>
    <div class="lf">${x.st?`<span class="ldone">В дневнике ${x.st.n} ${raz(x.st.n)}, последний ${esc(dShort(x.st.last))}</span><button type="button" class="ghost sm" data-lgo="${esc([...x.st.names][0])}">Прогресс</button>`:'<span class="note">Ещё нет в дневнике</span>'}<button type="button" class="ghost sm" data-ltq="${esc(x.n)}">Техника</button>${C.canWrite()?`<button type="button" class="sm" data-ladd="${esc(x.st?[...x.st.names][0]:x.n)}">+ В тренировку</button>`:''}</div>
  </article>`).join('')+(all>GG.length?`<button type="button" class="ghost lmore" data-lmore>Показать ещё (${all-GG.length})</button>`:''):'<div class="empty">Ничего не нашлось — попробуй убрать часть мышц или фильтров</div>');
}
const addDraftCopy={
  ru:['Сначала закончи текущую тренировку.','Продолжить тренировку','Есть незавершённый черновик. Новое упражнение пока не добавлено.','Продолжить черновик','Не удалось проверить черновик. Новая запись не открыта.'],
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
function addFromLibrary(ex){
  if(!C.canWrite())return;
  const [live,continueLive,draft,continueDraft,unreadable]=addDraftCopy[getLang()]||addDraftCopy.en;
  if(liveActive()){
    C.flash(live,{label:continueLive,fn:()=>{if(liveActive())openLive()}});
    return;
  }
  const existing=readAddDraft();
  if(existing.kind==='none'){C.openEd(null,false,ex);return;}
  if(!resumableAddDraft(existing)){C.flash(unreadable);return;}
  C.flash(draft,{label:continueDraft,fn:()=>{
    const latest=readAddDraft();
    if(C.canWrite()&&!liveActive()&&latest.raw===existing.raw&&resumableAddDraft(latest))C.openEd(null);
    else C.flash(unreadable);
  }});
}
export function initLibrary(ctx){C=ctx;
if(matchMedia('(max-width:700px)').matches)$('#lpick').open=false;
{const groups=[...new Set(MUSCLES.map(m=>m[2]))];
 $('#lmus').innerHTML=groups.map(g=>`<div class="lpg"><span class="lpgn">${esc(g)}</span>${MUSCLES.filter(m=>m[2]===g).map(([k,n])=>`<button type="button" class="chip" data-lm="${k}" aria-pressed="false">${esc(n)}</button>`).join('')}</div>`).join('');
 $('#leq').innerHTML='<option value="">Любое оборудование</option>'+Object.entries(EQ).map(([k,v])=>`<option value="${k}">${esc(v)}</option>`).join('')}
$('#lbody').addEventListener('click',e=>{const p=e.target.closest('[data-bm]');if(!p)return;const k=p.dataset.bm;lSel.has(k)?lSel.delete(k):lSel.add(k);renderLibrary()});
$('#lmus').addEventListener('click',e=>{const b=e.target.closest('[data-lm]');if(!b)return;const k=b.dataset.lm;lSel.has(k)?lSel.delete(k):lSel.add(k);renderLibrary()});
for(const id of ['#lq','#leq','#ldone','#llv'])$(id).addEventListener('input',renderLibrary);
$('#tab-library .lsp').addEventListener('click',e=>{const b=e.target.closest('[data-lsp]');if(!b)return;const sp=b.dataset.lsp==='sp';for(const c of $('#tab-library .lsp').children)c.setAttribute('aria-pressed',c===b);$('#lpick').hidden=sp;$('#lbar').hidden=sp;$('#lcount').hidden=sp;$('#llist').hidden=sp;$('#lsports').hidden=!sp});
$('#lreset').onclick=()=>{lSel.clear();$('#lq').value='';$('#leq').value='';$('#ldone').value='';$('#llv').value='';renderLibrary()};
$('#llist').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.lmore!==undefined){lLim+=12;renderLibrary();return}
  if(b.dataset.lfav){const n=b.dataset.lfav,F=new Set(C.PR().favEx||[]);F.has(n)?F.delete(n):F.add(n);C.change({t:'prof',p:{favEx:[...F]}});renderLibrary();return}
  if(b.dataset.lgo)C.goGrowth(b.dataset.lgo);
  else if(b.dataset.ladd)addFromLibrary(b.dataset.ladd);
  else if(b.dataset.ltq){rememberExerciseOpener(b);C.openTQ(b.dataset.ltq)}});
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
