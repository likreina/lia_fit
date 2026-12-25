// Strength drill-down owns its condition selection, history and chart.
import {e1Row,esc,fmt,dShort,dLong,gymName,groups,isHold,niceTicks,plural,recsOf,sr,secT,strengthWeightType,WTL,wTxt} from './core.js';
import {tipify} from './charts-ui.js';
import {strengthComparisonHTML} from './v2/strength-overview.js';
import {ndProtectedSets} from './nd-clarify.js';
import {marksView,seriesView} from './engine-view.js';
import {profileOf,MNAME} from './muscles.js';
import {condText} from './exercises.js';
import {riskBadge,riskNote} from './health.js';
import {tr,getLang} from './i18n.js';
import {insightOf} from './summary.js';

// Вывод словами за выбранный период: что изменилось в сопоставимых подходах, или сколько данных не хватает
export const pctT=p=>`${p>0?'+':p<0?'−':''}${Math.round(Math.abs(p)*100)}%`;
function insightHTML(g,periodRows){
  const I=insightOf(periodRows.filter(r=>!r.arch),g.weighted);if(!I)return '';let main,sub='';
  if(I.kind==='need')main=I.need>1?'Пока не с чем сравнить: нужны ещё две сопоставимые тренировки.':'Для сравнения нужна ещё одна тренировка с тем же числом повторов.';
  else if(I.kind==='reps'&&isHold(g.ex))main=I.to>I.from?`Время удержания выросло: с ${secT(I.from)} до ${secT(I.to)} (${pctT(I.pct)}).`:I.to<I.from?`Время удержания стало меньше: с ${secT(I.from)} до ${secT(I.to)} (${pctT(I.pct)}).`:`Время удержания то же: ${secT(I.to)}.`;
  else if(I.kind==='reps')main=I.to>I.from?`Повторов в подходе стало больше: с ${I.from} до ${I.to} (${pctT(I.pct)}).`:I.to<I.from?`Повторов в подходе стало меньше: с ${I.from} до ${I.to} (${pctT(I.pct)}).`:`Повторов в подходе столько же: ${I.to}.`;
  else if(I.kind==='flat')main=`Рабочий вес при ${I.reps} повторах не меняется последние 3 тренировки — ${fmt(I.to)} кг. Попробуй добавить повтор или немного веса.`;
  else main=I.to>I.from?`Рабочий вес при ${I.reps} повторах вырос с ${fmt(I.from)} до ${fmt(I.to)} кг: ${pctT(I.pct)}.`:I.to<I.from?`Рабочий вес при ${I.reps} повторах снизился с ${fmt(I.from)} до ${fmt(I.to)} кг: ${pctT(I.pct)}.`:`Рабочий вес при ${I.reps} повторах держится на ${fmt(I.to)} кг.`;
  if(I.kind==='weight'||I.kind==='flat')sub='Сравниваем одинаковое число повторов в одном варианте упражнения.';
  const cls=I.kind==='weight'&&I.to>I.from||I.kind==='reps'&&I.to>I.from?'up':I.kind==='need'?'need':I.to<I.from?'down':'flat';
  return `<div class="insight ${cls}" role="note"><p>${esc(main)}</p>${sub?`<p class="note">${esc(sub)}</p>`:''}${g.weighted?'<p class="note">≈1ПМ — примерная оценка по подходам до 10 повторов.</p>':''}</div>`}
// П-5: факты прогресса гравитрона от ядра (metrics.progressFacts) — каждый отдельно, без общего процента
function assistHTML(A){
  const up=A.facts.some(f=>f.dir>0),down=A.facts.some(f=>f.dir<0),one=A.facts.length===1&&A.facts[0].kind==='none';
  const cls=one||!A.facts.length?'need':up&&!down?'up':down&&!up?'down':'flat';
  const cap=t=>t.charAt(0).toUpperCase()+t.slice(1);
  const main=A.facts.length?`<ul class="facts">${A.facts.map(f=>`<li>${esc(cap(f.text))}</li>`).join('')}</ul>`:`<p>${esc(tr('За выбранный период нет тренировок для этого варианта.'))}</p>`;
  return `<div class="insight ${cls}" role="note">${main}<p class="note">${esc('Чем меньше помощь гравитрона, тем тяжелее упражнение. Сравниваем минимальную помощь при том же или большем числе повторов. Подходы и повторы показываем отдельно.')}</p>${A.prelim?`<p class="note">${esc('Уточни оборудование или тренажёр. Пока сравнение предварительное.')}</p>`:''}</div>`}
