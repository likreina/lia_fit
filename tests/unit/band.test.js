import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bandOf, bandHelp} from '../../assets/js/core.js';
import {itemTonnage, profileOf, itemMuscleSets} from '../../assets/js/muscles.js';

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

test('оранжевая резинка — самая лёгкая: помощь 8,5 кг, меньше зелёной (физическая помощь, вне нагрузки на мышцы)', () => {
  assert.equal(bandOf({l: 'оранжевая'}), 'orange');
  assert.equal(bandHelp('orange'), 8.5);
  assert.ok(bandHelp('orange') < bandHelp('green'));
});

test('подтягивания с резинкой: каждый рабочий подход засчитывается мышцам, цвет резинки и вес тела не влияют (A1-D06, подходами)', () => {
  const p = profileOf('Подтягивания с резинкой', {});
  const x = l => itemMuscleSets({ex: 'Подтягивания с резинкой', s: 3, r: 8, w: 0, l}, p);
  assert.deepEqual(x('оранжевая'), x('зелёная'));
  const m = x('оранжевая'), top = Object.entries(p.m).sort((a, b) => b[1] - a[1])[0][0];
  assert.equal(m[top], 3, 'основная мышца — 3 подхода');
  for (const [k, v] of Object.entries(m)) if (k !== top) assert.equal(v, 1.5, `${k} — половина`);
});
