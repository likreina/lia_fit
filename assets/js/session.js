// Мультиспортивная модель дневника (этап 1А).
// Одна сущность — тренировочная сессия: дата, длительность, вид спорта, тип, место, источник, ккал, пульс, RPE
// и блоки разного вида: подходы, интервалы, раунды, удержания, попытки.
// Хранение не ломаем: силовые тренировки остаются в data.workouts, остальные — в profile.acts
// (там же, где «Другие тренировки»). Эти записи и есть сессии: старые читаются как есть,
// новые получают поля sport, kind, blocks, rpe, src. Всё считается на устройстве — дневник шифруется.
export const SCHEMA = 3;

// Виды спорта. id постоянные: по ним связываются записи, цели, программы и тренеры — не переименовывать.
// ah — тип Apple HealthKit (HKWorkoutActivityType), hc — Health Connect (ExerciseSessionRecord), fit — sport в формате FIT.
export const SPORTS = [
  {id: 'strength', n: 'Силовые', blocks: ['sets'], ah: 'traditionalStrengthTraining', hc: 'EXERCISE_TYPE_STRENGTH_TRAINING', fit: 'training'},
  {id: 'run', n: 'Бег и ходьба', blocks: ['intervals'], dist: true, ah: 'running', hc: 'EXERCISE_TYPE_RUNNING', fit: 'running'},
  {id: 'bike', n: 'Велосипед', blocks: ['intervals'], dist: true, ah: 'cycling', hc: 'EXERCISE_TYPE_BIKING', fit: 'cycling'},
  {id: 'swim', n: 'Плавание', blocks: ['intervals'], dist: true, pool: true, ah: 'swimming', hc: 'EXERCISE_TYPE_SWIMMING_POOL', fit: 'swimming'},
  {id: 'hiit', n: 'Кроссфит и HIIT', blocks: ['rounds', 'sets', 'holds'], ah: 'highIntensityIntervalTraining', hc: 'EXERCISE_TYPE_HIGH_INTENSITY_INTERVAL_TRAINING', fit: 'hiit'},
  {id: 'mind', n: 'Йога и пилатес', blocks: ['holds'], ah: 'yoga', hc: 'EXERCISE_TYPE_YOGA', fit: 'training'},
  {id: 'combat', n: 'Единоборства', blocks: ['rounds'], ah: 'boxing', hc: 'EXERCISE_TYPE_BOXING', fit: 'boxing'},
  {id: 'racket', n: 'Ракеточные', blocks: [], ah: 'tennis', hc: 'EXERCISE_TYPE_TENNIS', fit: 'tennis'},
  {id: 'team', n: 'Командные', blocks: [], ah: 'soccer', hc: 'EXERCISE_TYPE_SOCCER', fit: 'soccer'},
  {id: 'winter', n: 'Зимние', blocks: ['intervals'], dist: true, ah: 'downhillSkiing', hc: 'EXERCISE_TYPE_SKIING', fit: 'alpine_skiing'},
  {id: 'multi', n: 'Мультиспорт', blocks: ['intervals', 'sets', 'rounds', 'holds'], ah: 'mixedCardio', hc: 'EXERCISE_TYPE_OTHER_WORKOUT', fit: 'multisport'},
  {id: 'other', n: 'Другое', blocks: [], ah: 'other', hc: 'EXERCISE_TYPE_OTHER_WORKOUT', fit: 'generic'},
];
export const sportOf = id => SPORTS.find(s => s.id === id) || SPORTS[SPORTS.length - 1];

// Тип тренировки внутри вида спорта: ключи старого справочника «Другие тренировки» (activity-ui ACTS) — тоже постоянные.
export const KIND_SPORT = {
  gym: 'strength', walk: 'run', nordic: 'run', run: 'run', bike: 'bike', ellip: 'other', row: 'other', stairs: 'other',
  swim: 'swim', hiit: 'hiit', func: 'hiit', yoga: 'mind', pilates: 'mind', stretch: 'mind', dance: 'other',
  box: 'combat', tennis: 'racket', team: 'team', ski: 'winter', rope: 'hiit', other: 'other',
};
// Отдельные типы со своими данными для синхронизации со здоровьем (где они точнее вида спорта)
const KIND_AH = {walk: 'walking', nordic: 'walking', ellip: 'elliptical', row: 'rowing', stairs: 'stairClimbing', pilates: 'pilates', stretch: 'flexibility', dance: 'dance', rope: 'jumpRope', func: 'functionalStrengthTraining'};
const KIND_HC = {walk: 'EXERCISE_TYPE_WALKING', nordic: 'EXERCISE_TYPE_WALKING', ellip: 'EXERCISE_TYPE_ELLIPTICAL', row: 'EXERCISE_TYPE_ROWING_MACHINE', stairs: 'EXERCISE_TYPE_STAIR_CLIMBING_MACHINE', pilates: 'EXERCISE_TYPE_PILATES', stretch: 'EXERCISE_TYPE_STRETCHING', dance: 'EXERCISE_TYPE_DANCING'};
export const healthType = s => ({ah: KIND_AH[s.kind] || sportOf(s.sport).ah, hc: KIND_HC[s.kind] || sportOf(s.sport).hc, fit: sportOf(s.sport).fit});

