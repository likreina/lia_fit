import {test} from 'node:test';
import assert from 'node:assert/strict';
import {liveItems, setCond} from '../../assets/js/live-core.js';
import {resolve} from '../../assets/js/exercises.js';

for (const [ex, key, original] of [['Присед в Смите глубокий', 'rom', 'deep'], ['Подтягивания обратным хватом', 'grip', 'reverse']]) {
  test('F-04: сброс после последнего подхода сохраняет факт — ' + key, () => {
    const list = [{ex, pi: 'plan', sets: [{r: 8, w: 20, done: true}]}];
    const before = liveItems(list);
    const at = setCond(list, 0, key, 'norm');
    assert.deepEqual(liveItems(list), before);
    assert.equal(at, 1);
    assert.equal(list[at].sets.length, 1);
    Object.assign(list[at].sets[0], {r: 6, w: 15, done: true});
    const items = liveItems(list);
    assert.deepEqual(items.map(i => resolve(i).p[key]), [original, undefined]);
    assert.equal(items[1][key], 'norm');
    assert.equal(items[1].pi, 'plan');
  });
}

test('Уточнение неизвестного числа гантелей остаётся у сделанного подхода', () => {
  const list = [{ex: 'Болгарские выпады', wt: 'arm', sets: [{r: 8, w: 5, done: true}]}];
  assert.equal(setCond(list, 0, 'nd', 2), 0);
  assert.equal(liveItems(list)[0].nd, 2);
  assert.equal(list.length, 1);
});
