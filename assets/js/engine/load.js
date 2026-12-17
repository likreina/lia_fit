// Нагрузка (П-2, П-11). Разные способы записи одной нагрузки → одно значение L за повторение.
// Правила (CALC-SPEC §2):
//  • двусторонние с двумя гантелями: L = вес гантели × 2 («8 кг на гантель · всего 16 кг»);
//  • за повтор работает одна сторона (limbs 'each'): L = вес на эту сторону, повторения считаются по сторонам;
//  • движение одной ногой с весом в руках (limbs 'carry'): L = весь несомый вес, повторения по сторонам;
//  • вес грифа и стартовое сопротивление тренажёра не предполагаются: Смит, блоки и рычажные — в единицах записи;
//  • помощь гравитрона и свой вес в силовой тоннаж не входят; тоннаж без внешнего веса — null, а не 0.
import {EQ} from './catalog-map.js';

const isMachine = rec => EQ[rec.eq]?.k === 'machine';

/** @param {import('./types.js').Rec} rec @param {import('./types.js').SetRow} s @param {import('./types.js').Ctx} [ctx] @returns {import('./types.js').Load} */
export function loadOf(rec, s, ctx = {}) {
  const w = s.w == null || String(s.w) === '' ? null : +s.w, wt = rec.note.wt;
  if (EQ[rec.eq]?.k === 'assist' || wt === 'assist') return {kind: 'assist', unit: 'kg', v: w ?? 0, lo: w ?? 0, hi: w ?? 0, exact: w != null};
  if (wt === 'bw' || !(w > 0)) return none;
  if (isMachine(rec)) {                                    // Смит, блоки, рычажные, платформы
    const cal = rec.machine && ctx.machines?.[rec.machine];
    if (cal && cal.k > 0) return ext(round2((cal.base || 0) + cal.k * w), 'kg');
    return ext(w, 'rec');
  }
  const nd = rec.note.nd;
  switch (wt) {
    case 'arm':
      if (rec.limbs === 'each') return ext(w);             // одна гантель на работающую сторону
      if (nd === 1 || nd === 2) return ext(w * nd);
      return {kind: 'ext', unit: 'kg', v: null, lo: w, hi: 2 * w, exact: false, why: 'nd'};
    case 'sum':
      if (rec.limbs !== 'each') return ext(w);
      // сумма двух гантелей, а работает одна сторона: на сторону w/nd; число гантелей не предполагается
      if (nd === 1 || nd === 2) return ext(w / nd);
      return {kind: 'ext', unit: 'kg', v: null, lo: w / 2, hi: w, exact: false, why: 'nd'};
    case 'plates': {
      const bar = rec.note.bar ?? ctx.bars?.[rec.gym + ':' + rec.eq] ?? null;
      return bar > 0 ? ext(w + bar) : {kind: 'ext', unit: 'kg', v: null, lo: w, hi: null, exact: false, why: 'bar'};
    }
    default: return ext(w);                                // total, bar, leg, added
  }
}
/** Способ записи веса упражнения: всё, что нужно, чтобы перевести нагрузку L обратно в число для поля. */
export const modeOf = rec => ({eq: rec.eq, limbs: rec.limbs, gym: rec.gym, machine: rec.machine ?? null, note: {wt: rec.note?.wt ?? 'total', nd: rec.note?.nd ?? null, bar: rec.note?.bar ?? null}});
/**
 * Обратное преобразование: нагрузка за повтор L → вес в способе записи mode. Число гантелей, вес грифа
 * и калибровка не предполагаются: если их нет, возвращается null и нужно уточнение.
 * Пример: L 20 кг (две гантели всего) → «на гантель», nd 2 → 10.
 */
export function fromLoad(L, mode, ctx = {}) {
  if (L == null) return null;
  const wt = mode.note.wt, nd = mode.note.nd;
  if (EQ[mode.eq]?.k === 'assist' || wt === 'assist') return L;
  if (wt === 'bw') return null;
  if (isMachine(mode)) { const cal = mode.machine && ctx.machines?.[mode.machine]; return cal && cal.k > 0 ? round2((L - (cal.base || 0)) / cal.k) : L; }
  switch (wt) {
    case 'arm': if (mode.limbs === 'each') return L; return nd === 1 || nd === 2 ? round2(L / nd) : null;
    case 'sum': if (mode.limbs !== 'each') return L; return nd === 1 || nd === 2 ? round2(L * nd) : null;
    case 'plates': { const bar = mode.note.bar ?? ctx.bars?.[mode.gym + ':' + mode.eq] ?? null; return bar > 0 ? round2(L - bar) : null; }
    default: return L;
  }
}
/** @type {import('./types.js').Load} */
const none = {kind: 'none', unit: 'kg', v: 0, lo: 0, hi: 0, exact: true};
/** @param {number|null} v @param {'kg'|'rec'} [unit] @returns {import('./types.js').Load} */
const ext = (v, unit = 'kg') => ({kind: 'ext', unit, v, lo: v, hi: v, exact: true});
const round2 = x => Math.round(x * 100) / 100;

/**
 * Повторения подхода по сторонам. Никакого двойного умножения: каждая сторона — одна запись.
 * @returns {Array<{side: 'B'|'L'|'R', r: number, approx?: boolean}>}
 */
export function repsOf(rec, s) {
  const r = +s.r || 0;
  if (rec.limbs === 'both') return [{side: 'B', r}];
  if (s.rL != null || s.rR != null) return [{side: 'L', r: +s.rL || 0}, {side: 'R', r: +s.rR || 0}];
  if (s.side === 'L' || s.side === 'R') return [{side: s.side, r}];
  if (rec.repsMode === 'total') { const h = r / 2; return [{side: 'L', r: Math.floor(h), approx: r % 2 === 1}, {side: 'R', r: Math.ceil(h), approx: r % 2 === 1}]; }
  return [{side: 'L', r}, {side: 'R', r}];
}
/** Всего повторений подхода (по всем сторонам). */
export const repsTotal = (rec, s) => repsOf(rec, s).reduce((t, x) => t + x.r, 0);