// Виды блоков и их поля. Значения хранятся в стандартных единицах: кг, м, с, Вт, уд/мин.
export const BLOCKS = {
  sets: 'Подходы',        // {kind:'sets', ex, sets:[{w, r, wt?}]}
  intervals: 'Интервалы', // {kind:'intervals', items:[{m, s, hr?, w?, style?}]} — дистанция, время; темп считается
  rounds: 'Раунды',       // {kind:'rounds', n, work, rest} — секунды
  holds: 'Удержания',     // {kind:'holds', items:[{name, s}]}
  attempts: 'Попытки',    // {kind:'attempts', ex, items:[{w, ok}]}
};
export const SOURCES = ['manual', 'watch', 'import', 'coach'];

// ---------- единицы ----------
// Хранится всегда стандарт; показ — по настройке (metric / imperial), по умолчанию — по языку и стране.
export const UNITS = {
  metric: {w: ['кг', 1], d: ['км', 1000], short: ['м', 1], pace: 'мин/км'},
  imperial: {w: ['lb', 0.45359237], d: ['mi', 1609.344], short: ['yd', 0.9144], pace: 'мин/миля'},
};
export const unitsFor = (pref, locale = 'ru-RU') => pref === 'imperial' || pref === 'metric' ? pref : /^en-(US|LR|MM)$/i.test(locale) ? 'imperial' : 'metric';
const r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100;
export const toKg = (v, u = 'metric') => u === 'imperial' ? r2(v * UNITS.imperial.w[1]) : v;
export const fromKg = (kg, u = 'metric') => u === 'imperial' ? r1(kg / UNITS.imperial.w[1]) : kg;
export const toM = (v, u = 'metric') => v * UNITS[u].d[1];
export const fromM = (m, u = 'metric') => r2(m / UNITS[u].d[1]);
// темп в секундах на км (или на милю), для плавания — на 100 м
export const pace = (m, s, per = 1000) => m > 0 && s > 0 ? s * per / m : null;
export const mmss = sec => { if (sec == null || !isFinite(sec)) return '—'; const t = Math.round(sec), h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60; return (h ? `${h}:${String(m).padStart(2, '0')}` : `${m}`) + `:${String(s).padStart(2, '0')}`; };
// «25:30», «1:02:10», «25» (минуты) → секунды
export function parseTime(str) {
  const p = String(str || '').trim().replace(',', '.').split(':').map(Number);
  if (!p.length || p.some(x => !isFinite(x) || x < 0)) return null;
  if (p.length === 1) return p[0] > 0 ? Math.round(p[0] * 60) : null;
  if (p.length === 2) return Math.round(p[0] * 60 + p[1]);
  if (p.length === 3) return Math.round(p[0] * 3600 + p[1] * 60 + p[2]);
  return null;
}

