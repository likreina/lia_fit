import {test} from 'node:test';
import assert from 'node:assert/strict';
import {variantConditions, restVariantKey} from '../../assets/js/live-core.js';

test('«Изменить вариант»: показываются только условия, которые есть у этого упражнения', () => {
  assert.deepEqual(variantConditions({ex: 'Присед со штангой'}), {count: null, uni: null, rom: '', grip: null});
  assert.equal(variantConditions({ex: 'Присед со штангой', rom: 'deep'}).rom, 'deep');
  const press = variantConditions({ex: 'Жим гантелей сидя', wt: 'arm', nd: 2});
  assert.equal(press.count.nd, 2);
  assert.equal(press.count.oneOnly, false);
  const split = variantConditions({ex: 'Болгарские выпады', wt: 'arm', sp: 1, nd: 1, st: 1});
  assert.deepEqual(split.uni, {st: 1, sp: 1});
  assert.equal(split.count.oneOnly, true);
  assert.equal(variantConditions({ex: 'Тяга верхнего блока', grip: 'wide'}).grip, 'wide');
});

test('отдых запоминается за вариантом и тренажёром, без номера тренажёра — за залом', () => {
  const e = {ex: 'Присед со штангой'};
  assert.notEqual(restVariantKey(e, 'А'), restVariantKey(e, 'Б'));
  assert.equal(restVariantKey({...e, mc: 'mc-1'}, 'А'), restVariantKey({...e, mc: 'mc-1'}, 'Б'));
});
