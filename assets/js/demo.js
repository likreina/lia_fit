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
// продукты для примера рациона: название, ккал, Б, Ж, У на 100 г; [8] — свой рецепт
const FOOD = {
  ru: [['Овсянка, сухая', 366, 12, 6, 62], ['Творог 5 %', 121, 17, 5, 3], ['Гречка, варёная', 110, 4.2, 1.1, 21], ['Куриная грудка, варёная', 153, 30, 3.5, 0],
    ['Овощной салат', 40, 1.5, 2, 4], ['Лосось, запечённый', 200, 22, 12, 0], ['Картофель, запечённый', 93, 2.5, .1, 21], ['Греческий йогурт 2 %', 66, 10, 2, 3.6],
    ['Сырники в духовке', [{name: 'Творог 5 %', g: 400, k100: 121, p100: 17, f100: 5, c100: 3}, {name: 'Яйцо куриное', g: 55, k100: 143, p100: 12.6, f100: 9.5, c100: .7}, {name: 'Овсянка, сухая', g: 40, k100: 366, p100: 12, f100: 6, c100: 62}]]],
  en: [['Rolled oats, dry', 366, 12, 6, 62], ['Cottage cheese 5%', 121, 17, 5, 3], ['Buckwheat, cooked', 110, 4.2, 1.1, 21], ['Chicken breast, boiled', 153, 30, 3.5, 0],
    ['Vegetable salad', 40, 1.5, 2, 4], ['Salmon, baked', 200, 22, 12, 0], ['Potato, baked', 93, 2.5, .1, 21], ['Greek yogurt 2%', 66, 10, 2, 3.6],
    ['Baked cottage cheese pancakes', [{name: 'Cottage cheese 5%', g: 400, k100: 121, p100: 17, f100: 5, c100: 3}, {name: 'Egg', g: 55, k100: 143, p100: 12.6, f100: 9.5, c100: .7}, {name: 'Rolled oats, dry', g: 40, k100: 366, p100: 12, f100: 6, c100: 62}]]],
  de: [['Haferflocken, trocken', 366, 12, 6, 62], ['Hüttenkäse 5 %', 121, 17, 5, 3], ['Buchweizen, gekocht', 110, 4.2, 1.1, 21], ['Hähnchenbrust, gekocht', 153, 30, 3.5, 0],
    ['Gemüsesalat', 40, 1.5, 2, 4], ['Lachs, gebacken', 200, 22, 12, 0], ['Kartoffel, gebacken', 93, 2.5, .1, 21], ['Griechischer Joghurt 2 %', 66, 10, 2, 3.6],
    ['Quarkpfannkuchen aus dem Ofen', [{name: 'Hüttenkäse 5 %', g: 400, k100: 121, p100: 17, f100: 5, c100: 3}, {name: 'Ei', g: 55, k100: 143, p100: 12.6, f100: 9.5, c100: .7}, {name: 'Haferflocken, trocken', g: 40, k100: 366, p100: 12, f100: 6, c100: 62}]]],
};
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
    workouts.push({id: 'w-' + date, date, gym: gyms[k % 5 === 4 ? 1 : 0], sec: (48 + Math.round(rnd() * 16)) * 60 + Math.round(rnd() * 59), items});
  }
  for (let k = 0; k < 14; k++) {
    const d = new Date(start); d.setDate(d.getDate() + k * 7);
    const date = iso(d), t = k / 13;
    body.push({id: 'm-' + date, date, w: Math.round((64.5 - 3.6 * t + (rnd() - .5) * .6) * 10) / 10,
      waist: k % 2 ? null : Math.round((72 - 5 * t) * 2) / 2, hips: k % 2 ? null : Math.round((98 - 3 * t) * 2) / 2,
      thigh: k % 2 ? null : Math.round((56 - 2.5 * t) * 2) / 2, n: ''});
  }
  // бег: 12 пробежек — темп растёт, раз в неделю длинная; плавание: 6 тренировок в бассейне 25 м
  const acts = [], dd = (k, step, off) => { const d = new Date(start); d.setDate(d.getDate() + off + Math.round(k * step)); return d; };
  for (let k = 0; k < 12; k++) {
    const d = dd(k, 7.6, 2), date = iso(d), long = k % 3 === 2, km = long ? 7 + k * .2 : 4 + (k % 2) * .5, pace = 375 - k * 4 + Math.round(rnd() * 8);
    const sec = Math.round(km * pace), m = Math.round(km * 1000);
    acts.push({id: 'a-' + date + '-run', date, type: 'run', sport: 'run', min: Math.round(sec / 60), sec, lvl: long ? 'low' : 'mid', km: Math.round(km * 100) / 100,
      blocks: [{kind: 'intervals', items: [{m, s: sec}]}], rpe: long ? 6 : 5});
  }
  for (let k = 0; k < 6; k++) {
    const d = dd(k, 14.5, 5), date = iso(d), n = 8 + k * 2, per = 150 - k * 4;
    const items = [...Array(n)].map(() => ({m: 100, s: per + Math.round(rnd() * 6), style: 'free'}));
    if (k >= 2) items.splice(0, 0, {m: 200 + k * 100, s: Math.round((200 + k * 100) / 100 * (per + 12)), style: 'free'});
    const sec = items.reduce((a, x) => a + x.s, 0) + (n - 1) * 20;
    acts.push({id: 'a-' + date + '-swim', date, type: 'swim', sport: 'swim', min: Math.round(sec / 60), sec, lvl: 'mid', pool: 25, blocks: [{kind: 'intervals', items}], rpe: 5});
  }
  // велосипед и кроссфит: несколько простых записей (время, дистанция, интенсивность) — для ссылок с лендинга
  for (let k = 0; k < 4; k++) {
    const d = dd(k, 10, 4), date = iso(d), km = 18 + k * 3, sec = Math.round(km * (150 - k * 3));
    acts.push({id: 'a-' + date + '-bike', date, type: 'bike', sport: 'bike', min: Math.round(sec / 60), sec, lvl: 'mid', km, blocks: [{kind: 'intervals', items: [{m: km * 1000, s: sec}]}], rpe: 5});
  }
  for (let k = 0; k < 4; k++) {
    const d = dd(k, 9, 6), date = iso(d);
    acts.push({id: 'a-' + date + '-crossfit', date, type: 'crossfit', sport: 'crossfit', min: 20, sec: 1200, lvl: 'high', blocks: [], rpe: 8});
  }
  // питание за 21 день: завтрак, обед, ужин, перекус — по справочнику продуктов
  const food = [], water = {}, steps = {}, F = FOOD[lang] || FOOD.en;
  for (let i = -1; i < 21; i++) {
    const d = new Date(last); d.setDate(d.getDate() - i); const date = iso(d);
    const menu = (i < 0 ? M => M.slice(0, 2) : M => M)([['breakfast', 0, 60], ['breakfast', 1, 180], ['lunch', 2, 150], ['lunch', 3, 180], ['lunch', 4, 200], ['dinner', 5, 160], ['dinner', 6, 200], ['snack', 7, 150]]);
    menu.forEach(([meal, fi, g], j) => { const f = F[fi]; food.push({id: `f-${date}-${j}`, date, meal, name: f[0], g: Math.round(g * (.85 + rnd() * .3) / 5) * 5, k100: f[1], p100: f[2], f100: f[3], c100: f[4]}); });
    water[date] = i < 0 ? 500 : 1250 + Math.round(rnd() * 6) * 150;
  }
  for (let i = 0; i < 30; i++) { const d = new Date(last); d.setDate(d.getDate() - i); steps[iso(d)] = 6500 + Math.round(rnd() * 60) * 100; }
  const wLast = body[body.length - 1].w, name = lang === 'ru' ? 'Ягодицы и спина' : lang === 'de' ? 'Po und Rücken' : 'Glutes and back';
  const day = (n, L) => ({name: n, items: L.map(([ex, s, r]) => ({src: ex, ex, plan: [1, 2, 3, 4].map(() => ({s, r, raw: `${s}×${r}`}))}))});
  const pStart = new Date(last); pStart.setDate(pStart.getDate() - 13);
  const programs = [{id: 'pg-demo', name, src: 'text', start: iso(pStart), created: iso(pStart), weeks: 4, status: 'active',
    days: [day('A', PLAN.slice(0, 4).map(([ex, , , r]) => [ex, 3, r])), day('B', PLAN.slice(4).map(([ex, , , r]) => [ex, 3, r]))],
    done: []}];
  // отмечаем сделанными тренировки, похожие на дни программы: день — по совпавшим упражнениям, неделя — по порядку
  { const P = programs[0], used = new Set();
    for (const w of workouts.filter(x => x.date >= iso(pStart))) {
      const names = new Set((w.items || []).map(i => i.ex)), sc = P.days.map(d => d.items.filter(i => names.has(i.ex)).length), d = sc.indexOf(Math.max(...sc));
      if (!sc[d]) continue;
      let wk = 1; while (used.has(wk + ':' + d)) wk++;
      if (wk > P.weeks || P.done.length >= 3) break;
      used.add(wk + ':' + d); P.done.push({w: wk, d, wid: w.id, date: w.date});
    } }
  const profile = {wgoal: 3, sex: 'f', by: 1994, h: 168, w: wLast, act: 1.55, goal: 'lose', rate: .25, f: 'mifflin', exp: 'y1', mode: 'self', onb: iso(start),
    sports: [{id: 'strength', exp: 'y1', freq: 3, coach: false}, {id: 'run', exp: 'y1', freq: 2, coach: false, goal: '5 км за 27:00'}, {id: 'swim', exp: 'new', freq: 1, coach: false, goal: '1 км без остановки'}, {id: 'bike', exp: 'new', freq: 1, coach: false}, {id: 'crossfit', exp: 'new', freq: 1, coach: false}],
    goals: [{id: 'g-1', ex: 'Ягодичный мост', w: 70, r: 10}, {id: 'g-2', ex: 'Присед со штангой', w: 50, r: 8}, {id: 'g-3', ex: 'Румынская тяга', w: 55, r: 10}],
    acts, programs, steps, favEx: ['Ягодичный мост', 'Присед со штангой'],
    recipes: [{id: 'r-demo1', name: F[8][0], serv: 2, yieldG: 0, items: F[8][1]}]};
  return {workouts, body, muscles: {}, machines: [], profile, food, water};
}
