// Обзор: что делать сегодня (давность нагрузки, прогрессия), итоги недели и месяца, серии, перекосы.
import {extW, workoutTon, e1, e1Rec, e1s, prsOf, repProgress, ndAmb, asExt, workoutFacts, workSets} from './core.js';
import {resolve, compKey, condText, isAssistW} from './exercises.js';
import {MUSCLES, profileOf, muscleTonnage, weekStart} from './muscles.js';
import {inDates} from './date-window.js';

const canSuggest = r => r.w > 0 && r.r > 0 && !r.wu && !r.asW && !r.amb && !isAssistW(r) && !ndAmb(r);
const DAY = 864e5;
export const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

// Когда мышца последний раз получала заметную нагрузку (доля в упражнении ≥ 20 %)
export function lastLoaded(W, overrides = {}) {
  const last = {};
  for (const w of W) for (const it of w.items || []) {
    const p = profileOf(it.ex, overrides);
    if (!p || !workoutFacts(it).some(r=>!r.wu&&r.r>0)) continue;
    for (const [k, pct] of Object.entries(p.m)) if (pct >= 20 && (!last[k] || w.date > last[k])) last[k] = w.date;
  }
  return last;
}

// Наличие упражнения не равно тоннажу: без отягощения и без замера массы нагрузка всё равно была.
export function muscleCoverage(W, overrides, from, to) {
  const worked = new Set();
  for (const w of W) {
    if (w.arch || w.date < from || w.date > to) continue;
    for (const it of w.items||[]) {
      if (!workoutFacts(it).some(r=>!r.wu&&r.r>0)) continue;
      const p=profileOf(it.ex,overrides);
      if (p) for (const [k,v] of Object.entries(p.m)) if (v>0) worked.add(k);
    }
  }
  return worked;
}
// Мышцы по давности: [{k, days|null}] — сначала самые «забытые»; never — ни разу
export function staleMuscles(W, overrides, today) {
  const last = lastLoaded(W.filter(w => !w.arch), overrides);   // A1-D05
  return MUSCLES.map(([k]) => ({k, last: last[k] || null, days: last[k] ? daysBetween(last[k], today) : null}))
    .sort((a, b) => (b.days ?? 1e9) - (a.days ?? 1e9));
}

// Подсказка прогрессии по двум последним подходам упражнения (двойная прогрессия):
// если в последних двух тренировках с тем же весом сделан верх диапазона (≥12 повторов) — добавить вес;
// если повторов меньше — добавить повтор.
export function progression(rows) {
  const L = rows.filter(canSuggest).sort((a, b) => (a.date < b.date ? -1 : 1));
  if (L.length < 2) return null;
  const a = L[L.length - 2], b = L[L.length - 1];
  if (b.w !== a.w) return null; // вес только что меняли — закрепить
  if (b.r >= 12 && a.r >= 12) {
    const step = b.w < 10 ? 1 : b.w < 40 ? 2.5 : 5;
    return {kind: 'weight', w: b.w + step, r: Math.max(8, b.r - 4), why: `2 раза подряд ${b.s}×${b.r} с ${b.w} кг`};
  }
  return {kind: 'reps', w: b.w, r: b.r + 1, why: `закрепи ${b.w} кг и добавь повтор`};
}

