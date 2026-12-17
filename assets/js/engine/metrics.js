// Независимые показатели прогресса (CALC-SPEC §5). Никаких сводных баллов и общего процента.
// Рекорды и огибающая — факты; ≈1ПМ — предварительная оценка, а не главный показатель.
import {n as fmt} from './load.js';

export const E1_MAX = 10;
/** Brzycki только для 1–10 повторений. */
export const brzycki = (L, r) => L > 0 && r >= 1 && r <= E1_MAX ? L * 36 / (37 - r) : null;

/**
 * Оценка 1ПМ по подходу. Без RIR/RPE — «оценка по выполненному подходу» (это нижняя граница: подход мог быть не до отказа).
 * С RIR — по повторениям до отказа (r + RIR), если это ≤ 10.
 */
export function e1rmOfPt(p) {
  if (p.L.kind !== 'ext' || !p.L.exact) return null;
  const rir = p.rir ?? (p.rpe != null ? 10 - p.rpe : null);
  if (rir != null) { const rr = p.r + rir, v = brzycki(p.L.v, rr); return v && {v, r: p.r, rir, basis: `с учётом запаса ${rir} повт.`, unit: p.L.unit}; }
  const v = brzycki(p.L.v, p.r);
  return v && {v, r: p.r, basis: 'оценка по выполненному подходу', unit: p.L.unit};
}

const pts = sessions => sessions.flatMap(s => s.sets.flatMap(x => x.pts.map(p => ({...p, date: s.date, arch: s.arch}))));
const assistOfPts = P => P.length > 0 && P.every(p => p.L.kind === 'assist');

/**
 * Рекорды по области (П-9): {scope: 'all'|'current'|'period'|'program', from?, to?, wids?}.
 *  all      — вся история, включая исторический импорт;
 *  current  — без исторического импорта (для рабочего веса);
 *  period   — даты from..to;  program — тренировки программы (wids).
 * Исключённые записи сюда не попадают раньше — на этапе построения истории.
 */
export function scopeSessions(sessions, sc = {scope: 'all'}) {
  if (sc.scope === 'current') return sessions.filter(s => !s.arch);
  if (sc.scope === 'period') return sessions.filter(s => s.date >= sc.from && s.date <= sc.to);
  if (sc.scope === 'program') return sessions.filter(s => sc.wids.has(s.wid));
  return sessions;
}

/** R(r): точный рекорд — max L при ровно r повторениях (для помощи — min помощь). */
export function exactRecords(sessions) {
  const m = new Map();
  for (const p of pts(sessions)) {
    if (!p.L.exact || p.r <= 0) continue;
    const a = p.L.kind === 'assist';
    if (!a && !(p.L.kind === 'ext' && p.L.v > 0)) continue;
    const c = m.get(p.r);
    if (!c || (a ? p.L.v < c.v : p.L.v > c.v)) m.set(p.r, {v: p.L.v, date: p.date, assist: a, unit: p.L.unit, arch: p.arch});
  }
  return m;
}
/** E(r): максимум при r и более повторениях — факт, а не «максимум возможного». */
export function envelope(sessions) {
  const R = exactRecords(sessions), rs = [...R.keys()].sort((a, b) => b - a), out = [];
  let best = null;
  for (const r of rs) { const c = R.get(r); if (!best || (c.assist ? c.v < best.v : c.v > best.v)) best = {...c, exactAt: r}; out.push({r, ...best}); }
  return out.reverse();
}
export const envAt = (env, r) => env.find(x => x.r >= r)?.v ?? null;

/** Лучшая оценка 1ПМ по сессиям. */
export function e1rmOf(sessions) {
  let b = null;
  for (const p of pts(sessions)) { const e = e1rmOfPt(p); if (e && (!b || e.v > b.v)) b = {...e, date: p.date, L: p.L.v}; }
  return b;
}

