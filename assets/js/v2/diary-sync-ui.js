// DOM only; the app owns persistence, startup and routes.
export function createDiarySyncUI({query:$,root,isDemo,tr,openOv,closeOv,
  getPersistence,getShell,getRepo,confirmReplace,openAccount,accountOn}){
  function setSt(t,bad){if(isDemo){t='Демо · записи не сохраняются';bad=false}const e=$('#st');e.textContent=t;e.title=t+' — нажми, чтобы настроить запись';e.className='st'+(bad?' bad':'');e.dataset.s=bad?'bad':/…$/.test(t)?'busy':'ok';
    getShell().status({text:t,pending:getPersistence().pendingCount,local:t==='Сохраняю…',bad,demo:isDemo,connected:!!getPersistence().token})}
  function showRestoreActions({undo,force}){$('#impundo').hidden=!undo;$('#impforce').hidden=!force}
  function bindRestore(persistence){
    $('#impundo').onclick=persistence.undoRestore;
    $('#impforce').onclick=()=>{
      if(confirmReplace(tr('После загрузки копии дневник изменили на другом устройстве. Заменить версию в облаке? Эти изменения будут потеряны.')))persistence.forceRestore();
    };
  }
  function bindSync(persistence,sync){
    $('#impl').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('#imp').click()}};
    const openSync=()=>{$('#tk').value=persistence.token;for(const e of root.querySelectorAll('.ghrepo'))e.textContent=getRepo();openOv($('#sv'));$('#tk').focus({preventScroll:true})};
    $('#st').onclick=()=>accountOn?.()?openAccount():openSync();
    $('#tkc').onclick=()=>getShell().dismiss($('#sv'));
    $('#tkdel').onclick=()=>{persistence.setToken('');closeOv($('#sv'));sync()};
    $('#sform').addEventListener('submit',e=>{e.preventDefault();persistence.setToken($('#tk').value.trim());closeOv($('#sv'));sync()});
  }
  return {setSt,showRestoreActions,bindRestore,bindSync};
}
