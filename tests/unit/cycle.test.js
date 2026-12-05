import {test} from 'node:test';
import assert from 'node:assert/strict';
import {phaseOf} from '../../assets/js/cycle.js';

test('фаза цикла по дате начала и длине', () => {
  assert.equal(phaseOf('2026-11-01', 28, '2026-11-01').phase, 'menses');
  assert.equal(phaseOf('2026-11-01', 28, '2026-11-08').phase, 'follicular');
  assert.equal(phaseOf('2026-11-01', 28, '2026-11-14').phase, 'ovulation');
  assert.equal(phaseOf('2026-11-01', 28, '2026-11-22').phase, 'luteal');
  assert.equal(phaseOf('2026-11-01', 28, '2026-11-29').day, 1, 'новый цикл');
  assert.equal(phaseOf('2026-11-01', 50, '2026-11-10'), null);
  assert.equal(phaseOf('', 28, '2026-11-10'), null);
});