// Подсказка веса под нужное число повторов (обычно — из программы).
// 1) Лучший подход, где сделано не меньше r повторов (за последние 90 дней, иначе за всё время):
//    его вес и предлагаем, а если в последний раз с этим весом повторов было на 2+ больше — на шаг больше.
// 2) Таких подходов нет — пересчёт через расчётный 1ПМ (подходы до 10 повторов), с округлением вниз до шага.
// why — откуда взялась цифра, src — подход, от которого считали.
export function loadFor(rows, r, step = 2.5, today = null) {
  const L = rows.filter(canSuggest).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  if (!L.length || !(r > 0)) return null;
  const last = L[L.length - 1].date, ref = today || last, recent = L.filter(x => daysBetween(x.date, ref) <= 90);
  const pool = recent.length ? recent : L, st = step > 0 ? step : 2.5, down = w => Math.floor(w / st + 1e-9) * st;
  const can = pool.filter(x => x.r >= r);
  if (can.length) {
    const best = can.reduce((m, x) => (x.w > m.w || (x.w === m.w && x.date >= m.date) ? x : m), can[0]);
    const lastAt = L.filter(x => x.date === last && x.w >= best.w);
    const easy = lastAt.length && lastAt.every(x => x.r >= r + 2);
    const w = easy ? +(best.w + st).toFixed(3) : best.w;
    return {w, r, src: {w: best.w, r: best.r, date: best.date}, kind: easy ? 'up' : 'best'};
  }
  const base = pool.filter(x => e1s(x.w, x.r) != null);
  if (!base.length) return null;
  const top = base.reduce((m, x) => (e1(x.w, x.r) > e1(m.w, m.r) ? x : m), base[0]);
  const w = down(e1(top.w, top.r) * (37 - Math.min(r, 36)) / 36);
  return w > 0 ? {w, r, src: {w: top.w, r: top.r, date: top.date}, kind: 'e1', e1: e1(top.w, top.r)} : null;
}

// Предложение на сегодня: последняя тренировка, которая сильнее всего грузит давно забытые мышцы
export function suggestWorkout(W, overrides, today) {
  const stale = staleMuscles(W, overrides, today).filter(x => x.days == null || x.days >= 4).slice(0, 5).map(x => x.k);
  if (!stale.length || !W.length) return null;
  let best = null;
  for (const w of [...W].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 30)) {
    const t = muscleTonnage([w], [], overrides).per;
    const score = stale.reduce((s, k) => s + (t[k] || 0), 0) / (Object.values(t).reduce((s, v) => s + v, 0) || 1);
    if (score > .25 && (!best || score > best.score + .05)) best = {w, score};
  }
  return best ? {workout: best.w, muscles: stale} : {workout: null, muscles: stale};
}

// Серия: сколько недель подряд (до текущей, плюс текущая, если цель уже выполнена) тренировок ≥ goal
export function streak(W, goal, today) {
  if (!goal) return 0;
  const byWeek = {};
  for (const w of W) { const k = weekStart(w.date); byWeek[k] = (byWeek[k] || 0) + 1; }
  let wk = weekStart(today), n = 0;
  if ((byWeek[wk] || 0) >= goal) n++;
  for (;;) { wk = addDays(wk, -7); if ((byWeek[wk] || 0) >= goal) n++; else break; }
  return n;
}

// Регулярность за год: 52 недели × 7 дней до сегодняшнего, яркость дня — тоннаж (другие виды — по минутам).
// Один расчёт для «Прогресса» на сайте и в приложении iPhone.
export function yearActivity(W, acts, today, wTon) {
  const weeks = 52, start = addDays(weekStart(today), -7 * (weeks - 1)), load = {}, kg = {};
  for (const w of W) if (!w.arch && w.date >= start && w.date <= today) { kg[w.date] = (kg[w.date] || 0) + wTon(w); load[w.date] = kg[w.date] + 1; }
  for (const a of acts) if (a.date >= start && a.date <= today) load[a.date] = (load[a.date] || 0) + Math.round((a.sec || a.min * 60 || 1800) / 60 * 40) + 1;
  const max = Math.max(1, ...Object.values(load)), perWeek = [], cells = [];
  for (let c = 0; c < weeks; c++) {
    let n = 0;
    for (let r = 0; r < 7; r++) {
      const date = addDays(start, c * 7 + r);
      if (date > today) continue;
      const v = load[date] || 0;
      if (v) n++;
      cells.push({column: c, row: r, date, on: !!v, level: v / max, kg: kg[date] || 0});
    }
    perWeek.push(n);
  }
  const first = perWeek.findIndex(n => n > 0), active = first < 0 ? 0 : weeks - first, count = perWeek.reduce((a, b) => a + b, 0);
  return {weeks, cells, count, best: Math.max(0, ...perWeek), average: active ? Math.round(count / active * 10) / 10 : 0};
}

