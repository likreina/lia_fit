// Результат строки программы (П-3, требования к результатам программы). Оси независимы:
// подходы · упражнение (назначенное / вариант / замена) · повторения · вес · условия тренера.
// «21 из 21 подхода» не означает полного выполнения. «Частично» всегда объясняется конкретно.
import {programMatch, dimText, DIMS} from './identity.js';
import {EQ} from './catalog-map.js';
import {loadOf, repsOf, n as fmt, pl} from './load.js';

/**
 * @param {{fid: string, eq: string, name?: string, s: number, r: number, rHi?: number, w?: number|null, req?: Record<string, any>, alt?: any[], subOk?: any[], sets?: {w?: number|null, r?: number}[], srcNote?: string|null, wt?: string, nd?: 1|2|null, limbs?: string, gym?: string, machine?: string|null, bar?: number|null}} plan
 *  req — условия тренера из его формулировки (амплитуда, степ, опора, хват, положение…); w — плановый вес в кг (L)
 * @param {import('./types.js').Rec[]} facts записи тренировки, сопоставленные строке
 */
export function creditRow(plan, facts, ctx) {
  if (!facts.length) return {status: 'none', sets: {done: 0, plan: plan.s}, exercise: {kind: 'none', assigned: false, why: 'не выполнено'}, reasons: ['не выполнено'], text: 'Не выполнено'};
  const m = facts.map(f => ({f, m: programMatch(plan, f)}));
  const order = ['planned', 'allowed', 'equivalent', 'other_variant', 'substitution', 'none'];
  m.sort((a, b) => order.indexOf(a.m.kind) - order.indexOf(b.m.kind));
  const kindOf = new Map(m.map(x => [x.f, x.m]));
  // рабочие подходы в порядке выполнения; у каждого — упражнение, к которому он относится
  const W = facts.flatMap(f => f.sets.filter(s => !s.warm).map(s => ({f, s, mk: kindOf.get(f), reps: Math.min(...repsOf(f, s).map(p => p.r)), L: loadOf(f, s, ctx)})));
  const done = W.length;
  // назначение по подходам: plan.sets [{w, r}] для пирамид; иначе одинаковое для всех подходов
  const P = Array.from({length: plan.s}, (_, i) => ({w: plan.sets?.[i]?.w ?? plan.w ?? null, r: plan.sets?.[i]?.r ?? plan.r}));
  // У каждой назначенной пары должен быть собственный подход. Нельзя
  // засчитать вес одного подхода и повторы другого. Исходный порядок не меняем.
  if (plan.sets?.length) {
    const matches = maxMatch(P.length, W.length, (i, j) => {
      const x = W[j], q = P[i];
      return x.mk.assigned && x.reps >= q.r && (!(q.w > 0) || loadCheck(plan, [q], [x], ctx)?.ok === 1);
    });
    const used = new Set(matches), rest = W.filter((_, j) => !used.has(j));
    const ordered = matches.map(j => j < 0 ? rest.shift() : W[j]).filter(Boolean);
    W.splice(0, W.length, ...ordered, ...rest);
  }
  const rLo = plan.r, low = W.filter((x, i) => x.reps < (P[i]?.r ?? rLo));
  const reps = {ok: done - low.length, of: done, min: Math.min(...W.map(x => x.reps)), max: Math.max(...W.map(x => x.reps))};
  const load = loadCheck(plan, P, W, ctx);
  const onAssigned = W.filter(x => x.mk.assigned).length;
  let ex = m[0].m;
  const unmetOf = req => { const u = []; for (const [d, need] of Object.entries(req || {})) for (const f of facts) { const got = d === 'limbs' ? f.limbs : f.cond?.[d]; if (norm(got) !== norm(need)) { u.push({dim: d, need, got}); break; } } return u; };
  let unmet = unmetOf(ex.alt?.req ?? plan.req);
  // назначенное упражнение с другими условиями, но тренер разрешил вариант с такими условиями — это разрешённый вариант
  if (unmet.length) { const a = (plan.alt || []).find(a => a.fid === m[0].f.fid && (!a.eq || a.eq === m[0].f.eq) && !unmetOf(a.req).length); if (a) { ex = {kind: 'allowed', assigned: true, why: 'вариант, разрешённый тренером', alt: a}; unmet = []; } }
  const reasons = [];
  if (!ex.assigned) reasons.push(ex.why);
  const odd = facts.find(f => f.nameEq && f.nameEq === plan.eq);
  if (odd) reasons.push(`в записи оборудование «${EQ[odd.eq]?.n || odd.eq}», а в названии — «${EQ[odd.nameEq]?.n || odd.nameEq}»: похоже на ошибку записи, её можно уточнить`);
  else if (ex.kind !== 'planned') reasons.push(ex.why);
  if (done < plan.s) reasons.push(`подходов ${done} из ${plan.s}`);
  if (low.length) reasons.push(`повторения ниже плана в ${low.length} из ${done} подходов (план ${rLo}${plan.rHi ? '–' + plan.rHi : ''}, сделано ${reps.min}${reps.max !== reps.min ? '–' + reps.max : ''})`);
  if (onAssigned && onAssigned < done) { const sub = W.find(x => !x.mk.assigned).mk; reasons.push(`на назначенном упражнении ${onAssigned} из ${done} ${pl(done, 'подхода', 'подходов', 'подходов')}, ${done - onAssigned} — ${sub.why}`); }
  if (load?.low) reasons.push(load.text);
  if (load?.unsure) reasons.push(load.unsure === load.of ? 'вес требует уточнения' : `вес требует уточнения в ${load.unsure} из ${load.of} ${pl(load.of, 'подхода', 'подходов', 'подходов')}`);
  for (const u of unmet) reasons.push(`условие тренера «${DIMS[u.dim]?.n.toLowerCase() || u.dim}: ${dimText(u.dim, String(u.need))}» — сделано «${dimText(u.dim, u.got == null ? '' : String(u.got))}»`);
  const full = ex.assigned && onAssigned === done && done >= plan.s && !low.length && !(load && (load.low || load.unsure)) && !unmet.length;
  const status = full ? 'full' : ex.kind === 'none' && done === 0 ? 'none' : 'partial';
  const head = `${Math.min(done, plan.s)} из ${plan.s} подходов` + (done > plan.s ? ` (+${done - plan.s} сверх плана)` : '');
  return {status, sets: {done, plan: plan.s}, exercise: ex, reps, load, cond: {unmet}, reasons, notes: plan.srcNote ? [plan.srcNote] : [],
    text: full ? `Выполнено: ${head}` + (ex.kind !== 'planned' ? ` · ${ex.why}` : '') : `Частично: ${head} · ${reasons.join(' · ')}`};
}
/**
 * Зачёт веса по каждому назначенному подходу (а не по максимальному весу тренировки).
 * Плановый вес переводится в нагрузку L по способу записи тренера (plan.wt, plan.nd, plan.limbs);
 * без plan.wt plan.w уже задан как L в кг. Для гравитрона план — наибольшая помощь: меньше — лучше.
 * Подход на замене веса назначенного упражнения не подтверждает. Неточная нагрузка — «требует уточнения».
 */
