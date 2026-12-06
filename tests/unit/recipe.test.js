import {test} from 'node:test';
import assert from 'node:assert/strict';
import {recipeTotals} from '../../assets/js/nutrition.js';

test('recipeTotals: сырой вес, без готового веса', () => {
  const t = recipeTotals({serv: 2, items: [{g: 200, k100: 100, p100: 20, f100: 2, c100: 0}, {g: 100, k100: 340, p100: 12, f100: 1, c100: 70}]});
  assert.equal(t.kcal, 540);
  assert.equal(t.total, 300);
  assert.equal(t.portion, 150);
  assert.equal(t.k100, 180);
  assert.equal(t.p100, 17.3);
});

test('recipeTotals: готовый вес меняет калорийность на 100 г, но не всего блюда', () => {
  const t = recipeTotals({serv: 3, yieldG: 600, items: [{g: 200, k100: 100}, {g: 100, k100: 340}]});
  assert.equal(t.kcal, 540);
  assert.equal(t.k100, 90);
  assert.equal(t.portion, 200);
});

test('recipeTotals: пустые и нулевые строки пропускаются', () => {
  const t = recipeTotals({items: [{g: 0, k100: 100}, {}]});
  assert.equal(t.total, 0);
  assert.equal(t.k100, 0);
  assert.equal(t.serv, 1);
});
