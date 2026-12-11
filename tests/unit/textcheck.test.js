import {test} from 'node:test';
import assert from 'node:assert/strict';
import {check, PHRASES} from '../../scripts/text-check.mjs';

test('в текстах нет запрещённых оборотов', () => {
  assert.ok(PHRASES.length > 20);
  assert.deepEqual(check(), []);
});
