// После переезда основная версия живёт на strebivo.com: ссылки из приложения не ведут на старый адрес GitHub Pages.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('баннер тестовой версии ведёт на основную версию по адресу из seo.json', () => {
  const app = readFileSync('assets/js/app.js', 'utf8');
  const {site} = JSON.parse(readFileSync('seo.json', 'utf8'));
  assert.doesNotMatch(app, /likreina\.github\.io/);
  assert.ok(app.includes(`'${site}app/'`), `ссылка «Основная версия» — ${site}app/`);
});
