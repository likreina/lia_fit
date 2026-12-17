// P-4 (A1): тренировки за период без полного перебора дневника. Для массива дневника один раз строится
// порядок по дате; начало и конец окна находятся двоичным поиском, а результат возвращается в исходном
// порядке массива — суммы складываются в том же порядке, что и при W.filter, и совпадают до последнего знака.
// Инвалидирование: индекс хранится по ссылке на массив и сверяет длину и все ссылки на тренировки один раз
// за синхронный проход (как индекс рекордов P-1). Правка, удаление, архив и синхронизация дают новый массив
// или новую тренировку в нём — индекс строится заново.
const IX = new WeakMap();
let tick = 0, queued = false;
const pass = () => { if (!queued) { queued = true; queueMicrotask(() => { queued = false; tick++; }); } return tick; };
const lb = (a, d) => { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < d) lo = m + 1; else hi = m; } return lo; };
const ub = (a, d) => { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] <= d) lo = m + 1; else hi = m; } return lo; };

function index(W) {
  const c = IX.get(W), t = pass();
  if (c && c.refs.length === W.length && c.refs[W.length - 1] === W[W.length - 1] && (c.t === t || c.refs.every((x, i) => x === W[i]))) { c.t = t; return c; }
  const all = W.map((_, i) => i), und = all.filter(i => typeof W[i]?.date !== 'string');
  const ord = all.filter(i => typeof W[i]?.date === 'string').sort((a, b) => (W[a].date < W[b].date ? -1 : W[a].date > W[b].date ? 1 : a - b));
  const res = {refs: [...W], ord, und, dates: ord.map(i => W[i].date), t};
  IX.set(W, res);
  return res;
}

/** Тренировки с датой в [from, to] (пустая граница — без ограничения) в исходном порядке массива.
 *  Тренировки без даты-строки тоже возвращаются: вызывающий код решает о них своим условием, как и раньше. */
export function inDates(W, from = '', to = '') {
  if (!from && !to) return W;
  const X = index(W), a = from ? lb(X.dates, from) : 0, b = to ? ub(X.dates, to) : X.dates.length;
  const pos = (a < b ? X.ord.slice(a, b) : []).concat(X.und).sort((x, y) => x - y);
  return pos.map(i => W[i]);
}
