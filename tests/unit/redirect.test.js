import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';
import {CACHE_PREFIX, TEST_PREFIX} from '../../scripts/sw.mjs';

test('Переезд TEST очищает только собственный кэш и ключи', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'strebivo-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  execFileSync(process.execPath, ['scripts/test-redirect.mjs', dir, 'https://test.example.org/']);
  const html = readFileSync(join(dir, 'app/index.html'), 'utf8');
  const deleted = [], keys = [], urls = [];
  const names = [CACHE_PREFIX + '123', TEST_PREFIX + '456', 'other-test'];
  await runInNewContext(html.split('<script>')[1].split('</script>')[0], {
    localStorage: {lia_tok: 'mock', 't:lia_tok': 'mock', removeItem: k => keys.push(k)},
    navigator: {}, caches: {keys: async () => names, delete: async k => deleted.push(k)},
    location: {replace: url => urls.push(url)},
  });
  assert.deepEqual(deleted, [TEST_PREFIX + '456']);
  assert.deepEqual(keys, ['t:lia_tok']);
  assert.deepEqual(urls, ['https://test.example.org/app/']);
});
