// A1 · генератор искусственных дневников для замеров производительности.
// Детерминированный (свой ГСЧ с зерном), только выдуманные данные: никаких записей владелицы.
const EX = [
  ['Жим штанги лёжа', {w: 40, step: 2.5, wt: 'total'}], ['Присед со штангой', {w: 50, step: 2.5, wt: 'total', pyr: true}],
  ['Румынская тяга', {w: 40, step: 2.5, wt: 'total'}], ['Жим гантелей лёжа', {w: 10, step: 1, wt: 'arm', nd: 2}],
  ['Жим гантелей сидя', {w: 8, step: 1, wt: 'arm', nd: 2}], ['Тяга гантели в наклоне', {w: 12, step: 1, wt: 'arm', nd: 1}],
  ['Болгарские выпады', {w: 10, step: 1, wt: 'arm', sp: 1}], ['Выпады с гантелями', {w: 8, step: 1, wt: 'arm'}],
  ['Тяга верхнего блока', {w: 35, step: 2.5, wt: 'total', m: true}], ['Тяга горизонтального блока', {w: 30, step: 2.5, wt: 'total', m: true}],
  ['Жим ногами', {w: 80, step: 5, wt: 'total', m: true}], ['Разгибания на квадрицепс', {w: 30, step: 2.5, wt: 'total', m: true}],
  ['Сгибания голени лежа', {w: 25, step: 2.5, wt: 'total', m: true}], ['Боковые отведения', {w: 4, step: 1, wt: 'arm', nd: 2}],
  ['Сгибания на бицепс', {w: 6, step: 1, wt: 'arm', nd: 2}], ['Разгибания на трицепс', {w: 15, step: 2.5, wt: 'total', m: true}],
  ['Ягодичный мост', {w: 40, step: 5, wt: 'total'}], ['Подтягивания в гравитроне', {w: 35, step: -2.5, assist: true}],
  ['Подтягивания с резинкой', {band: true}], ['Отжимания', {bw: true}], ['Планка', {bw: true, sec: true}], ['Гиперэкстензия', {bw: true}],
];
export function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); }
const iso = d => new Date(d).toISOString().slice(0, 10);

/** Дневник из n тренировок ~4 раза в неделю с 2015-01-05; 6–8 упражнений, пирамиды, разминка, архив, два зала. */
export function syntheticDiary(n, seed = 7) {
  const R = rng(seed), W = [], level = {};
  let t = Date.UTC(2015, 0, 5);
  for (let k = 0; k < n; k++) {
    t += (R() < 0.3 ? 2 : 1) * 864e5 + (R() < 0.5 ? 864e5 : 0);
    const gym = R() < 0.85 ? 'Зал A' : 'Зал B', items = [];
    const pick = [...EX].sort(() => R() - 0.5).slice(0, 6 + Math.floor(R() * 3));
    for (const [ex, p] of pick) {
      const lv = level[ex] = (level[ex] ?? 0) + (R() < 0.15 ? 1 : 0) - (R() < 0.04 ? 1 : 0);
      const r = p.sec ? 45 + 15 * Math.floor(R() * 3) : 6 + Math.floor(R() * 7), s = 3 + Math.floor(R() * 2);
      if (p.bw || p.band) { items.push({ex, s, r, ...(p.band ? {band: 'red'} : {})}); continue; }
      const w = Math.max(p.step > 0 ? p.step : 5, p.w + lv * p.step);
      const it = {ex, s, r, w, wt: p.wt, ...(p.nd ? {nd: p.nd} : {}), ...(p.sp ? {sp: 1, st: 1} : {}), ...(p.m ? {m: true} : {})};
      if (p.pyr && R() < 0.5) it.sets = [{w: Math.round(w * 0.5), r: 10, k: 'w'}, {w, r: 8}, {w: w + 5, r: 6}, {w: w + 10, r: 4}];
      if (!p.assist && R() < 0.1) items.push({ex, s: 1, r: 10, w: Math.round(w * 0.5), wt: p.wt, wu: true});
      items.push(it);
    }
    W.push({id: `syn-${seed}-${k}`, date: iso(t), gym, items, ...(R() < 0.02 ? {arch: true} : {})});
  }
  return W;
}

/** Программа на 8 недель × 3 дня по первым тренировкам последних 24 записей дневника. */
export function syntheticProgram(W) {
  const last = W.filter(w => !w.arch).slice(-24), days = [0, 1, 2].map(d => ({name: 'День ' + (d + 1), items: last[d].items.filter(i => !i.wu).slice(0, 5)
    .map((i, j) => ({id: `p${d}-${j}`, ex: i.ex, ...(i.w ? {w: i.w} : {}), plan: [{s: 3, r: i.r, raw: `3×${i.r}`}]}))}));
  return {id: 'syn-prog', name: 'Синтетическая программа', weeks: 8, start: last[0].date, days,
    done: last.map((w, k) => ({w: Math.floor(k / 3) + 1, d: k % 3, wid: w.id, date: w.date}))};
}
