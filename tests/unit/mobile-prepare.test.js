import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdir, mkdtemp, readdir, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {prepare} from '../../mobile/prepare.mjs';

test('мобильная сборка: только приложение и его файлы, без лендинга и сервис-воркера', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'strebivo-mobile-'));
  try {
    const dist = join(dir, 'dist'), out = join(dir, 'www');
    for (const d of ['app', 'assets', 'en']) await mkdir(join(dist, d), {recursive: true});
    for (const f of ['index.html', 'sw.js', 'version.json', 'app/index.html', 'assets/a.js', 'en/index.html']) await writeFile(join(dist, f), f);
    await prepare(dist, out);
    assert.deepEqual((await readdir(out)).sort(), ['app', 'assets', 'index.html', 'version.json']);
    assert.match(await readFile(join(out, 'index.html'), 'utf8'), /app\/index\.html' \+ location\.search \+ location\.hash/);
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});
