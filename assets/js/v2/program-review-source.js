// Archive 04: compare extracted names with the existing review fields, without another draft.
import {esc} from '../core.js';
import {locale,t,tr} from '../i18n.js';

const strings={
  ru:{title:'Текст из источника',description:'Названия, извлечённые из источника. Это не копия всего документа.',go:'К упражнению: '},
  en:{title:'Source text',description:'Names extracted from the source. This is not a copy of the full document.',go:'Go to exercise: '},
  de:{title:'Text aus der Quelle',description:'Aus der Quelle gelesene Namen. Dies ist keine Kopie des vollständigen Dokuments.',go:'Zur Übung: '},
};
const copy=()=>strings[locale()]||strings.en;
const keyFor=row=>row?`${row.closest('[data-di]')?.dataset.di}:${row.dataset.ii}`:'';
const listKey=target=>target?.closest('[data-ux09-source]')?.dataset.ux09Source||'';

export function initProgramReviewSource(days) {
  const group=days.closest('#pg_more'), grid=document.createElement('div'), pane=document.createElement('details');
  grid.className='ux09-review-grid';
  pane.className='ux09-source-pane ds';
  pane.id='pgReviewSource';
  pane.hidden=true;
  group.before(grid);
  grid.append(pane,group);
  const desktop=matchMedia('(min-width:1024px)');
  let selected='',marked=null,mirrored=null;
  desktop.addEventListener('change',()=>{if(!pane.hidden)pane.open=desktop.matches});
  function select(key,row) {
    if(pane.hidden||!key||!row)return;
    if(key===selected&&marked===row&&mirrored?.isConnected)return;
    marked?.removeAttribute('data-ux09-current');
    mirrored?.removeAttribute('aria-current');
    selected=key;
    mirrored=pane.querySelector(`[data-ux09-source="${key}"]`);
    marked=mirrored?row:null;
    if(!marked)return;
    marked.dataset.ux09Current='';
    mirrored.setAttribute('aria-current','true');
    if(!pane.open)return;
    const list=pane.querySelector('.ux09-source-scroll');
    const from=list.getBoundingClientRect(),to=mirrored.getBoundingClientRect();
    if(to.bottom>from.bottom)list.scrollTop+=to.bottom-from.bottom;
    else if(to.top<from.top)list.scrollTop+=to.top-from.top;
  }
  days.addEventListener('focusin',e=>{
    const field=e.target, row=field.closest('tr[data-ii]');
    select(keyFor(row),row);
    if(!desktop.matches||pane.hidden||!field.matches('input,button'))return;
    const clip=field.closest('.tscroll');
    if(!clip||clip.scrollWidth<=clip.clientWidth)return;
    // Only pan the existing table: do not move the page or resize/edit a field.
    const view=clip.getBoundingClientRect(),control=field.getBoundingClientRect();
    const x=view.left+clip.clientLeft, delta=control.right-(x+clip.clientWidth)+4;
    if(delta>0)clip.scrollLeft+=delta;
    else if(control.left<x+4)clip.scrollLeft+=control.left-x-4;
  });
  pane.addEventListener('click',e=>{
    const key=listKey(e.target);
    if(!/^\d+:\d+$/.test(key))return;
    const [di,ii]=key.split(':');
    const row=days.querySelector(`[data-di="${di}"] tr[data-ii="${ii}"]`);
    select(key,row);
    if(row){group.open=true;row.querySelector('.pg_ex')?.focus()}
  });
  return (draft,reset=false)=>{
    const c=copy(), isReview=!draft.id;
    const blocks=isReview?draft.days.map((day,di)=>{
      const rows=day.items.map((it,ii)=>{
        if(!it.src)return '';
        return `<li><button type="button" class="ux09-source-row" data-ux09-source="${di}:${ii}"
          aria-label="${esc(c.go+it.src)}" translate="no"><span>${esc(it.src)}</span></button></li>`;
      }).join('');
      return rows?`<section><h4 translate="no">${esc(day.name||tr(`День ${di+1}`))}</h4><ol>${rows}</ol></section>`:'';
    }).join(''):'';
    const original=isReview&&draft.preview?.startsWith('blob:')?draft.preview:'';
    const hasSource=!!(isReview&&(blocks||original));
    grid.classList.toggle('ux09-has-source',hasSource);
    pane.hidden=!hasSource;
    selected='';marked=null;mirrored=null;
    if(!hasSource){pane.replaceChildren();return}
    pane.innerHTML=`<summary>${esc(c.title)}</summary>
      <p class="note">${esc(c.description)}</p>
      ${original?`<a class="btn ghost ux09-original" href="${esc(original)}" target="_blank" rel="noopener">${esc(t('Открыть исходный файл'))}</a>`:''}
      <div class="ux09-source-scroll">${blocks}</div>`;
    if(reset)pane.open=desktop.matches;
  };
}
