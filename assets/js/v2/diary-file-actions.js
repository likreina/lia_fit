import {readBackup,restorePreview} from '../backup-restore.js';
import {esc} from '../core.js';
import {tr} from '../i18n.js';

export function downloadDiaryFile(name,text,type){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([text],{type}));
  a.download=name;
  document.body.appendChild(a);
  a.click();
  setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500);
}

// All snapshots are lazy: only an explicit file action reads or exports diary data.
export function bindDiaryFileActions({query:$,getState,getRestore,remoteBase,today,flash,t,openFix,loadCycle,loadWell,loadSupps,loadHealth}){
  $('#exp2').onclick=async()=>{
    flash('Готовлю таблицу…');
    try{
      const {buildWorkbook,loadExcelJS}=await import('../export.js'),X=await loadExcelJS();
      const {workouts:W,body:B,food:FD,water:WA,muscles:M,machines:MC,profile:PR}=getState();
      const wb=buildWorkbook(X,{W,B,FD,WA,M,MC,PR,today:today()}),buf=await wb.xlsx.writeBuffer();
      downloadDiaryFile('dnevnik-sily-'+today()+'.xlsx',buf,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      flash('Таблица скачана. Для Google Таблиц: sheets.new → Файл → Импорт → Загрузка');
    }catch(e){flash('Не получилось сделать таблицу — проверь соединение и попробуй ещё раз');}
  };
  $('#bk').onclick=()=>{
    const {workouts,body,muscles,machines,profile,food,water}=getState();
    downloadDiaryFile('lia-fit-'+today()+'.json',JSON.stringify({v:2,workouts,body,muscles,machines,profile,food,water,
      local:{cycle:loadCycle(),well:loadWell(),supps:loadSupps(),health:loadHealth()}}),'application/json');
  };
  $('#imp').onchange=async e=>{
    const f=e.target.files[0];
    if(!f)return;
    let parsed;
    try{parsed=readBackup(JSON.parse(await f.text()),getState().workouts);}
    catch(err){flash('Файл не распознан. Выбери резервную копию дневника в формате JSON.');e.target.value='';return;}
    e.target.value='';
    // F2: verification and preview before any write; replacement is one cancellable transaction.
    const state=structuredClone(getState()),previewBase=remoteBase(),persistence=getRestore();
    const P=restorePreview({state,parsed,...persistence.restoreContext()},t);
    P.ok='Заменить';
    P.html=`<table><thead><tr><th></th><th class="n">${esc(tr('Сейчас'))}</th><th class="n">${esc(tr('В копии'))}</th></tr></thead><tbody>${P.rows.map(([l,a,b])=>`<tr><td>${esc(l)}</td><td class="n">${a}</td><td class="n">${b}</td></tr>`).join('')}</tbody></table>`;
    openFix(P,()=>persistence.restoreBackup({state,parsed,previewBase}));
  };
}
