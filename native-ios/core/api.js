// Мост к расчётам сайта для приложения iPhone. Интерфейс там свой (SwiftUI), а формулы — те же самые модули:
// второй реализации расчётов нет (AGENTS.md). Все входы и выходы — строки JSON, DOM и сети здесь нет.
import {applyOps, live, groups, repProgress, e1s, extW, tonOf, workoutFacts, fmt, dShort, dLong, isHold, secT, wtOf, prsOf, prTxt, plural, workoutTon} from '../../assets/js/core.js';
import {mmss} from '../../assets/js/session.js';
import {fromRow, toRow} from '../../assets/js/account/diary-split.js';
import {todayWeek} from '../../assets/js/today-summary.js';
import {weekStart, fmtTon, fmtSets, MUSCLES, MNAME, catalogOf, profileOf, musRoles, muscleSets, weeklyMuscleSets, bodyWeightAt} from '../../assets/js/muscles.js';
import {ACTS, LVL, actKcal, actOf, stepGoal, stepKcal, buildAct, activityWeek} from '../../assets/js/activity.js';
import {DB, diff, pickRecipes, recipeProblem} from '../../assets/js/recipe-picks.js';
import {ALLERGENS, ALG_NAME} from '../../assets/js/allergens.js';
import {imageUrl} from '../../assets/js/supabase-config.js';
import {profileOps} from '../../assets/js/profile-save.js';
import {profileIssue} from '../../assets/js/profile-check.js';
import {SPORTS_PICK, mySports} from '../../assets/js/session.js';
import GUIDE from '../../assets/js/guide/content-ru.js';
import {search as guideSearch} from '../../assets/js/guide-ui.js';
import {muscleCoverage, staleMuscles, imbalance, bodyChanges} from '../../assets/js/summary.js';
import {bodyShapes} from '../../assets/js/bodymap.js';
import {techniqueOf, youtubeUrl, illOf} from '../../assets/js/technique.js';
import {nextSlot, planAt, planWorkout, progressOf, slotKey, doneSet, slots, programResults, parseProgram, rowsFromText, matchExercise, normName, linkHistory, suggestStart, ensureIds} from '../../assets/js/program.js';
import {liveItems, replaceEntry, setCond, variantConditions, restVariantKey} from '../../assets/js/live-core.js';
import {sameExerciseName, resolve, variantsOf, compKey} from '../../assets/js/exercises.js';
import {readTrainingPreference, trainingPreferenceOp} from '../../assets/js/training-preferences.js';
import {TYPES, BRANDS, RATIOS, presetFor, machineName, ratioTxt} from '../../assets/js/machines.js';
import {exerciseConditionLabels} from '../../assets/js/exercise-annotations.js';
import {CATALOG, EQ} from '../../assets/js/catalog.js';
import {newWorkoutItem, patchItem, patchSets} from '../../assets/js/workout-patch.js';
import {readBackup} from '../../assets/js/backup-restore.js';
import {demoData} from '../../assets/js/demo.js';
import {FOODS, MEALS, GOALS, FORMULAS, ACTIVITY, dayTotals, entryTotals, weightChange, waterNorm, recipeTotals} from '../../assets/js/nutrition.js';
import {calendarWeek, periodStats, goalProgress, streak, yearActivity} from '../../assets/js/summary.js';
import {createNutritionContext} from '../../assets/js/v2/nutrition-context.js';
import {EXP, MODES} from '../../assets/js/sport-settings.js';
import {SUPABASE, TURNSTILE_SITEKEY} from '../../assets/js/supabase-config.js';

const KEYS = ['workouts', 'body', 'muscles', 'machines', 'profile', 'food', 'water', 'local'];
export const emptyData = () => ({v: 2, workouts: [], body: [], muscles: {}, machines: [], profile: {}, food: [], water: {}});
const WT_HEAD = {arm: 'кг на руку', leg: 'кг на ногу', total: 'кг всего'};

const lastGym = W => W.reduce((m, w) => (!m || w.date > m.date ? w : m), null)?.gym || null;
const activeProgram = D => (D.profile?.programs || []).find(p => p.status === 'active') || null;
const dayName = (p, d) => p.days[d]?.name || `День ${d + 1}`;
const setText = (ex, f) => {
  const w = extW(f) > 0 ? fmt(f.w) : null, r = isHold(ex) ? secT(f.r) : f.r;
  return w ? `${w}×${r}` : String(r ?? '—');
};
// «3×10 · 50 кг» или «65×8, 75×6» — все рабочие подходы записи
function itemText(it) {
  const facts = workoutFacts(it).filter(f => !f.wu && f.k !== 'w');
  if (!facts.length) return 'разминка';
  const unit = {arm: ' на руку', leg: ' на ногу'}[wtOf(it)] || '';
  if (!it.sets?.length) return `${it.s || 1}×${isHold(it.ex) ? secT(it.r) : it.r}${it.w > 0 ? ` · ${fmt(it.w)} кг${unit}` : ''}`;
  return facts.map(f => setText(it.ex, f)).join(', ') + (facts.some(f => f.w > 0) ? ` кг${unit}` : '');
}
const tonnage = items => items.reduce((n, i) => n + (tonOf(i) || 0), 0);

const at = d => new Date(d + 'T12:00:00Z');
const plus = (d, n) => new Date(at(d).getTime() + n * 864e5).toISOString().slice(0, 10);
const cap = x => x.charAt(0).toUpperCase() + x.slice(1);
const WEEKDAYS = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
const WD = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
// «21–27 декабря» или «28 декабря – 3 января»
function weekTitle(from) {
  const a = at(from), b = at(plus(from, 6));
  return a.getUTCMonth() === b.getUTCMonth() ? `${a.getUTCDate()}–${b.getUTCDate()} ${MONTHS[b.getUTCMonth()]}`
    : `${a.getUTCDate()} ${MONTHS[a.getUTCMonth()]} – ${b.getUTCDate()} ${MONTHS[b.getUTCMonth()]}`;
}
const duration = m => (m >= 60 ? `${Math.floor(m / 60)} ч${m % 60 ? ` ${m % 60} мин` : ''}` : `${m} мин`);
const count = (n, one, few, many) => `${n} ${plural(n, one, few, many)}`;

// Неделя «Сегодня» — та же сводка, что на сайте (today-summary.js): цель, объём, время, рекорды
function weekSummary(data, W, date) {
  const from = weekStart(date);
  const records = W.filter(w => w.date >= from && w.date <= date).flatMap(w => prsOf(W, w).map(p => ({...p, date: w.date})))
    .sort((a, b) => b.date.localeCompare(a.date));
  const week = todayWeek(data.workouts, data.profile || {}, 'all', from, date, records, workoutTon);
  const hi = week.highlight;
  return {range: weekTitle(from), n: week.recap.n, goal: week.goal || null, volume: week.volume, time: week.time,
    records: week.records, highlight: hi ? `${hi.ex} · ${prTxt(hi)}` : null};
}

export function today(data, {today: date}) {
  const W = live(data.workouts), p = activeProgram(data), next = p && nextSlot(p), done = p && doneSet(p);
  const sorted = [...W].sort((a, b) => a.date.localeCompare(b.date));
  const last = sorted.at(-1), todays = sorted.filter(w => w.date === date).map(journalRow);
  let planned = null;
  if (next) {
    const day = p.days[next.d], items = planWorkout(p, next, W, lastGym(W), {today: date});
    planned = {w: next.w, d: next.d, title: `Неделя ${next.w} · ${dayName(p, next.d)}`, day: dayName(p, next.d),
      exercises: day.items.map((it, i) => {
        const weight = items[i]?.w > 0 ? items[i].w : items[i]?.advice;
        const advice = [weight > 0 ? `${fmt(weight)} кг` : null, it.note].filter(Boolean).join(' · ');
        return {name: items[i]?.ex || it.ex || it.src, plan: String(planAt(it, next.w).raw || '').replace(/(\d)\s*[×xх]\s*(\d)/g, '$1 × $2'), advice};
      })};
  }
  return {
    date: dLong(date), dayTitle: `${cap(WEEKDAYS[at(date).getUTCDay()])}, ${at(date).getUTCDate()} ${MONTHS[at(date).getUTCMonth()]}`,
    program: p ? {
      id: p.id, name: p.name, progress: progressOf(p), week: next?.w || null, weeks: Math.max(...slots(p).map(s => s.w)),
      next: planned,
      slots: slots(p).map(s => ({w: s.w, d: s.d, title: `Неделя ${s.w} · ${dayName(p, s.d)}`, done: done.has(slotKey(s.w, s.d))})),
    } : null,
    week: weekSummary(data, W, date),
    doneToday: todays.length ? todays.map(r => [r.minutes ? duration(r.minutes) : null, count(r.items.length, 'упражнение', 'упражнения', 'упражнений'),
      r.tonnage ? fmtTon(r.tonnage) : null].filter(Boolean).join(' · ')) : [],
    water: {ml: data.water?.[date] || 0, norm: waterNorm(num(data.profile?.w) || lastWeight(data, date), todays.length > 0)},
    meals: food(data, {date}),
    last: last ? journalRow(last) : null,
  };
}
const lastWeight = (data, date) => (data.body || []).filter(m => m.w > 0 && m.date <= date).sort((a, b) => b.date.localeCompare(a.date))[0]?.w || null;

