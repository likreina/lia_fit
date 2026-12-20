import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bmr, plan, waterNorm, entryTotals, dayTotals, periodSummary, weightChange, FOODS, KCAL_PER_KG_FAT} from '../../assets/js/nutrition.js';

const p = {sex: 'f', age: 30, height: 165, weight: 60};

test('формулы основного обмена', () => {
  assert.equal(bmr(p, 'mifflin'), 10 * 60 + 6.25 * 165 - 5 * 30 - 161);
  assert.equal(bmr({...p, sex: 'm'}, 'mifflin'), 10 * 60 + 6.25 * 165 - 5 * 30 + 5);
  assert.ok(Math.abs(bmr(p, 'harris') - (447.593 + 9.247 * 60 + 3.098 * 165 - 4.330 * 30)) < 1e-9);
  assert.equal(bmr(p, 'katch'), null, 'без % жира Кэтч — Макардл не считается');
  assert.ok(Math.abs(bmr({...p, bf: 25}, 'katch') - (370 + 21.6 * 45)) < 1e-9);
});

test('норма для цели: дефицит = темп × 7700 / 7', () => {
  const r = plan({...p, act: 1.375, goal: 'lose', rate: .5, formula: 'mifflin'});
  assert.equal(r.formula, 'mifflin');
  assert.ok(Math.abs(r.tdee - bmr(p, 'mifflin') * 1.375) < 1e-9);
  assert.ok(Math.abs(r.delta + .5 * 7700 / 7) < 1e-9);
  assert.equal(r.weeksPerKg, 2);
  assert.ok(Math.abs(r.protein * 4 + r.fat * 9 + r.carbs * 4 - r.target) < 1e-6);
  const keep = plan({...p, act: 1.375, goal: 'keep', rate: .5});
  assert.equal(keep.delta, 0);
  assert.equal(KCAL_PER_KG_FAT, 7700);
});

test('предупреждения: слишком большой дефицит', () => {
  const r = plan({...p, act: 1.2, goal: 'lose', rate: 1, formula: 'mifflin'});
  assert.ok(r.warn.length >= 2);
});

test('выбранная формула без данных → берётся доступная', () => {
  assert.equal(plan({...p, act: 1.2, goal: 'keep', formula: 'katch'}).formula, 'mifflin');
  assert.equal(plan({sex: 'f', weight: 60, bf: 20, act: 1.2, goal: 'keep'}).formula, 'katch');
  assert.equal(plan({sex: 'f', act: 1.2}).formula, null);
});

test('вода: 30 мл/кг, +500 мл в день тренировки', () => {
  assert.equal(waterNorm(60, false), 1800);
  assert.equal(waterNorm(60, true), 2300);
  assert.equal(waterNorm(null, true), null);
});

test('записи еды и итоги дня', () => {
  assert.deepEqual(entryTotals({g: 150, k100: 100, p100: 10, f100: 2, c100: 5}), {kcal: 150, p: 15, f: 3, c: 7.5, u: false});
  assert.equal(entryTotals({kcal: 420}).kcal, 420);
  const F = [{date: '2026-01-01', g: 200, k100: 100}, {date: '2026-01-01', kcal: 300}, {date: '2026-01-02', kcal: 999}];
  assert.equal(dayTotals(F, '2026-01-01').kcal, 500);
  // БЖУ не указаны — это «нет данных», а не ноль
  assert.equal(entryTotals({g: 100, k100: 200, p100: null, f100: 5, c100: 10}).u, true);
  assert.equal(dayTotals(F, '2026-01-01').u, 2);
});

test('итоги периода: дефицит и килограммы жира', () => {
  const F = [{date: '2026-01-01', kcal: 1500}, {date: '2026-01-03', kcal: 1700}];
  const s = periodSummary(F, {'2026-01-02': 2000}, '2026-01-01', '2026-01-07', 2000);
  assert.equal(s.days.length, 7);
  assert.equal(s.logged, 2);
  assert.equal(s.avg, 1600);
  assert.equal(s.balance, -800, 'дни без записей не считаются');
  assert.ok(Math.abs(s.fatKg + 800 / 7700) < 1e-12);
  assert.equal(s.days[1].water, 2000);
});

test('изменение веса за период по замерам', () => {
  const B = [{date: '2025-12-25', w: 62}, {date: '2026-01-05', w: 61.2}, {date: '2026-01-09', w: 60.8}];
  assert.ok(Math.abs(weightChange(B, '2026-01-01', '2026-01-10').kg + 1.2) < 1e-9);
  assert.equal(weightChange([{date: '2026-01-05', w: 61}], '2026-01-01', '2026-01-10'), null);
});

test('база продуктов: калории сходятся с БЖУ (±30 % — у овощей часть углеводов это клетчатка), без повторов', () => {
  const seen = new Set();
  for (const [n, k, pr, f, c] of FOODS) {
    assert.ok(!seen.has(n), n); seen.add(n);
    const calc = pr * 4 + f * 9 + c * 4;
    // у алкоголя калории идут от спирта (7 ккал/г), его нет в БЖУ
    if (k > 30 && !/Пиво|Вино/.test(n)) assert.ok(Math.abs(calc - k) / k < .3, `${n}: ${k} vs ${calc.toFixed(0)}`);
  }
});

import {adaptiveTDEE} from '../../assets/js/nutrition.js';
test('реальный расход: калории минус тренд веса × 7700', () => {
  const food = [], B = [];
  for (let i = 0; i < 21; i++) { const d = new Date('2026-11-10T00:00:00Z'); d.setUTCDate(d.getUTCDate() + i); food.push({date: d.toISOString().slice(0, 10), kcal: 1800}); }
  B.push({date: '2026-11-10', w: 60}, {date: '2026-11-20', w: 59.5}, {date: '2026-11-30', w: 59});
  const r = adaptiveTDEE(food, B, '2026-11-30');
  assert.equal(r.ok, true);
  assert.ok(Math.abs(r.slopeWeek + .35) < 1e-9, 'минус 0,35 кг в неделю');
  assert.ok(Math.abs(r.tdee - (1800 + .05 * 7700)) < 1e-6, 'расход = 1800 + 385');
  assert.equal(adaptiveTDEE(food.slice(0, 5), B, '2026-11-30').ok, false);
  assert.equal(adaptiveTDEE(food, [{date: '2026-11-28', w: 59}, {date: '2026-11-30', w: 59}], '2026-11-30').ok, false);
});

test('missing sex does not estimate sex-dependent calorie goals; Katch remains available', () => {
  const measurements = {age:30, height:165, weight:60, act:1.375, goal:'keep'};
  assert.equal(bmr(measurements, 'mifflin'), null);
  assert.equal(bmr(measurements, 'harris'), null);
  assert.equal(plan({...measurements, formula:'mifflin'}).formula, null);
  assert.equal(plan({...measurements, formula:'harris'}).target, undefined);
  const valid = plan({...measurements, formula:'katch', bf:25});
  assert.equal(valid.formula, 'katch');
  assert.equal(valid.bmr, 370 + 21.6 * 45);
  assert.equal(plan({...measurements, formula:'mifflin', sex:'f'}).formula, 'mifflin');
  assert.equal(plan({...measurements, formula:'harris', sex:'m'}).formula, 'harris');
});
