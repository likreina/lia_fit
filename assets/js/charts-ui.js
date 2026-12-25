// Shared responsive charts and pointer tooltips. Maintains the existing SVG rendering contract.
import {dAxis,dLong,esc,fmt,niceTicks} from './core.js';

export function tipify(svg,items,T,Bt){
  const fig=svg.parentElement;let tip=fig.querySelector('.tip');if(!tip){tip=document.createElement('div');tip.className='tip';tip.setAttribute('aria-hidden','true');fig.appendChild(tip)}
  const g=svg.querySelector('.hov');let cur=null;
  const hide=()=>{tip.classList.remove('on');if(g)g.innerHTML='';cur=null};
  const showItem=best=>{if(!best||!g)return;
    if(cur===best)return;cur=best;
    g.innerHTML=`<line x1="${best.x}" x2="${best.x}" y1="${T}" y2="${Bt}" stroke="var(--mute)" stroke-dasharray="3 4" opacity=".55"/>`+best.ys.map(p=>`<circle cx="${best.x}" cy="${p.y}" r="7" fill="${p.c}" stroke="var(--card)" stroke-width="3"/>`).join('');
    tip.innerHTML=best.html;const tw=tip.offsetWidth,th=tip.offsetHeight,W0=svg.clientWidth;
    const top=Math.min(...best.ys.map(p=>p.y));let tx=Math.max(0,Math.min(W0-tw,best.x-tw/2)),ty=top-th-14;if(ty<-6)ty=top+16;
    tip.style.transform=`translate(${tx}px,${ty}px)`;tip.classList.add('on')};
  const show=e=>{const mx=e.clientX-svg.getBoundingClientRect().left;showItem(items.reduce((best,it)=>!best||Math.abs(it.x-mx)<Math.abs(best.x-mx)?it:best,null))};
  svg.onpointermove=show;svg.onpointerdown=show;svg.onpointerleave=e=>{if(e.pointerType==='mouse')hide()};svg._hide=hide;hide();return i=>showItem(items[i])}
export function installChartDismiss(root=document){
  root.addEventListener('pointerdown',e=>{if(!e.target.closest('.fig'))for(const s of root.querySelectorAll('.fig>svg'))s._hide&&s._hide()});
}

