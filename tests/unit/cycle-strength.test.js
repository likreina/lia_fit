import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cycleLoad, normCycle} from '../../assets/js/cycle.js';

const date = '2026-10-10';
const cycle = normCycle({on: true, len: 28, periods: [{start: '2026-10-01'}, {start: '2026-10-29'}]});
const load = items => cycleLoad(cycle, [{date, items}], {days: {[date]: {mood: '3'}}});
const amb = {ex: 'Болгарские выпады', wt: 'arm', w: 20, r: 8, s: 1};

for (const item of [amb, {ex: 'Подтягивания в гравитроне', w: 30, r: 8, s: 1}]) {
  test('Сила по фазам и самочувствию без ложных 100% — ' + item.ex, () => {
    const result = load([item]);
    for (const group of [result.phases.find(p => p.k === 'follicular'), result.moods.find(m => m.k === '3')]) {
      assert.equal(group.n, 1);
      assert.equal(group.str, null);
    }
  });
}

test('Неуточнённый вес не меняет максимум для подтверждённого подхода', () => {
  const r = load([amb, {...amb, w: 5, nd: 2}]);
  assert.equal(r.moods.find(m => m.k === '3').str, 1);
});
