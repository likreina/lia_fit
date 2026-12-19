import {test} from 'node:test';
import assert from 'node:assert/strict';
import {goalProgress} from '../../assets/js/summary.js';

const progress = (ex, item, r = 8) => goalProgress([{items: [{ex, s: 1, w: 30, r: 8, ...item}]}], {ex, w: 10, r});
for (const [ex, item] of [['Подтягивания в гравитроне', {}], ['Болгарские выпады', {wt: 'arm'}]]) {
  test('Цель без допустимого ≈1ПМ — ' + ex, () => {
    const g = progress(ex, item);
    assert.equal(g.done, false);
    assert.equal(g.pct, null);
  });
}
test('Для цели учитывается суммарный внешний вес двух гантелей', () => {
  assert.equal(progress('Болгарские выпады', {wt: 'arm', nd: 2, w: 5}).done, true);
  assert.equal(progress('Жим', {}, 11).done, false);
});

const ex = 'Присед со штангой';
const goal = (r, item, conditions = {}) => goalProgress([{items: [{ex, s: 1, ...item}]}], {ex, w: 50, r, ...conditions});
test('B-01: вес и повторы должны быть достигнуты вместе, независимо от ≈1ПМ', () => {
  for (const r of [8, 12]) assert.equal(goal(r, {w: 55, r: 12}).done, true);
  const partial = goal(12, {w: 45, r: 12});
  assert.equal(partial.done, false);
  assert.equal(partial.pct, 0.9);
  assert.equal(partial.by, 'weight');
  assert.equal(goal(12, {w: 55, r: 8}).done, false);
  const estimate = goal(8, {w: 75, r: 5});
  assert.equal(estimate.by, 'e1');
  assert.equal(estimate.pct, 1);
  assert.equal(estimate.done, false);
  assert.equal(goal(12, {sets: [{w: 60, r: 8}, {w: 40, r: 12}, {w: 55, r: 12, wu: true}]}).done, false);
});
test('B-01: другой вариант или тренажёр не подтверждает цель', () => {
  assert.equal(goal(8, {w: 55, r: 12, vid: 'smith'}).done, false);
  assert.equal(goal(8, {w: 55, r: 12, mc: '2'}, {mc: '1'}).done, false);
});

test('TR-04: подтверждённый синоним засчитывается только в сопоставимых условиях', () => {
  const target = {ex:'Ягодичный мост', w:60, r:8, gym:'BF'};
  const attempt = (item, gym='BF', goalConditions={}) =>
    goalProgress([{gym,items:[{ex:'Хип-траст',w:60,r:8,s:1,...item}]}],{...target,...goalConditions}).done;
  assert.equal(attempt({}),true);
  assert.equal(attempt({},'HM'),false);
  assert.equal(attempt({ex:'Присед в Смите'}),false);
  assert.equal(attempt({vid:'mc'}),false);
  assert.equal(attempt({sp:1}),false);
  assert.equal(attempt({mc:'B'},'BF',{mc:'A'}),false);
  assert.equal(attempt({sets:[{w:60,r:8,k:'w'},{w:55,r:8}]}),false);
  assert.equal(attempt({sets:[{w:60,r:8,sp:1}]}),false);
  assert.equal(attempt({sets:[{w:60,r:8}]}),true);
});