function hintText(it) {
  if (!it.prev) return '';
  const list = itemText(it.prev);
  return `${dShort(it.prev.date)}: ${list}`;
}

// Одно упражнение активной тренировки. В поле веса — только вес тренера; расчётный и прошлый вес показываются
// серой подсказкой в пустом поле и записываются, когда подход отмечен (как «Совет» на сайте).
function entry(fields, {planS, planR, planRaw, sets, weight, hint, previous, notes, advice, best}) {
  const {s, r, w, ...keep} = fields;
  void s; void r; void w;
  const wt = fields.wt || wtOf({ex: fields.ex, w: fields.w});
  const prevFacts = previous ? workoutFacts(previous).filter(f => !f.wu && f.k !== 'w') : [];
  const count = Math.max(1, Math.min(12, Math.round(sets?.length || planS || previous?.s || 3)));
  return {
    ex: fields.ex, hold: isHold(fields.ex), weightHead: WT_HEAD[wt] || WT_HEAD.total,
    plan: planRaw || '', previous: hint, note: notes || '',
    record: best > 0 ? fmt(Math.round(best * 10) / 10) : '',
    conditions: exerciseConditionLabels({ex: fields.ex, ...keep, wt}).join(', '),
    fields: JSON.stringify({...keep, wt}),
    sets: Array.from({length: count}, (_, k) => {
      const plan = sets?.[k], prev = prevFacts[k] || prevFacts.at(-1);
      const planW = plan?.w ?? weight;
      return {w: planW > 0 ? fmt(planW) : '', r: String(plan?.r || planR || ''), done: false, k: 'n',
        // совет: вес тренера, иначе расчётный, иначе прошлый — он только подсказка, в поле его ставит «Подставить»
        hintW: fields.w > 0 ? fmt(fields.w) : advice > 0 ? fmt(advice) : prev?.w > 0 ? fmt(prev.w) : '', hintR: String(prev?.r || '')};
    }),
  };
}

// Лучший ≈1ПМ по упражнению — тот же ряд, что в «Прогрессе»
const bestOf = (W, name) => groups(W).find(g => !g.arch && sameExerciseName(g.ex, name))?.best;

export function start(data, {w, d, today: date, now, gym: chosen}) {
  const W = live(data.workouts), gym = chosen || lastGym(W) || 'Зал';
  const gyms = [...new Set(W.map(x => x.gym).filter(Boolean))];
  const base = {id: 'w-' + date + '-lv-' + now.toString(36), date, started: now, gym, gyms};
  const p = activeProgram(data);
  if (!p || w == null) return {...base, title: 'Тренировка', prog: null, exercises: []};
  const day = p.days[d];
  const items = planWorkout(p, {w, d}, W, gym, {today: date});
  return {...base, title: `Неделя ${w} · ${dayName(p, d)}`, prog: {id: p.id, w, d}, exercises: items.map(({plan, prev, advice, guide, n, ...it}, i) => {
    void plan; void guide;
    const pl = planAt(day.items[i], w), assigned = day.items[i].w > 0;
    return entry(it, {planS: pl.s, planR: pl.r || it.r, planRaw: pl.raw || `${pl.s}×${pl.r}`, sets: pl.sets,
      weight: assigned ? it.w : null, hint: hintText({prev}), previous: prev, notes: n, advice, best: bestOf(W, it.ex)});
  })};
}

// История упражнения для записи, добавленной или изменённой на ходу: как на сайте, вес подсказывается только
// по записям того же зала и тех же условий; иначе прошлый раз виден текстом, но вес не переносится
function recall(W, ex, conditions, gym) {
  const rows = [...W].sort((a, b) => a.date.localeCompare(b.date))
    .flatMap(x => (x.items || []).map(i => ({...i, date: x.date, gym: x.gym}))).filter(i => !i.wu && sameExerciseName(i.ex, ex));
  const last = rows.at(-1) || null;
  if (!conditions) return {last, same: last && (!gym || !last.gym || last.gym === gym) ? last : rows.findLast(r => r.gym === gym) || null};
  const key = compKey({ex, ...conditions}, gym);
  return {last, same: rows.findLast(r => (!gym || r.gym === gym) && compKey(r, r.gym) === key) || null};
}
const CARRY = ['nd', 'sd', 'sp', 'st', 'rom', 'grip', 'band', 'mc', 'fid', 'vid', 'm', 'l', 'v'];
// forced — условия, выбранные сейчас (вариант упражнения), они важнее прошлой записи
function fresh(data, name, gym, forced) {
  const W = live(data.workouts);
  const found = recall(W, name, null, gym), base = found.same || found.last;
  const cat = CATALOG.find(c => sameExerciseName(c.name, name));
  const carried = {};
  if (base) for (const k of CARRY) if (base[k] != null && base[k] !== '') carried[k] = base[k];
  Object.assign(carried, forced || {});
  const wt = base ? wtOf(base) : cat?.wt || 'total';
  // как на сайте (D03): новая запись с гантелями — по умолчанию две
  if (carried.nd == null && !found.last && wt === 'arm') carried.nd = 2;
  // другой зал и тренажёр без номера — другая машина: вес и номер тренажёра не переносим
  const {same} = recall(W, name, {wt, ...carried}, gym);
  if (!same) delete carried.mc;
  return entry({ex: name, wt, ...carried, w: same?.w}, {sets: null, planS: base?.s, planR: base?.r, hint: hintText({prev: same || found.last}),
    previous: same, best: bestOf(W, name)});
}

export const addExercise = (data, {name, gym}) => fresh(data, name, gym);

// Другой зал до первого отмеченного подхода: подсказки веса пересчитываются по этому залу. То, что вписано руками, остаётся.
export function regym(data, {session, gym}) {
  const name = String(gym || '').trim();
  if (!name || session.exercises.some(e => e.sets.some(s => s.done))) return session;
  const plan = session.prog ? start(data, {w: session.prog.w, d: session.prog.d, today: session.date, now: session.started, gym: name}).exercises : [];
  return {...session, gym: name, exercises: session.exercises.map(e => {
    const fields = JSON.parse(e.fields);
    const made = plan.find(x => x.ex === e.ex && JSON.parse(x.fields).pi === fields.pi) || fresh(data, e.ex, name);
    const mc = JSON.parse(made.fields).mc;
    delete fields.mc;
    return {...e, fields: JSON.stringify(mc ? {...fields, mc} : fields), previous: made.previous,
      sets: e.sets.map((s, k) => ({...s, hintW: made.sets[k]?.hintW ?? made.sets.at(-1)?.hintW ?? ''}))};
  })};
}

// ── Замена и вариант упражнения на ходу: правила сайта (live-core.js) ──
const asLive = e => ({...JSON.parse(e.fields), ex: e.ex, plan: e.plan || null, sets: e.sets.map(s => ({...s}))});
// Возвращает записи, которые встают на место прежней: сделанные подходы остаются у старой, остальные — у новой
function splice(before, list, at, made) {
  return {index: at, exercises: list.map((x, i) => {
    if (i !== at) return {...before, sets: x.sets};
    const {sets, plan, ex, ...fields} = x;
    return {...made, ex, plan: plan || '', sets, conditions: exerciseConditionLabels({ex, ...fields}).join(', '),
      fields: JSON.stringify(fields), was: fields.was || fields.src || ''};
  })};
}
// Замена на другое упражнение или другой вариант того же семейства
export function replace(data, {exercise, name, gym, variant}) {
  const old = asLive(exercise);
  // условия переносятся, если имеют смысл для нового варианта (как на сайте)
  const keep = {};
  if (variant) {
    for (const k of ['st', 'sp', 'rom']) if (old[k] != null) keep[k] = old[k];
    if (resolve({ex: name}).vid === 'db' && (old.nd === 1 || old.nd === 2)) keep.nd = old.nd;
  }
  const made = fresh(data, name, gym, keep);
  const list = [old], {at} = replaceEntry(list, 0, {...JSON.parse(made.fields), ex: name, sets: made.sets.map(s => ({...s}))});
  // выполнено по плану — у новой записи нет веса прежнего упражнения
  return splice(exercise, list, at, made);
}
export function condition(data, {exercise, key, value, gym}) {
  const list = [asLive(exercise)];
  // «без степа» и «без опоры» хранятся явным 0, «обычная» амплитуда и хват — 'norm' (как на сайте)
  const v = value == null && (key === 'rom' || key === 'grip') ? 'norm' : value;
  const at = setCond(list, 0, key, v);
  if (key === 'nd') list[at].nd = v;
  if (key === 'sp' && v === 1 && resolve(list[at]).vid === 'db') list[at].nd = 1;
  const {sets, plan, ex, ...fields} = list[at];
  void plan;
  const W = live(data.workouts), {same} = recall(W, ex, fields, gym);
  // новые условия — другая история: подсказка веса только из записей в них же
  const hint = same ? entry({...fields, ex, w: same.w}, {planS: sets.length, previous: same, hint: ''}).sets : null;
  list[at] = {ex, plan: exercise.plan || null, ...fields, sets: sets.map((s, k) => ({...s, w: s.done ? s.w : '', hintW: hint?.[k]?.hintW || ''}))};
  return splice(exercise, list, at, {...exercise, previous: hintText({prev: same}), record: exercise.record});
}

