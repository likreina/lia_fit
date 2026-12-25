// Мышцы: тепловая карта нагрузки и давности, тоннаж по мышцам и неделям, разметка мышц упражнения.
import {esc,num,dShort,dLong,badge,plural} from './core.js';
import {bodyMap} from './bodymap.js';
import {MUSCLES,MNAME,profileOf,muscleTonnage,muscleSets,weeklyMuscleSets,validMap,fmtTon,fmtSets} from './muscles.js';
import {imbalance,muscleCoverage,staleMuscles} from './summary.js';
import {t,tr,locale,getLang} from './i18n.js';

const $=s=>document.querySelector(s);
const addDays=(iso,n)=>{const d=new Date(iso+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
let C=null;
let mPer='28',mSel=null,mvEx=null,mMode='load',mpF='',mpT='';
// «у косых мышц живота»: названия мышц в родительном падеже для вывода «Где мало нагрузки».
const MGEN={quads:'квадрицепса',hams:'бицепса бедра',adductors:'приводящих',calves:'икр',glutes:'большой ягодичной',gmed:'средней ягодичной',lats:'широчайших',midback:'середины спины',erectors:'разгибателей спины',chest:'груди',frontdelt:'передней дельты',sidedelt:'средней дельты',reardelt:'задней дельты',biceps:'бицепса',triceps:'трицепса',abs:'пресса',obliques:'косых мышц живота'};
// Вывод: мышцы без подходов за период и две с наименьшей нагрузкой (по тем же подходам, что и список).
function weakHTML(rows,period){
  const none=rows.filter(r=>!r.v), low=rows.filter(r=>r.v).slice(-2).reverse(), ru=locale().startsWith('ru');
  if(!none.length&&low.length<2)return '';
  const names=none.map((r,i)=>i?tr(r.n).toLocaleLowerCase(locale()):tr(r.n)).join(', ');
  const lead=none.length?t('{0} — ни одного подхода за {1}.',names,tr(period)):'';
  const tail=low.length<2?'':ru&&MGEN[low[0].k]&&MGEN[low[1].k]
    ?t('Меньше всего у {0} ({1}) и {2} ({3}).',MGEN[low[0].k],fmtSets(low[0].v),MGEN[low[1].k],fmtSets(low[1].v))
    :t('Меньше всего: {0}.',low.map(r=>`${tr(r.n)} (${fmtSets(r.v)})`).join(', '));
  return `<section class="panel mweak" aria-labelledby="mweakh"><h3 id="mweakh">Где мало нагрузки</h3><p>${esc([lead,tail].filter(Boolean).join(' '))}</p></section>`;
}
// По макету на компьютере период стоит в строке заголовка.
const wideHead=matchMedia('(min-width:1024px)');
function placePeriod(){
  const seg=$('#mper');
  // Поля своих дат идут вместе с переключателем: на компьютере строка .mhead скрыта.
  const dates=$('#mpd');
  if(wideHead.matches)$('#mperHead').append(seg,dates);else $('#tab-muscles .mhead').append(seg,dates);
}
const PERN={'7':'неделю','28':'4 недели','91':'3 месяца',all:'всё время'};
// период «Мышц»: [с, по]; для своих дат подпись — «с 01.09 по 30.11»
const mRange=()=>{const to=C.today();return mPer==='custom'?[mpF||'',mpT||to]:mPer==='all'?['',to]:[addDays(to,-(+mPer-1)),to]};
const pn=()=>{if(mPer!=='custom')return PERN[mPer];const [f,t]=mRange();return f?`период ${dShort(f)} — ${dShort(t)}`:`всё время по ${dShort(t)}`};
// 1 подход, 3 подхода, 7 подходов; дробное (1,5 / 7,5) — «подхода»
const setsWord=n=>n%1?'подхода':plural(n,'подход','подхода','подходов');
export function renderMuscles(){
  if(!C)return;
  const [from,to]=mRange(),len=from?Math.round((new Date(to)-new Date(from))/864e5)+1:0;
  // сравнение — с таким же по длине отрезком прямо перед выбранным
  const MM=C.mcMap(),cur=muscleTonnage(C.W(),C.B(),C.M(),from,to,MM),first=C.W().reduce((m,w)=>w.arch?m:!m||w.date<m?w.date:m,''),
    // сравниваем, только если и прошлый отрезок целиком внутри дневника — иначе выйдут «+1800%»
    prev=len&&first&&addDays(from,-len)>=first?muscleSets(C.W(),C.M(),addDays(from,-len),addDays(from,-1)):null,
    // A1-D06 (решение владелицы 17.12.2026): нагрузка на мышцы — рабочими подходами, килограммы — второй цифрой
    cs=muscleSets(C.W(),C.M(),from,to),sum=Object.values(cs.per).reduce((a,v)=>a+v,0)||1;
  for(const b of $('#mper').querySelectorAll('[data-per]'))b.setAttribute('aria-pressed',b.dataset.per===mPer);
  $('#mpsel').value=mPer;
  $('#mpd').hidden=mPer!=='custom';if(mPer==='custom'){$('#mp_f').value=mpF;$('#mp_t').value=mpT}
  const rows=MUSCLES.map(([k,n,g])=>({k,n,g,v:cs.per[k]||0,kg:cur.per[k]||0,p:prev?prev.per[k]||0:null})).sort((a,b)=>b.v-a.v||b.kg-a.kg);
  const max=Math.max(1,...rows.map(r=>r.v));
  if(!mSel)mSel=rows[0].k;
  for(const b of $('#mmode').children)b.setAttribute('aria-pressed',b.dataset.mm===mMode);
  if(mMode==='rest'){const st=staleMuscles(C.W(),C.M(),to),vals=Object.fromEntries(st.map(x=>[x.k,x.days==null?0:Math.max(0,1-x.days/7)]));
    $('#mbody').innerHTML=bodyMap(vals,new Set([mSel]),'Чем ярче цвет, тем меньше дней прошло с тренировки');
    $('#mbleg').textContent='Чем ярче цвет, тем меньше дней прошло с нагрузки. Серый означает перерыв больше недели.'}
  else{$('#mbody').innerHTML=bodyMap(Object.fromEntries(rows.map(r=>[r.k,r.v/max])),new Set([mSel]),`Тепловая карта нагрузки за ${pn()}`);
    $('#mbleg').textContent=`Чем насыщеннее цвет, тем больше рабочих подходов за ${pn()}.`}
  const d=prev&&prev.total&&cs.total?cs.total/prev.total-1:null;
  const baseline=mPer==='7'?'к предыдущей неделе':mPer==='28'?'к предыдущим 4 неделям':
    mPer==='91'?'к предыдущим 3 месяцам':'к предыдущему периоду';
  $('#msum').innerHTML=cs.total?`<b>${esc(fmtSets(cs.total))}</b> <span class="msum-label">${esc(t('рабочих подходов за {0}',tr(pn())))}</span>${d!=null?` <span class="mdl">${badge(d)} ${esc(tr(baseline))}</span>`:''}${cur.journal?` <span class="msum-label msum-ton">тоннаж по внешнему весу ${esc(fmtTon(cur.journal))}</span>`:''}`:`За ${esc(pn())} рабочих подходов нет`;
  const active=C.W().filter(w=>!w.arch), stale=staleMuscles(active,C.M(),C.today());
  const overdue=stale.filter(x=>x.days!=null&&x.days>=4).slice(0,4);
  const worked=muscleCoverage(active,C.M(),from,to), balance=imbalance(cs.per);
  // в немецком названия мышц — существительные, с заглавной
  const missed=MUSCLES.filter(([k])=>!worked.has(k)).map(([k])=>getLang()==='de'?tr(MNAME[k]):tr(MNAME[k]).toLocaleLowerCase());
  C.setHTML($('#mhint'),`${overdue.length||balance.length||worked.size&&missed.length?`<section class="mtodo" aria-label="${esc(tr('Что подтянуть'))}">
    ${overdue.length?`<div><p class="ovl">${esc(tr('Дольше всего без нагрузки'))}</p><ul class="ovstale">${overdue.map(x=>`<li><span>${esc(tr(MNAME[x.k]))}</span> · <b>${x.days} ${plural(x.days,'день','дня','дней')}</b></li>`).join('')}</ul></div>`:''}
    ${balance.length||worked.size&&missed.length?`<div class="ovbal">
      <p class="ovl">${esc(t('Баланс за {0}',tr(pn())))}</p>
      ${worked.size&&missed.length?`<p class="ovimb" data-muscle-missed>${esc(t('Нет упражнений на {0}',missed.join(', ')))}</p>`:''}
      ${balance.map(text=>`<p class="ovimb">${esc(tr(text))}.</p>`).join('')}</div>`:''}</section>`:''}`);
  C.setHTML($('#mweak'),cs.total?weakHTML(rows,pn()):'');
  C.setHTML($('#mlist'),rows.map(r=>`<button type="button" class="mrow${r.v?'':' zero'}" data-mu="${r.k}" aria-current="${r.k===mSel}">
    <span class="mn">${esc(r.n)}<small>${esc(r.g)}<span class="msub">${r.v?` · ${esc(fmtSets(r.v))} ${esc(tr('подх.'))} · ${r.kg?esc(fmtTon(r.kg)):esc(tr('без внешнего веса'))}`:''}</span></small></span>
    <span class="mv">${r.v?`${esc(fmtSets(r.v))}<span class="sr"> ${setsWord(r.v)}</span>`:'—'}${r.v?`<small${r.kg?'':' class="mnoext"'}>${r.kg?esc(fmtTon(r.kg)):'без внешнего веса'}</small>`:''}</span>
    <span class="mbar" aria-hidden="true"><i style="width:${(r.v/max*100).toFixed(1)}%"></i></span>
    ${r.v&&r.p!=null?`<span class="md">${badge(r.p?r.v/r.p-1:null)}</span>`:''}</button>`).join('')+
    (cs.unalloc?`<p class="note flag mun">Без разметки, не распределено по мышцам: ${esc(fmtSets(cs.unalloc))} ${setsWord(cs.unalloc)}${cur.unalloc?`, ${esc(fmtTon(cur.unalloc))}`:''} — ${Object.keys(cs.unallocBy).sort((a,b)=>a.localeCompare(b,'ru')).map(esc).join(', ')}. Открой упражнение на вкладке «Прогресс» и нажми «Задать мышцы».</p>`:'')+
    (rows.length>10?`<button type="button" class="pg-more mmore" data-mmore>${esc(t('Ещё {0} {1}',rows.length-10,plural(rows.length-10,'мышца','мышцы','мышц')))}</button>`:'')+
    `<p class="note mnote">Основной мышце засчитывается 1 рабочий подход, остальным — по 0,5. Разминка не учитывается, вес тела и помощь на число подходов не влияют.</p>`);
  renderMDetail(cs,cur,sum);
}
function renderMDetail(cs,cur,sum){
  const k=mSel,name=MNAME[k],wk=weeklyMuscleSets(C.W(),C.M(),k,C.today(),12),tot=cs.per[k]||0,kg=cur.per[k]||0;
  const ex=Object.entries(cs.byEx[k]||{}).sort((a,b)=>b[1]-a[1]);
  const st=staleMuscles(C.W(),C.M(),C.today()).find(x=>x.k===k),any=wk.some(p=>p.v>0),share=Math.round(tot/sum*100);
  const grp=(MUSCLES.find(r=>r[0]===k)||[])[2]||'';
  const html=`<button type="button" class="back ghost" data-mback>← Все мышцы</button>
  <div class="phd"><div><h3>${esc(name)}</h3><p class="ovpk">${esc(grp)}</p></div></div>
  <div class="mstat"><div><span>Подходов за ${pn()}</span><b>${tot?esc(fmtSets(tot)):'—'}</b></div><div><span>Тоннаж по внешнему весу</span><b>${kg?esc(fmtTon(kg)):'—'}</b></div><div><span>Доля всех подходов</span><b>${tot?share+'%':'—'}</b></div><div><span>Последняя нагрузка</span><b>${!st||st.days==null?'не было':st.days===0?'сегодня':st.days<=60?`${st.days} ${plural(st.days,'день','дня','дней')} назад`:esc(dLong(st.last))}</b></div></div>
  <h4 class="sub">Рабочие подходы по неделям · 12 недель</h4>
  ${any?`<div class="fig" style="min-height:220px"><svg id="mch" role="img" aria-label="Рабочие подходы по неделям: ${esc(name)}"></svg></div><p class="note">Каждый столбец — неделя. Текущая неделя выделена цветом.</p>
  <div class="sr"><table><caption>Рабочие подходы по неделям: ${esc(name)}</caption><tbody>${wk.map(p=>`<tr><th>Неделя с ${esc(dLong(p.d))}</th><td>${esc(fmtSets(p.v))}</td></tr>`).join('')}</tbody></table></div>`:`<p class="empty mempty">За последние 12 недель упражнений на эту мышцу не было</p>`}
  <h4 class="sub">Упражнения за ${pn()}</h4>
  ${ex.length?`<table class="mext"><thead><tr><th>Упражнение</th><th class="n">Подходов</th><th class="n">Доля</th></tr></thead><tbody>${ex.map(([e,v])=>{const pc=Math.round(v/tot*100);return `<tr><td><button type="button" class="lnk" data-goex="${esc(e)}">${esc(e)}</button></td><td class="n">${esc(fmtSets(v))}</td><td class="n"><span class="pcb" aria-hidden="true"><i style="width:${pc}%"></i></span>${pc}%</td></tr>`}).join('')}</tbody></table><p class="note">Доля показывает, сколько подходов на эту мышцу пришлось на упражнение.</p>`:'<p class="empty">За этот период нагрузки на эту мышцу не было</p>'}`;
  const el=$('#mdetail');const same=el._k===k;el._k=k;
  if(C.setHTML(el,html)){const svg=$('#mch');if(svg){if(same)svg.dataset.drawn=1;barChart(svg,wk)}}
}
function barChart(svg,pts){
  const draw=()=>{const Wd=svg.clientWidth,H=svg.clientHeight;if(!Wd)return;
    const L=0,R=0,T=14,Bm=28,n=pts.length;
    const hi=Math.max(1,...pts.map(p=>p.v)),y=v=>T+(1-v/hi)*(H-T-Bm),bw=(Wd-L-R)/n,gap=Math.max(3,bw*.3);
    const an=!svg.dataset.drawn;svg.dataset.drawn=1;let s='';
    pts.forEach((p,i)=>{const x=L+i*bw+gap/2,w=bw-gap,h=y(0)-y(p.v);
      if(p.v>0)s+=`<rect class="${an?'bar':''}" style="--i:${i}" x="${x}" y="${y(p.v)}" width="${w}" height="${h}" rx="2" fill="${i===n-1?'var(--acc)':'var(--ink)'}"/>`;
      if(i===n-1||i%4===0&&i<n-2)s+=`<text x="${i===0?x:i===n-1?x+w:x+w/2}" y="${H-8}" text-anchor="${i===0?'start':i===n-1?'end':'middle'}" font-size="12" fill="var(--mute)">${esc(dShort(p.d))}</text>`});
    svg.innerHTML=s+'<g class="hov"></g>';
    C.tipify(svg,pts.map((p,i)=>({x:L+i*bw+bw/2,ys:[{y:y(p.v),c:'var(--acc)'}],html:`<b>Неделя с ${esc(dLong(p.d))}</b><br>${esc(fmtSets(p.v))} ${setsWord(p.v)}`})),T,H-Bm)};
  svg._draw=draw;if(svg._ro)svg._ro.disconnect();svg._ro=new ResizeObserver(draw);svg._ro.observe(svg);
}
function mvMap(){const m={};for(const i of $('#mrows').querySelectorAll('[data-mk]')){const v=num(i.value);if(v>0)m[i.dataset.mk]=Math.round(v)}return m}
function mvSum(){const s=Object.values(mvMap()).reduce((a,b)=>a+b,0),el=$('#msumv');
  el.textContent=`Сумма: ${s}%`+(s===100?' ✓':s<100?` — не хватает ${100-s}%`:` — лишние ${s-100}%`);el.classList.toggle('ok',s===100)}
export function openMV(ex){mvEx=ex;const p=profileOf(ex,C.M())||{m:{},bw:0};
  // По макету «Мышцы»: название под заголовком; показаны мышцы с долей, остальные — по «Ещё мышцы».
  $('#mvt').textContent=ex;$('#mvt').dataset.kicker=tr('Мышцы');
  $('#mvx').textContent='Как подход делится между мышцами. Нужен для раздела «Мышцы» в прогрессе.';
  $('#mrows').classList.toggle('all',!Object.keys(p.m).length);
  const groups=[...new Set(MUSCLES.map(m=>m[2]))];
  $('#mrows').innerHTML=groups.map(g=>`<fieldset${MUSCLES.some(m=>m[2]===g&&p.m[m[0]])?'':' class="zero"'}><legend>${esc(g)}</legend>${MUSCLES.filter(m=>m[2]===g).map(([k,n])=>`<label class="mr${p.m[k]?'':' zero'}"><span>${esc(n)}</span><span class="stp"><button type="button" data-ms="-5" tabindex="-1" aria-label="${esc(n)}: меньше на 5">−</button><input data-mk="${k}" inputmode="numeric" autocomplete="off" aria-label="${esc(n)}, процентов" value="${p.m[k]||''}"><button type="button" data-ms="5" tabindex="-1" aria-label="${esc(n)}: больше на 5">+</button></span></label>`).join('')}</fieldset>`).join('')+'<button type="button" class="ghost mv-all">Ещё мышцы ›</button>';
  $('#mbw').value=p.bw?Math.round(p.bw*100):'';$('#merr').textContent='';mvSum();C.openOv($('#mv'));
  ($('#mrows input:not([value=""])')||$('#mrows input')).focus({preventScroll:true})}
export function initMuscles(ctx){C=ctx;
$('#mmode').addEventListener('click',e=>{const b=e.target.closest('[data-mm]');if(!b)return;mMode=b.dataset.mm;renderMuscles()});
$('#mper').addEventListener('click',e=>{const b=e.target.closest('[data-per]');if(!b)return;mPer=b.dataset.per;if(mPer==='custom'&&!mpF){mpF=addDays(C.today(),-90);mpT=C.today()}renderMuscles()});
for(const id of ['mp_f','mp_t'])$('#'+id).addEventListener('change',()=>{mpF=$('#mp_f').value;mpT=$('#mp_t').value;renderMuscles()});
$('#mrows').addEventListener('click',e=>{if(e.target.closest('.mv-all'))$('#mrows').classList.add('all')});
$('#mbody').addEventListener('click',e=>{const p=e.target.closest('[data-bm]');if(!p)return;mSel=p.dataset.bm;renderMuscles();
  const c=$(`#mlist [data-mu="${mSel}"]`);c&&c.scrollIntoView({block:'nearest',behavior:C.RM()?'auto':'smooth'})});
$('#mpsel').addEventListener('change',e=>$(`#mper [data-per="${e.target.value}"]`).click());
wideHead.addEventListener('change',placePeriod);placePeriod();
$('#mlist').addEventListener('click',e=>{if(e.target.closest('[data-mmore]')){$('#mlist').classList.add('all');return}
  const b=e.target.closest('[data-mu]');if(!b)return;mSel=b.dataset.mu;renderMuscles();
  if(innerWidth<900)$('#mdetail').scrollIntoView({behavior:C.RM()?'auto':'smooth',block:'start'})});
$('#mdetail').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if('mback' in b.dataset){$('#mlist').closest('.panel').scrollIntoView({behavior:C.RM()?'auto':'smooth',block:'start'});const c=$('#mlist [aria-current=true]');c&&c.focus({preventScroll:true})}
  else if(b.dataset.goex)C.goGrowth(b.dataset.goex);});
/* окно разметки мышц */
$('#mrows').addEventListener('input',mvSum);
$('#mrows').addEventListener('click',e=>{const b=e.target.closest('[data-ms]');if(!b)return;const i=b.parentElement.querySelector('input');
  i.value=Math.max(0,Math.min(100,(num(i.value)||0)+ +b.dataset.ms))||'';mvSum()});
$('#mcancel').onclick=()=>C.dismiss($('#mv'));
$('#mreset').onclick=()=>{C.change({t:'mus',ex:mvEx,map:null});C.closeOv($('#mv'));C.flash('Мышцы сброшены к стандартной разметке')};
$('#mform').addEventListener('submit',e=>{e.preventDefault();const m=mvMap(),bw=num($('#mbw').value);
  if(!validMap(m)){$('#merr').textContent='В сумме должно быть 100 %';return}
  if(bw!=null&&(bw<0||bw>150)){$('#merr').textContent='Доля веса тела — от 0 до 150 %';$('#mbw').focus();return}
  if(!C.change({t:'mus',ex:mvEx,map:{m,bw:bw?bw/100:0}}))return;C.closeOv($('#mv'));C.receipt(`Мышцы для «${mvEx}» сохранены`)});
}
