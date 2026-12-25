// Документация не должна расходиться: относительные ссылки живые, каждый файл из docs/ есть в карте docs/README.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {dirname, join, relative} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const walk = dir => readdirSync(join(root, dir), {withFileTypes: true}).flatMap(e => {
  const path = join(dir, e.name);
  if (e.isDirectory()) return walk(path);
  return e.name.endsWith('.md') ? [path] : [];
});
const top = readdirSync(root).filter(name => name.endsWith('.md'));
const docs = walk('docs');
const links = file => [...readFileSync(join(root, file), 'utf8').matchAll(/\]\(([^)\s]+)\)/g)]
  .map(m => m[1])
  .filter(to => !/^(https?:|mailto:|#)/.test(to))
  .map(to => join(dirname(file), to.split('#')[0]));

test('относительные ссылки в документации ведут на существующие файлы', () => {
  const broken = [...top, ...docs, ...walk('.github')]
    .flatMap(file => links(file).filter(to => !existsSync(join(root, to))).map(to => `${file} → ${to}`));
  assert.deepEqual(broken, []);
});

test('каждый документ из docs/ перечислен в карте docs/README.md', () => {
  const index = join('docs', 'README.md');
  const listed = new Set(links(index));
  assert.deepEqual(docs.filter(file => file !== index && !listed.has(file)).map(file => relative('docs', file)), []);
});
