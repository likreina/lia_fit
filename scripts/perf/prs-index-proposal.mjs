// A1 · предложение оптимизации рекордов (P-1): индекс истории с префиксными максимумами.
// Прототип вне core.js (core.js — зона согласования с Codex). Результат обязан совпадать с core.prsOf
// на любом дневнике: это проверяет tests/unit/a1-perf.test.js. Сложность вызова: O(k · log N) вместо O(k · N).
import {workoutFacts, ndAmb, asExt, e1s, E1_MAX} from '../../assets/js/core.js';
import {compKey, isAssistW} from '../../assets/js/exercises.js';

const IX = new WeakMap();
const lb = (a, d) => { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < d) lo = m + 1; else hi = m; } return lo; };
function index(W) {
  const c = IX.get(W); if (c && c.n === W.length && c.last === W[W.length - 1]) return c.m;
  const m = new Map();
  for (const x of W) for (const i of (x.items || []).flatMap(workoutFacts)) {
    if (i.wu) continue;
    const ck = compKey(i, x.gym); let L = m.get(ck); if (!L) m.set(ck, L = {raw: []}); L.raw.push({date: x.date, i});
  }
  for (const L of m.values()) {
    L.raw.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    L.rawDates = L.raw.map(e => e.date);
    const ok = L.raw.filter(e => !ndAmb(e.i)).map(e => ({date: e.date, i: asExt(e.i)}));
    L.dates = ok.map(e => e.date); L.ok = ok.map(e => e.i);
    let e1 = 0, r = 0, anyW = false; L.e1 = []; L.r = []; L.anyW = [];
    for (const i of L.ok) { e1 = Math.max(e1, e1s(i.w, i.r) || 0); r = Math.max(r, i.r || 0); anyW ||= i.w > 0; L.e1.push(e1); L.r.push(r); L.anyW.push(anyW); }
  }
  IX.set(W, {n: W.length, last: W[W.length - 1], m});
  return m;
}
export function prsOfIndexed(W, w) {
  const res = [], IXm = index(W);
  for (const it0 of (w.items || []).flatMap(workoutFacts)) {
    if (it0.wu || ndAmb(it0)) continue;
    const asW = isAssistW(it0), it = asW ? {...it0, w: 0} : asExt(it0), ck = compKey(it0, w.gym), L = IXm.get(ck);
    if (!L) continue;
    if (asW) {   // гравитрон: история короче, сохраняем ту же логику по префиксу
      const a = +it0.w || 0, prev = L.raw.slice(0, lb(L.rawDates, w.date)).map(e => e.i).filter(i => i.r > 0);
      if (!prev.length || !(it0.r > 0)) continue;
      const harder = prev.filter(i => i.r >= it0.r), eq = prev.filter(i => (+i.w || 0) >= a);
      if (harder.length && a < Math.min(...harder.map(i => +i.w || 0))) res.push({...it, aw: a, kind: 'assist', prev: Math.min(...harder.map(i => +i.w || 0))});
      else if (eq.length && it0.r > Math.max(...eq.map(i => i.r))) res.push({...it, aw: a, kind: 'reps', prev: Math.max(...eq.map(i => i.r))});
      continue;
    }
    const k = lb(L.dates, w.date);
    if (!k) continue;
    if (it.w > 0 && it.r <= E1_MAX) { const best = L.e1[k - 1], cur = e1s(it.w, it.r); if (best > 0 && cur > best + 1e-9) res.push({...it, kind: 'e1', prev: best}); }
    else if (it.w > 0 && it.r > E1_MAX) { let best = 0; for (let j = 0; j < k; j++) { const i = L.ok[j]; if (i.r >= it.r && (i.w || 0) > best) best = i.w || 0; } if (best > 0 && it.w > best) res.push({...it, kind: 'end', prev: best}); }
    else if (!L.anyW[k - 1]) { const best = L.r[k - 1]; if (it.r > best) res.push({...it, kind: 'reps', prev: best}); }
  }
  return res;
}
