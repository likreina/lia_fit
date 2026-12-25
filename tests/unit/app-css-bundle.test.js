// Скорость дневника: подряд идущие таблицы стилей app/index.html склеиваются при сборке.
// Проверяем, что запросов стало мало, а каскад тот же: склейка = исходники подряд в том же порядке.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {transform} from 'esbuild';

const out = mkdtempSync(join(tmpdir(), 'lia-css-'));
execFileSync(process.execPath, ['scripts/build.js'], {env: {...process.env, OUT: out}});
test.after(() => rmSync(out, {recursive: true, force: true}));

const sheets = html => [...html.matchAll(/<link rel="stylesheet" href="\.\.\/assets\/css\/([^"?]+\.css)[^"]*">/g)].map(m => m[1]);
const source = sheets(readFileSync('app/index.html', 'utf8'));
const built = sheets(readFileSync(join(out, 'app/index.html'), 'utf8'));
const inline = f => readFileSync(join('assets/css', f), 'utf8').replace(/@import "\.\/([^"]+)";/g, (_, x) => inline(join(dirname(f), x)));
const min = async code => (await transform(code, {loader: 'css', minify: true, charset: 'utf8'})).code;

test('дневник грузит четыре таблицы стилей: шрифт, склейка, live-workout, склейка', () => {
  assert.ok(source.length > 10, 'в исходной странице по-прежнему отдельные файлы');
  assert.deepEqual(built, ['inter.css', 'app-1.css', 'v2/live-workout.css', 'app-2.css']);
});

test('склейки повторяют исходные файлы в том же порядке — каскад и @layer не меняются', async () => {
  const at = source.indexOf('v2/live-workout.css');
  const parts = {'app-1.css': source.slice(1, at), 'app-2.css': source.slice(at + 1)};
  for (const [name, files] of Object.entries(parts)) {
    assert.equal(await min(readFileSync(join(out, 'assets/css', name), 'utf8')), await min(files.map(inline).join('\n')), name);
  }
});

test('склейки попадают в оболочку сервис-воркера', () => {
  const sw = readFileSync(join(out, 'sw.js'), 'utf8');
  for (const f of ['assets/css/app-1.css', 'assets/css/app-2.css']) assert.ok(sw.includes(f), f);
});
