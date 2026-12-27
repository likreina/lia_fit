// Тоннаж по мышцам: каждое упражнение раскладывается на мышцы в процентах.
// Доли — приблизительные оценки по типовой биомеханике упражнения; их можно
// переопределить для любого упражнения (хранится в data.json → muscles).
import {fmt, tonOf, tonnageDetail, workSets} from './core.js';
import {isAssistW} from './exercises.js';
import {CATALOG} from './catalog.js';
import {inDates} from './date-window.js';

// Мышцы и группы — в порядке показа
export const MUSCLES = [
  ['quads', 'Квадрицепс', 'Ноги'],
  ['hams', 'Бицепс бедра', 'Ноги'],
  ['adductors', 'Приводящие', 'Ноги'],
  ['calves', 'Икры', 'Ноги'],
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
  ['obliques', 'Косые мышцы живота', 'Кор'],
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

// Поиск по справочнику: название или другое название, без учёта регистра и ё/е
const norm = x => x.toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
const INDEX = new Map();
for (const e of CATALOG) for (const n of [e.n, ...(e.a || [])]) if (!INDEX.has(norm(n))) INDEX.set(norm(n), e);
export const catalogOf = ex => INDEX.get(norm(ex)) || null;

// Для новых упражнений — угадываем по словам в названии (порядок важен)
/** @type {[RegExp, string][]} */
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
  const c = catalogOf(ex);
  const base = c ? {m: c.m, bw: c.bw || 0, uni: !!c.uni, assisted: !!c.assisted, band: !!c.band} : P[(RULES.find(([re]) => re.test(ex)) || [])[1]];
  const o = overrides[ex];
  if (o && o.m && Object.keys(o.m).length) return {m: o.m, bw: o.bw ?? base?.bw ?? 0, uni: o.uni ?? base?.uni ?? false, assisted: !!base?.assisted, band: !!base?.band, custom: true};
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
// mach — тренажёр подхода (начальный вес и передаточное число), если указан
// Нагрузка записи на мышцы = тоннаж записи из раздела 1 (core.js: tonOf), решение владелицы 17.12.2026 (A1-D06):
// сумма по мышцам равна тоннажу журнала. Вес тела, помощь гравитрона и резинки, калибровка тренажёра не добавляются;
// пирамида sets[], разминка и неоднозначное число гантелей считаются так же, как в журнале.
// bwKg и mach оставлены в сигнатуре для совместимости вызовов.
export function itemTonnage(it, prof, _bwKg, _mach) {
  if (!prof) return 0;
  return tonOf(it) || 0;
}

// Сводка за период [from, to] (ISO-даты, включительно; пустые — без ограничения).
// total — тоннаж, распределённый по мышцам; unalloc — тоннаж журнала, который распределить нельзя (упражнение без
// разметки мышц или доли в сумме меньше 100 %); journal = total + unalloc равен тоннажу журнала за тот же период (A1-D06).
// Мышцы для неразмеченного упражнения не назначаются.
export function muscleTonnage(W, _B, overrides = {}, from = '', to = '', _machines = {}) {
  const per = Object.fromEntries(MUSCLES.map(([k]) => [k, 0]));
  const byEx = {}, bySide = {}, unknown = new Set(), unallocBy = {};
  let total = 0, unalloc = 0;
  const leave = (ex, t) => { unalloc += t; unallocBy[ex] = (unallocBy[ex] || 0) + t; };
  for (const w of inDates(W, from, to)) {   // P-4: окно по дате двоичным поиском
    if (w.arch || (from && w.date < from) || (to && w.date > to)) continue;   // A1-D05: архив не входит
    for (const it of w.items || []) {
      const prof = profileOf(it.ex, overrides);
      if (!prof) unknown.add(it.ex);
      if (isAssistW(it)) continue;
      if (!prof) { const t = tonOf(it) || 0; if (t) leave(it.ex, t); continue; }
      const detail = tonnageDetail(it), t = detail?.total;
      if (!t) continue;
      let used = 0;
      for (const [k, pct] of Object.entries(prof.m)) {
        if (!(pct > 0)) continue;
        const part = t * pct / 100;
        used += part;
        per[k] = (per[k] || 0) + part;
        ((byEx[k] ||= {})[it.ex] = (byEx[k][it.ex] || 0) + part);
        if (k === 'frontdelt' && (detail.inclineLeft || detail.inclineRight)) {
          const split = bySide[k] ||= {left:0,right:0};
          split.left += detail.inclineLeft * pct / 100;
          split.right += detail.inclineRight * pct / 100;
        }
      }
      total += used;
      if (t - used > 1e-9) leave(it.ex, t - used);
    }
  }
  return {per, byEx, bySide, total, unalloc, unallocBy, journal: total + unalloc, unknown: [...unknown].sort((a, b) => a.localeCompare(b, 'ru'))};
}

// Нагрузка на мышцы в рабочих подходах — основная мера (решение владелицы 17.12.2026, A1-D06).
// Каждый рабочий подход записи (core.js: workSets — без разминки) засчитывается мышцам упражнения:
// основной мышце (наибольшая доля в разметке; при равенстве — каждой из них) — 1 подход, каждой другой мышце
// с долей больше нуля — 0,5 подхода. Вес снаряда, вес тела и помощь гравитрона или резинки не влияют:
// подтягивания, отжимания, гравитрон и резинка считаются полностью. Мышцы для неразмеченного упражнения
// не назначаются: его подходы идут в unalloc. Килограммы (muscleTonnage) остаются второй цифрой.
export function itemMuscleSets(it, prof) {
  const n = workSets(it).length, out = {};
  if (!prof || !n) return out;
  const e = Object.entries(prof.m || {}).filter(([, v]) => v > 0);
  if (!e.length) return out;
  const top = Math.max(...e.map(([, v]) => v));
  for (const [k, v] of e) out[k] = v === top ? n : n / 2;
  return out;
}

// Сводка подходов за период [from, to]: per — подходы по мышцам; total — рабочих подходов в журнале за период;
// unalloc — подходы упражнений без разметки (мышцы не назначены); byEx — вклад упражнений. Архив не входит.
export function muscleSets(W, overrides = {}, from = '', to = '') {
  const per = Object.fromEntries(MUSCLES.map(([k]) => [k, 0]));
  const byEx = {}, unallocBy = {};
  let total = 0, unalloc = 0;
  for (const w of inDates(W, from, to)) {
    if (w.arch || (from && w.date < from) || (to && w.date > to)) continue;
    for (const it of w.items || []) {
      const n = workSets(it).length;
      if (!n) continue;
      total += n;
      const prof = profileOf(it.ex, overrides), m = itemMuscleSets(it, prof), ks = Object.keys(m);
      if (!ks.length) { unalloc += n; unallocBy[it.ex] = (unallocBy[it.ex] || 0) + n; continue; }
      for (const k of ks) { per[k] = (per[k] || 0) + m[k]; ((byEx[k] ||= {})[it.ex] = (byEx[k][it.ex] || 0) + m[k]); }
    }
  }
  return {per, byEx, total, unalloc, unallocBy};
}

// Подходы на мышцу по неделям: последние n недель до даты to включительно
export function weeklyMuscleSets(W, overrides, muscle, to, n = 12) {
  const end = weekStart(to), weeks = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(end + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - 7 * i);
    weeks.push(d.toISOString().slice(0, 10));
  }
  const v = Object.fromEntries(weeks.map(w => [w, 0]));
  const last = new Date(end + 'T00:00:00Z'); last.setUTCDate(last.getUTCDate() + 6);
  for (const w of inDates(W, weeks[0], last.toISOString().slice(0, 10))) {
    if (w.arch) continue;
    const k = weekStart(w.date);
    if (!(k in v)) continue;
    for (const it of w.items || []) v[k] += itemMuscleSets(it, profileOf(it.ex, overrides))[muscle] || 0;
  }
  return weeks.map(d => ({d, v: v[d]}));
}

