// Пример дневника: выдуманные тренировки и замеры за ~3 месяца — для «Посмотреть на примере» (app/?demo)
// и для снимков лендинга (scripts/screenshots.cjs). Генератор детерминированный: одинаковый результат
// при одинаковых аргументах. end — дата последней записи (по умолчанию сегодня).
const GYMS = {ru: ['Фитнес-клуб', 'Дом'], en: ['Fitness club', 'Home'], de: ['Fitnessstudio', 'Zuhause']};
const PLAN = [
  ['Присед со штангой', 30, 2.5, 8, 'total'], ['Румынская тяга', 35, 2.5, 10, 'total'],
  ['Жим гантелей лёжа', 8, 1, 10, 'arm'], ['Тяга верхнего блока', 30, 2.5, 12, 'total'],
  ['Ягодичный мост', 40, 5, 10, 'total'], ['Выпады с гантелями', 6, 1, 10, 'arm'],
  ['Тяга гантели в наклоне', 8, 1, 10, 'arm'], ['Планка', null, 0, 45, 'total'],
];
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function demoData(lang = 'ru', end = new Date()) {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const gyms = GYMS[lang] || GYMS.en;
  const last = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  const start = new Date(last); start.setDate(start.getDate() - 96);
  const workouts = [], body = [];
  for (let k = 0; k < 30; k++) {
    const d = new Date(start); d.setDate(d.getDate() + Math.round(k * 3.3));
    const date = iso(d);
    const half = k % 2 ? PLAN.slice(4) : PLAN.slice(0, 4);
    const items = half.map(([ex, w0, dw, r0, wt]) => {
      const lvl = Math.floor(k / 4);
      const w = w0 == null ? null : Math.max(5, w0 + dw * lvl + (rnd() < .2 ? -dw : 0));
      return {ex, m: /блока/.test(ex), s: 3, r: w == null ? r0 + lvl * 5 : r0 + (rnd() < .3 ? 2 : 0), w, wt, l: '', v: '', n: ''};
    });
    workouts.push({id: 'w-' + date, date, gym: gyms[k % 5 === 4 ? 1 : 0], items});
  }
  for (let k = 0; k < 14; k++) {
    const d = new Date(start); d.setDate(d.getDate() + k * 7);
    const date = iso(d), t = k / 13;
    body.push({id: 'm-' + date, date, w: Math.round((64.5 - 3.6 * t + (rnd() - .5) * .6) * 10) / 10,
      waist: k % 2 ? null : Math.round((72 - 5 * t) * 2) / 2, hips: k % 2 ? null : Math.round((98 - 3 * t) * 2) / 2,
      thigh: k % 2 ? null : Math.round((56 - 2.5 * t) * 2) / 2, n: ''});
  }
  return {workouts, body, muscles: {}, machines: [], profile: {wgoal: 3}, food: [], water: {}};
}
