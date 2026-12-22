import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarWeek, periodStats} from '../../assets/js/summary.js';

test('период «Неделя» — календарная неделя с понедельника по воскресенье', () => {
  for (const day of ['2026-03-09', '2026-03-11', '2026-03-15'])
    assert.deepEqual(calendarWeek(day), {from: '2026-03-09', to: '2026-03-15'});
  const w = date => ({id: date, date, items: []});
  const s = periodStats([w('2026-03-02'), w('2026-03-08'), w('2026-03-09')], [], {}, [], calendarWeek('2026-03-11').to, 7);
  assert.equal(s.workouts, 1);
  assert.equal(s.prevWorkouts, 2);
});
