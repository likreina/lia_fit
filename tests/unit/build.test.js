// Сборка: все ссылки на стили, скрипты и картинки получают версию — иначе после выпуска
// браузер может смешать новую страницу со старыми файлами из кэша.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, readdirSync, existsSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {parse} from 'acorn';

const out = mkdtempSync(join(tmpdir(), 'lia-build-'));
execFileSync(process.execPath, ['scripts/build.js'], {env: {...process.env, OUT: out}});
const read = f => readFileSync(join(out, f), 'utf8');

test.after(() => rmSync(out, {recursive: true, force: true}));

test('в сборку попадает только сайт', () => {
  for (const f of ['index.html', 'app/index.html', 'app/manifest.webmanifest', 'assets/js/app.js', '.nojekyll']) assert.ok(existsSync(join(out, f)), f);
  for (const f of ['data.json', 'tests', 'package.json', 'scripts']) assert.ok(!existsSync(join(out, f)), f);
});

test('у всех ссылок на assets в HTML есть одна и та же версия', () => {
  const versions = new Set();
  // все собранные страницы на любой глубине: /1rm/ — ../assets, /en/1rm/ — ../../assets
  const pages = ['index.html', 'app/index.html', ...['1rm', 'en/1rm', 'de/1rm', 'vs/hevy', 'en/vs/hevy', 'de/vs/hevy'].map(d => d + '/index.html').filter(f => existsSync(join(out, f)))];
  for (const f of pages) {
    const refs = [...read(f).matchAll(/(?:href|src|srcset)="((?:\.\.\/)*assets\/[^"]+)"/g)].map(m => m[1]);
    assert.ok(refs.length > 3, f);
    for (const r of refs) {
      const m = r.match(/\?v=([0-9a-f]{10})$/);
      assert.ok(m, `${f}: ${r} без версии`);
      versions.add(m[1]);
    }
  }
  assert.equal(versions.size, 1);
});

test('дневник собран в один сжатый файл, import в нём и в частях — с версией', () => {
  const js = readdirSync(join(out, 'assets/js'));
  assert.ok(!js.includes('core.js') && !js.includes('github.js'), 'модули склеены в бандл');
  assert.ok(js.some(f => f.startsWith('chunk-')), 'памятки техники и выгрузка грузятся отдельно');
  assert.ok(!/\\u04[0-9a-f]{2}/.test(read('assets/js/app.js')), 'кириллица не экранирована (иначе файл в 2 раза больше)');
  for (const f of js) {
    const imports = [];
    const pending = [parse(read(`assets/js/${f}`), {ecmaVersion:'latest',sourceType:'module'})];
    while(pending.length){
      const node = pending.pop();
      if(/^(ImportDeclaration|ImportExpression|ExportNamedDeclaration|ExportAllDeclaration)$/.test(node.type) && typeof node.source?.value==='string') imports.push(node.source.value);
      for (const child of Object.values(node).flat()) if (child && typeof child === 'object' && typeof child.type === 'string') pending.push(child);
    }
    for (const i of imports) assert.match(i, /\?v=[0-9a-f]{10}$/, `${f}: ${i}`);
  }
  assert.match(read('assets/js/app.js'), /import\(["']\.\/chunk-/);
  for (const icon of JSON.parse(read('app/manifest.webmanifest')).icons) assert.match(icon.src, /\?v=[0-9a-f]{10}$/);
});

test('лендинг на других языках попадает в сборку со ссылками на уровень выше', () => {
  for (const l of ['en', 'de']) {
    const h = read(`${l}/index.html`);
    assert.match(h, new RegExp(`<html lang="${l}"`));
    assert.match(h, /href="\.\.\/assets\/css\/landing\.css\?v=[0-9a-f]{10}"/);
  }
});

test('исходники не меняются', () => {
  assert.doesNotMatch(readFileSync('app/index.html', 'utf8'), /\?v=/);
});

test('офлайн-режим: сервис-воркер кэширует оболочку этой версии', () => {
  const sw = read('sw.js');
  const v = sw.match(/const C = 'lia-([0-9a-f]{10})'/)[1];
  const files = JSON.parse(sw.match(/FILES = (\[.*?\]);/)[1]);
  for (const f of ['app/', 'app/index.html', `assets/js/app.js?v=${v}`, `assets/css/main.css?v=${v}`]) assert.ok(files.includes(f), f);
  for (const f of files) assert.ok(existsSync(join(out, f.split('?')[0].replace(/\/$/, '/index.html').replace(/^\.\/$/, 'index.html'))), f);
  assert.ok(!files.some(f => f.startsWith('assets/img/')), 'картинки лендинга не кэшируются');
  assert.match(sw, /u\.origin !== location\.origin\) return/, 'запросы к GitHub API не перехватываются');
});
