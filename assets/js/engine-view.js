// Карточка упражнения ← расчётное ядро (engine). Здесь только сборка строк дневника в сессии ядра;
// своих правил сравнения модуль не вводит: факты, рекорды, огибающая и отметки смены условий — из engine/metrics.
//  П-5  гравитрон: одна история при любой помощи, сравнение по помощи и повторам (seriesView);
//  П-6  отметки смены условий: «Рабочий вес: 12,5 → 15 кг (+20%) · Повторения: 10 → 10 · Амплитуда увеличена» (marksView);
//  П-4  тренажёр без номера — сравнение предварительное (prelim); П-9 — архив вне текущих рекордов;
//  П-7/П-8 рекомендация рабочего веса на тренировке (recView): перерывы, неполные подходы, отказ, пирамиды,
//        шаг снаряда; повышение по непроверенному тренажёру — только предварительное.
import {itemRecs} from './engine/adapter.js';
import {recommend, nextUp} from './engine/recommend.js';
import {isAssistW} from './exercises.js';
import {modeOf} from './engine/load.js';
import {compareKey, historyKey} from './engine/identity.js';
import {dShort} from './core.js';
import {buildHistories} from './engine/history.js';
import {progressFacts, exactRecords, envelope, days, scopeSessions, sessionStats, markLines, strengthComparison} from './engine/metrics.js';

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
  return {facts, records, env, points, comparison:strengthComparison({sessions:inP}), prelim: grp.level === 'presumed'};
}
/** Совместимое имя для гравитрона. */
export const assistView = seriesView;

/**
 * Отметки смены условий внутри истории упражнения (П-6), новые сверху.
 * @param {any[]} W @param {Array<{wid: string, ii: number, arch?: boolean}>} rows все строки семейства @param {{from?: string, to?: string}} [period]
 */
export function marksView(W, rows, period = {}) {
  const recs = recsFor(W, rows);
  /** @type {import('./engine/types.js').Ctx} */
  const ctx = {scope: recs.some(r => !r.arch) ? 'current' : 'all'};
  const out = [];
  for (const h of buildHistories(recs, ctx).values())
    for (const m of h.marks) if (!period.from || (m.date >= period.from && m.date <= period.to)) out.push({date: m.date, wid: m.after.wid, lines: markLines(m)});
  return out.sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
}

/**
 * План тренера на тренировке → диапазон повторов ядра. «8–12» в формулировке — диапазон, иначе фиксированное число.
 * @param {{r?: number, s?: number, raw?: string, rHi?: number}|null} plan
 */
export function planRange(plan) {
  if (!(plan?.r > 0)) return null;
  const m = String(plan.raw || '').match(/(\d+)\s*[-–]\s*(\d+)\s*$/), hi = plan.rHi ?? (m ? +m[2] : undefined);
  return {rLo: m ? +m[1] : plan.r, ...(hi > plan.r ? {rHi: hi} : {}), ...(plan.s > 0 ? {sets: plan.s} : {})};
}
// без плана тренера: цель — повторы верхних рабочих подходов последней тренировки (фиксированные повторы):
// повышение после двух тренировок подряд на этом весе или запаса ≥2 повт. Порогов «12 повторов» нет.
function lastRange(grp) {
  const last = grp.sessions.at(-1), assist = last?.recs?.[0]?.note?.wt === 'assist';
  const W = (last?.sets || []).filter(x => x.pts.some(p => p.L.exact && (assist ? p.L.kind === 'assist' : p.L.kind === 'ext' && p.L.v > 0)));
  if (!W.length) return null;
  const Lv = x => x.pts[0].L.v, top = assist ? Math.min(...W.map(Lv)) : Math.max(...W.map(Lv));
  const r = Math.min(...W.filter(x => Lv(x) === top).map(x => Math.min(...x.pts.map(p => p.r))));
  return r > 0 ? {rLo: r} : null;
}

/**
 * Рекомендация рабочего веса на тренировке (П-7, П-8) по сопоставимым строкам (тот же зал, тренажёр, вариант).
 * Ядро решает: повысить, остаться или уточнить; здесь только сборка входа и перевод ответа в подсказку поля.
 * @param {any[]} W тренировки @param {Array<{wid: string, ii: number}>} rows
 * @param {{plan?: any, step?: number, today?: string, gym?: string, entry?: any, estimatePlanned?: boolean, adviceMode?: 'realistic' | 'progress'}} [o]
 *   entry — упражнение на тренировке (способ записи поля: на гантель / всего / помощь)
 * @returns {{w: number, r: number, why: string, rule: string, prelim: boolean}|null}
 */
export function recView(W, rows, o = {}) {
  const x = run(W, rows, o), r = x?.out.rec;
  if (!r || r.v == null) return null;
  const pre = r.rule === 'up' && r.prelim, basis = dateText(r.basis);
  return {w: pre ? x.out.prev.w : r.v, r: r.rule === 'up' ? x.plan.rLo : x.plan.rHi ?? x.plan.rLo,
    why: pre ? `${basis}. Тренажёр не подтверждён — повышение только предварительное` : basis, rule: r.rule, prelim: !!r.prelim};
}
/**
 * Что подставить в поле веса (П-7 autofill): вес тренера > подтверждённая рекомендация > предыдущий вес.
 * Вес тренера (plan.w + fixedW) ядро не заменяет; расчёт рядом — примечанием в notes.
 * @returns {{v: number|null, source: string, why: string, notes: string[]}|null} null — сопоставимых записей нет
 */
