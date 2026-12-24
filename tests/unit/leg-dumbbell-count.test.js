import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compKey} from '../../assets/js/exercises.js';

const rdl = {ex: 'Румынская с гантелями', wt: 'leg', w: 20, r: 8, s: 3};

test('румынская с гантелями «на ногу»: старая запись без числа гантелей сравнима с новой на две', () => {
  assert.equal(compKey(rdl, 'Зал'), compKey({...rdl, vid: 'db', nd: 2}, 'Зал'));
});

test('одна гантель остаётся отдельным способом', () => {
  assert.notEqual(compKey(rdl, 'Зал'), compKey({...rdl, nd: 1}, 'Зал'));
});
