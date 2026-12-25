import {tr} from './i18n.js';
export function installServiceWorkerUpdate(liveActive) {
  // офлайн-режим: сервис-воркер есть только в собранном сайте (scripts/build.js)
  // D-08: новая версия включается только когда ни в одной вкладке нет незавершённой работы:
  // идущей тренировки (силовой или любой другой), открытой формы записи (черновик), введённого и не сохранённого
  // текста. Пока работа идёт — плашка «Новая версия загружена», после — кнопка «Обновить» (или само, когда вкладка скрыта).
  const READONLY_OV=new Set(['gdv','tqv','rcv']);
  const busyHere=()=>liveActive()||[...document.querySelectorAll('.ov.on')].some(o=>!READONLY_OV.has(o.id))||!!document.querySelector('main input:focus,main textarea:focus');
  const bc=typeof BroadcastChannel!=='undefined'?new BroadcastChannel('strebivo-'+(document.documentElement.dataset.channel||'stable')):null;
  if(bc)bc.onmessage=e=>{if(e.data==='busy?'&&busyHere())bc.postMessage('busy')};
  const busyAll=()=>new Promise(res=>{if(busyHere())return res(true);if(!bc)return res(false);let b=false;const h=e=>{if(e.data==='busy')b=true};bc.addEventListener('message',h);bc.postMessage('busy?');setTimeout(()=>{bc.removeEventListener('message',h);res(b)},300)});
  if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('../sw.js',{scope:'../'}).then(reg=>{if(!reg)return;
    let bar=null,asked=false;
    const show=busy=>{if(!bar){bar=document.createElement('div');bar.className='updbar';bar.setAttribute('role','status');document.body.appendChild(bar)}
      bar.replaceChildren();const text=document.createElement('span');text.textContent=tr(busy?'Обновление включится после завершения записи.':'Доступна новая версия');bar.append(text);
      if(!busy){const b=document.createElement('button');b.type='button';b.className='sm';b.dataset.upd='';b.textContent=tr('Обновить');bar.append(b)}
      bar.querySelector('[data-upd]')?.addEventListener('click',()=>apply(true))};
    const apply=async reload=>{if(!reg.waiting)return;if(await busyAll()){show(true);return}asked=reload;reg.waiting.postMessage('skip')};
    navigator.serviceWorker.addEventListener('controllerchange',()=>{if(asked)location.reload()});
    // При первом открытии прежней версии нет (reg.active пуст): обновлять нечего, плашка не нужна.
    const check=async()=>{if(!reg.waiting||!reg.active)return;const b=await busyAll();if(!reg.waiting)return;if(!b&&document.visibilityState==='hidden')return apply(false);show(b)};
    check();
    reg.addEventListener('updatefound',()=>{const n=reg.installing;n&&n.addEventListener('statechange',()=>{if(n.state==='installed')check()})});
    document.addEventListener('visibilitychange',check);
    setInterval(check,60000)}).catch(()=>{});
}
