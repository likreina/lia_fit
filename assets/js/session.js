// Мультиспортивная модель дневника (этап 1А).
// Одна сущность — тренировочная сессия: дата, длительность, вид спорта, тип, место, источник, ккал, пульс, RPE
// и блоки разного вида: подходы, интервалы, раунды, удержания, попытки.
// Хранение не ломаем: силовые тренировки остаются в data.workouts, остальные — в profile.acts
// (там же, где «Другие тренировки»). Эти записи и есть сессии: старые читаются как есть,
// новые получают поля sport, kind, blocks, rpe, src. Всё считается на устройстве — дневник шифруется.
import {exactExtW, fmt, sidesOf, tonOf, workSets} from './core.js';
import {isAssistW} from './exercises.js';
export const SCHEMA = 3;

// Реестр видов спорта (контракт Sport Registry, docs/architecture/SPORTS.md).
// id постоянные: по ним связываются записи, цели, программы и тренеры — не переименовывать.
// blocks — виды блоков записи; fields — поля формы записи (FIELDS); metrics — показатели в «Прогрессе» (METRICS);
// du — единица дистанции: 'km' (темп на 1 км) или 'm' (темп на 100 м); goal — вид цели: 'dist' (дистанция,
// дистанция за время) или 'text' (своими словами); plan — тип строк программы тренера ('sets'; null — программ пока нет).
// ah — тип Apple HealthKit (HKWorkoutActivityType), hc — Health Connect (ExerciseSessionRecord), fit — sport в формате FIT.
// Новый вид спорта — одна запись здесь и строка в контрактном тесте: экраны берут всё из реестра.
const BASE = ['dur', 'rpe', 'hr', 'kcal'], CARDIO = ['n', 'time', 'dist', 'pace'];
export const SPORTS = [
  {id: 'strength', n: 'Силовые', blocks: ['sets'], fields: ['dur', 'sets', 'rpe', 'kcal'], metrics: ['n', 'time'], goal: 'text', plan: 'sets', ah: 'traditionalStrengthTraining', hc: 'EXERCISE_TYPE_STRENGTH_TRAINING', fit: 'training'},
  {id: 'run', n: 'Бег', blocks: ['intervals'], dist: true, du: 'km', fields: [...BASE, 'dist', 'segments'], metrics: CARDIO, goal: 'dist', plan: null, ah: 'running', hc: 'EXERCISE_TYPE_RUNNING', fit: 'running'},
  {id: 'walk', n: 'Ходьба', blocks: ['intervals'], dist: true, du: 'km', fields: [...BASE, 'dist', 'segments'], metrics: CARDIO, goal: 'dist', plan: null, ah: 'walking', hc: 'EXERCISE_TYPE_WALKING', fit: 'walking'},
  {id: 'bike', n: 'Велоспорт', blocks: ['intervals'], dist: true, du: 'km', fields: [...BASE, 'dist', 'segments'], metrics: [...CARDIO,'speed'], goal: 'dist', plan: null, ah: 'cycling', hc: 'EXERCISE_TYPE_BIKING', fit: 'cycling'},
  {id: 'swim', n: 'Плавание', blocks: ['intervals'], dist: true, pool: true, du: 'm', fields: [...BASE, 'dist', 'segments', 'pool'], metrics: CARDIO, goal: 'dist', plan: null, ah: 'swimming', hc: 'EXERCISE_TYPE_SWIMMING_POOL', fit: 'swimming'},
  {id: 'crossfit', n: 'Кроссфит', blocks: ['rounds', 'sets'], fields: [...BASE, 'rounds', 'sets'], metrics: ['n', 'time', 'rounds'], goal: 'text', plan: null, ah: 'crossTraining', hc: 'EXERCISE_TYPE_HIGH_INTENSITY_INTERVAL_TRAINING', fit: 'training'},
  {id: 'hiit', n: 'HIIT', blocks: ['rounds', 'sets', 'holds'], fields: [...BASE, 'rounds', 'sets', 'holds'], metrics: ['n', 'time', 'rounds', 'hold'], goal: 'text', plan: null, ah: 'highIntensityIntervalTraining', hc: 'EXERCISE_TYPE_HIGH_INTENSITY_INTERVAL_TRAINING', fit: 'hiit'},
  {id: 'yoga', n: 'Йога', blocks: ['holds'], fields: [...BASE, 'holds'], metrics: ['n', 'time', 'hold','maxHold'], goal: 'text', plan: null, ah: 'yoga', hc: 'EXERCISE_TYPE_YOGA', fit: 'training'},
  {id: 'pilates', n: 'Пилатес', blocks: ['holds'], fields: [...BASE, 'holds'], metrics: ['n', 'time', 'hold','maxHold'], goal: 'text', plan: null, ah: 'pilates', hc: 'EXERCISE_TYPE_PILATES', fit: 'training'},
  {id: 'combat', n: 'Единоборства', blocks: ['rounds'], fields: [...BASE, 'rounds'], metrics: ['n', 'time', 'rounds'], goal: 'text', plan: null, ah: 'boxing', hc: 'EXERCISE_TYPE_BOXING', fit: 'boxing'},
  {id: 'racket', n: 'Ракеточные', blocks: [], fields: BASE, metrics: ['n', 'time'], goal: 'text', plan: null, ah: 'tennis', hc: 'EXERCISE_TYPE_TENNIS', fit: 'tennis'},
  {id: 'team', n: 'Командные игры', blocks: [], fields: BASE, metrics: ['n', 'time'], goal: 'text', plan: null, ah: 'soccer', hc: 'EXERCISE_TYPE_SOCCER', fit: 'soccer'},
  {id: 'winter', n: 'Зимние виды', blocks: ['intervals'], dist: true, du: 'km', fields: [...BASE, 'dist', 'segments'], metrics: CARDIO, goal: 'dist', plan: null, ah: 'downhillSkiing', hc: 'EXERCISE_TYPE_SKIING', fit: 'alpine_skiing'},
  {id: 'multi', n: 'Смешанная тренировка', blocks: ['intervals', 'sets', 'rounds', 'holds'], du: 'km', fields: [...BASE, 'dist', 'sets', 'rounds', 'holds'], metrics: ['n', 'time', 'dist', 'rounds', 'hold'], goal: 'text', plan: null, ah: 'mixedCardio', hc: 'EXERCISE_TYPE_OTHER_WORKOUT', fit: 'multisport'},
  {id: 'other', n: 'Другой спорт', blocks: [], fields: BASE, metrics: ['n', 'time'], goal: 'text', plan: null, ah: 'other', hc: 'EXERCISE_TYPE_OTHER_WORKOUT', fit: 'generic'},
  // старое объединённое значение: читается, но в выборе не показывается
  {id: 'mind', n: 'Йога и пилатес', legacy: true, blocks: ['holds'], fields: [...BASE, 'holds'], metrics: ['n', 'time', 'hold','maxHold'], goal: 'text', plan: null, ah: 'yoga', hc: 'EXERCISE_TYPE_YOGA', fit: 'training'},
];
// Словари контракта: поля формы записи и показатели прогресса
export const FIELDS = {dur: 'Длительность', dist: 'Дистанция', segments: 'Отрезки', pool: 'Бассейн', sets: 'Подходы', rounds: 'Раунды', holds: 'Удержания', rpe: 'RPE', hr: 'Пульс', kcal: 'Ккал'};
export const METRICS = {n: 'Тренировок', time: 'Время', dist: 'Дистанция', pace: 'Лучший темп', rounds: 'Раундов', hold: 'В удержаниях', maxHold:'Самое долгое удержание', speed:'Скорость на отрезке'};
export const hasField = (id, f) => (sportOf(id).fields || []).includes(f);
// дистанция и темп в единицах вида спорта: плавание — метры и темп на 100 м, остальное — км и темп на 1 км
export const pacePer = id => sportOf(id).du === 'm' ? 100 : 1000;
export const fmtDist = (m, id) => sportOf(id).du === 'm' ? `${fmt(m)} м` : `${fmt(Math.round(m / 10) / 100)} км`;
export const paceUnit = id => sportOf(id).du === 'm' ? ' на 100 м' : ' мин/км';
// опыт: общий для анкеты и профиля сообщества
export const EXP = [['new', 'Только начинаю'], ['y1', 'До года'], ['y3', '1–3 года'], ['y3p', 'Больше 3 лет']];
export const SPORTS_PICK = SPORTS.filter(s => !s.legacy);
export const sportOf = id => SPORTS.find(s => s.id === id) || SPORTS.find(s => s.id === 'other');

