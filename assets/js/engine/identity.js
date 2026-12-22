// Идентичность (П-1, П-3, П-4). Пять разных понятий, которые нельзя смешивать:
//  1) семейство fid и (редко) вариант движения mv — КЛЮЧ ИСТОРИИ: одна история на упражнение;
//  2) условия (амплитуда, степ, опора, хват, постановка, положение, акцент, резинка, работа сторон) — отметки внутри истории;
//  3) источник сопротивления (оборудование и конкретный тренажёр) — отдельный анализ сопротивления внутри истории;
//  4) группа сопоставимости = условия + источник сопротивления: только внутри неё веса сравниваются напрямую;
//  5) зачёт программы — programMatch, со своей таблицей эквивалентности по семейству.
// Вес, способ записи веса и число гантелей в ключи не входят.
import {EQ, familyEq} from './catalog-map.js';

export const DIMS = {
  rom: {n: 'Амплитуда', v: {deep: 'полная/глубокая', partial: 'неполная', '': 'обычная'}},
  st: {n: 'Степ', v: {1: 'со степа', '': 'без степа'}},
  sp: {n: 'Опора рукой', v: {1: 'с опорой', '': 'без опоры'}},
  grip: {n: 'Хват', v: {reverse: 'обратный', neutral: 'параллельный', wide: 'широкий', narrow: 'узкий', rope: 'канат', '': 'обычный'}},
  stance: {n: 'Постановка ног', v: {sumo: 'сумо', high: 'высокая', '': 'обычная'}},
  pos: {n: 'Положение', v: {goblet: 'гантель у груди', behind: 'за голову', chest: 'с упором грудью', lying: 'лёжа', seated: 'сидя', standing: 'стоя',
    side: 'лёжа на боку', floor: 'от пола', elev: 'от возвышения', smith: 'от грифа Смита', incline: 'на наклонной скамье', hang: 'в висе', elbows: 'в упоре на локтях', '': 'обычное'}},
  focus: {n: 'Акцент', v: {glutes: 'на ягодицы', '': 'обычный'}},
  band: {n: 'Резинка', v: {legs: 'на ногах', '': 'без резинки'}},
  limbs: {n: 'Работа сторон', v: {each: 'по одной стороне', carry: 'на одну ногу с весом', both: 'обе стороны', '': 'обе стороны'}},
};
export const dimText = (d, x) => DIMS[d]?.v[x ?? ''] ?? String(x);
const norm = (d, x) => x == null || x === 'norm' || x === 0 || (d === 'limbs' && x === 'both') ? '' : String(x);
const condOf = rec => ({...rec.cond, limbs: rec.limbs});

/** Ключ истории: одно упражнение — одна история, при любых условиях и оборудовании. */
export const historyKey = rec => rec.fid + (rec.mv ? '|' + rec.mv : '');

export const condKey = rec => { const c = condOf(rec); return Object.keys(DIMS).map(d => norm(d, c[d])).join('|'); };

/**
 * Источник сопротивления и уровень сопоставимости (П-4).
 *  confirmed — свободные веса одного вида (кг одинаковы в любом зале); свой вес; известная резинка;
 *              тренажёр с указанным id или объявленный эквивалентным;
 *  presumed  — тренажёр без id в том же зале (вероятно тот же), резинка без цвета.
 * Разные ключи — несопоставимы.
 * @returns {{key: string, level: 'confirmed'|'presumed'}}
 */
export function resOf(rec, ctx = {}) {
  const k = EQ[rec.eq]?.k || 'free';
  if (k === 'free') return {key: 'f:' + rec.eq, level: rec.eq === '?' ? 'presumed' : 'confirmed'};
  if (k === 'bw') return {key: 'bw', level: 'confirmed'};
  if (k === 'band') return rec.cond?.band ? {key: 'b:' + rec.cond.band, level: 'confirmed'} : {key: 'b:?', level: 'presumed'};
  if (rec.machine) return {key: 'm:' + (ctx.machines?.[rec.machine]?.eq || rec.machine), level: 'confirmed'};
  return {key: 'g:' + (rec.gym || '?') + ':' + rec.eq, level: 'presumed'};
}
export const resKey = (rec, ctx) => resOf(rec, ctx).key;