function loadCheck(plan, P, W, ctx) {
  if (!P.some(p => p.w > 0)) return null;
  const mode = /** @type {any} */ ({eq: plan.eq, limbs: plan.limbs ?? 'both', gym: plan.gym, machine: plan.machine ?? null, note: {wt: plan.wt ?? 'total', nd: plan.nd ?? null, bar: plan.bar ?? null}});
  const target = w => !(w > 0) ? null : plan.wt || ['assist', 'machine'].includes(EQ[plan.eq]?.k) ? loadOf(mode, /** @type {any} */ ({w}), ctx) : {kind: 'ext', unit: 'kg', v: w, exact: true};
  const sets = [];
  for (let i = 0; i < P.length; i++) {
    const x = W[i];
    let t = target(P[i].w);
    // тренер не назвал вариант (eq 'any'), а подход сделан на тренажёре: вес тренера — в единицах этого тренажёра (A1-D01)
    if (t && x && plan.eq === 'any' && x.L?.unit === 'rec') t = loadOf({...mode, eq: x.f.eq, machine: x.f.machine ?? null}, /** @type {any} */ ({w: P[i].w}), ctx);
    if (!t) continue;
    if (!x) { sets.push({i, plan: t.v, got: null, res: 'missing'}); continue; }
    if (!x.mk.assigned) { sets.push({i, plan: t.v, got: x.L.v, res: 'sub'}); continue; }
    if (!t.exact || t.v == null) { sets.push({i, plan: null, got: x.L.v, res: 'unsure'}); continue; }
    const L = x.L; let res;
    // неизвестная фактическая помощь не подтверждает план: пустое поле — не «0 кг помощи»
    if (t.kind === 'assist') res = L.kind !== 'assist' || !L.exact ? 'unsure' : L.v <= t.v + 1e-9 ? 'ok' : 'low';
    else if (L.kind !== 'ext' || L.unit !== t.unit || (L.unit === 'rec' && (x.f.eq !== (plan.eq === 'any' ? x.f.eq : plan.eq) || (x.f.machine ?? null) !== (plan.machine ?? x.f.machine ?? null)))) res = 'unsure';   // единицы тренажёра сравнимы только на том же тренажёре
    else if (L.exact) res = L.v >= t.v - 1e-9 ? 'ok' : 'low';
    else res = L.lo >= t.v - 1e-9 ? 'ok' : L.hi != null && L.hi < t.v - 1e-9 ? 'low' : 'unsure';
    sets.push({i, plan: t.v, got: L.exact ? L.v : null, lo: L.lo, hi: L.hi, res});
  }
  const cnt = r => sets.filter(x => x.res === r).length;
  const of = sets.length, ok = cnt('ok'), low = cnt('low'), unsure = cnt('unsure');
  const assist = EQ[plan.eq]?.k === 'assist' || plan.wt === 'assist';
  const pv = [...new Set(sets.map(x => x.plan).filter(v => v != null))].map(fmt).join(', ');
  const gv = sets.filter(x => x.res !== 'missing' && x.res !== 'sub').map(x => x.got == null ? '?' : fmt(x.got)).join(', ');
  const ext = W.filter(x => x.L.kind === 'ext' && x.L.exact && x.L.unit === 'kg');
  return {plan: plan.w, ok, of, low, unsure, sets, done: ext.length ? Math.max(...ext.map(x => x.L.v)) : null,
    text: assist ? `помощь по плану в ${ok} из ${of} ${pl(of, 'подхода', 'подходов', 'подходов')} (план — не больше ${pv} кг помощи; сделано ${gv} кг)`
      : `вес по плану в ${ok} из ${of} ${pl(of, 'подхода', 'подходов', 'подходов')} (план ${pv} кг; сделано ${gv} кг)`};
}
const norm = x => x == null || x === 0 || x === 'norm' || x === '' || x === 'both' ? '' : String(x);