/** Показатели одной сессии — каждый отдельно. */
export function sessionStats(s) {
  const P = s.sets.flatMap(x => x.pts), ext = P.filter(p => p.L.kind === 'ext'), as = P.filter(p => p.L.kind === 'assist');
  const exKg = ext.filter(p => p.L.exact && p.L.unit === 'kg');
  return {
    sets: s.sets.length, reps: P.reduce((t, p) => t + p.r, 0), maxReps: Math.max(0, ...P.map(p => p.r)),
    topL: ext.some(p => p.L.exact) ? Math.max(...ext.filter(p => p.L.exact).map(p => p.L.v)) : null,
    unit: ext[0]?.L.unit || 'kg',
    minAssist: as.length ? Math.min(...as.map(p => p.L.v)) : null,
    hold: Math.max(0, ...s.sets.map(x => +x.t || 0)) || null,
    tonnageKg: ext.length && exKg.length === ext.length ? exKg.reduce((t, p) => t + p.L.v * p.r, 0) : null,
    unsure: ext.filter(p => !p.L.exact).length,
  };
}

/**
 * Прогресс внутри одной группы сопоставимости — набор независимых фактов (CALC-SPEC §5).
 * Основа — огибающая рекордов E(r): подтверждённый вес на r и более повторений.
 * Снижение по огибающей показывается только там, где в последней тренировке была попытка ровно на это число
 * повторений: отсутствие попытки не считается снижением (E3).
 * Тоннаж, число повторений и оценка максимальной силы — отдельные факты, без общего вывода.
 * @returns {Array<{kind: string, dir: 1|0|-1, text: string, prelim?: boolean}>}
 */
