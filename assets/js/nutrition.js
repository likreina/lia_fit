// Питание: норма калорий по нескольким формулам, цель, БЖУ, вода, итоги периода.
// Все формулы дают оценку — фактический расход у людей отличается на ±10–15 %,
// поэтому итоги периода сравниваются с реальным изменением веса по замерам.

// 1 кг жировой ткани ≈ 7700 ккал: чистый жир — 9 ккал/г, но в жировой ткани
// есть вода и белок (≈ 85 % — липиды), отсюда принятые ~7700 ккал на килограмм.
import {saved, mergeFoods} from './content-items.js';

export const KCAL_PER_KG_FAT = 7700;

export const ACTIVITY = [
  [1.2, 'Минимальная', 'сидячая работа, без тренировок'],
  [1.375, 'Низкая', '1–3 тренировки в неделю'],
  [1.55, 'Средняя', '3–5 тренировок в неделю'],
  [1.725, 'Высокая', '6–7 тренировок в неделю'],
  [1.9, 'Очень высокая', 'тяжёлая физическая работа или 2 тренировки в день'],
];

export const GOALS = {lose: 'Похудение', keep: 'Поддержание веса', gain: 'Набор массы'};

export const FORMULAS = {
  mifflin: 'Миффлин — Сан Жеор',
  harris: 'Харрис — Бенедикт (пересмотр 1984)',
  katch: 'Кэтч — Макардл (нужен % жира)',
};

// Основной обмен (ккал/сутки). p: {sex: 'f'|'m', age, height (см), weight (кг), bf (% жира, необязательно)}
export function bmr(p, formula) {
  const {sex, age, height: h, weight: w, bf} = p;
  if (!(w > 0)) return null;
  switch (formula) {
    case 'mifflin':
      if (!(h > 0 && age > 0) || (sex !== 'm' && sex !== 'f')) return null;
      return 10 * w + 6.25 * h - 5 * age + (sex === 'm' ? 5 : -161);
    case 'harris':
      if (!(h > 0 && age > 0) || (sex !== 'm' && sex !== 'f')) return null;
      return sex === 'm' ? 88.362 + 13.397 * w + 4.799 * h - 5.677 * age : 447.593 + 9.247 * w + 3.098 * h - 4.330 * age;
    case 'katch':
      if (!(bf > 0 && bf < 70)) return null;
      return 370 + 21.6 * w * (1 - bf / 100);
    default: return null;
  }
}

// Полный расчёт нормы. p.goal, p.rate (кг в неделю), p.act (коэффициент), p.formula
export function plan(p) {
  const all = Object.fromEntries(Object.keys(FORMULAS).map(f => [f, bmr(p, f)]));
  const formula = all[p.formula] != null ? p.formula : (all.mifflin != null ? 'mifflin' : Object.keys(all).find(f => all[f] != null));
  const base = formula ? all[formula] : null;
  if (base == null) return {all, formula: null};
  const tdee = base * (p.act || 1.2);
  const rate = p.goal === 'keep' ? 0 : Math.abs(p.rate || 0);
  const delta = rate * KCAL_PER_KG_FAT / 7 * (p.goal === 'lose' ? -1 : p.goal === 'gain' ? 1 : 0);
  const target = tdee + delta;
  // БЖУ: белок 1,6–2,0 г/кг (больше при дефиците), жиры 0,9 г/кг, остальное — углеводы
  const w = p.weight;
  const protein = w * (p.goal === 'lose' ? 2 : 1.8), fat = w * .9;
  const carbs = Math.max(0, (target - protein * 4 - fat * 9) / 4);
  const warn = [];
  if (target < base) warn.push('Цель ниже основного обмена — так худеть тяжело и рискованно. Снизь темп.');
  if (p.goal === 'lose' && rate > w * .01) warn.push('Темп больше 1 % веса в неделю — высокий риск потерять мышцы.');
  if ((p.sex === 'm' || p.sex === 'f') && target < (p.sex === 'm' ? 1500 : 1200)) warn.push(`Меньше ${p.sex === 'm' ? 1500 : 1200} ккал в день без врача не рекомендуется.`);
  return {all, formula, bmr: base, tdee, delta, target, protein, fat, carbs, warn,
    weeksPerKg: rate ? 1 / rate : null};
}

// Норма воды: 30 мл на кг веса (распространённый ориентир) + 500 мл в день тренировки
export const waterNorm = (weight, trained) => weight > 0 ? Math.round((weight * 30 + (trained ? 500 : 0)) / 50) * 50 : null;