export function createStrengthDetail({root,getState,gRange,gKey,setHTML,RM,jumpWorkout}){
let serSel=null,serFor=null,serGym=null;
function renderDetail(g,scope){
  const {workouts:W,muscles:M,gym:gymF,canWrite}=getState();
  if(scope===undefined) scope=gymF==='Все'?g:groups(W.filter(w=>w.gym===gymF)).find(x=>x.key===g?.key);
  const el=root;
  if(!g){setHTML(el,'<div class="empty">Выбери упражнение слева</div>');el._k=null;return}
  // Records and comparison follow the gym; the table retains global family history.
  if(g.key!==serFor||gymF!==serGym){serFor=g.key;serGym=gymF;serSel=null}
  const series=scope?.series||[],scopedRows=scope?.rows||[],all=g.rows,nAmb=all.filter(r=>r.amb).length,ndCanBulk=canWrite&&!all.some(r=>r.amb&&ndProtectedSets(r));
  const nD=x=>new Set(x.rows.map(r=>r.date)).size,cs=series.find(x=>x.ck===serSel)||[...series].sort((a,b)=>nD(b)-nD(a))[0];
  const rs=cs?scopedRows.filter(r=>r.ck===cs.ck&&!r.amb).map(r=>r.asW?{...r,w:0}:r):scopedRows;
  const serL=x=>{const r=x.rows[x.rows.length-1];return [r.ex,condText(r),r.ck.includes('|g:')?gymName(r.gym):''].filter(Boolean).join(' · ')};
  const serH=series.length>1?`<div class="serch ex-card" role="group" aria-label="Условия выполнения"><h4 class="sub">Условия для сравнения</h4><div class="chips">${series.map(x=>`<button type="button" class="chip" data-ser="${esc(x.ck)}" aria-pressed="${x===cs}">${esc(serL(x))} <span class="ser-n"><small>${x.rows.length}</small> зап.</span></button>`).join('')}</div></div>`:'';
  // доли мышц — у конкретного упражнения выбранного ряда, а не у названия семейства
  const mEx=cs?cs.rows[cs.rows.length-1].ex:g.ex,prof=profileOf(mEx,M);
  const [gF,gT]=gRange(),rsP=rs.filter(r=>r.date>=gF&&r.date<=gT);
  // П-5: гравитрон — одна история при любой помощи; прогресс и рекорды считает ядро (помощь и повторы)
  const SV=cs?seriesView(W,rs,{from:gF,to:gT}):null,AV=SV&&cs.rows.some(r=>r.asW)?SV:null;
  // П-6: отметки смены условий по всей истории упражнения за период (ядро: metrics.markLines)
  const MK=marksView(W,all,{from:gF,to:gT}),mkH=MK.length?`<h4 class="sub">${esc('Смена условий')}</h4><ul class="marks">${MK.slice(0,3).map(m=>`<li><b>${esc(dShort(m.date))}</b> ${m.lines.map(l=>`<span>${esc(l)}</span>`).join(' · ')}</li>`).join('')}</ul>${MK.length>3?`<p class="note">${esc('Ещё смен условий за период: '+(MK.length-3))}</p>`:''}`:'';
  const envFor=r=>SV?.env.find(x=>x.r===r.r&&x.exactAt>r.r&&x.v>r.w+1e-9);
  const fallbackInsight=AV?assistHTML(AV):insightHTML(g,rsP);
  const primaryInsight=!AV&&SV?.comparison.length?strengthComparisonHTML(SV.comparison):fallbackInsight;
  const ins=serH+'<div class="ex-card">'+(AV?primaryInsight:primaryInsight+(SV?.prelim&&g.weighted?`<p class="note">${esc('Уточни оборудование или тренажёр. Пока сравнение предварительное.')}</p>`:''))+mkH+(nAmb?`<p class="note">${nAmb} ${plural(nAmb,'запись','записи','записей')} с неуточнённым числом гантелей — в истории, но не в расчётах силы и рекордах. Уточни их через «Изменить»${ndCanBulk?' или сразу для всех таких записей этого упражнения':''}.</p>${ndCanBulk?`<p class="acts2 nd-all"><button type="button" class="ghost sm" data-ndall="1" data-ndex="${esc(g.ex)}">${esc(tr('Все — одна гантель'))}</button><button type="button" class="ghost sm" data-ndall="2" data-ndex="${esc(g.ex)}">${esc(tr('Все — две гантели'))}</button></p>`:''}`:'')+'</div>';
  const html=`<button type="button" class="back ghost" data-back>← Все упражнения</button><h2>${esc(g.ex)}${riskBadge(g.ex)} <span class="tag" title="${esc(g.gyms.map(gymName).join(', '))}">${esc(g.gyms.length>1?`${g.gyms.length} ${g.gyms.length%10>=2&&g.gyms.length%10<=4&&(g.gyms.length%100<12||g.gyms.length%100>14)?'зала':'залов'}`:g.gyms[0]||'')}</span></h2>${riskNote(g.ex)}
  <div class="mus">${prof?Object.entries(prof.m).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<span class="mchip" style="--w:${v}">${esc(MNAME[k])} <b>${v}%</b></span>`).join(''):'<span class="flag">Мышцы не размечены — тоннаж не считается</span>'}${prof?.custom?'<span class="note">своя разметка</span>':''}<span class="mus-acts">${canWrite?`<button type="button" class="ghost sm" data-mued="${esc(mEx)}">${prof?'Изменить мышцы':'Задать мышцы'}</button>`:''}<button type="button" class="ghost sm" data-tq="${esc(g.ex)}">Техника</button>${getLang()==='ru'&&g.weighted&&!AV?`<button type="button" class="ghost sm" data-sharing="growth" data-ex="${esc(g.ex)}">Поделиться</button>`:''}</span></div>
  ${ins}
  <div class="ex-card">${AV&&AV.records.length?`<h4 class="sub">Наименьшая помощь на каждое число повторов</h4><div class="recs">${AV.records.map(r=>`<div><span>${r.r} повт.</span><b>${esc(fmt(r.v))} кг</b><small>${esc(dShort(r.date))}</small></div>`).join('')}</div>`:''}
  ${g.weighted&&!AV?`<h4 class="sub">Лучший вес на каждое число повторов</h4><div class="recs">${recsOf(rs.some(r=>!r.arch)?rs.filter(r=>!r.arch):rs).map(r=>`<div><span>${r.r} повт.</span><b>${esc(wTxt(r))}</b><small>${esc(dShort(r.date))} · ${esc(gymName(r.gym))}</small>${(e=>e?`<small class="env">${esc(`На ${r.r}+ повт.: ${fmt(e.v)} кг × ${e.exactAt}`)}</small>`:'')(envFor(r))}</div>`).join('')}</div>`:''}</div>
  <div class="ex-card">${g.weighted&&!AV&&rsP.some(r=>r.w>0&&r.r>0&&r.r<=10)?'<h4 class="sub">≈1ПМ по тренировкам</h4>':''}
  ${rsP.length?`<div class="legend"><span><i class="dot"></i>${AV?'наименьшая помощь за тренировку, кг (меньше — тяжелее)':g.weighted?(rsP.some(r=>r.w>0&&r.r>0&&r.r<=10)?'сила за тренировку (≈1ПМ), кг':'рабочий вес, кг (подходы длиннее 10 повторов — без ≈1ПМ)'):isHold(g.ex)?'секунд удержания':'повторов в подходе'}</span><span><i class="dot rec"></i>рекорд</span><span><i></i>тренд: среднее за 3 тренировки</span></div>
  <div class="fig"><svg id="ch" role="group" aria-label="График прогресса"></svg></div>`:`<p class="note ux-strength-period-empty" role="status">${esc(tr('За выбранный период нет тренировок для этого варианта.'))}</p>`}
  ${g.weighted||rsP.length?`${g.weighted&&!AV?'<p class="note">Формула Бжицки, подходы до 10 повторов. Нажми на точку — откроется тренировка.</p><details class="ex-how"><summary>Как это считается</summary>':''}<p class="note">${g.weighted&&!AV?'Единое правило: ≈1ПМ — оценка максимума на один повтор по формуле Бжицки (вес × 36 / (37 − повторы)). Считаем её только по подходам до 10 повторов; подходы на 11 и больше в ≈1ПМ не входят, у них свои рекорды — лучший вес на это число повторов. Реально поднятый вес — факт, ≈1ПМ — оценка. ':''}${rsP.length?'На отдельные точки влияет число повторов. Линия показывает общую динамику.':''}</p>${g.weighted&&!AV?'</details>':''}`:''}${rsP.length&&!(g.weighted&&!AV)?'<p class="note">Нажми на точку — откроется эта тренировка в журнале.</p>':''}
  </div><div class="ex-card"><h4 class="sub rec-h">Записи <span>${all.length}</span></h4><div class="tscroll"><table><thead><tr><th>Дата</th><th>Зал</th><th class="n">Подходы</th><th class="n">Вес</th><th class="n">≈1ПМ</th><th>Пометка</th><th></th></tr></thead><tbody>${(()=>{let yp='';const rows=[...all].reverse(),years=new Set(rows.map(r=>r.date.slice(0,4))).size>1;return rows.map((r,i)=>(years&&r.date.slice(0,4)!==yp?`<tr class="yr${i>4?' xrow':''}"><th colspan="7" scope="rowgroup">${esc(yp=r.date.slice(0,4))}</th></tr>`:'')+`<tr class="${r.arch?'arch':''}${i>4?' xrow':''}"><td class="d">${r.date.slice(8,10)}.${r.date.slice(5,7)}</td><td>${esc(gymName(r.gym))}</td><td class="n">${esc(sr(r))}</td><td class="n">${esc(wTxt(r)||'—')}</td><td class="n">${r.asW||r.amb?'<span title="'+(r.asW?'В гравитроне указан вес помощи. Расчётный максимум здесь не применяется.':'Для расчёта максимума укажи количество гантелей.')+'">—</span>':e1Row(r)?esc(fmt(Math.round(e1Row(r)*10)/10)):'<span title="Для 11 и более повторов сравниваем рабочий вес.">—</span>'}</td><td class="${/ПРОВЕРЬ/.test(r.n||'')?'flag':''}">${esc([r.v,r.l,r.n].filter(Boolean).join(' · '))}</td><td class="acts2">${canWrite?`<button type="button" data-ie="${esc(r.wid)}" data-ii="${r.ii}" data-iex="${esc(r.ex)}" aria-label="Изменить запись от ${esc(dShort(r.date))}">Изменить</button>`:''}</td></tr>`).join('')})()}</tbody></table></div>${all.length>5?`<button type="button" class="lnk ux-strength-more" data-allrec>${esc(tr('Все записи'))} · ${all.length} ›</button>`:''}</div>`;
  if(el._h===html&&el._gp===gKey())return;const sameK=el._k===g.key&&el._gp===gKey();el._k=g.key;el._gp=gKey();
  if(!sameK&&!RM()){el.classList.remove('fade');void el.offsetWidth;el.classList.add('fade')}
  setHTML(el,html);
  if(window._ro)window._ro.disconnect();
  const svg=el.querySelector('#ch');if(!svg)return;if(sameK)svg.dataset.drawn=1;
  const pts=[];const byWorkout=new Map();
  if(AV)for(const a of AV.points)pts.push({date:a.date,wid:a.wid,as:a.as,r:a.r,lab:a.sets+'×'+a.r,arch:!!a.arch});
  else for(const r of rsP){const key=r.wid||r.date,p=byWorkout.get(key);
    if(!p){const n={date:r.date,wid:r.wid,w:r.w,r:r.r,wt:strengthWeightType(r),lab:sr(r),e:e1Row(r),arch:!!r.arch};byWorkout.set(key,n);pts.push(n)}
    else{p.lab+=' + '+sr(r);if((r.w||0)>(p.w||0)){p.w=r.w;p.r=r.r;p.wt=strengthWeightType(r)}p.e=Math.max(p.e||0,e1Row(r)||0)||null}}
  // график: точки — сила (≈1ПМ) каждой тренировки (без веса — повторы), линия — тренд
  // (среднее за 3 последние тренировки): видно направление, даже когда вес и повторы меняются
  const byW=!AV&&g.weighted&&!pts.some(p=>p.e>0);if(byW)for(const p of pts)p.e=p.w>0?p.w:null; // только длинные подходы — график по рабочему весу, без ≈1ПМ (R-02)
  if(byW)svg.setAttribute('aria-label',tr('График рабочего веса, кг'));
  // гравитрон: точка — наименьшая помощь за тренировку; рекорд — меньше помощи, чем раньше
  const val=p=>AV?p.as:g.weighted?p.e:p.r;
  pts.forEach((p,slot)=>{p.slot=slot});
  const P=pts.filter(p=>AV?p.as!=null:g.weighted?p.w>0&&p.e>0:p.r>0);
  let selected=0;
  let best=null;P.forEach(p=>{if(p.arch)return;const v=val(p);p.rec=best!=null&&(AV?v<best-1e-9:v>best+1e-9&&best>0);best=best==null?v:AV?Math.min(best,v):Math.max(best,v)});
  P.forEach((p,i)=>{const win=P.slice(Math.max(0,i-2),i+1);p.tr=win.reduce((s,x)=>s+val(x),0)/win.length});
  const pointX=(p,width)=>{const left=width<520?34:44,right=14;return pts.length===1?(left+width-right)/2:left+p.slot*(width-left-right)/(pts.length-1)};
  const draw=()=>{
    const Wd=svg.clientWidth,H=svg.clientHeight;if(!Wd)return;
    const small=Wd<520,L=small?34:44,R=14,T=28,B=small?34:48;
    if(!P.length){svg.innerHTML='';return}
    const vs=P.flatMap(p=>[val(p),p.tr]);
    let lo=Math.min(...vs),hi=Math.max(...vs);if(lo===hi){lo-=1;hi+=1}const pad=(hi-lo)*.08;lo=Math.max(0,lo-pad);hi+=pad;const nt=niceTicks(lo,hi,5,!(g.weighted||AV));lo=nt.lo;hi=nt.hi;
    const x=i=>pointX(P[i],Wd);
    const y=v=>T+(1-(v-lo)/(hi-lo))*(H-T-B);
    let s='';
    for(const v of nt.ticks){const yy=y(v);s+=`<line x1="${L}" x2="${Wd-R}" y1="${yy}" y2="${yy}" stroke="var(--line)"/><text x="${L-6}" y="${yy+4}" text-anchor="end" font-size="12" fill="var(--mute)">${esc(fmt(v))}</text>`}
    const step=Math.max(1,Math.ceil(P.length/Math.floor((Wd-L-R)/(small?40:52))));
    const an=svg.dataset.drawn?'':' ';svg.dataset.drawn=1;
    if(P.length>1)s+=`<path class="${an?'ln':''}" pathLength="1" d="${P.map((p,i)=>(i&&p.slot===P[i-1].slot+1?'L':'M')+x(i)+' '+y(p.tr)).join('')}" fill="none" stroke="var(--acc)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`;
    P.forEach((p,i)=>{const cx=x(i),cy=y(val(p)),last=i===P.length-1,lab=p.rec||last;
      s+=`<g data-chart-point="${i}" role="link" tabindex="${i===selected?0:-1}" aria-label="${esc(dLong(p.date)+' · '+p.lab+' · '+fmt(Math.round(val(p)*10)/10)+(g.weighted||AV?' '+tr('кг'):''))}"><circle class="${an?'pt':''}${p.arch?' parch':''}" style="--i:${i}" cx="${cx}" cy="${cy}" r="${p.rec?(small?5:6):(small?3.5:4)}" fill="${p.rec?'var(--plum)':'var(--card)'}" stroke="var(--plum)" stroke-width="2"/>${lab?`<text x="${cx}" y="${cy-11}" text-anchor="${last&&P.length>1?'end':'middle'}" font-size="12" font-weight="700" fill="var(--ink)">${esc(fmt(Math.round(val(p)*10)/10))}</text>`:''}</g>`;
      if(i%step===0||i===P.length-1&&step===1){s+=`<text x="${cx}" y="${H-B+18}" text-anchor="middle" font-size="12" fill="var(--mute)">${esc(dShort(p.date))}</text>`;if(!small)s+=`<text x="${cx}" y="${H-B+34}" text-anchor="middle" font-size="11" fill="var(--mute)">${esc(p.lab.length>9?p.lab.slice(0,8)+'…':p.lab)}</text>`}
    });
    svg.innerHTML=s+'<g class="hov"></g>';
    const showPoint=tipify(svg,P.map((p,i)=>{
      const weight=p.w>0?fmt(p.w)+' кг'+(WTL[p.wt]||''):'';
      const fact=weight?(byW?`<br>${esc(tr('Рабочий вес: '+weight))}`:` · ${esc(weight)}`):'';
      // In fallback mode p.e is the chart ordinate in actual kg, not an estimate.
      const estimate=AV?`<br>${esc('Помощь: '+fmt(p.as)+' кг')}`:g.weighted&&!byW?`<br>≈1ПМ ${esc(fmt(Math.round(p.e*10)/10))} кг`:'';
      return {x:x(i),ys:[{y:y(val(p)),c:'var(--plum)'}],html:`<b>${esc(dLong(p.date))}</b>${p.rec?' · рекорд':''}${p.arch?' · архив':''}<br>${esc(p.lab)}${fact}${estimate}<br><span>тренд ${esc(fmt(Math.round(p.tr*10)/10))}${g.weighted||AV?' кг':''}</span>`};
    }),T,H-B);
    const links=[...svg.querySelectorAll('[data-chart-point]')];
    for(const [i,link] of links.entries()){
      link.onfocus=()=>{links[selected]?.setAttribute('tabindex','-1');selected=i;link.setAttribute('tabindex','0');showPoint(i)};
      link.onblur=()=>svg._hide();
      link.onkeydown=e=>{
        if(e.key==='Enter'){e.preventDefault();if(P[i].wid)jumpWorkout(P[i].wid);return}
        const dest={ArrowLeft:Math.max(0,i-1),ArrowRight:Math.min(P.length-1,i+1),Home:0,End:P.length-1}[e.key];
        if(dest!==undefined){e.preventDefault();links[dest].focus()}
      };
    }
  };
  // точка графика → эта тренировка в журнале
  svg.onclick=e=>{if(!P.length)return;const r=svg.getBoundingClientRect(),mx=e.clientX-r.left,Wd=svg.clientWidth;
    const picked=P.reduce((best,p)=>Math.abs(pointX(p,Wd)-mx)<Math.abs(pointX(best,Wd)-mx)?p:best);if(picked.wid)jumpWorkout(picked.wid)};
  svg.style.cursor='pointer';
  window._ro=new ResizeObserver(draw);window._ro.observe(svg);
}

return {render:renderDetail,select:ck=>{serSel=ck;}};
}
