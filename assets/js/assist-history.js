// Гравитрон в карточке упражнения (П-5, решение владелицы 16.12): одна история при любой помощи.
// Расчёт — ядро (engine/metrics): прогресс по помощи и повторам, точные рекорды наименьшей помощи.
// Здесь только сборка записей ряда в сессии ядра; своих правил сравнения модуль не вводит.
import {itemRecs} from './engine/adapter.js';
import {buildHistories} from './engine/history.js';
import {progressFacts, exactRecords, scopeSessions, sessionStats} from './engine/metrics.js';

/**
 * @param {any[]} W тренировки
 * @param {Array<{wid: string, ii: number, arch?: boolean}>} rows строки одного ряда сопоставимости (groups → series)
 * @param {{from?: string, to?: string}} [period]
 */
export function assistView(W, rows, period = {}) {
  const byId = new Map(W.map(w => [w.id, w])), seen = new Set(), recs = [];
  for (const r of rows) {
    const k = r.wid + '\u0001' + r.ii, w = byId.get(r.wid), it = w?.items?.[r.ii];
    if (seen.has(k) || !it) continue; seen.add(k);
    recs.push(...itemRecs(it, w, r.ii));
  }
  if (!recs.length) return null;
  // один ряд приложения — одна группа ядра; если ядро делит строже (П-4), берём группу с наибольшим числом тренировок
  const H = buildHistories(recs, {scope: 'all'}), groups = [...H.values()].flatMap(h => [...h.groups.values()]);
  const grp = groups.reduce((m, g) => !m || g.sessions.length > m.sessions.length ? g : m, null);
  if (!grp) return null;
  const all = grp.sessions, cur = all.some(s => !s.arch) ? all.filter(s => !s.arch) : all;
  const inP = period.from && period.to ? scopeSessions(cur, {scope: 'period', from: period.from, to: period.to}) : cur;
  const facts = inP.length ? progressFacts({sessions: inP, level: grp.level}) : [];
  const records = [...exactRecords(cur)].map(([r, x]) => ({r, v: x.v, date: x.date})).sort((a, b) => a.r - b.r);
  const points = inP.map(s => { const st = sessionStats(s), at = s.sets.flatMap(x => x.pts).filter(p => p.L.v === st.minAssist);
    return {date: s.date, wid: s.wid, as: st.minAssist, r: Math.max(0, ...at.map(p => p.r)), sets: st.sets, arch: s.arch}; }).filter(p => p.as != null);
  return {facts, records, points, prelim: grp.level === 'presumed'};
}