export function progressFacts(group) {
  const S = group.sessions || group;
  if (S.length < 2) return [{kind: 'none', dir: 0, text: 'одна тренировка в этих условиях — сравнивать не с чем'}];
  const A = S[0], B = S.at(-1), out = [], prelim = group.level === 'presumed';
  const RA = exactRecords([A]), RB = exactRecords([B]), assist = assistOfPts(pts([A]));
  const EA = envelope([A]), EB = envelope([B]);
  if (EA.length && EB.length && EA[0].unit === EB[0].unit) {
    const maxA = Math.max(...RA.keys()), maxB = Math.max(...RB.keys()), top = Math.min(maxA, maxB);
    const rs = [...new Set([...RA.keys(), ...RB.keys()])].filter(r => r <= top).sort((a, b) => b - a);
    const seen = new Set();
    for (const r of rs) {
      const a = envAt(EA, r), b = envAt(EB, r);
      if (a == null || b == null || a === b) continue;
      const better = assist ? b < a : b > a;
      if (!better && !RB.has(r)) continue;                 // нет попытки на это число — не снижение
      const key = a + '>' + b; if (seen.has(key)) continue; seen.add(key);
      const exact = RA.has(r) && RB.has(r) && RA.get(r).v === a && RB.get(r).v === b && !rs.some(x => x > r && envAt(EA, x) === a && envAt(EB, x) === b);
      const what = assist ? 'помощь ' : '';
      const p = !assist && EA[0].unit === 'kg' && a > 0 ? ` (${pct(b / a - 1)})` : '';
      out.push({kind: assist ? 'assist' : 'weight', dir: better ? 1 : -1, prelim,
        text: exact ? `${r} повт.: ${what}${fmt(a)} → ${fmt(b)}${unitT(EA[0].unit)}` : `подтверждённый ${assist ? 'уровень помощи' : 'рабочий вес'} на ${r}+ повт.: ${fmt(a)} → ${fmt(b)}${unitT(EA[0].unit)}${p}`});
    }
  }
  const sa = sessionStats(A), sb = sessionStats(B);
  if (!assist && sa.topL != null && sb.topL != null) {
    if (sa.tonnageKg != null && sb.tonnageKg != null) out.push(sa.tonnageKg === sb.tonnageKg
      ? {kind: 'volume', dir: 0, text: `тоннаж не изменился: ${fmt(sb.tonnageKg)} кг`}
      : {kind: 'volume', dir: Math.sign(sb.tonnageKg - sa.tonnageKg), text: `тоннаж ${fmt(sa.tonnageKg)} → ${fmt(sb.tonnageKg)} кг`});
    if (sa.reps !== sb.reps) out.push({kind: 'reps', dir: Math.sign(sb.reps - sa.reps), text: `повторений всего: ${sa.reps} → ${sb.reps}`});
    // повторения на верхнем весе — только подходы на этом весе, а не сумма всей тренировки (пирамиды)
    if (sa.topL === sb.topL) { const ra = repsAt(A, sa.topL), rb = repsAt(B, sb.topL); if (ra !== rb) out.push({kind: 'topReps', dir: Math.sign(rb - ra), text: `повторений на верхнем весе ${fmt(sb.topL)}${unitT(sa.unit)}: ${ra} → ${rb}`}); }
    const a = e1rmOf([A]), b = e1rmOf([B]);
    if (a && b && a.unit === 'kg' && b.unit === 'kg') out.push({kind: 'e1rm', dir: Math.sign(Math.round(b.v - a.v)), text: `≈1ПМ ${fmt(Math.round(a.v))} → ${fmt(Math.round(b.v))}${unitT(a.unit)} (${b.basis})`, prelim: true});
    else if (sa.unit === 'kg') out.push({kind: 'e1rm', dir: 0, text: 'прирост максимальной силы не определён: оценка 1ПМ считается только по подходам 1–10 повторений'});
  }
  if (assist) {
    // гравитрон: меньше помощи — тяжелее; повторения и подходы — отдельными фактами (П-5)
    if (sa.minAssist != null && sb.minAssist != null && sa.minAssist !== sb.minAssist && !out.some(x => x.kind === 'assist')) out.push({kind: 'assist', dir: sb.minAssist < sa.minAssist ? 1 : -1, text: `наименьшая помощь: ${fmt(sa.minAssist)} → ${fmt(sb.minAssist)}${unitT(A.sets[0]?.pts[0]?.L.unit)}`, prelim});
    out.push(...bodyweightFacts(A, B));
  } else if (sa.topL == null && sb.topL == null) out.push(...bodyweightFacts(A, B));
  if (!out.length) out.push({kind: 'same', dir: 0, text: 'показатели не изменились'});
  return out;
}
// First versus last comparable workout; separate criteria, never an aggregate score.
export function strengthComparison(group) {
  const S=group.sessions||[];
  if (S.length<2) return [];
  const A=S[0], B=S.at(-1), a=exactRecords([A]), b=exactRecords([B]), out=[];
  if (assistOfPts(pts([A])) || assistOfPts(pts([B]))) return out;
  const add=(kind,x,y,reps)=>{if(Number.isFinite(x)&&x>0&&Number.isFinite(y)&&y>0)out.push({kind,from:x,to:y,pct:y/x-1,reps});};
  const ea=e1rmOf([A]), eb=e1rmOf([B]);
  if (ea?.unit==='kg' && eb?.unit==='kg') add('max',ea.v,eb.v);
  const matching=[...a.keys()].filter(r=>a.get(r)?.unit==='kg'&&b.get(r)?.unit==='kg').sort((x,y)=>y-x)[0];
  if (matching>0) add('work',a.get(matching).v,b.get(matching).v,matching);
  else if (!out.length) {
    const top=M=>[...M].filter(([,x])=>x.unit==='kg').sort((x,y)=>y[1].v-x[1].v||y[0]-x[0])[0];
    const x=top(a),y=top(b);
    if (x&&y) add('set',x[1].v,y[1].v,`${x[0]} → ${y[0]}`);
  }
  add('volume',sessionStats(A).tonnageKg,sessionStats(B).tonnageKg);
  return out;
}

