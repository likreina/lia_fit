// Адаптер: текущий формат дневника (data.json, develop d555652) → канонические записи ядра.
// Разбор названий берётся из кода приложения (resolve, catalogEntry); поверх него — разложение vid (catalog-map).
// Данные дневника не меняются.
import {splitVid, limbsOf, NAME_FIX, EQ} from './catalog-map.js';
import {sidOf, derivedSid} from './ids.js';
import {resolve, catalogEntry, paramsOfText} from '../exercises.js';
import {wtOf} from '../core.js';

const cache = new Map();
/** resolve с кешем по полям, от которых он зависит (S2: разбор названий — 90% времени адаптера). */
function res(it) {
  const k = [it.ex, it.src, it.v, it.n, it.l, it.fid, it.vid, it.nd, it.sp, it.st, it.rom, it.grip, it.band, it.mc, it.w > 0, it.wt].join('\u0001');
  let r = cache.get(k); if (!r) cache.set(k, r = resolve(it)); return r;
}
export const clearCache = () => cache.clear();

/** @param {any} it0 строка дневника @param {any} w тренировка @param {number} i @returns {import('./types.js').Rec} */
export function recOf(it0, w, i) {
  // вес может быть только у отдельных подходов (скаляр w пуст): способ записи определяется по весу подходов, а не «свой вес»
  const sw = (it0.sets || []).find(s => s?.w > 0)?.w, it = it0.w > 0 || !(sw > 0) ? it0 : {...it0, w: sw};
  const fx = NAME_FIX[it.ex];
  const r = fx && !it.fid ? {...res({...it, fid: fx.fid, vid: fx.vid}), fid: fx.fid, vid: fx.vid} : res(it), p = r.p;
  const sv = splitVid(r.fid, r.vid);
  const eq = it.m === true && EQ[sv.eq]?.k === 'free' && sv.eq === '?' ? 'mc' : sv.eq;
  const wt0 = wtOf(it), k = EQ[eq]?.k;
  const wt = k === 'assist' ? 'assist' : k === 'machine' ? 'reading' : !(it.w > 0) ? 'bw' : eq === 'bw' ? 'added' : wt0 === 'total' && eq === 'bb' ? 'bar' : wt0;
  const limbs = limbsOf(r.fid, r.uni, sv.limbs || (wt === 'leg' ? 'each' : null));
  let nd = it.nd === 1 || it.nd === 2 ? it.nd : sv.nd ?? (p.nd === 1 || p.nd === 2 ? p.nd : null);
  // двусторонние движения с весом «на руку»: по гантели в каждой руке; неоднозначны только семейства, где держат одну или две
  if (wt === 'arm' && nd == null && limbs === 'both' && !r.amb.includes('nd')) nd = 2;
  const cond = {...sv.cond};
  for (const d of ['rom', 'st', 'sp', 'grip', 'stance', 'focus', 'band', 'pos']) if (p[d] != null && p[d] !== 'norm') cond[d] = p[d];
  // подход хранит все свои поля (manual, side, rL, rR, rir, rpe, t, k, неизвестные расширения); ядро только добавляет
  // нормализованные w/r/warm и постоянный ключ sid (свой id подхода или временный derivedSid до назначения)
  const sets = Array.isArray(it.sets) && it.sets.length
    ? it.sets.filter(Boolean).map((s, k) => ({...s, w: s.w ?? it0.w ?? null, r: +(s.r ?? it0.r) || 0, ...(s.wu || s.k === 'w' || it.wu ? {warm: true} : {}), sid: sidOf(s) ?? derivedSid(w.id, it.iid, k, s), ...(sidOf(s) ? {} : {sidKind: 'derived'})}))
    : Array.from({length: Math.max(1, +it.s || 1)}, (_, k) => ({w: it.w ?? null, r: +it.r || 0, ...(it.wu ? {warm: true} : {}), sid: derivedSid(w.id, it.iid, k, null), sidKind: 'derived'}));
  const byName = res({ex: it.ex, v: it.v, n: it.n, w: it.w, wt: it.wt, m: it.m});
  const nameEq = it.vid ? splitVid(byName.fid, byName.vid).eq : null;
  return {
    ref: {wid: w.id, i, ...(it.iid ? {iid: it.iid} : {})}, date: w.date, gym: w.gym || '', name: it.ex, src: it.src,
    fid: r.fid, eq, machine: it.mc || null, limbs, repsMode: it.sd === 1 ? 'total' : 'perSide',
    note: {wt, nd: wt === 'arm' || wt === 'sum' ? nd : null, bar: null}, cond, sets,
    arch: !!w.arch, excl: !!(w.excl || it.excl), linked: !!it.was,
    srcFid: it.src ? res({ex: it.src}).fid : null, nameEq: nameEq && nameEq !== eq ? nameEq : null, known: !!catalogEntry(it.ex) || r.known,
  };
}
// Поля, которые могут стоять у отдельного подхода и меняют способ записи или упражнение (как в workoutFacts у Codex:
// {...строка, ...подход}). Строка с такими подходами делится на части с одинаковыми параметрами; ссылка ref общая + part.
const SET_OWN = new Set(['w', 'r', 'rL', 'rR', 'side', 'rir', 'rpe', 'manual', 't', 'k', 'wu', 'id', 'sid', 'note', 'n']);
/** Все канонические записи одной строки дневника (обычно одна). Порядок и sid подходов сохраняются. */
export function itemRecs(it, w, i) {
  const sets = Array.isArray(it.sets) ? it.sets.filter(Boolean) : [];
  const own = s => Object.fromEntries(Object.entries(s).filter(([k]) => !SET_OWN.has(k) && !k.startsWith('_')));
  if (!sets.some(s => Object.keys(own(s)).length)) return [recOf(it, w, i)];
  const parts = new Map();
  sets.forEach((s, k) => { const o = own(s), key = JSON.stringify(Object.entries(o).sort()); (parts.get(key) || parts.set(key, {o, sets: []}).get(key)).sets.push({...s, sid: sidOf(s) ?? derivedSid(w.id, it.iid, k, s)}); });
  return [...parts.values()].map(({o, sets}, part) => { const r = recOf({...it, ...o, sets}, w, i); r.ref = {...r.ref, part}; return r; });
}
export const recsOf = diary => diary.workouts.flatMap(w => (w.items || []).flatMap((it, i) => itemRecs(it, w, i)));

