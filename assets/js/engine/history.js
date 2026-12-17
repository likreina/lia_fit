// История упражнения: одна на historyKey; внутри — группы сопоставимости и отметки изменений.
// Область (П-9): 'current' — без исторического импорта (arch); 'all' — вся история. Исключённое (excl) не входит никогда.
import {historyKey, compareKey, changes, resOf} from './identity.js';
import {loadOf, repsOf} from './load.js';

/**
 * @typedef {{L: import('./types.js').Load, r: number, side: string, w: number|null, t?: number, rir?: number, manual?: boolean, approx?: boolean, arch?: boolean}} Pt
 * @typedef {{date: string, wid: string, ck: string, arch: boolean, recs: import('./types.js').Rec[], sets: Array<{pts: Pt[], w: number|null, t?: number, rir?: number}>}} Session
 * @typedef {{ck: string, level: 'confirmed'|'presumed', sessions: Session[]}} Group
 * @typedef {{key: string, name: string, sessions: Session[], groups: Map<string, Group>, marks: Mark[]}} History
 * @typedef {{date: string, before: Session, after: Session, changes: ReturnType<typeof changes>}} Mark
 */

export const inScope = (rec, ctx = {}) => !rec.excl && (ctx.scope === 'all' || !rec.arch);
const byDate = (a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.ref.wid < b.ref.wid ? -1 : a.ref.wid > b.ref.wid ? 1 : a.ref.i - b.ref.i;

/** @param {import('./types.js').Rec[]} recs @param {import('./types.js').Ctx} [ctx] @returns {Map<string, History>} */
export function buildHistories(recs, ctx = {}) {
  const H = new Map();
  for (const rec of recs.filter(r => inScope(r, ctx)).sort(byDate)) addRec(H, rec, ctx);
  return H;
}
function addRec(H, rec, ctx) {
  const key = historyKey(rec), ck = compareKey(rec, ctx);
  let h = H.get(key);
  if (!h) H.set(key, h = {key, name: rec.name, sessions: [], groups: new Map(), marks: []});
  h.name = rec.name;
  let s = h.sessions.at(-1);
  if (!s || s.wid !== rec.ref.wid || s.ck !== ck) {
    const prev = s;
    s = {date: rec.date, wid: rec.ref.wid, ck, arch: !!rec.arch, recs: [], sets: []};
    h.sessions.push(s);
    if (!h.groups.has(ck)) h.groups.set(ck, {ck, level: resOf(rec, ctx).level, sessions: []});
    h.groups.get(ck).sessions.push(s);
    if (prev && prev.ck !== ck) h.marks.push({date: rec.date, before: prev, after: s, changes: changes(prev.recs[0], rec, ctx)});
  }
  s.recs.push(rec);
  for (const x of rec.sets) {
    if (x.warm) continue;
    const L = loadOf(rec, x, ctx);
    s.sets.push({w: x.w, t: x.t, rir: x.rir, manual: x.manual, pts: repsOf(rec, x).map(p => ({L, r: p.r, side: p.side, approx: p.approx, w: x.w, t: x.t, rir: x.rir}))});
  }
}

/**
 * Индекс с инкрементальными операциями (S1–S3). Любая последовательность операций должна давать
 * тот же результат, что полная перестройка из итогового набора записей (проверяется тестом свойств).
 * Перестраиваются только затронутые истории.
 */
export class Index {
  constructor(ctx = {}) { this.ctx = ctx; this.byWid = new Map(); this.H = new Map(); }
  /** Заменить все записи (полная перестройка) */
  replaceAll(recs) { this.byWid.clear(); for (const r of recs) (this.byWid.get(r.ref.wid) || this.byWid.set(r.ref.wid, []).get(r.ref.wid)).push(r); this.H = buildHistories(recs, this.ctx); return this; }
  /** Добавить или заменить тренировку целиком (добавление, правка, импорт, восстановление, применение правки) */
  upsertWorkout(wid, recs) { const old = this.byWid.get(wid) || []; if (recs.length) this.byWid.set(wid, recs); else this.byWid.delete(wid); return this.#rebuild([...old, ...recs].map(historyKey)); }
  deleteWorkout(wid) { return this.upsertWorkout(wid, []); }
  /** Синхронизация: новое состояние целиком; перестраиваются только изменившиеся тренировки */
  sync(recs, sig = r => JSON.stringify(r)) {
    const next = new Map(); for (const r of recs) (next.get(r.ref.wid) || next.set(r.ref.wid, []).get(r.ref.wid)).push(r);
    const keys = [];
    for (const [wid, rs] of next) { const o = this.byWid.get(wid); if (!o || o.length !== rs.length || o.some((r, i) => sig(r) !== sig(rs[i]))) { keys.push(...(o || []).map(historyKey), ...rs.map(historyKey)); this.byWid.set(wid, rs); } }
    for (const [wid, o] of this.byWid) if (!next.has(wid)) { keys.push(...o.map(historyKey)); this.byWid.delete(wid); }
    return this.#rebuild(keys);
  }
  all() { return [...this.byWid.values()].flat(); }
  #rebuild(keys) {
    const K = new Set(keys);
    for (const k of K) this.H.delete(k);
    const part = buildHistories(this.all().filter(r => K.has(historyKey(r))), this.ctx);
    for (const [k, h] of part) this.H.set(k, h);
    return K;
  }
}

/** Каноническое представление историй для сравнения инкремента и полной перестройки. */
export function snapshot(H) {
  return [...H.keys()].sort().map(k => {
    const h = H.get(k);
    return [k, h.name, h.sessions.map(s => [s.date, s.wid, s.ck, s.sets.map(x => x.pts.map(p => [p.L.v, p.L.lo, p.L.hi, p.r, p.side]))]),
      [...h.groups.keys()].sort().map(ck => [ck, h.groups.get(ck).level, h.groups.get(ck).sessions.length]), h.marks.map(m => [m.date, m.changes.map(c => c.dim)])];
  });
}
