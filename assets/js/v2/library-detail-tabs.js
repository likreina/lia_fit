import {esc} from '../core.js';
import {getLang,tr} from '../i18n.js';
import {MNAME} from '../muscles.js';
import {libraryDiaryHTML} from './library-diary-view.js';

const $=s=>document.querySelector(s);
const keys=['technique','muscles','diary'];
const labels={
  ru:['Карточка упражнения','Техника','Мышцы','В журнале','Доли — приблизительная оценка мышечной нагрузки.','Для этого упражнения мышцы пока не размечены.'],
  en:['Exercise card','Technique','Muscles','In the diary','Muscle shares are estimates of the training load.','Muscles have not been mapped for this exercise yet.'],
  de:['Übungskarte','Technik','Muskeln','Im Tagebuch','Die Anteile sind eine Schätzung der Muskelbelastung.','Für diese Übung sind noch keine Muskeln zugeordnet.'],
};

export function initLibraryDetailTabs() {
  const card=$('#tqv'), figure=$('#tqill'), grid=card.querySelector('.tqgrid');
  const body=$('#tqbody'), info=$('#tqinfo'), youtube=$('#tqyt'), video=card.querySelector('.tqvid');
  const safety=card.querySelector('.dlg > p.note:last-child');
  const original=[figure,grid,youtube,video,safety].filter(Boolean);
  const home=document.createComment('library detail panel home');
  figure.before(home);
  const root=document.createElement('div');
  root.id='libraryDetailTabs'; root.hidden=true;
  const l=labels[getLang()]||labels.en;
  root.innerHTML=`<div class="ux19-detail-tabbar" role="tablist" aria-label="${esc(l[0])}" translate="no">
    ${keys.map((k,i)=>`<button type="button" id="ux19-tab-${k}" role="tab" data-ux19-tab="${k}" aria-controls="ux19-panel-${k}">${esc(l[i+1])}</button>`).join('')}
  </div>${keys.map(k=>`<section id="ux19-panel-${k}" role="tabpanel" aria-labelledby="ux19-tab-${k}" tabindex="0"></section>`).join('')}`;
  home.after(root);
  const bar=root.querySelector('[role=tablist]');
  const tabs=keys.map(k=>$('#ux19-tab-'+k)), panels=keys.map(k=>$('#ux19-panel-'+k));
  const muscleCopy=document.createElement('div');
  muscleCopy.className='ux19-detail-muscle-copy';
  let current=0, library=false, returning=null;
  function select(i,focus=false) {
    current=i;
    for(const [j,t] of tabs.entries()){
      t.tabIndex=i===j?0:-1;
      t.setAttribute('aria-selected',String(i===j));
      panels[j].hidden=i!==j;
    }
    if(library)card.dataset.libraryPanel=keys[i];
    if(focus)tabs[i].focus();
  }
  bar.addEventListener('click',e=>{
    const i=tabs.indexOf(e.target.closest('[role=tab]'));
    if(i>=0)select(i,true);
  });
  root.addEventListener('click',e=>{
    const a=e.target.closest('#ux19-panel-diary a[data-ux19-out]');
    if(!a||e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||history.state?.ov!=='tqv')return;
    returning={hash:location.hash,step:history.state.shellStep,dest:a.hash};
  });
  bar.addEventListener('keydown',e=>{
    if(!e.target.closest('[role=tab]')||e.isComposing||e.altKey||e.metaKey||e.ctrlKey)return;
    const dir=getComputedStyle(bar).direction==='rtl'?-1:1;
    let i=current;
    if(e.key==='ArrowRight')i=(i+dir+tabs.length)%tabs.length;
    else if(e.key==='ArrowLeft')i=(i-dir+tabs.length)%tabs.length;
    else if(e.key==='Home')i=0;
    else if(e.key==='End')i=tabs.length-1;
    else return;
    e.preventDefault();select(i,true);
  });
  return function update({inside,ex,profile,musRoles,workouts}) {
    if(inside!==library) {
      library=inside;
      if(library) {
        panels[0].append(...[figure,info,youtube,video,safety].filter(Boolean));
        panels[1].append(body,muscleCopy);
        grid.hidden=true;
      } else {
        grid.append(body,info);
        grid.hidden=false;
        home.after(...original);
        delete card.dataset.libraryPanel;
      }
      root.hidden=!library;
    }
    if(!library)return;
    const on=card.classList.contains('on')&&!card.classList.contains('out');
    const back=!on&&returning?.hash===location.hash&&returning.step===history.state?.shellStep;
    if(!on&&!back)returning=null;
    select(on?current:back?2:0);
    muscleCopy.innerHTML=profile?`<div class="ux19-muscle-groups">${musRoles(profile.m).map(([name,rows])=>`<div>
      <h3>${esc(name)}</h3><ul>${rows.filter(([,v])=>Number.isFinite(v)&&v>=0&&v<=100).map(([k,v])=>`<li>
        <span>${esc(MNAME[k]||k)}</span><progress max="100" value="${v}" aria-label="${esc(tr(MNAME[k]||k))}"></progress><small>${v}%</small>
      </li>`).join('')}</ul></div>`).join('')}</div><p class="note" translate="no">${esc(l[4])}</p>`
      :`<p class="empty" translate="no">${esc(l[5])}</p>`;
    panels[2].innerHTML=libraryDiaryHTML(workouts,ex);
    if(back) {
      const from=[...panels[2].querySelectorAll('a[data-ux19-out]')].find(a=>a.hash===returning.dest)||tabs[2];
      requestAnimationFrame(()=>{
        if(card.classList.contains('on')&&!card.classList.contains('out')&&root.contains(from)&&
          (document.activeElement===$('#tqvt')||document.activeElement===document.body))from.focus();
      });
    }
  };
}
