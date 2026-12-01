// Тоннаж по мышцам: каждое упражнение раскладывается на мышцы в процентах.
// Доли — приблизительные оценки по типовой биомеханике упражнения; их можно
// переопределить для любого упражнения (хранится в data.json → muscles).
import {wtOf} from './core.js';

// Мышцы и группы — в порядке показа
export const MUSCLES = [
  ['quads', 'Квадрицепс', 'Ноги'],
  ['hams', 'Бицепс бедра', 'Ноги'],
  ['adductors', 'Приводящие', 'Ноги'],
  ['glutes', 'Большая ягодичная', 'Ягодицы'],
  ['gmed', 'Средняя ягодичная', 'Ягодицы'],
  ['lats', 'Широчайшие', 'Спина'],
  ['midback', 'Середина спины', 'Спина'],
  ['erectors', 'Разгибатели спины', 'Спина'],
  ['chest', 'Грудь', 'Грудь'],
  ['frontdelt', 'Передняя дельта', 'Плечи'],
  ['sidedelt', 'Средняя дельта', 'Плечи'],
  ['reardelt', 'Задняя дельта', 'Плечи'],
  ['biceps', 'Бицепс', 'Руки'],
  ['triceps', 'Трицепс', 'Руки'],
  ['abs', 'Пресс', 'Кор'],
];
export const MNAME = Object.fromEntries(MUSCLES.map(([k, n]) => [k, n]));

// Типовые профили: m — доли мышц в процентах (сумма 100),
// bw — доля веса тела для подходов без внешнего веса (0 — не считать),
// uni — упражнение на одну сторону: повторы на каждую сторону, тоннаж ×2.
const P = {
  squat:     {m: {quads: 50, glutes: 30, adductors: 15, erectors: 5}, bw: .7},
  deepsquat: {m: {quads: 45, glutes: 35, adductors: 15, erectors: 5}, bw: .7},
  lunge:     {m: {quads: 40, glutes: 40, adductors: 10, hams: 10}, bw: .8, uni: true},
  stepup:    {m: {glutes: 45, quads: 40, hams: 10, adductors: 5}, bw: .9, uni: true},
  legpress1: {m: {quads: 55, glutes: 30, adductors: 10, hams: 5}, bw: 0, uni: true},
  legpress:  {m: {quads: 55, glutes: 30, adductors: 10, hams: 5}, bw: 0},
  legext:    {m: {quads: 100}, bw: 0},
  rdl:       {m: {hams: 45, glutes: 35, erectors: 15, adductors: 5}, bw: 0},
  rdl1:      {m: {hams: 40, glutes: 40, gmed: 10, erectors: 10}, bw: .5, uni: true},
  hamcurl:   {m: {hams: 100}, bw: 0},
  bridge:    {m: {glutes: 70, hams: 15, quads: 10, adductors: 5}, bw: 0},
  kickback:  {m: {glutes: 70, hams: 15, erectors: 15}, bw: 0, uni: true},
  abd:       {m: {gmed: 80, glutes: 20}, bw: 0},
  abd1:      {m: {gmed: 85, glutes: 15}, bw: 0, uni: true},
  hyper:     {m: {erectors: 40, glutes: 35, hams: 25}, bw: .5},
  pullup:    {m: {lats: 55, biceps: 25, midback: 15, reardelt: 5}, bw: 1},
  invrow:    {m: {lats: 35, midback: 30, biceps: 20, reardelt: 15}, bw: .55},
  pulldown:  {m: {lats: 55, biceps: 20, midback: 15, reardelt: 10}, bw: 0},
  pulldownU: {m: {lats: 50, biceps: 25, midback: 15, reardelt: 10}, bw: 0},
  row:       {m: {midback: 40, lats: 35, biceps: 15, reardelt: 10}, bw: 0},
  row1:      {m: {midback: 40, lats: 35, biceps: 15, reardelt: 10}, bw: 0, uni: true},
  bbrow:     {m: {midback: 35, lats: 35, biceps: 10, reardelt: 10, erectors: 10}, bw: 0},
  incline:   {m: {chest: 55, frontdelt: 25, triceps: 20}, bw: 0},
  bench:     {m: {chest: 60, triceps: 25, frontdelt: 15}, bw: 0},
  pushupCG:  {m: {triceps: 40, chest: 40, frontdelt: 20}, bw: .5},
  ohp:       {m: {frontdelt: 50, sidedelt: 20, triceps: 30}, bw: 0},
  lateral:   {m: {sidedelt: 85, midback: 10, frontdelt: 5}, bw: 0},
  yraise:    {m: {midback: 50, reardelt: 25, sidedelt: 25}, bw: 0},
  reardelt:  {m: {reardelt: 70, midback: 30}, bw: 0},
  curl:      {m: {biceps: 100}, bw: 0},
  triext:    {m: {triceps: 100}, bw: 0},
  crunch:    {m: {abs: 100}, bw: .3},
  cablecr:   {m: {abs: 100}, bw: 0},
  legraise:  {m: {abs: 100}, bw: .3},
};

