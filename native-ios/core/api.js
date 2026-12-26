// Мост к расчётам сайта для приложения iPhone. Интерфейс там свой (SwiftUI), а формулы — те же самые модули:
// второй реализации расчётов нет (AGENTS.md). Все входы и выходы — строки JSON, DOM и сети здесь нет.
import {applyOps, live, groups, repProgress, e1s, extW, tonOf, workoutFacts, fmt, dShort, dLong, isHold, secT, wtOf, prsOf, prTxt, plural} from '../../assets/js/core.js';
import {fromRow} from '../../assets/js/account/diary-split.js';
import {todayWeek} from '../../assets/js/today-summary.js';
import {weekStart, fmtTon} from '../../assets/js/muscles.js';
import {nextSlot, planAt, planWorkout, progressOf, slotKey, doneSet, slots, programResults} from '../../assets/js/program.js';
import {liveItems} from '../../assets/js/live-core.js';
import {sameExerciseName} from '../../assets/js/exercises.js';
import {CATALOG} from '../../assets/js/catalog.js';
import {newWorkoutItem} from '../../assets/js/workout-patch.js';
import {readBackup} from '../../assets/js/backup-restore.js';
import {demoData} from '../../assets/js/demo.js';
import {FOODS, MEALS, dayTotals, entryTotals, weightChange, waterNorm} from '../../assets/js/nutrition.js';
import {createNutritionContext} from '../../assets/js/v2/nutrition-context.js';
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
  const week = todayWeek(data.workouts, data.profile || {}, 'all', from, date, records, tonOf);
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
function entry(fields, {planS, planR, planRaw, sets, weight, hint, previous, notes}) {
  const {s, r, w, ...keep} = fields;
  void s; void r; void w;
  const wt = fields.wt || wtOf({ex: fields.ex, w: fields.w});
  const prevFacts = previous ? workoutFacts(previous).filter(f => !f.wu && f.k !== 'w') : [];
  const count = Math.max(1, Math.min(12, Math.round(sets?.length || planS || previous?.s || 3)));
  return {
    ex: fields.ex, hold: isHold(fields.ex), weightHead: WT_HEAD[wt] || WT_HEAD.total,
    plan: planRaw || '', previous: hint, note: notes || '',
    fields: JSON.stringify({...keep, wt}),
    sets: Array.from({length: count}, (_, k) => {
      const plan = sets?.[k], prev = prevFacts[k] || prevFacts.at(-1);
      const planW = plan?.w ?? weight;
      return {w: planW > 0 ? fmt(planW) : '', r: String(plan?.r || planR || ''), done: false,
        hintW: fields.w > 0 ? fmt(fields.w) : prev?.w > 0 ? fmt(prev.w) : '', hintR: String(prev?.r || '')};
    }),
  };
}

export function start(data, {w, d, today: date, now}) {
  const W = live(data.workouts), gym = lastGym(W) || 'Зал';
  const gyms = [...new Set(W.map(x => x.gym).filter(Boolean))];
  const base = {id: 'w-' + date + '-lv-' + now.toString(36), date, started: now, gym, gyms};
  const p = activeProgram(data);
  if (!p || w == null) return {...base, title: 'Тренировка', prog: null, exercises: []};
  const day = p.days[d];
  const items = planWorkout(p, {w, d}, W, lastGym(W), {today: date});
  return {...base, title: `Неделя ${w} · ${dayName(p, d)}`, prog: {id: p.id, w, d}, exercises: items.map(({plan, prev, advice, guide, n, ...it}, i) => {
    void plan; void advice; void guide;
    const pl = planAt(day.items[i], w), assigned = day.items[i].w > 0;
    return entry(it, {planS: pl.s, planR: pl.r || it.r, planRaw: pl.raw || `${pl.s}×${pl.r}`, sets: pl.sets,
      weight: assigned ? it.w : null, hint: hintText({prev}), previous: prev, notes: n});
  })};
}

export function addExercise(data, {name}) {
  const W = live(data.workouts);
  const last = [...W].sort((a, b) => a.date.localeCompare(b.date)).flatMap(x => (x.items || []).map(i => ({...i, date: x.date})))
    .filter(i => !i.wu && sameExerciseName(i.ex, name)).at(-1);
  const cat = CATALOG.find(c => sameExerciseName(c.name, name));
  const carried = {};
  if (last) for (const k of ['nd', 'sd', 'sp', 'st', 'rom', 'grip', 'band', 'mc', 'fid', 'vid', 'm', 'l', 'v']) if (last[k] != null && last[k] !== '') carried[k] = last[k];
  const wt = last ? wtOf(last) : cat?.wt || 'total';
  // как на сайте (D03): новая запись с гантелями — по умолчанию две
  if (!last && wt === 'arm') carried.nd = 2;
  return entry({ex: name, wt, ...carried, w: last?.w}, {sets: null, planS: last?.s, planR: last?.r, hint: hintText({prev: last}), previous: last});
}

export function exerciseNames(data) {
  const mine = live(data.workouts).flatMap(w => (w.items || []).map(i => i.ex)).filter(Boolean);
  return [...new Set([...mine, ...CATALOG.map(c => c.name)])];
}

const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; };

export function finish(data, {session, minutes}) {
  const list = session.exercises.map(e => ({...JSON.parse(e.fields), ex: e.ex,
    sets: e.sets.map(s => ({done: s.done, w: num(s.w === '' ? s.hintW : s.w), r: num(s.r === '' ? s.hintR : s.r), k: 'n'}))}));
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

// Дневник из аккаунта (строка public.diaries, открытая часть) плюс то, что записано в приложении и ещё не ушло туда
export function pull(data, {row, ops = []}) {
  const remote = Object.fromEntries(Object.entries(fromRow({data: row.data})).filter(([, v]) => v != null));
  const next = applyOps({...emptyData(), ...remote}, ops);
  if (data.local) next.local = data.local;
  return {data: next, workouts: live(next.workouts).length};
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
  const pl = ctx.nutPlan();
  return {
    date, title: dLong(date),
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

// Подсказки продуктов: сначала то, что человек уже записывал, потом встроенная база
export function foodSearch(data, {q}) {
  const query = String(q || '').trim().toLowerCase();
  const mine = [...(data.food || [])].reverse().filter(e => e.k100 != null)
    .map(e => ({name: e.name, k100: e.k100, p100: e.p100 ?? null, f100: e.f100 ?? null, c100: e.c100 ?? null, g: e.g || null}));
  const base = FOODS.map(([name, k100, p100, f100, c100]) => ({name, k100, p100, f100, c100, g: null}));
  const seen = new Set(), out = [];
  for (const f of [...mine, ...base]) {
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

const API = {pull, config, today, start, addExercise, exerciseNames, finish, journal, remove, progress, importBackup, exportBackup, demo, empty,
  food, foodSearch, addFood, removeFood, setWater, body, addBody, removeBody};
// Единая точка входа для JavaScriptCore: имя метода, дневник и аргументы — строки, ответ — строка.
export function call(method, dataJson, argsJson) {
  const data = {...emptyData(), ...(dataJson ? JSON.parse(dataJson) : {})};
  return JSON.stringify(API[method](data, argsJson ? JSON.parse(argsJson) : {}));
}