// Возраст по году рождения на дату
export const ageAt = (birthYear, iso) => birthYear ? +iso.slice(0, 4) - birthYear : null;

// Калории и БЖУ записи: на 100 г × граммы, либо только калории
export function entryTotals(e) {
  if (e.g > 0 && e.k100 != null) {
    const m = e.g / 100;
    // u — БЖУ неизвестны (пустое поле или нет в базе): в сумме 0, но показываем «нет данных», а не ноль
    return {kcal: e.k100 * m, p: (e.p100 || 0) * m, f: (e.f100 || 0) * m, c: (e.c100 || 0) * m, u: e.p100 == null || e.f100 == null || e.c100 == null};
  }
  return {kcal: e.kcal || 0, p: e.p || 0, f: e.f || 0, c: e.c || 0, u: e.p == null || e.f == null || e.c == null};
}

export function dayTotals(food, date) {
  const t = {kcal: 0, p: 0, f: 0, c: 0, n: 0, u: 0};
  for (const e of food) if (e.date === date) { const x = entryTotals(e); t.kcal += x.kcal; t.p += x.p; t.f += x.f; t.c += x.c; t.n++; if (x.u) t.u++; }
  return t;
}

// Итоги периода [from, to]: только дни, где есть записи еды, считаются «учтёнными»
export function periodSummary(food, water, from, to, target) {
  const days = [];
  for (let d = new Date(from + 'T00:00:00Z'); d.toISOString().slice(0, 10) <= to; d.setUTCDate(d.getUTCDate() + 1)) {
    const iso = d.toISOString().slice(0, 10), t = dayTotals(food, iso);
    days.push({d: iso, kcal: t.kcal, logged: t.n > 0, water: (water || {})[iso] || 0});
  }
  const logged = days.filter(x => x.logged);
  const sum = logged.reduce((s, x) => s + x.kcal, 0);
  const balance = target ? logged.reduce((s, x) => s + (x.kcal - target), 0) : null; // < 0 — дефицит
  return {days, logged: logged.length, avg: logged.length ? sum / logged.length : 0, sum, balance,
    fatKg: balance != null ? balance / KCAL_PER_KG_FAT : null};
}

// Изменение веса по замерам за период: первый замер в периоде (или последний до него) → последний в периоде
export function weightChange(B, from, to) {
  const L = (B || []).filter(m => m.w > 0).sort((a, b) => (a.date < b.date ? -1 : 1));
  const before = L.filter(m => m.date <= from).pop() || L.find(m => m.date >= from && m.date <= to);
  const last = L.filter(m => m.date <= to).pop();
  return before && last && last.date > before.date ? {from: before, to: last, kg: last.w - before.w} : null;
}

