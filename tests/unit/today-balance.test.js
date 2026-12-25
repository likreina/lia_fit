import {test} from 'node:test';
import assert from 'node:assert/strict';

globalThis.matchMedia ??= () => ({matches: false});
const {balanceColumns} = await import('../../assets/js/v2/today-balance.js');
const card = (height, aside = false) => ({left: height, right: height, aside});

test('ровные колонки остаются как были', () => {
  assert.deepEqual(balanceColumns([card(100), card(100, true)], 300, 300), [false, true]);
});
test('карточка переезжает в короткую колонку, если это выравнивает низ', () => {
  assert.deepEqual(balanceColumns([card(200), card(200)], 500, 300), [false, true]);
});
test('ради мелкой разницы порядок из макета не меняется', () => {
  assert.deepEqual(balanceColumns([card(100), card(80, true)], 300, 300), [false, true]);
});
test('высота берётся та, которая будет в новой колонке', () => {
  // В узкой колонке карточка вдвое выше, поэтому переезд только увеличил бы разницу.
  assert.deepEqual(balanceColumns([{left: 100, right: 400, aside: false}], 300, 250), [false]);
});
