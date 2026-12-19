import {test} from 'node:test';
import assert from 'node:assert/strict';
import {swSource, CACHE_PREFIX, TEST_PREFIX} from '../../scripts/sw.mjs';

// Запускаем текст сервис-воркера в песочнице с поддельными self и caches.
function run(v, files, existing) {
  const handlers = {}, deleted = [], opened = [];
  let skipped = 0, claimed = 0;
  const self = {
    addEventListener: (t, f) => (handlers[t] = f),
    skipWaiting: () => { skipped++; },
    clients: {claim: () => { claimed++; }},
    registration: {scope: 'https://x.test/'},
  };
  const caches = {
    keys: async () => existing,
    delete: async k => { deleted.push(k); return true; },
    open: async k => { opened.push(k); return {addAll: async () => {}, put: async () => {}}; },
    match: async () => undefined,
  };
  new Function('self', 'caches', 'location', swSource(v, files))(self, caches, {origin: 'https://x.test'});
  const fire = async (t, data) => { let p; handlers[t]({data, waitUntil: x => (p = x)}); await p; };
  return {handlers, fire, deleted, opened, get skipped() { return skipped; }, get claimed() { return claimed; }};
}

test('установка не включает новую версию сама', async () => {
  const s = run('abc', ['./'], []);
  await s.fire('install');
  assert.equal(s.skipped, 0);
  assert.deepEqual(s.opened, [CACHE_PREFIX + 'abc']);
  assert.doesNotMatch(swSource('abc', []), /install[^\n]*skipWaiting/);
});

test('новая версия включается только по сообщению skip', async () => {
  const s = run('abc', [], []);
  s.handlers.message({data: 'другое'});
  assert.equal(s.skipped, 0);
  s.handlers.message({data: 'skip'});
  assert.equal(s.skipped, 1);
});

test('при активации удаляются только старые кэши STREBIVO', async () => {
  const s = run('new1', [], ['lia-old0', 'lia-new1', 'other-app', 'workbox-precache']);
  await s.fire('activate');
  assert.deepEqual(s.deleted, ['lia-old0']);
  assert.equal(s.claimed, 1);
});

test('версия попадает в имя кэша и список файлов', () => {
  const src = swSource('v9', ['app/', 'assets/x.js?v=v9']);
  assert.match(src, /const C = 'lia-v9'/);
  assert.match(src, /"assets\/x\.js\?v=v9"/);
});

test('тестовая версия: свой префикс кэша, стабильные кэши не трогает', async () => {
  const src = swSource('t1', [], {test: true});
  assert.match(src, new RegExp(`const C = '${TEST_PREFIX}t1'`));
  const handlers = {}, deleted = [];
  const self = {addEventListener: (t, f) => (handlers[t] = f), clients: {claim() {}}, registration: {scope: 'https://x.test/lia_fit/test/'}};
  const caches = {keys: async () => ['lia-aaa', 'liat-old', 'liat-t1'], delete: async k => deleted.push(k)};
  new Function('self', 'caches', 'location', src)(self, caches, {origin: 'https://x.test'});
  let p; handlers.activate({waitUntil: x => (p = x)}); await p;
  assert.deepEqual(deleted, ['liat-old']);
});

test('стабильная версия не перехватывает запросы тестовой (/test/)', () => {
  const handlers = {};
  const self = {addEventListener: (t, f) => (handlers[t] = f), registration: {scope: 'https://x.test/lia_fit/'}};
  new Function('self', 'caches', 'location', swSource('s1', []))(self, {match: async () => undefined, open: async () => ({put() {}})}, {origin: 'https://x.test'});
  let answered = false;
  handlers.fetch({request: {url: 'https://x.test/lia_fit/test/app/', method: 'GET', mode: 'navigate'}, respondWith: () => { answered = true; }});
  assert.equal(answered, false);
  // а стабильные свои страницы обслуживает (без сети — из кэша)
  const f0 = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('offline'); };
  handlers.fetch({request: {url: 'https://x.test/lia_fit/app/', method: 'GET', mode: 'navigate'}, respondWith: p => { answered = true; return p; }});
  globalThis.fetch = f0;
  assert.equal(answered, true);
});

test('OCR: обновление очищает только старый пакет языка в своём scope', async () => {
  const s = run('new1', [], [
    'strebivo-ocr:https://x.test/:old',
    'strebivo-ocr:https://x.test/:',
    'strebivo-ocr:https://x.test/test/:old',
    'strebivo-ocr:https://y.test/:old',
  ]);
  await s.fire('activate');
  assert.deepEqual(s.deleted, ['strebivo-ocr:https://x.test/:old']);
});