// Что можно выбрать в «Изменить вариант»: те же варианты и условия, что на сайте
export function variants(data, {exercise}) {
  const e = asLive(exercise), r = resolve(e), c = variantConditions(e);
  const names = variantsOf(r.fid).map(v => v.names[0]);
  const own = [...new Set(live(data.workouts).sort((a, b) => b.date.localeCompare(a.date)).flatMap(w => w.items || [])
    .filter(i => !i.wu && i.ex && resolve(i).fid === r.fid).map(i => i.ex))].filter(n => !names.includes(n)).slice(0, 6);
  names.push(...own);
  if (names.length && !names.includes(e.ex)) names.unshift(e.ex);
  const row = (key, title, choices) => ({key, title, choices: choices.map(([value, name, on, off]) => ({value: String(value), name, on, off: !!off}))});
  return {names: names.length > 1 ? names : [], current: e.ex, rows: [
    c.count && row('nd', 'Гантели', [[1, 'Одна', c.count.nd === 1], [2, 'Две', c.count.nd === 2, c.count.oneOnly]]),
    c.uni && row('st', 'Степ', [[0, 'Без степа', !c.uni.st], [1, 'Со степа', !!c.uni.st]]),
    c.uni && row('sp', 'Опора рукой', [[0, 'Без опоры', !c.uni.sp], [1, 'С опорой', !!c.uni.sp]]),
    c.rom != null && row('rom', 'Амплитуда', [['', 'Обычная', !c.rom || c.rom === 'norm'], ['deep', 'Полная', c.rom === 'deep'], ['partial', 'Неполная', c.rom === 'partial']]),
    c.grip != null && row('grip', 'Хват', [['', 'Обычный', !c.grip || c.grip === 'norm'], ['wide', 'Широкий', c.grip === 'wide'], ['neutral', 'Параллельный', c.grip === 'neutral'], ['reverse', 'Обратный', c.grip === 'reverse']]),
  ].filter(Boolean)};
}

export function exerciseNames(data) {
  const mine = live(data.workouts).flatMap(w => (w.items || []).map(i => i.ex)).filter(Boolean);
  return [...new Set([...mine, ...CATALOG.map(c => c.name)])];
}

const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; };

export function finish(data, {session, minutes}) {
  const list = session.exercises.map(e => ({...JSON.parse(e.fields), ex: e.ex,
    sets: e.sets.map(s => ({done: s.done, w: num(s.w === '' ? s.hintW : s.w), r: num(s.r === '' ? s.hintR : s.r), k: s.k || 'n'}))}));
  const items = liveItems(list).map(newWorkoutItem);
  if (!items.length) throw new Error('empty');
  if (data.workouts.some(x => x.id === session.id)) throw new Error('duplicate');
  const workout = {id: session.id, date: session.date, gym: session.gym, items, dur: Math.max(1, Math.round(minutes))};
  const ops = [{t: 'up', w: workout}];
  const pr = session.prog, p = pr && (data.profile?.programs || []).find(x => x.id === pr.id);
  if (p) {
    const done = [...(p.done || []).filter(x => slotKey(x.w, x.d) !== slotKey(pr.w, pr.d)), {w: pr.w, d: pr.d, wid: workout.id, date: workout.date}];
    ops.push({t: 'program-complete', id: p.id, w: pr.w, d: pr.d, wid: workout.id, date: workout.date,
      ...(done.length >= slots(p).length ? {result: programResults({...p, done}, [...live(data.workouts), workout], {bands: data.profile?.bands || []})} : {})});
  }
  return {data: applyOps(data, ops), ops, workout: journalRow(workout)};
}

function journalRow(w) {
  const t = tonnage(w.items || []), minutes = w.dur || (w.sec ? Math.round(w.sec / 60) : null), from = weekStart(w.date);
  const n = (w.items || []).length;
  return {id: w.id, date: w.date, title: dLong(w.date), gym: w.gym || '', minutes,
    tonnage: Math.round(t), weekday: WD[at(w.date).getUTCDay()], day: at(w.date).getUTCDate(), week: from, weekTitle: weekTitle(from),
    note: [count(n, 'упражнение', 'упражнения', 'упражнений'), minutes ? duration(minutes) : null, t > 0 ? fmtTon(t) : null].filter(Boolean).join(' · '),
    items: (w.items || []).map((i, k) => ({key: `${w.id}:${k}`, ex: i.ex, text: itemText(i)}))};
}

export function journal(data) {
  const rows = [...live(data.workouts)].sort((a, b) => b.date.localeCompare(a.date) || String(b.id).localeCompare(String(a.id))).map(journalRow);
  const weeks = new Map();
  for (const r of rows) {
    const v = weeks.get(r.week) || {n: 0, min: 0};
    v.n++; v.min += r.minutes || 0;
    weeks.set(r.week, v);
  }
  return rows.map(r => {
    const v = weeks.get(r.week);
    return {...r, weekNote: [count(v.n, 'тренировка', 'тренировки', 'тренировок'), v.min ? duration(v.min) : null].filter(Boolean).join(' · ')};
  });
}

const change = (data, ...ops) => ({data: applyOps(data, ops), ops});
export const remove = (data, {id}) => change(data, {t: 'del', id});

// ── Правка прошлой тренировки: как «Изменить» в журнале сайта — меняется только то, что изменено, остальные поля записи целы ──
const shown = v => (v == null || v === '' ? '' : fmt(v));
const rowsOfItem = it => (Array.isArray(it.sets) && it.sets.length
  ? it.sets.map(x => ({w: shown(x?.w ?? it.w), r: String(x?.r ?? it.r ?? '')}))
  : Array.from({length: Math.max(1, Math.round(it.s || 1))}, () => ({w: shown(it.w), r: String(it.r ?? '')})));

export function editor(data, {id, date, gym}) {
  const W = live(data.workouts), w = id ? W.find(x => x.id === id) : null;
  if (id && !w) throw new Error('Тренировка не найдена');
  return {id: w?.id || '', date: w?.date || date, gym: w?.gym || gym || lastGym(W) || 'Зал',
    gyms: [...new Set(W.map(x => x.gym).filter(Boolean))],
    items: (w?.items || []).map((it, index) => ({index, ex: it.ex, weightHead: WT_HEAD[wtOf(it)] || WT_HEAD.total, hold: isHold(it.ex),
      kind: it.wu ? 'Разминка' : it.dr ? 'Дроп-сет' : '', sets: rowsOfItem(it)}))};
}

function parseSets(rows, hold) {
  return rows.map(x => {
    const w = String(x.w ?? '').trim(), r = num(x.r);
    if (w && !/^\d+(?:[.,]\d+)?$/.test(w)) throw new Error('Вес впиши числом, например 22,5');
    if (!(r > 0) || (!hold && !Number.isInteger(r))) throw new Error('В каждом подходе нужны повторы целым числом');
    return {w: w ? num(w) : null, r};
  });
}
const sameRows = (a, b) => a.length === b.length && a.every((x, i) => x.w === b[i].w && x.r === b[i].r);
function patched(item, rows) {
  if (sameRows(rows, rowsOfItem(item))) return item;
  const sets = parseSets(rows, isHold(item.ex));
  if (Array.isArray(item.sets) && item.sets.length) return patchSets(item, sets.map((v, i) => ({...item.sets[i], ...v})));
  const even = sets.every(v => v.w === sets[0].w && v.r === sets[0].r);
  if (even) return patchItem(item, {s: sets.length, r: sets[0].r, w: sets[0].w ?? 0});
  // подходы стали разными — запись хранит каждый отдельно
  return {...item, s: sets.length, r: sets[0].r, w: sets[0].w ?? 0, sets};
}

