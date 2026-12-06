import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {lastLoaded, staleMuscles, progression, suggestWorkout, streak, periodStats, imbalance, goalProgress, daysBetween} from '../../assets/js/summary.js';
import {migrate} from '../../assets/js/core.js';

const data = JSON.parse(readFileSync(new URL('../fixtures/diary.json', import.meta.url), 'utf8'));
const W = migrate(data.workouts)[0];
const w = (date, items) => ({id: 'w' + date, date, gym: 'HM', items: items.map(i => ({s: 3, r: 10, w: 20, wt: 'total', ...i}))});

test('давность нагрузки по мышцам', () => {
  const L = [w('2026-01-01', [{ex: 'Ягодичный мост'}]), w('2026-01-10', [{ex: 'Подтягивания', w: null}])];
  const last = lastLoaded(L);
  assert.equal(last.glutes, '2026-01-01');
  assert.equal(last.lats, '2026-01-10');
  const st = staleMuscles(L, {}, '2026-01-12');
  assert.equal(st[0].days, null, 'ни разу не тренированные — первыми');
  assert.equal(st.find(x => x.k === 'glutes').days, 11);
  assert.equal(daysBetween('2026-01-01', '2026-01-12'), 11);
});

test('прогрессия: верх диапазона дважды → +вес, иначе +повтор, после смены веса — закрепить', () => {
  const rows = (a, b) => [{date: '1', w: a[0], r: a[1], s: 3}, {date: '2', w: b[0], r: b[1], s: 3}];
  assert.deepEqual(progression(rows([40, 12], [40, 12])), {kind: 'weight', w: 45, r: 8, why: '2 раза подряд 3×12 с 40 кг'});
  assert.equal(progression(rows([20, 12], [20, 12])).w, 22.5);
  assert.equal(progression(rows([7, 12], [7, 12])).w, 8);
  assert.deepEqual(progression(rows([40, 8], [40, 9])), {kind: 'reps', w: 40, r: 10, why: 'закрепи 40 кг и добавь повтор'});
  assert.equal(progression(rows([35, 12], [40, 8])), null);
  assert.equal(progression([{date: '1', w: 40, r: 10}]), null);
});

test('серия недель с выполненной целью', () => {
  const L = ['2026-01-05', '2026-01-07', '2026-01-12', '2026-01-14', '2026-01-19'].map(d => w(d, [{ex: 'Жим'}]));
  assert.equal(streak(L, 2, '2026-01-20'), 2, 'текущая неделя (1 из 2) ещё не считается, две прошлые — да');
  assert.equal(streak(L, 1, '2026-01-20'), 3);
  assert.equal(streak(L, 3, '2026-01-20'), 0);
});

test('итоги периода и сравнение с прошлым', () => {
  const s = periodStats(W, data.body, {}, {}, '2026-11-30', 28);
  assert.ok(s.workouts > 0 && s.prevWorkouts > 0);
  assert.ok(s.tonnage > 0 && s.prevTonnage > 0);
  assert.ok(Array.isArray(s.prs) && Array.isArray(s.missed));
  assert.ok(s.missed.includes('calves'), 'на икры в данных нагрузки нет');
});

test('предложение на сегодня — тренировка на давно забытые мышцы', () => {
  const r = suggestWorkout(W, {}, '2026-12-10');
  assert.ok(r.muscles.length > 0);
  assert.ok(r.workout === null || r.workout.items.length > 0);
});

test('перекосы', () => {
  assert.equal(imbalance({chest: 3000, triceps: 1000, lats: 500, midback: 500}).length, 1);
  assert.match(imbalance({quads: 5000, hams: 1000})[0], /^Квадрицепс нагружен в 5 раза больше бицепса бедра — добавь/);
  assert.match(imbalance({chest: 3000, triceps: 1000, lats: 500, midback: 500})[0], /^Жимы нагружены в 4 раза больше тяг/);
  assert.deepEqual(imbalance({chest: 1000, lats: 1000}), []);
  assert.deepEqual(imbalance({chest: 100}), [], 'мало данных — без выводов');
});

test('цель упражнения', () => {
  const L = [w('2026-01-01', [{ex: 'Присед', w: 40, r: 8}])];
  const g = goalProgress(L, {ex: 'Присед', w: 60, r: 8});
  assert.ok(g.pct > .6 && g.pct < .7);
  assert.equal(goalProgress(L, {ex: 'Присед', w: 40, r: 8}).done, true);
});
