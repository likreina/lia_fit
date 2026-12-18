// Разделение идентичности упражнения (П-1): семейство → вариант движения → условия → источник сопротивления.
// В справочнике приложения (exercises.js, d555652) поле vid смешивает три вещи: оборудование (bb, db, sm),
// условия выполнения (floor/elev у отжиманий, db1/db2, behind) и редкие отдельные движения.
// Здесь каждый vid справочника раскладывается на: eq — оборудование, cond — условия, limbs — как работают конечности.
// История упражнения = семейство (+ вариант движения mv, если он задан явно). Амплитуда, техника,
// положение, хват и оборудование — отметки и группы сопоставимости внутри одной истории.

/** Оборудование: k — класс источника сопротивления. */
export const EQ = {
  bb: {k: 'free', n: 'штанга'}, db: {k: 'free', n: 'гантели'}, kb: {k: 'free', n: 'гиря'},
  bw: {k: 'bw', n: 'свой вес'}, band: {k: 'band', n: 'резинка'},
  sm: {k: 'machine', n: 'Смит'}, cb: {k: 'machine', n: 'блок'}, stack: {k: 'machine', n: 'блочный тренажёр'},
  lever: {k: 'machine', n: 'рычажный тренажёр'}, hammer: {k: 'machine', n: 'Хаммер'}, mc: {k: 'machine', n: 'тренажёр'},
  p45: {k: 'machine', n: 'платформа 45°'}, hor: {k: 'machine', n: 'горизонтальная платформа'},
  gravitron: {k: 'assist', n: 'гравитрон'}, '?': {k: 'free', n: 'оборудование не указано'},
};

/**
 * vid справочника → {eq, cond, limbs}. Ключ — 'семейство:vid' (точнее) или 'vid'.
 * limbs: 'both' — обе стороны одновременно; 'each' — за повтор работает одна сторона (вес на эту сторону);
 *        'carry' — движение одной ногой, а внешний вес несётся целиком (выпады с гантелями в руках).
 */
export const VID = {
  bb: {eq: 'bb'}, db: {eq: 'db'}, kb: {eq: 'kb'}, sm: {eq: 'sm'}, cb: {eq: 'cb'}, stack: {eq: 'stack'},
  lever: {eq: 'lever'}, hammer: {eq: 'hammer'}, mc: {eq: 'mc'}, p45: {eq: 'p45'}, hor: {eq: 'hor'},
  bw: {eq: 'bw'}, band: {eq: 'band'}, rb: {eq: 'band'}, gravitron: {eq: 'gravitron'}, any: {eq: '?'},
  goblet: {eq: 'db', cond: {pos: 'goblet'}},
  stack1: {eq: 'stack', limbs: 'each'},
  db1: {eq: 'db', limbs: 'each', nd: 1},
  db2: {eq: 'db', nd: 2},
  db_shared: {eq: 'db', limbs: 'both', nd: 1},
  one: {eq: 'cb', limbs: 'each'},
  behind: {eq: 'cb', cond: {pos: 'behind'}},
  rope: {eq: 'cb', cond: {grip: 'rope'}},
  chest: {eq: 'db', cond: {pos: 'chest'}},
  classic: {eq: 'bb'},
  sumo: {eq: 'bb', cond: {stance: 'sumo'}},
  legpress: {eq: 'p45'},
  'leg_curl:lying': {eq: 'mc', cond: {pos: 'lying'}},
  'leg_curl:seated': {eq: 'mc', cond: {pos: 'seated'}},
  'leg_curl:standing': {eq: 'mc', cond: {pos: 'standing'}, limbs: 'each'},
  'hip_abduction:standing': {eq: 'mc', cond: {pos: 'standing'}, limbs: 'each'},
  'hip_abduction:side': {eq: 'bw', cond: {pos: 'side'}, limbs: 'each'},
  'hip_abduction:cb': {eq: 'cb', limbs: 'each'},
  'glute_kickback:cb': {eq: 'cb', limbs: 'each'},
  'glute_kickback:mc': {eq: 'mc', limbs: 'each'},
  'glute_kickback:bw': {eq: 'bw', limbs: 'each'},
  'pushup:floor': {eq: 'bw', cond: {pos: 'floor'}},
  'pushup:elev': {eq: 'bw', cond: {pos: 'elev'}},
  'pushup:smith': {eq: 'bw', cond: {pos: 'smith', grip: 'narrow'}},
  'crunch:floor': {eq: 'bw', cond: {pos: 'floor'}},
  'crunch:incline': {eq: 'bw', cond: {pos: 'incline'}},
  'reverse_crunch:bench': {eq: 'bw'},
  'leg_raise:hang': {eq: 'bw', cond: {pos: 'hang'}},
  'leg_raise:chair': {eq: 'bw', cond: {pos: 'elbows'}},
  'back_extension:bench': {eq: 'bw'},
};
export function splitVid(fid, vid) {
  const v = VID[fid + ':' + vid] || VID[vid] || {eq: '?'};
  return {eq: v.eq, cond: {...(v.cond || {})}, limbs: v.limbs || null, nd: v.nd ?? null};
}

/** Семейства, где движение одной ногой, а вес несётся целиком. */
export const CARRY = new Set(['bulgarian', 'lunge', 'reverse_lunge', 'walking_lunge', 'lateral_lunge', 'curtsy_lunge', 'step_up', 'single_leg_rdl']);
/** Как работают конечности по умолчанию: uni-семейство без явного режима → 'each', кроме CARRY. */
export function limbsOf(fid, uni, explicit) {
  if (explicit) return explicit;
  if (CARRY.has(fid)) return 'carry';
  return uni ? 'each' : 'both';
}

/**
 * Исправления справочника (предложение для Codex; в приложении не меняются до интеграции).
 * Название → {fid, vid}. Причина в комментарии; каждое покрыто тестом.
 */
export const NAME_FIX = {
  // в программах тренера «Отведения вбок» выполняются в наклоне — задняя дельта (этап 1, раздел H)
  'Отведения вбок': {fid: 'rear_delt', vid: 'db'},
  'Отведения вбок в наклоне': {fid: 'rear_delt', vid: 'db'},
};

/**
 * Эквивалентность оборудования ДЛЯ ЗАЧЁТА ПРОГРАММЫ (П-3): задаётся по семейству, а не глобально.
 * Пара из одного списка = «назначенное упражнение выполнено» при прочих равных. Сравнение весов это не затрагивает.
 * Семейство, которого нет в таблице, эквивалентов не имеет: другое оборудование = другой вариант.
 */
export const FAMILY_EQ = {
  seated_row: [['cb', 'stack', 'lever', 'hammer']],       // тяга к поясу на блоке, в блочном и рычажном тренажёре
  lat_pulldown: [['cb', 'lever', 'stack']],                // тяга сверху
  chest_fly: [['mc', 'cb']],                               // сведения: бабочка и кроссовер
  hip_abduction: [['mc', 'lever']],                        // разведения сидя: блочный и рычажный
  cable_crunch: [['cb', 'stack', 'lever']],
  triceps_pushdown: [['cb', 'stack']],
  calf_raise_seated: [['lever', 'mc']],
  // Явно НЕ эквивалентны: squat bb↔sm, bench_press bb↔db↔machines, overhead_press db↔mc, romanian_dl bb↔db.
};
export function familyEq(fid, a, b) {
  if (a === b) return true;
  return (FAMILY_EQ[fid] || []).some(g => g.includes(a) && g.includes(b));
}