// Тот же набор используется в счётчике и в списке уточнений.
export const uncertainDumbbellRows = (W, from, to) => W.filter(w=>w.date>=from&&w.date<=to)
  .flatMap(w=>(w.items||[]).flatMap((item,ii)=>!item.wu&&ndAmb(item)?[{wid:w.id,ii,date:w.date,item}]:[]));
// Итоги периода длиной len дней, заканчивающегося today, и сравнение с предыдущим таким же периодом
// Календарная неделя пн–вс, в которую входит день (решение владелицы 22.12.2026).
export const calendarWeek = today => {
  const from = addDays(today, -((new Date(today + 'T00:00:00Z').getUTCDay() + 6) % 7));
  return {from, to: addDays(from, 6)};
};
export function periodStats(W, B, overrides, machines, today, len) {
  const from = addDays(today, -(len - 1)), pFrom = addDays(from, -len), pTo = addDays(from, -1);
  // A1-D05: архивные тренировки (arch) в статистику не входят (DATA_MODEL.md)
  const inP = (w, a, b) => !w.arch && w.date >= a && w.date <= b;
  // P-4: окно по дате — двоичным поиском, а не перебором всего дневника
  const cur = inDates(W, from, today).filter(w => inP(w, from, today)), prev = inDates(W, pFrom, pTo).filter(w => inP(w, pFrom, pTo));
  const t = muscleTonnage(W, B, overrides, from, today, machines);
  const prs = cur.flatMap(w => prsOf(W, w).map(p => ({...p, date: w.date})));
  const covered=muscleCoverage(cur,overrides,from,today);
  const missed = MUSCLES.filter(([k]) => !covered.has(k)).map(([k]) => k);
  return {from, to: today, workouts: cur.length, prevWorkouts: prev.length, tonnage: cur.reduce((a, w) => a + workoutTon(w), 0), prevTonnage: prev.reduce((a, w) => a + workoutTon(w), 0),
    // R16: записи с неизвестным числом гантелей в тоннаж не входят — сколько их, показывается рядом с тоннажем
    tonUnsure: uncertainDumbbellRows(cur, from, today).length,
    prs, missed, per: t.per};
}

// Перекосы за период: тяни/толкай и квадрицепс/бицепс бедра (по тоннажу), с советом
export function imbalance(per) {
  const push = (per.chest || 0) + (per.frontdelt || 0) + (per.triceps || 0);
  const pull = (per.lats || 0) + (per.midback || 0) + (per.reardelt || 0) + (per.biceps || 0);
  const q = per.quads || 0, h = per.hams || 0, res = [];
  const x = (a, b) => (a / Math.max(b, 1)).toFixed(1).replace('.', ',').replace(/,0$/, '');
  if (push + pull >= 500) {
    if (pull > push * 1.6) res.push(`Тяги нагружены в ${x(pull, push)} раза больше жимов — добавь жимы: грудь, плечи, трицепс`);
    else if (push > pull * 1.6) res.push(`Жимы нагружены в ${x(push, pull)} раза больше тяг — добавь тяги: спина, задняя дельта`);
  }
  if (q + h >= 500) {
    if (q > h * 2) res.push(`Квадрицепс нагружен в ${x(q, h)} раза больше бицепса бедра — добавь румынскую тягу или сгибания голени`);
    else if (h > q * 2) res.push(`Бицепс бедра нагружен в ${x(h, q)} раза больше квадрицепса — добавь приседания или жим ногами`);
  }
  return res;
}