export function saveWorkout(data, {id, date, gym, items, now}) {
  const old = id ? live(data.workouts).find(x => x.id === id) : null;
  if (id && !old) throw new Error('Тренировка не найдена');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) throw new Error('Нужна дата');
  const next = items.map(e => {
    if (e.index != null && old?.items?.[e.index]) return patched(old.items[e.index], e.sets);
    const base = JSON.parse(fresh(data, e.ex, gym).fields), sets = parseSets(e.sets, isHold(e.ex));
    delete base.sets;
    const even = sets.every(v => v.w === sets[0].w && v.r === sets[0].r);
    return newWorkoutItem({...base, ex: e.ex, s: sets.length, r: sets[0].r, w: sets[0].w ?? 0, n: '', ...(even ? {} : {sets})});
  });
  if (!next.length) {
    if (!old) throw new Error('Добавь хотя бы одно упражнение');
    return change(data, {t: 'del', id});
  }
  const name = String(gym || '').trim() || old?.gym || 'Зал';
  const w = old ? {...old, date, gym: name, items: next} : {id: `w-${date}-m-${stamp(now)}`, date, gym: name, items: next};
  return change(data, {t: 'up', w});
}

// ── Программы: список, загрузка плана текстом, правка. Разбор плана, названия и сопоставление — как на сайте (program.js, program-ui.js) ──
const exercisesOf = data => [...new Set(live(data.workouts).flatMap(w => (w.items || []).map(i => i.ex)).filter(Boolean))];
const rawText = p => String(p?.raw || (p ? `${p.s}×${p.r}` : '3×10'));

export function programs(data) {
  const list = data.profile?.programs || [], order = {active: 0, paused: 1, done: 2};
  return list.map(p => {
    const g = progressOf(p);
    return {id: p.id, name: p.name, coach: p.coach || '', status: p.status || 'paused',
      note: `${count(p.days.length, 'день', 'дня', 'дней')} × ${count(p.weeks, 'неделя', 'недели', 'недель')} · пройдено ${g.done} из ${g.all}`,
      days: p.days.map((d, i) => ({name: dayName(p, i), items: d.items.map(it => `${it.ex || it.src} · ${rawText(it.plan[0])}`)}))};
  }).sort((a, b) => order[a.status] - order[b.status]);
}

// Срок, названный в самом плане: «на 8 недель», «2 месяца»
const TERM = /(?:^|[^\d×xх*.,])(\d{1,2})?\s*(недел[юьи]|нед(?![а-яё])|weeks?(?![a-z])|месяц(?:а|ев)?)/i;
function weeksIn(text) {
  for (const line of String(text || '').split(/\r?\n/)) {
    const m = line.match(TERM);
    if (!m) continue;
    const month = /месяц/i.test(m[2]), n = m[1] ? +m[1] : month && /на месяц/i.test(line) ? 1 : 0;
    const weeks = month ? n * 4 : n;
    if (weeks > 1 && weeks <= 52) return weeks;
  }
  return null;
}
// Строки плана, из которых ничего не вышло: их показываем человеку, а не теряем молча
const HEADING = /^\s*(день|day|неделя|week|тренировка|понедельник|вторник|сред[ау]|четверг|пятниц[ау]|суббот[ау]|воскресенье)(?![а-яёa-z])/i;
const unreadLines = text => String(text || '').split(/\r?\n/).map(x => x.trim()).filter(x => x && !HEADING.test(x) && !weeksIn(x) &&
  !parseProgram([['День 1'], ...rowsFromText(x)]).days.length);

// План текстом («Присед 4×8 60 кг», дни отдельными строками) или существующая программа — в один черновик для правки
export function programDraft(data, {id, text, today: date}) {
  const old = id ? (data.profile?.programs || []).find(p => p.id === id) : null;
  if (id && !old) throw new Error('Программа не найдена');
  const parsed = old ? {days: old.days, weeks: old.weeks} : parseProgram(rowsFromText(text || ''));
  if (!parsed.days.length) throw new Error('В тексте не нашлось упражнений. Каждое — с новой строки, например «Присед 4×8 60 кг»');
  const mine = exercisesOf(data), alias = data.profile?.alias || {};
  // срок из самого плана; если его там нет — 4 недели и вопрос человеку
  const said = old ? old.weeks : parsed.weeks > 1 ? parsed.weeks : weeksIn(text);
  const weeks = said || 4;
  return {askWeeks: !said, unread: old ? [] : unreadLines(text), id: old?.id || '', name: old?.name || 'Программа', coach: old?.coach || '', weeks, start: old?.start || date,
    days: parsed.days.map((d, di) => ({name: d.name || `День ${di + 1}`, items: d.items.map((it, k) => {
      const m = it.ex ? {ex: it.ex, score: 1} : matchExercise(it.src, mine, alias);
      // непонятное (название угадано неточно или не найдено, цифры под вопросом) человек подтверждает сам
      const unsure = !old && (!m || m.score < 0.8 || it.plan.some(q => q.u));
      const plans = Array.from({length: weeks}, (_, w) => rawText(it.plan[w] || (it.plan.length === 1 ? it.plan[0] : null)));
      return {ref: old ? `${di}:${k}` : '', src: it.src || it.ex, ex: m?.ex || it.src, weight: it.w ? fmt(it.w) : '', note: it.note || '', unsure,
        plan: plans[0], same: plans.every(x => x === plans[0]), plans};
    })}))};
}

function planOf(text) {
  const clean = String(text || '').trim();
  const found = parseProgram([['День 1'], ['Упражнение', clean]]).days[0]?.items[0]?.plan[0];
  if (!found) throw new Error(`Не понял план «${clean}». Напиши, например, 3×10`);
  const {s, r, raw, sets} = found;
  return {s, r, raw, ...(sets ? {sets} : {})};
}

export function saveProgram(data, {draft, today: date}) {
  const list = data.profile?.programs || [], old = draft.id ? list.find(x => x.id === draft.id) : null;
  if (draft.id && !old) throw new Error('Программа не найдена');
  if (draft.days.some(d => d.items.some(x => x.unsure))) throw new Error('Проверь отмеченные упражнения: подтверди или выбери другое');
  const weeks = Math.max(1, Math.min(52, Math.round(Number(draft.weeks) || 4)));
  const days = draft.days.map((d, i) => ({name: String(d.name || '').trim() || `День ${i + 1}`, items: d.items.filter(x => String(x.ex || '').trim()).map(x => {
    const [di, k] = String(x.ref || '').split(':').map(Number);
    const was = x.ref ? old?.days[di]?.items[k] : null;
    const weight = String(x.weight || '').trim() ? num(x.weight) : null;
    // недели, план которых различается, сохраняются по отдельности; общий план — один на все недели
    const plan = x.same || !x.plans?.length
      ? (was && x.plan === rawText(was.plan[0]) && was.plan.every(q => rawText(q) === x.plan) ? Array.from({length: weeks}, (_, w) => was.plan[w] || was.plan[0]) : Array.from({length: weeks}, () => planOf(x.plan)))
      : Array.from({length: weeks}, (_, w) => {
        const text = x.plans[w] ?? x.plans.at(-1), kept = was?.plan[w];
        return kept && rawText(kept) === text ? kept : planOf(text);
      });
    const {w: oldW, note: oldNote, ...keep} = was || {};
    void oldW; void oldNote;
    // другое упражнение в строке — прежние требования тренера к варианту к нему не относятся
    if (was && was.ex !== x.ex) for (const f of ['req', 'mc', 'vid', 'fid', 'alt']) delete keep[f];
    return {...keep, src: x.src || x.ex, ex: String(x.ex).trim(), plan,
      ...(String(x.note || '').trim() ? {note: String(x.note).trim()} : {}), ...(weight > 0 ? {w: weight} : {})};
  })})).filter(d => d.items.length);
  if (!days.length) throw new Error('В программе нет ни одного упражнения');
  const coach = String(draft.coach || '').trim().slice(0, 60);
  const made = {id: old?.id || 'pg-' + Date.parse(date + 'T12:00:00Z').toString(36) + '-' + days.reduce((n, d) => n + d.items.length, list.length),
    name: String(draft.name || '').trim() || 'Программа', ...(coach ? {coach} : {}), src: old?.src || 'text', start: draft.start || date, weeks, days};
  ensureIds(made);
  const alias = {...(data.profile?.alias || {})};
  for (const day of days) for (const it of day.items) if (it.src && it.ex && it.src !== it.ex) alias[normName(it.src)] = it.ex;
  let next;
  if (old) {
    const merged = {...old, ...made, done: (old.done || []).filter(x => x.w <= weeks && x.d < days.length)};
    if (!coach) delete merged.coach;
    next = list.map(x => (x.id === old.id ? merged : x));
  } else {
    if (list.some(x => x.id === made.id)) made.id += 'a';
    const fresh = {...made, status: 'active', created: date, done: []};
    fresh.start = suggestStart(fresh, live(data.workouts)) || fresh.start;
    fresh.done = linkHistory(fresh, live(data.workouts));
    next = [...list.map(x => (x.status === 'active' ? {...x, status: 'paused'} : x)), fresh];
  }
  return change(data, {t: 'prof', p: {programs: next, alias, ...(old ? {} : {mode: 'program'})}});
}

