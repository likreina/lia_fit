// Контракты расчётного ядра STREBIVO (этап 3). Чистые функции: без DOM, сети и localStorage.
// Ядро не меняет входные записи. Исправления — отдельный слой (fixes.mjs). Канонические формулы — docs/CALC-SPEC.md.

/**
 * Подход, как он записан. Ничего из этого ядро не перезаписывает (округление — только в рекомендации).
 * @typedef {{
 *  w: number|null,           // вес в способе записи note.wt
 *  r: number,                // повторения: на сторону (repsMode 'perSide') или всего (repsMode 'total')
 *  rL?: number, rR?: number, // разные повторения на левую и правую сторону
 *  side?: 'L'|'R',           // выполнено только на одну сторону
 *  t?: number,               // длительность удержания, с (планка, вис)
 *  rir?: number, rpe?: number,
 *  warm?: boolean, manual?: boolean
 * }} SetRow
 */

/**
 * Способ записи нагрузки (как вписано):
 *  total — общий внешний вес; bar — штанга вместе с грифом; sum — сумма гантелей;
 *  arm — вес одной гантели/на руку; leg — вес на одну ногу; plates — блины без грифа;
 *  reading — показание тренажёра; bw — только свой вес; added — отягощение к своему весу; assist — помощь гравитрона.
 * @typedef {'total'|'sum'|'arm'|'leg'|'bar'|'plates'|'reading'|'bw'|'added'|'assist'} Notation
 */

/**
 * Каноническая запись упражнения в тренировке.
 * @typedef {{
 *  ref: {wid: string, i: number, iid?: string, part?: number}, // part — часть строки с разными параметрами подходов
 *  date: string, gym: string, name: string, src?: string,
 *  fid: string, mv?: string,                  // семейство и (редко) отдельный вариант движения — ключ истории
 *  eq: string,                                // оборудование (catalog-map EQ)
 *  machine: string|null,                      // конкретный тренажёр, если указан
 *  limbs: 'both'|'each'|'carry',              // как работают стороны
 *  repsMode?: 'perSide'|'total',
 *  note: {wt: Notation, nd: 1|2|null, bar: number|null},
 *  cond: Record<string, string|number>,       // rom, st, sp, grip, stance, pos, focus, band
 *  sets: SetRow[],
 *  arch?: boolean,                            // исторический импорт (до текущего дневника)
 *  excl?: boolean,                            // исключено из аналитики (ошибка/дубль), остаётся видимым
 *  linked?: boolean, subOk?: boolean,         // замена отмечена при записи / подтверждена владелицей
 *  srcFid?: string|null,                      // семейство упражнения тренера (src), если строка — замена
 *  nameEq?: string|null,                      // оборудование из названия, если оно расходится с eq (подсказка об ошибке записи)
 *  known?: boolean                            // упражнение найдено в каталоге
 * }} Rec
 */

/**
 * Нормализованная нагрузка за одно повторение.
 *  kind 'ext' — внешний вес; 'assist' — помощь (меньше = сложнее); 'none' — без внешнего веса.
 *  unit 'kg' — килограммы; 'rec' — единицы записи тренажёра/Смита (сравнимы только на той же машине).
 *  exact=false — известно в пределах [lo, hi]; why — чего не хватает ('nd', 'bar').
 * @typedef {{kind: 'ext'|'assist'|'none', unit: 'kg'|'rec', v: number|null, lo: number|null, hi: number|null, exact: boolean, why?: string}} Load
 */

/**
 * Контекст расчёта.
 * @typedef {{
 *  scope?: 'current'|'all',                               // 'current' — без исторического импорта (arch)
 *  machines?: Record<string, {k?: number, base?: number, eq?: string, steps?: number[]|number}>,
 *  bars?: Record<string, number>,                         // известный вес грифа по залу/снаряду
 *  equip?: Record<string, {step?: number, weights?: number[]}>, // доступные веса: 'db', 'gym:db', 'm:<id>'
 *  bodyOn?: (date: string) => {kg: number, date: string}|null,
 *  today?: string, breakDays?: number,
 *  target?: any                                          // способ записи поля текущего упражнения (modeOf), П-2
 * }} Ctx
 */
export {};
