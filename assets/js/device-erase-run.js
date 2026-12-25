// Q16 (#146): очистка выбранного дневника на этом устройстве. Здесь только порядок шагов, без экрана.
// Запускается в свежей странице до старта дневника: под исключительным замком записи нет ни одной
// открытой вкладки приложения, которая могла бы писать (diary-writer-gate.js). Census сервис-воркера
// не используется: очистка разрешена только на адресе, где старых копий без замка никогда не было.
import {DEVICE_WRITER_LOCK} from './device-writer-barrier.js';
import {createDeviceEraseDriver} from './device-erase-driver.js';
import {createDeviceEraseBrowserStore} from './device-erase-browser-store.js';
import {openDeviceEraseJournalStore,peekDeviceEraseJournal,dropDeviceEraseJournal} from './device-erase-journal-store.js';
import {readDevicePause,writeDevicePause,clearDevicePause} from './device-erase-pause.js';
import {Q16_COMPONENT_ORDER} from './device-erase-journal.js';

// Новый адрес: каждая когда-либо выложенная здесь версия берёт замок на старте.
// localhost — разработка и тесты. Старый адрес и тестовая сборка не поддерживаются.
const ORIGINS=['strebivo.com','www.strebivo.com','localhost','127.0.0.1'];
export function deviceEraseSupported({hostname,testBuild,demo,locks,indexedDB,uuid}={}){
  return !testBuild&&!demo&&ORIGINS.includes(hostname)&&typeof locks?.request==='function'
    &&typeof indexedDB?.databases==='function'&&typeof uuid==='function';
}

// Неотправленная очередь: сколько правок и отпечаток, чтобы подтверждение не относилось к другим данным.
export function deviceQueue(storage){
  const raw=storage.getItem('lia_pend')??'[]';
  let hash=2166136261;
  for(let i=0;i<raw.length;i++)hash=Math.imul(hash^raw.charCodeAt(i),16777619)>>>0;
  let count=1;// нечитаемая очередь считается непустой: о ней надо предупредить
  try{const list=JSON.parse(raw);if(Array.isArray(list))count=list.length}catch{/* см. выше */}
  return {count,revision:'q'+hash.toString(16)+'-'+raw.length};
}

// Есть ли незавершённая очистка этого профиля.
export function deviceErasePending(storage,profile){
  return readDevicePause(storage,profile).state==='paused'||peekDeviceEraseJournal(storage,profile)!==null;
}

const SHARED=['lia_tok','lia_lang','lia_theme','lia_profile','lia_profiles'];

// Ответ: complete — данные удалены; busy — открыты другие вкладки; changed — очередь изменилась
// после подтверждения; blocked — проверить хранилище не удалось (удалённое не восстанавливается,
// повтор продолжает с того же шага); idle — удалять нечего и не просили.
export async function runDeviceErase({profile,choices=null,locks,storage,indexedDB,uuid}){
  return locks.request(DEVICE_WRITER_LOCK,{mode:'exclusive',ifAvailable:true},async lock=>{
    if(!lock)return 'busy';
    let held=true;
    const lease=Object.freeze({fence:uuid()});
    const holds=value=>held&&value===lease;
    try{
      let record=peekDeviceEraseJournal(storage,profile);
      if(record==='unreadable')return 'blocked';
      const paused=()=>readDevicePause(storage,profile);
      // До паузы ничего не тронуто: если очередь изменилась, старое подтверждение не годится.
      if(record&&paused().state==='none'){
        const queue=deviceQueue(storage),j=record.journal;
        if(j?.revision!==undefined&&(j.sourceRevision!==queue.revision||j.queuedCount!==queue.count)){
          dropDeviceEraseJournal(storage,profile);record=null;
          if(!choices)return 'changed';
        }
      }
      if(!record&&!choices)return 'idle';
      const browser=createDeviceEraseBrowserStore({scope:{channel:'stable',profile},storage,indexedDB,
        verifyPermit:({permit})=>holds(permit)});
      const shared=()=>JSON.stringify(SHARED.map(key=>storage.getItem(key)));
      const before=shared();
      const remaining=async()=>{const r=await browser.inspect();return r.ok?r.remaining:null};
      const journals=openDeviceEraseJournalStore({storage,profile,hasLease:value=>holds(value)});
      const driver=createDeviceEraseDriver({
        prove:async id=>{
          const pause=paused(),queue=deviceQueue(storage);
          const ours=pause.state==='paused'&&pause.operation===id.operation;
          return {...id,fence:lease.fence,exclusive:held,legacyWritersExcluded:true,noOtherWriter:held,
            sourceRevision:queue.revision,queueCount:queue.count,noActiveWork:true,
            pauseReadBack:ours,pausePersistsOnRestart:ours,cloudWritesBlocked:ours};
        },
        readJournal:journals.readJournal,compareAndSwap:journals.compareAndSwap,
        ensurePause:async id=>writeDevicePause(storage,profile,id.operation),
        protectedIntact:async()=>shared()===before,
        eraseComponent:async(id,permit,component)=>(await browser.eraseComponent({component,permit})).ok===true,
        componentTargetsAbsent:async(id,permit,component)=>(await remaining())?.[component]===0,
        allTargetsAbsent:async()=>{const left=await remaining();return !!left&&Q16_COMPONENT_ORDER.every(c=>left[c]===0)},
      });
      // Незнакомые записи дневника или недоступное хранилище — отказ до того, как что-то изменено.
      if(!await remaining())return 'blocked';
      const operation=record?record.operation:uuid();
      const id={scopeToken:profile,operation};
      if(!record){
        const queue=deviceQueue(storage);
        if(queue.count&&(!choices.acceptedPending||choices.revision!==queue.revision))return 'changed';
        const begun=await driver.begin({...id,sourceRevision:queue.revision,queuedCount:queue.count,locale:choices.locale,
          offer:{localBackup:true,mediaSeparateNotice:true,pendingExportMentioned:true},backup:choices.backup,
          pending:{queueCount:queue.count,sourceRevision:queue.revision,explicitLoss:choices.acceptedPending},
          typed:choices.typed},lease);
        if(begun.state!=='progress')return 'blocked';
      }
      for(let step=0;step<40;step++){
        const result=await driver.advance(id,lease);
        if(result.state==='complete-paused')return 'complete';
        if(result.state!=='progress')return 'blocked';
      }
      return 'blocked';
    }catch{return 'blocked'}
    finally{held=false}
  });
}

// Отменить можно, только пока пауза не поставлена: после неё данные могли быть уже частично удалены.
export function cancelDeviceErase(storage,profile){
  if(readDevicePause(storage,profile).state!=='none')return false;
  return dropDeviceEraseJournal(storage,profile);
}
// «Начать заново» после завершённой очистки.
export function finishDeviceErase(storage,profile){
  const record=peekDeviceEraseJournal(storage,profile),pause=readDevicePause(storage,profile);
  if(record?.journal?.phase!=='complete-paused')return false;
  if(pause.state==='paused'&&!clearDevicePause(storage,profile,pause.operation))return false;
  return dropDeviceEraseJournal(storage,profile);
}
