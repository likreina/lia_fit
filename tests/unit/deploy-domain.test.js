import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('Второй адрес strebivo.com подключается только по галочке владельца и не заменяет GitHub Pages', () => {
  const yml = readFileSync('.github/workflows/deploy.yml', 'utf8');
  assert.match(yml, /domain:\n\s+description:[^\n]+\n\s+type: boolean\n\s+default: false/);
  assert.match(yml, /if: steps\.need\.outputs\.go && inputs\.domain\n/);
  assert.match(yml, /actions\/deploy-pages@/);
  assert.doesNotMatch(yml, /-X (PUT|PATCH|DELETE)/, 'существующие DNS-записи не переписываются');
});
