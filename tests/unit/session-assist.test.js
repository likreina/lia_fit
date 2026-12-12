import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fromWorkout, totals} from '../../assets/js/session.js';
import {tonOf} from '../../assets/js/core.js';

test('F-02: помощь гравитрона не входит в тоннаж сессии, подходы сохранены', () => {
  const ex = 'Подтягивания в гравитроне';
  const items = [{ex, w: 30, r: 8, s: 2}, {ex, sets: [{w: 20, r: 10}]}, {ex: 'Жим лёжа', s: 1, w: 40, r: 8}];
  const copy = structuredClone(items);
  const result = totals(fromWorkout({items}));
  assert.equal(result.ton, items.reduce((sum, it) => sum + tonOf(it), 0));
  assert.equal(result.sets, 4);
  assert.deepEqual(items, copy);
});
