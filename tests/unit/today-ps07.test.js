import {test} from 'node:test';
import assert from 'node:assert/strict';
import {todayTrainingFacts} from '../../assets/js/today-summary.js';
import {tonOf} from '../../assets/js/core.js';

// PS-07: две тренировки одного вида в один день видны по отдельности, каждая один раз.
const day = '2026-12-10';
const w = (id, ex, s) => ({id, date: day, dur: 40, gym: 'QA', items: [{ex, w: 40, r: 10, s}]});
const wTon = x => (x.items || []).reduce((a, i) => a + tonOf(i), 0);

test('две силовые за одну дату — две отдельные записи со своими ссылками', () => {
  const W = [w('morning', 'Ягодичный мост', 3), w('evening', 'Жим ногами', 4)];
  const {completed} = todayTrainingFacts(W, [], 'all', day, wTon);
  assert.equal(completed.length, 2);
  assert.deepEqual(completed.map(c => c.where).sort(), ['#journal?workout=evening', '#journal?workout=morning']);
  assert.equal(new Set(completed.map(c => c.where)).size, 2);
});

test('каждая тренировка показывает свои подходы, без сложения в одну', () => {
  const W = [w('morning', 'Ягодичный мост', 3), w('evening', 'Жим ногами', 4)];
  const {completed} = todayTrainingFacts(W, [], 'strength', day, wTon);
  const sets = completed.map(c => c.details.find(d => /Подходы/.test(d))).sort();
  assert.deepEqual(sets, ['Подходы: 3', 'Подходы: 4']);
});

test('архивная тренировка того же дня не попадает в сводку', () => {
  const W = [w('morning', 'Ягодичный мост', 3), {...w('old', 'Жим ногами', 4), arch: true}];
  const {completed} = todayTrainingFacts(W, [], 'all', day, wTon);
  assert.equal(completed.length, 1);
});
