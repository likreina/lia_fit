import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bandOf, bandHelp} from '../../assets/js/core.js';
import {itemTonnage, profileOf} from '../../assets/js/muscles.js';

test('резинка распознаётся по цвету в поле «Уровень / резинка»', () => {
  assert.equal(bandOf({l: 'Красная резинка (5–22 кг)'}), 'red');
  assert.equal(bandOf({l: 'зелёная'}), 'green');
  assert.equal(bandOf({l: 'чёрная'}), 'blue');
  assert.equal(bandOf({l: '5 ур'}), null);
  assert.equal(bandHelp('purple'), 24);
});

test('подтягивания с резинкой: нагрузка = вес тела − помощь резинки', () => {
  const p = profileOf('Подтягивания с резинкой', {});
  assert.ok(p.assisted && p.band);
  // красная: помощь 13,5 кг, вес тела 60 → 46,5 кг × 3×8
  assert.equal(itemTonnage({ex: 'Подтягивания с резинкой', s: 3, r: 8, w: 0, l: 'красная'}, p, 60), 3 * 8 * 46.5);
  // более лёгкая резинка — нагрузка больше
  assert.ok(itemTonnage({ex: 'Подтягивания с резинкой', s: 3, r: 8, l: 'оранжевая'}, p, 60) > itemTonnage({ex: 'Подтягивания с резинкой', s: 3, r: 8, l: 'зелёная'}, p, 60));
});
