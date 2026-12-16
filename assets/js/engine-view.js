// Карточка упражнения ← расчётное ядро (engine). Здесь только сборка строк дневника в сессии ядра;
// своих правил сравнения модуль не вводит: факты, рекорды, огибающая и отметки смены условий — из engine/metrics.
//  П-5  гравитрон: одна история при любой помощи, сравнение по помощи и повторам (seriesView);
//  П-6  отметки смены условий: «Рабочий вес: 12,5 → 15 кг (+20%) · Повторения: 10 → 10 · Амплитуда увеличена» (marksView);
//  П-4  тренажёр без номера — сравнение предварительное (prelim); П-9 — архив вне текущих рекордов.
import {itemRecs} from './engine/adapter.js';
import {buildHistories} from './engine/history.js';
import {progressFacts, exactRecords, envelope, scopeSessions, sessionStats, markLines} from './engine/metrics.js';

/** @param {any[]} W @param {Array<{wid: string, ii: number}>} rows */
function recsFor(W, rows) {
  const byId = new Map(W.map(w => [w.id, w])), seen = new Set(), recs = [];
  for (const r of rows) {
    const k = r.wid + '\u0001' + r.ii, w = byId.get(r.wid), it = w?.items?.[r.ii];
    if (seen.has(k) || !it) continue; seen.add(k);
    recs.push(...itemRecs(it, w, r.ii));
  }
  return recs;
}
const inPeriod = (S, p) => p.from && p.to ? scopeSessions(S, {scope: 'period', from: p.from, to: p.to}) : S;

/**
 * Один ряд сопоставимости приложения (groups → series) в терминах ядра.
 * @param {any[]} W тренировки @param {Array<{wid: string, ii: number}>} rows строки ряда @param {{from?: string, to?: string}} [period]
 */
export function seriesView(W, rows, period = {}) {
  const recs = recsFor(W, rows);
  if (!recs.length) return null;
  // один ряд приложения — одна группа ядра; если ядро делит строже (П-4), берём группу с наибольшим числом тренировок
  const groups = [...buildHistories(recs, {scope: 'all'}).values()].flatMap(h => [...h.groups.values()]);
  const grp = groups.reduce((m, g) => !m || g.sessions.length > m.sessions.length ? g : m, null);
  if (!grp) return null;
  const all = grp.sessions, cur = all.some(s => !s.arch) ? all.filter(s => !s.arch) : all, inP = inPeriod(cur, period);
  const facts = inP.length ? progressFacts({sessions: inP, level: grp.level}) : [];
  const records = [...exactRecords(cur)].map(([r, x]) => ({r, v: x.v, date: x.date, assist: x.assist})).sort((a, b) => a.r - b.r);
  const env = envelope(cur).map(x => ({r: x.r, v: x.v, date: x.date, exactAt: x.exactAt}));
  const points = inP.map(s => { const st = sessionStats(s), at = s.sets.flatMap(x => x.pts).filter(p => p.L.v === st.minAssist);
    return {date: s.date, wid: s.wid, as: st.minAssist, r: Math.max(0, ...at.map(p => p.r)), sets: st.sets, arch: s.arch}; }).filter(p => p.as != null);
  return {facts, records, env, points, prelim: grp.level === 'presumed'};
}
/** Совместимое имя для гравитрона. */
export const assistView = seriesView;

/**
 * Отметки смены условий внутри истории упражнения (П-6), новые сверху.
 * @param {any[]} W @param {Array<{wid: string, ii: number, arch?: boolean}>} rows все строки семейства @param {{from?: string, to?: string}} [period]
 */
export function marksView(W, rows, period = {}) {
  const recs = recsFor(W, rows), ctx = {scope: recs.some(r => !r.arch) ? 'current' : 'all'};
  const out = [];
  for (const h of buildHistories(recs, ctx).values())
    for (const m of h.marks) if (!period.from || (m.date >= period.from && m.date <= period.to)) out.push({date: m.date, wid: m.after.wid, lines: markLines(m)});
  return out.sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
}