// Продукты: [название, ккал, белки, жиры, углеводы] на 100 г — примерные значения,
// на упаковке может отличаться. Пользователь всегда может ввести свои.
export const FOODS = [
  ['Куриная грудка, сырая', 113, 23.6, 1.9, 0.4], ['Куриная грудка, варёная', 150, 30, 3, 0],
  ['Куриное бедро без кожи, сырое', 125, 20, 5, 0], ['Индейка, филе, сырое', 112, 24, 1.5, 0],
  ['Говядина постная, сырая', 158, 21, 8, 0], ['Свинина постная, сырая', 142, 21, 6, 0],
  ['Фарш говяжий 15 %', 215, 18, 15, 0], ['Лосось, сырой', 208, 20, 13, 0], ['Треска, сырая', 82, 18, 0.7, 0],
  ['Тунец консервированный в с/с', 116, 26, 1, 0], ['Креветки варёные', 99, 24, 0.3, 0.2],
  ['Яйцо куриное', 155, 13, 11, 1.1], ['Белок яичный', 52, 11, 0.2, 0.7],
  ['Творог 0 %', 72, 16, 0.2, 1.8], ['Творог 5 %', 121, 17, 5, 1.8], ['Творог 9 %', 159, 16.7, 9, 2],
  ['Греческий йогурт 2 %', 73, 10, 2, 3.6], ['Йогурт натуральный 2,5 %', 60, 4.3, 2.5, 4.7],
  ['Кефир 1 %', 40, 3, 1, 4], ['Молоко 2,5 %', 52, 2.8, 2.5, 4.7], ['Сыр твёрдый', 360, 25, 28, 0],
  ['Моцарелла', 280, 22, 20, 2], ['Протеин (сывороточный)', 380, 75, 5, 8],
  ['Овсянка, сухая', 366, 12, 6, 60], ['Гречка, сухая', 343, 13, 3.4, 68], ['Гречка, варёная', 110, 4.2, 1.1, 21],
  ['Рис белый, сухой', 360, 7, 0.6, 79], ['Рис белый, варёный', 130, 2.7, 0.3, 28],
  ['Рис бурый, сухой', 362, 7.5, 2.7, 76], ['Булгур, сухой', 342, 12, 1.3, 76],
  ['Киноа, сухая', 368, 14, 6, 64], ['Макароны, сухие', 350, 12, 1.5, 71], ['Макароны, варёные', 150, 5.5, 0.9, 30],
  ['Хлеб цельнозерновой', 247, 13, 3.4, 41], ['Хлеб белый', 265, 9, 3.2, 49], ['Хлебцы', 300, 9, 2, 63],
  ['Картофель, варёный', 82, 2, 0.1, 18], ['Картофель, запечённый', 93, 2.5, 0.1, 21], ['Батат, запечённый', 90, 2, 0.2, 21],
  ['Фасоль варёная', 127, 8.7, 0.5, 23], ['Чечевица варёная', 116, 9, 0.4, 20], ['Нут варёный', 164, 8.9, 2.6, 27],
  ['Огурец', 15, 0.7, 0.1, 3.6], ['Помидор', 18, 0.9, 0.2, 3.9], ['Брокколи', 34, 2.8, 0.4, 7],
  ['Капуста белокочанная', 25, 1.3, 0.1, 6], ['Морковь', 41, 0.9, 0.2, 10], ['Перец сладкий', 26, 1, 0.3, 6],
  ['Шпинат', 23, 2.9, 0.4, 3.6], ['Салат листовой', 15, 1.4, 0.2, 2.9], ['Кабачок', 17, 1.2, 0.3, 3.1],
  ['Авокадо', 160, 2, 15, 9], ['Банан', 89, 1.1, 0.3, 23], ['Яблоко', 52, 0.3, 0.2, 14],
  ['Апельсин', 47, 0.9, 0.1, 12], ['Груша', 57, 0.4, 0.1, 15], ['Ягоды (смесь)', 50, 0.8, 0.3, 12],
  ['Виноград', 69, 0.7, 0.2, 18], ['Финики', 282, 2.5, 0.4, 75], ['Изюм', 299, 3, 0.5, 79],
  ['Масло оливковое', 884, 0, 100, 0], ['Масло сливочное 82 %', 748, 0.5, 82, 0.8],
  ['Арахисовая паста', 588, 25, 50, 20], ['Миндаль', 579, 21, 50, 22], ['Грецкий орех', 654, 15, 65, 14],
  ['Семена чиа', 486, 17, 31, 42], ['Мёд', 304, 0.3, 0, 82], ['Сахар', 400, 0, 0, 100],
  ['Шоколад тёмный 70 %', 598, 7.8, 43, 46], ['Шоколад молочный', 535, 7.7, 30, 59],
  ['Печенье', 450, 6, 18, 66], ['Мороженое пломбир', 230, 3.5, 15, 21], ['Пицца', 266, 11, 10, 33],
  ['Бургер', 250, 13, 11, 25], ['Картофель фри', 312, 3.4, 15, 41], ['Суши-роллы', 150, 6, 4, 23],
  ['Борщ', 50, 2, 2, 6], ['Куриный суп', 40, 3, 1.5, 3.5], ['Плов с курицей', 180, 8, 7, 22],
  ['Сырники', 220, 15, 9, 20], ['Блины', 230, 6, 9, 31], ['Омлет', 154, 11, 12, 1],
  ['Кофе с молоком (латте)', 54, 3, 2, 5], ['Сок апельсиновый', 45, 0.7, 0.2, 10], ['Кола', 42, 0, 0, 10.6],
  ['Пиво 4,5 %', 43, 0.5, 0, 3.6], ['Вино сухое', 85, 0.1, 0, 2.6],
  ['Лук репчатый', 40, 1.1, 0.1, 9.3], ['Мука пшеничная', 364, 10, 1, 76], ['Сметана 15 %', 160, 2.6, 15, 3.6],
  ['Сыр фета', 264, 14, 21, 4], ['Томаты в собственном соку', 20, 1, 0.2, 4], ['Тортилья пшеничная', 310, 8, 8, 52],
  ['Грибы шампиньоны', 22, 3.1, 0.3, 3.3], ['Свёкла варёная', 44, 1.7, 0.2, 10], ['Зелень (укроп, петрушка)', 40, 3, 0.6, 7],
  ['Лимон', 29, 1.1, 0.3, 9], ['Хумус', 166, 8, 10, 14],
  ['Горошек зелёный', 81, 5.4, 0.4, 14.5], ['Кукуруза консервированная', 82, 2.7, 1.2, 15], ['Цветная капуста', 25, 1.9, 0.3, 5],
  ['Тыква', 26, 1, 0.1, 6.5], ['Баклажан', 25, 1, 0.2, 6], ['Скумбрия, сырая', 205, 18.6, 13.9, 0], ['Минтай, сырой', 72, 15.9, 0.9, 0],
  ['Тофу', 76, 8, 4.8, 1.9], ['Кускус, сухой', 376, 12.8, 0.6, 77], ['Чеснок', 149, 6.4, 0.5, 33], ['Соевый соус', 53, 8, 0.6, 4.9],
  ['Тыквенные семечки', 559, 30, 49, 11],
];
// копия встроенного списка для админки и наложение записей из неё
export const BASE_FOODS = [...FOODS];
mergeFoods(FOODS, saved('food'));


