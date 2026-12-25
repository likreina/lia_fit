// Q16 (#146): вход в очистку из интерфейса и экран самой очистки (до запуска дневника).
import {bindDeviceEraseDialog} from './device-erase-dialog.js';
import {runDeviceErase,deviceErasePending,deviceQueue,deviceEraseSupported,cancelDeviceErase,finishDeviceErase} from '../device-erase-run.js';

const REQUEST='strebivo:device-erase-request';
const COPY={
  ru:{title:'Удаление данных с устройства',running:'Удаляю…',busy:'Закрой другие вкладки и окна Strebivo и нажми «Повторить».',
    changed:'Дневник изменился после подтверждения. Ничего не удалено. Открой его и повтори удаление.',
    blocked:'Не получилось проверить хранилище. Нажми «Повторить»: удаление продолжится с того же места.',
    complete:'Данные этого дневника удалены с устройства. Если ключ GitHub подключён, при открытии копия снова загрузится оттуда.',
    retry:'Повторить',cancel:'Отмена',restart:'Начать заново'},
  en:{title:'Deleting data from this device',running:'Deleting…',busy:'Close other Strebivo tabs and windows, then choose “Try again”.',
    changed:'The diary changed after you confirmed. Nothing was deleted. Open it and start the deletion again.',
    blocked:'The storage could not be checked. Choose “Try again”: deletion continues where it stopped.',
    complete:'This diary’s data is deleted from this device. If your GitHub key is connected, the copy loads from there again when you open the diary.',
    retry:'Try again',cancel:'Cancel',restart:'Start over'},
  de:{title:'Daten werden von diesem Gerät gelöscht',running:'Wird gelöscht…',busy:'Schließe andere Strebivo-Tabs und -Fenster und tippe auf „Erneut versuchen“.',
    changed:'Das Tagebuch hat sich nach der Bestätigung geändert. Nichts wurde gelöscht. Öffne es und starte das Löschen erneut.',
    blocked:'Der Speicher konnte nicht geprüft werden. Tippe auf „Erneut versuchen“: Das Löschen wird an derselben Stelle fortgesetzt.',
    complete:'Die Daten dieses Tagebuchs sind von diesem Gerät gelöscht. Ist dein GitHub-Schlüssel verbunden, wird die Kopie beim Öffnen wieder geladen.',
    retry:'Erneut versuchen',cancel:'Abbrechen',restart:'Neu beginnen'},
};

const environment=extra=>({locks:globalThis.navigator?.locks,storage:globalThis.localStorage,
  indexedDB:globalThis.indexedDB,uuid:globalThis.crypto?.randomUUID?.bind(globalThis.crypto),...extra});
export const canEraseDevice=({testBuild,demo})=>deviceEraseSupported({...environment(),hostname:location.hostname,testBuild,demo});

function readRequest(profile){
  try{const value=JSON.parse(sessionStorage.getItem(REQUEST));return value?.profile===profile?value.choices:null}catch{return null}
}

// Вызывается до замка записи. Если очищать нечего — сразу возвращается; иначе показывает экран
// и не возвращается: дневник в этой загрузке не запускается.
export async function deviceEraseBoot({profile,language,testBuild,demo}){
  if(testBuild||demo)return;
  const env=environment();
  try{if(!readRequest(profile)&&!deviceErasePending(env.storage,profile))return}catch{return}
  const copy=COPY[language]||COPY.ru;
  const el=(tag,text,cls)=>{const node=document.createElement(tag);node.textContent=text;if(cls)node.className=cls;return node};
  const main=el('main','','ds device-erase-screen'),status=el('p','','note'),actions=el('div','','device-erase-actions');
  main.id='deviceerase-screen';status.setAttribute('role','status');
  main.append(el('h1',copy.title),status,actions);
  document.getElementById('splash')?.remove();
  document.documentElement.classList.remove('boot','i18n-wait');
  document.body.replaceChildren(main);
  // дневник намеренно не запускается — это не ошибка загрузки (boot-fail.js)
  document.documentElement.dataset.booted='1';
  const button=(text,cls,action)=>{const node=el('button',text,cls);node.type='button';node.onclick=action;return node};
  const restart=()=>{sessionStorage.removeItem(REQUEST);location.reload()};
  const run=async()=>{
    actions.replaceChildren();status.textContent=copy.running;
    const supported=deviceEraseSupported({...env,hostname:location.hostname,testBuild,demo});
    let result=supported?await runDeviceErase({...env,profile,choices:readRequest(profile)}):'blocked';
    // вкладка, которую только что перезагрузили, отпускает свой замок не мгновенно
    for(let i=0;result==='busy'&&i<10;i++){await new Promise(r=>setTimeout(r,200));result=await runDeviceErase({...env,profile,choices:readRequest(profile)})}
    if(result==='idle'){restart();return}
    if(result==='complete'||result==='changed')sessionStorage.removeItem(REQUEST);
    status.textContent=copy[result];
    if(result==='complete'){actions.append(button(copy.restart,'primary',()=>{if(finishDeviceErase(env.storage,profile))restart()}));return}
    if(result==='changed'){actions.append(button(copy.restart,'primary',restart));return}
    actions.append(button(copy.retry,'primary',run));
    actions.append(button(copy.cancel,'ghost',()=>{if(cancelDeviceErase(env.storage,profile))restart()}));
  };
  await run();
  await new Promise(()=>{});
}

// Кнопка «Стереть данные с устройства» — любой элемент #deviceerase (ставится в меню «Профиля»).
// Показывается только там, где очистка поддерживается.
export function bindDeviceEraseEntry({profile,locale,diaryName,downloadBackup,testBuild,demo,root=document}){
  if(!canEraseDevice({testBuild,demo}))return false;
  const open=bindDeviceEraseDialog({locale,
    downloadBackup:async()=>{downloadBackup();return true},
    erase:async(scope,choices)=>{
      const revision=deviceQueue(localStorage).revision;
      sessionStorage.setItem(REQUEST,JSON.stringify({profile:scope,choices:{...choices,revision}}));
      location.reload();
      return true;
    }});
  const entry=root.querySelector('#deviceerase');
  if(entry)entry.hidden=false;
  root.addEventListener('click',event=>{
    const opener=event.target.closest?.('#deviceerase');
    if(opener)open({opener,scope:profile,diaryName:diaryName(),hasPending:deviceQueue(localStorage).count>0});
  });
  return true;
}
