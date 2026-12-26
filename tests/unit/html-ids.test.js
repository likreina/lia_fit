import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// Повторный id молча ломает окно, которое стоит ниже: запросы находят первое совпадение.
test('id в app/index.html не повторяются', () => {
  const ids = [...readFileSync(new URL('../../app/index.html', import.meta.url), 'utf8').matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
});
