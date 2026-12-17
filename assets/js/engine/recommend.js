// Рекомендация рабочего веса (П-7, П-8). Двойная прогрессия — один из механизмов, а не универсальное правило.
// Четыре разных значения, которые нельзя смешивать:
//   prev      — предыдущий рабочий вес в этих условиях (факт);
//   record    — фактический рекорд на плановое число повторений (факт, текущая история без архива);
//   rec       — расчётная рекомендация (с подписанным основанием);
//   autofill  — что подставить в поле при старте (ручной ввод > вес тренера > подтверждённая рекомендация > предыдущий вес).
// Записанные значения никогда не округляются и не меняются: округление — только у рекомендации.
import {envelope, envAt, scopeSessions, days} from './metrics.js';
import {EQ} from './catalog-map.js';
import {n as fmt, pl, modeOf, fromLoad, loadOf} from './load.js';

/**
 * Доступные веса/шаг в СПОСОБЕ ЗАПИСИ пользователя. Порядок: тренажёр → зал+оборудование → оборудование.
 * Неизвестно → {kind:'unknown'}: рекомендация просит уточнить доступные веса. Универсальных шагов нет.
 */
export function stepsFor(rec, ctx = {}) {
  const E = ctx.equip || {}, k = [rec.machine && 'm:' + rec.machine, rec.gym + ':' + rec.eq, rec.eq].filter(Boolean).find(x => E[x]);
  if (!k) return {kind: 'unknown'};
  const e = E[k];
  return e.weights?.length ? {kind: 'list', weights: [...e.weights].sort((a, b) => a - b), from: k} : e.step > 0 ? {kind: 'step', step: e.step, from: k} : {kind: 'unknown'};
}
/** Следующий доступный вес выше текущего (в способе записи). */
export function nextUp(cur, st) {
  if (st.kind === 'list') return st.weights.find(x => x > cur + 1e-9) ?? null;
  if (st.kind === 'step') return Math.floor(cur / st.step + 1e-9) * st.step + st.step;
  return null;
}
/** Следующее меньшее значение помощи (сложнее). При неизвестном шаге — null. */
export function nextDown(cur, st) {
  if (st.kind === 'list') return [...st.weights].reverse().find(x => x < cur - 1e-9) ?? null;
  if (st.kind === 'step') return Math.max(0, Math.ceil(cur / st.step - 1e-9) * st.step - st.step);
  return null;
}
/** Округление расчётного значения к доступному: внешний вес — вниз (легче), помощь — вверх (больше помощи). */
export function snapSafe(v, st, assist) {
  if (st.kind === 'list') { const W = st.weights; return assist ? (W.find(x => x >= v - 1e-9) ?? W.at(-1)) : ([...W].reverse().find(x => x <= v + 1e-9) ?? W[0]); }
  if (st.kind === 'step') return assist ? Math.ceil(v / st.step - 1e-9) * st.step : Math.floor(v / st.step + 1e-9) * st.step;
  return v;
}

/**
 * @param {import('./history.js').Group} group группа сопоставимости, в которой будет выполняться упражнение
 * @param {{rLo: number, rHi?: number, sets?: number, w?: number|null, fixedW?: boolean}} plan
 *   w + fixedW — вес, заданный тренером (никогда не заменяется автоматически)
 * @param {import('./types.js').Ctx & {manual?: number|null, other?: import('./history.js').Group[]}} ctx
 */
