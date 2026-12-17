// F5 · Локальный снимок дневника в localStorage.
// Снимок — состояние после применения очереди правок. Очередь (lia_pend) хранится отдельно
// и убирается только после того, как подтверждённое состояние надёжно записано на устройстве.
//
// Почему так:
//  • При исчерпании квоты часть снимка может остаться старой. Это безопасно, пока очередь
//    не подтверждена: при запуске она заново применяется к снимку, и правки не теряются.
//    Все операции очереди задают абсолютное состояние своей записи, поэтому повтор безопасен.
//  • Опасно другое: подтвердить очередь, когда снимок не записан. Тогда после перезапуска
//    без сети открылась бы старая версия, а новая правка целой записи затёрла бы свежую
//    версию с другого устройства. Поэтому writeSnapshot сообщает о неудаче, и вызывающий
//    код сначала переносит базу в IndexedDB и только потом подтверждает очередь.
export const SNAPSHOT_PARTS=['','_body','_mus','_mc','_nut'];

const partsOf=state=>[
  ['',state.workouts||[]],['_body',state.body||[]],['_mus',state.muscles||{}],['_mc',state.machines||[]],
  ['_nut',{profile:state.profile||{},food:state.food||[],water:state.water||{}}],
];

/** Записывает все части снимка. false — хотя бы одна часть не записана (обычно квота). */
export function writeSnapshot(ls,key,state){
  let ok=true;
  for(const [suffix,value] of partsOf(state)) ok=ls.set(key+suffix,JSON.stringify(value))&&ok;
  return ok;
}

/** Удаляет снимок из localStorage: после переноса базы в IndexedDB он устарел и занимает квоту. */
export function dropSnapshot(ls,key){
  for(const suffix of SNAPSHOT_PARTS)ls.del(key+suffix);
}

/** Снимок с повторно применённой очередью: правки из очереди видны, даже если снимок отстал. */
export function replayQueue(state,pend,applyOps){
  return pend?.length?applyOps(state,pend):state;
}

/**
 * Очередь правок (lia_pend) не поместилась в localStorage: база переезжает в IndexedDB (moveBase удаляет снимок
 * и освобождает квоту), затем очередь записывается ещё раз. true — очередь на устройстве.
 * @param {{set: (k: string, v: string) => boolean}} ls @param {() => any[]} queue текущая очередь (на момент повтора)
 * @param {() => Promise<unknown>} moveBase
 */
export async function saveQueueOrMove(ls,queue,moveBase){
  if(ls.set('lia_pend',JSON.stringify(queue())))return true;
  try{await moveBase()}catch(e){return false}
  return ls.set('lia_pend',JSON.stringify(queue()));
}