export function lineChart(svg,series,unit){
  const draw=()=>{const Wd=svg.clientWidth,H=svg.clientHeight;if(!Wd)return;
    const plain=series.every(se=>se.plain),small=Wd<520,L=plain?8:small?34:42,R=plain?8:16,T=plain?10:22,Bm=30;
    const all=series.flatMap(se=>se.pts);if(!all.length){svg.innerHTML=`<text x="${Wd/2}" y="${H/2}" text-anchor="middle" fill="var(--mute)" font-size="14">Пока нет данных</text>`;return}
    const ts=all.map(p=>Date.parse(p.d));let t0=Math.min(...ts),t1=Math.max(...ts);if(t0===t1){t0-=864e5;t1+=864e5}
    // ось времени с «разрывами»: перерыв дольше 3 месяцев сжимается до 45 дней, чтобы годы без записей не съедали график
    const ud=[...new Set(all.map(p=>p.d))].sort(),eff={},brk=[];let acc=0;
    ud.forEach((d,i)=>{if(i){const dt=Date.parse(d)-Date.parse(ud[i-1]);if(dt>90*864e5){acc+=45*864e5;brk.push([ud[i-1],d])}else acc+=dt}eff[d]=acc});
    const effMax=acc||864e5*2,effOf=d=>ud.length>1?eff[d]:864e5;
    let lo=Math.min(...all.map(p=>p.v)),hi=Math.max(...all.map(p=>p.v));if(lo===hi){lo-=1;hi+=1}const pad=(hi-lo)*.06;lo-=pad;hi+=pad;const yt=niceTicks(lo,hi,5);lo=yt.lo;hi=yt.hi;
    const x=d=>L+effOf(d)/effMax*(Wd-L-R),y=v=>T+(1-(v-lo)/(hi-lo))*(H-T-Bm);
    const an=!svg.dataset.drawn;svg.dataset.drawn=1;let s='';
    for(const v of yt.ticks){const yy=y(v);s+=`<line x1="${L}" x2="${Wd-R}" y1="${yy}" y2="${yy}" stroke="var(--line)"/>`+(plain?'':`<text x="${L-6}" y="${yy+4}" text-anchor="end" font-size="12" fill="var(--mute)">${esc(fmt(v))}</text>`)}
    for(const [a,b] of brk){const xm=(x(a)+x(b))/2;s+=`<rect x="${xm-7}" y="${T}" width="14" height="${H-T-Bm}" fill="var(--card)" opacity=".65"/><text x="${xm}" y="${H-Bm+4}" text-anchor="middle" font-size="13" fill="var(--mute)">⫽</text>`}
    const ds=[...new Set(all.map(p=>p.d))].sort(),nt=Math.max(2,Math.floor((Wd-L-R)/(small?58:70)));
    const st=Math.max(1,Math.ceil(ds.length/nt));let lastX=-1e9;
    ds.forEach((d,i)=>{if(i%st&&i!==ds.length-1)return;const xx=x(d);if(xx-lastX<(small?46:54))return;lastX=xx;s+=`<text x="${xx}" y="${H-8}" text-anchor="${plain&&i===0?'start':plain&&i===ds.length-1?'end':'middle'}" font-size="12" fill="var(--mute)">${esc(dAxis(d,(t1-t0)/864e5))}</text>`});
    series.forEach(se=>{if(!se.pts.length)return;
      // перерыв больше 3 месяцев — линия рвётся, между кусками тонкий пунктир (не «наклон через годы»)
      const gap=i=>i>0&&Date.parse(se.pts[i].d)-Date.parse(se.pts[i-1].d)>90*864e5;
      s+=`<path class="${an?'ln':''}" pathLength="1" d="${se.pts.map((p,i)=>(i&&!p.breakBefore&&!gap(i)?'L':'M')+x(p.d)+' '+y(p.v)).join('')}" fill="none" stroke="${se.c}" stroke-width="${se.wd||2.5}" stroke-linejoin="round" stroke-linecap="round"/>`;
      se.pts.forEach((p,i)=>{if(gap(i)&&!p.breakBefore){const a=se.pts[i-1];s+=`<line x1="${x(a.d)}" y1="${y(a.v)}" x2="${x(p.d)}" y2="${y(p.v)}" stroke="${se.c}" stroke-width="1.5" stroke-dasharray="3 6" opacity=".45"/>`}});
      const roomy=(Wd-L-R)/Math.max(1,se.pts.length-1)>=64,vs=se.pts.map(p=>p.v),vMin=Math.min(...vs),vMax=Math.max(...vs);
      se.pts.forEach((p,i)=>{const cx=x(p.d),cy=y(p.v),last=i===se.pts.length-1,first=i===0;
        s+=`<g><circle class="${an?'pt':''}" style="--i:${i}" cx="${cx}" cy="${cy}" r="${last?5:se.plain?3:3.5}" fill="${last?se.last||se.c:se.plain?se.c:'var(--card)'}" stroke="${last&&se.last||se.c}" stroke-width="2"/></g>`;
        if(se.lab&&(roomy||first||last||(!roomy&&(p.v===vMin&&vs.indexOf(vMin)===i||p.v===vMax&&vs.indexOf(vMax)===i))))s+=`<text x="${cx}" y="${cy-10}" text-anchor="${last&&!first?'end':first&&!last?'start':'middle'}" font-size="12" font-weight="${last||first?700:500}" fill="var(--ink)">${esc(fmt(p.v))}</text>`})});
    svg.innerHTML=s+'<g class="hov"></g>';
    const byD=new Map();series.forEach(se=>se.pts.forEach(p=>{if(!byD.has(p.d))byD.set(p.d,[]);byD.get(p.d).push({se,p})}));
    tipify(svg,[...byD.entries()].sort((a,b)=>a[0]<b[0]?-1:1).map(([d,arr])=>({x:x(d),ys:arr.map(o=>({y:y(o.p.v),c:o.se.c})),
      html:`<b>${esc(dLong(d))}</b>`+arr.map(o=>`<br>${o.se.name?`<i style="background:${o.se.c}"></i>${esc(o.se.name)}: `:''}${esc(fmt(o.p.v))} ${unit}`).join('')})),T,H-Bm)};
  svg._draw=draw;if(svg._ro)svg._ro.disconnect();svg._ro=new ResizeObserver(draw);svg._ro.observe(svg);
}