// Тип тренировки внутри вида спорта: ключи старого справочника «Другие тренировки» (activity-ui ACTS) — тоже постоянные.
export const KIND_SPORT = {
  gym: 'strength', walk: 'walk', nordic: 'walk', run: 'run', trail: 'run', bike: 'bike', ellip: 'other', row: 'other', stairs: 'other',
  swim: 'swim', open: 'swim', hiit: 'hiit', rope: 'hiit', func: 'crossfit', cross: 'crossfit', yoga: 'yoga', pilates: 'pilates', stretch: 'other', dance: 'other',
  box: 'combat', mma: 'combat', wrestle: 'combat', tennis: 'racket', padel: 'racket', badminton: 'racket', squash: 'racket', tabletennis: 'racket',
  team: 'team', football: 'team', basketball: 'team', volleyball: 'team', hockey: 'team',
  ski: 'winter', xcski: 'winter', snowboard: 'winter', skating: 'winter', mixed: 'multi', other: 'other',
};
// Отдельные типы со своими данными для синхронизации со здоровьем (где они точнее вида спорта)
const KIND_AH = { ellip: 'elliptical', row: 'rowing', stairs: 'stairClimbing', pilates: 'pilates', stretch: 'flexibility', dance: 'dance', rope: 'jumpRope', func: 'functionalStrengthTraining'};
const KIND_HC = { ellip: 'EXERCISE_TYPE_ELLIPTICAL', row: 'EXERCISE_TYPE_ROWING_MACHINE', stairs: 'EXERCISE_TYPE_STAIR_CLIMBING_MACHINE', pilates: 'EXERCISE_TYPE_PILATES', stretch: 'EXERCISE_TYPE_STRETCHING', dance: 'EXERCISE_TYPE_DANCING'};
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
/** @typedef {[string, number]} Unit подпись и множитель к стандарту (кг, м) */
/** @type {Record<'metric'|'imperial', {w: Unit, d: Unit, short: Unit, pace: string}>} */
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
// «25:30», «1:02:10», «25» (минуты) → секунды. Ошибка → null:
// пустое поле, ноль, отрицательное, секунды или минуты (в ч:мм:сс) вне 00–59, дробные части в мм:сс.
export function parseTime(str) {
  const raw = String(str ?? '').trim();
  if (!raw) return null;
  if (!raw.includes(':')) { const v = Number(raw.replace(',', '.')); return isFinite(v) && v > 0 && v <= 24 * 60 ? Math.round(v * 60) : null; }
  if (!/^\d+(:\d{1,2}){1,2}$/.test(raw)) return null;
  const p = raw.split(':').map(Number);
  if (p.slice(1).some(x => x > 59)) return null;
  const sec = p.length === 2 ? p[0] * 60 + p[1] : p[0] * 3600 + p[1] * 60 + p[2];
  return sec > 0 && sec <= 24 * 3600 ? sec : null;
}
// Длительность для показа без потери секунд: силовые — «1 ч 15 мин», циклические и остальные — «25:30», «1:24:36»
export function fmtDur(sec, sport = '') {
  if (!(sec > 0)) return '';
  if (sport === 'strength') { const m = Math.round(sec / 60), h = Math.floor(m / 60); return h ? `${h} ч${m % 60 ? ` ${m % 60} мин` : ''}` : `${m} мин`; }
  return mmss(sec);
}