export function programAction(data, {id, action, today: date}) {
  const list = data.profile?.programs || [], p = list.find(x => x.id === id);
  if (!p) throw new Error('Программа не найдена');
  const bands = data.profile?.bands || [];
  const next = action === 'delete' ? list.filter(x => x.id !== id) : list.map(x => {
    if (action === 'activate') return x.id === id ? {...x, status: 'active', finished: null, result: null} : x.status === 'active' ? {...x, status: 'paused'} : x;
    if (x.id !== id) return x;
    if (action === 'finish') return {...x, status: 'done', finished: date, result: programResults(x, live(data.workouts), {bands})};
    if (action === 'skip') {
      const slot = nextSlot(x);
      return slot ? {...x, done: [...(x.done || []), {w: slot.w, d: slot.d, wid: '', skip: true, date}]} : x;
    }
    throw new Error('Неизвестное действие');
  });
  return change(data, {t: 'prof', p: {programs: next}});
}

// ── Свой отдых на упражнение и тренажёры зала — те же записи, что на сайте (training-pref, mc) ──
export function setup(data, {exercise, gym}) {
  const e = asLive(exercise), cat = CATALOG.find(c => sameExerciseName(c.name, e.ex));
  const rest = readTrainingPreference(data.profile, 'restByVariant', restVariantKey(e, gym));
  const list = (data.machines || []).filter(m => m.gym === gym && (!cat?.mt || m.mt === cat.mt || m.id === e.mc));
  return {rest: rest ?? null, machine: e.mc || '', needsMachine: !!(cat?.mt || e.mc),
    machines: list.map(m => ({id: m.id, name: machineName(m), note: `старт ${fmt(m.base || 0)} кг, передача ${ratioTxt(m.k)}`})),
    types: Object.entries(TYPES).map(([id, t]) => ({id, name: t.n, note: t.hint})), type: cat?.mt || 'stack',
    brands: BRANDS, ratios: RATIOS.map(([value, name]) => ({value, name}))};
}
export const preset = (data, {brand, mt}) => presetFor(brand, mt);

export function setRest(data, {exercise, gym, seconds}) {
  const op = trainingPreferenceOp(data.profile || {}, 'restByVariant', restVariantKey(asLive(exercise), gym), seconds == null ? null : Math.round(seconds));
  return op ? change(data, op) : {data, ops: []};
}

export function saveMachine(data, {gym, mt, brand, model, k, base, now}) {
  const start = num(base);
  if (!gym) throw new Error('Сначала выбери зал в тренировке');
  if (start == null || start < 0 || start > 300) throw new Error('Начальный вес — от 0 до 300 кг');
  const m = {id: 'mc-' + stamp(now), gym, mt: TYPES[mt] ? mt : 'stack', brand: brand || 'Другая', model: String(model || '').trim(), k: +k || 1, base: start};
  return {...change(data, {t: 'mc', m}), id: m.id};
}

// ── Мышцы и справочник упражнений — те же расчёты и памятки, что на сайте ──
const back = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
/** Контуры схемы тела числами: [начало, по шесть чисел на каждый изгиб] */
export function shapes() {
  const nums = d => d.match(/-?[\d.]+/g).map(Number), all = bodyShapes();
  const part = list => list.map(m => ({key: m.key, paths: m.paths.map(nums)}));
  return {body: all.body.map(nums), front: part(all.front), back: part(all.back)};
}

export function muscles(data, {days, today}) {
  const W = (data.workouts || []).filter(w => !w.arch), M = data.muscles || {}, from = back(today, days - 1);
  const cs = muscleSets(W, M, from, today), stale = staleMuscles(W, M, today), worked = muscleCoverage(W, M, from, today);
  const max = Math.max(1, ...Object.values(cs.per));
  const rows = MUSCLES.map(([key, name, group]) => {
    const sets = cs.per[key] || 0, last = stale.find(x => x.k === key)?.days ?? null;
    return {key, name, group, sets, label: sets ? fmtSets(sets) : '—', share: sets / max, rest: last == null ? 0 : Math.max(0, 1 - last / 7)};
  }).sort((a, b) => b.sets - a.sets);
  return {total: fmtSets(cs.total), rows, unmarked: cs.unalloc ? fmtSets(cs.unalloc) : '',
    stale: stale.filter(x => x.days != null && x.days >= 4).slice(0, 4).map(x => ({name: MNAME[x.k], days: x.days})),
    missed: worked.size ? MUSCLES.filter(([k]) => !worked.has(k)).map(([k]) => MNAME[k].toLocaleLowerCase('ru')) : [],
    balance: imbalance(cs.per)};
}

export function muscle(data, {key, days, today}) {
  const W = (data.workouts || []).filter(w => !w.arch), M = data.muscles || {};
  const cs = muscleSets(W, M, back(today, days - 1), today), total = cs.per[key] || 0;
  return {name: MNAME[key], weeks: weeklyMuscleSets(W, M, key, today, 12).map(p => ({date: p.d, sets: p.v})),
    exercises: Object.entries(cs.byEx[key] || {}).sort((a, b) => b[1] - a[1]).map(([name, v]) => ({name, sets: fmtSets(v), share: total ? v / total : 0}))};
}

export function library(data, {query}) {
  const q = String(query || '').trim().toLocaleLowerCase('ru').replaceAll('ё', 'е');
  const fits = c => !q || [c.n, ...(c.a || [])].some(n => n.toLocaleLowerCase('ru').replaceAll('ё', 'е').includes(q));
  const groups = new Map(MUSCLES.map(([, , g]) => [g, []]));
  for (const c of CATALOG.filter(fits)) {
    const top = Object.entries(c.m).sort((a, b) => b[1] - a[1])[0]?.[0], group = MUSCLES.find(([k]) => k === top)?.[2];
    if (group) groups.get(group).push({name: c.n, equipment: EQ[c.eq] || ''});
  }
  return {groups: [...groups].filter(([, items]) => items.length).map(([name, items]) => ({name, items}))};
}

export function exerciseCard(data, {name}) {
  const c = catalogOf(name), p = profileOf(name, data.muscles || {}), t = techniqueOf(name);
  return {name, equipment: c ? [EQ[c.eq], c.uni ? 'на одну сторону' : '', c.wt === 'arm' ? 'вес на руку' : c.wt === 'leg' ? 'вес на ногу' : ''].filter(Boolean).join(' · ') : '',
    image: (illOf(name, c?.n) || '').split('/').pop(), youtube: youtubeUrl(name), cues: t?.cues || [], mistakes: t?.mistakes || [],
    heat: p ? Object.fromEntries(Object.entries(p.m).map(([k, v]) => [k, v / 100])) : {},
    roles: p ? musRoles(p.m).map(([title, list]) => ({title, names: list.map(([k]) => MNAME[k] || k).join(', ')})) : []};
}

// ── Кардио, спорт и шаги — записи те же, что на сайте (aup, adel, stp) ──
export function activity(data, {today}) {
  const P = data.profile || {}, kg = bodyWeightAt(data.body, today), w = activityWeek(P.acts || [], data.workouts || [], today, kg);
  const item = a => ({id: a.id, title: a.name || actOf(a.type).n, date: a.date,
    note: [dLong(a.date), fmt(Math.round((a.sec || a.min * 60) / 60)) + ' мин', a.km ? fmt(a.km) + ' км' : '', a.rpe ? 'RPE ' + a.rpe : ''].filter(Boolean).join(' · '),
    kcal: actKcal(a, kg), type: a.type, lvl: a.lvl || 'mid', rpe: a.rpe || 0, minutes: a.sec > 0 && a.sec % 60 ? mmss(a.sec) : String(a.sec > 0 ? a.sec / 60 : a.min || ''),
    km: a.km ? fmt(a.km) : '', comment: a.n || '', watchKcal: a.kcal ? String(a.kcal) : '', hr: a.hr ? String(a.hr) : ''});
  const steps = P.steps || {}, goal = stepGoal(P);
  return {count: w.week.length, minutes: w.minutes, kcal: kg || w.kcal ? w.kcal : null,
    week: w.week.map(item), older: w.all.filter(a => a.date < w.from).slice(0, 60).map(item),
    types: ACTS.map(t => ({id: t.k, name: t.n, hasDistance: !!t.dist, about: t.d, tip: t.t})), levels: LVL.map(([id, name]) => ({id, name})),
    steps: {goal, goals: [5000, 6000, 8000, 10000, 12000], today: steps[today] ?? null, kcal: stepKcal(steps[today] || 0, kg),
      days: Object.entries(steps).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 14).map(([date, n]) => ({date, label: dLong(date), n}))}};
}