export function recommend(group, plan, ctx = {}) {
  const S = scopeSessions(group?.sessions || [], {scope: 'current'}), last = S.at(-1), notes = [];
  const out = {prev: null, record: null, rec: null, autofill: {v: null, source: 'none', why: 'нет данных'}, notes};
  const fill = (v, source, why) => { out.autofill = {v, source, why}; };
  // ручной ввод и вес тренера — главнее всего
  const finish = () => {
    if (ctx.manual != null) fill(ctx.manual, 'manual', 'введено вручную — сохраняется');
    else if (plan.w > 0 && plan.fixedW) {
      const c = coachInField(plan, field, ctx);
      if (c.v == null) { fill(null, 'coach', c.why); notes.push(c.why); }
      else { fill(c.v, 'coach', c.v !== plan.w ? `вес задан тренером: ${fmt(plan.w)} ${c.planUnit} = ${fmt(c.v)} ${c.fieldUnit}` : 'вес задан тренером');
        if (out.rec?.v != null && out.rec.v !== c.v) notes.push(`расчёт предлагает ${fmt(out.rec.v)}, но вес тренера не заменяется`); }
    }
    return out;
  };
  // Способ записи поля: ctx.target поверх способа последней записи; без истории — ctx.target или способ тренера.
  let field = ctx.target ? {...coachMode(plan), ...ctx.target, note: {...coachMode(plan).note, ...(ctx.target.note || {})}} : null;
  if (!last) {
    const o = (ctx.other || []).flatMap(g => g.sessions).sort((a, b) => a.date < b.date ? -1 : 1).at(-1);
    if (o) notes.push(`в других условиях ${o.date}: ${topText(o)} — только для справки, вес не переносится`);
    out.rec = {v: null, basis: 'нет записей в этих условиях'};
    return finish();
  }
  const rec0 = last.recs[0], assist = EQ[rec0.eq]?.k === 'assist' || rec0.note.wt === 'assist';
  const W = last.sets.filter(x => x.pts.some(p => p.L.exact && (assist ? p.L.kind === 'assist' : p.L.kind === 'ext' && p.L.v > 0)));
  if (!W.length) {
    out.prev = {w: null, date: last.date};
    out.rec = {v: null, basis: last.sets.some(x => x.pts.some(p => !p.L.exact)) ? 'вес последней тренировки требует уточнения' : 'без внешнего веса — прогресс по повторениям и условиям'};
    fill(null, 'none', out.rec.basis); return finish();
  }
  const Lof = x => x.pts[0].L.v, top = assist ? Math.min(...W.map(Lof)) : Math.max(...W.map(Lof));
  const topSets = W.filter(x => Lof(x) === top);
  // способ записи текущего упражнения (ctx.target) может отличаться от прошлой записи: всё считается в L и
  // переводится обратно в способ записи поля (П-2). «20 кг всего» → «10 кг на гантель», а не 20.
  const target = ctx.target ? {...modeOf(rec0), ...ctx.target, note: {...modeOf(rec0).note, ...(ctx.target.note || {})}} : modeOf(rec0);
  field = target;
  const toW = L => fromLoad(L, target, ctx), wTop = toW(top);
  const minR = x => Math.min(...x.pts.map(p => p.r));
  out.prev = {w: wTop, L: top, date: last.date, reps: topSets.map(minR), raw: {w: topSets[0].w, wt: rec0.note.wt}};
  const env = envelope(S); const rv = envAt(env, plan.rLo);
  if (rv != null) out.record = {L: rv, w: toW(rv), r: plan.rLo, date: env.find(x => x.r >= plan.rLo).date, prelim: group.level === 'presumed'};
  if (wTop == null) {
    out.rec = {v: null, ask: true, rule: 'convert', basis: `${last.date}: ${fmt(top)} кг за повтор нельзя перевести в способ записи этого упражнения без числа гантелей или веса грифа — уточни`};
    fill(null, 'none', out.rec.basis); return finish();
  }
  const st = stepsFor({...rec0, ...target}, ctx), rHi = plan.rHi ?? plan.rLo, fixedReps = rHi === plan.rLo, n = plan.sets || topSets.length;
  const stay = basis => ({v: wTop, basis: `${last.date}: ${basis}`, rule: 'stay'});
  const gap = ctx.today ? days(last.date, ctx.today) : 0;
  const pyramid = new Set(W.map(Lof)).size > 1 && topSets.length < n;
  const reached = x => minR(x) >= rHi && (!fixedReps || x.rir >= 2);
  let r;
  if (gap > (ctx.breakDays ?? 21)) r = stay(`перерыв ${gap} дн. — вес не повышается`);
  else if (W.length < n) r = stay(`выполнено ${W.length} из ${n} рабочих подходов — вес не повышается`);
  else if (topSets.some(x => x.rir === 0)) r = stay('подходы до отказа — вес не повышается');
  else if (pyramid) {
    // пирамида: на верхнем весе меньше подходов, чем в плане. Вес всей пирамиды по одному подходу не повышается;
    // предложение даётся по каждому подходу отдельно и в поле автоматически не подставляется
    const sets = W.map((x, i) => { const w = toW(Lof(x)), up = reached(x) ? (assist ? nextDown(w, st) : nextUp(w, st)) : null;
      return {i: i + 1, w, r: minR(x), next: up ?? w, why: up != null ? `${minR(x)} повт. — можно ${assist ? 'уменьшить помощь' : 'повысить'} в этом подходе` : reached(x) ? 'шаг снаряда не указан' : 'добирать повторения'}; });
    r = {v: wTop, rule: 'pyramid', sets, basis: `${last.date}: пирамида — на верхнем весе ${fmt(wTop)} ${topSets.length} из ${n} ${pl(n, 'подхода', 'подходов', 'подходов')}; вес всей пирамиды по одному подходу не повышается, предложение — по каждому подходу`};
  }
  else if (!topSets.every(x => minR(x) >= plan.rLo)) r = stay(`на ${fmt(wTop)} сделано меньше плана: ${topSets.map(minR).join(', ')} при плане ${plan.rLo}${plan.rHi ? '–' + plan.rHi : ''} — остаться и добирать повторения`);
  else if (!fixedReps && !topSets.every(x => minR(x) >= rHi)) r = stay(`на ${fmt(wTop)} в диапазоне ${plan.rLo}–${rHi} — добирать повторения`);
  else if (fixedReps && !(topSets.every(x => x.rir >= 2) || twice(S, top, plan.rLo, n, assist))) r = stay(`план ${plan.rLo} повт. выполнен один раз — повышение после повторного выполнения или запаса ≥2 повт.`);
  else {
    const v = assist ? nextDown(wTop, st) : nextUp(wTop, st), k = topSets.length;
    r = v == null ? {v: null, dir: assist ? -1 : 1, ask: true, rule: 'up', basis: `${last.date}: план выполнен; доступные веса для «${EQ[rec0.eq]?.n || rec0.eq}» не указаны — укажи шаг`}
      : {v, rule: 'up', basis: `${last.date}: ${k === 1 ? 'подход' : `все ${k} ${pl(k, 'подход', 'подхода', 'подходов')}`} на ${fmt(wTop)} — ${fixedReps ? plan.rLo : rHi}+ повт. → ${assist ? 'меньше помощи' : 'следующий доступный вес'}`};
  }
  r.prelim = group.level === 'presumed';
  out.rec = r;
  if (r.v != null && r.rule === 'up' && !r.prelim) fill(r.v, 'recommendation', r.basis);
  else fill(wTop, 'previous', r.prelim && r.rule === 'up' ? 'тренажёр не подтверждён — повышение только предварительное' : r.rule === 'pyramid' ? 'пирамида: веса подходов как в прошлый раз' : 'предыдущий рабочий вес');
  if (r.rule === 'pyramid') out.autofill.sets = r.sets.map(x => x.w);
  return finish();
}
// фиксированные повторения выполнены во всех подходах в двух сессиях подряд на этом весе
function twice(S, top, r, n, assist) {
  if (S.length < 2) return false;
  const s = S.at(-2), W = s.sets.filter(x => x.pts[0]?.L.exact && x.pts[0].L.v === top);
  return W.length >= n && W.every(x => Math.min(...x.pts.map(p => p.r)) >= r);
}
const topText = s => { const W = s.sets.flatMap(x => x.pts).filter(p => p.L.exact && p.L.v > 0); return W.length ? `${fmt(Math.max(...W.map(p => p.L.v)))} × ${Math.max(...W.map(p => p.r))}` : 'без веса'; };

