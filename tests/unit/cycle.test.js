import {test} from 'node:test';
import assert from 'node:assert/strict';
import {phaseOf, normCycle, cycleStats, predict, dayKind, startPeriod, endPeriod} from '../../assets/js/cycle.js';

test('фаза цикла по дню', () => {
  assert.equal(phaseOf('2026-12-01', 28, '2026-12-03').phase, 'menses');
  assert.equal(phaseOf('2026-12-01', 28, '2026-12-14').phase, 'ovulation');
  assert.equal(phaseOf('2026-12-01', 28, '2026-12-22').phase, 'luteal');
  assert.equal(phaseOf('', 28, '2026-12-03'), null);
});

test('старый формат переносится', () => {
  const c = normCycle({on: true, start: '2026-11-10', len: 30});
  assert.deepEqual(c.periods, [{start: '2026-11-10'}]);
  assert.equal(c.len, 30);
});

test('средняя длина по истории и прогноз', () => {
  const c = normCycle({periods: [{start: '2026-09-01', end: '2026-09-05'}, {start: '2026-09-30', end: '2026-10-04'}, {start: '2026-10-29', end: '2026-11-02'}]});
  const st = cycleStats(c);
  assert.equal(st.avgLen, 29); assert.equal(st.avgPlen, 5); assert.equal(st.fromHistory, true);
  const p = predict(c, '2026-11-10');
  assert.equal(p.day, 13); assert.equal(p.next, '2026-11-27'); assert.equal(p.ovul, '2026-11-13');
  assert.equal(dayKind(c, '2026-11-27', '2026-11-10'), 'pred');
  assert.equal(dayKind(c, '2026-11-13', '2026-11-10'), 'ovul');
  assert.equal(dayKind(c, '2026-10-30', '2026-11-10'), 'period');
  // прошедшее фертильное окно текущего цикла остаётся в календаре, прошлые циклы — нет
  assert.equal(dayKind(c, '2026-11-13', '2026-11-20'), 'ovul');
  assert.equal(dayKind(c, '2026-11-08', '2026-11-20'), 'fertile');
  assert.equal(dayKind(c, '2026-10-15', '2026-11-20'), null);
  assert.equal(dayKind(c, '2026-11-13', '2026-12-01'), null, 'при задержке окно не показывается');
  const late = predict(c, '2026-12-01');
  assert.equal(late.late, 4);
});

test('отметки начала и конца месячных', () => {
  let c = startPeriod(normCycle({}), '2026-12-01');
  c = startPeriod(c, '2026-12-02');
  assert.equal(c.periods.length, 1);
  c = endPeriod(c, '2026-12-05');
  assert.equal(c.periods[0].end, '2026-12-05');
});
