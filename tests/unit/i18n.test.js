import {test} from 'node:test';
import assert from 'node:assert/strict';
import {check} from '../../scripts/i18n-check.mjs';

test('словари переводов совпадают с исходником строка в строку', () => {
  assert.deepEqual(check(), []);
});
