// Советы по весу в карточке дня (20.12): вариант, сделанный за пункт плана; режим «Цель для роста»;
// упражнения без внешнего веса. Синтетические данные.
import test from 'node:test';
import assert from 'node:assert/strict';
import {planWorkout, doneVariant} from '../../assets/js/program.js';
import {planWeightText} from '../../assets/js/v2/plan-weight-copy.js';

const item = (id, ex, src, s, r) => ({id, ex, src, plan: [{s, r, raw: `${s}×${r}`}]});
const prog = (days, done) => ({id: 'p', weeks: 3, days, done, status: 'active'});

test('пункт плана берёт вариант того же упражнения, который делали за него в прошлый раз', () => {
  const P = prog([
    {name: 'Д1', items: [item('a', 'Болгарские выпады', 'Болгарский', 3, 12)]},
    {name: 'Д2', items: [item('b', 'Болгарские выпады', 'Болгарский', 3, 12)]},
  ], [{w: 1, d: 0, wid: 'w1'}, {w: 1, d: 1, wid: 'w2'}]);
  const W = [
    {id: 'w1', date: '2026-12-05', gym: 'G', items: [{ex: 'Болгарские выпады', s: 4, r: 12, w: 5, wt: 'arm', nd: 2}]},
    {id: 'w2', date: '2026-12-15', gym: 'G', items: [{ex: 'Болгарские со степом и поддержкой одной рукой', src: 'Болгарский', pi: 'b', s: 3, r: 12, w: 15, wt: 'total'}]},
  ];
  assert.equal(doneVariant(P, P.days[0].items[0], 0, 0, W, 'bulgarian'), 'Болгарские со степом и поддержкой одной рукой');
  const [row] = planWorkout(P, {w: 2, d: 0}, W, 'G', {today: '2026-12-20'});
  assert.equal(row.ex, 'Болгарские со степом и поддержкой одной рукой');
  assert.equal(row.guide.w, 15);
  assert.equal(row.guide.reps, 12);
});

test('обязательный вариант тренера и замена другим упражнением не меняют пункт плана', () => {
  const P = prog([{name: 'Д1', items: [item('a', 'Болгарские в Смите', 'Болгарский в Смите', 3, 12)]}], [{w: 1, d: 0, wid: 'w1'}]);
  const W = [{id: 'w1', date: '2026-12-15', gym: 'G', items: [{ex: 'Болгарские выпады', src: 'Болгарский в Смите', pi: 'a', s: 3, r: 12, w: 8, wt: 'arm', nd: 2}]}];
  assert.equal(planWorkout(P, {w: 2, d: 0}, W, 'G', {today: '2026-12-20'})[0].ex, 'Болгарские в Смите');
  const Q = prog([{name: 'Д1', items: [item('a', 'Зашагивания', 'Приседания вбок', 3, 12)]}], [{w: 1, d: 0, wid: 'w2'}]);
  const V = [{id: 'w2', date: '2026-12-15', gym: 'G', items: [{ex: 'Ягодичный мост (тренажёр)', pi: 'a', src: 'Приседания вбок', s: 3, r: 12, w: 40, m: true}]}];
  assert.equal(planWorkout(Q, {w: 2, d: 0}, V, 'G', {today: '2026-12-20'})[0].ex, 'Зашагивания');
});

test('#216: «Цель для роста» отличается от «Оценки на сегодня», когда совет — держать вес', () => {
  const P = prog([{name: 'Д1', items: [item('a', 'Жим гантелей лёжа', 'Жим гантелей', 3, 12)]}], [{w: 1, d: 0, wid: 'w1'}]);
  const W = [{id: 'w1', date: '2026-12-15', gym: 'G', items: [{ex: 'Жим гантелей лёжа', pi: 'a', s: 3, r: 12, w: 14, wt: 'arm', nd: 2}]}];
  const o = mode => ({today: '2026-12-20', stepOf: () => 1, adviceMode: mode});
  const real = planWorkout(P, {w: 2, d: 0}, W, 'G', o('realistic'))[0].guide;
  const grow = planWorkout(P, {w: 2, d: 0}, W, 'G', o('progress'))[0].guide;
  assert.deepEqual([real.kind, real.w], ['hold', 14]);
  assert.deepEqual([grow.kind, grow.w, grow.reps], ['progress-target', 15, 12]);
  // без шага снаряда цель не придумывается
  const noStep = planWorkout(P, {w: 2, d: 0}, W, 'G', {today: '2026-12-20', adviceMode: 'progress'})[0].guide;
  assert.equal(noStep.kind, 'hold');
});

test('упражнение без внешнего веса: «без внешнего веса», а не «нет данных»', () => {
  const P = prog([{name: 'Д1', items: [item('a', 'Подъем ног к турнику', 'Подъём ног в висе', 3, 15)]}], [{w: 1, d: 0, wid: 'w1'}]);
  const W = [{id: 'w1', date: '2026-12-15', gym: 'G', items: [{ex: 'Подъем ног к турнику', pi: 'a', s: 4, r: 15, w: 0, wt: 'total'}]}];
  const [row] = planWorkout(P, {w: 2, d: 0}, W, 'G', {today: '2026-12-20'});
  assert.equal(row.guide.kind, 'bodyweight');
  assert.equal(planWeightText(row.guide, row.wt, false, row), 'Без дополнительного веса · 15 повт.');
});

test('план стал короче: недавний рабочий вес не снижается по кривой (замечание 22.12)', () => {
  const ex = 'Болгарские со степом';
  const P = prog([{name: 'Д1', items: [item('a', ex, 'Болгарский', 2, 8)]}], [{w: 1, d: 0, wid: 'w2'}]);
  const done = (id, date, s, r, w) => ({id, date, gym: 'G', items: [{ex, pi: 'a', s, r, w, wt: 'leg'}]});
  const W = [done('w1', '2026-12-04', 4, 10, 12), done('w2', '2026-12-10', 4, 6, 20)];
  const [row] = planWorkout(P, {w: 2, d: 0}, W, 'G', {today: '2026-12-22', adviceMode: 'realistic'});
  assert.deepEqual([row.guide.kind, row.guide.w, row.guide.reps], ['progress-target', 20, 8]);
  // план длиннее сделанного на этом весе: в обычном режиме остаётся осторожная оценка
  const long = prog([{name: 'Д1', items: [item('a', ex, 'Болгарский', 4, 8)]}], [{w: 1, d: 0, wid: 'w2'}]);
  assert.equal(planWorkout(long, {w: 2, d: 0}, W, 'G', {today: '2026-12-22', adviceMode: 'realistic'})[0].guide.kind, 'estimate');
});
