// A1 · независимый эталон расчётов для сверки. Не импортирует код приложения:
// формулы переписаны с docs/architecture/CALCULATIONS.md (§1 вес и тоннаж, §2 ≈1ПМ).
// Где методика не определяет правило, ветка помечена «решение» и выбрана по CALC-SPEC (П-11: разминка не входит).

const ASSIST = /гравитрон/i, BODY = /отжиман|планк|подтягивания с резинкой/i;
const UNI = /болгарск|выпад|одной рукой|гантели в наклоне/i;      // справочник: односторонние (uni)

/** Бжицки, только подходы до 10 повторов (E1_MAX). */
export const brz = (w, r) => (w > 0 && r > 0 && r <= 10 ? w * 36 / (37 - r) : null);

/** Подходы записи: sets[] или s × (w, r); строка без числа подходов (или с 0), но с весом или повторами — один подход. */
// Пропущенные в подходе вес и повторы берутся из строки записи (пропуск — undefined или null; явный 0 остаётся 0).
// Разминка — строка `wu`, подход `wu` или `k: 'w'` (решение владелицы по A1-D04).
export const setsOf = it => (it.sets?.length ? it.sets.filter(Boolean).map(s => ({w: s.w ?? it.w, r: s.r ?? it.r, warm: !!(it.wu || s.wu || s.k === 'w')}))
  : Array.from({length: +it.s > 0 ? Math.floor(+it.s) : (+it.w > 0 || +it.r > 0 ? 1 : 0)}, () => ({w: it.w, r: it.r, warm: !!it.wu})));

/** Число снарядов: явное nd → одна гантель при опоре на степ/руку (sp/st) → иначе null (уточнить). */
export function ndOracle(it) {
  if (it.wt !== 'arm') return 1;
  if (it.nd) return it.nd;
  if (it.sp || it.st) return 1;
  return null;   // §1 (решение владелицы по A1-D03): «на руку» без nd — неоднозначно у любого упражнения с гантелями
}

/** Внешний вес подхода, кг. Помощь и свой вес — 0; неоднозначное число гантелей — null. */
export function extOracle(it, w) {
  if (ASSIST.test(it.ex) || BODY.test(it.ex) || !(w > 0)) return 0;
  const nd = ndOracle(it);
  return nd == null ? null : w * nd;
}

export const sidesOracle = it => (it.sd || (it.wt === 'leg' ? 2 : UNI.test(it.ex) ? 2 : it.wt === 'arm' && ndOracle(it) === 1 ? 2 : 1));

/** Рабочий тоннаж записи (разминка — решение по П-11: не входит). null — если вес неоднозначен. */
export function tonOracle(it) {
  let t = 0;
  for (const s of setsOf(it)) {
    if (s.warm) continue;
    const e = extOracle(it, s.w);
    if (e == null) return null;
    t += e * sidesOracle(it) * s.r;
  }
  return t;
}

/** Лучший ≈1ПМ записи по рабочим подходам. */
export function e1Oracle(it) {
  let best = null;
  for (const s of setsOf(it)) {
    if (s.warm || ASSIST.test(it.ex)) continue;
    const e = extOracle(it, s.w);
    if (e == null) return null;
    const v = brz(e, s.r);
    if (v != null && (best == null || v > best)) best = v;
  }
  return best;
}

export const workoutTonOracle = w => (w.items || []).reduce((a, it) => a + (tonOracle(it) ?? 0), 0);

/** Сколько записей тренировки не вошли в тоннаж из-за неизвестного веса (сумма выше — неполная). */
export const workoutTonUnsureOracle = w => (w.items || []).filter(it => tonOracle(it) == null).length;

/**
 * Доли мышц для упражнений эталонного дневника, %. Справочные данные, переписанные вручную из справочника упражнений
 * (assets/js/catalog.js, поле m), не из кода muscles.js. Упражнение, которого здесь нет, — без разметки.
 */
export const MUSCLE_SHARES = {
  'Жим штанги лёжа': {chest: 60, triceps: 25, frontdelt: 15},
  'Жим гантелей лёжа': {chest: 60, triceps: 20, frontdelt: 20},
  'Болгарские выпады': {quads: 40, glutes: 40, adductors: 10, hams: 10},
  'Подтягивания в гравитроне': {lats: 55, biceps: 25, midback: 15, reardelt: 5},
  'Отжимания': {chest: 55, triceps: 25, frontdelt: 15, abs: 5},
  'Разгибания на квадрицепс': {quads: 100},
  'Выпады с гантелями': {quads: 45, glutes: 35, adductors: 10, hams: 10},
  'Присед со штангой': {quads: 45, glutes: 30, adductors: 15, erectors: 10},
  'Тяга гантели в наклоне': {lats: 45, midback: 30, biceps: 15, reardelt: 10},
  'Сгибания голени лежа': {hams: 100},
  'Подтягивания с резинкой': {lats: 55, biceps: 25, midback: 15, reardelt: 5},
  'Планка': {abs: 70, obliques: 20, frontdelt: 10},
  'Отведения вбок': {reardelt: 70, midback: 30},
  'Боковые отведения': {sidedelt: 85, midback: 10, frontdelt: 5},
};

/**
 * Нагрузка на мышцы по §8 (решение A1-D06): рабочий тоннаж записи §1 делится по долям; вес тела, помощь и калибровка не
 * добавляются; без разметки — в нераспределённый тоннаж, мышцы не назначаются. Архивные тренировки не входят.
 * Возвращает {per, alloc, unalloc, journal}; journal = alloc + unalloc = Σ рабочего тоннажа тех же тренировок.
 */
export function muscleOracle(W, from = '', to = '') {
  const per = {};
  let alloc = 0, unalloc = 0, journal = 0;
  for (const w of W) {
    if (w.arch || (from && w.date < from) || (to && w.date > to)) continue;
    for (const it of w.items || []) {
      const t = tonOracle(it) ?? 0;
      if (!t) continue;
      journal += t;
      const sh = MUSCLE_SHARES[it.ex];
      if (!sh) { unalloc += t; continue; }
      for (const [k, pct] of Object.entries(sh)) { per[k] = (per[k] || 0) + t * pct / 100; alloc += t * pct / 100; }
    }
  }
  return {per, alloc, unalloc, journal};
}

/**
 * Нагрузка на мышцы в рабочих подходах (решение владелицы A1-D06 от 17.12.2026, 20:22). Независимая запись правила:
 * каждый рабочий подход (без разминки) — 1 подход основной мышце (наибольшая доля в MUSCLE_SHARES, при равенстве — каждой),
 * 0,5 — каждой другой мышце с долей. Вес снаряда, тела и помощь не влияют. Без разметки — в unalloc. Архив не входит.
 * total — все рабочие подходы журнала за период.
 */
export function muscleSetsOracle(W, from = '', to = '') {
  const per = {};
  let total = 0, unalloc = 0;
  for (const w of W) {
    if (w.arch || (from && w.date < from) || (to && w.date > to)) continue;
    for (const it of w.items || []) {
      const n = setsOf(it).filter(s => !s.warm).length;
      if (!n) continue;
      total += n;
      const sh = MUSCLE_SHARES[it.ex];
      if (!sh) { unalloc += n; continue; }
      const top = Math.max(...Object.values(sh));
      for (const [k, pct] of Object.entries(sh)) per[k] = (per[k] || 0) + (pct === top ? n : n / 2);
    }
  }
  return {per, total, unalloc};
}
