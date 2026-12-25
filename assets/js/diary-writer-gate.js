// Q16 (#146): барьер записи на старте дневника.
// Вкладка берёт общий (shared) замок DEVICE_WRITER_LOCK до первого чтения дневника, проверяет
// маркер паузы своего профиля и держит замок, пока открыта страница. Очистка дневника на
// устройстве (device-writer-barrier.js, withExclusive) получит эксклюзивный замок, только когда
// ни одна вкладка этой версии его не держит. Поэтому барьер должен быть в первой же версии
// приложения на новом адресе (strebivo.com): там не будет старых копий без него.
// Сама очистка здесь не подключается.
import {DEVICE_WRITER_LOCK} from './device-writer-barrier.js';
import {readDevicePause} from './device-erase-pause.js';

const profileId=value=>typeof value==='string'&&/^(main|test|p-[a-z0-9]+)$/.test(value);

// Ответ:
// held — замок взят, маркера паузы нет; release() отпускает замок (для будущей очистки);
// paused — профиль закрыт незавершённой очисткой, дневник запускать нельзя;
// blocked — маркер паузы есть, но не читается: безопасно только не запускать дневник;
// unsupported — нет Web Locks: очистка в этом браузере тоже невозможна, дневник работает как раньше;
// no-storage — хранилище недоступно: на устройстве нечего стирать и нечего вернуть;
// demo — демо-дневник в памяти вкладки ничего не пишет на устройство.
export function holdDiaryWriters({locks=globalThis.navigator?.locks,storage=()=>globalThis.localStorage,profile}={}){
  if(!profileId(profile))return Promise.resolve({state:'demo'});
  if(typeof locks?.request!=='function')return Promise.resolve({state:'unsupported'});
  return new Promise(resolve=>{
    let done=false;
    const answer=value=>{if(!done){done=true;resolve(value)}};
    let release=()=>{};
    const held=new Promise(r=>{release=r});
    let request;
    try{
      request=locks.request(DEVICE_WRITER_LOCK,{mode:'shared'},lock=>{
        if(lock?.name!==DEVICE_WRITER_LOCK||lock.mode!=='shared'){answer({state:'unsupported'});return}
        let store;
        try{store=storage();store.getItem(DEVICE_WRITER_LOCK)}
        catch{answer({state:'no-storage',release:()=>release()});return held}
        const pause=readDevicePause(store,profile);
        if(pause.state==='paused'){answer({state:'paused'});return}
        if(pause.state!=='none'){answer({state:'blocked'});return}
        answer({state:'held',release:()=>release()});
        return held;
      });
    }catch{answer({state:'unsupported'});return}
    Promise.resolve(request).catch(()=>answer({state:'unsupported'}));
  });
}
