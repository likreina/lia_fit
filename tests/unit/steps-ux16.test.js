import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyOps} from '../../assets/js/core.js';

// UX-16: шаги записываются значением за дату, а не прибавляются. Повтор той же операции
// (повторная отправка очереди, повторная загрузка) не удваивает итог и не трогает соседние дни.
const base = () => ({workouts: [], body: [], profile: {steps: {'2026-12-01': 7000, '2026-12-02': 8000}}});
const op = (date, n, extra = {}) => ({t: 'stp', date, n, recorded: true, ...extra});

test('правка одного дня меняет только этот день', () => {
  const s = applyOps(base(), [op('2026-12-02', 9000)]);
  assert.deepEqual(s.profile.steps, {'2026-12-01': 7000, '2026-12-02': 9000});
});

test('повтор той же записи не удваивает шаги', () => {
  const once = applyOps(base(), [op('2026-12-02', 9000)]);
  const twice = applyOps(base(), [op('2026-12-02', 9000), op('2026-12-02', 9000)]);
  const replay = applyOps(once, [op('2026-12-02', 9000)]);
  assert.deepEqual(twice.profile.steps, once.profile.steps);
  assert.deepEqual(replay.profile.steps, once.profile.steps);
  assert.equal(Object.values(twice.profile.steps).reduce((a, b) => a + b, 0), 16000);
});

test('записанный ноль хранится, удаление записи убирает день', () => {
  const zero = applyOps(base(), [op('2026-12-01', 0)]);
  assert.equal(zero.profile.steps['2026-12-01'], 0);
  const removed = applyOps(base(), [{t: 'stp', date: '2026-12-01', n: 0}]);
  assert.equal('2026-12-01' in removed.profile.steps, false);
  assert.equal(removed.profile.steps['2026-12-02'], 8000);
});

test('исходное состояние не меняется', () => {
  const s0 = base();
  applyOps(s0, [op('2026-12-02', 9000)]);
  assert.deepEqual(s0.profile.steps, {'2026-12-01': 7000, '2026-12-02': 8000});
});
