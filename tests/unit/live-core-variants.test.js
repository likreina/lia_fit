import {test} from 'node:test';
import assert from 'node:assert/strict';
import {variantConditions} from '../../assets/js/live-core.js';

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
