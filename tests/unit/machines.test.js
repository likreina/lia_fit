import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TYPES, PRESETS, BRANDS, presetFor, realLoad, ratioTxt, machineName, lastMachine} from '../../assets/js/machines.js';
import {defaultProfile, itemTonnage, itemMuscleSets} from '../../assets/js/muscles.js';
import {applyOps} from '../../assets/js/core.js';

test('реальная нагрузка: старт + табло × передаточное число', () => {
  assert.equal(realLoad(20, {base: 0, k: .5}), 10);
  assert.equal(realLoad(40, {base: 13.6, k: 1}), 53.6);
  assert.equal(realLoad(20, null), 20);
  assert.equal(realLoad(0, {base: 53, k: 1}), 53);
});

test('пресеты: известные значения фирм, иначе — типичные для вида', () => {
  assert.equal(presetFor('Hammer Strength', 'legpress').base, 53);
  assert.equal(presetFor('Technogym', 'cable').k, .5);
  assert.equal(presetFor('Другая', 'smith').base, TYPES.smith.base);
  for (const p of PRESETS) { assert.ok(BRANDS.includes(p.brand)); assert.ok(p.mt in TYPES); assert.ok(p.src); }
});

test('подписи', () => {
  assert.equal(ratioTxt(.5), '2:1');
  assert.equal(ratioTxt(1), '1:1');
  assert.equal(machineName({brand: 'Matrix', mt: 'cable'}), 'Matrix · Блок / кроссовер');
  assert.equal(machineName({brand: 'Другая', mt: 'smith', model: 'Смит у окна'}), 'Смит у окна');
});

test('подставляется последний тренажёр для упражнения в этом зале', () => {
  const W = [
    {date: '2026-01-01', gym: 'HM', items: [{ex: 'Нижний блок', mc: 'a'}]},
    {date: '2026-02-01', gym: 'HM', items: [{ex: 'Нижний блок', mc: 'b'}]},
    {date: '2026-03-01', gym: 'DDX', items: [{ex: 'Нижний блок', mc: 'c'}]},
  ];
  assert.equal(lastMachine(W, 'Нижний блок', 'HM'), 'b');
  assert.equal(lastMachine(W, 'Нижний блок', 'BF'), null);
});

test('нагрузка на мышцы у тренажёра — по введённому весу, как тоннаж журнала (A1-D06)', () => {
  const p = defaultProfile('Нижний блок');
  const it = {ex: 'Нижний блок', s: 3, r: 10, w: 40, wt: 'total'};
  assert.equal(itemTonnage(it, p, 60), 1200);
  assert.equal(itemTonnage(it, p, 60, {base: 0, k: .5}), 1200);
});

test('операция mc добавляет и обновляет тренажёр', () => {
  const a = applyOps({workouts: [], body: []}, [{t: 'mc', m: {id: 'x', gym: 'HM', mt: 'cable', k: .5, base: 0}}]);
  const b = applyOps(a, [{t: 'mc', m: {id: 'x', gym: 'HM', mt: 'cable', k: .25, base: 0}}]);
  assert.equal(b.machines.length, 1);
  assert.equal(b.machines[0].k, .25);
});

test('Смит с базой 15 кг: реальная нагрузка подхода 20 → 35 кг; в тоннаж журнала и мышц не добавляется (A1-D06)', () => {
  assert.equal(realLoad(20, {base: 15, k: 1}), 35);
  assert.equal(realLoad(40, {base: 0, k: .5}), 20);
  const it = {ex: 'Присед в Смите', s: 3, r: 10, w: 20, wt: 'total'}, p = defaultProfile('Присед в Смите');
  assert.equal(itemTonnage(it, p, 60, {base: 15, k: 1}), 3 * 10 * 20, 'килограммы — по введённому весу, как журнал');
  assert.equal(Math.max(...Object.values(itemMuscleSets(it, p))), 3, 'подходы не зависят от базы тренажёра');
});
