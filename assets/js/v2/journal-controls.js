import {digest} from '../summary.js';
import {sumHTML,sumPDF} from '../journal-summary.js';
import {resetJournalWeeks,showNextJournalWeek} from './journal-panel-ui.js';
import {bindJournalPeriodPicker,bindJournalSelects} from './journal-filters.js';

// Journal DOM controls and requested reports. State and history stay with the app and shell.
export function createJournalControls({query:$,root,render,getExpanded,setExpanded,setSport,getGym,setGym,
  getDiary,today,addDays,RM,setHTML}){
  function bindFilters(){
    $('#jf').addEventListener('change',render);
    $('#jt').addEventListener('change',render);
    $('#jsp').addEventListener('click',e=>{
      const b=e.target.closest('[data-jsp]');if(!b)return;
      setSport(b.dataset.jsp);setExpanded(false);render();
    });
    $('#jr').onclick=()=>{$('#jf').value='';$('#jt').value='';setExpanded(false);render()};
    const rows=()=>root.querySelectorAll('#wk [data-card]');
    const reveal=target=>{target?.focus();target?.scrollIntoView({block:'nearest'})};
    $('#jweek').onclick=()=>{
      const count=rows().length;showNextJournalWeek();render();reveal(rows()[count]||$('#jweek'));
    };
    $('#jall').onclick=()=>{
      const open=$('#jall').dataset.state==='open',count=rows().length;
      // «Свернуть» возвращает две последние недели, в том числе после понедельного раскрытия.
      if(open)resetJournalWeeks();
      setExpanded(!open);render();
      // Keep the reader at the disclosure boundary, not below the entire history.
      reveal(open?($('#jweek').hidden?$('#jall'):$('#jweek')):rows()[count]);
    };
    bindJournalSelects({query:$,render,setSport,setExpanded});
    bindJournalPeriodPicker({query:$,render,setExpanded});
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
  function revealWorkout(wid){let el=$(`#wk [data-id="${CSS.escape(wid)}"]`);
    if(!el&&!getExpanded()){setExpanded(true);render();el=$(`#wk [data-id="${CSS.escape(wid)}"]`)}
    if(!el&&getGym()!=='Все'){setGym('Все');render();el=$(`#wk [data-id="${CSS.escape(wid)}"]`)}
    if(!el)return;el.scrollIntoView({block:'center',behavior:'instant'});el.querySelector('[data-card]')?.click()}
  return {bindFilters,bindSummary,revealWorkout};
}

export function bindJournalEntryActions({query:$,getSport,canWrite,pickSport}){
  $('#wk').addEventListener('click',e=>{
    const action=e.target.closest('[data-journal-empty]')?.dataset.journalEmpty;
    if(action==='reset'){
      $('#jr').click();
      if(getSport()!=='all')$('#jsp [data-jsp=all]')?.click();
      $('#journalView [data-journal-view=list]')?.focus();
    }else if(canWrite()&&(action==='start'||action==='past'))pickSport(action);
    else if(canWrite()&&action==='import')$('#djopen2').click();
  });
  $('#jlive').onclick=()=>{const menu=$('#jlive').closest('details');menu.open=false;menu.querySelector('summary').focus();pickSport('start')};$('#jpast').onclick=()=>pickSport('past');
}
