// Мост к расчётам сайта для приложения iPhone. Интерфейс там свой (SwiftUI), а формулы — те же самые модули:
// второй реализации расчётов нет (AGENTS.md). Все входы и выходы — строки JSON, DOM и сети здесь нет.
import {applyOps, live, groups, repProgress, e1s, extW, tonOf, workoutFacts, fmt, dShort, dLong, isHold, secT, wtOf} from '../../assets/js/core.js';
import {nextSlot, planAt, planWorkout, progressOf, slotKey, doneSet, slots, programResults} from '../../assets/js/program.js';
import {liveItems} from '../../assets/js/live-core.js';
import {sameExerciseName} from '../../assets/js/exercises.js';
import {CATALOG} from '../../assets/js/catalog.js';
import {newWorkoutItem} from '../../assets/js/workout-patch.js';
import {readBackup} from '../../assets/js/backup-restore.js';
import {demoData} from '../../assets/js/demo.js';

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
  if (!it.sets?.length) return `${it.s || 1}×${isHold(it.ex) ? secT(it.r) : it.r}${it.w > 0 ? ` · ${fmt(it.w)} кг` : ''}`;
  return facts.map(f => setText(it.ex, f)).join(', ');
}
const tonnage = items => items.reduce((n, i) => n + (tonOf(i) || 0), 0);

export function today(data, {today: date}) {
  const W = live(data.workouts), p = activeProgram(data), next = p && nextSlot(p), done = p && doneSet(p);
  const last = [...W].sort((a, b) => a.date.localeCompare(b.date)).at(-1);
  return {
    date: dLong(date),
    program: p ? {
      id: p.id, name: p.name, progress: progressOf(p),
      next: next ? {w: next.w, d: next.d, title: `Неделя ${next.w} · ${dayName(p, next.d)}`, exercises: p.days[next.d].items.map(it => ({name: it.ex || it.src, plan: planAt(it, next.w).raw || ''}))} : null,
      slots: slots(p).map(s => ({w: s.w, d: s.d, title: `Неделя ${s.w} · ${dayName(p, s.d)}`, done: done.has(slotKey(s.w, s.d))})),
    } : null,
    last: last ? journalRow(last) : null,
  };
}

function hintText(it) {
  if (!it.prev) return '';
  const facts = workoutFacts(it.prev).filter(f => !f.wu && f.k !== 'w');
  const list = it.prev.sets?.length ? facts.map(f => setText(it.prev.ex, f)).join(', ') : itemText(it.prev);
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
  return {data: applyOps(data, ops), workout: journalRow(workout)};
}

function journalRow(w) {
  const t = tonnage(w.items || []);
  return {id: w.id, date: w.date, title: dLong(w.date), gym: w.gym || '', minutes: w.dur || (w.sec ? Math.round(w.sec / 60) : null),
    tonnage: Math.round(t), items: (w.items || []).map((i, k) => ({key: `${w.id}:${k}`, ex: i.ex, text: itemText(i)}))};
}

export function journal(data) {
  return [...live(data.workouts)].sort((a, b) => b.date.localeCompare(a.date) || String(b.id).localeCompare(String(a.id))).map(journalRow);
}

export const remove = (data, {id}) => ({data: applyOps(data, [{t: 'del', id}])});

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
  return {data: next, workouts: next.workouts.length, programs: (next.profile?.programs || []).length};
}
export const exportBackup = data => ({text: JSON.stringify(Object.fromEntries([['v', 2], ...KEYS.filter(k => data[k] != null).map(k => [k, data[k]])]))});
export const demo = (data, {today: date}) => ({data: {v: 2, ...demoData('ru', new Date(date + 'T12:00:00'))}});
export const empty = () => ({data: emptyData()});

const API = {today, start, addExercise, exerciseNames, finish, journal, remove, progress, importBackup, exportBackup, demo, empty};
// Единая точка входа для JavaScriptCore: имя метода, дневник и аргументы — строки, ответ — строка.
export function call(method, dataJson, argsJson) {
  const data = {...emptyData(), ...(dataJson ? JSON.parse(dataJson) : {})};
  return JSON.stringify(API[method](data, argsJson ? JSON.parse(argsJson) : {}));
}