// ---------- преобразование записей в сессии ----------
// силовая тренировка из data.workouts
export function fromWorkout(w) {
  const items = w.items || [];
  return {
    id: w.id, date: w.date, sport: 'strength', kind: 'gym', place: w.gym || '', src: w.src || 'manual',
    dur: w.sec > 0 ? w.sec : w.dur > 0 ? w.dur * 60 : w.min > 0 ? w.min * 60 : null, kcal: w.kcal || null, hr: w.hr || null, rpe: w.rpe || null, plan: w.plan || null,
    blocks: items.map(it => ({kind:'sets',ex:it.ex,ton:tonOf(it),sets:workSets(it).map(s=>{
      const f={...it,...s,sets:undefined}, k=sidesOf(f);
      return {w:isAssistW(f)?0:exactExtW(f),r:+f.r||0,...(k>1?{k}:{})};
    })})),
    legacy: 'workout',
  };
}
// «Другая тренировка» из profile.acts: старые — {type, min, km, lvl, kcal, hr, n}; новые добавляют sport, blocks, rpe, src
export function fromAct(a) {
  const kind = a.type || 'other', sport = KIND_SPORT[kind] && kind !== 'other' ? KIND_SPORT[kind] : a.sport && a.sport !== 'mind' ? a.sport : KIND_SPORT[kind] || 'other';
  let blocks = a.blocks;
  if (!blocks) blocks = a.km > 0 ? [{kind: 'intervals', items: [{m: Math.round(a.km * 1000), s: (a.min || 0) * 60}]}] : [];
  return {
    id: a.id, date: a.date, sport, kind, place: a.place || '', src: a.src || 'manual',
    dur: a.sec > 0 ? a.sec : (a.min ? a.min * 60 : null), kcal: a.kcal || null, hr: a.hr || null, rpe: a.rpe || null, lvl: a.lvl || null,
    note: a.n || '', blocks, ...(a.pool>0?{pool:a.pool}:{}), legacy: a.blocks ? null : 'act',
  };
}
// все сессии дневника, новые сверху
export const sessionsOf = (W = [], acts = []) => [...W.filter(w => !w.arch).map(fromWorkout), ...acts.map(fromAct)].sort((a, b) => b.date.localeCompare(a.date));