// Способ записи веса тренера (plan.wt/nd/limbs). Без plan.wt вес тренера уже задан в способе поля.
const coachMode = plan => ({eq: plan.eq, limbs: plan.limbs ?? 'both', gym: plan.gym, machine: plan.machine ?? null, note: {wt: plan.wt ?? 'total', nd: plan.nd ?? null, bar: plan.bar ?? null}});
const UNIT = {arm: 'кг на гантель', sum: 'кг всего', total: 'кг всего'};
/**
 * Вес тренера в способе записи поля (П-2): «всего 20» при записи «на гантель» с двумя гантелями → 10.
 * Число гантелей и вес грифа не предполагаются: без них значение не подставляется, нужно уточнение.
 */
export function coachInField(plan, field, ctx = {}) {
  if (!plan.wt || !field) return {v: plan.w, planUnit: '', fieldUnit: ''};
  const L = loadOf(/** @type {any} */ (coachMode(plan)), {w: plan.w, r: 0}, ctx);
  if (!L.exact || L.v == null) return {v: null, why: `вес тренера ${fmt(plan.w)} кг: в плане не указано число гантелей — нужно уточнение`};
  const v = fromLoad(L.v, field, ctx);
  if (v == null) return {v: null, why: `вес тренера ${fmt(plan.w)} ${UNIT[plan.wt] || 'кг'}: для перевода в способ записи упражнения нужно число гантелей`};
  return {v, planUnit: UNIT[plan.wt] || 'кг', fieldUnit: UNIT[field.note?.wt] || 'кг'};
}
