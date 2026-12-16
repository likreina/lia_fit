// F2 · Атомарная замена дневника резервной копией.
// В localStorage нет транзакций между ключами, поэтому замена идёт по журналу (write-ahead):
//   1. проверка копии и предпросмотр — до любой записи (readBackup);
//   2. точка отмены: полное состояние дневника до замены, включая правки, ещё не ушедшие в облако;
//   3. журнал: прежние и новые значения локальных разделов (цикл, самочувствие, добавки, здоровье);
//   4. точка фиксации — одна запись очереди lia_pend с операцией замены (rid). Это единственный шаг,
//      который решает, произошла замена или нет: запись одного ключа либо есть, либо её нет;
//   5. локальные разделы; 6. журнал удаляется.
// Если вкладка закрылась или запись упала между шагами, при следующем запуске recover() доводит дело
// до конца по журналу: операция в очереди есть — локальные разделы получают новые значения, нет — прежние.
// Отмена — такая же транзакция в обратную сторону: прежний дневник плюс правки, сделанные после замены,
// а локальный раздел возвращается, только если его не меняли после замены.
// Конфликт устройств: операция помнит версию облачного файла (base), от которой сделана замена; если на
// другом устройстве файл успел измениться, синхронизация не перезаписывает его без явного решения.

export const TX_KEY = 'lia_restore_tx';
export const UNDO_KEY = 'lia_restore_undo';
export const LOCAL_KEYS = {cycle: 'lia_cycle', well: 'lia_well', supps: 'lia_supps', health: 'lia_health'};
export const UNDO_TTL = 24 * 3600e3;

const rid = () => 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const json = (ls, k) => { try { return JSON.parse(ls.get(k) || 'null'); } catch { return null; } };

/** Нужна ли проверка версии облака перед отправкой этой операции. */
export const guarded = o => o && o.t === 'all' && o.rid && o.base && !o.force;

/**
 * План замены. state — текущий дневник (уже с неотправленными правками), pend — очередь,
 * op — операция 'all' из копии, local — разделы копии {cycle, well, supps, health}, base — версия облака.
 */
export function planRestore({ls, state, op, local, base, kind = 'restore', now = Date.now()}) {
  const id = rid();
  const next = {}, prev = {};
  for (const [k, key] of Object.entries(LOCAL_KEYS)) if (local && local[k] !== undefined) {
    prev[key] = ls.get(key);
    next[key] = local[k] === null ? null : typeof local[k] === 'string' ? local[k] : JSON.stringify(local[k]);
  }
  return {id, kind, at: now, op: {...op, rid: id, ...(base ? {base} : {})}, next, prev, undo: kind === 'restore' ? {id, at: now, state, local: next, prev, after: []} : null};
}

/**
 * Фиксация. Возвращает {ok:true} или {ok:false, reason}. До точки фиксации ничего видимого не меняется;
 * после неё сбой локальных разделов откатывается, а если не откатился — его доведёт recover().
 * saveUndo — запись точки отмены (может уйти в IndexedDB), бросает при нехватке места.
 */
export async function commitRestore(ls, tx, pend, {saveUndo, beforeCommit} = {}) {
  const queued = encodeQueue(pend);
  if ((ls.get('lia_pend') ?? '[]') !== queued) return {ok: false, reason: 'tab'};
  if (ls.get(TX_KEY)) return {ok: false, reason: 'busy'};
  if (!ls.set(TX_KEY, JSON.stringify({id: tx.id, kind: tx.kind, drop: tx.drop, next: tx.next, prev: tx.prev}))) return {ok: false, reason: 'space'};
  if (tx.undo) {
    try { await saveUndo(tx.undo); } catch { ls.del(TX_KEY); return {ok: false, reason: 'space'}; }
  }
  // снимок до фиксации (см. planUndo): при сбое после него очередь со старой заменой восстанавливает прежний вид
  if (beforeCommit && !beforeCommit()) { ls.del(TX_KEY); return {ok: false, reason: 'space'}; }
  // Another tab may have appended an operation while the undo point was being stored.
  if ((ls.get('lia_pend') ?? '[]') !== queued) { ls.del(TX_KEY); return {ok:false,reason:'tab'}; }
  // точка фиксации
  if (!ls.set('lia_pend', encodeQueue(queueAfter(tx, pend)))) { ls.del(TX_KEY); return {ok: false, reason: 'space'}; }
  if (!writeAll(ls, tx.next)) {
    // откат: прежние разделы и прежняя очередь; если и это не удалось, журнал остаётся для recover()
    if (writeAll(ls, tx.prev) && ls.set('lia_pend', queued)) ls.del(TX_KEY);
    return {ok: false, reason: 'local'};
  }
  ls.del(TX_KEY);
  return {ok: true};
}

/** Очередь после фиксации: замена дописывается в конец, а неотправленная замена при отмене просто убирается. */
export const queueAfter = (tx, pend) => tx.drop ? pend.filter(o => o?.rid !== tx.drop) : [...pend, tx.op];

function writeAll(ls, map) {
  for (const [k, v] of Object.entries(map || {})) {
    if (v === null) ls.del(k);
    else if (!ls.set(k, v) || ls.get(k) !== v) return false;
  }
  return true;
}