// Точные названия из дневника
const EXACT = {
  'Австралийские подтягивания': 'invrow',
  'Боковые отведения': 'lateral',
  'Болгарские в Смите': 'lunge',
  'Болгарские выпады': 'lunge',
  'Верхний блок, обратный хват': 'pulldownU',
  'Верхний блок, параллельный хват': 'pulldown',
  'Гиперэкстензия (стойка)': 'hyper',
  'Гиперэкстензия (тренажёр)': 'hyper',
  'Жим гантелей 45°': 'incline',
  'Жим одной ногой, блочный тренажёр': 'legpress1',
  'Жим одной ногой, тренажёр 45° с блинами': 'legpress1',
  'Зашагивания': 'stepup',
  'Махи вбок на ягодицы': 'abd1',
  'Молитва на пресс, блочный тренажёр': 'cablecr',
  'Молитва на пресс, кроссовер': 'cablecr',
  'Молитва на пресс, рычажный тренажёр': 'cablecr',
  'Нижний блок': 'row',
  'Нижний блок (тренажёр)': 'row1',
  'Нижний блок, блочный тренажёр на обе руки': 'row',
  'Обратные скручивания на прямой скамье': 'legraise',
  'Отведения вбок': 'lateral',
  'Отжимания узко от Смита': 'pushupCG',
  'Подтягивания': 'pullup',
  'Подъем ног к турнику': 'legraise',
  'Присед в Смите': 'squat',
  'Присед в Смите глубокий': 'deepsquat',
  'Разведения на ягодицы стоя': 'abd1',
  'Разведения на ягодицы, рычажный тренажёр': 'abd',
  'Разведения на ягодицы, тренажёр': 'abd',
  'Разгибания на квадрицепс': 'legext',
  'Румынская на 1 ноге': 'rdl1',
  'Румынская с гантелями': 'rdl',
  'Румынская со штангой': 'rdl',
  'Сгибания голени лежа': 'hamcurl',
  'Сгибания голени сидя': 'hamcurl',
  'Скорпион': 'kickback',
  'Скорпион (тренажёр)': 'kickback',
  'Скручивания на наклонной скамье': 'crunch',
  'Тяга штанги в наклоне': 'bbrow',
  'Ягодичный мост': 'bridge',
  'Ягодичный мост (тренажёр)': 'bridge',
  'Y-подъемы': 'yraise',
};

// Для новых упражнений — угадываем по словам в названии (порядок важен)
const RULES = [
  [/болгар|выпад/i, 'lunge'], [/зашаг|step/i, 'stepup'],
  [/присед.*глубок/i, 'deepsquat'], [/присед|гакк|squat/i, 'squat'],
  [/жим.*(одн|1).*ног/i, 'legpress1'], [/жим.*ног|платформ/i, 'legpress'],
  [/разгиб.*(квадр|ног)/i, 'legext'],
  [/румынск.*(1|одн)|на одной ноге/i, 'rdl1'], [/румынск|станов|мертв|rdl/i, 'rdl'],
  [/сгиб.*голен|сгиб.*ног/i, 'hamcurl'],
  [/мост|thrust/i, 'bridge'], [/скорпион|кикбэк|мах.*назад|отвед.*назад/i, 'kickback'],
  [/(развед|отвед|мах).*(ягод|вбок.*ног)|абдук/i, 'abd'],
  [/гиперэкст/i, 'hyper'],
  [/австрал/i, 'invrow'], [/подтяг/i, 'pullup'], [/верхн.*блок|тяга.*сверху|pulldown/i, 'pulldown'],
  [/тяга.*штанг/i, 'bbrow'], [/тяга|нижн.*блок|гребл/i, 'row'],
  [/отжим/i, 'pushupCG'], [/жим.*(45|30|наклон)/i, 'incline'], [/жим.*(лёж|леж)|бабочк|сведен|пек/i, 'bench'],
  [/жим.*(сид|стоя|над|армейск|плеч)/i, 'ohp'],
  [/y-?подъ|y-?raise|у-?отвед/i, 'yraise'], [/задн.*дельт|разведен.*наклон|face ?pull/i, 'reardelt'],
  [/махи|отведен|в стороны/i, 'lateral'],
  [/бицепс|сгибан.*рук|молот/i, 'curl'], [/трицепс|разгиб.*рук|француз/i, 'triext'],
  [/подъ[её]м ног|обратн.*скруч/i, 'legraise'], [/молитв|кроссовер.*пресс/i, 'cablecr'], [/скруч|пресс|планк/i, 'crunch'],
];