/** Подпись нагрузки: в способе записи и итог за повтор. */
export function loadText(rec, s, ctx) {
  const L = loadOf(rec, s, ctx), w = s.w, wt = rec.note.wt;
  if (L.kind === 'assist') return `помощь ${n(w)} кг`;
  if (L.kind === 'none') return 'свой вес';
  if (L.unit === 'rec') return `${n(w)} по записи тренажёра`;
  if (isMachine(rec)) return `${n(w)} по шкале · ≈${n(L.v)} кг по калибровке`;
  if (wt === 'arm') {
    if (rec.limbs === 'each') return `${n(w)} кг · на каждую сторону`;
    return L.exact ? (rec.note.nd === 2 ? `${n(w)} кг на гантель · всего ${n(L.v)} кг` : `${n(w)} кг · одна гантель`) : `${n(w)} кг на гантель · число гантелей не указано (${n(L.lo)}–${n(L.hi)} кг)`;
  }
  if (wt === 'sum') return `всего ${n(w)} кг`;
  if (wt === 'leg') return `${n(w)} кг · на каждую ногу`;
  if (wt === 'added') return `+${n(w)} кг к своему весу`;
  if (wt === 'plates') return L.exact ? `${n(w)} кг блинов + гриф = ${n(L.v)} кг` : `${n(w)} кг блинов · вес грифа не указан`;
  return `${n(w)} кг`;
}
/** Согласование числительного: pl(3, 'подход', 'подхода', 'подходов') → «подхода». */
export const pl = (k, one, few, many) => { const a = Math.abs(k) % 100, b = a % 10; return a > 10 && a < 20 ? many : b === 1 ? one : b >= 2 && b <= 4 ? few : many; };
export const n = x => x == null ? '—' : String(Math.round(x * 100) / 100).replace('.', ',');

/**
 * Тоннаж одной записи по корзинам. Смешивать корзины нельзя:
 *  kg     — точный тоннаж в кг (null, если есть неуточнённые подходы или внешнего веса нет);
 *  kgLo/kgHi — диапазон для неуточнённых (hi null — сверху не ограничен);
 *  rec    — тоннаж в единицах записи тренажёров (сравним только на той же машине);
 *  noExt  — в записи нет внешнего веса (свой вес / помощь): это не «0 работы».
 */
export function tonnage(rec, ctx) {
  let kg = 0, lo = 0, hi = 0, recU = 0, exact = true, ext = 0, assist = false;
  for (const s of rec.sets) {
    if (s.warm) continue;
    const L = loadOf(rec, s, ctx), R = repsTotal(rec, s);
    if (L.kind === 'assist') { assist = true; continue; }
    if (L.kind === 'none') continue;
    ext++;
    if (L.unit === 'rec') { recU += L.v * R; continue; }
    if (L.exact) { kg += L.v * R; lo += L.v * R; if (hi != null) hi += L.v * R; continue; }
    exact = false; lo += L.lo * R; hi = L.hi == null || hi == null ? null : hi + L.hi * R;
  }
  const hasKg = ext > 0 && (kg > 0 || lo > 0);
  return {kg: hasKg && exact ? kg : null, kgLo: hasKg ? lo : null, kgHi: hasKg ? hi : null, rec: recU || null, exact, noExt: ext === 0, assist};
}

/**
 * Сводка тоннажа по набору записей. Достоверное и предполагаемое не смешиваются.
 * share — доля точного тоннажа в кг от нижней оценки всего тоннажа в кг.
 */
export function tonnageSummary(recs, ctx) {
  let exactKg = 0, uLo = 0, uHi = 0, nU = 0, recU = 0, noExt = 0;
  for (const rec of recs) {
    const t = tonnage(rec, ctx);
    if (t.noExt) { noExt++; continue; }
    recU += t.rec || 0;
    if (t.kg != null) exactKg += t.kg;
    else if (t.kgLo != null) { nU++; uLo += t.kgLo; uHi = t.kgHi == null || uHi == null ? null : uHi + t.kgHi; }
  }
  const tot = exactKg + uLo;
  return {exact: exactKg, unsureLo: uLo, unsureHi: uHi, unsureRecs: nU, machineRec: recU, noExtRecs: noExt, share: tot > 0 ? exactKg / tot : 1};
}

/**
 * Средний тоннаж подхода — только по подходам с точной нагрузкой в кг; при неуточнённых — диапазон.
 * @returns {{v: number|null, lo: number|null, hi: number|null, sets: number, of: number}}
 */
export function avgSetTonnage(rec, ctx) {
  const W = rec.sets.filter(s => !s.warm).map(s => ({L: loadOf(rec, s, ctx), R: repsTotal(rec, s)})).filter(x => x.L.kind === 'ext' && x.L.unit === 'kg');
  if (!W.length) return {v: null, lo: null, hi: null, sets: 0, of: 0};
  const ex = W.filter(x => x.L.exact);
  if (ex.length === W.length) { const v = ex.reduce((t, x) => t + x.L.v * x.R, 0) / W.length; return {v, lo: v, hi: v, sets: W.length, of: W.length}; }
  const lo = W.reduce((t, x) => t + x.L.lo * x.R, 0) / W.length;
  const hi = W.some(x => x.L.hi == null) ? null : W.reduce((t, x) => t + x.L.hi * x.R, 0) / W.length;
  return {v: null, lo, hi, sets: ex.length, of: W.length};
}
