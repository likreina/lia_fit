// Тело: вес и замеры, «до и после» за период, мини-графики, таблица замеров и окно замера.
import {esc,num,fmt,dShort,dLong,dAxis,plural,MEAS_MAIN,MEAS_EXTRA,MEAS_KEYS} from './core.js';
import {digest} from './summary.js';
import {periodSummary} from './nutrition.js';
import {wellnessText as text} from './v2/wellness-copy.js';
import {t,tr,getLang} from './i18n.js';

const $=s=>document.querySelector(s);
const addDays=(iso,n)=>{const d=new Date(iso+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
const mainFields=[['b_w','w'],['b_a','waist'],['b_h','hips'],['b_t','thigh']];
let C=null,bEdit=null,visibleMeasurements=[],bPer=(()=>{try{return localStorage.getItem('lia_bper')||'365'}catch(e){return '365'}})(),bpF='',bpT='';
// мини-график для карточки замера: без осей, линия + мягкая заливка, точки начала и конца
function sparkSVG(pts){const n=pts.length;if(n===0)return '';
  const vs=pts.map(p=>p.v);let lo=Math.min(...vs),hi=Math.max(...vs);if(lo===hi){lo-=1;hi+=1}
  const start=Date.parse(pts[0].d),span=Date.parse(pts[n-1].d)-start;
  const X=p=>span?6+(Date.parse(p.d)-start)/span*188:100,Y=v=>6+(1-(v-lo)/(hi-lo))*44;
  const parts=[];for(const p of pts){if(!parts.length||p.breakBefore)parts.push([]);parts.at(-1).push(p)}
  const shape=parts.map(seg=>{const first=X(seg[0]).toFixed(1),last=X(seg.at(-1)).toFixed(1);
    if(seg.length===1)return `<circle cx="${first}" cy="${Y(seg[0].v).toFixed(1)}" r="2.5" fill="var(--acc)"/>`;
    const d=seg.map((p,k)=>(k?'L':'M')+X(p).toFixed(1)+' '+Y(p.v).toFixed(1)).join('');
    return `<path d="${d}L${last} 56L${first} 56Z" fill="var(--acc)" opacity=".10"/><path d="${d}" fill="none" stroke="var(--acc)" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/>`}).join('');
  return `<svg class="mspark" viewBox="0 0 200 56" preserveAspectRatio="none" aria-hidden="true">${shape}</svg>`}
const DOTS='<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>';
// Строка записи на телефоне: «талия 61 · бёдра 90 · бедро 50».
const sumLine=(m,extra)=>[['waist','талия'],['hips','бёдра'],['thigh','бедро']].filter(([k])=>m[k]!=null).map(([k,n])=>`${tr(n)} ${fmt(m[k])}`).concat(extra?[extra]:[]).join(' · ')||tr('без замеров');
/* «До и после» за выбранный период: тело, сила, тренировки и питание рядом */
function renderBA(L,pf,pt){const P=L.filter(m=>m.date>=pf&&m.date<=pt),el=$('#bba');
  const rows=[...MEAS_MAIN.map(([k,t,u])=>[k,t,u]),...MEAS_EXTRA.map(([k,t])=>[k,t,'см'])].map(([k,t,u])=>{const a=P.filter(m=>m[k]!=null);return a.length>1&&a[0].date!==a[a.length-1].date?{t,u,from:a[0][k],to:a[a.length-1][k],fd:a[0].date,td:a[a.length-1].date}:null}).filter(Boolean);
  if(!rows.length){el.hidden=true;C.setHTML(el,'');return}
  const f=rows.reduce((m,r)=>r.fd<m?r.fd:m,rows[0].fd),t=rows.reduce((m,r)=>r.td>m?r.td:m,rows[0].td),dg=digest(C.W(),C.B(),C.M(),C.MC(),f,t),FS=periodSummary(C.FD(),C.WA(),f,t,null);
  const d=v=>{const x=Math.round(v*10)/10;return `${x>0?'+':x<0?'−':''}${fmt(Math.abs(x))}`};
  el.hidden=false;
  C.setHTML(el,`<div class="bbah"><h3 id="bbah">До и после</h3><span class="note">${esc(dShort(f))} → ${esc(dShort(t))}</span>${getLang()==='ru'?`<button type="button" class="ghost sm" data-sharing="ba" data-from="${esc(f)}" data-to="${esc(t)}">Поделиться</button>`:''}</div>
    <ul class="bbat">${rows.map(r=>`<li><span>${esc(r.t)}</span><b class="n">${esc(fmt(r.from))} → ${esc(fmt(r.to))} ${esc(r.u)}</b><small class="n ${r.to<r.from?'up':r.to>r.from?'down':''}">${esc(d(r.to-r.from))}</small></li>`).join('')}</ul>
    <dl class="bbast"><div><dt>тренировок</dt><dd class="n">${dg.workouts}</dd></div>
      <div><dt>сила в среднем${dg.avgN?` · ${dg.avgN} из ${dg.avgOf} ${plural(dg.avgOf,'упражнения','упражнений','упражнений')}`:''}</dt><dd class="n ${dg.avgPct>0?'up':dg.avgPct<0?'down':''}">${dg.avgPct!=null?esc(C.pctT(dg.avgPct)):'—'}</dd></div>
      ${FS.logged?`<div><dt>Калории в день</dt><dd class="n">${esc(C.kc(FS.avg))}</dd></div>`:''}</dl>
    <p class="note">Изменения считаются от начальной даты. Оценивай их с учётом своей цели.</p>`)}
export function renderBody(){if(!C)return;
  const L=[...C.B()].sort((a,b)=>a.date<b.date?-1:1);
  const ser=k=>L.filter(m=>m[k]!=null).map(m=>({d:m.date,v:m[k]}));
  const chg=(a,u)=>{const f=a[0],l=a[a.length-1],d=Math.round((l.v-f.v)*10)/10;return `<small class="${d<0?'up':d>0?'down':'flat'}">${d>0?'+':d<0?'−':''}${esc(fmt(Math.abs(d)))} ${u}</small>`};
  // период сравнения: 3 месяца / год / всё время / свои даты — и график, и «было → стало» считаются внутри него
  const td=C.today(),[pf,pt]=bPer==='custom'?[bpF||'0000',bpT||td]:[bPer==='all'?'0000':addDays(td,-+bPer+(['7','30'].includes(bPer)?1:0)),td];
  const inP=a=>a.filter(p=>p.d>=pf&&p.d<=pt);
  const rows=L.filter(m=>m.date>=pf&&m.date<=pt),empty=$('#uxBodyEmpty');
  visibleMeasurements=rows;
  $('#uxBodyMore').hidden=!rows.length||typeof $('#uxBodyMoreSheet').showModal!=='function';
  for(const b of document.querySelectorAll('#bper [data-bp]'))b.setAttribute('aria-pressed',String(b.dataset.bp===bPer));
  if($('#bpsel'))$('#bpsel').value=bPer;
  $('#bpd').hidden=bPer!=='custom';if(bPer==='custom'){$('#bp_f').value=bpF||'';$('#bp_t').value=bpT||''}
  $('#bper').hidden=!L.length;
  const wAll=ser('w'),wP=inP(wAll);
  empty.hidden=rows.length>0;
  if(!rows.length)C.setHTML(empty,L.length?
    `<h3>${text('За выбранный период замеров нет')}</h3><p class="note">${text('Выбери другой период.')}</p>`:
    `<h3>${text('Замеров пока нет')}</h3><p class="note">${text('Добавь вес или любой замер. После второй записи можно будет сравнить результаты.')}</p>
      ${C.canWrite()?`<button type="button" class="primary" data-body-empty-add>${text('Записать замер')}</button>`:''}`);
  $('#bw').closest('.bwpan').hidden=rows.length===0;
  const table=$('#btb').closest('.tscroll');
  table.hidden=rows.length===0;table.closest('.brec').hidden=rows.length===0;
  $('#bcount').innerHTML=rows.length?`<span class="bn">${rows.length}</span><span class="by">${esc(rows.at(-1).date.slice(0,4))}</span>`:'';
  const all=$('#ball');all.hidden=rows.length<=5;all.classList.toggle('wide',rows.length>10);
  C.setHTML(all,`<span class="bphone">${esc(t('Показать все · {0}',rows.length))}</span><span class="bwide">${esc(t('Показать все · {0} {1}',rows.length,plural(rows.length,'запись','записи','записей')))}</span>`);
  C.setHTML($('#bwnow'),!wAll.length?'<span class="note">Взвешиваний пока нет</span>':!wP.length?`<span class="note">За выбранный период взвешиваний нет — последнее ${esc(fmt(wAll[wAll.length-1].v))} кг, ${esc(dLong(wAll[wAll.length-1].d))}</span>`:`<b>${esc(fmt(wP[wP.length-1].v))}<span> кг</span></b>${wP.length>1?chg(wP,'кг')+` <span class="note">с ${esc(dLong(wP[0].d))} (${esc(fmt(wP[0].v))} кг)</span>`:''}`);
  const loss=wP.length>1?Math.round((wP[0].v-wP.at(-1).v)*10)/10:0,warn=$('#bwarn');
  // Строки пока только на русском: переводы EN и DE присылает владелец.
  warn.hidden=!(loss>0&&C.PR().goal==='gain'&&getLang()==='ru');
  C.setHTML(warn,warn.hidden?'':`<h3>Вес снижается, хотя цель — набор</h3><p>−${esc(fmt(loss))} кг с ${esc(dLong(wP[0].d))}. Проверь, хватает ли еды до нормы.</p><button type="button" class="link" data-food-goal>Открыть норму калорий</button>`);
  C.lineChart($('#bw'),[{c:'var(--ink)',last:'var(--acc)',pts:wP,wd:2,plain:true}],'кг');
  $('#uxBodyOne').hidden=wP.length!==1;
  renderBA(L,pf,pt);
  // замеры: карточка на каждый, у кого есть значения в периоде
  const MS=[['waist','Талия'],['hips','Бёдра'],['thigh','Одно бедро'],...MEAS_EXTRA].map(([k,t])=>({k,t,pts:inP(ser(k))})).filter(x=>x.pts.length);
  $('#bmp').hidden=!MS.length&&!rows.length;
  C.setHTML($('#bmc'),MS.length?MS.map(x=>{const a=x.pts,l=a[a.length-1];return `<div class="mcard" data-mk="${x.k}"><div class="mch"><span>${esc(x.t)}</span><b>${esc(fmt(l.v))}<small> см</small></b></div>${sparkSVG(a)}<div class="mcf">${a.length>1?chg(a,'см'):''}<span>${a.length>1?`${esc(dAxis(a[0].d,0))} (${esc(fmt(a[0].v))}) → ${esc(dAxis(l.d,0))}`:esc(dLong(l.d))} · ${a.length} ${plural(a.length,'замер','замера','замеров')}</span></div></div>`}).join(''):'<p class="empty">В этом периоде нет замеров. Выбери другие даты.</p>');
  const ext=m=>MEAS_EXTRA.filter(([k])=>m[k]!=null).map(([k,t])=>`${t.toLowerCase()} ${fmt(m[k])}`).join(', ');
  const v=x=>x==null?'—':esc(fmt(x));
  $('#btb').closest('table').classList.toggle('nox',!L.some(m=>ext(m)));
  const has=k=>L.some(m=>m[k]!=null),cols=[['w','Вес, кг'],['waist','Талия'],['hips','Бёдра'],['thigh','Бедро']].filter(([k])=>has(k)||!L.length),xt=L.some(m=>ext(m));
  $('#btb').closest('table').querySelector('thead').innerHTML=`<tr><th class="bsum"><span class="sr">Дата</span></th><th>Дата</th>${cols.map(([,t])=>`<th class="n">${t}</th>`).join('')}${xt?'<th class="bxth">Другие</th>':''}<th>Заметка</th><th><span class="sr">Действия</span></th></tr>`;
  const nc=cols.length+4+(xt?1:0);
  let yPrev=rows[0]?.date.slice(0,4)===rows.at(-1)?.date.slice(0,4)?rows[0]?.date.slice(0,4):'';$('#btb').innerHTML=rows.length?[...rows].reverse().map(m=>(m.date.slice(0,4)!==yPrev?`<tr class="yr"><th colspan="${nc}" scope="rowgroup">${esc(yPrev=m.date.slice(0,4))}</th></tr>`:'')+`<tr><td class="bsum"><b>${esc(dShort(m.date).slice(0,5))}${m.w!=null?` · ${esc(fmt(m.w))} ${esc(tr('кг'))}`:''}</b><span>${esc(sumLine(m,ext(m)))}</span>${m.n?`<span>${esc(m.n)}</span>`:''}</td><td class="d">${esc(m.date.slice(8,10))}.${esc(m.date.slice(5,7))}</td>${cols.map(([k])=>`<td class="n">${v(m[k])}</td>`).join('')}${xt?`<td class="note bxtd">${esc(ext(m))}</td>`:''}<td class="note">${esc(m.n||'')}</td><td class="acts2">${C.canWrite()?`<button type="button" class="ghost bdots" data-bopen aria-expanded="false" aria-label="${esc(tr('Действия'))}">${DOTS}</button><button type="button" data-be="${esc(m.id)}">Изменить</button><button type="button" class="ghost" data-bd="${esc(m.id)}">Удалить</button>`:''}</td></tr>`).join(''):`<tr><td colspan="${nc}" class="empty">Замеров пока нет</td></tr>`;
}
function initMoreMeasurements(){
  const trigger=document.createElement('button'),sheet=document.createElement('dialog');
  trigger.id='uxBodyMore';trigger.className='pg-more';trigger.type='button';trigger.hidden=true;
  trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-controls','uxBodyMoreSheet');
  trigger.textContent=`${text('Ещё замеры')} · ${MEAS_EXTRA.length}`;
  $('#bmp').append(trigger);
  sheet.id='uxBodyMoreSheet';sheet.className='ds';sheet.setAttribute('aria-labelledby','uxBodyMoreTitle');
  sheet.setAttribute('aria-describedby','uxBodyMoreNote');
  sheet.innerHTML=`<header><h2 id="uxBodyMoreTitle">${esc(text('Ещё замеры'))}</h2>
    <button type="button" class="ghost" autofocus>${esc(tr('Закрыть'))}</button></header>
    <p id="uxBodyMoreNote" class="note">${esc(text('Последние значения за выбранный период.'))}</p><dl tabindex="0"></dl>`;
  document.body.append(sheet);
  const close=sheet.querySelector('button'),list=sheet.querySelector('dl');
  trigger.onclick=()=>{
    if(sheet.open||typeof sheet.showModal!=='function')return;
    C.setHTML(list,MEAS_EXTRA.map(([key,label])=>{
      const last=visibleMeasurements.findLast(row=>Number.isFinite(row[key]));
      const value=last?`<b>${esc(t('{0} см',fmt(last[key])))}</b><small>${esc(dLong(last.date))}</small>`:
        `<span aria-hidden="true">—</span><span class="sr">${esc(text('нет замера'))}</span>`;
      return `<div data-measurement="${key}"><dt>${esc(tr(label))}</dt><dd>${value}</dd></div>`;
    }).join(''));
    sheet.showModal();
    close.focus({preventScroll:true});
  };
  close.onclick=()=>sheet.close();
  sheet.addEventListener('close',()=>{if(!trigger.hidden&&trigger.getClientRects().length)trigger.focus({preventScroll:true})});
}
// По макету «Новый замер»: в пустых полях серым — значения прошлого замера.
function showPrevious(edit){
  const list=edit?[]:[...C.B()].filter(x=>x.date<=($('#b_d').value||C.today())).sort((a,b)=>a.date<b.date?1:-1);
  const fields=[...mainFields,...MEAS_EXTRA.map(([k])=>['bx_'+k,k])];
  for(const [id,k] of fields){const prev=list.find(x=>x[k]!=null);$('#'+id).placeholder=prev?fmt(prev[k]):''}
  $('#bprev').textContent=list[0]?t('Серым — прошлый замер {0}. Можно записать только вес.',dLong(list[0].date)):tr('Заполняй только то, что есть: можно записать один вес без замеров.');
}
export function openB(m){bEdit=m||null;$('#bvt').textContent=m?'Изменить замер':'Новый замер';
  $('#b_d').value=m?m.date:C.today();for(const [id,k] of mainFields)$('#'+id).value=m&&m[k]!=null?fmt(m[k]):'';
  for(const [k] of MEAS_EXTRA)$('#bx_'+k).value=m&&m[k]!=null?fmt(m[k]):'';$('#bmore').open=!!m&&MEAS_EXTRA.some(([k])=>m[k]!=null);
  $('#b_n').value=m?.n||'';$('#berr').textContent='';showPrevious(m);C.openOv($('#bv'));(C.mob.matches?$('#bvt'):$('#b_w')).focus({preventScroll:true})}
export function initBody(ctx){C=ctx;
initMoreMeasurements();
const sheet=$('#bv'),form=$('#bform'),note=$('#b_n').closest('label'),extra=$('#bmore');
sheet.classList.add('ds','ux-measurement-editor');
form.querySelector('.bform').classList.add('ux-measurement-main');
$('#b_d').closest('label').classList.add('ux-measurement-date');
note.classList.add('ux-measurement-note');extra.before(note);
const fields=document.createElement('div'),footer=form.querySelector('.dfoot');
fields.className='ux-measurement-fields';
const content=[...form.children].filter(el=>el!==footer&&!el.matches('#bvt,.x'));
footer.before(fields);fields.append(...content);
$('#b_d').addEventListener('change',()=>{if(!bEdit)showPrevious(null)});
const cancel=$('#bcancel');form.querySelector('[type=submit]').after(cancel);

const period=$('#bper'),empty=document.createElement('section'),hint=document.createElement('p');
empty.id='uxBodyEmpty';empty.className='panel ux-body-empty';empty.hidden=true;period.after(empty);
$('#bwarn').addEventListener('click',e=>{if(e.target.closest('[data-food-goal]'))C.openFoodGoal()});
empty.addEventListener('click',e=>{if(e.target.closest('[data-body-empty-add]'))openB(null)});
hint.id='uxBodyOne';hint.className='note';hint.textContent=text('Пока один замер. Изменение появится после второго.');hint.hidden=true;$('#bw').closest('.fig').after(hint);
const table=$('#btb').closest('.tscroll'),title=table.closest('.brec').querySelector('h3');
table.dataset.open='1';table.removeAttribute('style'); // свой «Показать все» вместо общего обрезания таблиц
title.id='uxBodyRecords';title.textContent=text('Записи за период');table.setAttribute('role','region');table.setAttribute('aria-labelledby',title.id);table.tabIndex=0;
const presets=period.querySelector('.chips');for(const [id,label] of [['30','Месяц'],['7','Неделя']]){
  const newButton=document.createElement('button');newButton.type='button';newButton.dataset.bp=id;newButton.className='chip';newButton.textContent=text(label);presets.prepend(newButton);
}
period.setAttribute('aria-label',text('Период'));period.querySelector('.pbl').textContent=text('Период');
for(const [id,label] of [['91','3 месяца'],['365','Год'],['all','Всё время'],['custom','Свои даты']])presets.querySelector('[data-bp="'+id+'"]').textContent=text(label);
presets.classList.remove('chips','seg2');presets.classList.add('seg');presets.setAttribute('data-exclusive','');
for(const b of presets.children)b.classList.remove('chip');
const select=document.createElement('select');select.id='bpsel';select.setAttribute('aria-label',text('Период'));
select.innerHTML=[...presets.children].map(b=>`<option value="${b.dataset.bp}">${esc(`${text('Период')}: ${b.textContent.toLowerCase()}`)}</option>`).join('');
period.append(select);
select.addEventListener('change',()=>presets.querySelector(`[data-bp="${select.value}"]`).click());
$('#ball').addEventListener('click',e=>{e.currentTarget.closest('.brec').classList.add('all')});
$('#bper').addEventListener('click',e=>{const b=e.target.closest('[data-bp]');if(!b)return;bPer=b.dataset.bp;try{localStorage.setItem('lia_bper',bPer)}catch(x){}delete $('#bw').dataset.drawn;renderBody()});
for(const id of ['bp_f','bp_t'])$('#'+id).addEventListener('change',()=>{bpF=$('#bp_f').value;bpT=$('#bp_t').value;delete $('#bw').dataset.drawn;renderBody()});
$('#bextra').innerHTML=MEAS_EXTRA.map(([k,t])=>`<label class="f">${esc(t)}<span class="bunit"><input aria-label="${esc(t)}, см" autocomplete="off" id="bx_${k}" inputmode="decimal"><i aria-hidden="true">см</i></span></label>`).join('');
$('#badd').onclick=()=>openB(null);$('#bcancel').onclick=()=>C.dismiss($('#bv'));
$('#btb').addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;
  if(t.dataset.bopen!=null){const open=t.closest('tr').classList.toggle('open');t.setAttribute('aria-expanded',String(open));return}
  if(t.dataset.be)openB(C.B().find(m=>m.id===t.dataset.be));
  else if(t.dataset.bd){const m=C.B().find(x=>x.id===t.dataset.bd);if(!m)return;if(!C.change({t:'bdel',id:m.id}))return;
    C.flash(`Замер ${dShort(m.date)} удалён`,{label: 'Вернуть',fn:()=>{C.change({t:'bup',m});C.receipt('Замер восстановлен')}})}});
$('#bform').addEventListener('submit',e=>{e.preventDefault();const date=$('#b_d').value;
  const read=(id,k)=>{
    const raw=$('#'+id).value,old=bEdit?.[k];
    // Keep a stored measurement's full precision when a different field was edited.
    return Number.isFinite(old)&&raw===fmt(old)?old:num(raw);
  };
  const note=$('#b_n').value,m={date,...Object.fromEntries(mainFields.map(([id,k])=>[k,read(id,k)])),n:note===bEdit?.n?note:note.trim()};
  for(const [k] of MEAS_EXTRA){const x=read('bx_'+k,k);if(x!=null)m[k]=x}
  if(!date){$('#berr').textContent='Укажи дату';return}
  if(MEAS_KEYS.every(k=>m[k]==null)){$('#berr').textContent='Заполни хотя бы вес или один замер';return}
  m.id=bEdit?.id||('m-'+date+'-'+Date.now().toString(36));for(const k of ['w','waist','hips','thigh'])if(m[k]==null)m[k]=null;
  if(!C.record({t:'bup',m},$('#berr')))return;C.closeOv($('#bv'));C.receipt(bEdit?'Замер обновлён':'Замер записан')});
}
