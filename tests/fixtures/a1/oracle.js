// A1 · независимый эталон расчётов для сверки. Не импортирует код приложения:
// формулы переписаны с docs/architecture/CALCULATIONS.md (§1 вес и тоннаж, §2 ≈1ПМ).
// Где методика не определяет правило, ветка помечена «решение» и выбрана по CALC-SPEC (П-11: разминка не входит).

const ASSIST = /гравитрон/i, BODY = /отжиман|планк|подтягивания с резинкой/i;
const UNI = /болгарск|выпад|одной рукой|гантели в наклоне/i;      // справочник: односторонние (uni)

/** Бжицки, только подходы до 10 повторов (E1_MAX). */
export const brz = (w, r) => (w > 0 && r > 0 && r <= 10 ? w * 36 / (37 - r) : null);

/** Подходы записи: sets[] или s × (w, r). */
export const setsOf = it => (it.sets?.length ? it.sets.map(s => ({w: s.w ?? it.w, r: s.r ?? it.r, warm: s.k === 'w'}))
  : Array.from({length: it.s || 0}, () => ({w: it.w, r: it.r, warm: !!it.wu})));

/** Число снарядов: явное nd → одна гантель при опоре на степ/руку (sp/st) → null, если неоднозначно. */
export function ndOracle(it) {
  if (it.wt !== 'arm') return 1;
  if (it.nd) return it.nd;
  if (it.sp || it.st) return 1;
  return /выпад|присед|румынск|шраг/i.test(it.ex) ? null : 1;   // §1: «на руку» без nd — одна гантель, кроме неоднозначных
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