/** Доведение незавершённой транзакции после аварийного закрытия. Возвращает 'forward', 'back' или null. */
export function recover(ls) {
  const tx = json(ls, TX_KEY);
  if (!tx || !tx.id) { if (ls.get(TX_KEY) != null) ls.del(TX_KEY); return null; }
  const pend = ls.get('lia_pend')==null?[]:json(ls, 'lia_pend');
  if(!Array.isArray(pend))return null;
  const done = tx.drop ? !pend.some(o => o && o.rid === tx.drop) : pend.some(o => o && o.rid === tx.id);
  if (writeAll(ls, done ? tx.next : tx.prev)) ls.del(TX_KEY);
  return done ? 'forward' : 'back';
}

/** Хранилище точки отмены: localStorage, а если не помещается — IndexedDB (большие дневники). Методы асинхронные. */
export function undoStore(ls, idb) {
  const off = {gone: true};
  return {
    async get(now = Date.now()) {
      let u;
      try { u = JSON.parse(ls.get(UNDO_KEY) || 'null'); } catch { u = null; }
      if (!u && idb) { try { u = await idb(); } catch { u = null; } }
      if (!u || u.gone) return null;
      if (!u.state || !Array.isArray(u.after) || now - u.at > UNDO_TTL) { await this.del(); return null; }
      return u;
    },
    async put(u) {
      if (ls.set(UNDO_KEY, JSON.stringify(u))) { if (idb) await idb(off).catch(() => {}); return; }
      ls.del(UNDO_KEY);
      if (!idb) throw new Error('space');
      await idb(u);
    },
    async del() { ls.del(UNDO_KEY); if (idb) await idb(off).catch(() => {}); },
  };
}

/** Правка, сделанная после замены, — нужна, чтобы отмена её не потеряла. Точка отмены без правки опаснее её отсутствия. */
export async function noteAfter(store, op) {
  if (op?.rid) return;
  const u = await store.get();
  if (!u) return;
  u.after.push(op);
  try { await store.put(u); } catch { await store.del(); }
}

/**
 * План отмены: дневник до замены плюс правки после неё; локальный раздел возвращается, только если
 * его не трогали после замены. applyOps — из core.js. Возвращает tx, итоговое состояние и список разделов,
 * оставленных как есть.
 * Если замена ещё не ушла в облако (лежит в очереди, например из-за конфликта устройств), отмена не пишет
 * новую замену целиком, а убирает прежнюю из очереди: тогда правки с другого устройства не затираются,
 * а свои правки сливаются с облаком обычной синхронизацией.
 */
export function planUndo({ls, undo, applyOps, base, pend = []}) {
  const st = applyOps(structuredClone(undo.state), undo.after);
  const op = {t: 'all', list: st.workouts, body: st.body, muscles: st.muscles || {}, machines: st.machines || [], profile: st.profile || {}, food: st.food || [], water: st.water || {}};
  const next = {}, prev = {}, kept = [];
  for (const [key, v] of Object.entries(undo.local || {})) {
    const cur = ls.get(key);
    if (cur === v) { prev[key] = cur; next[key] = undo.prev[key] ?? null; } else kept.push(key);
  }
  const id = rid();
  const queued = pend.some(o => o?.rid === undo.id);
  const tx = queued ? {id, kind: 'undo', drop: undo.id, at: Date.now(), op: null, next, prev, undo: null}
    : {id, kind: 'undo', at: Date.now(), op: {...op, rid: id, ...(base ? {base} : {})}, next, prev, undo: null};
  return {tx, state: st, kept, lost: lostAfter(undo)};
}

// Уточнения строк тренировок, которых до замены не было (пришли из копии): после отмены их некуда применить.
function lostAfter(undo) {
  const ids = new Set((undo.state.workouts || []).map(w => w.id));
  return undo.after.filter(o => o.t === 'nd' && (o.ch || []).some(c => !ids.has(c.wid))).length;
}

/** Решение о конфликте: можно ли отправить очередь поверх файла с версией sha. */
export function conflictOf(pend, sha) {
  const o = pend.find(guarded);
  return o && sha && o.base !== sha ? o : null;
}

// Only immutable replacement payloads go to IDB. The queue stays the single commit point.
export const encodeQueue=ops=>JSON.stringify(ops.map(o=>o.t==='all'&&o.staged
  ?{t:'restore-ref',rid:o.rid,base:o.base,force:o.force}:o));

export async function stageReplacement(tx,key,store){
  if(!tx.op)return;
  const payload={...tx.op,staged:true};
  await store('pending:'+key+':'+tx.id,payload);
  tx.op=payload;
}

export async function readQueue(ops,key,store){
  return Promise.all(ops.map(async op=>{
    if(op.t!=='restore-ref')return op;
    const data=await store('pending:'+key+':'+op.rid);
    if(!data?.staged||data.t!=='all'||data.rid!==op.rid||!Array.isArray(data.list))throw new Error('missing replacement');
    return {...data,base:op.base,force:op.force};
  }));
}