// Блок цел, если у него есть всё, без чего его нельзя показать и посчитать
function blockOk(b) {
  if (!b || typeof b !== 'object' || !BLOCKS[b.kind]) return false;
  if (b.kind === 'sets') return !!(b.ex && Array.isArray(b.sets) && b.sets.every(x => x && x.w >= 0 && x.r >= 0));
  if (b.kind === 'intervals') return Array.isArray(b.items) && b.items.length > 0 && b.items.every(x => x && (x.m > 0 || x.s > 0) && !(x.m < 0) && !(x.s < 0));
  if (b.kind === 'rounds') return b.n > 0 && (b.work > 0 || b.mode === 'circuit') && !(b.rest < 0);
  if (b.kind === 'holds') return Array.isArray(b.items) && b.items.length > 0 && b.items.every(x => x && x.s > 0);
  if (b.kind === 'attempts') return !!(b.ex && Array.isArray(b.items) && b.items.every(x => x && x.w >= 0 && typeof x.ok === 'boolean'));
  return true;
}
// Повреждённые записи «другой тренировки» (#123): при чтении блоки без обязательных полей
// пропускаются, чтобы одна испорченная запись не ломала загрузку всего дневника.
// Возвращает новый список и число пропущенных блоков; исходные данные не меняются.
export function cleanActs(acts) {
  if (!Array.isArray(acts)) return {acts: [], bad: acts == null ? 0 : 1};
  let bad = 0;
  const out = [];
  for (const a of acts) {
    if (!a || typeof a !== 'object' || typeof a.date !== 'string') { bad++; continue; }
    if (a.blocks == null) { out.push(a); continue; }
    const L = Array.isArray(a.blocks) ? a.blocks : [];
    const ok = L.filter(blockOk);
    bad += Array.isArray(a.blocks) ? L.length - ok.length : 1;
    out.push(ok.length === L.length && Array.isArray(a.blocks) ? a : {...a, blocks: ok});
  }
  return {acts: out, bad};
}

// Проверка структуры: пустой список — всё в порядке
export function validate(s) {
  const e = [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s.date || '')) e.push('date');
  if (!SPORTS.some(x => x.id === s.sport)) e.push('sport');
  if (s.dur != null && !(s.dur > 0 && s.dur <= 24 * 3600)) e.push('dur');
  if (s.rpe != null && !(s.rpe >= 1 && s.rpe <= 10)) e.push('rpe');
  if (s.hr != null && !(s.hr >= 30 && s.hr <= 240)) e.push('hr');
  if (s.src && !SOURCES.includes(s.src)) e.push('src');
  for (const [i, b] of (s.blocks || []).entries()) if (!blockOk(b)) e.push(`blocks.${i}`);
  return e;
}