// 7.5 → «7,5»; целые без дробной части
export const fmtSets = n => fmt(Math.round((n || 0) * 10) / 10);

// Понедельник недели для ISO-даты
export function weekStart(iso) {
  const d = new Date(iso + 'T00:00:00Z'), wd = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - wd);
  return d.toISOString().slice(0, 10);
}

// Тоннаж мышцы по неделям: последние n недель до даты to включительно
export function weeklyMuscle(W, B, overrides, muscle, to, n = 12, machines = {}) {
  const end = weekStart(to), weeks = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(end + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - 7 * i);
    weeks.push(d.toISOString().slice(0, 10));
  }
  const v = Object.fromEntries(weeks.map(w => [w, 0]));
  const last = new Date(end + 'T00:00:00Z'); last.setUTCDate(last.getUTCDate() + 6);
  for (const w of inDates(W, weeks[0], last.toISOString().slice(0, 10))) {   // P-4: только недели графика
    if (w.arch) continue;   // A1-D05
    const k = weekStart(w.date);
    if (!(k in v)) continue;
    const bw = bodyWeightAt(B, w.date);
    for (const it of w.items || []) {
      const prof = profileOf(it.ex, overrides);
      const pct = prof?.m[muscle];
      if (pct && !isAssistW(it)) v[k] += itemTonnage(it, prof, bw, machines[it.mc]) * pct / 100;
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
// Роли мышц упражнения по долям нагрузки: основные, вспомогательные, стабилизаторы
export const musRoles=m=>{const E=Object.entries(m).sort((a,b)=>b[1]-a[1]),top=E.length&&E[0][1]<30?[E[0]]:E.filter(([,v])=>v>=30),rest=E.filter(e=>!top.includes(e));return [['Основные',top],['Вспомогательные',rest.filter(([,v])=>v>=15)],['Стабилизаторы',rest.filter(([,v])=>v<15)]].filter(([,L])=>L.length)};
export const fmtTon = kg => !kg ? '0' : kg >= 1000 ? `${fmt(Math.round(kg / 100) / 10)} т` : `${Math.round(kg)} кг`;