/**
 * Строка программы → план для зачёта. Условия тренера берутся из его формулировки (src или ex), как reqOf в приложении.
 * @param {any} row {src, ex, plan:[{s, r, raw}], alt}  @param {number} week 1..N
 */
export function planOf(row, week) {
  const ident = name => { const fx = NAME_FIX[name]; return fx ? {...res({ex: name, fid: fx.fid, vid: fx.vid}), fid: fx.fid, vid: fx.vid} : res({ex: name}); };
  const reqOf = (r, names) => { const sv = splitVid(r.fid, r.vid), req = {...sv.cond}; for (const nm of names) { const tx = paramsOfText(nm || ''); for (const d of ['rom', 'st', 'sp', 'grip']) if (tx[d] != null && tx[d] !== 'norm') req[d] = tx[d]; } return {eq: sv.eq, req}; };
  // назначенное упражнение — строка программы (ex, как её приняла владелица); формулировка тренера (src) — источник условий,
  // если это то же семейство; если тренер назвал другое упражнение — это видимая пометка, а не молчаливая подмена
  const name = row.ex || row.src, r = ident(name), s = row.src ? ident(row.src) : null, same = !s || s.fid === r.fid;
  const {eq, req} = reqOf(r, same ? [name, row.src] : [name]);
  const pw = (row.plan || [])[week - 1] || (row.plan || []).at(-1) || {};
  const rr = String(pw.raw || '').match(/(\d+)\s*[-–]\s*(\d+)\s*$/);
  // вес тренера: по подходам (пирамида pw.sets), по неделе (row.ws), общий (row.w). Способ записи — как у этого упражнения
  // в приложении (wtOf); число гантелей — из названия, иначе неизвестно (зачёт попросит уточнить, а не угадает)
  const cw = pw.w ?? row.ws?.[week - 1] ?? row.w ?? null, psets = Array.isArray(pw.sets) ? pw.sets.map(x => ({w: +x.w || null, r: +x.r || 0})) : null;
  // способ записи веса тренера: указан в строке программы (row.wt) или по умолчанию для упражнения
  const wt0 = cw > 0 || psets ? row.wt || wtOf({ex: name, w: cw ?? psets?.[0]?.w}) : null, k0 = EQ[eq]?.k;
  const wt = k0 === 'assist' ? 'assist' : k0 === 'machine' ? undefined : wt0 === 'total' && eq === 'bb' ? undefined : wt0 === 'total' ? undefined : wt0;
  const nd = r.p?.nd === 1 || r.p?.nd === 2 ? r.p.nd : null;
  return {name, fid: r.fid, eq, s: +pw.s || psets?.length || 0, r: rr ? +rr[1] : +pw.r || psets?.[0]?.r || 0, rHi: rr ? +rr[2] : undefined, req,
    ...(cw > 0 ? {w: cw} : psets ? {w: Math.max(...psets.map(x => x.w || 0))} : {}), ...(psets ? {sets: psets} : {}), ...(wt ? {wt, nd} : {}), limbs: limbsOf(r.fid, r.uni, null),
    srcNote: same ? null : 'в формулировке тренера другое упражнение — строка программы заменяет его',
    alt: (row.alt || []).map(a => { const x = ident(a), q = reqOf(x, [a]); return {fid: x.fid, eq: q.eq, req: q.req, name: a}; })};
}
