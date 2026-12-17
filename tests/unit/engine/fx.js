// Синтетические записи для тестов ядра. Данных владелицы здесь нет.
let n = 0;
export function rec(o = {}) {
  const {date = '2030-01-' + String(++n % 28 + 1).padStart(2, '0'), wid, gym = 'Зал А', fid = 'press', eq = 'db', machine = null,
    limbs = 'both', wt = 'total', nd = null, bar = null, cond = {}, sets, w = 10, r = 10, s = 3, i = 0, ...rest} = o;
  return {ref: {wid: wid || 'w-' + date, i}, date, gym, name: o.name || fid, fid, eq, machine, limbs,
    note: {wt, nd, bar}, cond, sets: sets || Array.from({length: s}, () => ({w, r})), ...rest};
}
export const S = (...a) => a.map(([w, r, x]) => ({w, r, ...(x || {})}));
/** Детерминированный генератор случайных чисел для тестов свойств. */
export function rng(seed) { let x = seed >>> 0 || 1; return () => ((x ^= x << 13, x ^= x >>> 17, x ^= x << 5) >>> 0) / 4294967296; }
