import {test} from 'node:test';
import assert from 'node:assert/strict';
import {phaseAt, cycleLoad, moodCount, normCycle} from '../../assets/js/cycle.js';

const c = normCycle({on: true, len: 28, plen: 5, periods: [{start: '2026-10-01', end: '2026-10-05'}, {start: '2026-10-29'}], days: {'2026-10-10': {mood: '4'}, '2026-10-25': {mood: '2'}, '2026-10-26': {mood: '2'}}});

test('фаза на прошедшую дату — по отмеченным месячным', () => {
  assert.equal(phaseAt(c, '2026-10-03'), 'menses');
  assert.equal(phaseAt(c, '2026-10-10'), 'follicular');
  assert.equal(phaseAt(c, '2026-10-14'), 'ovulation');
  assert.equal(phaseAt(c, '2026-10-25'), 'luteal');
  assert.equal(phaseAt(c, '2026-09-20'), null, 'до первых отмеченных месячных фаза неизвестна');
});

test('тренировки по фазам и самочувствию: объём и сила от лучшего', () => {
  const W = [
    {date: '2026-10-10', items: [{ex: 'Присед', s: 3, r: 5, w: 50}]},
    {date: '2026-10-25', items: [{ex: 'Присед', s: 3, r: 5, w: 40}]},
  ];
  const r = cycleLoad(c, W);
  const fol = r.phases.find(x => x.k === 'follicular'), lut = r.phases.find(x => x.k === 'luteal');
  assert.equal(fol.n, 1); assert.equal(fol.ton, 750); assert.equal(fol.str, 1);
  assert.equal(lut.ton, 600); assert.equal(Math.round(lut.str * 100), 80);
  assert.equal(r.moods.find(x => x.k === '4').n, 1);
  assert.equal(r.moods.find(x => x.k === '2').str.toFixed(2), '0.80');
});

test('самочувствие за неделю', () => {
  assert.deepEqual(moodCount(c, '2026-10-20', '2026-10-26'), {2: 2});
});
