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

test('подтягивания с резинкой: в нагрузку на мышцы не входят ни вес тела, ни помощь (A1-D06)', () => {
  const p = profileOf('Подтягивания с резинкой', {});
  assert.ok(p.assisted && p.band);
  assert.equal(itemTonnage({ex: 'Подтягивания с резинкой', s: 3, r: 8, w: 0, l: 'красная'}, p, 60), 0);
});