/** Сводка тренировки по программе: каждая ось отдельно, без единого процента. */
export function creditDay(rows) {
  const t = {rows: rows.length, full: 0, partial: 0, none: 0, setsDone: 0, setsPlan: 0, assigned: 0, subs: 0, condUnmet: 0, repsLow: 0};
  for (const r of rows) {
    t[r.status]++; t.setsDone += Math.min(r.sets.done, r.sets.plan); t.setsPlan += r.sets.plan;
    if (r.exercise.assigned) t.assigned++; if (r.exercise.kind === 'substitution' || r.exercise.kind === 'other_variant') t.subs++;
    if (r.cond?.unmet?.length) t.condUnmet++; if (r.reps && r.reps.ok < r.reps.of) t.repsLow++;
  }
  return t;
}

export function maxMatch(nq, nx, ok) {
  const own = Array(nx).fill(-1), got = Array(nq).fill(-1);
  const tryQ = (q, seen) => { for (let x = 0; x < nx; x++) { if (seen[x] || !ok(q, x)) continue; seen[x] = true; if (own[x] < 0 || tryQ(own[x], seen)) { own[x] = q; got[q] = x; return true; } } return false; };
  for (let q = 0; q < nq; q++) tryQ(q, Array(nx).fill(false));
  return got;
}
