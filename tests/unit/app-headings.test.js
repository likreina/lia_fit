import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../../app/index.html', import.meta.url), 'utf8');

test('страница дневника: один h1', () => {
  assert.equal(html.match(/<h1[\s>]/g).length, 1);
});

test('страница дневника: у каждой картинки непустой alt', () => {
  const imgs = html.match(/<img\b[^>]*>/g);
  assert.ok(imgs.length >= 5);
  for (const img of imgs) assert.match(img, /\salt="[^"]+"/, img);
});