export function autofillView(W, rows, o = {}) {
  const x = run(W, rows, o);
  return x ? {...x.out.autofill, why: dateText(x.out.autofill.why), notes: x.out.notes.map(dateText)} : null;
}
// A proposed weight for the current rep target, independent of what can be
// autofilled. A relevant historical result is a starting point, not a promise.
export function programLoadView(W, rows, o = {}) {
  const target = planRange(o.plan);
  if (!target) return {autofill:null, guide:{kind:'target'}};
  const x = run(W, rows, {...o, estimatePlanned:true});
  if (!x) return {autofill:null, guide:{kind:'missing'}};
  const {rec, prev, autofill, workingEstimate, progressTarget} = x.out, reps = target.rLo, count = target.sets || 1;
  const gap = date => date && o.today ? days(date, o.today) : 0;
  const recent = date => gap(date) >= 0 && gap(date) <= 21;
  const valid = w => Number.isFinite(w) && w >= 0;
  let guide;
  if (rec?.rule === 'pyramid') guide = {kind:'individual'};
  else if (rec?.rule === 'up' && valid(rec.v)) {
    const base=workingEstimate?.known&&recent(workingEstimate.date)?workingEstimate.w:0;
    guide = {kind:rec.prelim?'conditional':'suggested', w:Math.max(base,rec.v), reps};
  }
  else if (rec?.rule === 'stay' && recent(prev?.date) && valid(prev?.w) &&
    prev.reps?.length >= count && prev.reps.every(n=>n>=reps)) guide = {kind:rec.prelim?'conditional-reference':'hold', w:prev.w,reps};
  else if (progressTarget) guide = {...progressTarget, kind:'progress-target'};
  else if (workingEstimate) guide = {...workingEstimate, kind:!recent(workingEstimate.date)?'older-estimate':workingEstimate.prelim?'conditional-estimate':'estimate'};
  else if (rec?.rule === 'up' && rec.ask) guide = {kind:'step',reps};
  // упражнение делается без внешнего веса: данные есть, но совет по весу не нужен — ориентир по повторам
  else if (rec?.v == null && /^без внешнего веса/.test(rec?.basis || '')) guide = {kind:'bodyweight',reps};
  else if (prev?.date && !recent(prev.date)) guide = {kind:'stale',reps};
  else if (rec?.ask || (prev?.w==null && prev?.raw?.w>0)) guide = {kind:'conditions',reps};
  else guide = {kind:'reps',reps};
  // #216, режим «Цель для роста»: вместо «держать вес» — следующий доступный вес на те же повторы.
  // «Оценка на сегодня» остаётся как есть. Без шага снаряда и для помощи (гравитрон) цель не строится.
  if (o.adviceMode === 'progress' && guide.kind === 'hold' && o.step > 0 && !(o.entry && isAssistW(o.entry))) {
    const up = nextUp(guide.w, {kind:'step', step:o.step});
    if (Number.isFinite(up) && up > guide.w) guide = {kind:'progress-target', w:up, reps, from:guide.w};
  }
  return {autofill,guide};
}
const dateText = s => String(s || '').replace(/^(\d{4}-\d{2}-\d{2}): /, (_, d) => dShort(d) + ': ');
function run(W, rows, o) {
  const recs = recsFor(W, rows);
  if (!recs.length) return null;
  const groups = [...buildHistories(recs, {scope: 'current'}).values()].flatMap(h => [...h.groups.values()]).filter(g => g.sessions.length);
  const latest = groups.reduce((m, g) => !m || g.sessions.at(-1).date > m.sessions.at(-1).date ? g : m, null);
  if (!latest) return null;
  const lastRec = latest.sessions.at(-1).recs[0];
  const t = o.entry ? itemRecs({...o.entry, s: 1, r: 1, w: 1, sets: undefined}, {id: '\u0001', date: o.today || lastRec.date, gym: o.gym ?? lastRec.gym}, 0)[0] : null;
  // Если указано оборудование на текущем подходе, выбираем именно его группу,
  // не историю более новой тренировки на другом тренажёре.
  const grp = o.estimatePlanned && t ?
    groups.find(g => g.ck === compareKey(t) && historyKey(g.sessions[0].recs[0]) === historyKey(t)) : latest;
  if (!grp) return null;
  const pr = planRange(o.plan), plan = pr ? {...pr, ...(o.plan?.w > 0 && o.plan?.fixedW ? {w: o.plan.w, fixedW: true} : {})} : lastRange(grp);
  if (!plan) return null;
  const rec0 = grp.sessions.at(-1).recs[0], st = o.step > 0 ? {step: o.step} : null;
  const target = t ? modeOf(t) : null, equip = {};
  if (st) for (const x of [rec0, target].filter(Boolean)) for (const k of ['m:' + x.machine, x.gym + ':' + x.eq, x.eq]) equip[k] = st;
  return {plan, out: recommend(grp, plan, {equip, today: o.today, estimatePlanned: o.estimatePlanned, adviceMode: o.adviceMode, ...(target ? {target} : {})})};
}
/**
 * Та же рекомендация для упражнения целиком (подсказка в форме, «Тренировка дня», советы на обзоре):
 * строки упражнения в этом зале, ядро само выбирает условия последней тренировки. Своих правил прогрессии здесь нет.
 * @param {any[]} W @param {string} ex @param {{gym?: string, today?: string, plan?: any, stepOf?: (e: any) => number}} [o]
 */
export function recForExercise(W, ex, o = {}) {
  const rows = [];
  let last = null;
  for (const w of W) (w.items || []).forEach((it, ii) => {
    if (it.ex !== ex || it.wu || (o.gym && w.gym !== o.gym)) return;
    rows.push({wid: w.id, ii});
    if (!last || w.date >= last.date) last = {date: w.date, gym: w.gym, it};
  });
  if (!last) return null;
  return recView(W, rows, {plan: o.plan, today: o.today, gym: last.gym, step: o.stepOf?.(last.it), entry: last.it});
}