// Факт — вес и повторы в одном подходе. Процент — только оценка.
export function goalProgress(W, g) {
  const reps = g.r || 1, target = e1s(g.w, reps), goal = resolve(g);
  let best = 0, weight = 0;
  for (const w of W) for (const i of w.items || []) {
    if (w.arch || i.wu || !i.ex || (g.gym && g.gym !== w.gym)) continue;
    const alias = i.ex !== g.ex;
    for (const set of i.sets?.length ? i.sets : [i]) {
      if (set.wu || set.k === 'w') continue;
      const row = set === i ? i : {...i, ...set};
      if (!(row.w > 0) || ndAmb(row) || isAssistW(row)) continue;
      const v = resolve(row);
      if (goal.fid !== v.fid || goal.vid !== v.vid || (g.mc && g.mc !== row.mc)) continue;
      // Different labels must resolve to the same known, specific variant. An
      // unclassified name/variant is not permission to count the whole family.
      if (alias && (!goal.known || !v.known || goal.vid === 'any')) continue;
      if (['st','sp','grip','rom','band'].some(k => (alias || goal.p[k] != null) && goal.p[k] !== v.p[k])) continue;
      if (goal.p.nd != null && goal.p.nd !== v.p.nd) continue;
      if (row.r >= reps) weight = Math.max(weight, extW(row));
      best = Math.max(best, e1Rec(row) || 0);
    }
  }
  const done = g.w > 0 && weight >= g.w, by = target && best ? 'e1' : weight ? 'weight' : null;
  const pct = by === 'e1' ? best / target : by === 'weight' ? weight / g.w : null;
  return {best: best || null, target, pct: pct == null ? null : Math.min(1, pct), by, done};
}

// Сводка за период (раз в N недель): тренировки, тоннаж к прошлому периоду, рост силы
// по упражнениям (первая тренировка периода → последняя), рекорды, вес
export function digest(W, B, overrides, machines, from, to) {
  const len = Math.round((Date.parse(to) - Date.parse(from)) / 864e5) + 1;
  const st = periodStats(W, B, overrides, machines, to, len);
  const cur = W.filter(w => !w.arch && w.date >= from && w.date <= to).sort((a, b) => (a.date < b.date ? -1 : 1));
  const by = new Map();
  // сравниваются только сопоставимые записи: тот же вариант, тренажёр, число гантелей, степ, опора (раздел 10.2)
  // F-01: ключ — с залом; вес — внешний (2 гантели × вес); неизвестное число гантелей в силу не входит;
  // противовес гравитрона — не вес (сравниваются повторы)
  // гравитрон: история одна (П-5), но процент повторов в сводке честен только при одинаковой помощи
  // A1-D02: пирамида в sets[] — строка на каждый рабочий подход (разминка не входит), а не одна строка записи
  for (const w of cur) for (const it of w.items || []) { if (it.wu || ndAmb(it)) continue; const k = compKey(it, w.gym) + (isAssistW(it) ? '|as:' + (+it.w || 0) : ''), a = by.get(k) || [];
    const parts = it.sets?.length ? workSets(it).map(x => ({...it, sets: undefined, w: x.w, r: x.r, s: 1})) : [it];
    for (const p of parts) a.push({...(isAssistW(p) ? {...p, w: 0} : asExt(p)), date: w.date}); by.set(k, a); }
  const names = new Map();
  for (const rows of by.values()) names.set(rows[0].ex, (names.get(rows[0].ex) || 0) + 1);
  const ex = [...by.values()].map(rows => { const rp = repProgress(rows, 1), c = condText(rows[0]), name = names.get(rows[0].ex) > 1 && c ? `${rows[0].ex}, ${c}` : rows[0].ex;
    return rp && rp.pct != null ? {ex: name, n: rows.length, pct: rp.pct, first: rp.first, last: rp.last, weighted: rp.weighted, by: rp.by} : null; }).filter(Boolean);
  // «сила в среднем» — только по силовым упражнениям с весом (≈1ПМ), повторы без веса — отдельно
  const sx = ex.filter(x => x.by === 'e1'), avg = sx.length ? sx.reduce((s, x) => s + x.pct, 0) / sx.length : null;
  const bw = (B || []).filter(m => m.w > 0).sort((a, b) => (a.date < b.date ? -1 : 1));
  const w0 = bw.filter(m => m.date <= from).pop() || bw.find(m => m.date >= from && m.date <= to), w1 = bw.filter(m => m.date <= to).pop();
  return {from, to, len, workouts: st.workouts, prevWorkouts: st.prevWorkouts, tonnage: st.tonnage, prevTonnage: st.prevTonnage,
    prs: st.prs, avgPct: avg, avgN: sx.length, avgOf: by.size, all: [...ex].sort((a, b) => b.pct - a.pct), up: [...ex].sort((a, b) => b.pct - a.pct).slice(0, 5), down: ex.filter(x => x.pct < -0.05).sort((a, b) => a.pct - b.pct).slice(0, 3),
    weight: w0 && w1 && w1.date > w0.date ? {from: w0.w, to: w1.w} : null, imbalance: imbalance(st.per)};
}

