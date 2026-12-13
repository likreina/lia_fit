import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolve, compKey, changeKind} from '../../assets/js/exercises.js';
import {reqMiss} from '../../assets/js/program.js';

for (const [key, label, old] of [['rom', 'обычная амплитуда', 'deep'], ['grip', 'обычный хват', 'reverse']]) {
  test('B-04: ' + label + ' объединяет историю и остаётся требованием', () => {
    const base = {ex: 'Присед со штангой'}, explicit = Object.freeze({ex: base.ex + ', ' + label});
    assert.equal(compKey(base), compKey(explicit));
    assert.equal(changeKind(base, explicit), 'same');
    assert.equal(compKey(base), compKey({...base, n: key === 'rom' ? 'глубокая амплитуда' : 'обратный хват', [key]: 'norm'}));
    assert.deepEqual(reqMiss(explicit, base), []);
    assert.ok(reqMiss(explicit, {...base, [key]: old}).includes(key));
  });
}
test('B-08: текст про опору не задаёт количество снарядов', () => {
  const row = {ex: 'Болгарские выпады', wt: 'arm', w: 15, n: 'с опорой'};
  assert.ok(resolve(row).amb.includes('nd'));
  for (const nd of [1, 2]) {
    assert.equal(resolve({...row, nd}).p.nd, nd);
    assert.notEqual(compKey(row), compKey({...row, nd}));
  }
});