export function saveAct(data, {now, ...fields}) {
  const old = (data.profile?.acts || []).find(a => a.id === fields.id);
  // блоки (интервалы, раунды) записываются на сайте: при правке здесь они остаются как были
  const built = buildAct({...fields, blocks: old?.blocks || [], pool: old?.pool, now: Number(now || Date.now())});
  if (built.err) throw new Error(built.err);
  return {...change(data, {t: 'aup', a: built.a}), id: built.a.id};
}
export const deleteAct = (data, {id}) => change(data, {t: 'adel', id});

export function saveSteps(data, {date, n}) {
  const text = String(n ?? '').trim();
  if (!/^\d+$/.test(text) || +text > 150000) throw new Error('Проверь число шагов');
  return change(data, {t: 'stp', date, n: +text, recorded: true});
}
export const removeSteps = (data, {date}) => change(data, {t: 'stp', date, n: 0});
export const setStepGoal = (data, {n}) => change(data, {t: 'prof', p: {stepGoal: +n}});

// ── Рецепты: подборка из базы и свои, как на сайте ──
const leftKcal = (data, today) => {
  const t = food(data, {date: today});
  return t.target ? t.target.kcal - t.totals.kcal : null;
};
const mealByHour = h => h < 11 ? 'breakfast' : h < 16 ? 'lunch' : h < 21 ? 'dinner' : 'snack';
const pickCard = r => ({id: r.id, name: r.n, time: r.t, kcal: r0(r.T.kcal), p: r0(r.T.p), difficulty: diff(r),
  image: r.img ? imageUrl(r.img) : ''});

export function recipes(data, {meal, hour = 12, query = '', tag = '', time = 0, no = [], fit = true, today}) {
  const left = leftKcal(data, today), at = meal || mealByHour(hour);
  const {list, all} = pickRecipes({meal: at, query, tag, time, no: new Set(no), fit, left});
  return {meal: at, left: left == null ? null : r0(left), list: list.map(pickCard), hidden: all - list.length,
    meals: MEALS.map(([id, name]) => ({id, name})), allergens: ALLERGENS.map(([id, name]) => ({id, name})),
    own: (data.profile?.recipes || []).map(r => {
      const t = recipeTotals(r);
      return {id: r.id, name: r.name, serv: r.serv || 1, yieldG: r.yieldG || 0, portion: t.portion, kcal: r0(t.k100 * t.portion / 100), k100: r0(t.k100),
        rows: (r.items || []).map(i => ({name: i.name, g: fmt(i.g), k100: i.k100 == null ? '' : fmt(i.k100),
          p100: i.nobju ? '' : fmt(i.p100 || 0), f100: i.nobju ? '' : fmt(i.f100 || 0), c100: i.nobju ? '' : fmt(i.c100 || 0)}))};
    })};
}

export function recipe(data, {id, scale = 1, today}) {
  const r = DB.find(x => x.id === id);
  if (!r) throw new Error('Рецепт не найден');
  const left = leftKcal(data, today), t = r.T, kcal = t.kcal * scale;
  return {...pickCard(r), g: r0(t.g * scale), kcal: r0(kcal), p: r0(t.p * scale), f: r0(t.f * scale), c: r0(t.c * scale),
    fit: left != null && left > 0 ? (kcal <= left ? `Помещается в остаток: после него останется ${kc(left - kcal)} ккал.` : `Больше остатка на ${kc(kcal - left)} ккал.`) : '',
    allergens: r.alg.map(x => ALG_NAME[x]).join(', '), unknown: r.unk.join(', '),
    ingredients: r.items.map(i => ({name: i.name, g: r0(i.g * scale)})), steps: r.s};
}

export function eatRecipe(data, {id, scale = 1, meal, date, now}) {
  const r = DB.find(x => x.id === id), own = (data.profile?.recipes || []).find(x => x.id === id);
  if (!r && !own) throw new Error('Рецепт не найден');
  const t = r ? r.T : recipeTotals(own);
  return addFood(data, {date, meal, name: r ? r.n : own.name, g: r ? Math.round(t.g * scale) : Math.round(t.portion * scale),
    k100: t.k100, p100: t.p100, f100: t.f100, c100: t.c100, now});
}

const setRecipes = (data, list) => change(data, {t: 'prof', p: {recipes: list}});
export function keepRecipe(data, {id, now}) {
  const r = DB.find(x => x.id === id), own = data.profile?.recipes || [];
  if (!r) throw new Error('Рецепт не найден');
  if (own.some(x => x.name === r.n)) throw new Error('Этот рецепт уже есть в «Моих рецептах»');
  return setRecipes(data, [...own, {id: 'r-' + stamp(now), name: r.n, serv: 1, yieldG: 0, items: r.items}]);
}
export const removeRecipe = (data, {id}) => setRecipes(data, (data.profile?.recipes || []).filter(x => x.id !== id));

/** rows — поля как ввёл человек; пустые Б, Ж, У значат «состав не указан» */
export function saveRecipe(data, {id, name, serv, yieldG, rows, now}) {
  const items = (rows || []).map(row => {
    const p = num(row.p100), f = num(row.f100), c = num(row.c100);
    return {name: String(row.name || '').trim(), g: num(row.g) || 0, k100: num(row.k100), p100: p || 0, f100: f || 0, c100: c || 0,
      ...(p == null && f == null && c == null ? {nobju: true} : {})};
  }).filter(x => x.name || x.g);
  const r = {name: String(name || '').trim(), serv: Math.max(0.5, Math.round((num(serv) || 1) * 2) / 2), yieldG: num(yieldG) || 0, items};
  const problem = recipeProblem(r);
  if (problem) throw new Error(problem.message);
  const own = data.profile?.recipes || [], next = {...r, id: id || 'r-' + stamp(now)};
  return setRecipes(data, own.some(x => x.id === next.id) ? own.map(x => (x.id === next.id ? next : x)) : [...own, next]);
}

// Фото прогресса лежат только в телефоне; из дневника нужны лишь замеры рядом с датами снимков
export function photoChanges(data, {from, to}) {
  return bodyChanges(data.body || [], from, to).map(({name, unit, change: v}) => ({name,
    text: `${v > 0 ? '+' : v < 0 ? '−' : ''}${fmt(Math.abs(Math.round(v * 10) / 10))} ${unit}`}));
}

// Дневник из аккаунта (строка public.diaries, открытая часть) плюс то, что записано в приложении и ещё не ушло туда
export function pull(data, {row, ops = []}) {
  const remote = Object.fromEntries(Object.entries(fromRow({data: row.data})).filter(([, v]) => v != null));
  const next = applyOps({...emptyData(), ...remote}, ops);
  if (data.local) next.local = data.local;
  return {data: next, workouts: live(next.workouts).length};
}

// Отправка в аккаунт: записи приложения ложатся поверх только что скачанной открытой части; личное (secret)
// и ключ приложение не читает и не меняет. Уходят только отдельные записи — замена дневника копией не уходит.
const SENDABLE = new Set(['up', 'del', 'fup', 'fdel', 'wat', 'bup', 'bdel', 'prof', 'program-complete', 'training-pref', 'mc', 'aup', 'adel', 'stp', 'sport-settings']);
export function push(data, {row, ops = []}) {
  if (!ops.length) return {send: null, blocked: false};
  if (ops.some(o => !SENDABLE.has(o.t))) return {send: null, blocked: true};
  return {send: toRow(pull(data, {row, ops}).data).data, blocked: false};
}

// Строка на основное упражнение; цифры — из ряда сопоставимости последней записи (CALCULATIONS.md, раздел 3)
export function progress(data) {
  return groups(live(data.workouts)).filter(g => !g.arch).map(g => {
    const rows = g.series[0]?.rows || [];
    const byDay = new Map();
    for (const r of rows) {
      const e1 = e1s(r.w, r.r), v = byDay.get(r.wid) || {date: r.date, e1: null, w: null, r: null};
      if (e1 != null) v.e1 = Math.max(v.e1 || 0, e1);
      if (r.w > 0) v.w = Math.max(v.w || 0, r.w);
      if (r.r > 0) v.r = Math.max(v.r || 0, r.r);
      byDay.set(r.wid, v);
    }
    const days = [...byDay.values()];
    const metric = days.filter(x => x.e1 != null).length >= 2 ? 'e1' : days.some(x => x.w != null) ? 'w' : 'r';
    const rp = repProgress(rows);
    const lastRow = g.rows.at(-1);
    return {key: g.key, name: g.ex, date: lastRow.date, count: new Set(g.rows.map(r => r.wid)).size,
      last: itemText(data.workouts.find(w => w.id === lastRow.wid)?.items?.[lastRow.ii] || lastRow),
      best: g.best ? fmt(Math.round(g.best * 10) / 10) : '', change: g.chg == null || !rp ? null : Math.round(g.chg),
      note: rows.length ? '' : g.rows.some(r => r.amb) ? 'Не указано число гантелей: уточни на сайте, чтобы видеть прогресс' : '',
      metric: metric === 'e1' ? '≈1ПМ, кг' : metric === 'w' ? 'Вес, кг' : 'Повторы',
      points: days.filter(x => x[metric] != null).map(x => ({date: x.date, value: Math.round(x[metric] * 10) / 10}))};
  }).sort((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name, 'ru'));
}

