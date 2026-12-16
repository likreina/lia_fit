// Прототип перехода data.json v2 → v3 и обратно (MIGRATION-PLAN). Не включён в приложение, к реальным данным не применялся.
// v3 к выпуску НЕ одобрен: здесь проверяется только, что переход можно сделать без потерь при сбоях.
//
// Формат v3 (барьер для старых клиентов, см. tools/old-client-sim.mjs): тот же путь data.json; workouts — объект
// {format: 3, list: [...]}, а не массив, поэтому parse() старого клиента бросает 'bad data' и он ничего не пишет;
// корень — объект. Строки получают iid, подходы — явный список с постоянным sid. Остальные ключи корня сохраняются.
//
// Порядок перехода на устройстве (migrateClient):
//  0. сохранить локально очередь и намерение перехода (lia_mig) — без этого переход не начинается;
//  1. скачать файл и его sha;  2. если уже v3 (перевело другое устройство) — только применить свою очередь;
//  3. иначе применить очередь к v2 настоящим applyOps приложения, перевести в v3, записать с sha (CAS);
//  4. 409 — скачать заново и повторить (не более 3 раз);  5. очередь очищается только после подтверждённой записи
//     и успешного сохранения пустой очереди; ошибка локального хранилища не теряет данные — удалённый файл главный.
import {assignIds, explodeSets, h53} from './ids.js';

export const FORMAT = 3;
/** Что лежит в файле: 2 — текущий формат, 3 — новый, 'future' — новее, чем знает клиент, 'bad' — не дневник. */
export function formatOf(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return Array.isArray(d) ? 2 : 'bad';
  if (Array.isArray(d.workouts)) return 2;
  const f = d.workouts?.format;
  if (f === FORMAT && Array.isArray(d.workouts.list)) return 3;
  return Number.isInteger(f) && f > FORMAT ? 'future' : 'bad';
}
/** Клиент пишет только тот формат, который знает целиком. Более новый формат — только чтение и просьба обновиться. */
export const canWriteFormat = d => [2, 3].includes(formatOf(d));

const sigOf = list => h53(JSON.stringify(list.map(w => [w.id, w.date, (w.items || []).length])));
/** v2 → v3. Детерминированно (одинаково на двух устройствах) и идемпотентно. Вход не меняется. */
export function toV3(d) {
  const f = formatOf(d);
  if (f === 3) return structuredClone(d);
  if (f !== 2) throw new Error('неизвестный формат: переход не выполняется');
  const src = Array.isArray(d) ? {workouts: d} : d;
  const {diary} = assignIds({workouts: src.workouts});
  const list = diary.workouts.map(w => ({...w, items: (w.items || []).map(it => explodeSets(it, w.id))}));
  const {workouts, ...rest} = structuredClone(src);
  const profile = {...(rest.profile || {})}, sys = {...(profile._sys || {})};
  sys.format = FORMAT; sys.migration = {from: 2, sig: sigOf(src.workouts)};
  profile._sys = sys;
  return {...rest, v: 3, profile, workouts: {format: FORMAT, list}};
}
/**
 * v3 → v2 (откат). Все тренировки, в том числе созданные после перехода, остаются; новые поля строк и подходов
 * сохраняются в объектах (старый клиент их не читает, но не стирает, пока строку не пересохранили формой — F4).
 */
export function fromV3(d) {
  if (formatOf(d) === 2) return structuredClone(d);
  if (formatOf(d) !== 3) throw new Error('откат возможен только из v3');
  const {workouts, ...rest} = structuredClone(d);
  const profile = {...(rest.profile || {})}, sys = {...(profile._sys || {})};
  sys.format = 2; sys.rolledBack = {from: 3}; delete sys.minApp; profile._sys = sys;
  return {...rest, v: 2, profile, workouts: workouts.list};
}

/**
 * Применить очередь операций старого формата к дневнику любого формата: через v2 и настоящий applyOps.
 * Операция 'all' (восстановление копии целиком) при переходе автоматически не применяется: она заменила бы
 * все тренировки, включая записанные другими устройствами; такие операции возвращаются в quarantine.
 */
export function applyQueue(d, ops, applyOps) {
  const quarantine = ops.filter(o => o.t === 'all'), safe = ops.filter(o => o.t !== 'all');
  const f = formatOf(d), src = Array.isArray(d) ? {workouts: d} : d;
  const list = f === 3 ? src.workouts.list : src.workouts;
  const st = {workouts: list, body: src.body || [], muscles: src.muscles || {}, machines: src.machines || [], profile: src.profile || {}, food: src.food || [], water: src.water || {}};
  const next = applyOps(structuredClone(st), safe);
  if (f !== 3) return {data: {...structuredClone(src), ...next}, quarantine};
  // в v3 новые тренировки из очереди получают id строк и подходов; метаданные v3 не меняются
  const {diary} = assignIds({workouts: next.workouts});
  const nl = diary.workouts.map(w => ({...w, items: (w.items || []).map(it => explodeSets(it, w.id))}));
  const {workouts, ...rest} = next;
  return {data: {...structuredClone(src), ...rest, profile: {...rest.profile, _sys: src.profile?._sys}, workouts: {...src.workouts, list: nl}}, quarantine};
}

/**
 * Переход на одном устройстве. net: {get(): {data, sha}, put(data, sha)} (put бросает {status: 409} при чужой версии);
 * ls: {get(k), set(k, v) → boolean} как обёртка приложения. Возвращает итог без исключений.
 */
export async function migrateClient({net, ls, applyOps, device = 'dev', tries = 3}) {
  const pend = JSON.parse(ls.get('lia_pend') || '[]');
  if (!ls.set('lia_mig', JSON.stringify({state: 'start', device}))) return {ok: false, why: 'storage', wrote: false, pend};
  for (let k = 0; k < tries; k++) {
    let got;
    try { got = await net.get(); } catch (e) { return {ok: false, why: 'net', wrote: false, pend}; }
    const f = formatOf(got.data);
    if (f === 'future') return {ok: false, why: 'future', wrote: false, pend};
    if (f === 'bad') return {ok: false, why: 'bad', wrote: false, pend};
    const {data, quarantine} = applyQueue(got.data, pend, applyOps);
    const v3 = toV3(data);
    const same = f === 3 && JSON.stringify(v3) === JSON.stringify(got.data);
    try { if (!same) await net.put(v3, got.sha); }
    catch (e) { if (e.status === 409 || e.status === 422) continue; return {ok: false, why: 'net', wrote: false, pend}; }
    // запись подтверждена: очередь сокращается до карантина; если хранилище недоступно — очередь остаётся
    // (повторное применение 'up' по id идемпотентно), а кеш помечается устаревшим и при запуске читается с сервера
    const left = ls.set('lia_pend', JSON.stringify(quarantine));
    const cached = ls.set('lia_fit_v1', JSON.stringify(v3.workouts.list));
    ls.set('lia_mig', JSON.stringify({state: 'done', device}));
    return {ok: true, wrote: !same, already: f === 3, data: v3, quarantine, pendCleared: left, cacheFresh: cached, attempts: k + 1};
  }
  return {ok: false, why: 'conflict', wrote: false, pend};
}
