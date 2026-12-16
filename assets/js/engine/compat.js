// Совместимость нового формата со старыми клиентами (П-12). Проверено на коде d555652 (tools/old-client-sim.mjs):
//  • новые ключи в КОРНЕ data.json старый клиент стирает при любом сохранении (parse/putRemote знают только 8 ключей);
//  • новые поля ТРЕНИРОВКИ сохраняются (правка делает {...старая тренировка, ...}, applyOps 'up' кладёт объект целиком);
//  • новые поля СТРОКИ теряются при правке через форму (F4) — строка собирается заново из полей формы;
//  • вложенные поля profile сохраняются (profile хранится и пишется целиком).
// Поэтому до обновления всех клиентов: правки хранятся в тренировке (w.fx), ссылаются на iid с запасным отпечатком,
// а признак минимальной версии — в profile._sys, который старый клиент не стирает.

/** Отпечаток строки для повторной привязки правки, если старый клиент потерял iid. */
export const fingerprint = (it, i) => ({i, ex: it.ex, s: it.s, r: it.r, w: it.w ?? null});

/** Собрать правки из тренировок (w.fx) и привязать к строкам: по iid, иначе по отпечатку; не найдено — «осиротевшие». */
export function collectFixes(diary) {
  const fixes = [], orphans = [], reattached = [];
  for (const w of diary.workouts || []) for (const f of w.fx || []) {
    if (f.undo) { fixes.push(f); continue; }
    const items = w.items || [];
    let i = items.findIndex(it => it.iid && it.iid === f.ref.iid);
    if (i < 0 && f.fp) {
      const c = items.map((it, k) => [it, k]).filter(([it]) => it.ex === f.fp.ex && it.s === f.fp.s && it.r === f.fp.r && (it.w ?? null) === f.fp.w);
      if (c.length === 1) { i = c[0][1]; reattached.push(f.id); }
      else if (c.length > 1) { const same = c.find(([, k]) => k === f.fp.i); if (same) { i = same[1]; reattached.push(f.id); } }
    }
    if (i < 0) { orphans.push(f); continue; }
    fixes.push({...f, ref: {wid: w.id, i, ...(items[i].iid ? {iid: items[i].iid} : {})}});
  }
  return {fixes, orphans, reattached};
}

/** Положить правку в тренировку (новая копия дневника). */
export function storeFix(diary, fix) {
  const out = structuredClone(diary), w = out.workouts.find(x => x.id === fix.ref.wid);
  if (!w) throw new Error('нет тренировки ' + fix.ref.wid);
  const it = w.items?.[fix.ref.i];
  (w.fx ||= []).push({...fix, ...(it ? {fp: fingerprint(it, fix.ref.i)} : {})});
  return out;
}

/** Запрет записи для клиента старее минимальной версии (читается новым клиентом из profile._sys). */
export function canWrite(remote, appVersion) {
  const min = remote?.profile?._sys?.minApp;
  return !min || cmp(appVersion, min) >= 0;
}
const cmp = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };

/** Отметка клиента: каждое устройство пишет свою версию; новый формат включается, когда все известные устройства ≥ minApp. */
export function heartbeat(diary, device, appVersion, at) {
  const out = structuredClone(diary); const sys = ((out.profile ||= {})._sys ||= {}); (sys.clients ||= {})[device] = {v: appVersion, at};
  return out;
}
export const allAtLeast = (diary, v) => Object.values(diary.profile?._sys?.clients || {}).every(c => cmp(c.v, v) >= 0);
