// R-05/П-10: уточнение старых записей построчно — не затирает поздние правки, отменяется без потери чужих изменений
import test from 'node:test';
import assert from 'node:assert/strict';
import {applyOps, legacyFixes, findRow} from '../../assets/js/core.js';
import {legacyChanges, fixApplicable} from '../../assets/js/legacy-fix.js';

const W0 = () => [
  {id: 'a', date: '2026-03-01', gym: 'Зал 1', items: [{ex: 'Молитва на пресс', s: 3, r: 12, w: 20}, {ex: 'Отжимания', s: 3, r: 10}]},
  {id: 'b', date: '2026-04-01', gym: 'DDX', items: [{ex: 'Жим одной ногой', s: 3, r: 10, w: 40}, {ex: 'Нижний блок (тренажёр)', s: 3, r: 12, w: 15, wt: 'arm'}]},
  {id: 'c', date: '2026-05-01', gym: 'BF', items: [{ex: 'Болгарские выпады', s: 3, r: 10, w: 30, wt: 'total'}, {ex: 'Болгарские выпады', s: 3, r: 10, w: 8, wt: 'leg'}]},
  {id: 'd', date: '2026-06-01', gym: 'HM', items: [{ex: 'Присед', s: 3, r: 5, w: 60}]},
];
const st = W => ({workouts: W, body: []});
const strip = W => JSON.parse(JSON.stringify(W));

test('операция даёт тот же дневник, что legacyFixes, и перечисляет каждую строку', () => {
  const W = W0(), {op, n, rows} = legacyChanges(W);
  assert.deepEqual(strip(applyOps(st(W), [op]).workouts), strip(legacyFixes(W)[0]));
  assert.equal(n, legacyFixes(W)[1]);
  assert.equal(rows.length, n);
  assert.ok(rows.every((r, i) => !i || rows[i - 1].date <= r.date));
  assert.ok(!op.ch.some(c => c.wid === 'd'));
});

test('повтор ничего не меняет; на исправленном дневнике предлагать нечего', () => {
  const W = W0(), {op} = legacyChanges(W), once = applyOps(st(W), [op]).workouts;
  assert.deepEqual(strip(applyOps(st(once), [op]).workouts), strip(once));
  assert.equal(legacyChanges(once).n, 0);
});

test('правка тех же тренировок с другого устройства до синхронизации сохраняется', () => {
  const W = W0(), {op} = legacyChanges(W);
  // другое устройство: в «a» дописали подход и поменяли повторы, в «b» добавили упражнение
  const other = W.map(w => w.id === 'a' ? {...w, items: [{...w.items[0], r: 15}, w.items[1], {ex: 'Планка', s: 2, r: 60}]}
    : w.id === 'b' ? {...w, items: [...w.items, {ex: 'Тяга', s: 3, r: 10, w: 30}]} : w);
  const out = applyOps(st(other), [op]).workouts, a = out.find(w => w.id === 'a'), b = out.find(w => w.id === 'b');
  assert.equal(a.items.length, 3);
  assert.equal(a.items[2].ex, 'Планка');
  assert.equal(b.items.length, 3);
  assert.equal(a.gym, 'HM');
  assert.equal(b.items[0].ex, 'Жим одной ногой, блочный тренажёр');
  // строку, у которой изменились повторы, операция находит по месту, но отпечаток другой — её поле не трогается
  assert.equal(a.items[0].ex, 'Молитва на пресс');
});

test('если строку уже переименовали, уточнение её не трогает', () => {
  const W = W0(), {op} = legacyChanges(W);
  const other = W.map(w => w.id === 'c' ? {...w, items: [{...w.items[0], ex: 'Болгарские в Смите'}, w.items[1]]} : w);
  const c = applyOps(st(other), [op]).workouts.find(w => w.id === 'c');
  assert.equal(c.items[0].ex, 'Болгарские в Смите');
  assert.equal(c.items[0].orig, undefined);
  assert.equal(c.items[1].wt, 'arm');
});

test('отмена возвращает дневник как был; правки после уточнения остаются', () => {
  const W = W0(), {op, undo, n} = legacyChanges(W), fixed = applyOps(st(W), [op]).workouts;
  assert.equal(fixApplicable(fixed, undo, findRow), n);
  assert.deepEqual(strip(applyOps(st(fixed), [undo]).workouts), strip(W));
  // после уточнения в «b» поменяли вес первой строки и упражнение второй — отмена их не затирает
  const later = fixed.map(w => w.id === 'b' ? {...w, items: [{...w.items[0], w: 45}, {...w.items[1], ex: 'Тяга нижнего блока'}]} : w);
  const k = fixApplicable(later, undo, findRow);
  assert.ok(k < n);
  const back = applyOps(st(later), [undo]).workouts, b = back.find(w => w.id === 'b');
  assert.equal(b.items[0].w, 45);
  assert.equal(b.items[1].ex, 'Тяга нижнего блока');
  assert.equal(back.find(w => w.id === 'a').gym, 'Зал 1');
  assert.equal(back.find(w => w.id === 'a').gym0, undefined);
});

test('исходные значения уже уточнённой ранее строки не перезаписываются', () => {
  const W = W0();
  W[1].items[0].orig = {ex: 'Жим ногой'};
  const {op, undo} = legacyChanges(W), fixed = applyOps(st(W), [op]).workouts;
  assert.deepEqual(fixed[1].items[0].orig, {ex: 'Жим ногой'});
  assert.deepEqual(applyOps(st(fixed), [undo]).workouts[1].items[0].orig, {ex: 'Жим ногой'});
});