export const MEALS = [['breakfast', 'Завтрак'], ['lunch', 'Обед'], ['dinner', 'Ужин'], ['snack', 'Перекусы']];

// Реальный расход по данным (как у MacroFactor, но без подписки): средние калории за период
// минус изменение веса по тренду (линейная регрессия замеров) × 7700 ккал/кг.
// Нужно ≥ 10 дней с записями еды и ≥ 2 замера веса, разнесённых хотя бы на 10 дней.
export function adaptiveTDEE(food, B, today, days = 21) {
  const from = new Date(today + 'T00:00:00Z'); from.setUTCDate(from.getUTCDate() - (days - 1));
  const f = from.toISOString().slice(0, 10);
  const byDay = {};
  for (const e of food) if (e.date >= f && e.date <= today) byDay[e.date] = (byDay[e.date] || 0) + entryTotals(e).kcal;
  const logged = Object.keys(byDay).length;
  const pts = (B || []).filter(m => m.w > 0 && m.date >= f && m.date <= today).map(m => [Date.parse(m.date) / 864e5, m.w]);
  if (logged < 10 || pts.length < 2) return {ok: false, logged, weighIns: pts.length, need: 'нужно ≥ 10 дней с записями еды и ≥ 2 замера веса за 3 недели'};
  const span = pts[pts.length - 1][0] - pts[0][0];
  if (Math.abs(span) < 10) return {ok: false, logged, weighIns: pts.length, need: 'между замерами веса должно пройти не меньше 10 дней'};
  const n = pts.length, mx = pts.reduce((s, p) => s + p[0], 0) / n, my = pts.reduce((s, p) => s + p[1], 0) / n;
  const slope = pts.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / pts.reduce((s, p) => s + (p[0] - mx) ** 2, 0); // кг в день
  const avg = Object.values(byDay).reduce((s, v) => s + v, 0) / logged;
  return {ok: true, tdee: avg - slope * KCAL_PER_KG_FAT, avg, slopeWeek: slope * 7, logged, weighIns: n};
}

// Рецепт: сумма ингредиентов (сырой вес) → на 100 г готового блюда и на порцию.
// Готовый вес (yieldG) учитывает уварку/ужарку; если не указан — равен сумме ингредиентов.
export function recipeTotals(r) {
  const sum = {kcal: 0, p: 0, f: 0, c: 0, g: 0};
  for (const it of r.items || []) {
    if (!(it.g > 0)) continue;
    const t = entryTotals(it);
    sum.kcal += t.kcal; sum.p += t.p; sum.f += t.f; sum.c += t.c; sum.g += it.g; if (t.u) sum.u = (sum.u || 0) + 1;
  }
  const total = r.yieldG > 0 ? r.yieldG : sum.g, serv = Math.max(1, Math.round(r.serv || 1));
  const k = total ? 100 / total : 0, r1 = x => Math.round(x * 10) / 10;
  return {...sum, total, serv, portion: total ? Math.round(total / serv) : 0,
    k100: r1(sum.kcal * k), p100: r1(sum.p * k), f100: r1(sum.f * k), c100: r1(sum.c * k)};
}