// ---------- преобразование записей в сессии ----------
// силовая тренировка из data.workouts
export function fromWorkout(w) {
  const items = w.items || [];
  return {
    id: w.id, date: w.date, sport: 'strength', kind: 'gym', place: w.gym || '', src: w.src || 'manual',
    dur: w.min ? w.min * 60 : null, kcal: w.kcal || null, hr: w.hr || null, rpe: w.rpe || null, plan: w.plan || null,
    blocks: items.map(it => it.sets?.length
      ? {kind: 'sets', ex: it.ex, sets: it.sets.map(s => ({w: +s.w || 0, r: +s.r || 0}))}
      : {kind: 'sets', ex: it.ex, sets: Array.from({length: Math.max(1, +it.s || 1)}, () => ({w: +it.w || 0, r: +it.r || 0}))}),
    legacy: 'workout',
  };
}
// «Другая тренировка» из profile.acts: старые — {type, min, km, lvl, kcal, hr, n}; новые добавляют sport, blocks, rpe, src
export function fromAct(a) {
  const kind = a.type || 'other', sport = a.sport || KIND_SPORT[kind] || 'other';
  let blocks = a.blocks;
  if (!blocks) blocks = a.km > 0 ? [{kind: 'intervals', items: [{m: Math.round(a.km * 1000), s: (a.min || 0) * 60}]}] : [];
  return {
    id: a.id, date: a.date, sport, kind, place: a.place || '', src: a.src || 'manual',
    dur: a.sec || (a.min ? a.min * 60 : null), kcal: a.kcal || null, hr: a.hr || null, rpe: a.rpe || null, lvl: a.lvl || null,
    note: a.n || '', blocks, legacy: a.blocks ? null : 'act',
  };
}
// все сессии дневника, новые сверху
export const sessionsOf = (W = [], acts = []) => [...W.filter(w => !w.arch).map(fromWorkout), ...acts.map(fromAct)].sort((a, b) => b.date.localeCompare(a.date));

// Проверка структуры: пустой список — всё в порядке
export function validate(s) {
  const e = [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s.date || '')) e.push('date');
  if (!SPORTS.some(x => x.id === s.sport)) e.push('sport');
  if (s.dur != null && !(s.dur > 0 && s.dur <= 24 * 3600)) e.push('dur');
  if (s.rpe != null && !(s.rpe >= 1 && s.rpe <= 10)) e.push('rpe');
  if (s.hr != null && !(s.hr >= 30 && s.hr <= 240)) e.push('hr');
  if (s.src && !SOURCES.includes(s.src)) e.push('src');
  for (const [i, b] of (s.blocks || []).entries()) {
    const bad = () => e.push(`blocks.${i}`);
    if (!BLOCKS[b.kind]) { bad(); continue; }
    if (b.kind === 'sets' && !(b.ex && Array.isArray(b.sets) && b.sets.every(x => x.w >= 0 && x.r >= 0))) bad();
    if (b.kind === 'intervals' && !(Array.isArray(b.items) && b.items.length && b.items.every(x => (x.m > 0 || x.s > 0) && !(x.m < 0) && !(x.s < 0)))) bad();
    if (b.kind === 'rounds' && !(b.n > 0 && b.work > 0 && !(b.rest < 0))) bad();
    if (b.kind === 'holds' && !(Array.isArray(b.items) && b.items.length && b.items.every(x => x.s > 0))) bad();
    if (b.kind === 'attempts' && !(b.ex && Array.isArray(b.items) && b.items.every(x => x.w >= 0 && typeof x.ok === 'boolean'))) bad();
  }
  return e;
}

// ---------- сводные показатели сессии ----------
export function totals(s) {
  let m = 0, sInt = 0, ton = 0, sets = 0, rounds = 0, hold = 0;
  for (const b of s.blocks || []) {
    if (b.kind === 'intervals') for (const x of b.items) { m += x.m || 0; sInt += x.s || 0; }
    if (b.kind === 'sets') for (const x of b.sets) { sets++; ton += (x.w || 0) * (x.r || 0); }
    if (b.kind === 'rounds') { rounds += b.n; }
    if (b.kind === 'holds') for (const x of b.items) hold += x.s || 0;
  }
  const roundSec = (s.blocks || []).filter(b => b.kind === 'rounds').reduce((a, b) => a + b.n * b.work + Math.max(0, b.n - 1) * (b.rest || 0), 0);
  const dur = s.dur || sInt || roundSec || hold || null;
  return {m, dur, tInt: sInt, ton, sets, rounds, hold, pace: s.sport === 'swim' ? pace(m, sInt, 100) : pace(m, sInt)};
}
// нагрузка session-RPE: минуты × RPE (Foster, 2001)
export const load = s => { const t = totals(s); return s.rpe && t.dur ? Math.round(t.dur / 60 * s.rpe) : null; };

// ---------- виды спорта пользователя ----------
// profile.sports: [{id, exp, freq, coach, goal}] — у каждого свой уровень, частота в неделю, тренер и цель.
// Пока не заполнено — одни силовые с данными старой анкеты: кто ходит только в зал, видит всё как раньше.
export function mySports(P = {}) {
  const L = Array.isArray(P.sports) && P.sports.length ? P.sports : [{id: 'strength', exp: P.exp || '', freq: +P.wgoal || 3, coach: P.mode === 'program'}];
  return L.filter(s => SPORTS.some(x => x.id === s.id));
}
export const onlyGym = P => mySports(P).every(s => s.id === 'strength');

