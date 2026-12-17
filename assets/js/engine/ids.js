// Постоянные идентификаторы тренировок, строк и подходов (П-12, условно; миграция реальных данных не выполняется).
// iid — короткий (8 символов) и уникален внутри тренировки; ссылка на строку = {wid, iid} (экономия ~25 % объёма против wid:hash).
// Требования: одинаковый результат на разных устройствах (детерминированно, без времени и случайности);
// идемпотентность (повторный запуск ничего не меняет); существующие id не трогаются; неизвестные поля сохраняются;
// без коллизий при одновременной миграции двумя устройствами (одинаковые входы → одинаковые id, разные → разные).

/** cyrb53 — быстрый 53-битный хеш строки, одинаковый в браузере и Node. */
export function h53(str, seed = 0) {
  let a = 0xdeadbeef ^ seed, b = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
// содержимое строки без служебных полей: от него зависит id новой строки
const itemSig = it => JSON.stringify([it.ex, it.src || '', it.s, it.r, it.w ?? null, it.wt || '', it.v || '', it.n || '', it.l || '', it.mc || '']);
const wSig = w => JSON.stringify([w.date, w.gym || '', (w.items || []).map(itemSig)]);

/**
 * Назначить недостающие id. Возвращает новый дневник и отчёт; вход не меняется.
 * @returns {{diary: any, added: {workouts: number, items: number}, changed: boolean}}
 */
export function assignIds(diary) {
  const out = structuredClone(diary), used = new Set(), added = {workouts: 0, items: 0};
  for (const w of out.workouts || []) if (w.id) used.add(w.id);
  for (const w of out.workouts || []) {
    if (!w.id) { w.id = uniq('w-' + w.date + '-' + h53(wSig(w)), used); added.workouts++; }
    const seen = new Map(), iu = new Set((w.items || []).filter(it => it.iid).map(it => it.iid));
    for (const it of w.items || []) {
      if (it.iid) continue;
      const sig = itemSig(it), occ = seen.get(sig) || 0; seen.set(sig, occ + 1);
      it.iid = uniq(h53(sig + '#' + occ).slice(0, 8), iu); added.items++;
    }
  }
  return {diary: out, added, changed: added.workouts + added.items > 0};
}
function uniq(id, used) { let x = id, k = 1; while (used.has(x)) x = id + '-' + (++k); used.add(x); return x; }

/**
 * Постоянный id подхода (контракт F4 с Codex). Порядковый номер — не идентификатор.
 *  • существующие set.id / set.sid сохраняются как есть, никогда не перенумеровываются;
 *  • новый подход в интерфейсе получает crypto.randomUUID() (как workout-patch.js у Codex);
 *  • подходы старых записей без id получают sid один раз, при первой записи строки, детерминированно
 *    от (wid, iid, номер, w, r) на момент назначения: два устройства, назначившие одновременно, получат одно и то же;
 *    после назначения sid хранится в подходе, и дальнейшие вставки, удаления и перестановки его не меняют;
 *  • до назначения ядро использует временный ключ derivedSid — только в памяти, правки к нему привязываются вместе
 *    с отпечатком подхода (fp), чтобы найти подход и после правки строки или выявить конфликт.
 */
export const sidOf = s => s?.sid ?? s?.id ?? null;
export const derivedSid = (wid, iid, k, s) => 'd' + h53([wid, iid ?? '', k, s?.w ?? null, s?.r ?? null].join('|')).slice(0, 9);
export const setFp = s => JSON.stringify([s?.w ?? null, s?.r ?? null, s?.rL ?? null, s?.rR ?? null, s?.side ?? null]);
/** Назначить sid всем подходам строки, у которых нет id/sid. Вход не меняется. Неизвестные поля подходов сохраняются. */
export function assignSetIds(item, wid) {
  if (!Array.isArray(item.sets) || !item.sets.length) return item;
  const used = new Set(item.sets.map(sidOf).filter(Boolean));
  return {...item, sets: item.sets.map((s, k) => sidOf(s) ? s : {...s, sid: uniq(derivedSid(wid, item.iid, k, s), used)})};
}
/** Старая строка без sets (s × w × r) → явные подходы с sid; скаляры сохраняются для старых клиентов. */
export function explodeSets(item, wid) {
  if (Array.isArray(item.sets) && item.sets.length) return assignSetIds(item, wid);
  const n = Math.max(1, +item.s || 1);
  return assignSetIds({...item, sets: Array.from({length: n}, () => ({w: item.w ?? null, r: item.r ?? null}))}, wid);
}
/** Операции редактора подходов. Все сохраняют id остальных подходов; скаляры s/w/r — по правилу Codex (patchSets). */
const mirror = (item, sets) => { const next = {...item, sets, s: sets.length}; for (const k of ['w', 'r']) if (k in item && item.sets?.[0] && item[k] === item.sets[0][k]) next[k] = sets[0]?.[k] ?? null; return next; };
export const insertSet = (item, at, set, uuid = () => crypto.randomUUID()) => { const sets = [...item.sets]; sets.splice(at, 0, {...set, sid: sidOf(set) ?? uuid()}); return mirror(item, sets); };
export const deleteSet = (item, sid) => mirror(item, item.sets.filter(s => sidOf(s) !== sid));
export const moveSet = (item, sid, to) => { const sets = item.sets.filter(s => sidOf(s) !== sid); sets.splice(to, 0, item.sets.find(s => sidOf(s) === sid)); return mirror(item, sets); };
export const patchSet = (item, sid, delta) => mirror(item, item.sets.map(s => sidOf(s) === sid ? {...s, ...delta} : s));

/** Проверки целостности: уникальность id и сохранение всех исходных полей. */
export function checkIds(before, after) {
  const problems = [], W = new Set(), I = new Set();
  for (const w of after.workouts) {
    if (W.has(w.id)) problems.push('повтор id тренировки ' + w.id); W.add(w.id);
    for (const it of w.items || []) { const k = w.id + '/' + it.iid; if (I.has(k)) problems.push('повтор id строки ' + k); I.add(k); }
  }
  const lost = (a, b, path) => { for (const k of Object.keys(a)) { if (!(k in b)) problems.push('потеряно поле ' + path + k); else if (a[k] && typeof a[k] === 'object' && !Array.isArray(a[k])) lost(a[k], b[k] || {}, path + k + '.'); } };
  lost(before, after, '');
  before.workouts.forEach((w, i) => { lost(w, after.workouts[i], `workouts[${i}].`); (w.items || []).forEach((it, j) => lost(it, after.workouts[i].items[j], `workouts[${i}].items[${j}].`)); });
  return problems;
}
