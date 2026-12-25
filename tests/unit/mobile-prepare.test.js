import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdir, mkdtemp, readdir, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {prepare, saveScript, withNativeSave} from '../../mobile/prepare.mjs';

test('мобильная сборка: только приложение и его файлы, без лендинга и сервис-воркера', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'strebivo-mobile-'));
  try {
    const dist = join(dir, 'dist'), out = join(dir, 'www');
    for (const d of ['app', 'assets', 'en']) await mkdir(join(dist, d), {recursive: true});
    for (const f of ['index.html', 'sw.js', 'version.json', 'assets/a.js', 'en/index.html']) await writeFile(join(dist, f), f);
    await writeFile(join(dist, 'app/index.html'), '<html><head><title>x</title></head><body></body></html>');
    await prepare(dist, out);
    assert.deepEqual((await readdir(out)).sort(), ['app', 'assets', 'index.html', 'native-save.js', 'version.json']);
    assert.match(await readFile(join(out, 'app/index.html'), 'utf8'), /<script src="\.\.\/native-save\.js"><\/script>\n<\/head>/);
    assert.match(await readFile(join(out, 'index.html'), 'utf8'), /app\/index\.html' \+ location\.search \+ location\.hash/);
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

test('мобильная сборка: скрипт скачивания подключается один раз и до скриптов сайта', () => {
  const html = '<head><script>1</script></head><body><script src="../assets/js/app.js"></script></body>';
  const once = withNativeSave(html);
  assert.equal(withNativeSave(once), once);
  assert.ok(once.indexOf(saveScript) < once.indexOf('app.js'));
  assert.throws(() => withNativeSave('<body></body>'));
});