// «Прогресс» → «Общий»: периоды и счёт те же, что на сайте (overview-ui.js): неделя — календарная,
// месяц — 30 дней, три месяца — 92 дня до сегодня.
export function summary(data, {today: date, period}) {
  const W = live(data.workouts), acts = (data.profile?.acts || []).filter(a => a.date), week = period === 7;
  const end = week ? calendarWeek(date).to : date, length = week ? 7 : period === 91 ? 92 : 30;
  const S = periodStats(data.workouts, data.body || [], data.muscles || {}, {}, end, length);
  const records = W.filter(w => w.date >= S.from && w.date <= end).flatMap(w => prsOf(W, w).map(p => ({...p, date: w.date})))
    .sort((a, b) => b.date.localeCompare(a.date));
  const sum = todayWeek(data.workouts, data.profile || {}, 'all', S.from, end, records, workoutTon);
  const prevFrom = plus(S.from, -length), previous = S.prevWorkouts + acts.filter(a => a.date >= prevFrom && a.date < S.from).length;
  const step = week ? 1 : 7;
  const bars = Array.from({length: Math.ceil(length / step)}, (_, i) => {
    const day = plus(S.from, i * step);
    return {label: week ? `${WD[at(day).getUTCDay()].toLowerCase()} ${at(day).getUTCDate()}` : dShort(day), value: 0};
  });
  for (const w of W) if (w.date >= S.from && w.date <= end) bars[Math.floor((at(w.date) - at(S.from)) / 864e5 / step)].value += workoutTon(w);
  const year = yearActivity(W, acts, date, workoutTon), record = r => ({date: dShort(r.date), name: r.ex, text: prTxt(r)});
  return {
    range: week ? weekTitle(S.from) : `${dShort(S.from)} — ${dShort(end)}`,
    workouts: sum.recap.n, goal: week ? sum.goal || null : null, volume: sum.volume || '—', time: sum.time || '—', records: records.length,
    previous: previous ? `${week ? 'Прошлая неделя' : 'Прошлый период'}: ${count(previous, 'тренировка', 'тренировки', 'тренировок')}${S.prevTonnage ? `, ${fmtTon(S.prevTonnage)}` : ''}` : null,
    main: records[0] ? record(records[0]) : null,
    barsNote: week ? 'тоннаж по дням' : 'тоннаж по неделям', bars,
    list: records.slice(0, 6).map(record),
    goals: (data.profile?.goals || []).map(g => {
      const p = goalProgress(W, g);
      return {name: g.ex, target: `цель ${fmt(g.w)} кг × ${g.r || 1}`, pct: p.done ? 1 : p.pct || 0, done: p.done, estimate: p.by === 'e1'};
    }),
    year: {count: year.count, average: fmt(year.average), best: year.best, streak: streak([...W, ...acts], +data.profile?.wgoal || 3, date),
      cells: year.cells.map(c => ({x: c.column, y: c.row, level: c.on ? Math.round(c.level * 100) / 100 : 0, on: c.on}))},
  };
}

// «Профиль»: анкета только для чтения и итоги дневника — те же поля, что на сайте (profile-ui.js)
export function profile(data, {today: date}) {
  const P = data.profile || {}, W = live(data.workouts).map(w => w.date).sort();
  const B = (data.body || []).filter(m => m.w > 0).sort((a, b) => a.date.localeCompare(b.date));
  const dots = iso => (iso ? iso.split('-').reverse().join('.') : '');
  const measure = m => (m ? `${fmt(m.w)} кг · ${dots(m.date)}` : '');
  const age = P.by ? +date.slice(0, 4) - P.by : null, act = ACTIVITY.find(a => a[0] === +P.act);
  const rows = [
    ['Пол', P.sex === 'f' ? 'женский' : P.sex === 'm' ? 'мужской' : ''],
    ['Возраст', age ? count(age, 'год', 'года', 'лет') : ''],
    ['Рост', P.h ? `${fmt(P.h)} см` : ''],
    ['Последний замер веса', measure(B.at(-1))],
    ['Первый замер в дневнике', measure(B[0])],
    ['Цель', GOALS[P.goal] || ''],
    ['Опыт', EXP.find(e => e[0] === P.exp)?.[1] || ''],
    ['Как тренируюсь', MODES.find(e => e[0] === P.mode)?.[1] || ''],
    ['Активность', act ? `${act[1]}: ${act[2]}` : ''],
  ].filter(r => r[1]).map(([name, value]) => ({name, value}));
  return {
    since: W.length ? `${count(W.length, 'тренировка', 'тренировки', 'тренировок')} · с ${MONTHS[at(W[0]).getUTCMonth()]} ${W[0].slice(0, 4)}` : 'Тренировок пока нет',
    filled: P.onb ? `Анкета заполнена ${dots(P.onb)}` : null, rows,
    weekGoal: +P.wgoal || 3,
    stats: W.length ? [{name: 'Тренировок', value: String(W.length)}, {name: 'Первая', value: dots(W[0])}, {name: 'Последняя', value: dots(W.at(-1))}] : [],
    programs: (P.programs || []).map(p => ({name: p.name, value: p.status === 'done' ? 'завершена' : p.status === 'active' ? 'идёт' : 'на паузе'})),
  };
}
export const setWeekGoal = (data, {n}) => change(data, {t: 'prof', p: {wgoal: Math.max(1, Math.min(7, Math.round(n)))}});

// ── Анкета — те же поля и записи, что на сайте; имя и здоровье остаются только на сайте ──
export function profileForm(data) {
  const P = data.profile || {}, pairs = list => list.map(([id, name]) => ({id: String(id), name}));
  return {sex: P.sex || '', by: P.by ? String(P.by) : '', h: P.h ? fmt(P.h) : '', goal: P.goal || 'keep', act: String(P.act || 1.375),
    exp: P.exp || '', mode: P.mode || 'self', wgoal: +P.wgoal || 3, sports: mySports(P).map(s => s.id),
    goals: pairs(Object.entries(GOALS)), acts: ACTIVITY.map(([v, n, d]) => ({id: String(v), name: `${n}: ${d}`})),
    exps: pairs(EXP), modes: pairs(MODES), kinds: SPORTS_PICK.filter(s => s.id !== 'multi').map(s => ({id: s.id, name: s.n}))};
}

export function saveProfile(data, {sex, by, h, goal, act, exp, mode, wgoal, sports = [], today}) {
  const year = num(by), height = num(h);
  const issue = profileIssue({by: year || null, h: height || null}, +today.slice(0, 4));
  if (issue) throw new Error(issue.message);
  if (!sports.length) throw new Error('Выбери хотя бы один вид');
  const initial = data.profile || {};
  return change(data, ...profileOps({initial, saved: initial.onb, today, sex, by: year, h: height, goal, act, exp, mode, wgoal, sports}).ops);
}

// ── «Гид» — тексты и поиск те же, что на сайте (пока только по-русски) ──
const GUIDE_ORDER = ['use', 'progress', 'recovery', 'faq'];
const card = n => ({n, title: GUIDE.texts[n].title, sub: GUIDE.texts[n].sub});
export function guide(data, {q = ''}) {
  return {sections: GUIDE_ORDER.map(key => ({key, name: GUIDE.cats[key], desc: GUIDE.catDesc[key] || '', items: GUIDE.order[key].map(card)})),
    results: q.trim() ? guideSearch(GUIDE, q).map(h => ({n: h.n, title: GUIDE.texts[h.n].title, sub: h.sentence.replace(/\*\*/g, '')})) : []};
}
export function guideArticle(data, {n}) {
  const x = GUIDE.texts[n];
  if (!x) throw new Error('Материал не найден');
  const list = v => (Array.isArray(v) ? v : []);
  return {n: x.n, title: x.title, sub: x.sub, rubric: GUIDE.cats[x.cat], alt: x.alt || '', short: x.short || '', doctor: x.doctor || '',
    figure: x.alt && x.cat !== 'faq' ? String(x.n) : '', related: list(x.related).filter(m => GUIDE.texts[m]).map(card),
    blocks: x.blocks.map(b => ({kind: b.t, text: typeof b.v === 'string' ? b.v : '',
      items: b.t === 'ol' || b.t === 'ul' ? b.v : [],
      pairs: b.t === 'cards' ? b.v.map(([title, rest]) => ({title, rest})) : b.t === 'faq' ? [{title: b.q, rest: b.a}] : [],
      head: b.head || [], rows: b.rows || []}))};
}

