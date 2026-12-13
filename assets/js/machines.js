// Сопротивление тренажёров: реальная нагрузка = начальный вес + вес на табло × передаточное число.
// Тренажёр записывается за залом один раз — дальше подставляется сам.

export const TYPES = {
  smith:    {n: 'Смит', base: 15, k: 1, hint: 'Начальный вес — вес грифа. У Смита с противовесом он близок к нулю.'},
  legpress: {n: 'Жим ногами (с блинами)', base: 50, k: 1, hint: 'Начальный вес — вес пустой платформы (обычно 45–75 кг).'},
  hack:     {n: 'Гакк-машина', base: 40, k: 1, hint: 'Начальный вес — вес пустой каретки.'},
  cable:    {n: 'Блок / кроссовер', base: 0, k: .5, hint: 'Чаще всего 2:1 — на табло 20 кг, реально 10 кг. Смотри табличку на тренажёре.'},
  stack:    {n: 'Блочный тренажёр (стек)', base: 0, k: 1, hint: 'Обычно вес на табло и есть нагрузка (1:1).'},
  lever:    {n: 'Рычажный (с блинами)', base: 0, k: 1, hint: 'Начальный вес — сопротивление пустого рычага, если известно.'},
};

/** @type {[number, string][]} */
export const RATIOS = [[1, '1:1 — вес на табло'], [.5, '2:1 — половина'], [1 / 3, '3:1 — треть'], [.25, '4:1 — четверть']];

// Известные значения по фирмам. src — откуда цифра; всё, кроме данных производителя, — оценка,
// поэтому в интерфейсе всегда подсказка «проверь табличку на тренажёре».
export const BRANDS = ['Hammer Strength', 'Life Fitness', 'Technogym', 'Matrix', 'Precor', 'Cybex', 'Panatta', 'Gym80', 'Nautilus', 'Body-Solid', 'Другая'];
export const PRESETS = [
  {brand: 'Hammer Strength', mt: 'legpress', base: 53, src: 'производитель: стартовое сопротивление линейного жима ногами 53 кг'},
  {brand: 'Hammer Strength', mt: 'smith', base: 13.6, src: 'обзоры: гриф ≈ 30 lb'},
  {brand: 'Life Fitness', mt: 'smith', base: 9, src: 'обзоры: Signature Series ≈ 20 lb'},
  {brand: 'Matrix', mt: 'smith', base: 2.7, src: 'обзоры: гриф с противовесом ≈ 6 lb'},
  {brand: 'Cybex', mt: 'legpress', base: 57, src: 'обзоры: платформа ≈ 125 lb'},
];

// Значения по умолчанию для фирмы и вида: известная цифра или типичная для вида
export function presetFor(brand, mt) {
  const t = TYPES[mt] || TYPES.stack, p = PRESETS.find(x => x.brand === brand && x.mt === mt);
  return {base: p ? p.base : t.base, k: t.k, src: p ? p.src : 'типичное значение для этого вида тренажёра'};
}

// Реальная нагрузка подхода, кг. Без тренажёра — вес как записан.
export function realLoad(w, mach) {
  if (!mach) return w;
  return Math.round(((mach.base || 0) + (mach.k ?? 1) * (w || 0)) * 100) / 100;
}

export const ratioTxt = k => (RATIOS.find(([v]) => Math.abs(v - k) < 1e-6) || [0, `×${k}`])[1].split(' — ')[0];
export const machineName = m => [m.brand && m.brand !== 'Другая' ? m.brand : '', m.model || (TYPES[m.mt] || {}).n].filter(Boolean).join(' · ');

// Какой тренажёр подставить: последний, на котором делали это упражнение в этом зале
export function lastMachine(W, ex, gym) {
  let best = null;
  for (const w of W) if (w.gym === gym) for (const it of w.items || []) if (it.ex === ex && it.mc && (!best || w.date > best.date)) best = {date: w.date, mc: it.mc};
  return best ? best.mc : null;
}
