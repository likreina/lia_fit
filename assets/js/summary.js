// Обзор: что делать сегодня (давность нагрузки, прогрессия), итоги недели и месяца, серии, перекосы.
import {e1, prsOf} from './core.js';
import {MUSCLES, profileOf, muscleTonnage, weekStart} from './muscles.js';

const DAY = 864e5;
export const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

// Когда мышца последний раз получала заметную нагрузку (доля в упражнении ≥ 20 %)
export function lastLoaded(W, overrides = {}) {
  const last = {};
  for (const w of W) for (const it of w.items || []) {
    const p = profileOf(it.ex, overrides);
    if (!p) continue;
    for (const [k, pct] of Object.entries(p.m)) if (pct >= 20 && (!last[k] || w.date > last[k])) last[k] = w.date;
  }
  return last;
}

// Мышцы по давности: [{k, days|null}] — сначала самые «забытые»; never — ни разу
export function staleMuscles(W, overrides, today) {
  const last = lastLoaded(W, overrides);
  return MUSCLES.map(([k]) => ({k, last: last[k] || null, days: last[k] ? daysBetween(last[k], today) : null}))
    .sort((a, b) => (b.days ?? 1e9) - (a.days ?? 1e9));
}

// Подсказка прогрессии по двум последним подходам упражнения (двойная прогрессия):
// если в последних двух тренировках с тем же весом сделан верх диапазона (≥12 повторов) — добавить вес;
// если повторов меньше — добавить повтор.
export function progression(rows) {
  const L = rows.filter(r => r.w > 0 && r.r > 0).sort((a, b) => (a.date < b.date ? -1 : 1));
  if (L.length < 2) return null;
  const a = L[L.length - 2], b = L[L.length - 1];
  if (b.w !== a.w) return null; // вес только что меняли — закрепить
  if (b.r >= 12 && a.r >= 12) {
    const step = b.w < 10 ? 1 : b.w < 40 ? 2.5 : 5;
    return {kind: 'weight', w: b.w + step, r: Math.max(8, b.r - 4), why: `2 раза подряд ${b.s}×${b.r} с ${b.w} кг`};
  }
  return {kind: 'reps', w: b.w, r: b.r + 1, why: `закрепи ${b.w} кг и добавь повтор`};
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

// Итоги периода длиной len дней, заканчивающегося today, и сравнение с предыдущим таким же периодом
export function periodStats(W, B, overrides, machines, today, len) {
  const from = addDays(today, -(len - 1)), pFrom = addDays(from, -len), pTo = addDays(from, -1);
  const inP = (w, a, b) => w.date >= a && w.date <= b;
  const cur = W.filter(w => inP(w, from, today)), prev = W.filter(w => inP(w, pFrom, pTo));
  const t = muscleTonnage(W, B, overrides, from, today, machines), pt = muscleTonnage(W, B, overrides, pFrom, pTo, machines);
  const prs = cur.flatMap(w => prsOf(W, w).map(p => ({...p, date: w.date})));
  const missed = MUSCLES.filter(([k]) => !(t.per[k] > 0)).map(([k]) => k);
  return {from, to: today, workouts: cur.length, prevWorkouts: prev.length, tonnage: t.total, prevTonnage: pt.total,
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

// Прогресс к цели упражнения: лучшая расчётная сила против целевой
export function goalProgress(W, g) {
  const rows = W.flatMap(w => (w.items || []).filter(i => i.ex === g.ex && i.w > 0));
  const best = Math.max(0, ...rows.map(i => e1(i.w, i.r) || 0)), target = e1(g.w, g.r || 1);
  return {best, target, pct: target ? Math.min(1, best / target) : 0, done: best >= target - 1e-9};
}

// Сводка за период (раз в N недель): тренировки, тоннаж к прошлому периоду, рост силы
// по упражнениям (первая тренировка периода → последняя), рекорды, вес
export const SUM_OPTS = [[7, 'Каждую неделю'], [14, 'Каждые 2 недели'], [28, 'Каждые 4 недели'], [0, 'Только в конце программы']];
export function digest(W, B, overrides, machines, from, to) {
  const len = Math.round((Date.parse(to) - Date.parse(from)) / 864e5) + 1;
  const st = periodStats(W, B, overrides, machines, to, len);
  const cur = W.filter(w => w.date >= from && w.date <= to).sort((a, b) => (a.date < b.date ? -1 : 1));
  const by = new Map();
  for (const w of cur) for (const it of w.items || []) {
    const v = it.w > 0 ? e1(it.w, it.r) : null, x = by.get(it.ex) || {ex: it.ex, ses: new Map(), weighted: false};
    if (v) x.weighted = true;
    const val = v || it.r || 0, prevV = x.ses.get(w.date) || 0;
    if (val > prevV) x.ses.set(w.date, val);
    if (!x.first) x.first = {...it, date: w.date};
    x.last = {...it, date: w.date};
    by.set(it.ex, x);
  }
  const ex = [...by.values()].filter(x => x.ses.size >= 2).map(x => { const v = [...x.ses.values()]; return {ex: x.ex, n: x.ses.size, pct: v[v.length - 1] / v[0] - 1, first: x.first, last: x.last}; });
  const avg = ex.length ? ex.reduce((s, x) => s + x.pct, 0) / ex.length : null;
  const bw = (B || []).filter(m => m.w > 0).sort((a, b) => (a.date < b.date ? -1 : 1));
  const w0 = bw.filter(m => m.date <= from).pop() || bw.find(m => m.date >= from && m.date <= to), w1 = bw.filter(m => m.date <= to).pop();
  return {from, to, len, workouts: st.workouts, prevWorkouts: st.prevWorkouts, tonnage: st.tonnage, prevTonnage: st.prevTonnage,
    prs: st.prs, avgPct: avg, up: [...ex].sort((a, b) => b.pct - a.pct).slice(0, 5), down: ex.filter(x => x.pct < -0.05).sort((a, b) => a.pct - b.pct).slice(0, 3),
    weight: w0 && w1 && w1.date > w0.date ? {from: w0.w, to: w1.w} : null, imbalance: imbalance(st.per)};
}
// Пора ли показать сводку: прошло N дней с прошлой (или с первой тренировки)
export function digestDue(W, every, seen, today) {
  if (!every || !W.length) return null;
  const first = W.reduce((m, w) => (w.date < m ? w.date : m), W[0].date), start = seen || first;
  const days = Math.round((Date.parse(today) - Date.parse(start)) / 864e5);
  if (days < every) return null;
  return {from: addDays(today, -(every - 1)), to: today};
}
