// П-10: групповое уточнение числа гантелей (синтетические данные).
import test from 'node:test';
import assert from 'node:assert/strict';
import {ndTargets, ndChanges, ndApplicable, ndPreview} from '../../assets/js/nd-clarify.js';
import {tonOf, applyOps} from '../../assets/js/core.js';

const amb = (w = 5) => ({ex: 'Болгарские выпады', wt: 'arm', s: 3, r: 10, w});
const W = [
  {id: 'a', date: '2026-11-01', items: [amb(), {ex: 'Жим ногами', s: 3, r: 10, w: 50}]},
  {id: 'b', date: '2026-11-08', items: [{...amb(6), wu: true}, amb(6), {...amb(), nd: 1}]},
  {id: 'c', date: '2026-11-15', items: [amb(7)]},
];
const all = [{wid: 'a', ii: 0}, {wid: 'b', ii: 1}, {wid: 'c', ii: 0}];
const S0 = () => ({workouts: structuredClone(W)});

test('выбираются только переданные строки с неизвестным числом гантелей, разминка и уточнённые — нет', () => {
  const T = ndTargets(W, [{wid: 'a', ii: 0}, {wid: 'a', ii: 1}, {wid: 'b', ii: 0}, {wid: 'b', ii: 1}, {wid: 'b', ii: 2}]);
  assert.deepEqual(T.map(x => [x.w.id, x.idx]), [['a', [0]], ['b', [1]]]);
});

test('одна операция меняет только nd выбранных строк, остальные поля и строки как были', () => {
  const {op, n} = ndChanges(ndTargets(W, all), 2);
  assert.equal(n, 3);
  assert.equal(op.t, 'nd');
  const S = applyOps(S0(), [op]);
  const by = id => S.workouts.find(w => w.id === id);
  assert.deepEqual(by('a').items[0], {...amb(), nd: 2});
  assert.deepEqual(by('a').items[1], W[0].items[1]);
  assert.deepEqual(by('b').items[0], W[1].items[0], 'разминка не тронута');
  assert.equal(by('b').items[2].nd, 1, 'уже уточнённая строка не тронута');
  assert.equal(tonOf(by('c').items[0]), 7 * 2 * 3 * 10 * 2, 'тоннаж теперь известен');
  assert.equal(W[2].items[0].nd, undefined, 'исходные объекты не изменены');
});

test('отмена возвращает прежнее значение и не затирает поздние правки тех же тренировок', () => {
  const {op, undo} = ndChanges(ndTargets(W, all), 2);
  let S = applyOps(S0(), [op]);
  // после уточнения: в тренировке «a» изменён вес другой строки и добавлена строка, в «c» владелица сама поставила nd = 1
  S = applyOps(S, [{t: 'up', w: {...S.workouts.find(w => w.id === 'a'), note: 'поздняя правка', items: [{...S.workouts.find(w => w.id === 'a').items[0]}, {ex: 'Жим ногами', s: 3, r: 10, w: 55}, {ex: 'Новая', s: 1, r: 1, w: 1}]}}]);
  S = applyOps(S, [{t: 'nd', ch: [{wid: 'c', ii: 0, ex: 'Болгарские выпады', fp: 'Болгарские выпады|3|10|7|arm', from: 2, to: 1}]}]);
  assert.equal(ndApplicable(S.workouts, undo), 2, 'отменить можно только две строки из трёх');
  S = applyOps(S, [undo]);
  const a = S.workouts.find(w => w.id === 'a'), c = S.workouts.find(w => w.id === 'c');
  assert.equal(a.items[0].nd, undefined, 'nd возвращено');
  assert.equal(a.items[1].w, 55, 'поздняя правка веса сохранена');
  assert.equal(a.items.length, 3, 'добавленная строка сохранена');
  assert.equal(a.note, 'поздняя правка');
  assert.equal(c.items[0].nd, 1, 'решение владелицы после уточнения не затёрто отменой');
});

test('строка находится по отпечатку, если на другом устройстве перед ней вставили строку; при неоднозначности не меняется ничего', () => {
  const {op} = ndChanges(ndTargets(W, [{wid: 'c', ii: 0}]), 1);
  const moved = {workouts: [{...W[2], items: [{ex: 'Вставка', s: 1, r: 1, w: 1}, amb(7)]}]};
  assert.equal(applyOps(moved, [op]).workouts[0].items[1].nd, 1);
  const twins = {workouts: [{...W[2], items: [{ex: 'Вставка', s: 1, r: 1, w: 1}, amb(7), amb(7)]}]};
  assert.deepEqual(applyOps(twins, [op]).workouts[0], twins.workouts[0], 'две одинаковые строки — без угадывания');
  const byIid = {workouts: [{...W[2], items: [{...amb(7), iid: 'x1'}]}]};
  const {op: op2} = ndChanges(ndTargets(byIid.workouts, [{wid: 'c', ii: 0}]), 2);
  const moved2 = {workouts: [{...W[2], items: [amb(7), {...amb(7), iid: 'x1'}]}]};
  assert.deepEqual(applyOps(moved2, [op2]).workouts[0].items.map(i => i.nd), [undefined, 2], 'по iid — точно нужная строка');
});

test('операция идемпотентна и безопасна для удалённой тренировки', () => {
  const {op} = ndChanges(ndTargets(W, all), 2);
  const once = applyOps(S0(), [op]), twice = applyOps(once, [op]);
  assert.deepEqual(twice, once);
  const gone = applyOps({workouts: W.filter(w => w.id !== 'c')}, [op]);
  assert.equal(gone.workouts.length, 2);
});

test('ничего не выбрано по умолчанию: без явного 1 или 2 изменения нет', () => {
  assert.throws(() => ndChanges(ndTargets(W, [{wid: 'a', ii: 0}]), undefined));
});

test('предпросмотр называет выбор, число записей и перечисляет каждую запись', () => {
  const T = ndTargets(W, [{wid: 'c', ii: 0}, {wid: 'a', ii: 0}]);
  const fill = (s, ...a) => s.replace(/\{(\d)\}/g, (_, i) => a[+i]);
  const P = ndPreview('Болгарские выпады', T, 1, fill, {sets: it => `${it.s}×${it.r}`, weight: it => `${it.w} кг`});
  assert.match(P.title, /«одна гантель» в 2 записях упражнения «Болгарские выпады»/);
  assert.match(P.effect, /можно отменить/);
  assert.deepEqual(P.rows.map(r => [r.date, r.sets, r.weight]), [['2026-11-01', '3×10', '5 кг'], ['2026-11-15', '3×10', '7 кг']]);
});
