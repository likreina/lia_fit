// П-10: групповое уточнение числа гантелей (синтетические данные).
import test from 'node:test';
import assert from 'node:assert/strict';
import {ndTargets, ndApply, ndQuestion} from '../../assets/js/nd-clarify.js';
import {ndAmb, tonOf, applyOps} from '../../assets/js/core.js';

const amb = (w = 5) => ({ex: 'Болгарские выпады', wt: 'arm', s: 3, r: 10, w});
const W = [
  {id: 'a', date: '2026-11-01', items: [amb(), {ex: 'Жим ногами', s: 3, r: 10, w: 50}]},
  {id: 'b', date: '2026-11-08', items: [{...amb(6), wu: true}, amb(6), {...amb(), nd: 1}]},
  {id: 'c', date: '2026-11-15', items: [amb(7)]},
];

test('выбираются только переданные строки с неизвестным числом гантелей, разминка и уточнённые — нет', () => {
  const T = ndTargets(W, [{wid: 'a', ii: 0}, {wid: 'a', ii: 1}, {wid: 'b', ii: 0}, {wid: 'b', ii: 1}, {wid: 'b', ii: 2}]);
  assert.deepEqual(T.map(x => [x.w.id, x.idx]), [['a', [0]], ['b', [1]]]);
});

test('изменение пишет только nd, остальные поля и строки как были; отмена возвращает прежние тренировки', () => {
  const T = ndTargets(W, [{wid: 'a', ii: 0}, {wid: 'b', ii: 1}, {wid: 'c', ii: 0}]);
  const {next, prev, n} = ndApply(T, 2);
  assert.equal(n, 3);
  assert.deepEqual(next[0].items[0], {...amb(), nd: 2});
  assert.deepEqual(next[0].items[1], W[0].items[1]);
  assert.deepEqual(next[1].items[0], W[1].items[0], 'разминка не тронута');
  assert.ok(next.every(w => w.items.every(i => i.wu || !ndAmb(i) || i.ex !== 'Болгарские выпады')));
  assert.equal(tonOf(next[2].items[0]), 7 * 2 * 3 * 10 * 2, 'тоннаж теперь известен');
  let S = {workouts: W};
  S = applyOps(S, next.map(w => ({t: 'up', w})));
  assert.equal(S.workouts.find(w => w.id === 'c').items[0].nd, 2);
  S = applyOps(S, prev.map(w => ({t: 'up', w})));
  assert.deepEqual(S.workouts.find(w => w.id === 'c'), W[2], 'отмена возвращает как было');
  assert.equal(W[2].items[0].nd, undefined, 'исходные объекты не изменены');
});

test('ничего не выбрано по умолчанию: без явного 1 или 2 изменения нет', () => {
  assert.throws(() => ndApply(ndTargets(W, [{wid: 'a', ii: 0}]), undefined));
});

test('вопрос называет выбор, число записей, даты и последствия', () => {
  const T = ndTargets(W, [{wid: 'a', ii: 0}, {wid: 'c', ii: 0}]);
  const fill = (s, ...a) => s.replace(/\{(\d)\}/g, (_, i) => a[+i]);
  const q = ndQuestion('Болгарские выпады', T, 1, fill, d => d);
  assert.match(q, /«одна гантель» в 2 записях упражнения «Болгарские выпады»/);
  assert.match(q, /2026-11-01 – 2026-11-15/);
  assert.match(q, /можно отменить/);
});