/** Повторения только в подходах на данном весе (по точной нагрузке). */
export const repsAt = (s, L) => s.sets.flatMap(x => x.pts).filter(p => p.L.exact && p.L.v === L).reduce((t, p) => t + p.r, 0);
const unitT = u => u === 'rec' ? ' (ед. тренажёра)' : ' кг';

/** Свой вес (П-11): подходы, повторения, удержание — тоннаж 0 не означает «нет работы». */
export function bodyweightFacts(A, B) {
  const a = sessionStats(A), b = sessionStats(B), out = [];
  if (a.reps !== b.reps) out.push({kind: 'reps', dir: Math.sign(b.reps - a.reps), text: `повторений всего: ${a.reps} → ${b.reps}`});
  if (a.maxReps !== b.maxReps) out.push({kind: 'maxReps', dir: Math.sign(b.maxReps - a.maxReps), text: `лучший подход: ${a.maxReps} → ${b.maxReps} повт.`});
  if (a.hold || b.hold) out.push({kind: 'hold', dir: Math.sign((b.hold || 0) - (a.hold || 0)), text: `удержание: ${a.hold || 0} → ${b.hold || 0} с`});
  if (a.sets !== b.sets) out.push({kind: 'sets', dir: 0, text: `подходов: ${a.sets} → ${b.sets}`});
  return out;
}

/**
 * Гравитрон (П-5). Основные показатели: помощь, повторения, подходы. Нагрузка «масса − помощь» —
 * только приближение и только если масса тела измерена не дальше 14 дней от тренировки.
 */
export function assistFacts(session, ctx = {}) {
  const st = sessionStats(session), out = {assist: st.minAssist, reps: st.reps, maxReps: st.maxReps, sets: st.sets, approx: null};
  const bw = ctx.bodyOn?.(session.date);
  if (bw && st.minAssist != null && Math.abs(days(bw.date, session.date)) <= 14) out.approx = {kg: Math.max(0, bw.kg - st.minAssist), bwDate: bw.date, text: `≈${fmt(Math.max(0, bw.kg - st.minAssist))} кг (масса тела ${fmt(bw.kg)} кг на ${bw.date}; приближение)`};
  return out;
}
export const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

/**
 * Отметка смены условий (П-6): факты рядом и качественные изменения, без общего вывода о силе.
 * «Рабочий вес: 12,5 → 15 кг (+20%) · Повторения: 10 → 10 · Амплитуда увеличена».
 * Процент веса — только при одной единице измерения и одном источнике сопротивления.
 */
export function markLines(mark) {
  const a = sessionStats(mark.before), b = sessionStats(mark.after), lines = [];
  // процент — только для килограммов, одного источника сопротивления и одного изменённого условия;
  // показания разных тренажёров (в т. ч. лёжа/сидя) в процентах не сравниваются
  const showPct = a.unit === 'kg' && b.unit === 'kg' && mark.changes.length === 1 && !mark.changes.some(c => c.dim === 'eq' || c.dim === 'res');
  if (a.topL != null && b.topL != null) lines.push(`Рабочий вес: ${fmt(a.topL)} → ${fmt(b.topL)}${unitT(b.unit)}` + (showPct && a.topL > 0 && a.topL !== b.topL ? ` (${pct(b.topL / a.topL - 1)})` : ''));
  else if (a.minAssist != null || b.minAssist != null) lines.push(`Помощь: ${fmt(a.minAssist)} → ${fmt(b.minAssist)} кг`);
  else if (a.unsure || b.unsure) lines.push('Рабочий вес: требует уточнения');
  lines.push(`Повторения: ${a.maxReps} → ${b.maxReps}`);
  for (const c of mark.changes) lines.push(c.text);
  if (mark.changes.length > 1) lines.push('Изменилось несколько условий — общий вывод о силе не делается');
  return lines;
}
const pct = x => (x > 0 ? '+' : '') + Math.round(x * 100) + '%';