// Вывод словами под графиком упражнения (аудит: «интерпретация, а не только числа»).
// Сравниваем только сопоставимое: тот же вариант веса (на руку / общий), тот же тренажёр и одинаковое
// число повторов. Без пары сопоставимых тренировок — честно говорим, сколько ещё нужно.
// rows — подходы упражнения за выбранный период: {date, w, r, wt, mc}. Возвращает {kind, ...} или null.
export function insightOf(rows, weighted) {
  const L = rows.filter(r => r.r > 0 && (!weighted || r.w > 0)).sort((a, b) => (a.date < b.date ? -1 : 1));
  if (!L.length) return null;
  if (!weighted) {
    const byD = new Map();
    for (const r of L) byD.set(r.date, Math.max(byD.get(r.date) || 0, r.r));
    const ds = [...byD.keys()];
    if (ds.length < 2) return {kind: 'need', need: 2 - ds.length};
    const a = byD.get(ds[0]), b = Math.max(...ds.slice(1).map(d => byD.get(d)));
    return {kind: 'reps', from: a, to: b, pct: a ? b / a - 1 : 0, n: ds.length};
  }
  // тот же вариант, что в последнем подходе: вес на руку/общий и тренажёр
  const last = L[L.length - 1], same = L.filter(r => (r.wt || '') === (last.wt || '') && (r.mc || '') === (last.mc || ''));
  // для каждого числа повторов — лучший вес в каждой тренировке
  const byR = new Map();
  for (const r of same) {
    const m = byR.get(r.r) || new Map();
    m.set(r.date, Math.max(m.get(r.date) || 0, r.w));
    byR.set(r.r, m);
  }
  let best = null;
  for (const [reps, m] of byR) {
    const ds = [...m.keys()].sort();
    if (ds.length < 2) continue;
    const span = Date.parse(ds[ds.length - 1]) - Date.parse(ds[0]);
    if (!best || ds.length > best.ds.length || (ds.length === best.ds.length && span > best.span)) best = {reps, m, ds, span};
  }
  const dates = new Set(same.map(r => r.date)).size;
  if (!best) return {kind: 'need', need: dates < 2 ? 2 - dates : 1, cmp: true};
  const from = best.m.get(best.ds[0]), to = Math.max(...best.ds.slice(1).map(d => best.m.get(d)));
  const tail = best.ds.slice(-3).map(d => best.m.get(d));
  const flat = best.ds.length >= 3 && tail.every(v => v === tail[0]) && to <= from;
  return {kind: flat ? 'flat' : 'weight', reps: best.reps, from, to, pct: from ? to / from - 1 : 0, n: best.ds.length, wt: last.wt || '', mc: last.mc || ''};
}

/** Что изменилось в замерах между двумя фото: берётся замер не дальше 10 дней от даты снимка */
export function bodyChanges(B, from, to) {
  const near = (date, k) => {
    const L = B.filter(m => m[k] != null).sort((a, b) => Math.abs(Date.parse(a.date) - Date.parse(date)) - Math.abs(Date.parse(b.date) - Date.parse(date)));
    return L[0] && Math.abs(Date.parse(L[0].date) - Date.parse(date)) <= 10 * 864e5 ? L[0] : null;
  };
  return [['w', 'вес', 'кг'], ['waist', 'талия', 'см'], ['hips', 'бёдра', 'см']].flatMap(([k, name, unit]) => {
    const x = near(from, k), y = near(to, k);
    return x && y && x.date !== y.date ? [{name, unit, change: y[k] - x[k]}] : [];
  });
}