// Копия дневника с сайта. Замена целиком — как «Загрузить копию» на сайте (restore).
export function importBackup(data, {text}) {
  const raw = JSON.parse(text);
  const {op, local} = readBackup(raw, data.workouts);
  const next = applyOps({...emptyData()}, [op]);
  if (Object.keys(local).length) next.local = local;
  return {data: next, ops: [op], workouts: next.workouts.length, programs: (next.profile?.programs || []).length};
}
export const exportBackup = data => ({text: JSON.stringify(Object.fromEntries([['v', 2], ...KEYS.filter(k => data[k] != null).map(k => [k, data[k]])]))});
export const demo = (data, {today: date}) => ({data: {v: 2, ...demoData('ru', new Date(date + 'T12:00:00'))}});
export const empty = () => ({data: emptyData()});


// ── Питание: те же записи food и формулы нормы, что на сайте (nutrition.js, nutrition-context.js) ──
const r0 = v => Math.round(v);
const r1 = v => Math.round(v * 10) / 10;
const stamp = now => Number(now || Date.now()).toString(36);

export function food(data, {date}) {
  const F = data.food || [], t = dayTotals(F, date);
  const ctx = createNutritionContext({getBody: () => data.body || [], getProfile: () => data.profile || {}, today: () => date});
  const pl = ctx.nutPlan(), from = weekStart(date);
  const weight = num(data.profile?.w) || lastWeight(data, date), trained = live(data.workouts).some(w => w.date === date);
  return {
    date, title: dLong(date),
    goal: pl.formula ? GOALS[data.profile?.goal] || null : null,
    calc: pl.formula ? calcNote(pl, +data.profile?.act || 1.375) : null,
    waterNorm: waterNorm(weight, trained),
    week: Array.from({length: 7}, (_, i) => {
      const day = plus(from, i);
      return {date: day, wd: WD[at(day).getUTCDay()].toLowerCase(), n: at(day).getUTCDate()};
    }),
    totals: {kcal: r0(t.kcal), p: r0(t.p), f: r0(t.f), c: r0(t.c), count: t.n, unknown: t.u},
    target: pl.formula ? {kcal: r0(pl.target), p: r0(pl.protein), f: r0(pl.fat), c: r0(pl.carbs)} : null,
    water: (data.water || {})[date] || 0,
    meals: MEALS.map(([key, title]) => {
      const items = F.filter(e => e.date === date && (e.meal || 'snack') === key).map(e => {
        const x = entryTotals(e);
        return {id: e.id, name: e.name || 'Без названия', kcal: r0(x.kcal),
          text: [e.g > 0 ? `${fmt(e.g)} г` : null, x.u ? 'БЖУ нет данных' : `Б ${fmt(r1(x.p))} · Ж ${fmt(r1(x.f))} · У ${fmt(r1(x.c))}`].filter(Boolean).join(' · ')};
      });
      return {key, title, kcal: r0(items.reduce((n, i) => n + i.kcal, 0)), items};
    }),
  };
}

// «Расчёт: …» под нормой — те же слагаемые, что на сайте (food-ui.js)
const kc = v => r0(v).toLocaleString('ru-RU');
function calcNote(pl, act) {
  const terms = [`Основной обмен ${kc(pl.bmr)} × ${fmt(act)}`];
  if (pl.delta) terms.push(`с учётом цели ${pl.delta < 0 ? '−' : '+'}${kc(Math.abs(pl.delta))} ккал`);
  return `Расчёт: ${FORMULAS[pl.formula]}. ${terms.join(', ')}.`;
}

// Подсказки продуктов: сначала то, что человек уже записывал, потом встроенная база
export function foodSearch(data, {q}) {
  const query = String(q || '').trim().toLowerCase();
  const mine = [...(data.food || [])].reverse().filter(e => e.k100 != null)
    .map(e => ({name: e.name, k100: e.k100, p100: e.p100 ?? null, f100: e.f100 ?? null, c100: e.c100 ?? null, g: e.g || null}));
  const base = FOODS.map(([name, k100, p100, f100, c100]) => ({name, k100, p100, f100, c100, g: null}));
  // свои рецепты ищутся вместе с продуктами, как на сайте
  const own = (data.profile?.recipes || []).map(r => { const t = recipeTotals(r); return {name: r.name, k100: t.k100, p100: t.p100, f100: t.f100, c100: t.c100, g: t.portion || null}; });
  const seen = new Set(), out = [];
  for (const f of [...mine, ...own, ...base]) {
    const key = f.name.toLowerCase();
    if (seen.has(key) || (query && !key.includes(query))) continue;
    seen.add(key); out.push(f);
    if (out.length >= 30) break;
  }
  return out;
}

export function addFood(data, {date, meal, name, g, k100, p100, f100, c100, now}) {
  const grams = Number(g);
  if (!String(name || '').trim()) throw new Error('Нужно название продукта');
  if (!(grams > 0)) throw new Error('Нужен вес порции в граммах');
  if (!(Number(k100) >= 0)) throw new Error('Нужны калории на 100 г');
  const e = {id: `f-${date}-${stamp(now)}`, date, meal: MEALS.some(([k]) => k === meal) ? meal : 'snack', name: String(name).trim(), g: grams,
    k100: Number(k100), p100: p100 == null ? null : Number(p100), f100: f100 == null ? null : Number(f100), c100: c100 == null ? null : Number(c100)};
  return {...change(data, {t: 'fup', e}), id: e.id};
}
export const removeFood = (data, {id}) => change(data, {t: 'fdel', id});
export function setWater(data, {date, ml}) {
  return change(data, {t: 'wat', date, ml: Math.max(0, Math.round(Number(ml) || 0))});
}

// ── Замеры: записи body, как в разделе «Замеры» сайта (body-ui.js) ──
const BODY_FIELDS = [['w', 'Вес', 'кг'], ['waist', 'Талия', 'см'], ['hips', 'Бёдра', 'см'], ['thigh', 'Бедро', 'см']];

export function body(data, {today: date}) {
  const L = [...(data.body || [])].sort((a, b) => b.date.localeCompare(a.date) || String(b.id).localeCompare(String(a.id)));
  const from = new Date(date + 'T12:00:00Z'); from.setUTCDate(from.getUTCDate() - 30);
  const ch = weightChange(data.body || [], from.toISOString().slice(0, 10), date);
  return {
    change: ch ? {kg: r1(ch.kg), from: dShort(ch.from.date), to: dShort(ch.to.date)} : null,
    weights: L.filter(m => m.w > 0).slice(0, 60).reverse().map(m => ({date: m.date, value: m.w})),
    rows: L.map(m => ({id: m.id, date: m.date, title: dLong(m.date),
      text: BODY_FIELDS.filter(([k]) => m[k] != null && m[k] !== '').map(([k, n, u]) => `${n} ${fmt(m[k])} ${u}`).join(' · ') || 'без замеров'})),
  };
}

export function addBody(data, {date, w, waist, hips, thigh, now}) {
  const m = {id: `m-${date}-${stamp(now)}`, date};
  const vals = {w, waist, hips, thigh};
  for (const [k] of BODY_FIELDS) { const n = num(vals[k]); m[k] = n != null && n > 0 ? n : null; }
  if (BODY_FIELDS.every(([k]) => m[k] == null)) throw new Error('Нужен хотя бы один замер');
  return {...change(data, {t: 'bup', m}), id: m.id};
}
export const removeBody = (data, {id}) => change(data, {t: 'bdel', id});

// Адрес и открытые ключи входа — из того же файла, что читает сайт
const config = () => ({url: SUPABASE.url, key: SUPABASE.key, sitekey: TURNSTILE_SITEKEY});

const API = {pull, push, config, today, start, addExercise, replace, condition, variants, regym, exerciseNames, finish, journal, editor, saveWorkout, programs, programDraft, saveProgram, programAction, setup, preset, setRest, saveMachine, shapes, muscles, muscle, library, exerciseCard, guide, guideArticle, profileForm, saveProfile, photoChanges, recipes, recipe, eatRecipe, keepRecipe, removeRecipe, saveRecipe, activity, saveAct, deleteAct, saveSteps, removeSteps, setStepGoal, remove, progress, importBackup, exportBackup, demo, empty,
  food, foodSearch, addFood, removeFood, setWater, body, addBody, removeBody, summary, profile, setWeekGoal};
// Единая точка входа для JavaScriptCore: имя метода, дневник и аргументы — строки, ответ — строка.
export function call(method, dataJson, argsJson) {
  const data = {...emptyData(), ...(dataJson ? JSON.parse(dataJson) : {})};
  return JSON.stringify(API[method](data, argsJson ? JSON.parse(argsJson) : {}));
}