// Профиль упражнения: своя разметка пользователя → точное название → правило по словам
export function profileOf(ex, overrides = {}) {
  const base = P[EXACT[ex]] || P[(RULES.find(([re]) => re.test(ex)) || [])[1]];
  const o = overrides[ex];
  if (o && o.m && Object.keys(o.m).length) return {m: o.m, bw: o.bw ?? base?.bw ?? 0, uni: o.uni ?? base?.uni ?? false, custom: true};
  return base ? {...base, custom: false} : null;
}
export const defaultProfile = ex => profileOf(ex, {});

// Вес тела на дату: последний замер не позже даты, иначе самый ранний
export function bodyWeightAt(B, date) {
  const L = (B || []).filter(m => m.w > 0).sort((a, b) => (a.date < b.date ? -1 : 1));
  if (!L.length) return null;
  let r = L[0].w;
  for (const m of L) if (m.date <= date) r = m.w;
  return r;
}

// Тоннаж одного упражнения в тренировке, кг
export function itemTonnage(it, prof, bwKg) {
  const s = it.s || 0, r = it.r || 0;
  if (!s || !r || !prof) return 0;
  const sides = wtOf(it) !== 'total' || prof.uni ? 2 : 1;
  const load = it.w > 0 ? it.w : (prof.bw > 0 && bwKg ? prof.bw * bwKg : 0);
  return s * r * load * sides;
}

// Сводка за период [from, to] (ISO-даты, включительно; пустые — без ограничения)
export function muscleTonnage(W, B, overrides = {}, from = '', to = '') {
  const per = Object.fromEntries(MUSCLES.map(([k]) => [k, 0]));
  const byEx = {}, unknown = new Set();
  let total = 0;
  for (const w of W) {
    if ((from && w.date < from) || (to && w.date > to)) continue;
    const bw = bodyWeightAt(B, w.date);
    for (const it of w.items || []) {
      const prof = profileOf(it.ex, overrides);
      if (!prof) { unknown.add(it.ex); continue; }
      const t = itemTonnage(it, prof, bw);
      if (!t) continue;
      total += t;
      for (const [k, pct] of Object.entries(prof.m)) {
        const part = t * pct / 100;
        per[k] = (per[k] || 0) + part;
        ((byEx[k] ||= {})[it.ex] = (byEx[k][it.ex] || 0) + part);
      }
    }
  }
  return {per, byEx, total, unknown: [...unknown].sort((a, b) => a.localeCompare(b, 'ru'))};
}

// Понедельник недели для ISO-даты
export function weekStart(iso) {
  const d = new Date(iso + 'T00:00:00Z'), wd = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - wd);
  return d.toISOString().slice(0, 10);
}

// Тоннаж мышцы по неделям: последние n недель до даты to включительно
export function weeklyMuscle(W, B, overrides, muscle, to, n = 12) {
  const end = weekStart(to), weeks = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(end + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - 7 * i);
    weeks.push(d.toISOString().slice(0, 10));
  }
  const v = Object.fromEntries(weeks.map(w => [w, 0]));
  for (const w of W) {
    const k = weekStart(w.date);
    if (!(k in v)) continue;
    const bw = bodyWeightAt(B, w.date);
    for (const it of w.items || []) {
      const prof = profileOf(it.ex, overrides);
      const pct = prof?.m[muscle];
      if (pct) v[k] += itemTonnage(it, prof, bw) * pct / 100;
    }
  }
  return weeks.map(d => ({d, v: v[d]}));
}

// Проверка разметки: целые неотрицательные проценты известных мышц, сумма 100
export function validMap(m) {
  const e = Object.entries(m || {}).filter(([, v]) => v > 0);
  return e.length > 0 && e.every(([k, v]) => k in MNAME && Number.isFinite(v)) && Math.round(e.reduce((s, [, v]) => s + v, 0)) === 100;
}

// 1234 → «1,2 т», 850 → «850 кг»
export const fmtTon = kg => !kg ? '0' : kg >= 1000 ? `${(Math.round(kg / 100) / 10).toString().replace('.', ',')} т` : `${Math.round(kg)} кг`;