// ---------- сводные показатели сессии ----------
export function totals(s) {
  let m = 0, sInt = 0, ton = 0, sets = 0, rounds = 0, hold = 0;
  for (const b of s.blocks || []) {
    if (b.kind === 'intervals') for (const x of b.items || []) { m += x?.m || 0; sInt += x?.s || 0; }
    if (b.kind === 'sets') {
      const xs=b.sets || [];
      sets+=xs.length;
      ton+=Object.hasOwn(b,'ton')?(b.ton??0):xs.reduce((sum,x)=>sum+(x.w||0)*(x.r||0)*(x.k||1),0);
    }
    if (b.kind === 'rounds') { rounds += b.n; }
    if (b.kind === 'holds') for (const x of b.items || []) hold += x?.s || 0;
  }
  const roundSec = (s.blocks || []).filter(b => b.kind === 'rounds').reduce((a, b) => a + (b.dur > 0 ? b.dur
    : b.mode === 'amrap' || b.mode === 'fortime' ? b.work || 0 : b.mode === 'circuit' ? 0 : b.n * (b.work || 0) + Math.max(0, b.n - 1) * (b.rest || 0)), 0);
  // смешанная тренировка: у каждого блока может быть своё время
  const blockSec = (s.blocks || []).reduce((a, b) => a + (b.dur > 0 ? b.dur : 0), 0);
  const dur = s.dur || (blockSec && (s.blocks || []).length > 1 ? blockSec : 0) || sInt || roundSec || hold || null;
  return {m, dur, tInt: sInt, ton, sets, rounds, hold, pace: pace(m, sInt, pacePer(s.sport))};
}
// нагрузка session-RPE: минуты × RPE (Foster, 2001)
export const load = s => { const t = totals(s); return s.rpe && t.dur ? Math.round(t.dur / 60 * s.rpe) : null; };

// ---------- виды спорта пользователя ----------
// profile.sports: [{id, exp, freq, coach, goal}] — у каждого свой уровень, частота в неделю, тренер и цель.
// Пока не заполнено — одни силовые с данными старой анкеты: кто ходит только в зал, видит всё как раньше.
export function mySports(P = {}) {
  const L = Array.isArray(P.sports) && P.sports.length ? P.sports : [{id: 'strength', exp: P.exp || '', freq: +P.wgoal || 3, coach: P.mode === 'program'}];
  return L.map(s => s.id === 'mind' ? {...s, id: 'yoga'} : s).filter((s, i, A) => SPORTS.some(x => x.id === s.id) && A.findIndex(y => y.id === s.id) === i);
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
  const minM = pacePer(sport);
  let m = 0, sec = 0, rounds = 0, hold = 0, best = null;
  let bestSpeed=null,maxHold=null;
  for (const s of L) {
    const t = totals(s); m += t.m; sec += t.dur || 0; rounds += t.rounds; hold += t.hold;
    for (const b of s.blocks || []) {
      if (b.kind === 'intervals') for (const x of b.items) {
        if (x.m >= minM && x.s > 0) { const p = pace(x.m, x.s, pacePer(sport)); if (best == null || p < best) best = p; }
        if (sport==='bike' && !s.legacy && x.m>0 && x.s>0) bestSpeed=Math.max(bestSpeed??0,x.m/x.s*3.6);
      }
      if (b.kind==='holds') for (const x of b.items||[]) {
        if (x.s>0) maxHold=Math.max(maxHold??0,x.s);
      }
    }
  }
  return {n: L.length, m, sec, rounds, hold, bestPace: best, bestSpeed, maxHold};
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
// Цель засчитывается только по факту. Факт — отрезок (или вся тренировка одним отрезком) на дистанцию цели,
// не длиннее её больше чем на 2 %, со своим временем. Оценка — пересчёт среднего темпа более длинной тренировки:
// показываем её отдельно и цель по ней не засчитываем. «Без остановки» — один непрерывный отрезок, сумма интервалов не считается.
export function goalProgress(S, sport, g) {
  if (!g) return null;
  let fact = null, est = null, longest = 0, longestOne = 0;
  const fit = m => m >= g.m && m <= g.m * 1.02;
  for (const s of S.filter(x => x.sport === sport)) {
    const t = totals(s), tt = t.tInt || t.dur;
    if (t.m > longest) longest = t.m;
    const segs = (s.blocks || []).filter(b => b.kind === 'intervals').flatMap(b => b.items);
    for (const x of segs) {
      if (x.m > longestOne) longestOne = x.m;
      if (g.s && fit(x.m) && x.s > 0 && (fact == null || x.s < fact)) fact = x.s;
    }
    // отрезки подряд без пауз (общее время не больше суммы отрезков) — это одна непрерывная тренировка
    if (g.s && segs.length > 1 && fit(t.m) && t.tInt && segs.every(x => x.s > 0) && (!s.dur || s.dur <= t.tInt * 1.02) && (fact == null || t.tInt < fact)) fact = t.tInt;
    if (g.s && t.m > g.m * 1.02 && tt) { const e = tt * g.m / t.m; if (est == null || e < est) est = e; }
  }
  if (g.s) return {done: fact != null && fact <= g.s, fact, est: est != null && (fact == null || est < fact) ? est : null, best: fact, longest, longestOne};
  return {done: longestOne >= g.m, fact: longestOne || null, est: null, best: null, longest, longestOne};
}