/** Ключ группы сопоставимости (внутри истории). Резинка — часть источника сопротивления, а не условие. */
export const compareKey = (rec, ctx) => { const c = EQ[rec.eq]?.k === 'band' ? {...rec, cond: {...rec.cond, band: undefined}} : rec; return condKey(c) + '#' + resKey(rec, ctx); };

/** Изменения между двумя записями — каждое отдельно, качественно, без баллов (П-6). */
export function changes(a, b, ctx = {}) {
  const out = [], ca = condOf(a), cb = condOf(b);
  const bandEq = EQ[a.eq]?.k === 'band' && EQ[b.eq]?.k === 'band';
  for (const d of Object.keys(DIMS)) { const x = norm(d, ca[d]), y = norm(d, cb[d]); if (x !== y) out.push({dim: d, from: x, to: y, text: changeText(d, x, y)}); }
  if (bandEq) return out;
  if (a.eq !== b.eq) out.push({dim: 'eq', from: a.eq, to: b.eq, text: `Оборудование: ${EQ[a.eq]?.n || a.eq} → ${EQ[b.eq]?.n || b.eq}`});
  else {
    const ra = resOf(a, ctx), rb = resOf(b, ctx);
    if (ra.key !== rb.key) out.push({dim: 'res', from: ra.key, to: rb.key, text: a.machine || b.machine ? 'Другой тренажёр' : a.gym !== b.gym ? `Другой зал: тренажёр может отличаться` : 'Другой источник сопротивления'});
  }
  return out;
}
/** Качественное описание одного изменения. Направление указывается только там, где оно однозначно. */
export function changeText(d, x, y) {
  if (d === 'rom') {
    const o = {partial: 0, '': 1, deep: 2};
    if (x in o && y in o) return o[y] > o[x] ? 'Амплитуда увеличена' : 'Амплитуда уменьшена';
  }
  if (d === 'st') return y ? 'Добавлен степ (больше амплитуда)' : 'Степ убран';
  if (d === 'sp') return y ? 'Добавлена опора рукой' : 'Опора рукой убрана';
  if (d === 'band') return `Резинка: ${dimText(d, x)} → ${dimText(d, y)}`;
  return `${DIMS[d].n}: ${dimText(d, x)} → ${dimText(d, y)}`;
}

/**
 * Зачёт строки программы (П-3). Отдельно: выполнено ли НАЗНАЧЕННОЕ упражнение (assigned).
 *  planned      — то же упражнение (семейство и оборудование);
 *  allowed      — вариант, разрешённый тренером (plan.alt), или замена, подтверждённая владелицей (plan.subOk / rec.subOk);
 *  equivalent   — эквивалентное оборудование по таблице семейства;
 *  other_variant — то же семейство, другое оборудование без эквивалентности;
 *  substitution — другое семейство, связь с планом отмечена при записи;
 *  none         — другое упражнение.
 * @param {{fid: string, eq: string, alt?: Array<{fid: string, eq?: string}>, subOk?: Array<{fid: string, eq?: string}>}} plan
 */
export function programMatch(plan, rec) {
  const find = (L = []) => L.find(a => a.fid === rec.fid && (!a.eq || a.eq === rec.eq)), inList = L => !!find(L);
  if (rec.fid === plan.fid) {
    if (rec.eq === plan.eq || plan.eq === '?' || plan.eq === 'any') return {kind: 'planned', assigned: true, why: 'то же упражнение'};
    if (inList(plan.alt)) return {kind: 'allowed', assigned: true, why: 'вариант, разрешённый тренером', alt: find(plan.alt)};
    if (familyEq(rec.fid, plan.eq, rec.eq)) return {kind: 'equivalent', assigned: true, why: `эквивалентное оборудование: ${EQ[rec.eq]?.n} вместо ${EQ[plan.eq]?.n}`};
    return {kind: 'other_variant', assigned: false, why: `другое оборудование: ${EQ[rec.eq]?.n || rec.eq} вместо ${EQ[plan.eq]?.n || plan.eq}`};
  }
  if (inList(plan.alt)) return {kind: 'allowed', assigned: true, why: 'вариант, разрешённый тренером', alt: find(plan.alt)};
  if (inList(plan.subOk) || rec.subOk) return {kind: 'allowed', assigned: true, why: 'замена, подтверждённая тобой'};
  if (rec.linked) return {kind: 'substitution', assigned: false, why: 'замена другим упражнением'};
  return {kind: 'none', assigned: false, why: 'другое упражнение'};
}
