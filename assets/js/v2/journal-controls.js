import {digest} from '../summary.js';
import {sumHTML,sumPDF} from '../journal-summary.js';
import {JOURNAL_PREVIEW_LIMIT} from './journal-panel-ui.js';

// Journal DOM controls and requested reports. State and history stay with the app and shell.
export function createJournalControls({query:$,root,render,getExpanded,setExpanded,setSport,
  getDiary,today,addDays,RM,setHTML}){
  function bindFilters(){
    $('#jf').addEventListener('change',render);
    $('#jt').addEventListener('change',render);
    $('#jsp').addEventListener('click',e=>{
      const b=e.target.closest('[data-jsp]');if(!b)return;
      setSport(b.dataset.jsp);setExpanded(false);render();
    });
    $('#jr').onclick=()=>{$('#jf').value='';$('#jt').value='';setExpanded(false);render()};
    $('#jall').onclick=()=>{
      setExpanded(!getExpanded());render();
      // Keep the reader at the disclosure boundary, not below the entire history.
      const target=getExpanded()?root.querySelectorAll('#wk [data-card]')[JOURNAL_PREVIEW_LIMIT]:$('#jall');
      target?.focus();target?.scrollIntoView({block:'nearest'});
    };
  }
  function bindSummary(){
    let summary=null;
    $('#jsum').onclick=()=>{
      const to=$('#jt').value||today(),from=$('#jf').value||addDays(to,-27);
      const [start,end]=from<=to?[from,to]:[to,from];
      const {workouts,body,muscles,machines}=getDiary();
      summary=digest(workouts,body,muscles,machines,start,end);
      setHTML($('#jsumout'),sumHTML(summary));
      $('#jsumout').scrollIntoView({behavior:RM()?'auto':'smooth',block:'nearest'});
    };
    $('#jsumout').addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.hasAttribute('data-jsumpdf')&&summary)sumPDF(summary,today());
      else if(b.hasAttribute('data-jsumx')){summary=null;setHTML($('#jsumout'),'');$('#jsum').focus()}
    });
  }
  return {bindFilters,bindSummary};
}
