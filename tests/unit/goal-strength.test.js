import {test} from 'node:test';
import assert from 'node:assert/strict';
import {goalProgress} from '../../assets/js/summary.js';

const progress = (ex, item, r = 8) => goalProgress([{items: [{ex, s: 1, w: 30, r: 8, ...item}]}], {ex, w: 10, r});
for (const [ex, item] of [['Подтягивания в гравитроне', {}], ['Болгарские выпады', {wt: 'arm'}], ['Жим', {r: 11}]]) {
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