// ---------- прогресс ----------
// Общие показатели за период [from, to]: сессии, время, ккал, средний пульс, нагрузка session-RPE
export function overall(S, from, to, kcalOf = s => s.kcal) {
  const L = S.filter(s => s.date >= from && s.date <= to);
  let sec = 0, kcal = 0, load_ = 0, hrN = 0, hrS = 0;
  for (const s of L) { const t = totals(s); sec += t.dur || 0; kcal += kcalOf(s) || 0; load_ += load(s) || 0; if (s.hr) { hrN++; hrS += s.hr; } }
  const by = {};
  for (const s of L) by[s.sport] = (by[s.sport] || 0) + 1;
  return {n: L.length, sec, kcal: Math.round(kcal), load: load_, hr: hrN ? Math.round(hrS / hrN) : null, by, days: new Set(L.map(s => s.date)).size};
}
// Показатели вида спорта за период: дистанция, время, лучший темп (отрезки от 1 км, в плавании от 100 м), раунды, удержания
export function sportStats(S, sport, from, to) {
  const L = S.filter(s => s.sport === sport && s.date >= from && s.date <= to);
  const minM = sport === 'swim' ? 100 : 1000;
  let m = 0, sec = 0, rounds = 0, hold = 0, best = null;
  for (const s of L) {
    const t = totals(s); m += t.m; sec += t.dur || 0; rounds += t.rounds; hold += t.hold;
    for (const b of s.blocks || []) if (b.kind === 'intervals') for (const x of b.items) {
      if (x.m >= minM && x.s > 0) { const p = pace(x.m, x.s, sport === 'swim' ? 100 : 1000); if (best == null || p < best) best = p; }
    }
  }
  return {n: L.length, m, sec, rounds, hold, bestPace: best};
}
// Рекорды вида спорта за всё время: самая длинная дистанция за тренировку, лучший темп, больше всего раундов
export function sportRecords(S, sport) {
  const r = {dist: null, pace: null, rounds: null};
  for (const s of S.filter(x => x.sport === sport)) {
    const t = totals(s), st = sportStats([s], sport, s.date, s.date);
    if (t.m && (!r.dist || t.m > r.dist.m)) r.dist = {m: t.m, date: s.date};
    if (st.bestPace && (!r.pace || st.bestPace < r.pace.v)) r.pace = {v: st.bestPace, date: s.date};
    if (t.rounds && (!r.rounds || t.rounds > r.rounds.n)) r.rounds = {n: t.rounds, date: s.date};
  }
  return r;
}
// Цель текстом: «5 км за 25 минут», «проплыть 2 км без остановки», «10 км за 55:00», «1500 м за 30 мин»
export function parseGoal(txt) {
  const t = String(txt || '').toLowerCase().replace(/ё/g, 'е').replace(',', '.');
  const d = t.match(/(\d+(?:\.\d+)?)\s*(км|km|м|m)(?![а-яa-z])/);
  if (!d) return null;
  const m = Math.round(+d[1] * (/^к|^k/.test(d[2]) ? 1000 : 1));
  const tm = t.match(/за\s*(\d+:\d{2}(?::\d{2})?|\d+(?:\.\d+)?)\s*(мин|ч|час)?/);
  let s = null;
  if (tm) s = tm[1].includes(':') ? parseTime(tm[1]) : Math.round(+tm[1] * (tm[2] && tm[2].startsWith('ч') ? 3600 : 60));
  return {m, s};
}
// Выполнена ли цель: одна тренировка не короче дистанции цели и (если задано время) с темпом не хуже нужного.
// Возвращает {done, best} — best: лучший результат в пересчёте на дистанцию цели (секунды) или самая длинная дистанция.
export function goalProgress(S, sport, g) {
  if (!g) return null;
  let bestT = null, longest = 0;
  for (const s of S.filter(x => x.sport === sport)) {
    const t = totals(s); if (t.m > longest) longest = t.m;
    const tt = t.tInt || t.dur;
    if (g.s && t.m >= g.m && tt) { const est = tt * g.m / t.m; if (bestT == null || est < bestT) bestT = est; }
  }
  return g.s ? {done: bestT != null && bestT <= g.s, best: bestT, longest} : {done: longest >= g.m, best: null, longest};
}
