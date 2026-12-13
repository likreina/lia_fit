import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normWell, migrateWell, moodCount} from '../../assets/js/wellness.js';

test('самочувствие отдельно от цикла: перенос отметок из lia_cycle без потерь', () => {
  const cycle = {on: true, days: {'2026-12-01': {mood: '3', sym: ['head']}, '2026-12-02': {flow: 2}, '2026-12-03': {mood: '1'}}};
  const w = migrateWell(cycle, null);
  assert.deepEqual(w.days, {'2026-12-01': {mood: '3'}, '2026-12-03': {mood: '1'}});
  // новое важнее старого
  const w2 = migrateWell(cycle, {days: {'2026-12-01': {mood: '2', sleep: '3'}}});
  assert.equal(w2.days['2026-12-01'].mood, '2'); assert.equal(w2.days['2026-12-01'].sleep, '3');
  assert.deepEqual(moodCount(w, '2026-12-01', '2026-12-31'), {3: 1, 1: 1});
  assert.deepEqual(normWell({days: {'x': {mood: '3'}, '2026-12-05': {mood: '9', sore: '2'}}}).days, {'2026-12-05': {sore: '2'}});
});
test('B-03: четвёртая оценка «отлично» доступна только настроению', () => {
  const days = {'2026-12-07': {mood: '4', sleep: '4'}};
  assert.deepEqual(normWell({days}).days, {'2026-12-07': {mood: '4'}});
  assert.deepEqual(migrateWell({days}, null).days, {'2026-12-07': {mood: '4'}});
});
