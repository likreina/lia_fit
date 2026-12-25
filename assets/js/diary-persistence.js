import {migrate,applyOps,applyRemoteOps,WorkoutConflict,workoutBase} from './core.js';
import {writeSnapshot,dropSnapshot,replayQueue,SNAPSHOT_PARTS} from './local-snapshot.js';
import {encodeQueue,stageReplacement,readQueue,planRestore,commitRestore,recover,undoStore,noteAfter,planUndo,conflictOf,guarded,queueAfter,TX_KEY} from './restore-tx.js';
import {storageWarning} from './github.js';
import {cleanActs} from './session.js';

// Diary persistence owns the queue, cached snapshots and the shared sync/restore mutex.
// The caller owns views and supplies the currently visible model; no DOM calls live here.
export function createDiaryPersistence({
  ls,isDemo,repo,path,largeDiary,releaseReplacement,getRemote,putRemote,
  getState,setInitialState,setState,tokenKey='lia_tok',messages,setSt,showRestoreActions,flash,tr,t,locale,
  render,renderWellness,openActions,vaultSync,maybeOnboard,exportPending,touchLocal,online,
}){
  const KEY='lia_fit_v1';
  const restoreRecovered=(()=>{const raw=ls.get(TX_KEY);let id=null;try{id=JSON.parse(raw||'null')?.id}catch{}const dir=recover(ls);return dir?{dir,id}:null})();
  let tok=ls.get(tokenKey)||'',pend=[],queueBlocked=false;
  try{pend=JSON.parse(ls.get('lia_pend')??'[]');if(!Array.isArray(pend)||pend.some(o=>!o||typeof o.t!=='string'))throw new Error('queue')}
  catch{queueBlocked=true;pend=[]}
  const needsPayload=pend.some(o=>o.t==='restore-ref');
  if(ls.get(TX_KEY))queueBlocked=true;
  // стартовых данных в коде нет: до первой загрузки из GitHub дневник пуст (публичный код — без личных записей)
  const SEED0=[],BSEED0=[];
  let W,B,M,MC,PR={},FD=[],WA={};
  try{const r=ls.get(KEY);W=r?JSON.parse(r):SEED0}catch(e){W=SEED0}
  try{const r=ls.get(KEY+'_body');B=r?JSON.parse(r):BSEED0}catch(e){B=BSEED0}
  try{M=JSON.parse(ls.get(KEY+'_mus')||'{}')||{}}catch(e){M={}}
  try{MC=JSON.parse(ls.get(KEY+'_mc')||'[]')||[]}catch(e){MC=[]}
  try{const x=JSON.parse(ls.get(KEY+'_nut')||'{}')||{};PR=x.profile||{};FD=x.food||[];WA=x.water||{};if(PR.acts!=null)PR={...PR,acts:cleanActs(PR.acts).acts}}catch(e){}
  const largeKey=repo+'/'+path;
  let large=!isDemo&&ls.get('lia_large')===largeKey;
  // F2: точка отмены замены копией — в localStorage, а если не помещается, в IndexedDB
  const undoSt=undoStore(ls,isDemo?null:u=>largeDiary('restore-undo:'+largeKey,u));
  let hasUndo=false,restoreHeld=false,undoQ=Promise.resolve();
  // F5: снимок мог отстать от очереди (квота). Очередь применяется заново — правки не теряются.
  if(!large&&!needsPayload&&pend.length){
    try{const r=replayQueue({workouts:W,body:B,muscles:M,machines:MC,profile:PR,food:FD,water:WA},pend,applyOps);
      W=r.workouts;B=r.body;M=r.muscles||{};MC=r.machines||[];PR=r.profile||{};FD=r.food||[];WA=r.water||{};
      if(PR.acts!=null)PR={...PR,acts:cleanActs(PR.acts).acts}}
    catch{queueBlocked=true}}
  setInitialState({workouts:W,body:B,muscles:M,machines:MC,profile:PR,food:FD,water:WA});
  let warned=false;
  async function persistBase(state,size,force=false){
    if(isDemo)return;
    const bytes=size??new TextEncoder().encode(JSON.stringify(state)).length;
    if(storageWarning(bytes)&&!warned){
      warned=true;
      flash(tr('Размер дневника близок к лимиту GitHub. Скачай резервную копию.'));
    }
    if(!large&&!force&&bytes<1024*1024)return;
    try{
      await largeDiary(largeKey,state);
      if(!large){
        // F5: места нет даже под отметку — база уже в IndexedDB, место освобождает старый снимок;
        // не вышло и после этого — снимок возвращается, режим не меняется
        if(!ls.set('lia_large',largeKey)){
          const snap=SNAPSHOT_PARTS.map(x=>[x,ls.get(KEY+x)]);
          dropSnapshot(ls,KEY);
          if(!ls.set('lia_large',largeKey)){for(const [x,v] of snap)if(v!=null)ls.set(KEY+x,v);throw new Error('cache')}
        }
        // база теперь в IndexedDB: старый снимок в localStorage только занимает квоту
        dropSnapshot(ls,KEY);
      }
      large=true;
    }catch(e){localFailed=true;throw e}
  }
  const cache=()=>large||writeSnapshot(ls,KEY,getState()),
    // F5: подтверждённое состояние должно лежать на устройстве до того, как очередь будет очищена.
    // Если localStorage переполнен, база переносится в IndexedDB; иначе очередь остаётся как есть.
    keepConfirmed=async base=>{if(!cache())await persistBase(base,undefined,true)};
  let localFailed=false;
  let afterSync=null,restoring=false,syncing=false,again=false,lastSync=0,rem=null,syncT=0;
  function queueCurrent(){return (ls.get('lia_pend')??'[]')===encodeQueue(pend)}
  function ack(n){
    if(!queueCurrent()){localFailed=true;throw new Error('queue changed')}
    const remaining=pend.slice(n);
    if(!ls.set('lia_pend',encodeQueue(remaining))){localFailed=true;throw new Error('queue')}
    const confirmed=pend.slice(0,n);
    pend=remaining;
    for(const op of confirmed)if(op.staged&&!remaining.some(o=>o.rid===op.rid))releaseReplacement(largeKey,op.rid).catch(()=>{});
  }
  // F2: после собственной успешной записи версия облака сменилась этим же устройством — замена копией остаётся поверх неё
  function rebaseHeld(from,to){
    if(to)ls.set('lia_rsha',to);
    if(!from||!to||from===to)return;
    const next=pend.map(o=>guarded(o)&&o.base===from?{...o,base:to}:o);
    if(next.every((o,i)=>o===pend[i]))return;
    if(!queueCurrent()||!ls.set('lia_pend',encodeQueue(next))){localFailed=true;throw new Error('queue')}
    pend=next;
  }
  async function sync(){
    if(queueBlocked){setSt('Не удалось сохранить на устройстве',true);return}
    if(syncing||restoring){again=true;return}syncing=true;setSt('Синхронизация…');
    try{
      // Быстрый путь: дневник уже скачан в этой вкладке — пишем изменения сразу поверх известной версии
      // (один запрос вместо двух и без скачивания всего файла). Если файл успел поменяться
      // с другого устройства, GitHub ответит конфликтом — тогда обычный путь: скачать, слить, записать.
      if(!queueCurrent()){localFailed=true;throw new Error('queue changed')}
      let done=false,held=false;
      if(tok&&rem&&pend.length&&!conflictOf(pend,rem.sha)){const n0=pend.length,next=applyRemoteOps(structuredClone(rem.state),pend),from=rem.sha;
        try{const ns=await putRemote(tok,next,rem.sha);
          if(ns){await persistBase(next);rem={sha:ns,state:next};await keepConfirmed(next);ack(n0);rebaseHeld(from,ns);lastSync=Date.now();
            localFailed=false;setSt(pend.length?'Сохраняю…':'Сохранено · '+new Date().toLocaleTimeString(locale(),{hour:'2-digit',minute:'2-digit'}));done=true}}
        catch(e){if(e.status!==409&&e.status!==422)throw e}
        if(!done)rem=null}
      for(let k=0;!done&&k<3;k++){
        const {data,sha,unchanged,bytes}=await getRemote(tok,!pend.length&&rem?.sha);
        if(unchanged){
          lastSync=Date.now();if(tok)ls.set('lia_rsha',sha);
          if(pend.length){again=true;break}
          setSt('Сохранено · '+new Date().toLocaleTimeString(locale(),{hour:'2-digit',minute:'2-digit'}));break;
        }
        const {workouts:W,body:B,muscles:M,machines:MC,profile:PR,food:FD,water:WA}=getState();
        if(!data&&(large||W.length||B.length||pend.length))throw new Error('Existing diary unavailable');
        // F2: копия загружена поверх версии base; если файл с тех пор изменили на другом устройстве — не перезаписывать молча
        if(data&&tok&&conflictOf(pend,sha)){const first=!restoreHeld;held=true;restoreHeld=true;refreshRestoreUi();
          setSt(tr('В облаке есть изменения с другого устройства. Копия не отправлена.'),true);
          if(first)flash(tr('Копия не отправлена. На другом устройстве изменили дневник. Верни прежний дневник или замени облачную версию копией.'),{label:tr('Выбрать версию'),fn:openActions});break}
        // правки, сделанные пока идёт запись, не теряются: из очереди убираем только отправленные
        const n0=pend.length;
        const base=data?{workouts:data.workouts,body:data.body||B,muscles:data.muscles||M,machines:data.machines||MC,profile:data.profile||PR,food:data.food||FD,water:data.water||WA}:{workouts:W,body:B,muscles:M,machines:MC,profile:PR,food:FD,water:WA};
        const next=data?applyRemoteOps(base,pend):base;const [mw,mch]=migrate(next.workouts);next.workouts=mw;
        if(!tok){if(data){await persistBase(base,bytes);setState(next);cache();render()}
          setSt(pend.length?'Изменения не отправлены. Настроить синхронизацию':data?'Только просмотр. Настроить синхронизацию':'Нет записей. Настроить синхронизацию',!!pend.length);break}
        let nsha=sha;
        if(!data||pend.length||!data.body||mch){try{nsha=await putRemote(tok,next,sha)}catch(e){if(e.status===409||e.status===422){continue}throw e}}
        await persistBase(next);
        rem=nsha?{sha:nsha,state:structuredClone(next)}:null;
        const later=pend.slice(n0),cur=later.length?applyRemoteOps(next,later):next;
        setState(cur);await keepConfirmed(next);ack(n0);rebaseHeld(sha,nsha);render();lastSync=Date.now();
        localFailed=false;setSt(pend.length?'Сохраняю…':'Сохранено · '+new Date().toLocaleTimeString(locale(),{hour:'2-digit',minute:'2-digit'}));done=true;break}
      if(tok&&!done&&!held&&pend.length&&!again)throw new Error('Conflict');
    }catch(e){
      rem=null;
      const own=messages&&(e.status===401||e.status===403?messages.auth:e.status!==413&&!localFailed&&online()&&!(e instanceof WorkoutConflict)?messages.offline:null);
      if(own)setSt(tr(own),true);
      // ключа нет и GitHub не настроен: закрытый репозиторий отвечает отказом, это не ошибка для человека
      else if(!tok&&[401,403,404].includes(e.status)&&!localFailed)setSt(tr('Только на этом устройстве'));
      else setSt(e instanceof WorkoutConflict?tr('Эту тренировку изменили на другом устройстве. Твоя правка осталась здесь. Облачная версия не изменилась.'):e.status===413?tr('Размер дневника превышает лимит GitHub. Скачай резервную копию.'):localFailed?'Не удалось сохранить на устройстве':e.status===401||e.status===403?'Ключ не подошёл. Проверить настройки':e.status===404?`Нет доступа к ${repo} — дай ключу доступ, изменения пока на устройстве`:!online()?'Сохранено на устройстве. Отправим при подключении к сети.':'Сохранено на устройстве. GitHub недоступен.',true)}
    syncing=false;if(afterSync){const resume=afterSync;afterSync=null;resume();return}if(again){again=false;sync()}else{if(rem)vaultSync();setTimeout(maybeOnboard,300)}
  }
  const moveBase=()=>persistBase(getState(),undefined,true);
  const noRoom=n=>{const k='lia_room_probe',ok=ls.set(k,'x'.repeat(n));ls.del(k);return !ok};
  function change(op){return changeBatch([op])}
  function changeBatch(ops){
    ops=ops.map(op=>op.t==='up'?{...op,before:workoutBase(getState().workouts.find(w=>w.id===op.w.id),op.w)}:op);
    const next=[...pend,...ops],raw=encodeQueue(next);
    const prior=ls.get('lia_pend')??'[]';
    if(queueBlocked||restoring||prior!==encodeQueue(pend)||!ls.set('lia_pend',raw)){
      localFailed=true;setSt('Не удалось сохранить на устройстве',true);
      if(!queueBlocked&&!restoring&&!large&&!isDemo&&prior===encodeQueue(pend)&&noRoom(raw.length))moveBase().catch(()=>{});
      if(!isDemo)flash(tr('Не удалось сохранить на устройстве'),{label:tr('Экспорт правок'),fn:()=>exportPending(pend,ops)},{insideModal:true,kind:'err'});
      return false;
    }
    const n=applyOps(getState(),ops);
    setState(n);pend=next;
    localFailed=false;cache();render();
    for(const op of ops)if(hasUndo)undoQ=undoQ.then(()=>noteAfter(undoSt,op)).catch(()=>{});
    // несколько правок подряд (подходы, галочки) уходят одним сохранением
    setSt('Сохраняю…');clearTimeout(syncT);syncT=setTimeout(sync,600);return true}
  // F2: операция уже записана в очередь транзакцией — применить её к дневнику на экране и отправить
  function adopt(op){const n=applyOps(getState(),[op]);setState(n);pend.push(op);localFailed=false;cache();render();renderWellness();
    setSt('Сохраняю…');clearTimeout(syncT);syncT=setTimeout(sync,600)}
  async function refreshRestoreUi(){const u=isDemo?null:await undoSt.get().catch(()=>null);hasUndo=!!u;showRestoreActions({undo:!!u,force:restoreHeld&&pend.some(guarded)})}
  const restoreFail=r=>tr(r==='tab'?'Дневник изменился в другой вкладке или не сохранился на устройстве. Обнови страницу и повтори.':r==='busy'?'Предыдущая замена ещё не завершена. Обнови страницу.':r==='space'?'Недостаточно места для отмены замены. Скачай резервную копию и освободи место.':'Не удалось сохранить на устройстве');
  const remoteBase=()=>rem?.sha||ls.get('lia_rsha')||undefined;
  async function commitLocalRestore(tx,options){
    try{
      if(!isDemo)await stageReplacement(tx,largeKey,largeDiary);
      const previous=tx.undo?await undoSt.get():null;
      const result=await commitRestore(ls,tx,pend,options);
      if(ls.get(TX_KEY))queueBlocked=true;
      else if(!result.ok){
        if(tx.op?.staged)await releaseReplacement(largeKey,tx.id).catch(()=>{});
        if(tx.undo&&(await undoSt.get())?.id===tx.id){
          if(previous)await undoSt.put(previous);
          else await undoSt.del();
        }
      }else if(tx.drop)releaseReplacement(largeKey,tx.drop).catch(()=>{});
      return result;
    }catch{return {ok:false,reason:'space'}}
  }
  async function restoreLock(fn){
    if(queueBlocked){flash(tr('Не удалось сохранить на устройстве'),undefined,{kind:'err'});return false}
    if(restoring)return false;
    restoring=true;
    try{
      if(syncing)await new Promise(resolve=>{afterSync=resolve});
      await undoQ;
      return await fn();
    }finally{
      restoring=false;
      if(again){again=false;sync()}
    }
  }
  function undoRestore(){return restoreLock(undoLocked)}
  async function undoLocked(){
    const u=await undoSt.get().catch(()=>null);
    if(!u){flash(tr('Отмена недоступна. Прошло больше 24 часов или прежняя версия не сохранилась.'));await refreshRestoreUi();return}
    const {tx,state:st,kept,lost}=planUndo({ls,undo:u,applyOps,base:remoteBase(),pend});
    // неотправленная замена убирается из очереди; снимок на устройстве пишется до этого (см. restore-tx.js)
    const r=await commitLocalRestore(tx,{beforeCommit:tx.drop&&!large?()=>writeSnapshot(ls,KEY,st):null});
    if(!r.ok){if(tx.drop)cache();flash(restoreFail(r.reason));return}
    await undoSt.del();restoreHeld=false;
    if(tx.drop){pend=queueAfter(tx,pend);setState(st);localFailed=false;cache();render();renderWellness();setSt('Сохраняю…');clearTimeout(syncT);syncT=setTimeout(sync,600)}
    else adopt(tx.op);
    if(Object.keys(tx.next).length)touchLocal();await refreshRestoreUi();
    const notes=[tr('Прежний дневник восстановлен. Новые правки сохранены.')];
    if(kept.length)notes.push(t('Разделы, изменённые после замены, оставлены как есть: {0}.',kept.length));
    if(lost)notes.push(t('Уточнений записей из копии, которых больше нет: {0}.',lost));
    flash(notes.join(' '))}
  function forceRestore(){
    const i=pend.findIndex(guarded);if(i<0)return;const next=pend.map((o,k)=>k===i?{...o,force:true}:o);
    if(!queueCurrent()||!ls.set('lia_pend',encodeQueue(next))){flash(tr('Не удалось сохранить на устройстве'),undefined,{kind:'err'});return}
    pend=next;restoreHeld=false;refreshRestoreUi();sync()
  }
  // F2: итог доведения незавершённой замены и кнопки «Вернуть» / «Заменить в облаке»
  async function finishRecovery(){if(restoreRecovered){if(restoreRecovered.dir==='back'){const u=await undoSt.get().catch(()=>null);if(u&&u.id===restoreRecovered.id)await undoSt.del()}
    setTimeout(()=>flash(tr(restoreRecovered.dir==='back'?'Замена прервалась. Прежний дневник сохранился.':'Замена копией завершена после перезапуска.')),0)}
    await refreshRestoreUi()}

  function restoreBackup({state,parsed,previewBase}){
    return restoreLock(async()=>{
      if(remoteBase()!==previewBase||JSON.stringify(state)!==JSON.stringify(getState())){
        flash(restoreFail('tab'));return false;
      }
      const tx=planRestore({ls,state:structuredClone(state),op:parsed.op,local:parsed.local,base:previewBase});
      const r=await commitLocalRestore(tx,{saveUndo:u=>undoSt.put(u)});
      if(!r.ok){flash(restoreFail(r.reason));return false}
      restoreHeld=false;adopt(tx.op);if(Object.keys(tx.next).length)touchLocal();await refreshRestoreUi();
      flash(t('Копия загружена. Тренировок: {0}.',getState().workouts.length),{label:tr('Вернуть'),fn:undoRestore});
      return true;
    });
  }
  function setToken(value){tok=value;if(tok)ls.set(tokenKey,tok);else ls.del(tokenKey)}
  function syncIfStale(){if(Date.now()-lastSync>20000)sync()}
  function restoreContext(){return {unsynced:pend.length,connected:!!tok}}
  async function startDiary(onReady){
    if(needsPayload&&!queueBlocked){
      try{
        pend=await readQueue(pend,largeKey,largeDiary);
        if(!large){
          const current=applyOps(getState(),pend);
          setState(current,true);
        }
      }catch{queueBlocked=true}
    }
    if(large&&!queueBlocked){
      try{
        const saved=await largeDiary(largeKey);
        if(!saved)throw new Error('Missing snapshot');
        const current=applyOps(saved,pend);
        setState(current,true);
      }catch{queueBlocked=true;localFailed=true;setSt('Не удалось сохранить на устройстве',true)}
    }
    sync();
    render();
    onReady();
  }

  return {sync,syncIfStale,startDiary,finishRecovery,setToken,undoRestore,forceRestore,
    change,changeBatch,remoteBase,restoreContext,restoreBackup,
    get token(){return tok},
    get syncing(){return syncing},
    get pendingCount(){return pend.length},
    get localFailed(){return localFailed},
  };
}
