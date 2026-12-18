// Интеграция решений П-1, П-2, П-4, П-6 и тоннажа при неизвестном числе гантелей (синтетические данные).
import test from 'node:test';
import assert from 'node:assert/strict';
import {resolve, compKey, changeKind, stepKind} from '../../assets/js/exercises.js';
import {tonOf, workoutTon, asExt} from '../../assets/js/core.js';
import {periodStats} from '../../assets/js/summary.js';

test('П-1: «Отведения вбок» — задняя дельта, своя история; «на ягодицы» — отведение бедра', () => {
  assert.equal(resolve({ex: 'Отведения вбок'}).fid, 'rear_delt');
  assert.equal(resolve({ex: 'Боковые отведения'}).fid, 'lateral_raise');
  assert.notEqual(compKey({ex: 'Отведения вбок', wt: 'arm'}), compKey({ex: 'Боковые отведения', wt: 'arm'}));
  assert.equal(resolve({ex: 'Отведения вбок стоя в кроссовере на ягодицы'}).fid, 'hip_abduction');
  assert.equal(resolve({ex: 'Махи гантелями в стороны'}).fid, 'lateral_raise', 'обычные махи остались махами');
});

test('П-2: две гантели «на руку» и их сумма «общим» — одна история и одна нагрузка', () => {
  const a = {ex: 'Болгарские выпады', s: 3, r: 10, w: 5, wt: 'arm', nd: 2}, b = {ex: 'Болгарские выпады', s: 3, r: 10, w: 10, wt: 'total', nd:2};
  assert.equal(compKey(a), compKey(b));
  assert.notEqual(compKey(a), compKey({...b,nd:undefined}), 'общий вес известен, но неизвестный комплект не подменяет подтверждённую пару');
  assert.equal(asExt(a).w, asExt(b).w, 'сравнение идёт по внешнему весу');
  assert.equal(tonOf(a), tonOf(b));
  const one = {...a, nd: 1, w: 10};
  assert.notEqual(compKey(one), compKey(b), 'одна гантель — по-прежнему отдельный способ');
});

test('R16: неизвестное число гантелей — тоннаж неизвестен, в сумму не входит, счётчик виден', () => {
  const amb = {ex: 'Болгарские выпады', s: 3, r: 10, w: 5, wt: 'arm'}, ok = {ex: 'Жим ногами', s: 1, r: 10, w: 50};
  assert.equal(tonOf(amb), null);
  assert.equal(workoutTon({items: [amb, ok]}), 500);
  const W = [{id: 'a', date: '2026-12-10', items: [amb, ok]}];
  const S = periodStats(W, [], {}, {}, '2026-12-15', 7);
  assert.equal(S.tonnage, 500);
  assert.equal(S.tonUnsure, 1);
});

test('П-4: тренажёр без id — разные ключи в разных залах, с id — один', () => {
  for (const ex of ['Нижний блок (тренажёр)', 'Сгибания голени лежа']) {
    assert.notEqual(compKey({ex, m: true, w: 20}, 'G1'), compKey({ex, m: true, w: 20}, 'G2'), ex);
    assert.equal(compKey({ex, mc: 'm1', w: 20}, 'G1'), compKey({ex, mc: 'm1', w: 20}, 'G2'), ex);
  }
  assert.equal(compKey({ex: 'Жим гантелей лёжа', wt: 'arm', nd: 2, w: 10}, 'G1'), compKey({ex: 'Жим гантелей лёжа', wt: 'arm', nd: 2, w: 10}, 'G2'), 'гантели одинаковы в любом зале');
});

test('П-6: степ и опора рукой вместе — смена условий без «сложнее/легче»', () => {
  const a = {ex: 'Болгарские выпады', w: 5, wt: 'arm'}, b = {ex: 'Болгарские со степом и поддержкой одной рукой', w: 5, wt: 'arm'};
  assert.equal(changeKind(a, b), 'cond');
  assert.equal(stepKind(a, b), 'variant', 'в отчёте — «Изменён способ выполнения», а не «Увеличена амплитуда»');
  assert.equal(changeKind(a, {ex: 'Болгарские выпады со степа', w: 5, wt: 'arm'}), 'harder', 'только степ — сложнее, как раньше');
});
